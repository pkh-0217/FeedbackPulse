import OpenAI from 'openai';
import type { Comment, VideoMeta } from '../types/comment';
import type { AnalysisOutput, Report } from '../types/report';
import type { ModelId } from '../types/settings';
import { AppError, appError } from '../types/errors';

// OpenAI API 래퍼 (ADR-014, ADR-004, ADR-011, ADR-012).
// OpenAI SDK 호출은 이 모듈에만 존재한다 — 컴포넌트/훅에서 직접 호출 금지.
// 모든 실패는 AppError로 정규화한다. 사용자 문구는 만들지 않는다(코드만 — ErrorBanner 소관, ADR-008).

const MAX_COMPLETION_TOKENS = 16000;

// 구조화 출력 스키마 — AnalysisOutput 타입과 1:1, 스키마 v2 (ADR-004, ADR-015).
// strict 모드 요건: 모든 객체에 required 전체 나열 + additionalProperties: false.
// 배열 길이 제약(minItems 등)은 지원하지 않으므로 개수 범위
// (강점/액션 아이템 3~7, 키워드 5~10, 대표 댓글 4~8)는 프롬프트로 지시한다.
const ANALYSIS_SCHEMA: Record<string, unknown> = {
  type: 'object',
  properties: {
    sentiment: {
      type: 'object',
      properties: {
        positive: { type: 'integer' },
        negative: { type: 'integer' },
        neutral: { type: 'integer' },
      },
      required: ['positive', 'negative', 'neutral'],
      additionalProperties: false,
    },
    summary: { type: 'string' },
    strengths: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          label: { type: 'string' },
          detail: { type: 'string' },
        },
        required: ['label', 'detail'],
        additionalProperties: false,
      },
    },
    actionItems: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          label: { type: 'string' },
          detail: { type: 'string' },
          priority: { type: 'string', enum: ['high', 'medium', 'low'] },
        },
        required: ['label', 'detail', 'priority'],
        additionalProperties: false,
      },
    },
    keywords: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          text: { type: 'string' },
          mentionCount: { type: 'integer' },
        },
        required: ['text', 'mentionCount'],
        additionalProperties: false,
      },
    },
    representativeComments: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          sourceIndex: { type: 'integer' },
          sentiment: { type: 'string', enum: ['positive', 'negative', 'neutral'] },
          topic: { type: 'string' },
        },
        required: ['sourceIndex', 'sentiment', 'topic'],
        additionalProperties: false,
      },
    },
  },
  required: ['sentiment', 'summary', 'strengths', 'actionItems', 'keywords', 'representativeComments'],
  additionalProperties: false,
};

const SYSTEM_PROMPT = [
  '당신은 유튜브 크리에이터를 돕는 댓글 피드백 분석가입니다.',
  '주어진 영상 정보와 시청자 댓글을 분석해 크리에이터가 바로 활용할 수 있는 리포트를 작성합니다.',
  '',
  '규칙:',
  '- 댓글은 "[index] (👍 likeCount) text" 형식의 번호 목록으로 제공됩니다.',
  '- 대표 댓글(representativeComments)은 본문을 다시 쓰지 말고 해당 댓글의 index를 sourceIndex로만 반환하세요. 원문은 시스템이 복원합니다.',
  '- sentiment의 positive + negative + neutral 합계는 분석한 댓글 수와 같아야 합니다.',
  '- summary는 전체 반응을 종합한 2~3문장 총평입니다.',
  '- strengths와 actionItems는 각각 3~7개, keywords는 5~10개, representativeComments는 4~8개를 반환하세요.',
  '- strengths/actionItems의 label은 5~15자 명사형 요약, detail은 근거·부연 1~2문장으로 작성하세요.',
  '- actionItems는 실행 가능한 구체적 개선 제안이며, priority는 영향도 기준 high/medium/low로 부여하세요.',
  '- keywords는 의미 단위로 집계하고(동의어·표현 변형은 하나로 묶음), mentionCount에 언급 횟수를 담으세요.',
  '- 분석 결과(summary, strengths, actionItems, keywords, topic)는 댓글의 언어와 무관하게 반드시 한국어로 작성하세요.',
].join('\n');

// SDK 타입 예외/취소를 일관되게 AppError로 변환한다. 원본은 cause로 보존.
// 분기 순서 주의: 구체 클래스(Auth/RateLimit/BadRequest/Connection)를 generic APIError 5xx보다 먼저 검사한다.
function toAppError(err: unknown): AppError {
  if (err instanceof AppError) return err;
  if (err instanceof DOMException && err.name === 'AbortError') {
    return appError('ABORTED', { cause: err });
  }
  if (err instanceof OpenAI.APIUserAbortError) {
    return appError('ABORTED', { cause: err });
  }
  if (err instanceof OpenAI.AuthenticationError) {
    return appError('OPENAI_KEY_INVALID', { cause: err });
  }
  if (err instanceof OpenAI.RateLimitError) {
    // OpenAI는 크레딧 소진도 429(insufficient_quota)로 반환한다 — 레이트 리밋과 구분.
    return appError(isQuotaError(err) ? 'OPENAI_CREDIT' : 'OPENAI_RATE_LIMITED', { cause: err });
  }
  if (err instanceof OpenAI.BadRequestError) {
    return appError(isQuotaError(err) ? 'OPENAI_CREDIT' : 'UNKNOWN', { cause: err });
  }
  if (err instanceof OpenAI.APIConnectionError) {
    return appError('NETWORK', { cause: err });
  }
  if (err instanceof OpenAI.APIError && typeof err.status === 'number' && err.status >= 500) {
    return appError('OPENAI_OVERLOADED', { cause: err });
  }
  return appError('UNKNOWN', { cause: err });
}

function isQuotaError(err: { code?: string | null; message?: string }): boolean {
  if (err.code === 'insufficient_quota') return true;
  const msg = (err.message ?? '').toLowerCase();
  return msg.includes('quota') || msg.includes('billing');
}

// 로컬 방어: LLM이 반환한 정렬·개수를 신뢰하지 않는다 (ADR-015).
const MAX_KEYWORDS = 10;
const PRIORITY_RANK: Record<Report['actionItems'][number]['priority'], number> = {
  high: 0,
  medium: 1,
  low: 2,
};

// AnalysisOutput(인덱스 참조) → Report(원문 복원). ADR-011.
// 범위 밖/중복 sourceIndex는 해당 인용만 조용히 제외 — 전체 실패로 만들지 않는다.
function toReport(output: AnalysisOutput, comments: Comment[]): Report {
  const used = new Set<number>();
  const representativeComments: Report['representativeComments'] = [];

  for (const rc of output.representativeComments ?? []) {
    const idx = rc.sourceIndex;
    if (!Number.isInteger(idx) || idx < 0 || idx >= comments.length) continue;
    if (used.has(idx)) continue;
    used.add(idx);

    const c = comments[idx];
    representativeComments.push({
      commentId: c.id,
      text: c.text, // 원문 그대로 — LLM이 echo한 게 아니라 로컬 복원이라 무결.
      likeCount: c.likeCount,
      sentiment: rc.sentiment,
      topic: rc.topic,
    });
  }

  // 키워드: mentionCount 내림차순 정렬 후 10개 절단.
  const keywords = [...(output.keywords ?? [])]
    .sort((a, b) => b.mentionCount - a.mentionCount)
    .slice(0, MAX_KEYWORDS);

  // 액션 아이템: high → medium → low 정렬 (동일 priority 내 원래 순서 유지 — 안정 정렬).
  const actionItems = [...(output.actionItems ?? [])].sort(
    (a, b) => PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority],
  );

  return {
    sentiment: output.sentiment,
    summary: output.summary,
    strengths: output.strengths,
    actionItems,
    keywords,
    representativeComments,
  };
}

export async function analyzeComments(input: {
  meta: VideoMeta;
  comments: Comment[]; // 전처리 완료본
  model: ModelId;
  apiKey: string;
  signal: AbortSignal;
}): Promise<Report> {
  const { meta, comments, model, apiKey, signal } = input;
  const client = new OpenAI({ apiKey, dangerouslyAllowBrowser: true });

  // 댓글을 번호 목록으로 전달 — text/likeCount만 (작성자 등 개인정보 제외, ADR-009).
  const numbered = comments
    .map((c, i) => `[${i}] (👍 ${c.likeCount}) ${c.text}`)
    .join('\n');
  const userContent = [
    `영상 제목: ${meta.title}`,
    `채널: ${meta.channelTitle}`,
    '',
    `분석할 댓글 (${comments.length}개):`,
    numbered,
  ].join('\n');

  let completion: OpenAI.Chat.Completions.ChatCompletion;
  try {
    // SDK 자동 재시도(기본 2회)에 위임 — 커스텀 재시도 없음 (ADR-008). 스트리밍 미사용 (ADR-014).
    completion = await client.chat.completions.create(
      {
        model,
        max_completion_tokens: MAX_COMPLETION_TOKENS,
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          { role: 'user', content: userContent },
        ],
        response_format: {
          type: 'json_schema',
          json_schema: { name: 'analysis_output', strict: true, schema: ANALYSIS_SCHEMA },
        },
      },
      { signal },
    );
  } catch (err) {
    throw toAppError(err);
  }

  // 정상 응답이라도 거부/절단 검사 — 스키마가 보장되지 않는 경우 (ADR-014).
  const choice = completion.choices[0];
  if (!choice || choice.message.refusal || choice.finish_reason === 'content_filter') {
    throw appError('OPENAI_REFUSAL', { cause: completion });
  }
  if (choice.finish_reason === 'length') {
    throw appError('OPENAI_TRUNCATED', { cause: completion });
  }

  let output: AnalysisOutput;
  try {
    output = JSON.parse(choice.message.content ?? '') as AnalysisOutput;
  } catch (err) {
    throw appError('UNKNOWN', { cause: err });
  }

  return toReport(output, comments);
}

export async function validateOpenAIKey(apiKey: string): Promise<boolean> {
  const client = new OpenAI({ apiKey, dangerouslyAllowBrowser: true });
  try {
    // models.list 1회 호출 (무료) — 키 유효성만 확인 (ADR-012).
    await client.models.list();
    return true;
  } catch (err) {
    // 401만 false. 그 외(네트워크 등)는 AppError로 throw — 저장 허용 여부는 호출부가 결정.
    if (err instanceof OpenAI.AuthenticationError) return false;
    throw toAppError(err);
  }
}

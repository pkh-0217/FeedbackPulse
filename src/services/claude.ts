import Anthropic from '@anthropic-ai/sdk';
import type { Comment, VideoMeta } from '../types/comment';
import type { AnalysisOutput, Report } from '../types/report';
import type { ModelId } from '../types/settings';
import { AppError, appError } from '../types/errors';

// Claude(Anthropic) API 래퍼 (ADR-003, ADR-004, ADR-011, ADR-012).
// Anthropic SDK 호출은 이 모듈에만 존재한다 — 컴포넌트/훅에서 직접 호출 금지.
// 모든 실패는 AppError로 정규화한다. 사용자 문구는 만들지 않는다(코드만 — ErrorBanner 소관, ADR-008).

const MAX_TOKENS = 16000;
// 키 검증용 모델 — countTokens는 무료라 모델 선택이 비용에 영향 없음 (ADR-012).
const VALIDATE_MODEL = 'claude-sonnet-4-6';

// 구조화 출력 스키마 — AnalysisOutput 타입과 1:1 (ADR-004).
// 주의: minItems/maxItems 등 배열 길이 제약은 구조화 출력이 지원하지 않으므로 넣지 않는다.
// 개수 범위(강점/개선점 3~7, 키워드 5~10, 대표 댓글 4~8)는 프롬프트로 지시한다.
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
    strengths: { type: 'array', items: { type: 'string' } },
    improvements: { type: 'array', items: { type: 'string' } },
    keywords: { type: 'array', items: { type: 'string' } },
    representativeComments: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          sourceIndex: { type: 'integer' },
          sentiment: { enum: ['positive', 'negative', 'neutral'] },
          topic: { type: 'string' },
        },
        required: ['sourceIndex', 'sentiment', 'topic'],
        additionalProperties: false,
      },
    },
  },
  required: ['sentiment', 'strengths', 'improvements', 'keywords', 'representativeComments'],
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
  '- strengths와 improvements는 각각 3~7개, keywords는 5~10개, representativeComments는 4~8개를 반환하세요.',
  '- improvements는 실행 가능한 구체적 개선 제안이어야 합니다.',
  '- 분석 결과(strengths, improvements, keywords, topic)는 댓글의 언어와 무관하게 반드시 한국어로 작성하세요.',
].join('\n');

// 분석 단계 create 호출 파라미터.
// SDK 0.65 타입에는 아직 output_config가 없으므로 교차 타입으로 확장한다 (실제 API는 지원, ADR-004).
type AnalyzeCreateParams = Anthropic.MessageCreateParamsNonStreaming & {
  output_config: { format: { type: 'json_schema'; schema: Record<string, unknown> } };
};

// SDK 타입 예외/취소를 일관되게 AppError로 변환한다. 원본은 cause로 보존.
// 분기 순서 주의: 구체 클래스(Auth/RateLimit/BadRequest/Connection)를 generic APIError 5xx보다 먼저 검사한다.
function toAppError(err: unknown): AppError {
  if (err instanceof AppError) return err;
  if (err instanceof DOMException && err.name === 'AbortError') {
    return appError('ABORTED', { cause: err });
  }
  if (err instanceof Anthropic.APIUserAbortError) {
    return appError('ABORTED', { cause: err });
  }
  if (err instanceof Anthropic.AuthenticationError) {
    return appError('CLAUDE_KEY_INVALID', { cause: err });
  }
  if (err instanceof Anthropic.RateLimitError) {
    return appError('CLAUDE_RATE_LIMITED', { cause: err });
  }
  if (err instanceof Anthropic.BadRequestError) {
    return appError(isCreditError(err) ? 'CLAUDE_CREDIT' : 'UNKNOWN', { cause: err });
  }
  if (err instanceof Anthropic.APIConnectionError) {
    return appError('NETWORK', { cause: err });
  }
  if (err instanceof Anthropic.APIError && typeof err.status === 'number' && err.status >= 500) {
    return appError('CLAUDE_OVERLOADED', { cause: err });
  }
  return appError('UNKNOWN', { cause: err });
}

function isCreditError(err: { message?: string }): boolean {
  const msg = (err.message ?? '').toLowerCase();
  return msg.includes('credit') || msg.includes('billing');
}

// 응답의 첫 text 블록을 추출한다 (구조화 출력은 단일 text 블록).
function firstText(message: Anthropic.Message): string {
  const block = message.content.find(
    (b): b is Anthropic.TextBlock => b.type === 'text',
  );
  return block?.text ?? '';
}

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

  return {
    sentiment: output.sentiment,
    strengths: output.strengths,
    improvements: output.improvements,
    keywords: output.keywords,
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
  const client = new Anthropic({ apiKey, dangerouslyAllowBrowser: true });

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

  const params: AnalyzeCreateParams = {
    model,
    max_tokens: MAX_TOKENS,
    system: SYSTEM_PROMPT,
    output_config: { format: { type: 'json_schema', schema: ANALYSIS_SCHEMA } },
    messages: [{ role: 'user', content: userContent }],
  };

  let message: Anthropic.Message;
  try {
    // SDK 자동 재시도(기본 2회)에 위임 — 커스텀 재시도 없음 (ADR-008). 스트리밍 미사용 (ADR-003).
    message = await client.messages.create(params, { signal });
  } catch (err) {
    throw toAppError(err);
  }

  // 정상 응답이라도 stop_reason 검사 — 스키마가 보장되지 않는 경우.
  if (message.stop_reason === 'refusal') {
    throw appError('CLAUDE_REFUSAL', { cause: message });
  }
  if (message.stop_reason === 'max_tokens') {
    throw appError('CLAUDE_TRUNCATED', { cause: message });
  }

  let output: AnalysisOutput;
  try {
    output = JSON.parse(firstText(message)) as AnalysisOutput;
  } catch (err) {
    throw appError('UNKNOWN', { cause: err });
  }

  return toReport(output, comments);
}

export async function validateAnthropicKey(apiKey: string): Promise<boolean> {
  const client = new Anthropic({ apiKey, dangerouslyAllowBrowser: true });
  try {
    // countTokens 1회 호출 (무료) — 키 유효성만 확인 (ADR-012).
    await client.messages.countTokens({
      model: VALIDATE_MODEL,
      messages: [{ role: 'user', content: 'ping' }],
    });
    return true;
  } catch (err) {
    // 401만 false. 그 외(네트워크 등)는 AppError로 throw — 저장 허용 여부는 호출부가 결정.
    if (err instanceof Anthropic.AuthenticationError) return false;
    throw toAppError(err);
  }
}

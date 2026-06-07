import { describe, it, expect, beforeEach, vi } from 'vitest';
import type { Comment, VideoMeta } from '../types/comment';
import type { AnalysisOutput } from '../types/report';
import { AppError } from '../types/errors';
import type { AppErrorCode } from '../types/errors';

// SDK 모킹: 기본 export(OpenAI)는 생성자, 인스턴스는 chat.completions.create/models.list를 갖는다.
// 에러 클래스는 instanceof 분기를 위해 static으로 노출한다 (실제 SDK와 동일 구조).
const h = vi.hoisted(() => {
  class MockAPIError extends Error {
    status?: number;
    code?: string | null;
    constructor(message?: string, status?: number, code?: string | null) {
      super(message);
      this.name = 'APIError';
      this.status = status;
      this.code = code ?? null;
    }
  }
  class MockAuthenticationError extends MockAPIError {}
  class MockRateLimitError extends MockAPIError {}
  class MockBadRequestError extends MockAPIError {}
  class MockAPIConnectionError extends MockAPIError {}
  class MockAPIUserAbortError extends MockAPIError {}
  return {
    createMock: vi.fn(),
    listModelsMock: vi.fn(),
    MockAPIError,
    MockAuthenticationError,
    MockRateLimitError,
    MockBadRequestError,
    MockAPIConnectionError,
    MockAPIUserAbortError,
    ctorArgs: [] as unknown[],
  };
});

vi.mock('openai', () => {
  class MockOpenAI {
    chat = { completions: { create: h.createMock } };
    models = { list: h.listModelsMock };
    constructor(opts: unknown) {
      h.ctorArgs.push(opts);
    }
    static APIError = h.MockAPIError;
    static AuthenticationError = h.MockAuthenticationError;
    static RateLimitError = h.MockRateLimitError;
    static BadRequestError = h.MockBadRequestError;
    static APIConnectionError = h.MockAPIConnectionError;
    static APIUserAbortError = h.MockAPIUserAbortError;
  }
  return { default: MockOpenAI };
});

// SUT는 모킹 등록 이후에 import한다.
import { analyzeComments, validateOpenAIKey } from './openai';

const META: VideoMeta = {
  videoId: 'v123',
  title: '테스트 영상',
  channelTitle: '테스트 채널',
  commentCount: 3,
  thumbnailUrl: 'https://i.ytimg.com/vi/v123/mqdefault.jpg',
};

const COMMENTS: Comment[] = [
  { id: 'c0', text: '정말 좋아요', likeCount: 10 },
  { id: 'c1', text: '소리가 작아요', likeCount: 3 },
  { id: 'c2', text: '보통이에요', likeCount: 0 },
];

function baseOutput(): AnalysisOutput {
  return {
    sentiment: { positive: 2, negative: 1, neutral: 0 },
    summary: '전반적으로 긍정적인 반응입니다.',
    strengths: [
      { label: '깔끔한 편집', detail: '편집이 깔끔함' },
      { label: '명확한 주제', detail: '주제가 명확함' },
      { label: '친절한 설명', detail: '설명이 친절함' },
    ],
    actionItems: [
      { label: '음향 개선', detail: '음향이 작음', priority: 'high' },
      { label: '자막 추가', detail: '자막이 없음', priority: 'medium' },
      { label: '길이 조절', detail: '영상이 김', priority: 'low' },
    ],
    keywords: [
      { text: '편집', mentionCount: 10 },
      { text: '음향', mentionCount: 8 },
      { text: '설명', mentionCount: 6 },
      { text: '주제', mentionCount: 4 },
      { text: '자막', mentionCount: 2 },
    ],
    representativeComments: [
      { sourceIndex: 0, sentiment: 'positive', topic: '편집' },
      { sourceIndex: 1, sentiment: 'negative', topic: '음향' },
    ],
  };
}

// 가짜 ChatCompletion 응답 (choices 1개).
function completion(
  output: unknown,
  finishReason: string = 'stop',
  refusal: string | null = null,
): unknown {
  return {
    id: 'chatcmpl_1',
    object: 'chat.completion',
    created: 1,
    model: 'gpt-5.1',
    choices: [
      {
        index: 0,
        finish_reason: finishReason,
        message: {
          role: 'assistant',
          content: refusal === null ? JSON.stringify(output) : null,
          refusal,
        },
      },
    ],
    usage: { prompt_tokens: 1, completion_tokens: 1, total_tokens: 2 },
  };
}

function input(overrides: Partial<Parameters<typeof analyzeComments>[0]> = {}) {
  return {
    meta: META,
    comments: COMMENTS,
    model: 'gpt-5.1' as const,
    apiKey: 'sk-test',
    signal: new AbortController().signal,
    ...overrides,
  };
}

async function expectCode(p: Promise<unknown>, code: AppErrorCode): Promise<void> {
  await expect(p).rejects.toMatchObject({ code });
}

describe('openai service', () => {
  beforeEach(() => {
    h.createMock.mockReset();
    h.listModelsMock.mockReset();
    h.ctorArgs.length = 0;
  });

  describe('analyzeComments', () => {
    it('converts AnalysisOutput into a Report, restoring original text/likeCount/commentId', async () => {
      h.createMock.mockResolvedValue(completion(baseOutput()));

      const report = await analyzeComments(input());

      expect(report.sentiment).toEqual({ positive: 2, negative: 1, neutral: 0 });
      expect(report.strengths).toHaveLength(3);
      expect(report.keywords.map((k) => k.text)).toContain('편집');
      expect(report.representativeComments).toEqual([
        {
          commentId: 'c0',
          text: '정말 좋아요',
          likeCount: 10,
          sentiment: 'positive',
          topic: '편집',
        },
        {
          commentId: 'c1',
          text: '소리가 작아요',
          likeCount: 3,
          sentiment: 'negative',
          topic: '음향',
        },
      ]);
    });

    it('silently drops out-of-range and duplicate sourceIndex, keeping the rest', async () => {
      const output = baseOutput();
      output.representativeComments = [
        { sourceIndex: 0, sentiment: 'positive', topic: '편집' },
        { sourceIndex: 99, sentiment: 'neutral', topic: '범위밖' },
        { sourceIndex: 0, sentiment: 'positive', topic: '중복' },
        { sourceIndex: -1, sentiment: 'neutral', topic: '음수' },
        { sourceIndex: 1, sentiment: 'negative', topic: '음향' },
      ];
      h.createMock.mockResolvedValue(completion(output));

      const report = await analyzeComments(input());

      expect(report.representativeComments.map((c) => c.commentId)).toEqual(['c0', 'c1']);
    });

    it('passes summary, strengths/actionItems label+detail, priority, and keyword mentionCount through to the Report', async () => {
      h.createMock.mockResolvedValue(completion(baseOutput()));

      const report = await analyzeComments(input());

      expect(report.summary).toBe('전반적으로 긍정적인 반응입니다.');
      expect(report.strengths[0]).toEqual({ label: '깔끔한 편집', detail: '편집이 깔끔함' });
      expect(report.actionItems[0]).toEqual({
        label: '음향 개선',
        detail: '음향이 작음',
        priority: 'high',
      });
      expect(report.keywords[0]).toEqual({ text: '편집', mentionCount: 10 });
    });

    it('sorts keywords by mentionCount descending and truncates to 10 (LLM 정렬·개수 불신, ADR-015)', async () => {
      const output = baseOutput();
      // 12개, 뒤섞인 순서로 반환.
      output.keywords = [
        { text: 'k3', mentionCount: 3 },
        { text: 'k12', mentionCount: 12 },
        { text: 'k7', mentionCount: 7 },
        { text: 'k1', mentionCount: 1 },
        { text: 'k10', mentionCount: 10 },
        { text: 'k5', mentionCount: 5 },
        { text: 'k11', mentionCount: 11 },
        { text: 'k2', mentionCount: 2 },
        { text: 'k9', mentionCount: 9 },
        { text: 'k4', mentionCount: 4 },
        { text: 'k8', mentionCount: 8 },
        { text: 'k6', mentionCount: 6 },
      ];
      h.createMock.mockResolvedValue(completion(output));

      const report = await analyzeComments(input());

      expect(report.keywords).toHaveLength(10);
      expect(report.keywords.map((k) => k.mentionCount)).toEqual([12, 11, 10, 9, 8, 7, 6, 5, 4, 3]);
    });

    it('sorts actionItems high → medium → low, preserving original order within a priority', async () => {
      const output = baseOutput();
      output.actionItems = [
        { label: 'L1', detail: 'd', priority: 'low' },
        { label: 'M1', detail: 'd', priority: 'medium' },
        { label: 'H1', detail: 'd', priority: 'high' },
        { label: 'L2', detail: 'd', priority: 'low' },
        { label: 'H2', detail: 'd', priority: 'high' },
        { label: 'M2', detail: 'd', priority: 'medium' },
      ];
      h.createMock.mockResolvedValue(completion(output));

      const report = await analyzeComments(input());

      expect(report.actionItems.map((a) => a.label)).toEqual(['H1', 'H2', 'M1', 'M2', 'L1', 'L2']);
    });

    it('includes summary, actionItems (with priority enum), and keyword mentionCount in the response_format schema', async () => {
      h.createMock.mockResolvedValue(completion(baseOutput()));

      await analyzeComments(input());

      const [body] = h.createMock.mock.calls[0] as [Record<string, unknown>];
      const responseFormat = body.response_format as {
        json_schema: { schema: { properties: Record<string, { items?: { properties?: Record<string, unknown> } }>; required: string[] } };
      };
      const schema = responseFormat.json_schema.schema;
      expect(schema.required).toContain('summary');
      expect(schema.required).toContain('actionItems');
      expect(schema.properties.summary).toMatchObject({ type: 'string' });
      expect(schema.properties.actionItems.items?.properties).toHaveProperty('priority');
      expect(schema.properties.actionItems.items?.properties).toHaveProperty('label');
      expect(schema.properties.actionItems.items?.properties).toHaveProperty('detail');
      expect(schema.properties.keywords.items?.properties).toHaveProperty('mentionCount');
    });

    it('returns a Report with empty representativeComments when all indices are invalid', async () => {
      const output = baseOutput();
      output.representativeComments = [
        { sourceIndex: 50, sentiment: 'positive', topic: 'x' },
        { sourceIndex: 51, sentiment: 'negative', topic: 'y' },
      ];
      h.createMock.mockResolvedValue(completion(output));

      const report = await analyzeComments(input());

      expect(report.representativeComments).toEqual([]);
      expect(report.strengths).toHaveLength(3);
    });

    it('maps message.refusal to OPENAI_REFUSAL', async () => {
      h.createMock.mockResolvedValue(completion(null, 'stop', '분석할 수 없습니다'));
      await expectCode(analyzeComments(input()), 'OPENAI_REFUSAL');
    });

    it('maps finish_reason "content_filter" to OPENAI_REFUSAL', async () => {
      h.createMock.mockResolvedValue(completion(baseOutput(), 'content_filter'));
      await expectCode(analyzeComments(input()), 'OPENAI_REFUSAL');
    });

    it('maps finish_reason "length" to OPENAI_TRUNCATED', async () => {
      h.createMock.mockResolvedValue(completion(baseOutput(), 'length'));
      await expectCode(analyzeComments(input()), 'OPENAI_TRUNCATED');
    });

    it('maps AuthenticationError (401) to OPENAI_KEY_INVALID', async () => {
      h.createMock.mockRejectedValue(new h.MockAuthenticationError('unauthorized', 401));
      await expectCode(analyzeComments(input()), 'OPENAI_KEY_INVALID');
    });

    it('maps RateLimitError (429) to OPENAI_RATE_LIMITED', async () => {
      h.createMock.mockRejectedValue(new h.MockRateLimitError('slow down', 429));
      await expectCode(analyzeComments(input()), 'OPENAI_RATE_LIMITED');
    });

    it('maps RateLimitError with insufficient_quota to OPENAI_CREDIT (크레딧 소진도 429)', async () => {
      h.createMock.mockRejectedValue(
        new h.MockRateLimitError(
          'You exceeded your current quota, please check your plan and billing details.',
          429,
          'insufficient_quota',
        ),
      );
      await expectCode(analyzeComments(input()), 'OPENAI_CREDIT');
    });

    it('maps a 5xx APIError to OPENAI_OVERLOADED', async () => {
      h.createMock.mockRejectedValue(new h.MockAPIError('server error', 503));
      await expectCode(analyzeComments(input()), 'OPENAI_OVERLOADED');
    });

    it('maps APIUserAbortError to ABORTED', async () => {
      h.createMock.mockRejectedValue(new h.MockAPIUserAbortError('aborted'));
      await expectCode(analyzeComments(input()), 'ABORTED');
    });

    it('maps APIConnectionError to NETWORK', async () => {
      h.createMock.mockRejectedValue(new h.MockAPIConnectionError('connection failed'));
      await expectCode(analyzeComments(input()), 'NETWORK');
    });

    it('preserves the original error as cause', async () => {
      const original = new h.MockAuthenticationError('nope', 401);
      h.createMock.mockRejectedValue(original);
      let thrown: unknown;
      try {
        await analyzeComments(input());
      } catch (e) {
        thrown = e;
      }
      expect(thrown).toBeInstanceOf(AppError);
      expect((thrown as AppError).cause).toBe(original);
    });

    it('passes model, max_completion_tokens 16000, and strict json_schema response_format; forwards the signal', async () => {
      h.createMock.mockResolvedValue(completion(baseOutput()));
      const controller = new AbortController();

      await analyzeComments(input({ model: 'gpt-5-mini', signal: controller.signal }));

      const [body, options] = h.createMock.mock.calls[0] as [
        Record<string, unknown>,
        { signal?: AbortSignal },
      ];
      expect(body.model).toBe('gpt-5-mini');
      expect(body.max_completion_tokens).toBe(16000);
      const responseFormat = body.response_format as {
        type: string;
        json_schema: { name: string; strict: boolean; schema: unknown };
      };
      expect(responseFormat.type).toBe('json_schema');
      expect(responseFormat.json_schema.strict).toBe(true);
      expect(responseFormat.json_schema.schema).toBeTypeOf('object');
      expect(options.signal).toBe(controller.signal);
    });

    it('passes comments as a numbered list with like counts and no author info', async () => {
      h.createMock.mockResolvedValue(completion(baseOutput()));

      await analyzeComments(input());

      const [body] = h.createMock.mock.calls[0] as [Record<string, unknown>];
      const serialized = JSON.stringify(body);
      // 번호 목록 + 좋아요 수 + 원문이 들어간다.
      expect(serialized).toContain('[0]');
      expect(serialized).toContain('정말 좋아요');
      expect(serialized).toContain('10');
      // 작성자 식별 정보는 절대 포함되지 않는다 (ADR-009).
      expect(serialized).not.toContain('author');
      expect(serialized).not.toContain('channelId');
    });

    it('constructs the client with dangerouslyAllowBrowser', async () => {
      h.createMock.mockResolvedValue(completion(baseOutput()));
      await analyzeComments(input({ apiKey: 'sk-xyz' }));
      expect(h.ctorArgs[0]).toMatchObject({
        apiKey: 'sk-xyz',
        dangerouslyAllowBrowser: true,
      });
    });
  });

  describe('validateOpenAIKey', () => {
    it('returns true when models.list succeeds', async () => {
      h.listModelsMock.mockResolvedValue({ data: [] });
      await expect(validateOpenAIKey('sk-ok')).resolves.toBe(true);
    });

    it('returns false on AuthenticationError (401)', async () => {
      h.listModelsMock.mockRejectedValue(new h.MockAuthenticationError('bad key', 401));
      await expect(validateOpenAIKey('sk-bad')).resolves.toBe(false);
    });

    it('throws (does not return false) on a non-auth error', async () => {
      h.listModelsMock.mockRejectedValue(new h.MockAPIConnectionError('offline'));
      await expectCode(validateOpenAIKey('sk-x'), 'NETWORK');
    });

    it('uses models.list (the free endpoint), not create', async () => {
      h.listModelsMock.mockResolvedValue({ data: [] });
      await validateOpenAIKey('sk-ok');
      expect(h.listModelsMock).toHaveBeenCalledTimes(1);
      expect(h.createMock).not.toHaveBeenCalled();
    });
  });
});

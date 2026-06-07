import { describe, it, expect, beforeEach, vi } from 'vitest';
import type { Comment, VideoMeta } from '../types/comment';
import type { AnalysisOutput } from '../types/report';
import { AppError } from '../types/errors';
import type { AppErrorCode } from '../types/errors';

// SDK 모킹: 기본 export(Anthropic)는 생성자, 인스턴스는 messages.create/countTokens를 갖는다.
// 에러 클래스는 instanceof 분기를 위해 static으로 노출한다 (실제 SDK와 동일 구조).
const h = vi.hoisted(() => {
  class MockAPIError extends Error {
    status?: number;
    constructor(message?: string, status?: number) {
      super(message);
      this.name = 'APIError';
      this.status = status;
    }
  }
  class MockAuthenticationError extends MockAPIError {}
  class MockRateLimitError extends MockAPIError {}
  class MockBadRequestError extends MockAPIError {}
  class MockAPIConnectionError extends MockAPIError {}
  class MockAPIUserAbortError extends MockAPIError {}
  return {
    createMock: vi.fn(),
    countTokensMock: vi.fn(),
    MockAPIError,
    MockAuthenticationError,
    MockRateLimitError,
    MockBadRequestError,
    MockAPIConnectionError,
    MockAPIUserAbortError,
    ctorArgs: [] as unknown[],
  };
});

vi.mock('@anthropic-ai/sdk', () => {
  class MockAnthropic {
    messages = { create: h.createMock, countTokens: h.countTokensMock };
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
  return { default: MockAnthropic };
});

// SUT는 모킹 등록 이후에 import한다.
import { analyzeComments, validateAnthropicKey } from './claude';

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
    strengths: ['편집이 깔끔함', '주제가 명확함', '설명이 친절함'],
    improvements: ['음향 개선', '자막 추가', '길이 조절'],
    keywords: ['편집', '음향', '설명', '주제', '자막'],
    representativeComments: [
      { sourceIndex: 0, sentiment: 'positive', topic: '편집' },
      { sourceIndex: 1, sentiment: 'negative', topic: '음향' },
    ],
  };
}

// 가짜 Message 응답 (text 블록 1개).
function message(output: unknown, stopReason: string = 'end_turn'): unknown {
  return {
    id: 'msg_1',
    type: 'message',
    role: 'assistant',
    model: 'claude-sonnet-4-6',
    stop_reason: stopReason,
    stop_sequence: null,
    content: [{ type: 'text', text: JSON.stringify(output), citations: null }],
    usage: { input_tokens: 1, output_tokens: 1 },
  };
}

function input(overrides: Partial<Parameters<typeof analyzeComments>[0]> = {}) {
  return {
    meta: META,
    comments: COMMENTS,
    model: 'claude-sonnet-4-6' as const,
    apiKey: 'sk-test',
    signal: new AbortController().signal,
    ...overrides,
  };
}

async function expectCode(p: Promise<unknown>, code: AppErrorCode): Promise<void> {
  await expect(p).rejects.toMatchObject({ code });
}

describe('claude service', () => {
  beforeEach(() => {
    h.createMock.mockReset();
    h.countTokensMock.mockReset();
    h.ctorArgs.length = 0;
  });

  describe('analyzeComments', () => {
    it('converts AnalysisOutput into a Report, restoring original text/likeCount/commentId', async () => {
      h.createMock.mockResolvedValue(message(baseOutput()));

      const report = await analyzeComments(input());

      expect(report.sentiment).toEqual({ positive: 2, negative: 1, neutral: 0 });
      expect(report.strengths).toHaveLength(3);
      expect(report.keywords).toContain('편집');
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
      h.createMock.mockResolvedValue(message(output));

      const report = await analyzeComments(input());

      expect(report.representativeComments.map((c) => c.commentId)).toEqual(['c0', 'c1']);
    });

    it('returns a Report with empty representativeComments when all indices are invalid', async () => {
      const output = baseOutput();
      output.representativeComments = [
        { sourceIndex: 50, sentiment: 'positive', topic: 'x' },
        { sourceIndex: 51, sentiment: 'negative', topic: 'y' },
      ];
      h.createMock.mockResolvedValue(message(output));

      const report = await analyzeComments(input());

      expect(report.representativeComments).toEqual([]);
      expect(report.strengths).toHaveLength(3);
    });

    it('maps stop_reason "refusal" to CLAUDE_REFUSAL', async () => {
      h.createMock.mockResolvedValue(message(baseOutput(), 'refusal'));
      await expectCode(analyzeComments(input()), 'CLAUDE_REFUSAL');
    });

    it('maps stop_reason "max_tokens" to CLAUDE_TRUNCATED', async () => {
      h.createMock.mockResolvedValue(message(baseOutput(), 'max_tokens'));
      await expectCode(analyzeComments(input()), 'CLAUDE_TRUNCATED');
    });

    it('maps AuthenticationError (401) to CLAUDE_KEY_INVALID', async () => {
      h.createMock.mockRejectedValue(new h.MockAuthenticationError('unauthorized', 401));
      await expectCode(analyzeComments(input()), 'CLAUDE_KEY_INVALID');
    });

    it('maps RateLimitError (429) to CLAUDE_RATE_LIMITED', async () => {
      h.createMock.mockRejectedValue(new h.MockRateLimitError('slow down', 429));
      await expectCode(analyzeComments(input()), 'CLAUDE_RATE_LIMITED');
    });

    it('maps a 5xx APIError to CLAUDE_OVERLOADED', async () => {
      h.createMock.mockRejectedValue(new h.MockAPIError('overloaded', 529));
      await expectCode(analyzeComments(input()), 'CLAUDE_OVERLOADED');
    });

    it('maps BadRequestError with a credit message to CLAUDE_CREDIT', async () => {
      h.createMock.mockRejectedValue(
        new h.MockBadRequestError('Your credit balance is too low to access the API', 400),
      );
      await expectCode(analyzeComments(input()), 'CLAUDE_CREDIT');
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

    it('passes model, max_tokens 16000, and json_schema output_config; forwards the signal', async () => {
      h.createMock.mockResolvedValue(message(baseOutput()));
      const controller = new AbortController();

      await analyzeComments(input({ model: 'claude-opus-4-8', signal: controller.signal }));

      const [body, options] = h.createMock.mock.calls[0] as [
        Record<string, unknown>,
        { signal?: AbortSignal },
      ];
      expect(body.model).toBe('claude-opus-4-8');
      expect(body.max_tokens).toBe(16000);
      const outputConfig = body.output_config as { format: { type: string; schema: unknown } };
      expect(outputConfig.format.type).toBe('json_schema');
      expect(outputConfig.format.schema).toBeTypeOf('object');
      expect(options.signal).toBe(controller.signal);
    });

    it('passes comments as a numbered list with like counts and no author info', async () => {
      h.createMock.mockResolvedValue(message(baseOutput()));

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
      h.createMock.mockResolvedValue(message(baseOutput()));
      await analyzeComments(input({ apiKey: 'sk-xyz' }));
      expect(h.ctorArgs[0]).toMatchObject({
        apiKey: 'sk-xyz',
        dangerouslyAllowBrowser: true,
      });
    });
  });

  describe('validateAnthropicKey', () => {
    it('returns true when countTokens succeeds', async () => {
      h.countTokensMock.mockResolvedValue({ input_tokens: 1 });
      await expect(validateAnthropicKey('sk-ok')).resolves.toBe(true);
    });

    it('returns false on AuthenticationError (401)', async () => {
      h.countTokensMock.mockRejectedValue(new h.MockAuthenticationError('bad key', 401));
      await expect(validateAnthropicKey('sk-bad')).resolves.toBe(false);
    });

    it('throws (does not return false) on a non-auth error', async () => {
      h.countTokensMock.mockRejectedValue(new h.MockAPIConnectionError('offline'));
      await expectCode(validateAnthropicKey('sk-x'), 'NETWORK');
    });

    it('uses countTokens (the free endpoint), not create', async () => {
      h.countTokensMock.mockResolvedValue({ input_tokens: 1 });
      await validateAnthropicKey('sk-ok');
      expect(h.countTokensMock).toHaveBeenCalledTimes(1);
      expect(h.createMock).not.toHaveBeenCalled();
    });
  });
});

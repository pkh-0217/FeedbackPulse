export type AppErrorCode =
  | 'INVALID_URL' // parseVideoId 실패
  | 'VIDEO_NOT_FOUND' // videos.items 비어 있음 (삭제/비공개) 또는 404
  | 'COMMENTS_DISABLED' // YouTube 403, errors[0].reason === 'commentsDisabled'
  | 'NO_COMMENTS' // 전처리 후 댓글 0개
  | 'YT_KEY_INVALID' // YouTube 400 (API key not valid)
  | 'YT_QUOTA_EXCEEDED' // YouTube 403, reason === 'quotaExceeded'
  | 'YT_FORBIDDEN' // 기타 403 (키의 referrer/API 제한 등)
  | 'OPENAI_KEY_INVALID' // OpenAI 401 AuthenticationError
  | 'OPENAI_CREDIT' // OpenAI 429 중 insufficient_quota (크레딧 소진)
  | 'OPENAI_RATE_LIMITED' // 429 (SDK 자동 재시도 소진 후)
  | 'OPENAI_OVERLOADED' // 5xx (SDK 자동 재시도 소진 후)
  | 'OPENAI_REFUSAL' // message.refusal 또는 finish_reason === 'content_filter'
  | 'OPENAI_TRUNCATED' // finish_reason === 'length'
  | 'NETWORK' // fetch 실패 / 오프라인
  | 'ABORTED' // AbortController 취소 (UI는 조용히 복귀)
  | 'STORAGE_FULL' // localStorage QuotaExceededError
  | 'UNKNOWN';

export const RETRYABLE_CODES: ReadonlySet<AppErrorCode> = new Set<AppErrorCode>([
  'OPENAI_RATE_LIMITED',
  'OPENAI_OVERLOADED',
  'NETWORK',
  'OPENAI_TRUNCATED',
  'STORAGE_FULL',
]);

export class AppError extends Error {
  constructor(
    public code: AppErrorCode,
    public retryable: boolean,
    options?: { cause?: unknown },
  ) {
    super(code, options);
    this.name = 'AppError';
  }
}

// 편의 팩토리 — RETRYABLE_CODES 기반으로 retryable 자동 결정. 서비스 레이어가 사용한다.
export function appError(
  code: AppErrorCode,
  options?: { cause?: unknown },
): AppError {
  return new AppError(code, RETRYABLE_CODES.has(code), options);
}

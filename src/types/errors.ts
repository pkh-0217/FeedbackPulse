export type AppErrorCode =
  | 'INVALID_URL' // parseVideoId 실패
  | 'VIDEO_NOT_FOUND' // videos.items 비어 있음 (삭제/비공개) 또는 404
  | 'COMMENTS_DISABLED' // YouTube 403, errors[0].reason === 'commentsDisabled'
  | 'NO_COMMENTS' // 전처리 후 댓글 0개
  | 'YT_KEY_INVALID' // YouTube 400 (API key not valid)
  | 'YT_QUOTA_EXCEEDED' // YouTube 403, reason === 'quotaExceeded'
  | 'YT_FORBIDDEN' // 기타 403 (키의 referrer/API 제한 등)
  | 'CLAUDE_KEY_INVALID' // Anthropic 401 AuthenticationError
  | 'CLAUDE_CREDIT' // Anthropic 400 중 크레딧 부족 메시지
  | 'CLAUDE_RATE_LIMITED' // 429 (SDK 자동 재시도 소진 후)
  | 'CLAUDE_OVERLOADED' // 500/529 (SDK 자동 재시도 소진 후)
  | 'CLAUDE_REFUSAL' // stop_reason === 'refusal'
  | 'CLAUDE_TRUNCATED' // stop_reason === 'max_tokens'
  | 'NETWORK' // fetch 실패 / 오프라인
  | 'ABORTED' // AbortController 취소 (UI는 조용히 복귀)
  | 'STORAGE_FULL' // localStorage QuotaExceededError
  | 'UNKNOWN';

export const RETRYABLE_CODES: ReadonlySet<AppErrorCode> = new Set<AppErrorCode>([
  'CLAUDE_RATE_LIMITED',
  'CLAUDE_OVERLOADED',
  'NETWORK',
  'CLAUDE_TRUNCATED',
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

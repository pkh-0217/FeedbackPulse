import { AppError, type AppErrorCode } from '../types/errors';

// AppErrorCode → 사용자 메시지·액션 매핑이 앱 전체에서 이 파일에만 존재한다 (ADR-008).
// 원칙: 원인 한 줄 + 다음 행동 한 줄, 막다른 메시지 금지. 기술 용어 금지 (UI_GUIDE 마이크로카피).
// 경고(amber)는 ReportView 등 호출부가 직접 그린다 — 이 컴포넌트는 에러(red) 전용.

// 코드별 사용자 메시지 (원인 + 다음 행동). 액션이 버튼/링크인 경우 문구에 행동을 중복하지 않는다.
const MESSAGES: Record<AppErrorCode, string> = {
  INVALID_URL:
    '유튜브 영상 URL이 아닙니다. youtube.com/watch?v=… 또는 youtu.be/… 형식으로 입력해 주세요.',
  VIDEO_NOT_FOUND: '영상을 찾을 수 없습니다. 비공개되었거나 삭제된 영상일 수 있습니다.',
  COMMENTS_DISABLED: '이 영상은 댓글이 꺼져 있어 분석할 수 없습니다.',
  NO_COMMENTS: '분석할 댓글이 없습니다. 댓글이 있는 다른 영상을 입력해 주세요.',
  YT_KEY_INVALID: 'YouTube API 키가 올바르지 않습니다. 설정에서 키를 확인해 주세요.',
  YT_QUOTA_EXCEEDED:
    '오늘의 YouTube API 사용량을 초과했습니다. 태평양 시간 자정에 초기화됩니다.',
  YT_FORBIDDEN:
    'YouTube API 키의 사용 권한이 제한되어 있습니다. 설정에서 키를 확인해 주세요.',
  CLAUDE_KEY_INVALID: 'Anthropic API 키가 올바르지 않습니다. 설정에서 키를 확인해 주세요.',
  CLAUDE_CREDIT: 'Anthropic 크레딧이 부족합니다. 콘솔에서 잔액을 확인해 주세요.',
  CLAUDE_RATE_LIMITED: '요청이 많아 잠시 후 다시 시도해 주세요.',
  CLAUDE_OVERLOADED: '요청이 많아 잠시 후 다시 시도해 주세요.',
  CLAUDE_REFUSAL: '이 콘텐츠는 분석할 수 없습니다.',
  CLAUDE_TRUNCATED: '분석 결과가 잘렸습니다. 다시 시도해 주세요.',
  NETWORK: '네트워크 연결을 확인해 주세요.',
  ABORTED: '', // 도달하면 안 되지만 방어적으로 처리 (아래에서 null 렌더)
  STORAGE_FULL: '저장 공간이 부족해 히스토리를 저장하지 못했습니다. 오래된 항목을 삭제해 주세요.',
  UNKNOWN: '알 수 없는 오류가 발생했습니다.',
};

// 키 발급 가이드 / 콘솔 링크.
const YT_GUIDE = 'https://console.cloud.google.com/apis/credentials';
const ANTHROPIC_KEYS = 'https://console.anthropic.com/settings/keys';
const ANTHROPIC_CONSOLE = 'https://console.anthropic.com/settings/billing';

const LINK_CLASS =
  'text-sm text-neutral-400 underline underline-offset-2 hover:text-neutral-200 focus-visible:ring-2 focus-visible:ring-neutral-400 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0a0a0a] focus-visible:outline-none';

const BUTTON_CLASS =
  'rounded-lg bg-white px-4 py-2 text-sm font-medium text-black hover:bg-neutral-200 focus-visible:ring-2 focus-visible:ring-neutral-400 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0a0a0a] focus-visible:outline-none';

function summarizeCause(cause: unknown): string | null {
  if (cause == null) return null;
  if (cause instanceof Error) return cause.message || cause.name;
  if (typeof cause === 'string') return cause;
  try {
    return String(cause);
  } catch {
    return null;
  }
}

interface ErrorBannerProps {
  error: AppError;
  onRetry?: () => void;
  onRetryAnalysisOnly?: () => void;
  onOpenSettings?: () => void;
}

export function ErrorBanner({
  error,
  onRetry,
  onRetryAnalysisOnly,
  onOpenSettings,
}: ErrorBannerProps) {
  // 취소는 에러가 아니다 — 도달하면 조용히 무시 (ADR-008).
  if (error.code === 'ABORTED') return null;

  const isKeyError =
    error.code === 'YT_KEY_INVALID' || error.code === 'CLAUDE_KEY_INVALID';
  const showSettings = isKeyError && Boolean(onOpenSettings);

  // 재시도 버튼: 분석만 다시 시도가 가능하면 우선 (YouTube 쿼터 절약, ADR-008).
  const retryHandler = onRetryAnalysisOnly ?? onRetry;
  const retryLabel = onRetryAnalysisOnly ? '분석만 다시 시도' : '다시 시도';
  const showRetry = error.retryable && Boolean(retryHandler);

  const causeSummary =
    error.code === 'UNKNOWN' ? summarizeCause(error.cause) : null;

  const hasGuideLink =
    error.code === 'YT_KEY_INVALID' ||
    error.code === 'CLAUDE_KEY_INVALID' ||
    error.code === 'CLAUDE_CREDIT';
  const hasActions = showSettings || showRetry || hasGuideLink;

  return (
    <div
      role="alert"
      className="rounded-lg border border-red-500/30 bg-red-500/10 p-4"
    >
      <p className="text-sm text-neutral-200">{MESSAGES[error.code]}</p>

      {causeSummary && (
        <p className="mt-1 text-xs text-neutral-500">상세: {causeSummary}</p>
      )}

      {hasActions && (
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
        {showSettings && (
          <button type="button" onClick={onOpenSettings} className={BUTTON_CLASS}>
            설정 열기
          </button>
        )}
        {showRetry && (
          <button type="button" onClick={retryHandler} className={BUTTON_CLASS}>
            {retryLabel}
          </button>
        )}

        {error.code === 'YT_KEY_INVALID' && (
          <a href={YT_GUIDE} target="_blank" rel="noopener noreferrer" className={LINK_CLASS}>
            YouTube API 키 발급 안내
          </a>
        )}
        {error.code === 'CLAUDE_KEY_INVALID' && (
          <a
            href={ANTHROPIC_KEYS}
            target="_blank"
            rel="noopener noreferrer"
            className={LINK_CLASS}
          >
            Anthropic API 키 발급 안내
          </a>
        )}
        {error.code === 'CLAUDE_CREDIT' && (
          <a
            href={ANTHROPIC_CONSOLE}
            target="_blank"
            rel="noopener noreferrer"
            className={LINK_CLASS}
          >
            Anthropic 콘솔 열기
          </a>
        )}
      </div>
      )}
    </div>
  );
}

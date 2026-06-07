import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi } from 'vitest';
import { ErrorBanner } from './ErrorBanner';
import { AppError, appError, type AppErrorCode } from '../types/errors';

// 코드별 기대 메시지 일부 — 매핑이 이 파일(ErrorBanner)에만 존재함을 검증한다 (ADR-008).
const EXPECTED: Record<Exclude<AppErrorCode, 'ABORTED'>, string> = {
  INVALID_URL: '유튜브 영상 URL이 아닙니다',
  VIDEO_NOT_FOUND: '영상을 찾을 수 없습니다',
  COMMENTS_DISABLED: '댓글이 꺼져 있어',
  NO_COMMENTS: '분석할 댓글이 없습니다',
  YT_KEY_INVALID: 'YouTube API 키가 올바르지 않습니다',
  YT_QUOTA_EXCEEDED: '사용량을 초과',
  YT_FORBIDDEN: '사용 권한이 제한',
  CLAUDE_KEY_INVALID: 'Anthropic API 키가 올바르지 않습니다',
  CLAUDE_CREDIT: '크레딧이 부족',
  CLAUDE_RATE_LIMITED: '요청이 많아',
  CLAUDE_OVERLOADED: '요청이 많아',
  CLAUDE_REFUSAL: '분석할 수 없습니다',
  CLAUDE_TRUNCATED: '결과가 잘렸습니다',
  NETWORK: '네트워크 연결을 확인',
  STORAGE_FULL: '저장 공간이 부족',
  UNKNOWN: '알 수 없는 오류',
};

describe('ErrorBanner', () => {
  it('renders a user message for every non-ABORTED error code', () => {
    for (const [code, snippet] of Object.entries(EXPECTED)) {
      const { unmount } = render(<ErrorBanner error={appError(code as AppErrorCode)} />);
      expect(screen.getByRole('alert')).toHaveTextContent(snippet);
      // 기술 용어가 노출되지 않는다 (UI_GUIDE 마이크로카피).
      expect(screen.getByRole('alert').textContent).not.toMatch(/쿼터|401|403|429/);
      unmount();
    }
  });

  it('renders nothing for ABORTED (취소는 에러가 아니다)', () => {
    const { container } = render(<ErrorBanner error={appError('ABORTED')} />);
    expect(container).toBeEmptyDOMElement();
  });

  it('shows 설정 열기 + 발급 안내 for YT_KEY_INVALID', async () => {
    const onOpenSettings = vi.fn();
    render(<ErrorBanner error={appError('YT_KEY_INVALID')} onOpenSettings={onOpenSettings} />);

    await userEvent.click(screen.getByRole('button', { name: '설정 열기' }));
    expect(onOpenSettings).toHaveBeenCalledOnce();
    expect(screen.getByRole('link', { name: 'YouTube API 키 발급 안내' })).toBeInTheDocument();
  });

  it('shows 설정 열기 + 발급 안내 for CLAUDE_KEY_INVALID', () => {
    render(<ErrorBanner error={appError('CLAUDE_KEY_INVALID')} onOpenSettings={vi.fn()} />);
    expect(screen.getByRole('button', { name: '설정 열기' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Anthropic API 키 발급 안내' })).toBeInTheDocument();
  });

  it('shows a console link for CLAUDE_CREDIT', () => {
    render(<ErrorBanner error={appError('CLAUDE_CREDIT')} />);
    expect(screen.getByRole('link', { name: 'Anthropic 콘솔 열기' })).toBeInTheDocument();
  });

  it('shows 다시 시도 for a retryable code and calls onRetry', async () => {
    const onRetry = vi.fn();
    render(<ErrorBanner error={appError('NETWORK')} onRetry={onRetry} />);

    const btn = screen.getByRole('button', { name: '다시 시도' });
    await userEvent.click(btn);
    expect(onRetry).toHaveBeenCalledOnce();
  });

  it('prefers 분석만 다시 시도 when onRetryAnalysisOnly is provided', async () => {
    const onRetry = vi.fn();
    const onRetryAnalysisOnly = vi.fn();
    render(
      <ErrorBanner
        error={appError('CLAUDE_OVERLOADED')}
        onRetry={onRetry}
        onRetryAnalysisOnly={onRetryAnalysisOnly}
      />,
    );

    await userEvent.click(screen.getByRole('button', { name: '분석만 다시 시도' }));
    expect(onRetryAnalysisOnly).toHaveBeenCalledOnce();
    expect(onRetry).not.toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: '다시 시도' })).toBeNull();
  });

  it('does not show a retry button for a non-retryable code', () => {
    render(<ErrorBanner error={appError('VIDEO_NOT_FOUND')} onRetry={vi.fn()} />);
    expect(screen.queryByRole('button', { name: '다시 시도' })).toBeNull();
  });

  it('exposes a cause summary for UNKNOWN (디버깅용, ADR-008)', () => {
    render(
      <ErrorBanner error={new AppError('UNKNOWN', false, { cause: new Error('boom') })} />,
    );
    expect(screen.getByRole('alert')).toHaveTextContent('boom');
  });
});

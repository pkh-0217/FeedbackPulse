import { render, screen, act } from '@testing-library/react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { Toast } from './Toast';

describe('Toast', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('renders the message', () => {
    render(<Toast message="히스토리 저장에 실패했습니다" onDone={vi.fn()} />);
    expect(screen.getByText('히스토리 저장에 실패했습니다')).toBeInTheDocument();
  });

  it('calls onDone after 4 seconds', () => {
    vi.useFakeTimers();
    const onDone = vi.fn();
    render(<Toast message="알림" onDone={onDone} />);

    expect(onDone).not.toHaveBeenCalled();
    act(() => {
      vi.advanceTimersByTime(4000);
    });
    expect(onDone).toHaveBeenCalledOnce();
  });
});

import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi } from 'vitest';
import { UrlInputForm } from './UrlInputForm';

describe('UrlInputForm', () => {
  it('autofocuses the input on mount', () => {
    render(<UrlInputForm busy={false} onSubmit={vi.fn()} onCancel={vi.fn()} />);
    expect(screen.getByLabelText('유튜브 영상 URL')).toHaveFocus();
  });

  it('does not show an inline error while the input is empty', () => {
    render(<UrlInputForm busy={false} onSubmit={vi.fn()} onCancel={vi.fn()} />);
    expect(screen.queryByText(/유튜브 영상 URL이 아닙니다/)).toBeNull();
  });

  it('shows an inline error for an invalid URL', async () => {
    render(<UrlInputForm busy={false} onSubmit={vi.fn()} onCancel={vi.fn()} />);
    await userEvent.type(screen.getByLabelText('유튜브 영상 URL'), 'not a url');
    expect(screen.getByText(/유튜브 영상 URL이 아닙니다/)).toBeInTheDocument();
  });

  it('calls onSubmit with the trimmed URL for a valid input', async () => {
    const onSubmit = vi.fn();
    render(<UrlInputForm busy={false} onSubmit={onSubmit} onCancel={vi.fn()} />);

    await userEvent.type(
      screen.getByLabelText('유튜브 영상 URL'),
      '  https://youtu.be/dQw4w9WgXcQ  ',
    );
    await userEvent.click(screen.getByRole('button', { name: '분석' }));
    expect(onSubmit).toHaveBeenCalledWith('https://youtu.be/dQw4w9WgXcQ');
  });

  it('does not submit an invalid URL', async () => {
    const onSubmit = vi.fn();
    render(<UrlInputForm busy={false} onSubmit={onSubmit} onCancel={vi.fn()} />);
    await userEvent.type(screen.getByLabelText('유튜브 영상 URL'), 'nope{Enter}');
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('shows a cancel button (not 분석) while busy and calls onCancel', async () => {
    const onCancel = vi.fn();
    render(
      <UrlInputForm busy onSubmit={vi.fn()} onCancel={onCancel} initialUrl="https://youtu.be/dQw4w9WgXcQ" />,
    );

    expect(screen.queryByRole('button', { name: '분석' })).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: '취소' }));
    expect(onCancel).toHaveBeenCalledOnce();
  });

  it('prefills the input from initialUrl', () => {
    render(
      <UrlInputForm
        busy={false}
        onSubmit={vi.fn()}
        onCancel={vi.fn()}
        initialUrl="https://youtu.be/dQw4w9WgXcQ"
      />,
    );
    expect(screen.getByLabelText('유튜브 영상 URL')).toHaveValue('https://youtu.be/dQw4w9WgXcQ');
  });
});

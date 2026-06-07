import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi } from 'vitest';
import { SettingsPanel } from './SettingsPanel';
import type { KeyValidation } from '../hooks/useSettings';

const idleValidation = { youtube: 'idle' as KeyValidation, openai: 'idle' as KeyValidation };

function renderPanel(overrides: Partial<Parameters<typeof SettingsPanel>[0]> = {}) {
  const props = {
    settings: null,
    validation: idleValidation,
    onSave: vi.fn(),
    onClearKeys: vi.fn(),
    onClose: vi.fn(),
    ...overrides,
  };
  render(<SettingsPanel {...props} />);
  return props;
}

describe('SettingsPanel', () => {
  it('shows the per-field invalid message', () => {
    renderPanel({ validation: { youtube: 'invalid', openai: 'idle' } });
    expect(screen.getByText('이 키로 API에 연결할 수 없습니다')).toBeInTheDocument();
  });

  it('shows a success indicator for a valid field', () => {
    renderPanel({ validation: { youtube: 'valid', openai: 'valid' } });
    expect(screen.getAllByText('연결됨')).toHaveLength(2);
  });

  it('shows a checking indicator while validating', () => {
    renderPanel({ validation: { youtube: 'checking', openai: 'idle' } });
    expect(screen.getByText('확인 중')).toBeInTheDocument();
  });

  it('calls onSave with the entered keys and selected model', async () => {
    const { onSave } = renderPanel();

    await userEvent.type(screen.getByLabelText('YouTube Data API 키'), 'yt-key');
    await userEvent.type(screen.getByLabelText('OpenAI API 키'), 'oa-key');
    await userEvent.click(screen.getByRole('radio', { name: /gpt-5-mini/ }));
    await userEvent.click(screen.getByRole('button', { name: '저장' }));

    expect(onSave).toHaveBeenCalledWith({
      youtubeApiKey: 'yt-key',
      openaiApiKey: 'oa-key',
      model: 'gpt-5-mini',
    });
  });

  it('prefills fields and model from existing settings', () => {
    renderPanel({
      settings: {
        v: 2,
        youtubeApiKey: 'existing-yt',
        openaiApiKey: 'existing-oa',
        model: 'gpt-5-nano',
      },
    });
    expect(screen.getByLabelText('YouTube Data API 키')).toHaveValue('existing-yt');
    expect(screen.getByRole('radio', { name: /gpt-5-nano/ })).toBeChecked();
  });

  it('requires one confirmation step before clearing keys', async () => {
    const { onClearKeys } = renderPanel();

    await userEvent.click(screen.getByRole('button', { name: '키 삭제' }));
    expect(onClearKeys).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole('button', { name: '삭제' }));
    expect(onClearKeys).toHaveBeenCalledOnce();
  });
});

import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi } from 'vitest';
import { HistoryList } from './HistoryList';
import type { HistoryEntry } from '../services/storage';

const entry: HistoryEntry = {
  id: 'h1',
  meta: {
    videoId: 'vid',
    title: '분석한 영상 제목',
    channelTitle: '채널명',
    commentCount: 100,
    thumbnailUrl: 'https://i.ytimg.com/vi/vid/mqdefault.jpg',
  },
  analyzedAt: '2026-06-07T14:30:00Z',
  analyzedCommentCount: 42,
  model: 'gpt-5.1',
  report: {
    sentiment: { positive: 10, negative: 2, neutral: 3 },
    summary: '',
    strengths: [],
    actionItems: [],
    keywords: [],
    representativeComments: [],
  },
};

function renderList(overrides: Partial<Parameters<typeof HistoryList>[0]> = {}) {
  const props = {
    entries: [entry],
    onSelect: vi.fn(),
    onReanalyze: vi.fn(),
    onRemove: vi.fn(),
    onClearAll: vi.fn(),
    onShowSample: vi.fn(),
    ...overrides,
  };
  render(<HistoryList {...props} />);
  return props;
}

describe('HistoryList', () => {
  it('renders an empty state with a prominent sample button', async () => {
    const { onShowSample } = renderList({ entries: [] });
    expect(screen.getByText(/아직 분석한 영상이 없습니다/)).toBeInTheDocument();

    const sampleBtn = screen.getByRole('button', { name: '샘플 리포트 보기' });
    expect(sampleBtn).toHaveClass('border'); // 텍스트 링크가 아닌 보조 버튼

    await userEvent.click(sampleBtn);
    expect(onShowSample).toHaveBeenCalledOnce();
  });

  it('renders entry meta (title, channel, date)', () => {
    renderList();
    expect(screen.getByText('분석한 영상 제목')).toBeInTheDocument();
    expect(screen.getByText('채널명')).toBeInTheDocument();
    expect(screen.getByText('2026.06.07 14:30')).toBeInTheDocument();
  });

  it('calls onSelect / onReanalyze / onRemove from item actions', async () => {
    const { onSelect, onReanalyze, onRemove } = renderList();

    await userEvent.click(screen.getByText('분석한 영상 제목'));
    expect(onSelect).toHaveBeenCalledWith(entry);

    await userEvent.click(screen.getByRole('button', { name: '다시 분석' }));
    expect(onReanalyze).toHaveBeenCalledWith(entry);

    await userEvent.click(screen.getByRole('button', { name: '항목 삭제' }));
    expect(onRemove).toHaveBeenCalledWith('h1');
  });

  it('requires one confirmation step before clearing all', async () => {
    const { onClearAll } = renderList();

    await userEvent.click(screen.getByRole('button', { name: '전체 삭제' }));
    expect(onClearAll).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole('button', { name: '삭제' }));
    expect(onClearAll).toHaveBeenCalledOnce();
  });
});

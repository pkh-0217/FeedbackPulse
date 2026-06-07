import { describe, it, expect, beforeEach, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import type { HistoryEntry } from '../services/storage';
import { appError } from '../types/errors';
import type { VideoMeta } from '../types/comment';
import type { Report } from '../types/report';

const h = vi.hoisted(() => ({
  loadHistory: vi.fn(),
  addHistory: vi.fn(),
  removeHistory: vi.fn(),
  clearHistory: vi.fn(),
}));

vi.mock('../services/storage', () => ({
  loadHistory: h.loadHistory,
  addHistory: h.addHistory,
  removeHistory: h.removeHistory,
  clearHistory: h.clearHistory,
}));

import { useHistory } from './useHistory';

const META: VideoMeta = {
  videoId: 'v1',
  title: 't',
  channelTitle: 'c',
  commentCount: 1,
  thumbnailUrl: 'https://i.ytimg.com/vi/v1/mqdefault.jpg',
};
const REPORT: Report = {
  sentiment: { positive: 1, negative: 0, neutral: 0 },
  summary: '',
  strengths: [],
  actionItems: [],
  keywords: [],
  representativeComments: [],
};
function entry(id: string): HistoryEntry {
  return {
    id,
    meta: META,
    analyzedAt: '2026-06-07T00:00:00.000Z',
    analyzedCommentCount: 1,
    model: 'gpt-5.1',
    report: REPORT,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  h.loadHistory.mockReturnValue([]);
});

describe('useHistory', () => {
  it('초기값은 loadHistory 결과', () => {
    h.loadHistory.mockReturnValue([entry('a')]);
    const { result } = renderHook(() => useHistory());
    expect(result.current.entries).toEqual([entry('a')]);
  });

  it('add 후 entries를 loadHistory로 재동기화하고 storageFailed: false', () => {
    const { result } = renderHook(() => useHistory());
    h.loadHistory.mockReturnValue([entry('a')]);

    let res!: { storageFailed: boolean };
    act(() => {
      res = result.current.add(entry('a'));
    });

    expect(h.addHistory).toHaveBeenCalledWith(entry('a'));
    expect(res).toEqual({ storageFailed: false });
    expect(result.current.entries).toEqual([entry('a')]);
  });

  it('add: STORAGE_FULL을 잡아서 storageFailed: true로 변환', () => {
    h.addHistory.mockImplementation(() => {
      throw appError('STORAGE_FULL');
    });
    const { result } = renderHook(() => useHistory());

    let res!: { storageFailed: boolean };
    act(() => {
      res = result.current.add(entry('a'));
    });

    expect(res).toEqual({ storageFailed: true });
  });

  it('remove 후 재동기화', () => {
    h.loadHistory.mockReturnValue([entry('a'), entry('b')]);
    const { result } = renderHook(() => useHistory());

    h.loadHistory.mockReturnValue([entry('b')]);
    act(() => {
      result.current.remove('a');
    });

    expect(h.removeHistory).toHaveBeenCalledWith('a');
    expect(result.current.entries).toEqual([entry('b')]);
  });

  it('clear 후 빈 목록', () => {
    h.loadHistory.mockReturnValue([entry('a')]);
    const { result } = renderHook(() => useHistory());

    h.loadHistory.mockReturnValue([]);
    act(() => {
      result.current.clear();
    });

    expect(h.clearHistory).toHaveBeenCalledTimes(1);
    expect(result.current.entries).toEqual([]);
  });
});

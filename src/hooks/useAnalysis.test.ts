import { describe, it, expect, beforeEach, vi } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { Comment, VideoMeta } from '../types/comment';
import type { Report } from '../types/report';
import type { Settings } from '../types/settings';
import { appError } from '../types/errors';

const h = vi.hoisted(() => ({
  fetchVideoMeta: vi.fn(),
  fetchComments: vi.fn(),
  analyzeComments: vi.fn(),
}));

vi.mock('../services/youtube', () => ({
  fetchVideoMeta: h.fetchVideoMeta,
  fetchComments: h.fetchComments,
}));
vi.mock('../services/openai', () => ({ analyzeComments: h.analyzeComments }));

import { useAnalysis } from './useAnalysis';

const SETTINGS: Settings = {
  v: 2,
  youtubeApiKey: 'yt',
  openaiApiKey: 'oa',
  model: 'gpt-5.1',
};

const URL = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
const VIDEO_ID = 'dQw4w9WgXcQ';

const META: VideoMeta = {
  videoId: VIDEO_ID,
  title: '영상',
  channelTitle: '채널',
  commentCount: 3,
  thumbnailUrl: `https://i.ytimg.com/vi/${VIDEO_ID}/mqdefault.jpg`,
};

const COMMENTS: Comment[] = [
  { id: 'c1', text: '정말 좋은 영상이에요', likeCount: 5 },
  { id: 'c2', text: '도움이 많이 됐습니다', likeCount: 10 },
  { id: 'c3', text: '다음 편 기대할게요', likeCount: 2 },
];

const REPORT: Report = {
  sentiment: { positive: 3, negative: 0, neutral: 0 },
  summary: '전반적으로 긍정적입니다.',
  strengths: [{ label: '친절한 설명', detail: '설명이 친절함' }],
  actionItems: [{ label: '자막 추가', detail: '자막이 없음', priority: 'high' }],
  keywords: [
    { text: '설명', mentionCount: 5 },
    { text: '도움', mentionCount: 3 },
  ],
  representativeComments: [],
};

function deferred<T>() {
  let resolve!: (v: T) => void;
  let reject!: (e: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

beforeEach(() => {
  vi.clearAllMocks();
  h.fetchVideoMeta.mockResolvedValue(META);
  h.fetchComments.mockResolvedValue(COMMENTS);
  h.analyzeComments.mockResolvedValue(REPORT);
});

describe('useAnalysis', () => {
  it('성공 경로: idle → fetching → analyzing → done', async () => {
    const { result } = renderHook(() => useAnalysis(SETTINGS));
    expect(result.current.state.status).toBe('idle');

    await act(async () => {
      await result.current.start(URL);
    });

    const state = result.current.state;
    expect(state.status).toBe('done');
    if (state.status === 'done') {
      expect(state.report).toEqual(REPORT);
      expect(state.meta).toEqual(META);
      expect(state.lowReliability).toBe(true); // 3개 < 10 → 신뢰도 낮음
      expect(state.analyzedCommentCount).toBe(3);
    }
    expect(h.fetchVideoMeta).toHaveBeenCalledWith(VIDEO_ID, 'yt', expect.any(AbortSignal));
    expect(h.analyzeComments).toHaveBeenCalledTimes(1);
  });

  it('fetching 단계에서 진행 카운트(onProgress)를 state에 반영', async () => {
    const fetchDeferred = deferred<Comment[]>();
    let progressCb: ((n: number) => void) | undefined;
    h.fetchComments.mockImplementation(
      (_id: string, _key: string, _signal: AbortSignal, onProgress?: (n: number) => void) => {
        progressCb = onProgress;
        return fetchDeferred.promise;
      },
    );

    const { result } = renderHook(() => useAnalysis(SETTINGS));

    let startPromise!: Promise<void>;
    act(() => {
      startPromise = result.current.start(URL);
    });

    await waitFor(() => expect(result.current.state.status).toBe('fetching'));

    act(() => {
      progressCb?.(100);
    });
    const fetching = result.current.state;
    expect(fetching.status).toBe('fetching');
    if (fetching.status === 'fetching') expect(fetching.fetched).toBe(100);

    await act(async () => {
      fetchDeferred.resolve(COMMENTS);
      await startPromise;
    });
    expect(result.current.state.status).toBe('done');
  });

  it('analyzing 단계의 stats(count/totalLikes/topComment) 계산', async () => {
    const analyzeDeferred = deferred<Report>();
    h.analyzeComments.mockReturnValue(analyzeDeferred.promise);

    const { result } = renderHook(() => useAnalysis(SETTINGS));
    let startPromise!: Promise<void>;
    act(() => {
      startPromise = result.current.start(URL);
    });

    await waitFor(() => expect(result.current.state.status).toBe('analyzing'));
    const analyzing = result.current.state;
    if (analyzing.status === 'analyzing') {
      expect(analyzing.stats.count).toBe(3);
      expect(analyzing.stats.totalLikes).toBe(17);
      expect(analyzing.stats.topComment).toEqual(COMMENTS[1]); // 좋아요 10 최다
    }

    await act(async () => {
      analyzeDeferred.resolve(REPORT);
      await startPromise;
    });
  });

  it('INVALID_URL: 서비스 호출 없이 즉시 error', async () => {
    const { result } = renderHook(() => useAnalysis(SETTINGS));
    await act(async () => {
      await result.current.start('not a youtube url');
    });

    const state = result.current.state;
    expect(state.status).toBe('error');
    if (state.status === 'error') {
      expect(state.error.code).toBe('INVALID_URL');
      expect(state.canRetryAnalysisOnly).toBe(false);
    }
    expect(h.fetchVideoMeta).not.toHaveBeenCalled();
    expect(h.fetchComments).not.toHaveBeenCalled();
  });

  it('settings가 null이면 no-op (방어적)', async () => {
    const { result } = renderHook(() => useAnalysis(null));
    await act(async () => {
      await result.current.start(URL);
    });
    expect(result.current.state.status).toBe('idle');
    expect(h.fetchVideoMeta).not.toHaveBeenCalled();
  });

  it('fetchComments 실패 → error(canRetryAnalysisOnly: false)', async () => {
    h.fetchComments.mockRejectedValue(appError('COMMENTS_DISABLED'));
    const { result } = renderHook(() => useAnalysis(SETTINGS));

    await act(async () => {
      await result.current.start(URL);
    });

    const state = result.current.state;
    expect(state.status).toBe('error');
    if (state.status === 'error') {
      expect(state.error.code).toBe('COMMENTS_DISABLED');
      expect(state.canRetryAnalysisOnly).toBe(false);
    }
    expect(h.analyzeComments).not.toHaveBeenCalled();
  });

  it('analyzeComments 실패 → error(canRetryAnalysisOnly: true)', async () => {
    h.analyzeComments.mockRejectedValue(appError('OPENAI_OVERLOADED'));
    const { result } = renderHook(() => useAnalysis(SETTINGS));

    await act(async () => {
      await result.current.start(URL);
    });

    const state = result.current.state;
    expect(state.status).toBe('error');
    if (state.status === 'error') {
      expect(state.error.code).toBe('OPENAI_OVERLOADED');
      expect(state.canRetryAnalysisOnly).toBe(true);
    }
  });

  it('retryAnalysisOnly: YouTube 재호출 없이 analyzeComments만 재실행해 done 도달', async () => {
    h.analyzeComments.mockRejectedValueOnce(appError('OPENAI_OVERLOADED'));
    const { result } = renderHook(() => useAnalysis(SETTINGS));

    await act(async () => {
      await result.current.start(URL);
    });
    expect(result.current.state.status).toBe('error');
    expect(h.fetchComments).toHaveBeenCalledTimes(1);

    h.analyzeComments.mockResolvedValueOnce(REPORT);
    await act(async () => {
      await result.current.retryAnalysisOnly();
    });

    expect(result.current.state.status).toBe('done');
    // YouTube는 재호출되지 않는다 (쿼터 절약).
    expect(h.fetchVideoMeta).toHaveBeenCalledTimes(1);
    expect(h.fetchComments).toHaveBeenCalledTimes(1);
    expect(h.analyzeComments).toHaveBeenCalledTimes(2);
  });

  it('retryAnalysisOnly: 보존된 댓글이 없으면 no-op', async () => {
    const { result } = renderHook(() => useAnalysis(SETTINGS));
    await act(async () => {
      await result.current.retryAnalysisOnly();
    });
    expect(result.current.state.status).toBe('idle');
    expect(h.analyzeComments).not.toHaveBeenCalled();
  });

  it('cancel: 진행 중 abort → 조용히 idle (error 아님)', async () => {
    const fetchDeferred = deferred<Comment[]>();
    let signalRef: AbortSignal | undefined;
    h.fetchComments.mockImplementation((_id: string, _key: string, signal: AbortSignal) => {
      signalRef = signal;
      return fetchDeferred.promise;
    });

    const { result } = renderHook(() => useAnalysis(SETTINGS));
    let startPromise!: Promise<void>;
    act(() => {
      startPromise = result.current.start(URL);
    });
    await waitFor(() => expect(result.current.state.status).toBe('fetching'));

    act(() => {
      result.current.cancel();
    });
    expect(result.current.state.status).toBe('idle');
    expect(signalRef?.aborted).toBe(true);

    // 진행 중이던 호출이 ABORTED로 reject돼도 error 상태로 새지 않는다.
    await act(async () => {
      fetchDeferred.reject(appError('ABORTED'));
      await startPromise;
    });
    expect(result.current.state.status).toBe('idle');
  });

  it('fetching 중 start 재호출은 무시 (이중 실행 방지)', async () => {
    const fetchDeferred = deferred<Comment[]>();
    h.fetchComments.mockReturnValue(fetchDeferred.promise);

    const { result } = renderHook(() => useAnalysis(SETTINGS));
    let firstStart!: Promise<void>;
    act(() => {
      firstStart = result.current.start(URL);
    });
    await waitFor(() => expect(result.current.state.status).toBe('fetching'));

    await act(async () => {
      await result.current.start(URL); // 무시돼야 함
    });
    expect(h.fetchVideoMeta).toHaveBeenCalledTimes(1);

    await act(async () => {
      fetchDeferred.resolve(COMMENTS);
      await firstStart;
    });
    expect(result.current.state.status).toBe('done');
  });

  it('reset: idle로 복귀하고 보존된 댓글 폐기 → retryAnalysisOnly no-op', async () => {
    h.analyzeComments.mockRejectedValue(appError('OPENAI_OVERLOADED'));
    const { result } = renderHook(() => useAnalysis(SETTINGS));
    await act(async () => {
      await result.current.start(URL);
    });
    expect(result.current.state.status).toBe('error');

    act(() => {
      result.current.reset();
    });
    expect(result.current.state.status).toBe('idle');

    await act(async () => {
      await result.current.retryAnalysisOnly();
    });
    expect(result.current.state.status).toBe('idle');
    expect(h.analyzeComments).toHaveBeenCalledTimes(1); // 재실행 안 됨
  });

  it('unmount 시 진행 중 요청을 abort', async () => {
    const fetchDeferred = deferred<Comment[]>();
    let signalRef: AbortSignal | undefined;
    h.fetchComments.mockImplementation((_id: string, _key: string, signal: AbortSignal) => {
      signalRef = signal;
      return fetchDeferred.promise;
    });

    const { result, unmount } = renderHook(() => useAnalysis(SETTINGS));
    act(() => {
      void result.current.start(URL);
    });
    await waitFor(() => expect(result.current.state.status).toBe('fetching'));

    unmount();
    expect(signalRef?.aborted).toBe(true);
  });
});

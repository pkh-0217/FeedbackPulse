import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { fetchVideoMeta, fetchComments, validateYoutubeKey } from './youtube';
import { AppError } from '../types/errors';
import type { AppErrorCode } from '../types/errors';

// 가짜 fetch Response — ok/status/json만 필요하다.
function jsonResponse(
  body: unknown,
  init: { ok?: boolean; status?: number } = {},
): Response {
  return {
    ok: init.ok ?? true,
    status: init.status ?? 200,
    json: async () => body,
  } as unknown as Response;
}

function commentPage(count: number, nextPageToken?: string): unknown {
  return {
    nextPageToken,
    items: Array.from({ length: count }, (_, i) => ({
      snippet: {
        topLevelComment: {
          id: `c${i}`,
          snippet: { textOriginal: `comment ${i}`, likeCount: i },
        },
      },
    })),
  };
}

function errorBody(reason?: string): unknown {
  return {
    error: {
      code: 403,
      message: 'boom',
      errors: reason ? [{ reason, domain: 'youtube.commentThread' }] : [],
    },
  };
}

async function expectCode(p: Promise<unknown>, code: AppErrorCode): Promise<void> {
  await expect(p).rejects.toMatchObject({ code });
}

const VIDEO_ID = 'dQw4w9WgXcQ';
const API_KEY = 'test-key';

describe('youtube service', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  describe('fetchVideoMeta', () => {
    it('maps snippet/statistics and constructs the thumbnail URL', async () => {
      vi.stubGlobal(
        'fetch',
        vi.fn(async () =>
          jsonResponse({
            items: [
              {
                snippet: { title: '제목', channelTitle: '채널명' },
                statistics: { commentCount: '1234' },
              },
            ],
          }),
        ),
      );

      const meta = await fetchVideoMeta(VIDEO_ID, API_KEY, new AbortController().signal);
      expect(meta).toEqual({
        videoId: VIDEO_ID,
        title: '제목',
        channelTitle: '채널명',
        commentCount: 1234, // number, not string
        thumbnailUrl: `https://i.ytimg.com/vi/${VIDEO_ID}/mqdefault.jpg`,
      });
    });

    it('throws VIDEO_NOT_FOUND when items is empty', async () => {
      vi.stubGlobal('fetch', vi.fn(async () => jsonResponse({ items: [] })));
      await expectCode(
        fetchVideoMeta(VIDEO_ID, API_KEY, new AbortController().signal),
        'VIDEO_NOT_FOUND',
      );
    });

    it('requests the videos endpoint with part=snippet,statistics', async () => {
      const fetchMock = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>(
        async () =>
          jsonResponse({
            items: [{ snippet: {}, statistics: { commentCount: '0' } }],
          }),
      );
      vi.stubGlobal('fetch', fetchMock);
      await fetchVideoMeta(VIDEO_ID, API_KEY, new AbortController().signal);
      const url = fetchMock.mock.calls[0][0] as string;
      expect(url).toContain('/youtube/v3/videos');
      expect(url).toContain('part=snippet%2Cstatistics');
      expect(url).toContain(`id=${VIDEO_ID}`);
      expect(url).toContain(`key=${API_KEY}`);
    });
  });

  describe('fetchComments', () => {
    it('collects up to 300 comments across 3 pages and reports progress', async () => {
      const fetchMock = vi.fn(async (url: string) => {
        if (url.includes('pageToken=p2')) return jsonResponse(commentPage(100, 'p3'));
        if (url.includes('pageToken=p3')) return jsonResponse(commentPage(100, undefined));
        return jsonResponse(commentPage(100, 'p2'));
      });
      vi.stubGlobal('fetch', fetchMock);

      const progress: number[] = [];
      const comments = await fetchComments(
        VIDEO_ID,
        API_KEY,
        new AbortController().signal,
        (n) => progress.push(n),
      );

      expect(comments).toHaveLength(300);
      expect(progress).toEqual([100, 200, 300]);
      expect(fetchMock).toHaveBeenCalledTimes(3);
      // 추출 필드 확인 (id/text/likeCount만)
      expect(comments[0]).toEqual({ id: 'c0', text: 'comment 0', likeCount: 0 });
    });

    it('stops early when there is no nextPageToken', async () => {
      const fetchMock = vi.fn(async () => jsonResponse(commentPage(80, undefined)));
      vi.stubGlobal('fetch', fetchMock);

      const progress: number[] = [];
      const comments = await fetchComments(
        VIDEO_ID,
        API_KEY,
        new AbortController().signal,
        (n) => progress.push(n),
      );

      expect(comments).toHaveLength(80);
      expect(progress).toEqual([80]);
      expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    it('requests commentThreads with relevance/maxResults=100/plainText', async () => {
      const fetchMock = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>(
        async () => jsonResponse(commentPage(10, undefined)),
      );
      vi.stubGlobal('fetch', fetchMock);
      await fetchComments(VIDEO_ID, API_KEY, new AbortController().signal);
      const url = fetchMock.mock.calls[0][0] as string;
      expect(url).toContain('/youtube/v3/commentThreads');
      expect(url).toContain('order=relevance');
      expect(url).toContain('maxResults=100');
      expect(url).toContain('textFormat=plainText');
      expect(url).toContain(`videoId=${VIDEO_ID}`);
    });

    it('maps commentsDisabled (403) to COMMENTS_DISABLED', async () => {
      vi.stubGlobal(
        'fetch',
        vi.fn(async () =>
          jsonResponse(errorBody('commentsDisabled'), { ok: false, status: 403 }),
        ),
      );
      await expectCode(
        fetchComments(VIDEO_ID, API_KEY, new AbortController().signal),
        'COMMENTS_DISABLED',
      );
    });

    it('maps quotaExceeded (403) to YT_QUOTA_EXCEEDED', async () => {
      vi.stubGlobal(
        'fetch',
        vi.fn(async () =>
          jsonResponse(errorBody('quotaExceeded'), { ok: false, status: 403 }),
        ),
      );
      await expectCode(
        fetchComments(VIDEO_ID, API_KEY, new AbortController().signal),
        'YT_QUOTA_EXCEEDED',
      );
    });

    it('maps 400 (no recognized reason) to YT_KEY_INVALID', async () => {
      vi.stubGlobal(
        'fetch',
        vi.fn(async () =>
          jsonResponse(errorBody('badRequest'), { ok: false, status: 400 }),
        ),
      );
      await expectCode(
        fetchComments(VIDEO_ID, API_KEY, new AbortController().signal),
        'YT_KEY_INVALID',
      );
    });

    it('maps other 403 (e.g. referrer restriction) to YT_FORBIDDEN', async () => {
      vi.stubGlobal(
        'fetch',
        vi.fn(async () =>
          jsonResponse(errorBody('ipRefererBlocked'), { ok: false, status: 403 }),
        ),
      );
      await expectCode(
        fetchComments(VIDEO_ID, API_KEY, new AbortController().signal),
        'YT_FORBIDDEN',
      );
    });

    it('maps 404 to VIDEO_NOT_FOUND', async () => {
      vi.stubGlobal(
        'fetch',
        vi.fn(async () => jsonResponse(errorBody(), { ok: false, status: 404 })),
      );
      await expectCode(
        fetchComments(VIDEO_ID, API_KEY, new AbortController().signal),
        'VIDEO_NOT_FOUND',
      );
    });

    it('maps an unexpected status to UNKNOWN and preserves the body as cause', async () => {
      const body = errorBody('whoKnows');
      vi.stubGlobal(
        'fetch',
        vi.fn(async () => jsonResponse(body, { ok: false, status: 500 })),
      );
      let thrown: unknown;
      try {
        await fetchComments(VIDEO_ID, API_KEY, new AbortController().signal);
      } catch (e) {
        thrown = e;
      }
      expect(thrown).toBeInstanceOf(AppError);
      expect((thrown as AppError).code).toBe('UNKNOWN');
      expect((thrown as AppError).cause).toBe(body);
    });

    it('maps a fetch TypeError (offline) to NETWORK', async () => {
      vi.stubGlobal(
        'fetch',
        vi.fn(async () => {
          throw new TypeError('Failed to fetch');
        }),
      );
      await expectCode(
        fetchComments(VIDEO_ID, API_KEY, new AbortController().signal),
        'NETWORK',
      );
    });

    it('maps an AbortError to ABORTED', async () => {
      const controller = new AbortController();
      vi.stubGlobal(
        'fetch',
        vi.fn(async () => {
          throw new DOMException('aborted', 'AbortError');
        }),
      );
      controller.abort();
      await expectCode(
        fetchComments(VIDEO_ID, API_KEY, controller.signal),
        'ABORTED',
      );
    });

    it('passes the abort signal to fetch', async () => {
      const controller = new AbortController();
      const fetchMock = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>(
        async () => jsonResponse(commentPage(5, undefined)),
      );
      vi.stubGlobal('fetch', fetchMock);
      await fetchComments(VIDEO_ID, API_KEY, controller.signal);
      const init = fetchMock.mock.calls[0][1] as RequestInit | undefined;
      expect(init?.signal).toBe(controller.signal);
    });
  });

  describe('validateYoutubeKey', () => {
    it('returns true when the videos call is ok', async () => {
      vi.stubGlobal('fetch', vi.fn(async () => jsonResponse({ items: [{}] })));
      await expect(validateYoutubeKey(API_KEY)).resolves.toBe(true);
    });

    it('returns false on 400 (invalid key)', async () => {
      vi.stubGlobal(
        'fetch',
        vi.fn(async () => jsonResponse(errorBody(), { ok: false, status: 400 })),
      );
      await expect(validateYoutubeKey(API_KEY)).resolves.toBe(false);
    });

    it('returns false on 403 (restricted key)', async () => {
      vi.stubGlobal(
        'fetch',
        vi.fn(async () =>
          jsonResponse(errorBody('ipRefererBlocked'), { ok: false, status: 403 }),
        ),
      );
      await expect(validateYoutubeKey(API_KEY)).resolves.toBe(false);
    });

    it('throws NETWORK (does not return false) on a fetch failure', async () => {
      vi.stubGlobal(
        'fetch',
        vi.fn(async () => {
          throw new TypeError('Failed to fetch');
        }),
      );
      await expectCode(validateYoutubeKey(API_KEY), 'NETWORK');
    });
  });
});

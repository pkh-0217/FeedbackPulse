import type { Comment, VideoMeta } from '../types/comment';
import { AppError, appError } from '../types/errors';

// YouTube Data API v3 래퍼 (ADR-002, ADR-012).
// 외부 네트워크 호출(youtube)은 반드시 이 모듈을 경유한다. 전역 fetch만 사용(axios 금지).
// 모든 실패는 AppError로 정규화한다 — raw fetch 에러가 새어 나가지 않게 한다.
// 사용자에게 보여줄 문구는 여기서 만들지 않는다(코드만 책임 — ErrorBanner 소관, ADR-008).

const API_BASE = 'https://www.googleapis.com/youtube/v3';
const MAX_PAGES = 3;
const PAGE_SIZE = 100;
// validateYoutubeKey가 쓰는 알려진 공개 영상 (최초의 유튜브 영상 "Me at the zoo").
const PROBE_VIDEO_ID = 'jNQXAC9IVRw';

// fetch가 던지는 예외(네트워크/취소)와 이미 정규화된 AppError를 일관되게 변환한다.
function toAppError(err: unknown): AppError {
  if (err instanceof AppError) return err;
  if (err instanceof DOMException && err.name === 'AbortError') {
    return appError('ABORTED', { cause: err });
  }
  // fetch는 네트워크 실패 시 TypeError를 던진다.
  if (err instanceof TypeError) return appError('NETWORK', { cause: err });
  return appError('UNKNOWN', { cause: err });
}

// YouTube 에러 응답의 errors[0].reason 추출 (없으면 undefined).
function extractReason(body: unknown): string | undefined {
  if (typeof body !== 'object' || body === null) return undefined;
  const error = (body as { error?: unknown }).error;
  if (typeof error !== 'object' || error === null) return undefined;
  const errors = (error as { errors?: unknown }).errors;
  if (!Array.isArray(errors) || errors.length === 0) return undefined;
  const reason = (errors[0] as { reason?: unknown }).reason;
  return typeof reason === 'string' ? reason : undefined;
}

// !ok 응답을 AppError로 매핑: reason 우선 검사 후 status 폴백 (ARCHITECTURE.md).
async function responseToError(res: Response): Promise<AppError> {
  let body: unknown;
  try {
    body = await res.json();
  } catch {
    body = undefined;
  }

  const reason = extractReason(body);
  if (reason === 'commentsDisabled') return appError('COMMENTS_DISABLED', { cause: body });
  if (reason === 'quotaExceeded') return appError('YT_QUOTA_EXCEEDED', { cause: body });

  switch (res.status) {
    case 400:
      return appError('YT_KEY_INVALID', { cause: body });
    case 404:
      return appError('VIDEO_NOT_FOUND', { cause: body });
    case 403:
      return appError('YT_FORBIDDEN', { cause: body });
    default:
      return appError('UNKNOWN', { cause: body });
  }
}

// GET 후 JSON 파싱까지의 공통 경로. 실패는 전부 AppError로 정규화.
async function getJson(url: string, signal: AbortSignal): Promise<unknown> {
  let res: Response;
  try {
    res = await fetch(url, { signal });
  } catch (err) {
    throw toAppError(err);
  }
  if (!res.ok) {
    throw await responseToError(res);
  }
  try {
    return await res.json();
  } catch (err) {
    throw toAppError(err);
  }
}

function videosUrl(videoId: string, apiKey: string): string {
  const params = new URLSearchParams({
    part: 'snippet,statistics',
    id: videoId,
    key: apiKey,
  });
  return `${API_BASE}/videos?${params.toString()}`;
}

function commentThreadsUrl(
  videoId: string,
  apiKey: string,
  pageToken?: string,
): string {
  const params = new URLSearchParams({
    part: 'snippet',
    videoId,
    order: 'relevance',
    maxResults: String(PAGE_SIZE),
    textFormat: 'plainText',
    key: apiKey,
  });
  if (pageToken) params.set('pageToken', pageToken);
  return `${API_BASE}/commentThreads?${params.toString()}`;
}

export async function fetchVideoMeta(
  videoId: string,
  apiKey: string,
  signal: AbortSignal,
): Promise<VideoMeta> {
  const data = (await getJson(videosUrl(videoId, apiKey), signal)) as {
    items?: Array<{
      snippet?: { title?: string; channelTitle?: string };
      statistics?: { commentCount?: string };
    }>;
  };

  const items = data?.items;
  if (!Array.isArray(items) || items.length === 0) {
    // 삭제/비공개 영상 → 빈 items.
    throw appError('VIDEO_NOT_FOUND', { cause: data });
  }

  const snippet = items[0].snippet ?? {};
  const statistics = items[0].statistics ?? {};

  return {
    videoId,
    title: snippet.title ?? '',
    channelTitle: snippet.channelTitle ?? '',
    commentCount: Number(statistics.commentCount ?? 0), // API는 문자열로 준다.
    // 썸네일은 API 응답이 아니라 직접 구성한다 (쿼터 절약 — ADR-002).
    thumbnailUrl: `https://i.ytimg.com/vi/${videoId}/mqdefault.jpg`,
  };
}

export async function fetchComments(
  videoId: string,
  apiKey: string,
  signal: AbortSignal,
  onProgress?: (fetched: number) => void,
): Promise<Comment[]> {
  const comments: Comment[] = [];
  let pageToken: string | undefined;

  for (let page = 0; page < MAX_PAGES; page++) {
    const data = (await getJson(
      commentThreadsUrl(videoId, apiKey, pageToken),
      signal,
    )) as {
      nextPageToken?: string;
      items?: Array<{
        snippet?: {
          topLevelComment?: {
            id?: string;
            snippet?: { textOriginal?: string; likeCount?: number };
          };
        };
      }>;
    };

    const items = Array.isArray(data?.items) ? data.items : [];
    for (const item of items) {
      const top = item?.snippet?.topLevelComment;
      const s = top?.snippet;
      if (!top || typeof top.id !== 'string' || !s) continue;
      // id/text/likeCount만 추출 — 답글·작성자명은 수집하지 않는다 (ADR-009 프라이버시).
      comments.push({
        id: top.id,
        text: s.textOriginal ?? '',
        likeCount: Number(s.likeCount ?? 0),
      });
    }

    onProgress?.(comments.length);

    pageToken = data?.nextPageToken;
    if (!pageToken) break; // 토큰 없으면 조기 종료 (300개 미만 영상).
  }

  return comments;
}

export async function validateYoutubeKey(apiKey: string): Promise<boolean> {
  // 알려진 공개 영상 1건으로 videos 호출(1유닛). ok면 유효, 400/403이면 무효.
  // 네트워크 예외는 false가 아니라 그대로 throw — 저장 허용 여부는 호출부가 결정한다 (ADR-012).
  let res: Response;
  try {
    res = await fetch(videosUrl(PROBE_VIDEO_ID, apiKey));
  } catch (err) {
    throw toAppError(err);
  }
  return res.ok;
}

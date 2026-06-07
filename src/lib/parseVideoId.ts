// URL → videoId 추출 (순수 함수). 실패 시 null 반환 — throw 금지 (호출부가 INVALID_URL로 매핑).

const VIDEO_ID_RE = /^[A-Za-z0-9_-]{11}$/;
const PATH_PREFIXES = ['shorts', 'live', 'embed'];

function asValidId(id: string | null | undefined): string | null {
  return id && VIDEO_ID_RE.test(id) ? id : null;
}

export function parseVideoId(input: string): string | null {
  if (typeof input !== 'string') return null;
  const trimmed = input.trim();
  if (!trimmed) return null;

  // 프로토콜 생략 허용 — URL()이 파싱할 수 있도록 보충
  const hasProtocol = /^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(trimmed);
  const candidate = hasProtocol ? trimmed : `https://${trimmed}`;

  let url: URL;
  try {
    url = new URL(candidate);
  } catch {
    return null;
  }

  // www. / m. 서브도메인 정규화
  const host = url.hostname.toLowerCase().replace(/^(www|m)\./, '');

  if (host === 'youtu.be') {
    return asValidId(url.pathname.split('/').filter(Boolean)[0]);
  }

  if (host === 'youtube.com') {
    if (url.pathname === '/watch') {
      return asValidId(url.searchParams.get('v'));
    }
    const segments = url.pathname.split('/').filter(Boolean);
    if (segments.length >= 2 && PATH_PREFIXES.includes(segments[0])) {
      return asValidId(segments[1]);
    }
  }

  return null;
}

# Step 4: youtube-service

## 읽어야 할 파일

먼저 아래 파일들을 읽고 프로젝트의 아키텍처와 설계 의도를 파악하라:

- `/docs/ARCHITECTURE.md` (서비스 시그니처 — youtube.ts, 에러 모델 매핑 규칙)
- `/docs/ADR.md` (ADR-002 YouTube Data API, ADR-012 키 검증)
- `/docs/PRD.md` (에러 케이스 표)
- `src/types/` 전체, `src/services/storage.ts` (이전 step 산출물)

이전 step에서 만들어진 코드를 꼼꼼히 읽고, 설계 의도를 이해한 뒤 작업하라.

## 작업

`src/services/youtube.ts`를 작성한다. **테스트(`src/services/youtube.test.ts`)를 먼저 작성하고 구현하라 (TDD).** 네트워크는 전역 `fetch`만 사용한다 (axios 금지).

```ts
export async function fetchVideoMeta(videoId: string, apiKey: string, signal: AbortSignal): Promise<VideoMeta>
export async function fetchComments(
  videoId: string, apiKey: string, signal: AbortSignal,
  onProgress?: (fetched: number) => void,
): Promise<Comment[]>
export async function validateYoutubeKey(apiKey: string): Promise<boolean>
```

구현 사양:

1. **`fetchVideoMeta`** — `GET https://www.googleapis.com/youtube/v3/videos?part=snippet,statistics&id={videoId}&key={apiKey}`
   - `items`가 비어 있으면 `appError('VIDEO_NOT_FOUND')`
   - `thumbnailUrl`은 API 응답이 아니라 `https://i.ytimg.com/vi/{videoId}/mqdefault.jpg` 직접 구성 (ADR-002 — 쿼터 절약)
   - `commentCount`는 `statistics.commentCount`를 number로 변환 (API는 문자열로 줌)

2. **`fetchComments`** — `GET https://www.googleapis.com/youtube/v3/commentThreads?part=snippet&videoId={id}&order=relevance&maxResults=100&textFormat=plainText&key={apiKey}`
   - `nextPageToken`으로 최대 3페이지 (최대 300개). 토큰 없으면 조기 종료
   - 각 페이지 수신 후 `onProgress(누적 개수)` 호출
   - 추출: `id`(topLevelComment.id), `text`(snippet.textOriginal), `likeCount`. 답글(replies)은 수집하지 않는다
   - 작성자명 등 다른 필드는 추출하지 마라 (프라이버시 — ADR-009)

3. **`validateYoutubeKey`** — 알려진 공개 영상 1건(예: `jNQXAC9IVRw` — 최초의 유튜브 영상)으로 `videos` 1회 호출. 응답 ok면 true, 400/403이면 false. 네트워크 예외는 throw하지 말고 false 반환 금지 — **네트워크 예외는 그대로 AppError(NETWORK)로 throw** (호출부가 "저장은 허용, 경고만"을 결정 — ADR-012)

4. **에러 매핑** (모든 fetch 공통 헬퍼로 정규화 — ARCHITECTURE.md 매핑 규칙):
   - 응답 `!ok` → 본문 JSON의 `error.errors[0].reason` 우선 검사: `commentsDisabled`→`COMMENTS_DISABLED`, `quotaExceeded`→`YT_QUOTA_EXCEEDED`
   - reason으로 분기 못 하면 status 폴백: 400→`YT_KEY_INVALID`, 404→`VIDEO_NOT_FOUND`, 403→`YT_FORBIDDEN`, 그 외→`UNKNOWN`
   - `TypeError`(fetch 네트워크 실패)→`NETWORK`, `DOMException` name `'AbortError'`→`ABORTED`
   - 모든 AppError에 `cause`로 원본 에러/응답 본문을 보존

5. **테스트** (`vi.stubGlobal('fetch', ...)` 모킹):
   - 정상 3페이지 수집(300개) + onProgress 호출 순서(100, 200, 300)
   - nextPageToken 부재 시 조기 종료 (1페이지 80개 등)
   - commentsDisabled / quotaExceeded / 400 키 무효 / 기타 403 / items 빈 배열 → 각 코드 매핑 확인
   - fetch가 TypeError throw → NETWORK
   - AbortController.abort() → ABORTED
   - validateYoutubeKey 성공/실패

## Acceptance Criteria

```bash
npm run build   # 컴파일 에러 없음
npm test        # 전체 테스트 통과
npm run lint    # ESLint 에러 없음
```

## 검증 절차

1. 위 AC 커맨드를 실행한다.
2. 아키텍처 체크리스트를 확인한다:
   - 모든 실패가 AppError로 정규화되는가? (raw fetch 에러가 새어 나가지 않는가)
   - 메시지 문자열을 만들지 않고 코드만 책임지는가? (사용자 문구는 ErrorBanner 소관)
3. 결과에 따라 `phases/0-mvp/index.json`의 step 4를 업데이트한다:
   - 성공 → `"status": "completed"`, `"summary": "산출물 한 줄 요약 (export 함수·에러 매핑 헬퍼)"`
   - 수정 3회 시도 후에도 실패 → `"status": "error"`, `"error_message": "구체적 에러 내용"`
   - 사용자 개입 필요 → `"status": "blocked"`, `"blocked_reason": "구체적 사유"` 후 즉시 중단

## 금지사항

- 실제 YouTube API를 호출하는 테스트를 작성하지 마라. 이유: 키가 없고, 네트워크 의존 테스트는 비결정적
- 사용자에게 보여줄 에러 메시지 문자열을 이 파일에 넣지 마라. 이유: 문구는 ErrorBanner 한 곳에만 (ADR-008)
- 답글(replies) 수집이나 작성자명 추출을 추가하지 마라. 이유: MVP 제외 + 프라이버시 원칙
- 자동 재시도 로직을 넣지 마라. 이유: 재시도는 사용자 버튼으로만 (ADR-008 — 쿼터 보호)
- 기존 테스트를 깨뜨리지 마라

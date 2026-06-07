# Step 2: lib-pure

## 읽어야 할 파일

먼저 아래 파일들을 읽고 프로젝트의 아키텍처와 설계 의도를 파악하라:

- `/docs/PRD.md` (F1 URL 형식 매트릭스, F2 리포트, 엣지 케이스)
- `/docs/ARCHITECTURE.md` (lib/ 역할, 테스트 전략)
- `/docs/ADR.md` (ADR-009 전처리 정책)
- `/docs/UI_GUIDE.md` (마이크로카피 — 숫자/날짜 형식)
- `src/types/comment.ts`, `src/types/report.ts`, `src/types/settings.ts`, `src/types/errors.ts` (step 1 산출물)

이전 step에서 만들어진 코드를 꼼꼼히 읽고, 설계 의도를 이해한 뒤 작업하라.

## 작업

`src/lib/`에 부수효과 없는 순수 함수 3개를 작성한다. **각 함수마다 테스트를 먼저 작성하고(TDD), 테스트가 통과하는 구현을 작성하라.** 이 step은 테스트 비중이 가장 큰 step이다.

1. **`src/lib/parseVideoId.ts`**
   ```ts
   export function parseVideoId(input: string): string | null
   ```
   - 지원 형식 (PRD F1): `youtube.com/watch?v=`, `youtu.be/`, `youtube.com/shorts/`, `youtube.com/live/`, `youtube.com/embed/`, `m.youtube.com/...`, `www.` 유무, 프로토콜(`https://`/`http://`) 생략 허용, 추가 쿼리 파라미터(`&t=`, `&list=`, `&si=` 등) 허용
   - videoId 형식: 정확히 11자 `[A-Za-z0-9_-]`. 검증 실패·비유튜브 도메인·파싱 불가 입력은 `null` 반환 (throw 금지 — 호출부가 INVALID_URL로 매핑)
   - 테스트: URL 변형 전체 매트릭스 + 잘못된 입력(빈 문자열, 일반 URL, 10자/12자 id, 허용 외 문자)

2. **`src/lib/preprocess.ts`**
   ```ts
   export interface PreprocessResult { comments: Comment[]; lowReliability: boolean }
   export function preprocess(comments: Comment[]): PreprocessResult
   ```
   - ① 빈 문자열/공백만/이모지만(이모지·공백·기호성 코드포인트로만 구성)인 댓글 제거 ② 개별 댓글 텍스트 500자 절단 ③ 필터 후 0개면 `appError('NO_COMMENTS')` throw ④ 필터 후 10개 미만이면 `lowReliability: true`
   - 입력 배열을 변형(mutate)하지 마라 — 새 배열/객체 반환
   - 테스트: 절단 경계(500자/501자), 이모지-only 제거, 공백 제거, 0개 throw, 9개/10개 경계의 lowReliability 플래그

3. **`src/lib/reportToText.ts`**
   ```ts
   export function reportToText(
     report: Report,
     meta: VideoMeta,
     info: { analyzedAt: string; analyzedCommentCount: number; model: ModelId },
   ): string
   ```
   - Report 전체를 마크다운 텍스트로 변환 (클립보드 복사용 — PRD F2)
   - 구성: 제목/채널/영상 링크(`https://www.youtube.com/watch?v={videoId}`)/분석 일시/분석 댓글 수/모델 → 감성 분포(개수+비율) → 강점 → 개선점 → 키워드 → 대표 댓글(원문 인용 + 좋아요 + 감성 라벨 + 토픽)
   - 형식 규칙 (UI_GUIDE): 숫자 천 단위 구분(`1,234`), 날짜 `2026.06.07 14:30` 형식, 감성은 한국어 라벨(긍정/부정/중립)
   - 테스트: 고정 입력에 대한 스냅샷(`toMatchSnapshot`) + 핵심 라인 포함 여부 단언

## Acceptance Criteria

```bash
npm run build   # 컴파일 에러 없음
npm test        # 전체 테스트 통과
npm run lint    # ESLint 에러 없음
```

## 검증 절차

1. 위 AC 커맨드를 실행한다.
2. 아키텍처 체크리스트를 확인한다:
   - `lib/` 함수들이 네트워크·localStorage·DOM에 일절 접근하지 않는 순수 함수인가?
   - 테스트가 PRD F1 URL 매트릭스를 전부 커버하는가?
3. 결과에 따라 `phases/0-mvp/index.json`의 step 2를 업데이트한다:
   - 성공 → `"status": "completed"`, `"summary": "산출물 한 줄 요약 (함수 시그니처 포함)"`
   - 수정 3회 시도 후에도 실패 → `"status": "error"`, `"error_message": "구체적 에러 내용"`
   - 사용자 개입 필요 → `"status": "blocked"`, `"blocked_reason": "구체적 사유"` 후 즉시 중단

## 금지사항

- `lib/`에서 fetch, localStorage, SDK를 호출하지 마라. 이유: lib은 순수 함수 전용 레이어 (ARCHITECTURE.md 패턴)
- parseVideoId에서 throw하지 마라. 이유: 시그니처가 `string | null` — 에러 매핑은 호출부 책임
- 11자 외 길이의 videoId를 통과시키지 마라. 이유: 네트워크 호출 전 차단이 설계 의도 (PRD F1)
- 기존 테스트를 깨뜨리지 마라

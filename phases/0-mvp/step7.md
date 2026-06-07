# Step 7: report-components

## 읽어야 할 파일

먼저 아래 파일들을 읽고 프로젝트의 아키텍처와 설계 의도를 파악하라:

- `/docs/UI_GUIDE.md` 전체 (색상·컴포넌트·타이포·안티패턴 — 이 step의 디자인 사양)
- `/docs/PRD.md` (F2 리포트 4섹션, F5 샘플 배너)
- `/docs/ADR.md` (ADR-007 순수 SVG/CSS 차트)
- `src/types/report.ts`, `src/types/comment.ts`, `src/lib/reportToText.ts`, `src/services/storage.ts` (이전 step 산출물)

이전 step에서 만들어진 코드를 꼼꼼히 읽고, 설계 의도를 이해한 뒤 작업하라.

## 작업

`src/components/`에 리포트 렌더링 컴포넌트들을 작성한다. **핵심 동작 테스트를 먼저 작성하고 구현하라 (TDD).** 모든 스타일은 UI_GUIDE.md의 토큰(카드 `rounded-lg bg-[#141414] border border-neutral-800 p-6`, 카드 제목 `text-sm font-medium text-neutral-400 uppercase tracking-wide` 등)을 따른다.

1. **`SentimentChart.tsx`** — `props: { sentiment: Report['sentiment'] }`
   - 가로 스택 바 1개를 **순수 div/CSS로 직접 렌더** (차트 라이브러리 금지 — ADR-007)
   - 색: 긍정 `#22c55e`, 부정 `#ef4444`, 중립 `#525252`. **색상 + 한국어 텍스트 라벨 + 개수/비율 수치 병기** (접근성 — 색에만 의존 금지)
   - 합계 0이어도 NaN 없이 렌더

2. **`StrengthsCard.tsx`** — `props: { title: string; items: string[] }` (강점/개선점 공용 리스트 카드. 개수 변동에 견디게)

3. **`KeywordList.tsx`** — `props: { keywords: string[] }` (태그형 나열, 무채색)

4. **`CommentQuote.tsx`** — `props: { comment: Report['representativeComments'][number]; videoId: string }`
   - 원문 그대로 표시 + 좋아요 수(천 단위 구분) + 감성 라벨(색+텍스트) + 토픽
   - 전체가 `https://www.youtube.com/watch?v={videoId}&lc={commentId}` 링크 (`target="_blank" rel="noopener noreferrer"`)

5. **`Skeleton.tsx`** — 리포트 섹션 형태를 따른 로딩 플레이스홀더 (`rounded bg-neutral-800 animate-pulse`)

6. **`SampleReportBanner.tsx`** — `props: { onAnalyzeMine(): void }` — "샘플 데이터입니다" 배너 + "내 영상 분석하기" 버튼 (앰버 계열 경고 구조)

7. **`ReportView.tsx`** — 컨테이너:
   ```ts
   props: {
     report: Report; meta: VideoMeta;
     analyzedAt: string; analyzedCommentCount: number; model: ModelId;
     lowReliability?: boolean; isSample?: boolean;
     onAnalyzeMine?(): void;       // isSample일 때 배너에 전달
     onCopied?(ok: boolean): void; // 복사 결과 → App이 Toast 표시
   }
   ```
   - 헤더: 썸네일(`meta.thumbnailUrl`) + 영상 제목(유튜브 링크) + 채널 + 분석 일시(`2026.06.07 14:30` 형식) + 분석 댓글 수 + 사용 모델
   - **"리포트 텍스트 복사" 버튼**: `reportToText()` 결과를 `navigator.clipboard.writeText`로 복사, 성공/실패를 `onCopied`로 통지
   - `lowReliability`면 앰버 경고 배너("댓글이 적어 신뢰도가 낮을 수 있습니다"), `isSample`이면 SampleReportBanner
   - 섹션 간 `space-y-8`, 등장 시 fade-in (0.4s) — 그 외 애니메이션 금지

8. **테스트** (Testing Library):
   - ReportView: 4섹션 + 헤더 메타 렌더, lowReliability 배너 조건부, isSample 배너 조건부
   - CommentQuote: 딥링크 href 정확성, 원문 그대로 출력
   - SentimentChart: 개수·비율 텍스트 병기, 합계 0 처리
   - 복사 버튼: `navigator.clipboard` 모킹 → reportToText 결과로 호출 + onCopied(true)

## Acceptance Criteria

```bash
npm run build   # 컴파일 에러 없음
npm test        # 전체 테스트 통과
npm run lint    # ESLint 에러 없음
```

## 검증 절차

1. 위 AC 커맨드를 실행한다.
2. 아키텍처 체크리스트 + UI_GUIDE 안티패턴 점검:
   - backdrop-blur / gradient 텍스트 / 보라·인디고 / 글로우 / rounded-2xl 남발 / 장식 orb가 없는가?
   - 컴포넌트가 서비스(fetch/SDK/localStorage)를 직접 호출하지 않는가?
   - 모든 인터랙티브 요소에 focus-visible 링이 있는가?
3. 결과에 따라 `phases/0-mvp/index.json`의 step 7을 업데이트한다:
   - 성공 → `"status": "completed"`, `"summary": "산출물 한 줄 요약 (컴포넌트 목록·ReportView props)"`
   - 수정 3회 시도 후에도 실패 → `"status": "error"`, `"error_message": "구체적 에러 내용"`
   - 사용자 개입 필요 → `"status": "blocked"`, `"blocked_reason": "구체적 사유"` 후 즉시 중단

## 금지사항

- 차트 라이브러리(recharts, chart.js 등)를 설치하지 마라. 이유: ADR-007 — 1종 차트에 과잉
- 컴포넌트에서 서비스/스토리지를 직접 호출하지 마라. 이유: CLAUDE.md CRITICAL — props와 콜백으로만
- 감성을 색상만으로 표현하지 마라. 이유: 접근성 요구사항 (PRD 비기능)
- UrlInputForm/SettingsPanel/HistoryList/ErrorBanner/Toast를 만들지 마라. 이유: step 8의 scope
- 기존 테스트를 깨뜨리지 마라

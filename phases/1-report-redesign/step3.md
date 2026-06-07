# Step 3: chart-components

## 읽어야 할 파일

먼저 아래 파일들을 읽고 프로젝트의 아키텍처와 설계 의도를 파악하라:

- `/docs/UI_GUIDE.md` (차트 스펙 — 도넛/가로 막대, 섹션 액센트 팔레트, 안티패턴 금지 목록)
- `/docs/ADR.md` (ADR-007 — 순수 SVG/CSS, 도넛·막대에도 유지)
- `src/components/SentimentChart.tsx`(+test), `src/components/KeywordList.tsx`, `src/components/ReportView.tsx`

## 작업

차트 컴포넌트 2종을 작업한다. **테스트를 먼저 작성하고 구현하라 (TDD).**

1. **`SentimentChart.tsx` — 가로 스택 바 → SVG 도넛 차트 전환** (UI_GUIDE 차트 스펙 그대로):
   - SVG `circle` + `stroke-dasharray`/`stroke-dashoffset` 원호 3개 (긍정 #22c55e / 부정 #ef4444 / 중립 #525252)
   - 중앙에 긍정률 大표기 (`text-3xl font-semibold tabular-nums`)
   - 우측 범례: 색 + 한국어 라벨 + 개수(천 단위 구분) + % 병기 (색상에만 의존하지 않음)
   - 접근성: `role="img"` + 수치 요약 `aria-label` (예: "긍정 60% 120개, 부정 20% 40개, 중립 20% 40개")
   - 합계 0이어도 NaN 없이 0% 렌더 (기존 엣지 유지)
   - 테스트 갱신: 도넛 렌더(원호 3개) + 중앙 긍정률 + 범례 수치 + aria-label + 합계 0

2. **`KeywordChart.tsx` 신규 — 키워드 TOP 10 가로 막대** (`KeywordList.tsx` 대체):
   - props: `{ keywords: Array<{ text: string; mentionCount: number }> }`
   - 막대 폭 = 해당 mentionCount / 최대 mentionCount 비율 (div 폭 기반 순수 CSS — SVG 불필요)
   - 막대 색 sky-500, 키워드명 + `N회` 병기
   - 리스트 시맨틱 `ol > li` 유지
   - 입력이 10개를 넘으면 10개만 렌더 (방어), 0개면 간결한 빈 상태 문구
   - 테스트 신규(`KeywordChart.test.tsx`): TOP 10 절단, 내림차순 표시(입력 순서 유지 확인), 횟수 표기, 빈 배열

3. **`ReportView.tsx`의 `KeywordList` 사용처를 `KeywordChart`로 교체** (import·JSX 스왑의 최소 수정 — 레이아웃 재구성은 step 5), 그 후 **`KeywordList.tsx` 삭제** (테스트 파일이 있으면 함께)

## Acceptance Criteria

```bash
npm run build   # 컴파일 에러 없음
npm test        # 전체 테스트 통과
npm run lint    # ESLint 에러 없음
```

## 검증 절차

1. 위 AC 커맨드를 실행한다.
2. 체크리스트:
   - `package.json`에 차트 라이브러리가 추가되지 않았는가? (ADR-007)
   - `KeywordList` 참조가 어디에도 남아 있지 않은가? (`grep -r "KeywordList" src/`)
   - 컴포넌트가 services를 직접 import하지 않는가? (props/콜백만)
3. 결과에 따라 `phases/1-report-redesign/index.json`의 step 3을 업데이트한다:
   - 성공 → `"status": "completed"`, `"summary": "산출물 한 줄 요약"`
   - 수정 3회 시도 후에도 실패 → `"status": "error"`, `"error_message": "구체적 에러 내용"`
   - 사용자 개입 필요 → `"status": "blocked"`, `"blocked_reason": "구체적 사유"` 후 즉시 중단

## 금지사항

- 차트 라이브러리(recharts/chart.js 등)를 설치하지 마라. 이유: ADR-007 — 순수 SVG/CSS가 결정사항
- UI_GUIDE 안티패턴(글래스모피즘, 보라/인디고, 글로우, gradient orb)을 쓰지 마라
- 색상에만 의존하는 표현을 만들지 마라. 이유: 접근성 — 라벨·수치 병기 (PRD 비기능 요구사항)
- 컴포넌트에서 fetch/SDK/localStorage를 호출하지 마라. 이유: CLAUDE.md CRITICAL
- 이 step에서 ReportView 레이아웃을 재구성하지 마라. 이유: step 5의 범위

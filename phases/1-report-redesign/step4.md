# Step 4: insight-components

## 읽어야 할 파일

먼저 아래 파일들을 읽고 프로젝트의 아키텍처와 설계 의도를 파악하라:

- `/docs/UI_GUIDE.md` (섹션 액센트 팔레트, 리포트 항목 위계 label/detail, KPI 카드 스펙, 카드/타이포 규칙)
- `/docs/PRD.md` (F2 — KPI 카드 4개·강점/액션 아이템 구성)
- `/docs/ADR.md` (ADR-015 — label/detail 분리·priority의 설계 의도)
- `src/components/StrengthsCard.tsx`, `src/types/report.ts` (v2)

## 작업

인사이트 카드 3종을 작업한다. **테스트를 먼저 작성하고 구현하라 (TDD).**

1. **`StrengthsCard.tsx` — 강점 전용으로 개편** (기존 `{title, items: string[]}` 공용 카드에서 변경):
   - props: `{ strengths: Array<{ label: string; detail: string }> }`
   - 항목 2단 표기: label `text-sm font-medium text-white` + detail `text-sm text-neutral-400` (UI_GUIDE 위계)
   - green-500 액센트 체크 아이콘 (SVG 인라인, strokeWidth 1.5, 아이콘 컨테이너 금지)
   - 항목 수 변동(3~7개)에 견딜 것

2. **`ActionItemsCard.tsx` 신규 — "액션 아이템" 카드**:
   - props: `{ actionItems: Array<{ label: string; detail: string; priority: 'high' | 'medium' | 'low' }> }`
   - label/detail 2단 표기 (StrengthsCard와 동일 위계), amber-500 액센트
   - **우선순위 뱃지**: 높음=red / 중간=amber / 낮음=neutral — **색 + 한국어 텍스트 병기** (색상에만 의존 금지)
   - 표시는 입력 순서 그대로 (high 우선 정렬은 openai.ts `toReport` 책임 — 재정렬하지 마라)
   - 테스트(`ActionItemsCard.test.tsx`): label/detail 표기, 뱃지 한국어 라벨(높음/중간/낮음), 입력 순서 유지

3. **`KpiCards.tsx` 신규 — KPI 요약 카드 4개** (UI_GUIDE KPI 스펙 그대로):
   - props는 **Report에서 파생 가능한 데이터만** (히스토리 재표시 호환 — 예: `{ report: Report; analyzedCommentCount: number }`)
   - 카드 4개: ① 긍정 비율 % (green, **부정>긍정이면 red**) ② 분석 댓글 수 ③ 높은 우선순위 액션 n건 ④ TOP 키워드(keywords[0])
   - 수치 `text-3xl font-semibold tabular-nums`, 천 단위 구분
   - 데스크톱 4열 / 모바일 2×2 grid
   - 테스트(`KpiCards.test.tsx`): 4개 카드 수치 계산(긍정률 반올림, high 개수, TOP 키워드), 부정>긍정 시 red 클래스, 합계 0 방어

## Acceptance Criteria

```bash
npm run build   # 컴파일 에러 없음
npm test        # 전체 테스트 통과
npm run lint    # ESLint 에러 없음
```

## 검증 절차

1. 위 AC 커맨드를 실행한다.
2. 체크리스트:
   - KpiCards가 Report(+analyzedCommentCount) 외의 데이터를 요구하지 않는가? (히스토리 항목으로도 그대로 렌더 가능해야 함)
   - 우선순위가 색상 외에 텍스트로도 표시되는가?
   - 컴포넌트가 services를 직접 import하지 않는가?
3. 결과에 따라 `phases/1-report-redesign/index.json`의 step 4를 업데이트한다:
   - 성공 → `"status": "completed"`, `"summary": "산출물 한 줄 요약"`
   - 수정 3회 시도 후에도 실패 → `"status": "error"`, `"error_message": "구체적 에러 내용"`
   - 사용자 개입 필요 → `"status": "blocked"`, `"blocked_reason": "구체적 사유"` 후 즉시 중단

## 금지사항

- ActionItemsCard에서 priority로 재정렬하지 마라. 이유: 정렬은 `toReport`의 단일 책임 (ADR-015) — UI 중복 정렬은 책임 경계를 흐림
- UI_GUIDE 안티패턴(보라/인디고, 글래스모피즘, 글로우, 균일 rounded-2xl)을 쓰지 마라
- 이모지·느낌표를 마이크로카피에 쓰지 마라 (UI_GUIDE)
- 컴포넌트에서 fetch/SDK/localStorage를 호출하지 마라. 이유: CLAUDE.md CRITICAL
- 이 step에서 ReportView 레이아웃을 재구성하지 마라. 이유: step 5의 범위 (StrengthsCard props 변경에 따른 호출부 최소 수정은 허용)

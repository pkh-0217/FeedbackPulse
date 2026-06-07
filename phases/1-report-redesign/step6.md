# Step 6: progress-and-entry

## 읽어야 할 파일

먼저 아래 파일들을 읽고 프로젝트의 아키텍처와 설계 의도를 파악하라:

- `/docs/UI_GUIDE.md` (진행 스텝퍼 스펙, 빈 상태 보조 버튼 스펙)
- `/docs/PRD.md` (일반 분석 플로우 — 3단계 스텝퍼, F3 빈 상태)
- `src/components/ProgressSteps.tsx`, `src/components/HistoryList.tsx`(+test), `src/hooks/useAnalysis.ts` (AnalysisState 타입)

## 작업

진행 화면과 진입 동선을 개선한다. **테스트를 먼저 작성하고 구현하라 (TDD).**

1. **`ProgressSteps.tsx` — 3단계 스텝퍼로 개편** (UI_GUIDE 스텝퍼 스펙 그대로):
   - 3단계: ① 댓글 수집 → ② AI 분석 → ③ 리포트
   - 상태 표현: 완료=green-500 체크 아이콘 / 진행 중=스피너 / 대기=`text-neutral-500`
   - 진행 중 단계 아래에 기존 상세 유지: 수집 중 `댓글 수집 중 (n/300)` 카운트, 분석 중 수집 통계 미리보기(댓글 수/총 좋아요/최다 좋아요 댓글)
   - `aria-live="polite"` 유지, `AnalysisState` 타입만 import (서비스 미접근) 유지
   - **기존 테스트가 없으므로 신규 작성** (`ProgressSteps.test.tsx`): fetching 상태 → 1단계 스피너+카운트+2·3단계 대기, analyzing 상태 → 1단계 체크+2단계 스피너+통계, 단계 라벨 3개 렌더

2. **`HistoryList.tsx` — 빈 상태의 샘플 동선 격상**:
   - 빈 상태에서 "샘플 리포트 보기"를 텍스트 링크 → **눈에 띄는 보조 버튼**으로 (UI_GUIDE 빈 상태 스펙: `rounded-lg border border-neutral-700 text-neutral-200 hover:bg-neutral-900 px-4 py-2`)
   - 첫 방문에서 리디자인된 리포트로 바로 진입하는 핵심 동선 — 기존 `onShowSample` 콜백 연결 유지
   - 목록/삭제/다시 분석 등 나머지 동작 불변
   - 테스트 갱신: 빈 상태에서 버튼 역할(role="button" 또는 button 요소)로 렌더 + 클릭 시 `onShowSample` 호출

## Acceptance Criteria

```bash
npm run build   # 컴파일 에러 없음
npm test        # 전체 테스트 통과
npm run lint    # ESLint 에러 없음
```

## 검증 절차

1. 위 AC 커맨드를 실행한다.
2. 체크리스트:
   - ProgressSteps가 여전히 `AnalysisState` 타입만 의존하는가? (서비스/훅 직접 호출 없음)
   - `aria-live="polite"`가 유지되는가?
3. 결과에 따라 `phases/1-report-redesign/index.json`의 step 6을 업데이트한다:
   - 성공 → `"status": "completed"`, `"summary": "산출물 한 줄 요약"`
   - 수정 3회 시도 후에도 실패 → `"status": "error"`, `"error_message": "구체적 에러 내용"`
   - 사용자 개입 필요 → `"status": "blocked"`, `"blocked_reason": "구체적 사유"` 후 즉시 중단

## 금지사항

- `useAnalysis` 상태 머신의 상태 형태를 바꾸지 마라. 이유: 이 step은 표현(컴포넌트)만 — 상태 머신은 ARCHITECTURE.md 결정사항
- 허용 목록 외 애니메이션(스텝 전환 효과 등)을 추가하지 마라 (UI_GUIDE — 스피너/pulse만)
- 빈 상태에 장식 일러스트를 넣지 마라 (UI_GUIDE)
- 컴포넌트에서 fetch/SDK/localStorage를 호출하지 마라. 이유: CLAUDE.md CRITICAL
- 기존 테스트를 깨뜨리지 마라

# Step 9: app-integration

## 읽어야 할 파일

먼저 아래 파일들을 읽고 프로젝트의 아키텍처와 설계 의도를 파악하라:

- `/docs/PRD.md` (사용자 플로우 전체 — 최초 방문/일반 분석/히스토리 재열람, F5 샘플 리포트)
- `/docs/ARCHITECTURE.md` (데이터 흐름, 샘플 리포트 주입 방식)
- `/docs/ADR.md` (ADR-013 샘플 리포트 내장)
- `/docs/UI_GUIDE.md` (레이아웃 — max-w-5xl, 좌측 정렬)
- `src/hooks/` 3개, `src/components/` 전체, `src/services/storage.ts`, `src/fixtures/` 없음 확인 (이전 step 산출물)

이전 step에서 만들어진 코드를 꼼꼼히 읽고, 설계 의도를 이해한 뒤 작업하라.

## 작업

샘플 fixture를 만들고 App.tsx에서 전체를 조립한다. **App 플로우 테스트를 먼저 작성하고 구현하라 (TDD).**

1. **`src/fixtures/sampleReport.ts`** — 가상의 영상 1건의 완성 데이터:
   ```ts
   export const SAMPLE_META: VideoMeta
   export const SAMPLE_REPORT: Report            // Report 타입 그대로 — 타입 검사로 스키마 동기화 강제 (ADR-013)
   export const SAMPLE_ANALYZED_AT: string
   export const SAMPLE_COMMENT_COUNT: number
   ```
   - 한국어 크리에이터 영상을 가정한 그럴듯한 내용 (감성 분포 합계 = 분석 댓글 수, 강점/개선점 각 4~5개, 키워드 6~8개, 대표 댓글 5개 — 원문·좋아요·감성·토픽 포함). videoId는 `"sample00000"` 같은 명백한 가짜 11자

2. **`src/App.tsx`** — 전체 조립 (PRD 사용자 플로우 그대로):
   - 레이아웃: `max-w-5xl mx-auto`, 헤더(앱 이름 + 설정 아이콘 — **키 미설정 시 표시점 dot**), URL 히어로, 본문
   - `useSettings`/`useHistory`/`useAnalysis` 연결
   - **키 미설정 가드**: URL 제출 시 settings가 null이면 "API 키 설정이 필요합니다" 안내 + 설정 패널 열기 버튼, **입력 URL은 state에 보존** → 설정 저장 후 그 URL로 바로 분석 가능
   - 상태별 렌더: idle(히스토리 목록 + 샘플 링크) / fetching·analyzing(ProgressSteps + 취소) / done(ReportView) / error(ErrorBanner — retry·retryAnalysisOnly·openSettings 콜백 연결)
   - **done 진입 시 1회만** `HistoryEntry` 생성(`crypto.randomUUID()`) 후 `useHistory.add` — `storageFailed`면 "히스토리 저장 실패" Toast (리포트 표시는 막지 않음)
   - **샘플 리포트**: 파이프라인을 거치지 않고 fixture를 ReportView에 직접 렌더 (`isSample`, 히스토리 미저장), "내 영상 분석하기" → 샘플 닫고 URL 입력 포커스
   - 히스토리: 항목 클릭 → 저장된 리포트 즉시 표시(API 호출 없음), "다시 분석" → 해당 영상 URL로 `start` 재실행
   - `isStorageAvailable()` false면 상단에 "설정/히스토리가 저장되지 않습니다" 배너
   - 복사 결과 Toast("복사되었습니다"/"복사에 실패했습니다")
   - step 0의 플레이스홀더 App.test.tsx는 새 동작에 맞게 갱신

3. **통합 테스트** (`src/App.test.tsx`, 서비스 모킹):
   - 키 미설정 + URL 제출 → 안내 표시 + URL 보존 (입력값 유지 확인)
   - 정상 분석 플로우: URL 제출 → 진행 표시 → 리포트 렌더 + addHistory 호출 1회
   - 샘플 리포트: 클릭 → 배너와 함께 렌더, addHistory 호출 없음
   - 히스토리 클릭 → 저장된 리포트 표시 (서비스 미호출)
   - 분석 실패 → ErrorBanner 표시

4. **최종 검증**: 전체 AC 통과 후 `npm run build` 산출물(`dist/`)이 생성되는지 확인.

## Acceptance Criteria

```bash
npm run build   # 컴파일 에러 없음 + dist/ 생성
npm test        # 전체 테스트 통과
npm run lint    # ESLint 에러 없음
```

## 검증 절차

1. 위 AC 커맨드를 실행한다.
2. 아키텍처 체크리스트를 확인한다:
   - 외부 네트워크 호출이 services/ 두 파일에만 존재하는가? (`grep -rn "fetch(" src/`, `grep -rn "from '@anthropic-ai/sdk'" src/`)
   - localStorage 접근이 storage.ts에만 존재하는가?
   - `.env` 파일·하드코딩 키가 없는가? (`grep -rn "sk-ant" src/` 빈 결과)
   - 빌드 산출물에 비밀이 없는가?
3. 결과에 따라 `phases/0-mvp/index.json`의 step 9를 업데이트한다:
   - 성공 → `"status": "completed"`, `"summary": "산출물 한 줄 요약 (조립 완료·테스트 수)"`
   - 수정 3회 시도 후에도 실패 → `"status": "error"`, `"error_message": "구체적 에러 내용"`
   - 사용자 개입 필요 → `"status": "blocked"`, `"blocked_reason": "구체적 사유"` 후 즉시 중단

## 금지사항

- 샘플 리포트를 히스토리에 저장하지 마라. 이유: PRD F5 명시
- 샘플 데이터를 분석 파이프라인에 통과시키지 마라. 이유: done 상태 직접 주입이 설계 (ARCHITECTURE.md) — 네트워크·키 없이 동작해야 한다
- 라우터(react-router 등)를 도입하지 마라. 이유: 단일 화면 SPA — 404 폴백 불필요 (ARCHITECTURE.md 빌드·배포)
- 히스토리 저장 실패가 리포트 표시를 막게 하지 마라. 이유: 저장은 부가 기능 (ADR-008 원칙)
- 이 step에 명시되지 않은 새 기능(PDF 내보내기, 공유 링크 등)을 추가하지 마라. 이유: MVP 제외 사항
- 기존 테스트를 깨뜨리지 마라 (필요한 갱신은 step 0 플레이스홀더 테스트만)

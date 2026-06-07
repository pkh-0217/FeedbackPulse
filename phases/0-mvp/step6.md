# Step 6: hooks

## 읽어야 할 파일

먼저 아래 파일들을 읽고 프로젝트의 아키텍처와 설계 의도를 파악하라:

- `/docs/ARCHITECTURE.md` (데이터 흐름과 상태 머신, 상태 관리 섹션 — 이 step의 사양 원본)
- `/docs/ADR.md` (ADR-008 단계별 복구, ADR-010 AbortController, ADR-012 키 검증)
- `src/types/` 전체, `src/lib/parseVideoId.ts`, `src/lib/preprocess.ts` (이전 step 산출물)
- `src/services/storage.ts`, `src/services/youtube.ts`, `src/services/claude.ts` (이전 step 산출물)

이전 step에서 만들어진 코드를 꼼꼼히 읽고, 설계 의도를 이해한 뒤 작업하라.

## 작업

`src/hooks/`에 커스텀 훅 3개를 작성한다. **테스트를 먼저 작성하고 구현하라 (TDD).** 테스트는 `renderHook` + `act` (@testing-library/react), 서비스 모듈은 `vi.mock`으로 모킹.

1. **`src/hooks/useSettings.ts`**
   ```ts
   type KeyValidation = 'idle' | 'checking' | 'valid' | 'invalid';
   function useSettings(): {
     settings: Settings | null;                  // null = 미설정 (분석 가드용)
     save(next: { youtubeApiKey: string; anthropicApiKey: string; model: ModelId }): Promise<void>;
     clearKeys(): void;
     validation: { youtube: KeyValidation; anthropic: KeyValidation };
     storageAvailable: boolean;
   }
   ```
   - 초기값은 `loadSettings()`. `save`는 ① 필드별 validation을 `checking`으로 ② `validateYoutubeKey`/`validateAnthropicKey` 병렬 호출 → 필드별 `valid`/`invalid` ③ **검증 실패해도 저장은 수행** (ADR-012 — 경고만). 검증 호출이 NETWORK 등으로 throw하면 해당 필드는 `invalid`로 두되 저장은 진행

2. **`src/hooks/useHistory.ts`**
   ```ts
   function useHistory(): {
     entries: HistoryEntry[];
     add(e: HistoryEntry): { storageFailed: boolean };   // STORAGE_FULL을 잡아서 플래그로 변환
     remove(id: string): void;
     clear(): void;
   }
   ```
   - 각 변이 후 `loadHistory()`로 state 재동기화

3. **`src/hooks/useAnalysis.ts`** — 분석 파이프라인 상태 머신 + 오케스트레이션. 상태 타입:
   ```ts
   type AnalysisState =
     | { status: 'idle' }
     | { status: 'fetching'; fetched: number }
     | { status: 'analyzing'; stats: { count: number; totalLikes: number; topComment: Comment | null } }
     | { status: 'done'; report: Report; meta: VideoMeta; lowReliability: boolean; analyzedCommentCount: number }
     | { status: 'error'; error: AppError; canRetryAnalysisOnly: boolean };
   function useAnalysis(settings: Settings | null): {
     state: AnalysisState;
     start(url: string): Promise<void>;
     retryAnalysisOnly(): Promise<void>;
     cancel(): void;
     reset(): void;
   }
   ```
   파이프라인 (ARCHITECTURE.md 데이터 흐름 그대로):
   - `start`: `parseVideoId` 실패 → error(INVALID_URL, 네트워크 호출 전 차단). settings null이면 시작하지 않음 (가드는 컴포넌트 책임이지만 방어적으로 no-op)
   - fetchVideoMeta → fetchComments(onProgress→fetched 갱신) → preprocess → analyzing(stats 계산) → analyzeComments → done
   - **부분 실패 복구**: analyzing 단계 실패 시 전처리된 `Comment[]`와 `VideoMeta`를 ref에 보존 → `canRetryAnalysisOnly: true`. `retryAnalysisOnly()`는 YouTube 재호출 없이 `analyzeComments`만 재실행
   - **취소**: 분석 1회당 AbortController 1개 소유, 전 단계에 signal 전파. `cancel()` → abort → **조용히 idle 복귀** (ABORTED는 error 상태로 만들지 않는다). 컴포넌트 unmount 시에도 abort
   - **이중 실행 방지**: fetching/analyzing 중 `start` 재호출은 no-op
   - 히스토리 저장은 이 훅의 책임이 아니다 — done 상태를 보고 App이 수행 (step 9)

4. **테스트** (상태 전이 전체):
   - 성공 경로: idle → fetching(진행 카운트) → analyzing(stats) → done
   - INVALID_URL: 서비스 호출 없이 즉시 error
   - fetchComments 실패 → error(canRetryAnalysisOnly: false)
   - analyzeComments 실패 → error(canRetryAnalysisOnly: true) → retryAnalysisOnly로 youtube 서비스 재호출 없이 done 도달
   - cancel → idle (error 아님)
   - fetching 중 start 재호출 무시
   - useSettings: 검증 상태 전이(idle→checking→valid/invalid), 검증 실패에도 저장됨
   - useHistory: add 후 entries 갱신, STORAGE_FULL → storageFailed: true

## Acceptance Criteria

```bash
npm run build   # 컴파일 에러 없음
npm test        # 전체 테스트 통과
npm run lint    # ESLint 에러 없음
```

## 검증 절차

1. 위 AC 커맨드를 실행한다.
2. 아키텍처 체크리스트를 확인한다:
   - 훅이 서비스 함수만 호출하고 fetch/SDK/localStorage를 직접 만지지 않는가?
   - 전역 스토어 없이 useState/useRef로만 구성됐는가?
3. 결과에 따라 `phases/0-mvp/index.json`의 step 6을 업데이트한다:
   - 성공 → `"status": "completed"`, `"summary": "산출물 한 줄 요약 (훅 3개의 반환 시그니처)"`
   - 수정 3회 시도 후에도 실패 → `"status": "error"`, `"error_message": "구체적 에러 내용"`
   - 사용자 개입 필요 → `"status": "blocked"`, `"blocked_reason": "구체적 사유"` 후 즉시 중단

## 금지사항

- ABORTED를 error 상태로 노출하지 마라. 이유: 취소는 에러가 아니다 — 조용히 idle 복귀 (ADR-008 원칙)
- 분석 실패 시 수집된 댓글을 버리지 마라. 이유: "분석만 다시 시도"가 YouTube 쿼터 재소모를 막는 핵심 설계 (ADR-008)
- zustand/redux/context 전역 스토어를 도입하지 마라. 이유: ARCHITECTURE.md — useState + 커스텀 훅으로 충분한 규모
- UI 컴포넌트를 만들지 마라. 이유: step 7~8의 scope
- 기존 테스트를 깨뜨리지 마라

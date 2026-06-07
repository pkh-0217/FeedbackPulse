# Step 8: shell-components

## 읽어야 할 파일

먼저 아래 파일들을 읽고 프로젝트의 아키텍처와 설계 의도를 파악하라:

- `/docs/PRD.md` (사용자 플로우, F3 히스토리, F4 설정 패널, **에러 케이스 표** — ErrorBanner의 사양 원본)
- `/docs/UI_GUIDE.md` 전체 (에러 배너/토스트/입력 필드/빈 상태/컴포넌트별 상태 체크리스트)
- `src/types/errors.ts`, `src/lib/parseVideoId.ts`, `src/services/storage.ts` (HistoryEntry), `src/hooks/` 3개 (이전 step 산출물)
- `src/components/` step 7 산출물 (스타일 패턴 일관성 유지)

이전 step에서 만들어진 코드를 꼼꼼히 읽고, 설계 의도를 이해한 뒤 작업하라.

## 작업

`src/components/`에 셸/입력 컴포넌트들을 작성한다. **테스트를 먼저 작성하고 구현하라 (TDD).** 컴포넌트는 전부 props/콜백 기반 — 훅 연결은 step 9(App)에서 한다.

1. **`ErrorBanner.tsx`** — `props: { error: AppError; onRetry?(): void; onRetryAnalysisOnly?(): void; onOpenSettings?(): void }`
   - **AppErrorCode → 사용자 메시지·액션의 매핑이 앱 전체에서 이 파일에만 존재한다** (ADR-008). PRD 에러 케이스 표의 문구 방향을 그대로 구현: 원인 한 줄 + 다음 행동 한 줄, 막다른 메시지 금지
   - 코드별 액션: `YT_KEY_INVALID`/`CLAUDE_KEY_INVALID` → "설정 열기" 버튼 + 발급 가이드 링크, `error.retryable` → "다시 시도"(또는 onRetryAnalysisOnly가 있으면 "분석만 다시 시도") 버튼, `CLAUDE_CREDIT` → Anthropic 콘솔 링크
   - `UNKNOWN`은 cause 요약을 함께 노출 (디버깅 가능성 — ADR-008)
   - 스타일: `rounded-lg border border-red-500/30 bg-red-500/10 p-4`
   - `ABORTED`는 이 컴포넌트에 도달하면 안 되지만 방어적으로 null 렌더

2. **`Toast.tsx`** — `props: { message: string; onDone(): void }` — 하단 우측 고정, 4초 후 `onDone` 호출(자동 제거), `rounded-lg bg-neutral-800 border border-neutral-700 px-4 py-3 text-sm`

3. **`UrlInputForm.tsx`** — `props: { busy: boolean; onSubmit(url: string): void; onCancel(): void; initialUrl?: string }`
   - 마운트 시 자동 포커스. 입력 중 `parseVideoId`로 인라인 검증 (실패 시 `border-red-500/50` + `text-xs text-red-400` 한 줄, 지원 형식 예시)
   - Enter 또는 "분석" 버튼 제출. `busy`면 분석 버튼 비활성(`opacity-50 cursor-not-allowed`) + "취소" 버튼 표시
   - 빈 입력 상태에서는 검증 에러를 띄우지 않는다

4. **`ProgressSteps.tsx`** — `props: { state: AnalysisState }` (fetching/analyzing만 렌더)
   - fetching: `댓글 수집 중 (n/300)` 실시간 카운트
   - analyzing: `AI 분석 중` + 수집 통계 미리보기(분석 댓글 수, 총 좋아요 수, 최다 좋아요 댓글 1개)
   - 진행 텍스트 영역은 `aria-live="polite"`

5. **`SettingsPanel.tsx`** — `props: { settings: Settings | null; validation: { youtube: KeyValidation; anthropic: KeyValidation }; onSave(...): void; onClearKeys(): void; onClose(): void }`
   - 키 2개 입력: `type="password"` 마스킹 + 보기 토글, 필드별 검증 상태 표시(검증 중 스피너 / 성공 / "이 키로 API에 연결할 수 없습니다" 인라인)
   - 모델 라디오 3개 + 한 줄 설명 (PRD F4의 문구 그대로)
   - 발급 가이드 링크 2개(Google Cloud Console, Anthropic Console), 공용 PC 경고 문구, 프라이버시 안내("모든 데이터는 브라우저 안에만 저장됩니다…"), 키 삭제 버튼(확인 1회)

6. **`HistoryList.tsx`** — `props: { entries: HistoryEntry[]; onSelect(e): void; onReanalyze(e): void; onRemove(id): void; onClearAll(): void; onShowSample(): void }`
   - 항목: 썸네일·제목·채널·분석 날짜(`2026.06.07 14:30`)·감성 미니 바 + "다시 분석"/삭제 버튼
   - 전체 삭제는 확인 단계 1회. 빈 상태: "아직 분석한 영상이 없습니다" + 샘플 리포트 링크 (중앙 정렬 허용 예외, 장식 일러스트 금지)

7. **테스트** (최소 범위):
   - **ErrorBanner: 17개 코드 전부에 대해 메시지·액션 버튼 매핑 검증** (이 step에서 가장 중요한 테스트)
   - UrlInputForm: 잘못된 URL 인라인 에러, 유효 URL 제출 시 onSubmit 호출, busy 시 버튼 비활성+취소 노출
   - Toast: `vi.useFakeTimers`로 4초 후 onDone
   - SettingsPanel: 검증 상태별 표시, 저장 시 onSave 인자
   - HistoryList: 빈 상태 / 목록 / 전체 삭제 확인 단계

## Acceptance Criteria

```bash
npm run build   # 컴파일 에러 없음
npm test        # 전체 테스트 통과
npm run lint    # ESLint 에러 없음
```

## 검증 절차

1. 위 AC 커맨드를 실행한다.
2. 아키텍처 체크리스트를 확인한다:
   - 사용자 대면 에러 문구가 ErrorBanner 밖에 존재하지 않는가? (`grep`으로 확인)
   - UI_GUIDE 마이크로카피 규칙(존댓말, 느낌표·이모지 금지, 동사 버튼 라벨)을 따르는가?
   - 컴포넌트가 서비스/스토리지를 직접 호출하지 않는가?
3. 결과에 따라 `phases/0-mvp/index.json`의 step 8을 업데이트한다:
   - 성공 → `"status": "completed"`, `"summary": "산출물 한 줄 요약 (컴포넌트 목록·ErrorBanner 매핑 방식)"`
   - 수정 3회 시도 후에도 실패 → `"status": "error"`, `"error_message": "구체적 에러 내용"`
   - 사용자 개입 필요 → `"status": "blocked"`, `"blocked_reason": "구체적 사유"` 후 즉시 중단

## 금지사항

- ErrorBanner 외의 파일에 사용자 대면 에러 문구를 넣지 마라. 이유: 문구 수정·테스트 단일화 (ADR-008)
- 기술 용어를 노출하지 마라 ("쿼터"→"사용량", "401"→"키가 올바르지 않습니다"). 이유: UI_GUIDE 마이크로카피
- 컴포넌트 안에서 훅(useSettings 등)을 직접 연결하지 마라. 이유: 조립은 step 9 App의 scope — 이 step은 props 기반 프레젠테이션
- App.tsx를 수정하지 마라. 이유: step 9의 scope
- 기존 테스트를 깨뜨리지 마라

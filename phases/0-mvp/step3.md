# Step 3: storage-service

## 읽어야 할 파일

먼저 아래 파일들을 읽고 프로젝트의 아키텍처와 설계 의도를 파악하라:

- `/docs/ARCHITECTURE.md` (서비스 시그니처 — storage.ts, 핵심 타입 — HistoryEntry)
- `/docs/ADR.md` (ADR-005 localStorage 영속화)
- `src/types/` 전체 (step 1 산출물)

이전 step에서 만들어진 코드를 꼼꼼히 읽고, 설계 의도를 이해한 뒤 작업하라.

## 작업

`src/services/storage.ts`를 작성한다. **테스트(`src/services/storage.test.ts`)를 먼저 작성하고 구현하라 (TDD).**

localStorage 키: `fp:settings`, `fp:history` (이 파일 안에 상수로 정의).

1. **`HistoryEntry` 인터페이스를 이 파일에서 정의·export** (ARCHITECTURE.md 핵심 타입 그대로):
   ```ts
   export interface HistoryEntry {
     id: string;                   // crypto.randomUUID()
     meta: VideoMeta;
     analyzedAt: string;           // ISO 8601
     analyzedCommentCount: number;
     model: ModelId;
     report: Report;
   }
   ```

2. **함수들** (ARCHITECTURE.md 시그니처 그대로):
   ```ts
   export function isStorageAvailable(): boolean
   export function loadSettings(): Settings | null
   export function saveSettings(s: Settings): void
   export function loadHistory(): HistoryEntry[]
   export function addHistory(e: HistoryEntry): void
   export function removeHistory(id: string): void
   export function clearHistory(): void
   ```

핵심 규칙 (설계 의도 — 벗어나지 마라):
- **read는 절대 throw하지 않는다**: `loadSettings`/`loadHistory`는 JSON 파싱 실패 시 해당 키를 제거하고 `null`/`[]` 반환 (앱이 죽지 않을 것 — ADR-005)
- `isStorageAvailable()`: 임시 키 setItem/removeItem 프로브. 사용 불가 시 **모든 함수가 모듈 내부 인메모리 Map 폴백으로 동작** (시크릿 모드 대응)
- `addHistory`: 최신 항목이 앞에 오도록 추가, 20개 초과 시 오래된 항목 제거. `QuotaExceededError` 발생 시 가장 오래된 항목부터 제거하며 **최대 3회 재시도**, 그래도 실패하면 `appError('STORAGE_FULL')` throw (호출부가 리포트 표시는 막지 않고 토스트만 — 이 함수의 책임은 throw까지)
- `saveSettings` 저장 형식은 `Settings` 타입 그대로 (`v: 1` 포함)

3. **테스트** (jsdom localStorage 사용):
   - settings/history 저장·로드 라운드트립
   - 손상 JSON(`fp:settings`에 `"{{{"` 등) → null/[] 반환 + 키 제거 확인
   - 21개 추가 시 20개 캡 + 가장 오래된 항목 제거 확인
   - `localStorage.setItem`을 모킹해 QuotaExceededError 던지기 → 퇴거 재시도 → 최종 STORAGE_FULL throw 확인
   - removeHistory / clearHistory 동작

## Acceptance Criteria

```bash
npm run build   # 컴파일 에러 없음
npm test        # 전체 테스트 통과
npm run lint    # ESLint 에러 없음
```

## 검증 절차

1. 위 AC 커맨드를 실행한다.
2. 아키텍처 체크리스트를 확인한다:
   - localStorage 접근이 이 파일에만 존재하는가? (`grep -r "localStorage" src/` 결과가 storage.ts와 그 테스트뿐인가)
   - 키 이름이 정확히 `fp:settings`, `fp:history`인가?
3. 결과에 따라 `phases/0-mvp/index.json`의 step 3을 업데이트한다:
   - 성공 → `"status": "completed"`, `"summary": "산출물 한 줄 요약 (HistoryEntry 정의 위치 포함)"`
   - 수정 3회 시도 후에도 실패 → `"status": "error"`, `"error_message": "구체적 에러 내용"`
   - 사용자 개입 필요 → `"status": "blocked"`, `"blocked_reason": "구체적 사유"` 후 즉시 중단

## 금지사항

- read 함수에서 throw하지 마라. 이유: 손상 데이터로 앱이 죽으면 안 된다 (ADR-005 엣지 처리)
- storage.ts 밖에서 localStorage를 직접 호출하는 코드를 만들지 마라. 이유: CLAUDE.md CRITICAL — 접근은 storage.ts 래퍼로만
- API 키를 코드에 하드코딩하지 마라 (테스트의 더미 문자열은 `'test-key'` 같은 명백한 가짜만)
- 기존 테스트를 깨뜨리지 마라

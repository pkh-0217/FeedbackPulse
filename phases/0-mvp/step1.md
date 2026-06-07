# Step 1: core-types

## 읽어야 할 파일

먼저 아래 파일들을 읽고 프로젝트의 아키텍처와 설계 의도를 파악하라:

- `/docs/ARCHITECTURE.md` (핵심 타입, 에러 모델 섹션 — 이 step의 사양 원본)
- `/docs/ADR.md` (ADR-008, ADR-011)
- `src/App.tsx`, `vite.config.ts`, `tsconfig.app.json` (step 0 산출물)

이전 step에서 만들어진 코드를 꼼꼼히 읽고, 설계 의도를 이해한 뒤 작업하라.

## 작업

`src/types/` 아래에 도메인 타입 4개 파일을 작성한다. **인터페이스는 ARCHITECTURE.md 「핵심 타입」·「에러 모델」 섹션의 정의와 1:1로 일치**시켜라 (필드명·타입을 바꾸지 마라).

1. **`src/types/comment.ts`** — `Comment` (id, text, likeCount), `VideoMeta` (videoId, title, channelTitle, commentCount, thumbnailUrl)

2. **`src/types/report.ts`** — `AnalysisOutput` (LLM 구조화 출력 스키마와 1:1, 대표 댓글은 `sourceIndex` 참조 — ADR-011), `Report` (인덱스 해석 후 UI/히스토리용), `Sentiment = 'positive' | 'negative' | 'neutral'` 타입도 분리 export

3. **`src/types/settings.ts`** — `ModelId = 'claude-sonnet-4-6' | 'claude-opus-4-8' | 'claude-haiku-4-5'`, `Settings { v: 1; youtubeApiKey: string; anthropicApiKey: string; model: ModelId }`, `DEFAULT_MODEL: ModelId = 'claude-sonnet-4-6'` 상수 export

4. **`src/types/errors.ts`**
   - `AppErrorCode` — ARCHITECTURE.md의 17개 코드 union 전체 (`INVALID_URL` … `UNKNOWN`)
   - `RETRYABLE_CODES: ReadonlySet<AppErrorCode>` — `CLAUDE_RATE_LIMITED`, `CLAUDE_OVERLOADED`, `NETWORK`, `CLAUDE_TRUNCATED`, `STORAGE_FULL`
   - 클래스:
     ```ts
     class AppError extends Error {
       constructor(
         public code: AppErrorCode,
         public retryable: boolean,
         options?: { cause?: unknown },
       )
     }
     ```
     `name`은 `'AppError'`로 설정, `cause`는 `Error` options로 전달.
   - 편의 팩토리 `appError(code: AppErrorCode, options?: { cause?: unknown }): AppError` — `RETRYABLE_CODES` 기반으로 retryable 자동 결정. 서비스 레이어가 이것을 사용한다.

**TDD**: `src/types/errors.test.ts`를 **먼저 작성**하라 — AppError instanceof Error, code/retryable 보존, cause 보존, `appError()`가 retryable을 올바르게 결정(재시도 가능 코드 5개는 true, `INVALID_URL`/`ABORTED` 등은 false)하는지 검증.

## Acceptance Criteria

```bash
npm run build   # 컴파일 에러 없음
npm test        # 기존 + 신규 테스트 통과
npm run lint    # ESLint 에러 없음
```

## 검증 절차

1. 위 AC 커맨드를 실행한다.
2. 아키텍처 체크리스트를 확인한다:
   - 타입 정의가 ARCHITECTURE.md와 필드 단위로 일치하는가?
   - 17개 에러 코드가 빠짐없이 정의됐는가?
   - CLAUDE.md CRITICAL 규칙을 위반하지 않았는가?
3. 결과에 따라 `phases/0-mvp/index.json`의 step 1을 업데이트한다:
   - 성공 → `"status": "completed"`, `"summary": "산출물 한 줄 요약 (파일 경로·핵심 export)"`
   - 수정 3회 시도 후에도 실패 → `"status": "error"`, `"error_message": "구체적 에러 내용"`
   - 사용자 개입 필요 → `"status": "blocked"`, `"blocked_reason": "구체적 사유"` 후 즉시 중단

## 금지사항

- `HistoryEntry`를 여기서 정의하지 마라. 이유: ARCHITECTURE.md가 storage.ts 소속으로 명시 — step 3의 scope
- 서비스/컴포넌트/훅 코드를 작성하지 마라. 이유: 이 step은 타입 레이어만
- ARCHITECTURE.md에 없는 필드를 타입에 추가하지 마라. 이유: 이후 step들이 이 정의를 사양으로 참조한다
- 기존 테스트를 깨뜨리지 마라

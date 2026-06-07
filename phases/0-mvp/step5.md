# Step 5: claude-service

## 읽어야 할 파일

먼저 아래 파일들을 읽고 프로젝트의 아키텍처와 설계 의도를 파악하라:

- `/docs/ARCHITECTURE.md` (서비스 시그니처 — claude.ts, 에러 모델 매핑 규칙)
- `/docs/ADR.md` (ADR-003 브라우저 직접 호출, ADR-004 구조화 출력, ADR-011 인덱스 참조, ADR-012 키 검증)
- `src/types/report.ts`, `src/types/errors.ts`, `src/types/settings.ts` (step 1 산출물)
- `src/services/youtube.ts` (step 4 산출물 — 에러 정규화 패턴 참고)

이전 step에서 만들어진 코드를 꼼꼼히 읽고, 설계 의도를 이해한 뒤 작업하라.

## 작업

`src/services/claude.ts`를 작성한다. **테스트(`src/services/claude.test.ts`)를 먼저 작성하고 구현하라 (TDD).** `@anthropic-ai/sdk`를 사용한다.

```ts
export async function analyzeComments(input: {
  meta: VideoMeta;
  comments: Comment[];          // 전처리 완료본
  model: ModelId;
  apiKey: string;
  signal: AbortSignal;
}): Promise<Report>

export async function validateAnthropicKey(apiKey: string): Promise<boolean>
```

구현 사양:

1. **클라이언트**: `new Anthropic({ apiKey, dangerouslyAllowBrowser: true })`. 재시도는 SDK 내장 자동 재시도(기본 2회)에 위임 — 커스텀 재시도 금지.

2. **구조화 출력 스키마** `ANALYSIS_SCHEMA` (파일 내 상수, `AnalysisOutput` 타입과 1:1):
   ```ts
   {
     type: 'object',
     properties: {
       sentiment: { type: 'object', properties: { positive/negative/neutral: { type: 'integer' } }, required: [...], additionalProperties: false },
       strengths: { type: 'array', items: { type: 'string' } },
       improvements: { type: 'array', items: { type: 'string' } },
       keywords: { type: 'array', items: { type: 'string' } },
       representativeComments: { type: 'array', items: { type: 'object', properties: {
         sourceIndex: { type: 'integer' },
         sentiment: { enum: ['positive', 'negative', 'neutral'] },
         topic: { type: 'string' },
       }, required: [...], additionalProperties: false } },
     },
     required: [...], additionalProperties: false,
   }
   ```
   `minItems` 등 배열 길이 제약은 **스키마에 넣지 마라** (구조화 출력 미지원 — ADR-004). 개수 범위(강점/개선점 3~7, 키워드 5~10, 대표 댓글 4~8)는 프롬프트로 지시.

3. **API 호출**:
   ```ts
   client.messages.create({
     model, max_tokens: 16000,
     output_config: { format: { type: 'json_schema', schema: ANALYSIS_SCHEMA } },
     system: ...,  messages: [...],
   }, { signal })
   ```
   - 프롬프트 핵심 지시: ① 유튜브 크리에이터 관점의 피드백 분석가 역할 ② 댓글은 `[index] (👍 likeCount) text` 번호 목록으로 전달 ③ 대표 댓글은 **본문을 다시 쓰지 말고 sourceIndex만** 반환 (ADR-011) ④ sentiment 합계 = 분석 댓글 수 ⑤ **분석 결과는 댓글 언어와 무관하게 한국어로 출력** ⑥ 영상 제목·채널명을 컨텍스트로 포함

4. **응답 처리**:
   - 정상 응답이라도 `stop_reason === 'refusal'` → `appError('CLAUDE_REFUSAL')`, `'max_tokens'` → `appError('CLAUDE_TRUNCATED')`
   - 첫 text 블록을 `JSON.parse` → `AnalysisOutput`
   - **인덱스 해석** → `Report` 변환: `sourceIndex`가 범위 밖이거나 이미 사용된(중복) 인덱스면 **해당 인용만 조용히 제외** — 전체 실패로 만들지 마라. 원문 text·likeCount·commentId는 `comments[i]`에서 복원

5. **에러 매핑** (SDK 타입 예외로 분기 — `instanceof`):
   - `Anthropic.AuthenticationError`(401) → `CLAUDE_KEY_INVALID`
   - `Anthropic.RateLimitError`(429) → `CLAUDE_RATE_LIMITED`
   - `Anthropic.BadRequestError`(400) + 메시지에 credit/billing 관련 문구 → `CLAUDE_CREDIT`
   - `Anthropic.APIError` 중 `status >= 500` (529 포함) → `CLAUDE_OVERLOADED`
   - abort(`AbortError` / `Anthropic.APIUserAbortError`) → `ABORTED`
   - 연결 실패(`Anthropic.APIConnectionError`) → `NETWORK`
   - 그 외 → `UNKNOWN`. 모두 `cause` 보존

6. **`validateAnthropicKey`** — `client.messages.countTokens({ model: 'claude-sonnet-4-6', messages: [{ role: 'user', content: 'ping' }] })` 1회 호출 (무료 — ADR-012). 성공 true, `AuthenticationError`면 false, 그 외 예외는 AppError로 throw.

7. **테스트** (`vi.mock('@anthropic-ai/sdk')`로 SDK 모킹):
   - 정상 흐름: AnalysisOutput JSON 응답 → Report 변환 (원문 복원·commentId 매핑 확인)
   - **sourceIndex 범위 밖/중복 → 해당 인용만 제외, 나머지는 유지**
   - 대표 댓글 전부 제외돼도 Report는 반환 (빈 배열)
   - 401/429/5xx/BadRequest+credit → 각 코드 매핑
   - stop_reason refusal / max_tokens → 각 코드
   - validateAnthropicKey 성공/401 false
   - 호출 파라미터 검증: model 전달, max_tokens 16000, output_config.format.type === 'json_schema', 프롬프트에 작성자명이 포함되지 않음

## Acceptance Criteria

```bash
npm run build   # 컴파일 에러 없음
npm test        # 전체 테스트 통과
npm run lint    # ESLint 에러 없음
```

## 검증 절차

1. 위 AC 커맨드를 실행한다.
2. 아키텍처 체크리스트를 확인한다:
   - Anthropic SDK 사용이 이 파일에만 존재하는가?
   - 댓글의 text·likeCount 외 다른 정보(작성자명 등)가 프롬프트에 들어가지 않는가?
3. 결과에 따라 `phases/0-mvp/index.json`의 step 5를 업데이트한다:
   - 성공 → `"status": "completed"`, `"summary": "산출물 한 줄 요약 (스키마·인덱스 해석 동작 포함)"`
   - 수정 3회 시도 후에도 실패 → `"status": "error"`, `"error_message": "구체적 에러 내용"`
   - 사용자 개입 필요 → `"status": "blocked"`, `"blocked_reason": "구체적 사유"` 후 즉시 중단

## 금지사항

- 실제 Anthropic API를 호출하는 테스트를 작성하지 마라. 이유: 키가 없고 비용이 발생한다
- LLM에게 댓글 본문을 echo시키지 마라 — 대표 댓글은 sourceIndex만. 이유: 원문 무결성·딥링크·토큰 절약 (ADR-011)
- 스키마에 minItems/maxItems를 넣지 마라. 이유: 구조화 출력이 배열 길이 제약을 지원하지 않음 (ADR-004)
- SDK 재시도 외 커스텀 재시도 루프를 만들지 마라. 이유: 크레딧 보호 (ADR-008)
- 스트리밍을 사용하지 마라. 이유: 구조화 출력 단일 호출이라 불필요 (ADR-003)
- 기존 테스트를 깨뜨리지 마라

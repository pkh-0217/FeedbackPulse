# Step 1: openai-schema-v2

## 읽어야 할 파일

먼저 아래 파일들을 읽고 프로젝트의 아키텍처와 설계 의도를 파악하라:

- `/docs/ARCHITECTURE.md` (서비스 시그니처 — openai.ts 주석의 스키마 v2·로컬 방어 규칙)
- `/docs/ADR.md` (ADR-004 구조화 출력, ADR-011 인덱스 참조, ADR-014 OpenAI 전환, ADR-015 스키마 v2)
- `src/types/report.ts` (step 0 산출물 — v2 타입), `src/services/openai.ts`, `src/services/openai.test.ts`

## 작업

`src/services/openai.ts`를 스키마 v2에 맞게 본격 갱신한다. **테스트(`openai.test.ts`)를 먼저 작성하고 구현하라 (TDD).**

1. **`ANALYSIS_SCHEMA` v2 갱신** (strict 모드 요건 준수 — 모든 객체에 required 전체 나열 + `additionalProperties: false`):
   - `summary`: string
   - `strengths`: 객체 배열 `{ label: string, detail: string }`
   - `actionItems`: 객체 배열 `{ label: string, detail: string, priority: enum ['high','medium','low'] }` — enum 필드에 `type: 'string'` 명시 (ADR-014)
   - `keywords`: 객체 배열 `{ text: string, mentionCount: integer }`
   - `minItems` 등 배열 길이 제약은 스키마에 넣지 마라 (개수 범위는 프롬프트로 — ADR-004)

2. **`SYSTEM_PROMPT` 규칙 추가** (기존 규칙 위에 보강):
   - summary: 댓글 전체 반응을 종합한 2~3문장 평가 (한국어)
   - keywords: 댓글에서 언급 많은 순 최대 10개. **동의어·표현 변형(예: "음질"/"사운드")은 하나로 묶어** mentionCount로 집계
   - strengths/actionItems: 각 항목을 label(5~15자 명사형 요약)과 detail(구체적 근거/제안 1~2문장)로 분리해 작성
   - actionItems: 3~7개, 시청자 반응에 미치는 영향도 기준으로 priority 부여

3. **`toReport` 로컬 방어** (LLM의 정렬·개수를 신뢰하지 않음 — ADR-015):
   - keywords를 `mentionCount` 내림차순으로 정렬한 뒤 10개로 절단
   - actionItems를 `high → medium → low` 순으로 정렬 (동일 priority 내 원래 순서 유지)
   - 기존 sourceIndex 해석 규칙(범위 밖/중복 조용히 제외)은 그대로 유지

4. **테스트** (SDK 모킹 — 기존 패턴 유지):
   - 새 스키마 응답 → Report 변환 (summary/label/detail/priority 전달 확인)
   - keywords 11개 이상·뒤섞인 순서 응답 → 내림차순 정렬 + 10개 절단
   - actionItems 뒤섞인 priority 응답 → high → medium → low 정렬
   - 요청 페이로드의 `response_format` 스키마에 summary/actionItems/mentionCount가 포함되는지
   - 기존 에러 매핑·sourceIndex 케이스가 깨지지 않는지

## Acceptance Criteria

```bash
npm run build   # 컴파일 에러 없음
npm test        # 전체 테스트 통과
npm run lint    # ESLint 에러 없음
```

## 검증 절차

1. 위 AC 커맨드를 실행한다.
2. 아키텍처 체크리스트를 확인한다:
   - OpenAI SDK 사용이 `openai.ts`(와 그 테스트)에만 존재하는가?
   - ANALYSIS_SCHEMA의 모든 객체 레벨에 required 전체 나열 + `additionalProperties: false`가 있는가?
3. 결과에 따라 `phases/1-report-redesign/index.json`의 step 1을 업데이트한다:
   - 성공 → `"status": "completed"`, `"summary": "산출물 한 줄 요약"`
   - 수정 3회 시도 후에도 실패 → `"status": "error"`, `"error_message": "구체적 에러 내용"`
   - 사용자 개입 필요 → `"status": "blocked"`, `"blocked_reason": "구체적 사유"` 후 즉시 중단

## 금지사항

- 스키마에 `minItems`/`maxItems`를 넣지 마라. 이유: 구조화 출력 미지원 — 개수 범위는 프롬프트 책임 (ADR-004)
- LLM이 반환한 keywords/actionItems 순서를 그대로 신뢰하지 마라. 이유: 정렬·절단은 로컬 방어가 결정사항 (ADR-015)
- 에러 메시지 문자열을 이 파일에 넣지 마라. 이유: 사용자 메시지는 ErrorBanner 한 곳에만 (ADR-008)
- API 키를 코드에 하드코딩하지 마라
- 기존 테스트를 깨뜨리지 마라

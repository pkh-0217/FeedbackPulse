# Architecture Decision Records

## 철학
MVP 속도 최우선. 서버 없는 최소 구현. 사용자가 본인 API 키를 가져오는(BYOK) 구조를 받아들이고, 그 대가로 백엔드·인증·운영 비용을 전부 제거한다. 의존성은 정당화될 때만 추가한다.

---

### ADR-001: 순수 정적 SPA (백엔드/로그인 없음)
**결정**: Vite + React + TypeScript + Tailwind CSS v4로 빌드되는 순수 정적 SPA. 서버, 로그인, DB, 환경 변수 없음.
**이유**: 요구사항이 "URL 입력 → 리포트"의 단일 플로우이고, 사용자가 명시적으로 서버/로그인 배제를 요청. 정적 호스팅(GitHub Pages 등)으로 배포가 가장 단순. 빌드 산출물에 비밀이 없어 공개 배포 안전.
**트레이드오프**: API 키를 클라이언트(localStorage)에 보관해야 함. 기기 간 데이터 동기화 불가. 키 사용량 제어(레이트 리밋, 프록시 캐싱) 불가.

### ADR-002: 댓글 수집은 YouTube Data API v3
**결정**: `commentThreads` 엔드포인트, `order=relevance`, `maxResults=100`, `textFormat=plainText` × 최대 3페이지(`pageToken`) = 최대 300개. 댓글 본문은 `textOriginal` 사용(HTML이 아닌 원문). 영상 메타데이터는 `videos?part=snippet,statistics` 1회. 썸네일은 API 대신 `i.ytimg.com/vi/{id}/mqdefault.jpg` 직접 참조. 답글(replies)은 수집하지 않음.
**이유**: 서버 없이 브라우저에서 CORS 허용되는 유일한 공식 수집 경로 (페이지 스크래핑은 CORS에 막혀 프록시 서버 필요). 1회 분석 쿼터 약 4유닛(videos 1 + commentThreads 3) — 일 무료 쿼터 10,000유닛으로 하루 2,000회 이상 분석 가능. relevance 순 300개면 핵심 여론 커버와 LLM 비용의 균형점. 썸네일을 API로 받지 않아 쿼터·코드 절약.
**엣지 처리**:
- `nextPageToken` 부재 시 조기 종료 (댓글이 300개 미만인 영상)
- `videos.items`가 비어 있으면 삭제/비공개 영상 → `VIDEO_NOT_FOUND`
- 403 응답은 `error.errors[0].reason`으로 세분화: `commentsDisabled` / `quotaExceeded` / 그 외(키의 referrer·API 제한) 구분
- 400은 키 무효(`YT_KEY_INVALID`)로 처리
**트레이드오프**: 사용자가 Google Cloud Console에서 본인 API 키를 발급받아야 함 (진입 장벽 — 설정 패널에 발급 가이드 링크로 완화). 답글 미수집으로 토론형 댓글의 맥락 일부 손실.

### ADR-003: 분석은 Claude API 브라우저 직접 호출 — **폐기 (ADR-014로 대체)**
**결정**: `@anthropic-ai/sdk`의 `new Anthropic({ apiKey, dangerouslyAllowBrowser: true })`로 브라우저에서 직접 호출. 기본 모델 `claude-sonnet-4-6`, 설정에서 `claude-opus-4-8` / `claude-haiku-4-5` 선택 가능. `max_tokens: 16000`, 스트리밍 미사용(구조화 출력 단일 호출이라 불필요). 재시도는 SDK 내장 자동 재시도(429/5xx, 기본 2회)에 위임.
**이유**: 서버가 없으므로 직접 호출이 유일한 경로. 본인 키를 본인 브라우저에서 쓰는 구조라 `dangerouslyAllowBrowser`의 키 노출 리스크는 수용 가능 (제3자에게 키를 노출하는 게 아니라 키 소유자 본인의 환경). Sonnet 4.6은 300개 댓글의 감성 분류 + 질적 피드백에 충분한 품질이면서 Opus 대비 저렴하고 빠름 ($3/$15 vs $5/$25 per 1M). 1회 분석 비용 약 $0.05~0.2.
**엣지 처리**:
- SDK 타입 예외로 분기: 401→키 무효, 429→레이트 리밋, 5xx/529→과부하, 400+크레딧 메시지→크레딧 부족
- 정상 응답이라도 `stop_reason === 'refusal'`(분석 거부), `'max_tokens'`(절단) 검사 — 각각 별도 에러 코드
- 분석 결과는 댓글 언어와 무관하게 **한국어로 출력**하도록 프롬프트에 고정 (대표 댓글 인용문만 원문 유지)
**트레이드오프**: 키가 브라우저 localStorage에 존재 — 공용 PC 위험은 설정 패널 경고 문구 + 키 삭제 버튼으로 완화. CORS 차단 환경(일부 사내망)에서는 동작 불가.

### ADR-004: 구조화 JSON 출력
**결정**: LLM 호출 시 json_schema 구조화 출력으로 리포트 스키마를 강제. 스키마는 `types/report.ts`의 `AnalysisOutput` 타입과 1:1로 유지. (호출 파라미터 형태는 ADR-014 이후 OpenAI 기준: `response_format: { type: "json_schema", json_schema: { name, strict: true, schema } }` — strict 모드 요건상 모든 객체에 required 전체 나열 + `additionalProperties: false`)
**이유**: 리포트 UI가 고정된 구조를 기대하므로 스키마 보장이 필수. 프롬프트로만 JSON을 유도하면 파싱 실패 처리 코드가 늘어남. 구조화 출력은 유효한 JSON을 보장하므로 `JSON.parse` 실패 분기가 사실상 제거됨.
**스키마 (`AnalysisOutput` 타입과 동일 — 대표 댓글은 인덱스 참조, ADR-011)**:
```
{
  sentiment: { positive: number, negative: number, neutral: number },  // 댓글 개수 (합 = 분석된 댓글 수)
  strengths: string[3..7],          // 크리에이터 관점, 한국어
  improvements: string[3..7],       // 실행 가능한 개선 제안, 한국어
  keywords: string[5..10],
  representativeComments: [4..8] of {
    sourceIndex: number,            // 입력 댓글 배열의 인덱스 (원문·좋아요는 로컬에서 복원)
    sentiment: enum,
    topic: string
  }
}
```
주의: json_schema는 배열 길이 제약(minItems 등)을 지원하지 않으므로 개수 범위는 프롬프트로 지시하고, UI는 개수 변동에 견디게 렌더링한다.
**트레이드오프**: 자유 서술형 분석은 string 필드 안으로 제한. 거부(refusal/content_filter) 시에는 스키마가 보장되지 않으므로 응답 검사가 여전히 필요.

### ADR-005: localStorage 영속화
**결정**: 설정은 `fp:settings`(스키마 버전 필드 `v: 1` 포함), 히스토리는 `fp:history`(최근 20개 캡). 접근은 `services/storage.ts` 래퍼로만.
**이유**: 서버가 없으므로 브라우저 영속화가 유일한 선택지. 세션 스토리지 대비 재방문 시 키 재입력이 불필요해 UX 우위 (사용자 확정 사항). 버전 필드는 향후 스키마 변경 시 마이그레이션 분기용.
**엣지 처리**:
- **손상 데이터**: `JSON.parse` 실패 시 해당 키 제거 후 기본값 반환 — 앱이 죽지 않음
- **용량 초과**: `addHistory`에서 `QuotaExceededError` 발생 시 가장 오래된 항목부터 제거하며 최대 3회 재시도, 최종 실패 시 `STORAGE_FULL` (리포트 표시는 차단하지 않고 토스트만)
- **localStorage 사용 불가** (시크릿 모드, 브라우저 정책): `isStorageAvailable()` 체크 → 인메모리 폴백 + "저장되지 않습니다" 배너
**트레이드오프**: 기기/브라우저 간 동기화 없음. 브라우저 데이터 삭제 시 유실. 20개 캡으로 5MB 한도 회피 (리포트 1건 ≈ 수 KB라 여유 큼).

### ADR-006: 다크 고정 + Tailwind CSS v4
**결정**: 다크모드 단일 테마. Tailwind v4 유틸리티 클래스 사용, 테마 토글 시스템 없음.
**이유**: 분석 도구/대시보드 성격에 다크가 적합 (사용자 확정 사항). 단일 테마면 CSS 변수·토글 상태·FOUC 방지 코드가 전부 불필요.
**트레이드오프**: 라이트 선호 사용자 배려 없음. 추후 추가 시 색상 토큰 재정리 필요.

### ADR-007: 감성 차트는 의존성 없는 순수 SVG/CSS
**결정**: recharts/chart.js 등 차트 라이브러리를 도입하지 않고, 감성 분포는 가로 스택 바(또는 도넛) 하나를 SVG/CSS로 직접 렌더링.
**이유**: 차트가 단 1종(3개 값의 비율)뿐이라 라이브러리는 번들 수십 KB와 API 학습 비용 대비 과잉. 직접 렌더가 다크 테마·디자인 가이드 통제도 쉬움.
**트레이드오프**: 추후 차트 종류가 늘면(시계열 등) 그때 라이브러리 도입 재검토. 애니메이션·툴팁 같은 부가 기능은 포기 (디자인 가이드상 애니메이션 최소화라 손실 아님).
**ADR-015 이후에도 유지**: 리디자인으로 추가된 감성 도넛(stroke-dasharray 원호)과 키워드 가로 막대(div 폭 비율)도 모두 순수 SVG/CSS로 구현 — 여전히 단순 비율 시각화 2종뿐이라 라이브러리 도입 근거 없음.

### ADR-008: 에러 처리 전략 — 도메인 에러 코드 + 단계별 복구
**결정**: 모든 서비스 실패는 `AppError(code, retryable)`로 정규화 (코드 목록은 `ARCHITECTURE.md`). 사용자 메시지·액션 버튼은 `ErrorBanner` 한 곳에서 코드 기반으로 매핑. 분석 단계(OpenAI) 실패 시 수집된 댓글을 메모리에 보존해 **"분석만 다시 시도"** 제공.
**이유**: HTTP status만으로는 사용자가 행동할 수 없음 (403이 쿼터 초과인지 댓글 비활성화인지에 따라 안내가 완전히 다름). 메시지를 한 곳에 모으면 문구 수정·테스트가 쉬움. 댓글 보존 재시도는 YouTube 쿼터 재소모와 대기 시간을 모두 절약.
**원칙**:
- 네트워크 호출 전에 막을 수 있는 건 먼저 막는다 (URL 검증, 키 미설정 가드)
- 취소(`ABORTED`)는 에러가 아니다 — 조용히 idle 복귀
- 히스토리 저장 실패는 리포트 표시를 막지 않는다 (저장은 부가 기능)
- 자동 재시도는 OpenAI SDK 내장분만. 그 외에는 사용자에게 재시도 버튼 제공 (무한 자동 재시도로 쿼터/크레딧을 태우지 않음)
**트레이드오프**: 에러 코드 체계 유지 비용. 새 API 에러 유형이 나오면 `UNKNOWN`으로 떨어짐 — UNKNOWN 메시지에 원본 에러 요약을 함께 노출해 디버깅 가능하게 함.

### ADR-009: 댓글 전처리·토큰 정책
**결정**: `lib/preprocess.ts`에서 분석 전 정규화 — ① 빈 문자열/공백만/이모지만인 댓글 제거 ② 개별 댓글 500자 절단 ③ 전처리 후 0개면 `NO_COMMENTS`, 10개 미만이면 `lowReliability` 플래그(분석은 진행, UI에 경고 배너) ④ LLM에는 `{text, likeCount}` 배열만 전달 — 작성자명·작성자 채널 등 개인 식별 정보는 보내지 않음.
**이유**: 노이즈 제거로 분석 품질 향상. 500자 절단으로 극단적으로 긴 댓글이 토큰 예산을 잠식하는 것 방지 (최악 300개 × 500자 ≈ 입력 5만 토큰 수준 — Sonnet 1M 컨텍스트에 충분, 비용도 ~$0.15 상한). 작성자명 배제는 프라이버시 원칙 + 분석에 불필요.
**트레이드오프**: 500자 초과분의 맥락 손실 (드묾). 이모지-only 댓글도 감성 신호일 수 있으나 LLM 분석 가치 대비 노이즈가 큼.

### ADR-010: 취소는 AbortController 단일 전파
**결정**: 분석 1회당 `AbortController` 1개를 `useAnalysis`가 소유하고, YouTube fetch와 OpenAI SDK 호출(`signal` 옵션) 전체에 전파. 취소·컴포넌트 unmount 시 abort.
**이유**: 사용자가 잘못된 URL로 시작한 뒤 기다릴 이유가 없음. abort 없이 결과를 무시만 하면 이미 시작된 LLM 호출 비용이 그대로 발생 — abort는 비용 절약이기도 함.
**트레이드오프**: 이미 전송 완료된 요청의 서버 측 처리까지는 막지 못함 (수용).

### ADR-011: 대표 댓글은 인덱스 참조 — LLM이 본문을 다시 쓰지 않는다
**결정**: LLM에 댓글을 `[index] (👍 likeCount) text` 번호 목록으로 전달하고, 구조화 출력의 대표 댓글은 `sourceIndex`만 반환받는다. 본문·좋아요 수·댓글 ID는 로컬의 원본 `Comment[]`에서 복원한다.
**이유**:
- **원문 무결성**: LLM이 댓글 텍스트를 echo하면 미묘한 변형·요약·환각이 섞일 수 있음. 인용은 한 글자도 달라지면 안 됨
- **딥링크 가능**: 원본 댓글의 `id`를 알 수 있으므로 `watch?v={videoId}&lc={commentId}`로 유튜브의 해당 댓글에 바로 이동 가능 (텍스트 매칭으로는 불가능)
- **출력 토큰 절약**: 댓글 본문을 다시 출력하지 않아 응답이 짧고 빠름
**엣지 처리**: 범위 밖/중복 `sourceIndex`는 해당 인용만 조용히 제외 (전체 분석 실패로 만들지 않음). 전부 제외돼도 리포트는 표시 (대표 댓글 섹션만 비움).
**트레이드오프**: 프롬프트에 인덱스 규칙 설명 필요. LLM이 인덱스를 잘못 짚을 가능성은 남지만, 잘못된 인용을 "보여주는" 것보다 "빼는" 쪽이 안전.

### ADR-012: API 키는 저장 시점에 즉시 검증
**결정**: 설정 저장 시 YouTube는 알려진 공개 영상으로 `videos` 1회 호출(1유닛), OpenAI는 `models.list` 1회 호출(무료)로 키를 검증하고 필드별 성공/실패를 표시한다. 검증 실패 시에도 저장 자체는 허용 (네트워크가 일시적으로 불안정할 수 있음 — 경고만 표시).
**이유**: 키 오류를 가장 빨리 알 수 있는 시점은 입력 직후. 검증 없이는 사용자가 댓글 수집(수 초)을 다 기다린 뒤에야 LLM 401을 만남 — 최악의 UX. 검증 비용은 사실상 0 (1유닛 + 무료 엔드포인트).
**트레이드오프**: 설정 저장에 네트워크 왕복 1~2초 추가. CORS 차단 환경에서는 검증이 실패할 수 있어 "저장은 되, 경고 표시" 정책으로 완화.

### ADR-013: 샘플 리포트 내장 (온보딩)
**결정**: 가상의 영상 메타 + 완성 리포트 1건을 `fixtures/sampleReport.ts`로 번들하고, 키·네트워크 없이 "샘플 리포트 보기"로 즉시 표시한다. 히스토리에는 저장하지 않고 상단에 샘플 배너를 표시한다.
**이유**: 이 앱의 가장 큰 진입 장벽은 API 키 2개 발급. 결과물의 가치를 먼저 보여줘야 사용자가 발급 비용을 지불할 동기가 생김. 정적 fixture라 구현 비용이 매우 낮음 (실제 렌더링 컴포넌트를 그대로 재사용).
**트레이드오프**: 리포트 스키마가 바뀌면 fixture도 함께 갱신해야 함 (타입 검사로 강제됨 — `Report` 타입을 그대로 사용).

### ADR-014: 분석 LLM을 Anthropic에서 OpenAI API로 전환 (ADR-003 대체)
**결정**: 분석 호출을 `openai` SDK의 `new OpenAI({ apiKey, dangerouslyAllowBrowser: true })` 브라우저 직접 호출로 전환. `chat.completions.create` + `max_completion_tokens: 16000`, 스트리밍 미사용, 재시도는 SDK 내장 자동 재시도(기본 2회)에 위임 — ADR-003의 구조를 그대로 유지하고 공급자만 교체. 기본 모델 `gpt-5.1`, 설정에서 `gpt-5-mini` / `gpt-5-nano` 선택 가능. 서비스 파일은 `services/claude.ts` → `services/openai.ts`.
**이유**: Anthropic API 결제 오류로 사용 불가 — 사용자가 OpenAI 키를 사용하기로 결정. BYOK·서버리스 구조(ADR-001)는 공급자와 무관하게 유효하며, OpenAI SDK도 동일하게 브라우저 직접 호출과 json_schema 구조화 출력을 지원해 아키텍처 변경 없이 교체 가능.
**전환에 따른 차이**:
- **구조화 출력**: `output_config.format` → `response_format: { type: 'json_schema', json_schema: { name, strict: true, schema } }` (ADR-004 갱신). strict 모드 요건상 enum 필드에 `type: 'string'` 명시
- **거부/절단 검사**: `stop_reason refusal/max_tokens` → `message.refusal`·`finish_reason 'content_filter'`(거부) / `finish_reason 'length'`(절단)
- **에러 코드**: `CLAUDE_*` → `OPENAI_*`. 주의: OpenAI는 크레딧 소진을 400이 아닌 **429 + `code: 'insufficient_quota'`**로 반환 — `RateLimitError`에서 코드를 보고 `OPENAI_CREDIT`/`OPENAI_RATE_LIMITED`를 구분
- **키 검증(ADR-012 갱신)**: `messages.countTokens` → `models.list` (무료, 401 판별)
- **설정 스키마**: `fp:settings`를 `v: 2`(`openaiApiKey`)로 올리고, v1(Anthropic 키)은 로드 시 폐기 — 기존 사용자는 키 재입력 (구 키는 어차피 무용)
- **히스토리**: 기존 항목의 `model` 문자열(claude-*)은 표시 전용이라 마이그레이션 없이 그대로 노출
**트레이드오프**: 기존 사용자 설정 1회 초기화. gpt-5 계열은 reasoning 토큰을 출력 예산에서 소비하므로 절단(`length`) 가능성이 소폭 증가 — `OPENAI_TRUNCATED`는 retryable로 단순 재시도.

### ADR-015: 리포트 스키마 v2 — 위계 있는 데이터 구조 (리디자인)
**결정**: `AnalysisOutput`/`Report`를 v2로 확장한다 (구조화 출력과 1:1 유지):
- `summary: string` 신설 — AI 총평 2~3문장 (리포트 최상단 강조 + KPI와 함께 10초 파악용)
- `strengths`/`actionItems`를 `string[]` → `{ label, detail }[]`로 분리 — label은 5~15자 명사형 요약(굵게, 스캔용), detail은 근거·부연(보조 텍스트)
- `improvements` → `actionItems`로 **이름 변경** + `priority: 'high' | 'medium' | 'low'` 추가 (UI 표기 "액션 아이템", 영향도 기준 우선순위 뱃지·정렬)
- `keywords`를 `string[]` → `{ text, mentionCount }[]`로 확장 — **LLM이 의미 단위로 집계** (동의어·표현 변형을 하나로 묶음), 언급 많은 순 최대 10개 → 가로 막대 그래프의 데이터
**이유**: "글이 너무 많다"는 사용자 불만의 핵심 해결책은 레이아웃이 아니라 **데이터 구조의 위계**. 긴 문장 나열(v1 string[])은 어떤 레이아웃에서도 긴 문장 나열로 남는다 — label/detail 분리로 스캔 가능한 구조를 데이터에서 강제한다. 키워드 빈도는 단순 문자열 매칭으로는 동의어("음질"/"사운드")를 묶을 수 없어 LLM 집계가 적합.
**로컬 방어** (LLM의 정렬·개수를 신뢰하지 않음): `toReport`에서 keywords를 `mentionCount` 내림차순 정렬 후 10개 절단, actionItems를 high → medium → low로 정렬.
**히스토리 마이그레이션 안 함**: 구 스키마(v1) 히스토리 항목은 `loadHistory`에서 필터링해 폐기 (`typeof report.summary !== 'string' || !Array.isArray(report.actionItems)`). settings v1 폐기(ADR-014)와 동일 논리 — 로컬 전용 캐시성 데이터라 마이그레이션 비용 대비 가치 낮음.
**트레이드오프**: 출력 토큰 소폭 증가 (label+detail 분리, mentionCount). LLM의 mentionCount는 정확한 카운트가 아닌 추정치 — 상대 비교(막대 폭)용으로만 사용하고 절대값을 보장하지 않음.

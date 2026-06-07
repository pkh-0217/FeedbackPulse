# 아키텍처

## 디렉토리 구조
```
src/
├── components/            # UI 컴포넌트
│   ├── UrlInputForm.tsx   #   URL 입력 (자동 포커스, 인라인 검증) + 분석 시작/취소
│   ├── ProgressSteps.tsx  #   3단계 스텝퍼(수집→분석→리포트) + 카운트/수집 통계 미리보기 (aria-live)
│   ├── ReportView.tsx     #   리포트 컨테이너 (헤더 → AI 총평 → KPI → 차트 2col → 강점/액션 2col → 대표 댓글, 텍스트 복사 버튼)
│   ├── KpiCards.tsx       #   KPI 요약 카드 4개 (Report 파생 데이터만 — 히스토리 재표시 호환)
│   ├── SentimentChart.tsx #   감성 분포 도넛 차트 (순수 SVG, 중앙 긍정률, ADR-007)
│   ├── KeywordChart.tsx   #   키워드 TOP 10 가로 막대 (mentionCount 비율 폭, 순수 CSS)
│   ├── StrengthsCard.tsx  #   강점 (label/detail 2단, green 액센트)
│   ├── ActionItemsCard.tsx#   액션 아이템 (label/detail 2단 + 우선순위 뱃지, amber 액센트)
│   ├── CommentQuote.tsx   #   대표 댓글 (원문 + 좋아요 + 감성 좌측 보더·뱃지 + 토픽 태그, 클릭 시 유튜브 딥링크)
│   ├── SettingsPanel.tsx  #   키 입력(마스킹/토글/삭제, 저장 시 검증), 모델 선택(설명 병기), 안내 링크
│   ├── HistoryList.tsx    #   히스토리 목록 (감성 미니 바, "다시 분석", 삭제) / 빈 상태
│   ├── SampleReportBanner.tsx # 샘플 리포트 상단 배너 ("내 영상 분석하기")
│   ├── Skeleton.tsx       #   리포트 로딩 스켈레톤
│   ├── Toast.tsx          #   비차단 알림 (저장 실패 등)
│   └── ErrorBanner.tsx    #   AppError → 사용자 메시지 + 액션 버튼 매핑 (문구는 이 파일에만)
├── services/              # 외부 API 래퍼 + 영속화 (네트워크/스토리지 접근의 유일한 통로)
│   ├── youtube.ts
│   ├── openai.ts
│   └── storage.ts
├── hooks/
│   ├── useAnalysis.ts     #   분석 파이프라인 상태 머신 + 오케스트레이션
│   ├── useSettings.ts     #   fp:settings 동기화 + 키 검증 상태
│   └── useHistory.ts      #   fp:history 동기화
├── types/
│   ├── report.ts          #   Report, RepresentativeComment, AnalysisOutput(LLM 스키마)
│   ├── comment.ts         #   Comment, VideoMeta
│   ├── settings.ts        #   Settings, ModelId
│   └── errors.ts          #   AppError, AppErrorCode
├── fixtures/
│   └── sampleReport.ts    #   샘플 리포트 데이터 (F5 온보딩 — 키/네트워크 불필요)
└── lib/
    ├── parseVideoId.ts    #   URL → videoId (순수 함수)
    ├── preprocess.ts      #   댓글 전처리 (순수 함수, ADR-009)
    └── reportToText.ts    #   Report → 마크다운 텍스트 (클립보드 복사용, 순수 함수)
```

## 핵심 타입

```ts
// types/comment.ts
interface Comment {
  id: string;          // topLevelComment.id — 유튜브 댓글 딥링크(&lc=)용
  text: string;        // textOriginal 기준
  likeCount: number;
}
interface VideoMeta {
  videoId: string; title: string; channelTitle: string;
  commentCount: number;                                        // statistics.commentCount
  thumbnailUrl: string;                                        // i.ytimg.com/vi/{id}/mqdefault.jpg
}

// types/report.ts — 스키마 v2 (ADR-015)
// (1) AnalysisOutput — OpenAI 구조화 출력 스키마와 1:1. 대표 댓글은 본문이 아니라 "인덱스 참조" (ADR-011)
interface AnalysisOutput {
  sentiment: { positive: number; negative: number; neutral: number };
  summary: string;                   // AI 총평 2~3문장 (한국어)
  strengths: Array<{                 // 3~7개 (프롬프트로 지시)
    label: string;                   //   5~15자 명사형 요약 (스캔용)
    detail: string;                  //   근거·부연 1~2문장
  }>;
  actionItems: Array<{               // 3~7개 — v1의 improvements 대체
    label: string;
    detail: string;
    priority: 'high' | 'medium' | 'low';   // 영향도 기준
  }>;
  keywords: Array<{                  // 언급 많은 순 최대 10개 (LLM이 의미 단위로 집계)
    text: string;
    mentionCount: number;
  }>;
  representativeComments: Array<{
    sourceIndex: number;             // 입력 댓글 배열의 인덱스 — 원문은 로컬에서 복원
    sentiment: 'positive' | 'negative' | 'neutral';
    topic: string;
  }>;                                // 4~8개
}

// (2) Report — UI/히스토리용 (인덱스를 실제 댓글로 해석한 뒤의 형태)
interface Report {
  sentiment: { positive: number; negative: number; neutral: number };
  summary: string;
  strengths: Array<{ label: string; detail: string }>;
  actionItems: Array<{ label: string; detail: string; priority: 'high' | 'medium' | 'low' }>;
  keywords: Array<{ text: string; mentionCount: number }>;
  representativeComments: Array<{
    commentId: string;               // 딥링크: watch?v={videoId}&lc={commentId}
    text: string;                    // 원문 그대로 (LLM 변형 불가능 — 로컬 복원이므로)
    likeCount: number;
    sentiment: 'positive' | 'negative' | 'neutral';
    topic: string;
  }>;
}

// types/settings.ts
type ModelId = 'gpt-5.1' | 'gpt-5-mini' | 'gpt-5-nano';
interface Settings { v: 2; youtubeApiKey: string; openaiApiKey: string; model: ModelId }
// v1(Anthropic 키 스키마)은 loadSettings에서 폐기 — 키 재입력 필요 (ADR-014)

// 히스토리 항목 (storage.ts)
interface HistoryEntry {
  id: string;                        // crypto.randomUUID()
  meta: VideoMeta;
  analyzedAt: string;                // ISO 8601
  analyzedCommentCount: number;      // 실제 분석에 사용된 개수
  model: ModelId;
  report: Report;                    // 해석 완료된 형태로 저장 (Comment[]는 보관하지 않으므로)
}
```

## 에러 모델

모든 서비스는 실패 시 `AppError`를 던진다. UI(`ErrorBanner`)는 `code`만 보고 메시지·액션을 결정한다 (PRD의 에러 표 참조).

```ts
// types/errors.ts
type AppErrorCode =
  | 'INVALID_URL'           // parseVideoId 실패
  | 'VIDEO_NOT_FOUND'       // videos.items 비어 있음 (삭제/비공개) 또는 404
  | 'COMMENTS_DISABLED'     // YouTube 403, errors[0].reason === 'commentsDisabled'
  | 'NO_COMMENTS'           // 전처리 후 댓글 0개
  | 'YT_KEY_INVALID'        // YouTube 400 (API key not valid)
  | 'YT_QUOTA_EXCEEDED'     // YouTube 403, reason === 'quotaExceeded'
  | 'YT_FORBIDDEN'          // 기타 403 (키의 referrer/API 제한 등)
  | 'OPENAI_KEY_INVALID'    // OpenAI 401 AuthenticationError
  | 'OPENAI_CREDIT'         // OpenAI 429 중 insufficient_quota (크레딧 소진)
  | 'OPENAI_RATE_LIMITED'   // 429 (SDK 자동 재시도 소진 후)
  | 'OPENAI_OVERLOADED'     // 5xx (SDK 자동 재시도 소진 후)
  | 'OPENAI_REFUSAL'        // message.refusal 또는 finish_reason === 'content_filter'
  | 'OPENAI_TRUNCATED'      // finish_reason === 'length'
  | 'NETWORK'               // fetch 실패 / 오프라인
  | 'ABORTED'               // AbortController 취소 (UI는 조용히 복귀)
  | 'STORAGE_FULL'          // localStorage QuotaExceededError
  | 'UNKNOWN';

class AppError extends Error {
  constructor(
    public code: AppErrorCode,
    public retryable: boolean,        // 재시도 버튼 노출 여부
    options?: { cause?: unknown },
  ) { ... }
}
```

매핑 규칙:
- `youtube.ts`: 응답이 `!ok`면 본문 JSON의 `error.errors[0].reason`을 먼저 검사 → 코드 매핑. JSON 파싱 실패 시 status로 폴백 (400→`YT_KEY_INVALID`, 403→`YT_FORBIDDEN`, 그 외→`UNKNOWN`)
- `openai.ts`: SDK 타입 예외로 분기 — `AuthenticationError`→`OPENAI_KEY_INVALID`, `RateLimitError`→`insufficient_quota`면 `OPENAI_CREDIT`, 아니면 `OPENAI_RATE_LIMITED` (OpenAI는 크레딧 소진도 429), `APIError(status>=500)`→`OPENAI_OVERLOADED`, `BadRequestError`+quota/billing 메시지→`OPENAI_CREDIT`. 정상 응답이라도 `message.refusal`/`finish_reason === 'content_filter'`→`OPENAI_REFUSAL`, `finish_reason === 'length'`→`OPENAI_TRUNCATED`
- 모든 서비스: `TypeError`(fetch 네트워크 실패)→`NETWORK`, `DOMException(AbortError)`→`ABORTED`
- `retryable: true`인 코드: `OPENAI_RATE_LIMITED`, `OPENAI_OVERLOADED`, `NETWORK`, `OPENAI_TRUNCATED`(토큰 상향 없이 단순 재시도), `STORAGE_FULL`

## 서비스 시그니처

```ts
// services/youtube.ts
fetchVideoMeta(videoId: string, apiKey: string, signal: AbortSignal): Promise<VideoMeta>
// GET /youtube/v3/videos?part=snippet,statistics&id={videoId}
// items가 비어 있으면 VIDEO_NOT_FOUND

fetchComments(
  videoId: string, apiKey: string, signal: AbortSignal,
  onProgress?: (fetched: number) => void,        // 진행 표시용 (n/300)
): Promise<Comment[]>
// GET /youtube/v3/commentThreads?part=snippet&videoId={id}&order=relevance&maxResults=100&textFormat=plainText
// nextPageToken으로 최대 3페이지. 토큰이 없으면 조기 종료.
// id(topLevelComment.id) + textOriginal + likeCount 추출

validateYoutubeKey(apiKey: string): Promise<boolean>
// 알려진 공개 영상 1건으로 videos 호출 (1유닛). 설정 저장 시 즉시 검증 (ADR-012)

// services/openai.ts
analyzeComments(input: {
  meta: VideoMeta; comments: Comment[];          // comments는 전처리 완료본
  model: ModelId; apiKey: string; signal: AbortSignal;
}): Promise<Report>
// new OpenAI({ apiKey, dangerouslyAllowBrowser: true })
// chat.completions.create({ model, max_completion_tokens: 16000,
//   response_format: { type: 'json_schema',
//     json_schema: { name: 'analysis_output', strict: true, schema: ANALYSIS_SCHEMA } }, ... })
// 댓글은 "[index] (👍 likeCount) text" 형식의 번호 목록으로 전달
// ANALYSIS_SCHEMA는 스키마 v2 (summary/strengths label+detail/actionItems+priority/keywords mentionCount — ADR-015)
// AnalysisOutput.sourceIndex → comments[i]로 해석해 Report로 변환:
//   - 범위 밖/중복 인덱스는 해당 인용만 조용히 제외 (전체 실패로 만들지 않음)
//   - 로컬 방어 (LLM 정렬을 신뢰하지 않음): keywords를 mentionCount 내림차순 정렬 후 10개 절단,
//     actionItems를 high → medium → low로 정렬
// SDK 자동 재시도(기본 2회)에 맡기고, 소진 후 예외를 AppError로 변환

validateOpenAIKey(apiKey: string): Promise<boolean>
// models.list 1회 호출 (무료) — 401이면 false (ADR-012)

// services/storage.ts — 모든 메서드는 절대 throw하지 않는 read, throw 가능한 write로 구분
loadSettings(): Settings | null            // 파싱 실패 시 null (키 제거 후)
saveSettings(s: Settings): void
loadHistory(): HistoryEntry[]              // 파싱 실패 시 [] (키 제거 후)
                                           // 구 스키마(v1) 리포트 항목은 필터링해 폐기 (ADR-015):
                                           //   typeof report.summary !== 'string' || !Array.isArray(report.actionItems)
addHistory(e: HistoryEntry): void          // 20개 초과 시 오래된 항목 제거.
                                           // QuotaExceededError 시: 가장 오래된 항목부터 제거하며 최대 3회 재시도,
                                           // 그래도 실패하면 STORAGE_FULL throw (리포트 표시는 막지 않음)
removeHistory(id: string): void
clearHistory(): void
isStorageAvailable(): boolean              // 시크릿 모드 등 — false면 인메모리 폴백 + 배너
```

## 데이터 흐름과 상태 머신

```
사용자 URL 입력 (입력 중 인라인 검증)
  → lib/parseVideoId            (실패: INVALID_URL — 네트워크 호출 전에 차단)
  → [가드] 설정 미존재 시 설정 패널 유도, 입력 URL은 state에 보존
  → services/youtube.fetchVideoMeta
  → services/youtube.fetchComments   (onProgress로 n/300 갱신)
  → lib/preprocess                   (빈/이모지-only 제거, 개별 500자 절단, 0개면 NO_COMMENTS,
                                      10개 미만이면 lowReliability 플래그)
  → services/openai.analyzeComments  (구조화 JSON → 인덱스 해석 → Report)
       ↳ 이 단계 동안 UI는 수집 통계 표시: 분석 댓글 수, 총 좋아요, 최다 좋아요 댓글 1개
  → ReportView 렌더 (스켈레톤 → 페이드인)
  → services/storage.addHistory      (실패해도 리포트 표시에는 영향 없음 — Toast만)
```

`useAnalysis` 상태 머신:

```
idle
 └─ start(url) → fetching   { phase: 'comments', fetched: n }
      └─ 성공 → analyzing    { phase: 'llm', stats: { count, totalLikes, topComment } }
           ├─ 성공 → done    { report, meta, lowReliability }
           └─ 실패 → error   { error, canRetryAnalysisOnly: true }   // 댓글은 메모리에 보존
      └─ 실패 → error        { error, canRetryAnalysisOnly: false }
 (어느 단계든) cancel() → AbortController.abort() → idle (에러 표시 없음)
```

- **부분 실패 복구**: `analyzing` 단계(OpenAI) 실패 시 수집된 `Comment[]`를 훅 state에 유지 → "분석만 다시 시도"는 YouTube 재호출 없이 `analyzeComments`만 재실행
- **취소**: 하나의 `AbortController`를 파이프라인 전체에 전파. 컴포넌트 unmount 시에도 abort
- **이중 실행 방지**: `fetching`/`analyzing` 동안 분석 버튼 비활성화
- **URL 보존**: 키 미설정 가드에 걸려도 입력 URL은 유지 — 설정 저장 후 바로 분석 가능
- **샘플 리포트**: `fixtures/sampleReport.ts`를 `done` 상태로 직접 주입 (파이프라인 미경유, 히스토리 미저장, 상단 배너 표시)

## 패턴
- 순수 정적 SPA (Vite + React + TS). 빌드 결과물(`dist/`)을 정적 호스팅에 그대로 배포
- 외부 네트워크·localStorage 접근은 반드시 `services/` 경유. 컴포넌트에서 직접 fetch/SDK/localStorage 호출 금지
- `lib/`은 부수효과 없는 순수 함수만 (테스트 최우선 대상)
- 에러 메시지 문자열은 `ErrorBanner` 한 곳에 코드→메시지 맵으로 집중 (서비스 레이어는 코드만 책임)
- 진행 상태 텍스트는 `aria-live="polite"` 영역에서 갱신 (접근성)

## 상태 관리
- 전역 스토어 없음. `useState` + 커스텀 훅으로 충분한 규모
- `useSettings`: `fp:settings` 동기화. 미설정 상태(null)를 명시적으로 노출 → URL 입력 전 가드. 저장 시 `validateYoutubeKey`/`validateOpenAIKey` 호출, 필드별 검증 상태(`idle | checking | valid | invalid`) 노출
- `useHistory`: `fp:history` 동기화, 추가/삭제 후 목록 재로드
- `useAnalysis`: 위 상태 머신. AbortController 소유

## 테스트 전략 (Vitest + Testing Library)
- `lib/parseVideoId`: URL 변형 전체 매트릭스 (watch/youtu.be/shorts/live/embed/m./프로토콜 생략/추가 파라미터/잘못된 입력) — 순수 단위 테스트
- `lib/preprocess`: 절단·필터링·플래그 케이스
- `lib/reportToText`: 마크다운 변환 스냅샷 (총평/키워드 N회/label — detail/우선순위 표기 포함)
- `services/youtube`: `fetch` 모킹 — 정상 3페이지, nextPageToken 조기 종료, commentsDisabled, quotaExceeded, 키 무효, 네트워크 실패, abort, validateYoutubeKey 성공/실패
- `services/openai`: SDK 모킹 — 정상, **sourceIndex 범위 밖/중복 제외 로직**, **keywords 정렬·10개 절단 / actionItems priority 정렬**, 401/429(insufficient_quota 포함)/5xx, refusal/content_filter, length, validateOpenAIKey
- `services/storage`: jsdom localStorage — 정상, 손상 JSON 복구, 20개 캡, QuotaExceededError 퇴거 로직, **구 스키마 히스토리 항목 폐기**
- `hooks/useAnalysis`: 상태 전이 전체 (성공, 단계별 실패, 분석만 재시도, 취소, URL 보존)
- 컴포넌트: `ErrorBanner` 코드→메시지 매핑, `ReportView` 렌더(총평·KPI·섹션), `SentimentChart` 도넛(중앙 긍정률·aria-label·합계 0), `KeywordChart`(TOP 10 절단·내림차순·횟수), `ActionItemsCard`(뱃지·정렬), `KpiCards` 수치, `ProgressSteps` 스텝퍼 상태, `SettingsPanel` 검증 상태 표시

## 빌드·배포
- `npm run build` → `tsc -b && vite build` → `dist/` 정적 산출물
- 환경 변수 없음 (키는 전부 런타임 localStorage) — 빌드 산출물에 비밀 없음
- GitHub Pages 등 정적 호스팅 배포 가능. SPA지만 라우터 없는 단일 화면이라 404 폴백 불필요

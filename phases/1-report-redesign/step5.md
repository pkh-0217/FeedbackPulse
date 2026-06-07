# Step 5: report-view

## 읽어야 할 파일

먼저 아래 파일들을 읽고 프로젝트의 아키텍처와 설계 의도를 파악하라:

- `/docs/PRD.md` (F2 — 6섹션 순서: 총평 → KPI → 도넛 → 키워드 막대 → 강점/액션 → 대표 댓글)
- `/docs/UI_GUIDE.md` (레이아웃·간격·타이포·액센트 팔레트·스켈레톤)
- `src/components/ReportView.tsx`(+test), `src/components/CommentQuote.tsx`(+test), `src/components/Skeleton.tsx`
- step 3·4 산출물 (SentimentChart 도넛, KeywordChart, StrengthsCard, ActionItemsCard, KpiCards)

## 작업

리포트 화면을 새 6섹션 레이아웃으로 재구성한다. **테스트를 먼저 작성하고 구현하라 (TDD).**

1. **`ReportView.tsx` 레이아웃 재구성** (PRD F2 순서 — 크리에이터 멘탈 모델: 한눈 요약 → 시각 데이터 → 할 일 → 근거):
   - 헤더(썸네일/제목 링크/채널/일시/댓글수/모델/복사 버튼 — 기존 유지)
   - ① **AI 총평** — `summary`를 크게 강조해 최상단 배치 (본문보다 큰 타이포, 카드 또는 구분된 영역)
   - ② **KPI 카드 4개** (`KpiCards`)
   - ③④ **2-col**: 도넛 차트(`SentimentChart`) + 키워드 막대(`KeywordChart`) — 모바일은 1-col 폴백
   - ⑤ **2-col**: 강점(`StrengthsCard`) + 액션 아이템(`ActionItemsCard`)
   - ⑥ 대표 댓글 (`CommentQuote` 목록)
   - 섹션 간 `space-y-8`, fade-in 등 기존 규칙 유지. lowReliability/샘플 배너·복사 Toast 연동 기존 동작 유지
   - 테스트 갱신: 총평 렌더, KPI 카드 존재, 섹션 구성(차트/강점/액션/댓글), 기존 헤더·복사 케이스 유지

2. **`CommentQuote.tsx` 강화**:
   - 감성색 **좌측 보더** (`border-l-2` — 긍정 green/부정 red/중립 neutral)
   - 감성 뱃지: 감성색 bg 틴트 + 텍스트 라벨 (색상에만 의존 금지)
   - 토픽을 태그 형태로 표기
   - 딥링크(`watch?v={id}&lc={commentId}`)·원문 그대로·좋아요 표기는 불변 (ADR-011)
   - 테스트 갱신: 보더/뱃지 클래스, 기존 딥링크·원문 케이스 유지

3. **`Skeleton.tsx` 갱신**: 새 레이아웃 형태(총평 블록 + KPI 4칸 + 2-col 차트 + 2-col 카드)를 따라 플레이스홀더 재배치 (`animate-pulse` 유지)

## Acceptance Criteria

```bash
npm run build   # 컴파일 에러 없음
npm test        # 전체 테스트 통과
npm run lint    # ESLint 에러 없음
```

## 검증 절차

1. 위 AC 커맨드를 실행한다.
2. 체크리스트:
   - 섹션 순서가 PRD F2와 일치하는가? (총평 → KPI → 차트 → 강점/액션 → 댓글)
   - 대표 댓글이 여전히 원문 그대로 렌더되는가? (LLM 변형 없음 — ADR-011)
   - 컴포넌트가 services를 직접 import하지 않는가?
3. 결과에 따라 `phases/1-report-redesign/index.json`의 step 5를 업데이트한다:
   - 성공 → `"status": "completed"`, `"summary": "산출물 한 줄 요약"`
   - 수정 3회 시도 후에도 실패 → `"status": "error"`, `"error_message": "구체적 에러 내용"`
   - 사용자 개입 필요 → `"status": "blocked"`, `"blocked_reason": "구체적 사유"` 후 즉시 중단

## 금지사항

- UI_GUIDE 안티패턴(보라/인디고, 글래스모피즘, 글로우, gradient orb, 균일 rounded-2xl)을 쓰지 마라
- 허용 목록 외 애니메이션을 추가하지 마라 (fade-in/스피너/pulse/토스트만 — UI_GUIDE)
- 대표 댓글 텍스트를 가공·요약하지 마라. 이유: 원문 보존이 결정사항 (ADR-011)
- 컴포넌트에서 fetch/SDK/localStorage를 호출하지 마라. 이유: CLAUDE.md CRITICAL
- 기존 테스트를 깨뜨리지 마라 (레이아웃 변경에 따른 단언 갱신은 허용)

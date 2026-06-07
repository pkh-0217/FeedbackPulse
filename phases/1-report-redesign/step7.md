# Step 7: final-audit

## 읽어야 할 파일

- `/CLAUDE.md` (CRITICAL 규칙 전체)
- `/docs/ARCHITECTURE.md`, `/docs/PRD.md`, `/docs/UI_GUIDE.md`, `/docs/ADR.md` (ADR-015)
- 이 phase의 step 0~6 산출물 전체 (`phases/1-report-redesign/index.json`의 summary 참고)

## 작업

새 기능 구현 없이 phase 전체를 점검·교정한다. 발견된 문제의 교정만 허용 (새 설계 금지).

1. **AC 전체 재실행**: `npm test` / `npm run build` / `npm run lint`

2. **아키텍처 감사** (각 항목을 실제로 grep/확인하고 결과를 기록하라):
   - 외부 네트워크: `fetch` 사용이 `src/services/youtube.ts`(와 테스트)에만, OpenAI SDK가 `src/services/openai.ts`(와 테스트)에만 존재하는가
   - `localStorage` 직접 접근이 `src/services/storage.ts`(와 테스트)에만 존재하는가
   - API 키 하드코딩 없음 (`sk-` 등 실키 패턴 — 테스트의 명백한 더미는 허용)
   - **v1 스키마 잔재 없음**: `grep -r "improvements" src/` 결과 0건, `KeywordList` 참조 0건
   - 사용자 에러 메시지 문자열이 `ErrorBanner.tsx` 한 곳에만 있는가
   - 백엔드/서버 코드·.env 의존이 없는가 (순수 정적 SPA)

3. **docs-코드 일치 점검**:
   - `types/report.ts`가 ARCHITECTURE.md의 v2 타입 블록과 일치
   - ReportView 섹션 순서가 PRD F2(총평→KPI→도넛→키워드 막대→강점/액션→대표 댓글)와 일치
   - 차트가 순수 SVG/CSS인가 — package.json에 차트 라이브러리 없음 (ADR-007)
   - UI_GUIDE 안티패턴 grep: `backdrop-filter`/`blur-3xl`/보라 계열(`purple`/`violet`/`indigo`) 사용 0건
   - sampleReport가 새 6섹션을 모두 채우는가 (summary/mentionCount/priority 포함)

4. **불일치 발견 시**: 코드를 docs에 맞게 교정한다 (docs가 기준). docs 자체의 오기를 발견하면 코드가 아닌 docs를 고치되, 설계 변경 수준이면 `blocked`로 보고하라.

## Acceptance Criteria

```bash
npm run build   # 컴파일 에러 없음
npm test        # 전체 테스트 통과
npm run lint    # ESLint 에러 없음
```

## 검증 절차

1. 위 AC 커맨드와 감사 항목 전체를 실행한다.
2. 결과에 따라 `phases/1-report-redesign/index.json`의 step 7을 업데이트한다:
   - 성공 → `"status": "completed"`, `"summary": "감사 결과 요약 (확인한 항목 포함)"`
   - 수정 3회 시도 후에도 실패 → `"status": "error"`, `"error_message": "구체적 에러 내용"`
   - 사용자 개입 필요 → `"status": "blocked"`, `"blocked_reason": "구체적 사유"` 후 즉시 중단

## 금지사항

- 새 기능·새 컴포넌트를 추가하지 마라. 이유: 이 step은 감사와 교정만
- 테스트를 약화(삭제·skip)시켜 통과시키지 마라. 이유: AC의 의미가 사라짐
- 감사 항목을 실제 확인 없이 "통과"로 기록하지 마라. 이유: 이 step의 존재 이유

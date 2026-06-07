# Step 0: report-schema-v2

## 읽어야 할 파일

먼저 아래 파일들을 읽고 프로젝트의 아키텍처와 설계 의도를 파악하라:

- `/docs/ARCHITECTURE.md` (핵심 타입 — `AnalysisOutput`/`Report` v2 블록, storage.ts `loadHistory` 주석)
- `/docs/ADR.md` (ADR-015 리포트 스키마 v2, ADR-013 샘플 리포트, ADR-014 설정 v1 폐기 전례)
- `src/types/report.ts`, `src/fixtures/sampleReport.ts`, `src/services/storage.ts` (현재 v1 구현)

이 phase는 완성된 MVP 위에서 리포트 스키마를 v2로 올리는 작업이다. 기존 코드를 꼼꼼히 읽고 설계 의도를 이해한 뒤 작업하라.

## 작업

리포트 스키마를 v2로 전환한다. **테스트를 먼저 작성하고 구현하라 (TDD).**

1. **`src/types/report.ts` — 스키마 v2** (ARCHITECTURE.md 타입 블록 그대로, ADR-015):
   - `AnalysisOutput`/`Report` 공통 변경:
     - `summary: string` 신설 (AI 총평 2~3문장)
     - `strengths: string[]` → `Array<{ label: string; detail: string }>`
     - `improvements: string[]` → **삭제**, 대신 `actionItems: Array<{ label: string; detail: string; priority: 'high' | 'medium' | 'low' }>`
     - `keywords: string[]` → `Array<{ text: string; mentionCount: number }>`
   - `sentiment`, `representativeComments`는 변경 없음

2. **`src/fixtures/sampleReport.ts` — 새 스키마로 갱신** (타입 검사로 강제됨 — ADR-013):
   - summary(그럴듯한 2~3문장 총평), 키워드에 mentionCount(내림차순, 최대 10개), 강점/액션 아이템 label+detail(label 5~15자 명사형), actionItems에 priority 부여(high 1~2개 포함)
   - 한국어 크리에이터 영상 가정의 기존 톤 유지. 감성 분포 합계 = 분석 댓글 수 불변식 유지

3. **`src/services/storage.ts` `loadHistory` — 구 스키마 항목 폐기** (ADR-015, TDD):
   - 로드 시 `typeof entry.report.summary !== 'string' || !Array.isArray(entry.report.actionItems)`인 항목을 필터링해 제외 (마이그레이션하지 않음 — settings v1 폐기와 동일 전례)
   - `storage.test.ts`에 케이스 추가: 구 스키마 항목(improvements/string[] keywords)이 섞인 히스토리 → 신 스키마 항목만 반환

4. **타입 변경으로 컴파일·테스트가 깨지는 기존 소비처의 최소 기계적 수정** (AC가 build/test green을 요구하므로):
   - `src/services/openai.ts`(ANALYSIS_SCHEMA·toReport), `src/lib/reportToText.ts`, `src/components/`(ReportView, StrengthsCard, KeywordList 등), 각 테스트의 Report fixture를 **컴파일과 기존 테스트가 통과하는 최소한으로만** 수정하라 (예: `improvements`→`actionItems` 참조 변경, `keywords.map(k => k.text)`, strengths 항목은 `label — detail` 단순 연결 표시)
   - **동작·레이아웃·프롬프트의 본격 변경은 금지** — 그것은 step 1~6의 작업이다. 이 step의 산출물은 "v2 타입으로 전부 컴파일되고 전체 테스트가 통과하는 상태"까지다
   - reportToText 스냅샷이 깨지면 새 출력 기준으로 갱신해도 된다 (step 2에서 어차피 재구성)

## Acceptance Criteria

```bash
npm run build   # 컴파일 에러 없음
npm test        # 전체 테스트 통과
npm run lint    # ESLint 에러 없음
```

## 검증 절차

1. 위 AC 커맨드를 실행한다.
2. 아키텍처 체크리스트를 확인한다:
   - `grep -r "improvements" src/` 결과가 비어 있는가? (필드 잔재 금지)
   - `AnalysisOutput`과 `Report`가 ARCHITECTURE.md v2 블록과 일치하는가?
   - sampleReport가 `Report` 타입을 그대로 사용하는가? (별도 타입 정의 금지)
3. 결과에 따라 `phases/1-report-redesign/index.json`의 step 0을 업데이트한다:
   - 성공 → `"status": "completed"`, `"summary": "산출물 한 줄 요약"`
   - 수정 3회 시도 후에도 실패 → `"status": "error"`, `"error_message": "구체적 에러 내용"`
   - 사용자 개입 필요 → `"status": "blocked"`, `"blocked_reason": "구체적 사유"` 후 즉시 중단

## 금지사항

- 구 스키마 히스토리를 마이그레이션하지 마라. 이유: ADR-015 — 로컬 캐시성 데이터라 폐기가 결정사항
- 이 step에서 UI 레이아웃/차트/프롬프트를 리디자인하지 마라. 이유: step 1~6의 범위 — 여기서는 타입 전환과 green 유지만
- `storage.ts` 밖에서 localStorage를 직접 호출하지 마라. 이유: CLAUDE.md CRITICAL
- API 키를 코드에 하드코딩하지 마라
- 기존 테스트를 삭제로 "통과"시키지 마라 (스키마 변경에 따른 fixture 갱신만 허용)

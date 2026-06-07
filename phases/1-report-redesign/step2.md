# Step 2: report-to-text

## 읽어야 할 파일

먼저 아래 파일들을 읽고 프로젝트의 아키텍처와 설계 의도를 파악하라:

- `/docs/PRD.md` (F2 — 새 6섹션 구성·용어 "액션 아이템")
- `/docs/ARCHITECTURE.md` (lib는 순수 함수만, 테스트 전략 — reportToText 스냅샷)
- `src/types/report.ts` (v2), `src/lib/reportToText.ts`, `src/lib/reportToText.test.ts` + 스냅샷

## 작업

`src/lib/reportToText.ts`를 새 리포트 구성에 맞게 재구성한다. **테스트를 먼저 작성하고 구현하라 (TDD).**

마크다운 텍스트 출력 구성 (PRD F2 섹션 순서를 따름):

1. 헤더(제목/채널/영상 링크/분석 일시/분석 댓글 수/모델) — 기존 형식 유지
2. **총평**: `summary` 본문
3. 감성 분포: 개수 + 비율 (기존 유지)
4. **키워드 TOP 10**: `텍스트(N회)` 형식, mentionCount 내림차순 (입력 Report는 이미 정렬·절단됨 — 그대로 출력)
5. 강점: `- **label** — detail` 형식
6. **액션 아이템**: `- [높음] **label** — detail` 형식 (priority 한국어 라벨: high=높음/medium=중간/low=낮음)
7. 대표 댓글: 기존 형식 유지 (원문 인용 + 좋아요 + 감성 라벨 + 토픽)

규칙:
- 순수 함수 유지 (부수효과 없음), 천 단위 구분·날짜 형식 등 기존 포맷 규칙 유지
- 섹션 제목에 "개선점"이라는 표현을 쓰지 마라 — "액션 아이템"으로 통일 (PRD 용어)

테스트:
- 새 구성 전체 스냅샷 갱신 (의도된 변경이므로 새 스냅샷이 정답 기준)
- summary 포함, 키워드 `(N회)` 표기, 액션 아이템 `[높음]` 표기, label/detail 연결을 개별 단언으로도 검증

## Acceptance Criteria

```bash
npm run build   # 컴파일 에러 없음
npm test        # 전체 테스트 통과
npm run lint    # ESLint 에러 없음
```

## 검증 절차

1. 위 AC 커맨드를 실행한다.
2. 체크리스트:
   - `reportToText`가 여전히 순수 함수인가? (네트워크/스토리지 접근 없음)
   - 출력에 "개선점" 문자열이 없는가?
3. 결과에 따라 `phases/1-report-redesign/index.json`의 step 2를 업데이트한다:
   - 성공 → `"status": "completed"`, `"summary": "산출물 한 줄 요약"`
   - 수정 3회 시도 후에도 실패 → `"status": "error"`, `"error_message": "구체적 에러 내용"`
   - 사용자 개입 필요 → `"status": "blocked"`, `"blocked_reason": "구체적 사유"` 후 즉시 중단

## 금지사항

- `lib/`에 부수효과를 넣지 마라. 이유: lib는 순수 함수만 (ARCHITECTURE.md 패턴)
- 함수 안에서 keywords를 재정렬하지 마라. 이유: 정렬·절단은 openai.ts `toReport`의 책임 — 중복 방어는 책임 경계를 흐림
- 기존 테스트를 깨뜨리지 마라 (스냅샷 갱신은 의도된 변경이므로 허용)

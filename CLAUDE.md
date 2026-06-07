# 프로젝트: FeedbackPulse

유튜브 URL 입력 → 댓글 수집(YouTube Data API v3) → OpenAI 분석 → 피드백 리포트를 보여주는 순수 정적 SPA.
구현 전 반드시 `docs/`(PRD, ARCHITECTURE, ADR, UI_GUIDE)를 먼저 읽을 것.

## 기술 스택
- Vite + React 19
- TypeScript (strict mode)
- Tailwind CSS v4
- openai SDK (브라우저 직접 호출 — Anthropic에서 전환, ADR-014)

## 아키텍처 규칙
- CRITICAL: 외부 네트워크 호출은 YouTube Data API v3와 OpenAI API 두 가지뿐이며, 반드시 `src/services/`의 래퍼(youtube.ts, openai.ts)를 경유할 것. 컴포넌트에서 직접 fetch/SDK 호출 금지
- CRITICAL: API 키는 localStorage(`fp:settings`)에서만 읽을 것. 코드·.env·빌드 산출물에 키 하드코딩 절대 금지
- CRITICAL: 백엔드/서버 코드를 추가하지 말 것. 이 프로젝트는 정적 호스팅에 배포되는 순수 SPA
- 컴포넌트는 `src/components/`, 타입은 `src/types/`, 순수 유틸은 `src/lib/`, 훅은 `src/hooks/`에 분리
- localStorage 접근은 `src/services/storage.ts` 래퍼로만 (키: `fp:settings`, `fp:history`)
- OpenAI 호출은 구조화 출력(`response_format: json_schema`, `strict: true`) 사용. 기본 모델 `gpt-5.1`. 스키마는 리포트 스키마 v2(`types/report.ts`의 `AnalysisOutput`)와 1:1 유지 (ADR-015)
- 리포트 용어: "개선점"이 아니라 **"액션 아이템"** (`actionItems` — UI 표기와 필드명 일치, ADR-015)
- 서비스 실패는 반드시 `AppError(code, retryable)`로 정규화할 것 (코드 목록은 `docs/ARCHITECTURE.md`). 사용자 메시지 매핑은 `ErrorBanner` 한 곳에만
- UI는 `docs/UI_GUIDE.md`의 다크 미니멀 가이드를 따를 것 (AI 슬롭 안티패턴 금지 목록 포함)

## 개발 프로세스
- CRITICAL: 새 기능 구현 시 반드시 테스트를 먼저 작성하고, 테스트가 통과하는 구현을 작성할 것 (TDD)
- 커밋 메시지는 conventional commits 형식을 따를 것 (feat:, fix:, docs:, refactor:)

## 명령어
npm run dev      # 개발 서버 (Vite)
npm run build    # 프로덕션 빌드 (tsc + vite build)
npm run lint     # ESLint
npm run test     # 테스트 (Vitest)
py scripts/execute.py <task>   # 하네스 step 순차 실행 (Windows; macOS/Linux는 python3)

## 환경 주의사항 (Windows)
- package.json의 test 스크립트는 반드시 `vitest run`으로 정의할 것 (watch 모드 금지 — Stop 훅과 AC 검증이 멈추지 않도록)
- Python 스크립트는 `py` 런처로 실행. 파일 I/O는 항상 `encoding="utf-8"` 명시 (시스템 기본이 cp949)

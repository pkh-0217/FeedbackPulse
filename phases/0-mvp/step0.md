# Step 0: project-setup

## 읽어야 할 파일

먼저 아래 파일들을 읽고 프로젝트의 아키텍처와 설계 의도를 파악하라:

- `/docs/ARCHITECTURE.md` (디렉토리 구조, 빌드·배포 섹션)
- `/docs/ADR.md` (ADR-001, ADR-006)
- `/CLAUDE.md` (기술 스택, 환경 주의사항)

## 작업

Vite + React 19 + TypeScript(strict) + Tailwind CSS v4 + Vitest 프로젝트를 **현재 디렉토리에** 스캐폴드한다. 디렉토리가 비어 있지 않으므로(`docs/`, `phases/`, `scripts/`, `CLAUDE.md`, `.claude/` 존재) `npm create vite`를 쓰지 말고 파일을 직접 작성하라.

생성할 파일:

1. **`package.json`** — scripts는 반드시 다음과 같이:
   - `"dev": "vite"`
   - `"build": "tsc -b && vite build"`
   - `"lint": "eslint ."`
   - `"test": "vitest run"` ← **반드시 `vitest run`** (watch 모드 금지 — CLAUDE.md CRITICAL)
   - dependencies: `react@^19`, `react-dom@^19`, `@anthropic-ai/sdk` (최신)
   - devDependencies: `typescript`, `vite`, `@vitejs/plugin-react`, `tailwindcss@^4`, `@tailwindcss/vite`, `vitest`, `jsdom`, `@testing-library/react`, `@testing-library/jest-dom`, `@testing-library/user-event`, `@types/react`, `@types/react-dom`, `@types/node`, `eslint`, `typescript-eslint`, `eslint-plugin-react-hooks`, `@eslint/js`, `globals`

2. **`vite.config.ts`** — `@vitejs/plugin-react` + `@tailwindcss/vite` 플러그인. Vitest 설정 포함 (`/// <reference types="vitest/config" />`):
   - `test: { environment: 'jsdom', setupFiles: './src/test/setup.ts', globals: true }`

3. **`tsconfig.json` / `tsconfig.app.json` / `tsconfig.node.json`** — Vite 표준 분할 구성, `strict: true`, `noUnusedLocals`, `noUnusedParameters` 활성화. `tsconfig.app.json`의 types에 `vitest/globals`, `@testing-library/jest-dom` 포함.

4. **`eslint.config.js`** — typescript-eslint + react-hooks 권장 구성. `dist/`, `scripts/`, `phases/` ignore.

5. **`index.html`** — `lang="ko"`, `<title>FeedbackPulse</title>`, 다크 배경(`#0a0a0a`)이 FOUC 없이 적용되도록 body 인라인 스타일 또는 CSS 즉시 로드.

6. **`src/index.css`** — `@import "tailwindcss";` (Tailwind v4 방식. tailwind.config.js 불필요) + 페이지 배경 `#0a0a0a`, 기본 텍스트 색.

7. **`src/main.tsx`**, **`src/App.tsx`** — App은 "FeedbackPulse" 페이지 제목(`text-4xl font-semibold text-white`)만 렌더하는 최소 플레이스홀더. 기능 구현 금지.

8. **`src/test/setup.ts`** — `import '@testing-library/jest-dom/vitest';`

9. **`src/App.test.tsx`** — TDD 시작점: App이 "FeedbackPulse" 텍스트를 렌더하는지 확인하는 스모크 테스트. **테스트를 먼저 작성한 뒤** App을 작성하라.

10. **`.gitignore`** — 기존 내용을 유지하면서 `node_modules/`, `dist/`, `coverage/`가 없으면 추가.

마지막으로 `npm install`을 실행해 `package-lock.json`을 생성하라.

## Acceptance Criteria

```bash
npm install     # 의존성 설치 성공
npm run build   # tsc + vite build 성공
npm test        # vitest run — 스모크 테스트 통과
npm run lint    # ESLint 에러 없음
```

## 검증 절차

1. 위 AC 커맨드를 실행한다.
2. 아키텍처 체크리스트를 확인한다:
   - `package.json`의 test 스크립트가 정확히 `vitest run`인가?
   - `.env`/`.env.*` 파일이 존재하지 않는가?
   - 기존 파일(`docs/`, `phases/`, `scripts/`, `CLAUDE.md`, `.claude/`)이 그대로인가?
3. 결과에 따라 `phases/0-mvp/index.json`의 step 0을 업데이트한다:
   - 성공 → `"status": "completed"`, `"summary": "산출물 한 줄 요약 (생성 파일·스택 버전)"`
   - 수정 3회 시도 후에도 실패 → `"status": "error"`, `"error_message": "구체적 에러 내용"`
   - 사용자 개입 필요 → `"status": "blocked"`, `"blocked_reason": "구체적 사유"` 후 즉시 중단

## 금지사항

- `.env` 또는 `.env.*` 파일을 만들지 마라. 이유: API 키는 런타임 localStorage로만 다루며, Vite 환경변수는 빌드 산출물에 인라인되어 키가 노출된다 (CLAUDE.md CRITICAL, ADR-001)
- test 스크립트를 `vitest`(watch)로 정의하지 마라. 이유: Stop 훅과 AC 검증이 끝나지 않는다
- `src/components/`, `src/services/`, `src/types/` 등 기능 코드를 미리 만들지 마라. 이유: 이후 step의 scope이며, 이 step은 빌드 가능한 빈 셸까지만
- 기존 파일(`docs/`, `scripts/`, `phases/`, `CLAUDE.md`, `.claude/`, `.gitignore`의 기존 항목)을 삭제하거나 덮어쓰지 마라
- recharts, chart.js, axios, zustand, redux 등 docs에 없는 의존성을 추가하지 마라. 이유: ADR 철학 — 의존성은 정당화될 때만

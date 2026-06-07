import type { AnalysisState } from '../hooks/useAnalysis';

// 진행 단계 표시 (PRD 일반 분석 플로우). fetching/analyzing에서만 렌더.
// 진행 텍스트는 aria-live="polite"로 스크린리더에 알린다 (접근성).
// 타입만 import — 훅을 연결하지 않는다 (조립은 step 9 App).

function fmtNum(n: number): string {
  return n.toLocaleString('en-US');
}

export function ProgressSteps({ state }: { state: AnalysisState }) {
  if (state.status !== 'fetching' && state.status !== 'analyzing') return null;

  return (
    <div
      aria-live="polite"
      className="rounded-lg border border-neutral-800 bg-[#141414] p-6"
    >
      {state.status === 'fetching' && (
        <p className="flex items-center gap-2 text-sm text-neutral-300">
          <Spinner />
          <span className="tabular-nums">댓글 수집 중 ({fmtNum(state.fetched)}/300)</span>
        </p>
      )}

      {state.status === 'analyzing' && (
        <div className="space-y-3">
          <p className="flex items-center gap-2 text-sm text-neutral-300">
            <Spinner />
            AI 분석 중
          </p>
          {/* 수집 결과 미리보기 — 대기가 깜깜하지 않게 (PRD). */}
          <dl className="flex flex-wrap gap-x-6 gap-y-1 text-sm text-neutral-400">
            <div className="flex gap-1.5">
              <dt>분석 댓글</dt>
              <dd className="tabular-nums text-neutral-200">{fmtNum(state.stats.count)}개</dd>
            </div>
            <div className="flex gap-1.5">
              <dt>총 좋아요</dt>
              <dd className="tabular-nums text-neutral-200">{fmtNum(state.stats.totalLikes)}</dd>
            </div>
          </dl>
          {state.stats.topComment && (
            <p className="border-l-2 border-neutral-700 pl-3 text-sm leading-relaxed text-neutral-400">
              <span className="text-neutral-500">최다 좋아요 댓글 · </span>
              {state.stats.topComment.text}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

function Spinner() {
  return (
    <svg
      className="h-4 w-4 shrink-0 animate-spin text-neutral-400"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      <circle
        className="opacity-25"
        cx="12"
        cy="12"
        r="10"
        stroke="currentColor"
        strokeWidth="1.5"
      />
      <path
        className="opacity-75"
        d="M12 2a10 10 0 0 1 10 10"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

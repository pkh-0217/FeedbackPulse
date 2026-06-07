import type { AnalysisState } from '../hooks/useAnalysis';

// 진행 단계 표시 (PRD 일반 분석 플로우 — 3단계 스텝퍼). fetching/analyzing에서만 렌더.
// 진행 텍스트는 aria-live="polite"로 스크린리더에 알린다 (접근성).
// 타입만 import — 훅을 연결하지 않는다 (조립은 step 9 App).

type StepStatus = 'done' | 'active' | 'pending';

const STEP_LABELS = ['댓글 수집', 'AI 분석', '리포트'] as const;

function fmtNum(n: number): string {
  return n.toLocaleString('en-US');
}

export function ProgressSteps({ state }: { state: AnalysisState }) {
  if (state.status !== 'fetching' && state.status !== 'analyzing') return null;

  // 현재 활성 단계 인덱스 (0=수집, 1=분석). 리포트(2)는 이 컴포넌트에서 항상 대기.
  const activeIndex = state.status === 'fetching' ? 0 : 1;

  return (
    <div
      aria-live="polite"
      className="rounded-lg border border-neutral-800 bg-[#141414] p-6"
    >
      <ol className="space-y-4">
        {STEP_LABELS.map((label, i) => {
          const status: StepStatus =
            i < activeIndex ? 'done' : i === activeIndex ? 'active' : 'pending';
          return (
            <li key={label} className="space-y-3">
              <div className="flex items-center gap-2 text-sm">
                <StepIcon status={status} />
                <span className={status === 'pending' ? 'text-neutral-500' : 'text-neutral-300'}>
                  {label}
                </span>
              </div>

              {/* 진행 중 단계 아래에 기존 상세 유지 (수집 카운트 / 수집 통계 미리보기). */}
              {status === 'active' && state.status === 'fetching' && (
                <p className="pl-7 text-sm tabular-nums text-neutral-400">
                  댓글 수집 중 ({fmtNum(state.fetched)}/300)
                </p>
              )}
              {status === 'active' && state.status === 'analyzing' && (
                <div className="space-y-3 pl-7">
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
            </li>
          );
        })}
      </ol>
    </div>
  );
}

function StepIcon({ status }: { status: StepStatus }) {
  if (status === 'done') {
    return (
      <svg
        className="h-4 w-4 shrink-0 text-green-500"
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M5 13l4 4L19 7"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  if (status === 'active') return <Spinner />;
  return (
    <svg
      className="h-4 w-4 shrink-0 text-neutral-500"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.5" />
    </svg>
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

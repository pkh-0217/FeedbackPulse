import type { Report } from '../types/report';

// KPI 요약 카드 4개 (UI_GUIDE). Report에서 파생 가능한 데이터만 사용 — 히스토리 재표시 호환.
// 수치는 text-3xl font-semibold tabular-nums, 천 단위 구분. 데스크톱 4열 / 모바일 2×2.

function fmtNum(n: number): string {
  return n.toLocaleString('en-US');
}

const CARD = 'rounded-lg border border-neutral-800 bg-[#141414] p-6';
const LABEL = 'text-sm font-medium uppercase tracking-wide text-neutral-400';
const VALUE = 'mt-2 text-3xl font-semibold tabular-nums';

export function KpiCards({
  report,
  analyzedCommentCount,
}: {
  report: Report;
  analyzedCommentCount: number;
}) {
  const { positive, negative, neutral } = report.sentiment;
  const total = positive + negative + neutral;
  const positivePct = total === 0 ? 0 : Math.round((positive / total) * 100);
  // 부정이 긍정보다 많으면 긍정률을 빨강으로 표시 (UI_GUIDE).
  const positiveColor = negative > positive ? 'text-red-500' : 'text-green-500';
  const highCount = report.actionItems.filter((a) => a.priority === 'high').length;
  const topKeyword = report.keywords[0]?.text ?? '—';

  return (
    <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
      <div className={CARD}>
        <div className={LABEL}>긍정 비율</div>
        <div className={`${VALUE} ${positiveColor}`}>{positivePct}%</div>
      </div>
      <div className={CARD}>
        <div className={LABEL}>분석 댓글 수</div>
        <div className={`${VALUE} text-white`}>{fmtNum(analyzedCommentCount)}</div>
      </div>
      <div className={CARD}>
        <div className={LABEL}>높은 우선순위 액션</div>
        <div className={`${VALUE} text-white`}>{fmtNum(highCount)}건</div>
      </div>
      <div className={CARD}>
        <div className={LABEL}>TOP 키워드</div>
        <div className="mt-2 truncate text-2xl font-semibold text-white" title={topKeyword}>
          {topKeyword}
        </div>
      </div>
    </div>
  );
}

import type { Report, Sentiment } from '../types/report';

// 감성 분포 가로 스택 바 — 순수 div/CSS로 직접 렌더 (ADR-007, 차트 라이브러리 금지).
// 색상 + 한국어 라벨 + 개수/비율 수치를 함께 표기한다 (색에만 의존 금지 — 접근성).

const SEGMENTS: { key: Sentiment; label: string; color: string }[] = [
  { key: 'positive', label: '긍정', color: '#22c55e' },
  { key: 'negative', label: '부정', color: '#ef4444' },
  { key: 'neutral', label: '중립', color: '#525252' },
];

function fmtNum(n: number): string {
  return n.toLocaleString('en-US');
}

export function SentimentChart({ sentiment }: { sentiment: Report['sentiment'] }) {
  const total = sentiment.positive + sentiment.negative + sentiment.neutral;
  const pct = (n: number) => (total === 0 ? 0 : Math.round((n / total) * 100));

  return (
    <section className="rounded-lg border border-neutral-800 bg-[#141414] p-6">
      <h2 className="mb-4 text-sm font-medium uppercase tracking-wide text-neutral-400">
        감성 분포
      </h2>

      <div className="flex h-3 w-full overflow-hidden rounded-full bg-neutral-900">
        {SEGMENTS.map((s) => (
          <div
            key={s.key}
            style={{ width: `${pct(sentiment[s.key])}%`, backgroundColor: s.color }}
          />
        ))}
      </div>

      <dl className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
        {SEGMENTS.map((s) => (
          <div key={s.key} className="flex items-center gap-2">
            <span
              aria-hidden="true"
              className="h-2.5 w-2.5 shrink-0 rounded-full"
              style={{ backgroundColor: s.color }}
            />
            <dt className="text-sm text-neutral-400">{s.label}</dt>
            <dd className="text-sm tabular-nums text-neutral-200">
              {fmtNum(sentiment[s.key])}개 ({pct(sentiment[s.key])}%)
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

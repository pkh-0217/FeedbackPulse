import type { Report, Sentiment } from '../types/report';

// 감성 분포 도넛 차트 — 순수 SVG로 직접 렌더 (ADR-007, 차트 라이브러리 금지).
// 색상 + 한국어 라벨 + 개수/비율 수치를 함께 표기한다 (색에만 의존 금지 — 접근성).

const SEGMENTS: { key: Sentiment; label: string; color: string }[] = [
  { key: 'positive', label: '긍정', color: '#22c55e' },
  { key: 'negative', label: '부정', color: '#ef4444' },
  { key: 'neutral', label: '중립', color: '#525252' },
];

const RADIUS = 40;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

function fmtNum(n: number): string {
  return n.toLocaleString('en-US');
}

export function SentimentChart({ sentiment }: { sentiment: Report['sentiment'] }) {
  const total = sentiment.positive + sentiment.negative + sentiment.neutral;
  const pct = (n: number) => (total === 0 ? 0 : Math.round((n / total) * 100));

  // 원호: 누적 비율로 dashoffset을 밀어 이어 붙인다 (12시 방향 시작).
  let acc = 0;
  const arcs = SEGMENTS.map((s) => {
    const fraction = total === 0 ? 0 : sentiment[s.key] / total;
    const len = fraction * CIRCUMFERENCE;
    const offset = -acc * CIRCUMFERENCE;
    acc += fraction;
    return { ...s, len, offset };
  });

  const ariaLabel = SEGMENTS.map(
    (s) => `${s.label} ${pct(sentiment[s.key])}% ${fmtNum(sentiment[s.key])}개`,
  ).join(', ');

  return (
    <section className="rounded-lg border border-neutral-800 bg-[#141414] p-6">
      <h2 className="mb-4 text-sm font-medium uppercase tracking-wide text-neutral-400">
        감성 분포
      </h2>

      <div className="flex flex-col items-center gap-6 sm:flex-row sm:gap-8">
        <div className="relative h-40 w-40 shrink-0" role="img" aria-label={ariaLabel}>
          <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90">
            <circle
              cx="50"
              cy="50"
              r={RADIUS}
              fill="none"
              stroke="#262626"
              strokeWidth="12"
            />
            {arcs.map((a) => (
              <circle
                key={a.key}
                cx="50"
                cy="50"
                r={RADIUS}
                fill="none"
                stroke={a.color}
                strokeWidth="12"
                strokeDasharray={`${a.len} ${CIRCUMFERENCE - a.len}`}
                strokeDashoffset={a.offset}
              />
            ))}
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-3xl font-semibold tabular-nums text-white">
              {pct(sentiment.positive)}%
            </span>
            <span className="text-xs text-neutral-500">긍정률</span>
          </div>
        </div>

        <dl className="grid w-full grid-cols-1 gap-3 sm:flex-1">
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
      </div>
    </section>
  );
}

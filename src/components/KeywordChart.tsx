// 키워드 TOP 10 가로 막대 그래프 — div 폭 기반 순수 CSS (ADR-007, 차트 라이브러리 금지).
// 막대 색 sky-500, 키워드명 + 언급 횟수를 함께 표기한다 (색에만 의존 금지 — 접근성).

const MAX_ITEMS = 10;

export function KeywordChart({
  keywords,
}: {
  keywords: Array<{ text: string; mentionCount: number }>;
}) {
  const top = keywords.slice(0, MAX_ITEMS);
  const max = top.reduce((m, k) => Math.max(m, k.mentionCount), 0);
  const width = (n: number) => (max === 0 ? 0 : Math.round((n / max) * 100));

  return (
    <section className="rounded-lg border border-neutral-800 bg-[#141414] p-6">
      <h2 className="mb-4 text-sm font-medium uppercase tracking-wide text-neutral-400">
        키워드 TOP 10
      </h2>

      {top.length === 0 ? (
        <p className="text-sm text-neutral-500">키워드가 없습니다.</p>
      ) : (
        <ol className="space-y-2">
          {top.map((k, i) => (
            <li key={`${k.text}-${i}`} className="flex items-center gap-3">
              <span className="w-28 shrink-0 truncate text-sm text-neutral-300">
                {k.text}
              </span>
              <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-neutral-900">
                <div
                  className="h-full rounded-full bg-sky-500"
                  style={{ width: `${width(k.mentionCount)}%` }}
                />
              </div>
              <span className="w-12 shrink-0 text-right text-sm tabular-nums text-neutral-400">
                {k.mentionCount}회
              </span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

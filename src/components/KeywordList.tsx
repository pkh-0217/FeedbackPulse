// 키워드/토픽을 태그형으로 나열한다 (무채색 — 색은 감성 표현에만 사용, UI_GUIDE).

export function KeywordList({ keywords }: { keywords: string[] }) {
  return (
    <section className="rounded-lg border border-neutral-800 bg-[#141414] p-6">
      <h2 className="mb-4 text-sm font-medium uppercase tracking-wide text-neutral-400">
        키워드
      </h2>
      <ul className="flex flex-wrap gap-2">
        {keywords.map((keyword, i) => (
          <li
            key={`${keyword}-${i}`}
            className="rounded-md border border-neutral-800 bg-neutral-900 px-2.5 py-1 text-xs text-neutral-300"
          >
            {keyword}
          </li>
        ))}
      </ul>
    </section>
  );
}

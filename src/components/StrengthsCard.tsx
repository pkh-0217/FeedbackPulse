// 강점/개선점 공용 리스트 카드. 항목 개수 변동에 견디게 렌더링한다 (ADR-004 주의).

export function StrengthsCard({ title, items }: { title: string; items: string[] }) {
  return (
    <section className="rounded-lg border border-neutral-800 bg-[#141414] p-6">
      <h2 className="mb-4 text-sm font-medium uppercase tracking-wide text-neutral-400">
        {title}
      </h2>
      <ul className="space-y-2">
        {items.map((item, i) => (
          <li key={i} className="flex gap-2 text-sm leading-relaxed text-neutral-300">
            <span aria-hidden="true" className="select-none text-neutral-600">
              ·
            </span>
            <span>{item}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

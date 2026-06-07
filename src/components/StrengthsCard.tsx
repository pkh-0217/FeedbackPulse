// 강점 카드 — label/detail 2단 위계 (UI_GUIDE). green-500 액센트 체크 아이콘.
// 항목 수 변동(3~7개)에 견디게 렌더링한다.

export function StrengthsCard({
  strengths,
}: {
  strengths: Array<{ label: string; detail: string }>;
}) {
  return (
    <section className="rounded-lg border border-neutral-800 bg-[#141414] p-6">
      <h2 className="mb-4 text-sm font-medium uppercase tracking-wide text-neutral-400">강점</h2>
      <ul className="space-y-4">
        {strengths.map((s, i) => (
          <li key={i} className="flex gap-3">
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              fill="none"
              stroke="#22c55e"
              strokeWidth={1.5}
              className="mt-0.5 h-5 w-5 shrink-0"
            >
              <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
            </svg>
            <div className="space-y-1">
              <div className="text-sm font-medium text-white">{s.label}</div>
              <div className="text-sm text-neutral-400">{s.detail}</div>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

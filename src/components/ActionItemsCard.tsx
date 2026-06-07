// 액션 아이템 카드 — label/detail 2단 위계 + 우선순위 뱃지 (UI_GUIDE). amber-500 액센트.
// 우선순위는 색 + 한국어 텍스트를 항상 병기한다 (색에만 의존 금지 — 접근성).
// 표시는 입력 순서 그대로 — high 우선 정렬은 openai.ts toReport의 단일 책임 (ADR-015).

type Priority = 'high' | 'medium' | 'low';

const PRIORITY_LABEL: Record<Priority, string> = {
  high: '높음',
  medium: '중간',
  low: '낮음',
};

const PRIORITY_BADGE: Record<Priority, string> = {
  high: 'border-red-500/30 bg-red-500/10 text-red-400',
  medium: 'border-amber-500/30 bg-amber-500/10 text-amber-400',
  low: 'border-neutral-700 bg-neutral-800 text-neutral-400',
};

export function ActionItemsCard({
  actionItems,
}: {
  actionItems: Array<{ label: string; detail: string; priority: Priority }>;
}) {
  return (
    <section className="rounded-lg border border-neutral-800 bg-[#141414] p-6">
      <h2 className="mb-4 flex items-center gap-2 text-sm font-medium uppercase tracking-wide text-neutral-400">
        <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full bg-amber-500" />
        액션 아이템
      </h2>
      <ul className="space-y-4">
        {actionItems.map((a, i) => (
          <li key={i} className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="text-sm font-medium text-white">{a.label}</span>
              <span
                className={`shrink-0 rounded-full border px-2 py-0.5 text-xs ${PRIORITY_BADGE[a.priority]}`}
              >
                {PRIORITY_LABEL[a.priority]}
              </span>
            </div>
            <div className="text-sm text-neutral-400">{a.detail}</div>
          </li>
        ))}
      </ul>
    </section>
  );
}

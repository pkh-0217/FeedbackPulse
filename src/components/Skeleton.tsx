// 리포트 로딩 스켈레톤 — 리포트 섹션 형태를 따라 배치 (UI_GUIDE).

function Block({ className }: { className: string }) {
  return <div className={`animate-pulse rounded bg-neutral-800 ${className}`} />;
}

export function Skeleton() {
  return (
    <div className="space-y-8" aria-hidden="true">
      {/* 헤더 */}
      <div className="flex gap-4">
        <Block className="h-24 w-40 shrink-0" />
        <div className="flex-1 space-y-3 py-1">
          <Block className="h-6 w-2/3" />
          <Block className="h-4 w-1/3" />
          <Block className="h-4 w-1/2" />
        </div>
      </div>

      {/* 감성 분포 */}
      <div className="space-y-4 rounded-lg border border-neutral-800 bg-[#141414] p-6">
        <Block className="h-4 w-24" />
        <Block className="h-3 w-full" />
      </div>

      {/* 강점 / 개선점 */}
      <div className="grid gap-8 md:grid-cols-2">
        {[0, 1].map((col) => (
          <div
            key={col}
            className="space-y-3 rounded-lg border border-neutral-800 bg-[#141414] p-6"
          >
            <Block className="h-4 w-20" />
            <Block className="h-4 w-full" />
            <Block className="h-4 w-5/6" />
            <Block className="h-4 w-4/6" />
          </div>
        ))}
      </div>
    </div>
  );
}

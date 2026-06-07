// 샘플 리포트 상단 배너 (ADR-013, F5 온보딩). 앰버 경고 구조 (UI_GUIDE 에러 배너).

export function SampleReportBanner({ onAnalyzeMine }: { onAnalyzeMine: () => void }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-500/30 bg-amber-500/10 p-4">
      <p className="text-sm">
        <span className="font-medium text-amber-300">샘플 데이터입니다</span>
        <span className="text-neutral-400"> · 실제 영상의 댓글로 분석하려면 URL을 입력하세요.</span>
      </p>
      <button
        type="button"
        onClick={onAnalyzeMine}
        className="rounded-lg bg-white px-4 py-2 font-medium text-black hover:bg-neutral-200 focus-visible:ring-2 focus-visible:ring-neutral-400 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0a0a0a] focus-visible:outline-none"
      >
        내 영상 분석하기
      </button>
    </div>
  );
}

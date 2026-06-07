import type { Report, Sentiment } from '../types/report';

// 대표 댓글 인용 — 원문 그대로 표시 (ADR-011, LLM 변형 없음).
// 전체가 유튜브 해당 댓글 딥링크. 감성은 색 + 텍스트 라벨 병기 (색에만 의존 금지).

const SENTIMENT_META: Record<Sentiment, { label: string; color: string }> = {
  positive: { label: '긍정', color: '#22c55e' },
  negative: { label: '부정', color: '#ef4444' },
  neutral: { label: '중립', color: '#525252' },
};

export function CommentQuote({
  comment,
  videoId,
}: {
  comment: Report['representativeComments'][number];
  videoId: string;
}) {
  const meta = SENTIMENT_META[comment.sentiment];
  const href = `https://www.youtube.com/watch?v=${videoId}&lc=${comment.commentId}`;

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="block rounded-lg border border-neutral-800 bg-[#141414] p-4 transition-colors hover:border-neutral-600 focus-visible:ring-2 focus-visible:ring-neutral-400 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0a0a0a] focus-visible:outline-none"
    >
      <p className="text-sm leading-relaxed text-neutral-300">{comment.text}</p>
      <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-neutral-400">
        <span className="inline-flex items-center gap-1.5">
          <span
            aria-hidden="true"
            className="h-2 w-2 rounded-full"
            style={{ backgroundColor: meta.color }}
          />
          <span style={{ color: meta.color }}>{meta.label}</span>
        </span>
        <span className="text-neutral-500">{comment.topic}</span>
        <span className="tabular-nums text-neutral-500">
          좋아요 {comment.likeCount.toLocaleString('en-US')}
        </span>
      </div>
    </a>
  );
}

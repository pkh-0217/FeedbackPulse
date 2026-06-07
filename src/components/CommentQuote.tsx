import type { Report, Sentiment } from '../types/report';

// 대표 댓글 인용 — 원문 그대로 표시 (ADR-011, LLM 변형 없음).
// 전체가 유튜브 해당 댓글 딥링크. 감성색 좌측 보더 + 감성 뱃지(색 틴트 + 텍스트 라벨, 색에만 의존 금지) + 토픽 태그.

const SENTIMENT_META: Record<Sentiment, { label: string; border: string; badge: string }> = {
  positive: { label: '긍정', border: 'border-l-green-500', badge: 'bg-green-500/10 text-green-400' },
  negative: { label: '부정', border: 'border-l-red-500', badge: 'bg-red-500/10 text-red-400' },
  neutral: {
    label: '중립',
    border: 'border-l-neutral-500',
    badge: 'bg-neutral-700/40 text-neutral-300',
  },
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
      className={`block rounded-lg border border-l-2 border-neutral-800 bg-[#141414] p-4 transition-colors hover:border-neutral-600 focus-visible:ring-2 focus-visible:ring-neutral-400 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0a0a0a] focus-visible:outline-none ${meta.border}`}
    >
      <p className="text-sm leading-relaxed text-neutral-300">{comment.text}</p>
      <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-neutral-400">
        <span className={`rounded-full px-2 py-0.5 ${meta.badge}`}>{meta.label}</span>
        <span className="rounded-full border border-neutral-700 px-2 py-0.5 text-neutral-400">
          {comment.topic}
        </span>
        <span className="tabular-nums text-neutral-500">
          좋아요 {comment.likeCount.toLocaleString('en-US')}
        </span>
      </div>
    </a>
  );
}

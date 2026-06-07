import type { Report } from '../types/report';
import type { VideoMeta } from '../types/comment';
import type { ModelId } from '../types/settings';
import { reportToText } from '../lib/reportToText';
import { SentimentChart } from './SentimentChart';
import { StrengthsCard } from './StrengthsCard';
import { ActionItemsCard } from './ActionItemsCard';
import { KeywordChart } from './KeywordChart';
import { KpiCards } from './KpiCards';
import { CommentQuote } from './CommentQuote';
import { SampleReportBanner } from './SampleReportBanner';

// 리포트 컨테이너 (PRD F2). 헤더 메타 → ①총평 → ②KPI → ③④차트 2col → ⑤강점/액션 2col → ⑥대표 댓글 + 텍스트 복사.
// 서비스/스토리지를 직접 호출하지 않고 props·콜백으로만 동작한다 (CLAUDE.md CRITICAL).
// 복사는 navigator.clipboard만 사용 (외부 네트워크 아님 — 허용).

interface ReportViewProps {
  report: Report;
  meta: VideoMeta;
  analyzedAt: string;
  analyzedCommentCount: number;
  model: ModelId;
  lowReliability?: boolean;
  isSample?: boolean;
  onAnalyzeMine?: () => void;
  onCopied?: (ok: boolean) => void;
}

function fmtNum(n: number): string {
  return n.toLocaleString('en-US');
}

// 2026.06.07 14:30 형식 (UTC 기준으로 결정적 — reportToText와 동일 규약).
function fmtDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const p = (v: number) => String(v).padStart(2, '0');
  return (
    `${d.getUTCFullYear()}.${p(d.getUTCMonth() + 1)}.${p(d.getUTCDate())} ` +
    `${p(d.getUTCHours())}:${p(d.getUTCMinutes())}`
  );
}

export function ReportView({
  report,
  meta,
  analyzedAt,
  analyzedCommentCount,
  model,
  lowReliability = false,
  isSample = false,
  onAnalyzeMine,
  onCopied,
}: ReportViewProps) {
  const videoUrl = `https://www.youtube.com/watch?v=${meta.videoId}`;

  const handleCopy = async () => {
    try {
      const text = reportToText(report, meta, { analyzedAt, analyzedCommentCount, model });
      await navigator.clipboard.writeText(text);
      onCopied?.(true);
    } catch {
      onCopied?.(false);
    }
  };

  return (
    <div className="animate-fade-in space-y-8">
      {isSample && onAnalyzeMine && <SampleReportBanner onAnalyzeMine={onAnalyzeMine} />}

      {/* 헤더 */}
      <div className="flex flex-col gap-4 sm:flex-row">
        <a
          href={videoUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="shrink-0 focus-visible:ring-2 focus-visible:ring-neutral-400 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0a0a0a] focus-visible:outline-none"
        >
          <img
            src={meta.thumbnailUrl}
            alt=""
            className="h-24 w-40 rounded-lg border border-neutral-800 object-cover"
          />
        </a>

        <div className="flex flex-1 flex-col gap-2">
          <a
            href={videoUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-xl font-semibold text-white hover:text-neutral-200 focus-visible:ring-2 focus-visible:ring-neutral-400 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0a0a0a] focus-visible:outline-none"
          >
            {meta.title}
          </a>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-neutral-400">
            <span>{meta.channelTitle}</span>
            <span aria-hidden="true" className="text-neutral-700">
              ·
            </span>
            <span className="tabular-nums">{fmtDate(analyzedAt)}</span>
            <span aria-hidden="true" className="text-neutral-700">
              ·
            </span>
            <span className="tabular-nums">분석 댓글 {fmtNum(analyzedCommentCount)}개</span>
            <span aria-hidden="true" className="text-neutral-700">
              ·
            </span>
            <span>{model}</span>
          </div>
          <div>
            <button
              type="button"
              onClick={handleCopy}
              className="mt-1 rounded-lg border border-neutral-800 bg-neutral-900 px-3 py-1.5 text-sm text-neutral-300 hover:border-neutral-600 hover:text-white focus-visible:ring-2 focus-visible:ring-neutral-400 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0a0a0a] focus-visible:outline-none"
            >
              리포트 텍스트 복사
            </button>
          </div>
        </div>
      </div>

      {lowReliability && (
        <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-neutral-200">
          댓글이 적어 신뢰도가 낮을 수 있습니다.
        </div>
      )}

      {/* ① AI 총평 — 최상단 강조 (10초 안에 전체 파악) */}
      <section className="rounded-lg border border-neutral-800 bg-[#141414] p-6">
        <h2 className="mb-3 text-sm font-medium uppercase tracking-wide text-neutral-400">
          AI 총평
        </h2>
        <p className="text-lg leading-relaxed text-neutral-200">{report.summary}</p>
      </section>

      {/* ② KPI 요약 카드 4개 */}
      <KpiCards report={report} analyzedCommentCount={analyzedCommentCount} />

      {/* ③④ 시각 데이터 — 도넛 + 키워드 막대 (모바일 1-col 폴백) */}
      <div className="grid gap-8 md:grid-cols-2">
        <SentimentChart sentiment={report.sentiment} />
        <KeywordChart keywords={report.keywords} />
      </div>

      {/* ⑤ 강점 / 액션 아이템 */}
      <div className="grid gap-8 md:grid-cols-2">
        <StrengthsCard strengths={report.strengths} />
        <ActionItemsCard actionItems={report.actionItems} />
      </div>

      {/* ⑥ 대표 댓글 (근거) */}
      <section className="space-y-3">
        <h2 className="text-sm font-medium uppercase tracking-wide text-neutral-400">
          대표 댓글
        </h2>
        <div className="space-y-3">
          {report.representativeComments.map((comment) => (
            <CommentQuote key={comment.commentId} comment={comment} videoId={meta.videoId} />
          ))}
        </div>
      </section>
    </div>
  );
}

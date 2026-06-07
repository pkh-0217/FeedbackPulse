import { useState } from 'react';
import type { HistoryEntry } from '../services/storage';
import type { Sentiment } from '../types/report';

// 히스토리 목록 (PRD F3). 항목 선택·재분석·삭제·전체 삭제·빈 상태.
// 컴포넌트는 props/콜백만 사용한다 — 스토리지 접근은 호출부(useHistory)가 수행.

const SEGMENTS: { key: Sentiment; color: string }[] = [
  { key: 'positive', color: '#22c55e' },
  { key: 'negative', color: '#ef4444' },
  { key: 'neutral', color: '#525252' },
];

function fmtNum(n: number): string {
  return n.toLocaleString('en-US');
}

// 2026.06.07 14:30 형식 (UTC 기준 — reportToText/ReportView와 동일 규약).
function fmtDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const p = (v: number) => String(v).padStart(2, '0');
  return (
    `${d.getUTCFullYear()}.${p(d.getUTCMonth() + 1)}.${p(d.getUTCDate())} ` +
    `${p(d.getUTCHours())}:${p(d.getUTCMinutes())}`
  );
}

// 감성 미니 바 (색 + 비율). 합계 0이면 빈 트랙.
function SentimentMiniBar({ sentiment }: { sentiment: HistoryEntry['report']['sentiment'] }) {
  const total = sentiment.positive + sentiment.negative + sentiment.neutral;
  return (
    <div
      className="flex h-1.5 w-full overflow-hidden rounded-full bg-neutral-800"
      aria-hidden="true"
    >
      {total > 0 &&
        SEGMENTS.map((s) => (
          <div
            key={s.key}
            style={{ width: `${(sentiment[s.key] / total) * 100}%`, backgroundColor: s.color }}
          />
        ))}
    </div>
  );
}

interface HistoryListProps {
  entries: HistoryEntry[];
  onSelect: (e: HistoryEntry) => void;
  onReanalyze: (e: HistoryEntry) => void;
  onRemove: (id: string) => void;
  onClearAll: () => void;
  onShowSample: () => void;
}

export function HistoryList({
  entries,
  onSelect,
  onReanalyze,
  onRemove,
  onClearAll,
  onShowSample,
}: HistoryListProps) {
  const [confirmClear, setConfirmClear] = useState(false);

  // 빈 상태 — 중앙 정렬 허용 예외, 장식 일러스트 금지 (UI_GUIDE).
  // "샘플 리포트 보기"는 첫 방문에서 리포트로 진입하는 핵심 동선이라
  // 텍스트 링크가 아닌 눈에 띄는 보조 버튼으로 격상 (UI_GUIDE 빈 상태 스펙).
  if (entries.length === 0) {
    return (
      <div className="flex flex-col items-center gap-4 py-12 text-center">
        <p className="text-sm text-neutral-500">아직 분석한 영상이 없습니다</p>
        <button
          type="button"
          onClick={onShowSample}
          className="rounded-lg border border-neutral-700 px-4 py-2 text-neutral-200 hover:bg-neutral-900 focus-visible:ring-2 focus-visible:ring-neutral-400 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0a0a0a] focus-visible:outline-none"
        >
          샘플 리포트 보기
        </button>
      </div>
    );
  }

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-medium uppercase tracking-wide text-neutral-400">히스토리</h2>
        {confirmClear ? (
          <span className="flex items-center gap-3 text-sm text-neutral-400">
            전체 삭제하시겠습니까
            <button
              type="button"
              onClick={() => {
                setConfirmClear(false);
                onClearAll();
              }}
              className="text-red-400 hover:text-red-300 focus-visible:ring-2 focus-visible:ring-neutral-400 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0a0a0a] focus-visible:outline-none"
            >
              삭제
            </button>
            <button
              type="button"
              onClick={() => setConfirmClear(false)}
              className="text-neutral-500 hover:text-neutral-300 focus-visible:ring-2 focus-visible:ring-neutral-400 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0a0a0a] focus-visible:outline-none"
            >
              취소
            </button>
          </span>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmClear(true)}
            className="text-sm text-neutral-500 hover:text-neutral-300 focus-visible:ring-2 focus-visible:ring-neutral-400 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0a0a0a] focus-visible:outline-none"
          >
            전체 삭제
          </button>
        )}
      </div>

      <ul className="space-y-3">
        {entries.map((entry) => (
          <li
            key={entry.id}
            className="rounded-lg border border-neutral-800 bg-[#141414] p-4"
          >
            <div className="flex gap-4">
              <button
                type="button"
                onClick={() => onSelect(entry)}
                className="flex flex-1 gap-4 text-left focus-visible:ring-2 focus-visible:ring-neutral-400 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0a0a0a] focus-visible:outline-none"
              >
                <img
                  src={entry.meta.thumbnailUrl}
                  alt=""
                  className="h-16 w-28 shrink-0 rounded-md border border-neutral-800 object-cover"
                />
                <div className="min-w-0 flex-1 space-y-1.5">
                  <p className="truncate text-sm font-medium text-neutral-100">{entry.meta.title}</p>
                  <div className="flex flex-wrap items-center gap-x-2 text-xs text-neutral-400">
                    <span className="truncate">{entry.meta.channelTitle}</span>
                    <span aria-hidden="true" className="text-neutral-700">·</span>
                    <span className="tabular-nums">{fmtDate(entry.analyzedAt)}</span>
                    <span aria-hidden="true" className="text-neutral-700">·</span>
                    <span className="tabular-nums">댓글 {fmtNum(entry.analyzedCommentCount)}개</span>
                  </div>
                  <SentimentMiniBar sentiment={entry.report.sentiment} />
                </div>
              </button>

              <div className="flex shrink-0 flex-col items-end gap-2">
                <button
                  type="button"
                  onClick={() => onReanalyze(entry)}
                  className="rounded-lg border border-neutral-800 bg-neutral-900 px-3 py-1.5 text-xs text-neutral-300 hover:border-neutral-600 hover:text-white focus-visible:ring-2 focus-visible:ring-neutral-400 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0a0a0a] focus-visible:outline-none"
                >
                  다시 분석
                </button>
                <button
                  type="button"
                  onClick={() => onRemove(entry.id)}
                  aria-label="항목 삭제"
                  className="text-xs text-neutral-500 hover:text-neutral-300 focus-visible:ring-2 focus-visible:ring-neutral-400 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0a0a0a] focus-visible:outline-none"
                >
                  삭제
                </button>
              </div>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

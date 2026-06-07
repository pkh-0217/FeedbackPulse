import type { Report, Sentiment } from '../types/report';
import type { VideoMeta } from '../types/comment';
import type { ModelId } from '../types/settings';

// Report → 마크다운 텍스트 (클립보드 복사용, 순수 함수, PRD F2).

const SENTIMENT_LABEL: Record<Sentiment, string> = {
  positive: '긍정',
  negative: '부정',
  neutral: '중립',
};

const PRIORITY_LABEL: Record<'high' | 'medium' | 'low', string> = {
  high: '높음',
  medium: '중간',
  low: '낮음',
};

// 1,234 형식 (천 단위 구분)
function fmtNum(n: number): string {
  return n.toLocaleString('en-US');
}

// 2026.06.07 14:30 형식 (UTC 기준으로 결정적). 파싱 실패 시 원본 문자열 폴백.
function fmtDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const p = (v: number) => String(v).padStart(2, '0');
  return (
    `${d.getUTCFullYear()}.${p(d.getUTCMonth() + 1)}.${p(d.getUTCDate())} ` +
    `${p(d.getUTCHours())}:${p(d.getUTCMinutes())}`
  );
}

function pct(count: number, total: number): number {
  return total === 0 ? 0 : Math.round((count / total) * 100);
}

export function reportToText(
  report: Report,
  meta: VideoMeta,
  info: { analyzedAt: string; analyzedCommentCount: number; model: ModelId },
): string {
  const { sentiment } = report;
  const total = sentiment.positive + sentiment.negative + sentiment.neutral;
  const videoUrl = `https://www.youtube.com/watch?v=${meta.videoId}`;

  const lines: string[] = [];

  lines.push(`# ${meta.title}`);
  lines.push('');
  lines.push(`- 채널: ${meta.channelTitle}`);
  lines.push(`- 영상: ${videoUrl}`);
  lines.push(`- 분석 일시: ${fmtDate(info.analyzedAt)}`);
  lines.push(`- 분석 댓글 수: ${fmtNum(info.analyzedCommentCount)}`);
  lines.push(`- 모델: ${info.model}`);
  lines.push('');

  lines.push('## 총평');
  lines.push('');
  lines.push(report.summary);
  lines.push('');

  lines.push('## 감성 분포');
  lines.push('');
  lines.push(`- 긍정: ${fmtNum(sentiment.positive)}개 (${pct(sentiment.positive, total)}%)`);
  lines.push(`- 부정: ${fmtNum(sentiment.negative)}개 (${pct(sentiment.negative, total)}%)`);
  lines.push(`- 중립: ${fmtNum(sentiment.neutral)}개 (${pct(sentiment.neutral, total)}%)`);
  lines.push('');

  // 키워드는 입력 Report에서 이미 mentionCount 내림차순 정렬·10개 절단됨 (openai.ts toReport) — 그대로 출력.
  lines.push('## 키워드 TOP 10');
  lines.push('');
  for (const k of report.keywords) lines.push(`- ${k.text}(${fmtNum(k.mentionCount)}회)`);
  lines.push('');

  lines.push('## 강점');
  lines.push('');
  for (const s of report.strengths) lines.push(`- **${s.label}** — ${s.detail}`);
  lines.push('');

  lines.push('## 액션 아이템');
  lines.push('');
  for (const a of report.actionItems) {
    lines.push(`- [${PRIORITY_LABEL[a.priority]}] **${a.label}** — ${a.detail}`);
  }
  lines.push('');

  lines.push('## 대표 댓글');
  lines.push('');
  for (const c of report.representativeComments) {
    lines.push(
      `- [${SENTIMENT_LABEL[c.sentiment]} · ${c.topic}] "${c.text}" (좋아요 ${fmtNum(c.likeCount)})`,
    );
  }

  return lines.join('\n');
}

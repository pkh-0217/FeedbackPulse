import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ReportView } from './ReportView';
import { reportToText } from '../lib/reportToText';
import type { Report } from '../types/report';
import type { VideoMeta } from '../types/comment';

const report: Report = {
  sentiment: { positive: 10, negative: 2, neutral: 3 },
  summary: '전반적으로 긍정적인 반응입니다.',
  strengths: [
    { label: '강점 항목 1', detail: '강점 상세 1' },
    { label: '강점 항목 2', detail: '강점 상세 2' },
    { label: '강점 항목 3', detail: '강점 상세 3' },
  ],
  actionItems: [
    { label: '개선 항목 1', detail: '개선 상세 1', priority: 'high' },
    { label: '개선 항목 2', detail: '개선 상세 2', priority: 'medium' },
    { label: '개선 항목 3', detail: '개선 상세 3', priority: 'low' },
  ],
  keywords: [
    { text: '키워드A', mentionCount: 5 },
    { text: '키워드B', mentionCount: 3 },
    { text: '키워드C', mentionCount: 1 },
  ],
  representativeComments: [
    {
      commentId: 'c1',
      text: '대표 댓글 원문',
      likeCount: 5,
      sentiment: 'positive',
      topic: '토픽1',
    },
  ],
};

const meta: VideoMeta = {
  videoId: 'vid',
  title: '테스트 영상 제목',
  channelTitle: '채널명',
  commentCount: 100,
  thumbnailUrl: 'https://i.ytimg.com/vi/vid/mqdefault.jpg',
};

const baseProps = {
  report,
  meta,
  analyzedAt: '2026-06-07T14:30:00Z',
  analyzedCommentCount: 15,
  model: 'gpt-5.1' as const,
};

describe('ReportView', () => {
  it('renders header meta and all report sections', () => {
    render(<ReportView {...baseProps} />);

    // 헤더 메타
    const titleLink = screen.getByRole('link', { name: '테스트 영상 제목' });
    expect(titleLink).toHaveAttribute('href', 'https://www.youtube.com/watch?v=vid');
    expect(screen.getByText('채널명')).toBeInTheDocument();
    expect(screen.getByText(/2026\.06\.07 14:30/)).toBeInTheDocument();
    expect(screen.getByText('gpt-5.1')).toBeInTheDocument();

    // ① AI 총평
    expect(screen.getByText('전반적으로 긍정적인 반응입니다.')).toBeInTheDocument();

    // ② KPI 카드 4개 (라벨)
    expect(screen.getByText('긍정 비율')).toBeInTheDocument();
    expect(screen.getByText('분석 댓글 수')).toBeInTheDocument();
    expect(screen.getByText('높은 우선순위 액션')).toBeInTheDocument();
    expect(screen.getByText('TOP 키워드')).toBeInTheDocument();

    // ③④⑤⑥ 차트·강점·액션·대표 댓글 (강점/액션은 label — detail 형태)
    expect(screen.getByText('감성 분포')).toBeInTheDocument();
    expect(screen.getByText('키워드 TOP 10')).toBeInTheDocument();
    expect(screen.getByText(/강점 항목 1/)).toBeInTheDocument();
    expect(screen.getByText(/개선 항목 1/)).toBeInTheDocument();
    // 키워드A는 KPI(TOP 키워드)와 키워드 차트 양쪽에 등장
    expect(screen.getAllByText('키워드A').length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText('대표 댓글 원문')).toBeInTheDocument();
  });

  it('places summary and KPI before the charts (PRD F2 order)', () => {
    const { container } = render(<ReportView {...baseProps} />);
    const html = container.innerHTML;
    const summaryIdx = html.indexOf('전반적으로 긍정적인 반응입니다.');
    const kpiIdx = html.indexOf('긍정 비율');
    const chartIdx = html.indexOf('감성 분포');
    const strengthsIdx = html.indexOf('강점 항목 1');
    const commentIdx = html.indexOf('대표 댓글 원문');

    expect(summaryIdx).toBeGreaterThanOrEqual(0);
    expect(summaryIdx).toBeLessThan(kpiIdx);
    expect(kpiIdx).toBeLessThan(chartIdx);
    expect(chartIdx).toBeLessThan(strengthsIdx);
    expect(strengthsIdx).toBeLessThan(commentIdx);
  });

  it('shows the low-reliability warning banner only when lowReliability is set', () => {
    const { rerender } = render(<ReportView {...baseProps} />);
    expect(screen.queryByText(/신뢰도가 낮을 수 있습니다/)).toBeNull();

    rerender(<ReportView {...baseProps} lowReliability />);
    expect(screen.getByText(/신뢰도가 낮을 수 있습니다/)).toBeInTheDocument();
  });

  it('shows the sample banner only when isSample is set', () => {
    const onAnalyzeMine = vi.fn();
    const { rerender } = render(<ReportView {...baseProps} />);
    expect(screen.queryByText('샘플 데이터입니다')).toBeNull();

    rerender(<ReportView {...baseProps} isSample onAnalyzeMine={onAnalyzeMine} />);
    expect(screen.getByText('샘플 데이터입니다')).toBeInTheDocument();
  });

  describe('copy button', () => {
    beforeEach(() => {
      Object.defineProperty(navigator, 'clipboard', {
        value: { writeText: vi.fn().mockResolvedValue(undefined) },
        configurable: true,
      });
    });

    it('copies reportToText output and notifies onCopied(true) on success', async () => {
      const onCopied = vi.fn();
      render(<ReportView {...baseProps} onCopied={onCopied} />);

      await userEvent.click(screen.getByRole('button', { name: '리포트 텍스트 복사' }));

      const expected = reportToText(report, meta, {
        analyzedAt: baseProps.analyzedAt,
        analyzedCommentCount: baseProps.analyzedCommentCount,
        model: baseProps.model,
      });
      expect(navigator.clipboard.writeText).toHaveBeenCalledWith(expected);
      expect(onCopied).toHaveBeenCalledWith(true);
    });

    it('notifies onCopied(false) when clipboard write fails', async () => {
      Object.defineProperty(navigator, 'clipboard', {
        value: { writeText: vi.fn().mockRejectedValue(new Error('denied')) },
        configurable: true,
      });
      const onCopied = vi.fn();
      render(<ReportView {...baseProps} onCopied={onCopied} />);

      await userEvent.click(screen.getByRole('button', { name: '리포트 텍스트 복사' }));
      expect(onCopied).toHaveBeenCalledWith(false);
    });
  });
});

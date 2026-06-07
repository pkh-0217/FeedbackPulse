import { render, screen } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import { KpiCards } from './KpiCards';
import type { Report } from '../types/report';

function makeReport(overrides: Partial<Report> = {}): Report {
  return {
    sentiment: { positive: 60, negative: 20, neutral: 20 },
    summary: '요약',
    strengths: [],
    actionItems: [
      { label: 'a', detail: 'd', priority: 'high' },
      { label: 'b', detail: 'd', priority: 'high' },
      { label: 'c', detail: 'd', priority: 'medium' },
    ],
    keywords: [
      { text: '음질', mentionCount: 10 },
      { text: '편집', mentionCount: 5 },
    ],
    representativeComments: [],
    ...overrides,
  };
}

describe('KpiCards', () => {
  it('computes positive ratio, comment count, high-priority count, and top keyword', () => {
    render(<KpiCards report={makeReport()} analyzedCommentCount={1234} />);
    expect(screen.getByText('60%')).toBeInTheDocument();
    expect(screen.getByText('1,234')).toBeInTheDocument();
    expect(screen.getByText('2건')).toBeInTheDocument();
    expect(screen.getByText('음질')).toBeInTheDocument();
  });

  it('rounds the positive ratio', () => {
    const report = makeReport({ sentiment: { positive: 1, negative: 1, neutral: 1 } });
    render(<KpiCards report={report} analyzedCommentCount={3} />);
    // 1/3 = 33.33… → 33%
    expect(screen.getByText('33%')).toBeInTheDocument();
  });

  it('shows the positive ratio in red when negative outweighs positive', () => {
    const report = makeReport({ sentiment: { positive: 10, negative: 30, neutral: 0 } });
    render(<KpiCards report={report} analyzedCommentCount={40} />);
    const value = screen.getByText('25%');
    expect(value.className).toContain('text-red-500');
    expect(value.className).not.toContain('text-green-500');
  });

  it('shows the positive ratio in green when positive >= negative', () => {
    render(<KpiCards report={makeReport()} analyzedCommentCount={100} />);
    const value = screen.getByText('60%');
    expect(value.className).toContain('text-green-500');
  });

  it('guards against divide-by-zero when no comments were analyzed', () => {
    const report = makeReport({ sentiment: { positive: 0, negative: 0, neutral: 0 } });
    render(<KpiCards report={report} analyzedCommentCount={0} />);
    expect(screen.getByText('0%')).toBeInTheDocument();
  });

  it('falls back to a placeholder when there are no keywords', () => {
    const report = makeReport({ keywords: [] });
    render(<KpiCards report={report} analyzedCommentCount={10} />);
    expect(screen.getByText('—')).toBeInTheDocument();
  });
});

import { render, screen } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import { SentimentChart } from './SentimentChart';

describe('SentimentChart', () => {
  it('renders count and percent text alongside each label (색상에만 의존 금지)', () => {
    render(<SentimentChart sentiment={{ positive: 150, negative: 50, neutral: 100 }} />);

    // 라벨 텍스트
    expect(screen.getByText('긍정')).toBeInTheDocument();
    expect(screen.getByText('부정')).toBeInTheDocument();
    expect(screen.getByText('중립')).toBeInTheDocument();

    // 개수 + 비율 병기 (300 기준: 50% / 17% / 33%)
    expect(screen.getByText('150개 (50%)')).toBeInTheDocument();
    expect(screen.getByText('50개 (17%)')).toBeInTheDocument();
    expect(screen.getByText('100개 (33%)')).toBeInTheDocument();
  });

  it('formats large counts with thousands separators', () => {
    render(<SentimentChart sentiment={{ positive: 1234, negative: 0, neutral: 0 }} />);
    expect(screen.getByText('1,234개 (100%)')).toBeInTheDocument();
  });

  it('handles a zero total without NaN', () => {
    render(<SentimentChart sentiment={{ positive: 0, negative: 0, neutral: 0 }} />);
    expect(screen.getAllByText('0개 (0%)')).toHaveLength(3);
    expect(screen.queryByText(/NaN/)).toBeNull();
  });
});

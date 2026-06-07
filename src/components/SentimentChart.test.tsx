import { render, screen } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import { SentimentChart } from './SentimentChart';

describe('SentimentChart', () => {
  it('renders a donut with three arcs (긍정/부정/중립)', () => {
    const { container } = render(
      <SentimentChart sentiment={{ positive: 150, negative: 50, neutral: 100 }} />,
    );
    // 원호 3개 — stroke-dasharray 기반 circle (트랙 원 외 3개)
    const arcs = container.querySelectorAll('circle[stroke-dasharray]');
    expect(arcs).toHaveLength(3);
  });

  it('shows the positive rate large in the center', () => {
    render(<SentimentChart sentiment={{ positive: 150, negative: 50, neutral: 100 }} />);
    // 300 기준 긍정 150 → 50%
    expect(screen.getByText('50%')).toBeInTheDocument();
  });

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

  it('exposes a numeric summary via role="img" + aria-label', () => {
    render(<SentimentChart sentiment={{ positive: 150, negative: 50, neutral: 100 }} />);
    const img = screen.getByRole('img');
    expect(img).toHaveAttribute(
      'aria-label',
      '긍정 50% 150개, 부정 17% 50개, 중립 33% 100개',
    );
  });

  it('formats large counts with thousands separators', () => {
    render(<SentimentChart sentiment={{ positive: 1234, negative: 0, neutral: 0 }} />);
    expect(screen.getByText('1,234개 (100%)')).toBeInTheDocument();
  });

  it('handles a zero total without NaN', () => {
    render(<SentimentChart sentiment={{ positive: 0, negative: 0, neutral: 0 }} />);
    expect(screen.getAllByText('0개 (0%)')).toHaveLength(3);
    // 중앙 긍정률도 0%
    expect(screen.getByText('0%')).toBeInTheDocument();
    expect(screen.queryByText(/NaN/)).toBeNull();
  });
});

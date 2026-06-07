import { render, screen, within } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import { KeywordChart } from './KeywordChart';

describe('KeywordChart', () => {
  it('renders each keyword with its mention count (N회)', () => {
    render(
      <KeywordChart
        keywords={[
          { text: '음질', mentionCount: 42 },
          { text: '편집', mentionCount: 18 },
        ]}
      />,
    );
    expect(screen.getByText('음질')).toBeInTheDocument();
    expect(screen.getByText('42회')).toBeInTheDocument();
    expect(screen.getByText('편집')).toBeInTheDocument();
    expect(screen.getByText('18회')).toBeInTheDocument();
  });

  it('truncates to the top 10 keywords', () => {
    const keywords = Array.from({ length: 14 }, (_, i) => ({
      text: `kw${i}`,
      mentionCount: 100 - i,
    }));
    render(<KeywordChart keywords={keywords} />);
    const items = screen.getAllByRole('listitem');
    expect(items).toHaveLength(10);
    // 11번째(kw10)부터는 렌더되지 않음
    expect(screen.queryByText('kw10')).toBeNull();
    expect(screen.getByText('kw9')).toBeInTheDocument();
  });

  it('renders keywords in the given order (내림차순 입력 유지)', () => {
    render(
      <KeywordChart
        keywords={[
          { text: '첫째', mentionCount: 30 },
          { text: '둘째', mentionCount: 20 },
          { text: '셋째', mentionCount: 10 },
        ]}
      />,
    );
    const items = screen.getAllByRole('listitem');
    expect(within(items[0]).getByText('첫째')).toBeInTheDocument();
    expect(within(items[1]).getByText('둘째')).toBeInTheDocument();
    expect(within(items[2]).getByText('셋째')).toBeInTheDocument();
  });

  it('shows an empty state when there are no keywords', () => {
    render(<KeywordChart keywords={[]} />);
    expect(screen.queryByRole('listitem')).toBeNull();
    expect(screen.getByText('키워드가 없습니다.')).toBeInTheDocument();
  });
});

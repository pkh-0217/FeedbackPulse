import { render, screen, within } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import { ActionItemsCard } from './ActionItemsCard';

describe('ActionItemsCard', () => {
  it('renders label and detail for each action item', () => {
    render(
      <ActionItemsCard
        actionItems={[
          { label: '인트로 단축', detail: '도입부가 길다는 의견이 많습니다.', priority: 'high' },
        ]}
      />,
    );
    expect(screen.getByText('인트로 단축')).toBeInTheDocument();
    expect(screen.getByText('도입부가 길다는 의견이 많습니다.')).toBeInTheDocument();
  });

  it('renders Korean priority labels (높음/중간/낮음) alongside color', () => {
    render(
      <ActionItemsCard
        actionItems={[
          { label: 'A', detail: 'a', priority: 'high' },
          { label: 'B', detail: 'b', priority: 'medium' },
          { label: 'C', detail: 'c', priority: 'low' },
        ]}
      />,
    );
    expect(screen.getByText('높음')).toBeInTheDocument();
    expect(screen.getByText('중간')).toBeInTheDocument();
    expect(screen.getByText('낮음')).toBeInTheDocument();
  });

  it('preserves the given order (does not re-sort by priority)', () => {
    render(
      <ActionItemsCard
        actionItems={[
          { label: '먼저', detail: 'a', priority: 'low' },
          { label: '나중', detail: 'b', priority: 'high' },
        ]}
      />,
    );
    const items = screen.getAllByRole('listitem');
    expect(within(items[0]).getByText('먼저')).toBeInTheDocument();
    expect(within(items[1]).getByText('나중')).toBeInTheDocument();
  });
});

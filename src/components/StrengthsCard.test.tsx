import { render, screen, within } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import { StrengthsCard } from './StrengthsCard';

describe('StrengthsCard', () => {
  it('renders label and detail in a two-tier hierarchy for each strength', () => {
    render(
      <StrengthsCard
        strengths={[{ label: '명확한 설명', detail: '설명이 이해하기 쉽다는 반응이 많습니다.' }]}
      />,
    );
    expect(screen.getByText('명확한 설명')).toBeInTheDocument();
    expect(screen.getByText('설명이 이해하기 쉽다는 반응이 많습니다.')).toBeInTheDocument();
  });

  it('renders a variable number of items (3~7) without breaking', () => {
    const strengths = Array.from({ length: 7 }, (_, i) => ({
      label: `강점${i}`,
      detail: `상세${i}`,
    }));
    render(<StrengthsCard strengths={strengths} />);
    expect(screen.getAllByRole('listitem')).toHaveLength(7);
  });

  it('keeps label and detail together per item', () => {
    render(
      <StrengthsCard
        strengths={[
          { label: '첫째', detail: '첫 상세' },
          { label: '둘째', detail: '둘 상세' },
        ]}
      />,
    );
    const items = screen.getAllByRole('listitem');
    expect(within(items[0]).getByText('첫째')).toBeInTheDocument();
    expect(within(items[0]).getByText('첫 상세')).toBeInTheDocument();
    expect(within(items[1]).getByText('둘째')).toBeInTheDocument();
  });
});

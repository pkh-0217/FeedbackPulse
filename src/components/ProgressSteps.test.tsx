import { render, screen } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import { ProgressSteps } from './ProgressSteps';
import type { AnalysisState } from '../hooks/useAnalysis';

function stepLi(label: string): HTMLElement {
  return screen.getByText(label).closest('li')!;
}

describe('ProgressSteps', () => {
  it('renders the three step labels (수집 → 분석 → 리포트)', () => {
    const state: AnalysisState = { status: 'fetching', fetched: 0 };
    render(<ProgressSteps state={state} />);
    expect(screen.getByText('댓글 수집')).toBeInTheDocument();
    expect(screen.getByText('AI 분석')).toBeInTheDocument();
    expect(screen.getByText('리포트')).toBeInTheDocument();
  });

  it('keeps aria-live="polite" on the container', () => {
    const state: AnalysisState = { status: 'fetching', fetched: 5 };
    const { container } = render(<ProgressSteps state={state} />);
    expect(container.querySelector('[aria-live="polite"]')).toBeInTheDocument();
  });

  it('fetching: step 1 shows a spinner + count, steps 2·3 wait', () => {
    const state: AnalysisState = { status: 'fetching', fetched: 120 };
    render(<ProgressSteps state={state} />);

    // 1단계 진행 중 — 스피너 + 카운트
    expect(stepLi('댓글 수집').querySelector('.animate-spin')).toBeInTheDocument();
    expect(screen.getByText('댓글 수집 중 (120/300)')).toBeInTheDocument();

    // 2·3단계 대기 — 스피너 없음, 라벨 text-neutral-500
    expect(stepLi('AI 분석').querySelector('.animate-spin')).toBeNull();
    expect(screen.getByText('AI 분석')).toHaveClass('text-neutral-500');
    expect(screen.getByText('리포트')).toHaveClass('text-neutral-500');
  });

  it('analyzing: step 1 is done (check), step 2 spins with collection stats', () => {
    const state: AnalysisState = {
      status: 'analyzing',
      stats: {
        count: 42,
        totalLikes: 1234,
        topComment: { id: 'c1', text: '최고의 영상이에요', likeCount: 999 },
      },
    };
    render(<ProgressSteps state={state} />);

    // 1단계 완료 — green-500 체크, 스피너 아님
    expect(stepLi('댓글 수집').querySelector('svg.text-green-500')).toBeInTheDocument();
    expect(stepLi('댓글 수집').querySelector('.animate-spin')).toBeNull();

    // 2단계 진행 중 — 스피너
    expect(stepLi('AI 분석').querySelector('.animate-spin')).toBeInTheDocument();

    // 수집 통계 미리보기
    expect(screen.getByText('42개')).toBeInTheDocument();
    expect(screen.getByText('1,234')).toBeInTheDocument();
    expect(screen.getByText('최고의 영상이에요')).toBeInTheDocument();

    // 3단계 대기
    expect(screen.getByText('리포트')).toHaveClass('text-neutral-500');
  });

  it('renders nothing in idle / done / error states', () => {
    const { container } = render(<ProgressSteps state={{ status: 'idle' }} />);
    expect(container).toBeEmptyDOMElement();
  });
});

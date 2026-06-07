import { render, screen } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import { CommentQuote } from './CommentQuote';
import type { Report } from '../types/report';

const comment: Report['representativeComments'][number] = {
  commentId: 'UgxAbc123',
  text: '정말 좋은 영상이에요',
  likeCount: 1234,
  sentiment: 'positive',
  topic: '영상 품질',
};

describe('CommentQuote', () => {
  it('links to the exact YouTube comment deep link with safe rel/target', () => {
    render(<CommentQuote comment={comment} videoId="vid_123" />);
    const link = screen.getByRole('link');
    expect(link).toHaveAttribute(
      'href',
      'https://www.youtube.com/watch?v=vid_123&lc=UgxAbc123',
    );
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
  });

  it('shows the original comment text verbatim, like count, sentiment label and topic', () => {
    render(<CommentQuote comment={comment} videoId="vid_123" />);
    expect(screen.getByText('정말 좋은 영상이에요')).toBeInTheDocument();
    expect(screen.getByText('영상 품질')).toBeInTheDocument();
    expect(screen.getByText('긍정')).toBeInTheDocument();
    expect(screen.getByText(/1,234/)).toBeInTheDocument();
  });

  it('applies a sentiment-colored left border and a tinted sentiment badge', () => {
    render(<CommentQuote comment={comment} videoId="vid_123" />);
    const link = screen.getByRole('link');
    expect(link).toHaveClass('border-l-2', 'border-l-green-500');

    // 감성 뱃지: 색 틴트 배경 + 텍스트 라벨 (색에만 의존 금지)
    const badge = screen.getByText('긍정');
    expect(badge.className).toMatch(/bg-green-500\/10/);
  });

  it('uses the matching color for negative/neutral sentiments', () => {
    const { rerender } = render(
      <CommentQuote comment={{ ...comment, sentiment: 'negative' }} videoId="v" />,
    );
    expect(screen.getByRole('link')).toHaveClass('border-l-red-500');

    rerender(<CommentQuote comment={{ ...comment, sentiment: 'neutral' }} videoId="v" />);
    expect(screen.getByRole('link')).toHaveClass('border-l-neutral-500');
  });
});

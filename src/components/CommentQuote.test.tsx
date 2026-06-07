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
});

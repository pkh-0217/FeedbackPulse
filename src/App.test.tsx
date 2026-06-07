import { render, screen } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import App from './App';

describe('App', () => {
  it('renders the FeedbackPulse title', () => {
    render(<App />);
    expect(screen.getByText('FeedbackPulse')).toBeInTheDocument();
  });
});

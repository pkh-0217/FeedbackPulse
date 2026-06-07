import { describe, it, expect } from 'vitest';
import { AppError, appError, RETRYABLE_CODES } from './errors';
import type { AppErrorCode } from './errors';

describe('AppError', () => {
  it('is an instance of Error', () => {
    const err = new AppError('INVALID_URL', false);
    expect(err).toBeInstanceOf(Error);
    expect(err).toBeInstanceOf(AppError);
  });

  it('has name "AppError"', () => {
    const err = new AppError('NETWORK', true);
    expect(err.name).toBe('AppError');
  });

  it('preserves code and retryable', () => {
    const err = new AppError('YT_QUOTA_EXCEEDED', false);
    expect(err.code).toBe('YT_QUOTA_EXCEEDED');
    expect(err.retryable).toBe(false);

    const retryable = new AppError('NETWORK', true);
    expect(retryable.retryable).toBe(true);
  });

  it('preserves the cause', () => {
    const cause = new Error('underlying');
    const err = new AppError('UNKNOWN', false, { cause });
    expect(err.cause).toBe(cause);
  });
});

describe('appError factory', () => {
  it('marks retryable codes as retryable', () => {
    const retryableCodes: AppErrorCode[] = [
      'OPENAI_RATE_LIMITED',
      'OPENAI_OVERLOADED',
      'NETWORK',
      'OPENAI_TRUNCATED',
      'STORAGE_FULL',
    ];
    for (const code of retryableCodes) {
      expect(appError(code).retryable).toBe(true);
    }
  });

  it('marks non-retryable codes as non-retryable', () => {
    const nonRetryableCodes: AppErrorCode[] = [
      'INVALID_URL',
      'ABORTED',
      'VIDEO_NOT_FOUND',
      'COMMENTS_DISABLED',
      'NO_COMMENTS',
      'YT_KEY_INVALID',
      'OPENAI_KEY_INVALID',
      'OPENAI_REFUSAL',
    ];
    for (const code of nonRetryableCodes) {
      expect(appError(code).retryable).toBe(false);
    }
  });

  it('returns an AppError with the given code', () => {
    const err = appError('OPENAI_REFUSAL');
    expect(err).toBeInstanceOf(AppError);
    expect(err.code).toBe('OPENAI_REFUSAL');
  });

  it('preserves the cause through the factory', () => {
    const cause = new Error('boom');
    const err = appError('NETWORK', { cause });
    expect(err.cause).toBe(cause);
  });

  it('RETRYABLE_CODES contains exactly the five retryable codes', () => {
    expect(RETRYABLE_CODES.has('OPENAI_RATE_LIMITED')).toBe(true);
    expect(RETRYABLE_CODES.has('OPENAI_OVERLOADED')).toBe(true);
    expect(RETRYABLE_CODES.has('NETWORK')).toBe(true);
    expect(RETRYABLE_CODES.has('OPENAI_TRUNCATED')).toBe(true);
    expect(RETRYABLE_CODES.has('STORAGE_FULL')).toBe(true);
    expect(RETRYABLE_CODES.size).toBe(5);
  });
});

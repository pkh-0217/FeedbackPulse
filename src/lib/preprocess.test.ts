import { describe, it, expect } from 'vitest';
import { preprocess } from './preprocess';
import type { Comment } from '../types/comment';
import { AppError } from '../types/errors';

function makeComment(text: string, i = 0): Comment {
  return { id: `c${i}`, text, likeCount: i };
}

// 의미 있는 댓글 n개 생성
function meaningful(n: number): Comment[] {
  return Array.from({ length: n }, (_, i) => makeComment(`댓글 내용 ${i}`, i));
}

describe('preprocess — 필터링', () => {
  it('빈 문자열 댓글 제거', () => {
    const result = preprocess([...meaningful(10), makeComment('', 99)]);
    expect(result.comments).toHaveLength(10);
  });

  it('공백만 있는 댓글 제거', () => {
    const result = preprocess([...meaningful(10), makeComment('   \n\t  ', 99)]);
    expect(result.comments).toHaveLength(10);
  });

  it('이모지만 있는 댓글 제거', () => {
    const result = preprocess([...meaningful(10), makeComment('😀😂🎉', 99)]);
    expect(result.comments).toHaveLength(10);
  });

  it('기호/문장부호만 있는 댓글 제거', () => {
    const result = preprocess([...meaningful(10), makeComment('!!! ??? ...', 99)]);
    expect(result.comments).toHaveLength(10);
  });

  it('이모지+텍스트 댓글은 유지', () => {
    const result = preprocess([...meaningful(9), makeComment('👍 좋아요', 99)]);
    expect(result.comments).toHaveLength(10);
    expect(result.comments.some((c) => c.text === '👍 좋아요')).toBe(true);
  });

  it('숫자만 있는 댓글은 유지 (의미 있는 코드포인트)', () => {
    const result = preprocess([...meaningful(9), makeComment('12345', 99)]);
    expect(result.comments).toHaveLength(10);
  });
});

describe('preprocess — 500자 절단', () => {
  it('500자는 그대로 유지 (경계)', () => {
    const text = 'a'.repeat(500);
    const result = preprocess([...meaningful(9), makeComment(text, 99)]);
    const target = result.comments.find((c) => c.id === 'c99');
    expect(target?.text).toHaveLength(500);
  });

  it('501자는 500자로 절단 (경계)', () => {
    const text = 'a'.repeat(501);
    const result = preprocess([...meaningful(9), makeComment(text, 99)]);
    const target = result.comments.find((c) => c.id === 'c99');
    expect(target?.text).toHaveLength(500);
    expect(target?.text).toBe('a'.repeat(500));
  });

  it('500자 미만은 변형하지 않음', () => {
    const text = 'a'.repeat(100);
    const result = preprocess([...meaningful(9), makeComment(text, 99)]);
    const target = result.comments.find((c) => c.id === 'c99');
    expect(target?.text).toBe(text);
  });
});

describe('preprocess — lowReliability 플래그 (경계 10)', () => {
  it('10개면 false', () => {
    const result = preprocess(meaningful(10));
    expect(result.comments).toHaveLength(10);
    expect(result.lowReliability).toBe(false);
  });

  it('9개면 true', () => {
    const result = preprocess(meaningful(9));
    expect(result.comments).toHaveLength(9);
    expect(result.lowReliability).toBe(true);
  });

  it('1개면 true', () => {
    const result = preprocess(meaningful(1));
    expect(result.lowReliability).toBe(true);
  });

  it('필터로 9개가 된 경우에도 true', () => {
    const result = preprocess([...meaningful(9), makeComment('😀', 99), makeComment('', 98)]);
    expect(result.comments).toHaveLength(9);
    expect(result.lowReliability).toBe(true);
  });
});

describe('preprocess — 0개 처리', () => {
  it('빈 배열이면 NO_COMMENTS throw', () => {
    expect(() => preprocess([])).toThrowError(AppError);
    try {
      preprocess([]);
    } catch (e) {
      expect((e as AppError).code).toBe('NO_COMMENTS');
    }
  });

  it('필터 후 0개면 NO_COMMENTS throw', () => {
    const noise = [makeComment('😀', 1), makeComment('   ', 2), makeComment('!!!', 3)];
    try {
      preprocess(noise);
      throw new Error('should have thrown');
    } catch (e) {
      expect(e).toBeInstanceOf(AppError);
      expect((e as AppError).code).toBe('NO_COMMENTS');
    }
  });
});

describe('preprocess — 입력 불변성 (mutate 금지)', () => {
  it('원본 배열과 객체를 변형하지 않는다', () => {
    const original = [makeComment('a'.repeat(600), 1), makeComment('hi', 2)];
    const snapshot = original.map((c) => ({ ...c }));
    preprocess(original);
    expect(original).toHaveLength(2);
    expect(original[0].text).toBe(snapshot[0].text); // 절단되지 않음
    expect(original[0].text).toHaveLength(600);
  });
});

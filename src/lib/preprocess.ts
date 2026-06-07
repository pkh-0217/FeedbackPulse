import type { Comment } from '../types/comment';
import { appError } from '../types/errors';

// 댓글 전처리 (순수 함수, ADR-009). 입력 배열/객체를 변형하지 않는다.

export interface PreprocessResult {
  comments: Comment[];
  lowReliability: boolean;
}

const MAX_TEXT_LENGTH = 500;
const LOW_RELIABILITY_THRESHOLD = 10;

// 글자(letter) 또는 숫자(number) 코드포인트가 하나라도 있어야 의미 있는 댓글.
// → 빈 문자열/공백만/이모지만/기호·문장부호만인 댓글을 한 번에 걸러낸다.
const MEANINGFUL_RE = /[\p{L}\p{N}]/u;

export function preprocess(comments: Comment[]): PreprocessResult {
  const filtered: Comment[] = [];

  for (const c of comments) {
    if (!MEANINGFUL_RE.test(c.text)) continue;
    const text = c.text.length > MAX_TEXT_LENGTH ? c.text.slice(0, MAX_TEXT_LENGTH) : c.text;
    filtered.push({ ...c, text });
  }

  if (filtered.length === 0) {
    throw appError('NO_COMMENTS');
  }

  return {
    comments: filtered,
    lowReliability: filtered.length < LOW_RELIABILITY_THRESHOLD,
  };
}

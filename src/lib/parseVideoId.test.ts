import { describe, it, expect } from 'vitest';
import { parseVideoId } from './parseVideoId';

const ID = 'dQw4w9WgXcQ'; // 11자 표준 id
const ID_SYMBOLS = 'aB3_-Xy_z12'; // _,- 포함 11자

describe('parseVideoId — 지원 URL 매트릭스 (PRD F1)', () => {
  it('youtube.com/watch?v=', () => {
    expect(parseVideoId(`https://www.youtube.com/watch?v=${ID}`)).toBe(ID);
  });

  it('youtu.be 단축 링크', () => {
    expect(parseVideoId(`https://youtu.be/${ID}`)).toBe(ID);
  });

  it('youtube.com/shorts/', () => {
    expect(parseVideoId(`https://www.youtube.com/shorts/${ID}`)).toBe(ID);
  });

  it('youtube.com/live/', () => {
    expect(parseVideoId(`https://www.youtube.com/live/${ID}`)).toBe(ID);
  });

  it('youtube.com/embed/', () => {
    expect(parseVideoId(`https://www.youtube.com/embed/${ID}`)).toBe(ID);
  });

  it('m.youtube.com (모바일)', () => {
    expect(parseVideoId(`https://m.youtube.com/watch?v=${ID}`)).toBe(ID);
  });

  it('www. 없는 도메인', () => {
    expect(parseVideoId(`https://youtube.com/watch?v=${ID}`)).toBe(ID);
  });

  it('프로토콜 생략 (watch)', () => {
    expect(parseVideoId(`youtube.com/watch?v=${ID}`)).toBe(ID);
  });

  it('프로토콜 생략 (youtu.be)', () => {
    expect(parseVideoId(`youtu.be/${ID}`)).toBe(ID);
  });

  it('http 프로토콜', () => {
    expect(parseVideoId(`http://www.youtube.com/watch?v=${ID}`)).toBe(ID);
  });

  it('추가 쿼리 파라미터 (&t=, &list=, &si=)', () => {
    expect(
      parseVideoId(`https://www.youtube.com/watch?v=${ID}&t=42s&list=PLabc&si=xyz`),
    ).toBe(ID);
  });

  it('youtu.be + 쿼리 파라미터', () => {
    expect(parseVideoId(`https://youtu.be/${ID}?si=xyz&t=10`)).toBe(ID);
  });

  it('shorts + 쿼리 파라미터', () => {
    expect(parseVideoId(`https://youtube.com/shorts/${ID}?feature=share`)).toBe(ID);
  });

  it('v 파라미터가 첫 번째가 아닌 경우', () => {
    expect(parseVideoId(`https://www.youtube.com/watch?list=PLabc&v=${ID}`)).toBe(ID);
  });

  it('id에 _,- 포함', () => {
    expect(parseVideoId(`https://youtu.be/${ID_SYMBOLS}`)).toBe(ID_SYMBOLS);
  });

  it('앞뒤 공백 허용 (trim)', () => {
    expect(parseVideoId(`  https://youtu.be/${ID}  `)).toBe(ID);
  });
});

describe('parseVideoId — 잘못된 입력은 null', () => {
  it('빈 문자열', () => {
    expect(parseVideoId('')).toBeNull();
  });

  it('공백만', () => {
    expect(parseVideoId('   ')).toBeNull();
  });

  it('비유튜브 도메인 (watch 형식이어도)', () => {
    expect(parseVideoId(`https://example.com/watch?v=${ID}`)).toBeNull();
  });

  it('다른 동영상 사이트', () => {
    expect(parseVideoId('https://vimeo.com/123456789')).toBeNull();
  });

  it('10자 id (너무 짧음)', () => {
    expect(parseVideoId('https://youtu.be/dQw4w9WgXc')).toBeNull();
  });

  it('12자 id (너무 김)', () => {
    expect(parseVideoId('https://youtu.be/dQw4w9WgXcQQ')).toBeNull();
  });

  it('허용 외 문자 포함 id', () => {
    expect(parseVideoId('https://www.youtube.com/watch?v=dQw4w9WgX!Q')).toBeNull();
  });

  it('videoId 없는 youtube URL', () => {
    expect(parseVideoId('https://www.youtube.com/')).toBeNull();
  });

  it('watch인데 v 파라미터 없음', () => {
    expect(parseVideoId('https://www.youtube.com/watch?list=PLabc')).toBeNull();
  });

  it('일반 텍스트', () => {
    expect(parseVideoId('not a url at all')).toBeNull();
  });

  it('맨 id만 (도메인 없음)', () => {
    expect(parseVideoId(ID)).toBeNull();
  });

  it('지원하지 않는 youtube 경로', () => {
    expect(parseVideoId(`https://www.youtube.com/channel/${ID}`)).toBeNull();
  });
});

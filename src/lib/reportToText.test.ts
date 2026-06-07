import { describe, it, expect } from 'vitest';
import { reportToText } from './reportToText';
import type { Report } from '../types/report';
import type { VideoMeta } from '../types/comment';
import type { ModelId } from '../types/settings';

const meta: VideoMeta = {
  videoId: 'dQw4w9WgXcQ',
  title: '테스트 영상 제목',
  channelTitle: '테스트 채널',
  commentCount: 1234,
  thumbnailUrl: 'https://i.ytimg.com/vi/dQw4w9WgXcQ/mqdefault.jpg',
};

const report: Report = {
  sentiment: { positive: 100, negative: 60, neutral: 40 },
  summary: '전반적으로 긍정적인 반응이지만 자막에 대한 요청이 있습니다.',
  strengths: [
    { label: '편집', detail: '편집이 깔끔하다' },
    { label: '설명', detail: '설명이 명확하다' },
    { label: '음질', detail: '음질이 좋다' },
  ],
  actionItems: [
    { label: '길이', detail: '영상이 조금 길다', priority: 'high' },
    { label: '자막', detail: '자막이 없다', priority: 'medium' },
    { label: '인트로', detail: '인트로가 길다', priority: 'low' },
  ],
  keywords: [
    { text: '편집', mentionCount: 10 },
    { text: '설명', mentionCount: 8 },
    { text: '음질', mentionCount: 6 },
    { text: '자막', mentionCount: 4 },
    { text: '길이', mentionCount: 2 },
  ],
  representativeComments: [
    {
      commentId: 'cmt1',
      text: '정말 유익한 영상이었어요',
      likeCount: 1200,
      sentiment: 'positive',
      topic: '유익함',
    },
    {
      commentId: 'cmt2',
      text: '자막이 있으면 좋겠어요',
      likeCount: 35,
      sentiment: 'negative',
      topic: '자막',
    },
    {
      commentId: 'cmt3',
      text: '그냥 봤습니다',
      likeCount: 0,
      sentiment: 'neutral',
      topic: '일반',
    },
  ],
};

const info = {
  analyzedAt: '2026-06-07T14:30:00.000Z',
  analyzedCommentCount: 200,
  model: 'gpt-5.1' as ModelId,
};

describe('reportToText', () => {
  it('스냅샷', () => {
    expect(reportToText(report, meta, info)).toMatchSnapshot();
  });

  it('제목과 채널을 포함한다', () => {
    const text = reportToText(report, meta, info);
    expect(text).toContain('테스트 영상 제목');
    expect(text).toContain('테스트 채널');
  });

  it('영상 링크를 watch?v= 형식으로 포함한다', () => {
    const text = reportToText(report, meta, info);
    expect(text).toContain('https://www.youtube.com/watch?v=dQw4w9WgXcQ');
  });

  it('날짜를 2026.06.07 14:30 형식으로 포함한다', () => {
    const text = reportToText(report, meta, info);
    expect(text).toContain('2026.06.07 14:30');
  });

  it('분석 댓글 수를 천 단위 구분 없이/있이 포함한다', () => {
    const text = reportToText(report, meta, info);
    expect(text).toContain('200');
  });

  it('큰 수치는 천 단위 구분자로 포맷한다', () => {
    const text = reportToText(report, meta, info);
    expect(text).toContain('1,200'); // 대표 댓글 좋아요 수
  });

  it('모델 id를 포함한다', () => {
    const text = reportToText(report, meta, info);
    expect(text).toContain('gpt-5.1');
  });

  it('감성 분포를 개수와 비율로 포함한다', () => {
    const text = reportToText(report, meta, info);
    // total 200: 긍정 50%, 부정 30%, 중립 20%
    expect(text).toContain('긍정');
    expect(text).toContain('50%');
    expect(text).toContain('30%');
    expect(text).toContain('20%');
  });

  it('한국어 감성 라벨을 사용한다', () => {
    const text = reportToText(report, meta, info);
    expect(text).toContain('긍정');
    expect(text).toContain('부정');
    expect(text).toContain('중립');
  });

  it('강점/액션 아이템/키워드/대표 댓글 항목을 포함한다', () => {
    const text = reportToText(report, meta, info);
    expect(text).toContain('편집이 깔끔하다');
    expect(text).toContain('영상이 조금 길다');
    expect(text).toContain('편집');
    expect(text).toContain('정말 유익한 영상이었어요');
  });

  it('총평(summary) 본문을 포함한다', () => {
    const text = reportToText(report, meta, info);
    expect(text).toContain('## 총평');
    expect(text).toContain('전반적으로 긍정적인 반응이지만 자막에 대한 요청이 있습니다.');
  });

  it('키워드를 텍스트(N회) 형식으로 포함한다', () => {
    const text = reportToText(report, meta, info);
    expect(text).toContain('편집(10회)');
    expect(text).toContain('길이(2회)');
  });

  it('강점을 label/detail을 연결해 출력한다', () => {
    const text = reportToText(report, meta, info);
    expect(text).toContain('- **편집** — 편집이 깔끔하다');
  });

  it('액션 아이템을 우선순위 라벨 + label/detail로 출력한다', () => {
    const text = reportToText(report, meta, info);
    expect(text).toContain('- [높음] **길이** — 영상이 조금 길다');
    expect(text).toContain('- [중간] **자막** — 자막이 없다');
    expect(text).toContain('- [낮음] **인트로** — 인트로가 길다');
  });

  it('"개선점"이라는 표현을 쓰지 않는다', () => {
    const text = reportToText(report, meta, info);
    expect(text).not.toContain('개선점');
  });

  it('잘못된 날짜는 원본 문자열로 폴백한다', () => {
    const text = reportToText(report, meta, { ...info, analyzedAt: 'not-a-date' });
    expect(text).toContain('not-a-date');
  });
});

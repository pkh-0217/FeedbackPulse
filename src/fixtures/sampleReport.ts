import type { VideoMeta } from '../types/comment';
import type { Report } from '../types/report';

// 샘플 리포트 (ADR-013, PRD F5 온보딩) — 키·네트워크 없이 결과물을 먼저 보여준다.
// Report 타입을 그대로 사용해 스키마가 바뀌면 타입 검사로 강제 동기화된다.
// 가상의 한국어 크리에이터 영상 1건. videoId는 명백한 가짜 11자.

export const SAMPLE_META: VideoMeta = {
  videoId: 'sample00000',
  title: '입문자를 위한 홈카페 라떼아트 기초 — 하트부터 로제타까지',
  channelTitle: '카페로그',
  commentCount: 312,
  thumbnailUrl: 'https://i.ytimg.com/vi/sample00000/mqdefault.jpg',
};

// 감성 분포 합계 = 분석에 사용된 댓글 수 (247).
export const SAMPLE_COMMENT_COUNT = 247;

export const SAMPLE_REPORT: Report = {
  sentiment: { positive: 184, negative: 21, neutral: 42 },
  summary:
    '시청자 반응은 전반적으로 긍정적이며, 실패 사례부터 짚어주는 친절한 구성과 가정용 장비 기준 설명이 초보자에게 특히 호평받고 있습니다. 다만 우유 온도·스팀 시간 같은 수치 정보와 로제타 구간의 속도 조절을 요청하는 목소리가 반복되어, 다음 영상에서 자막 수치 표기를 보완하면 만족도가 더 높아질 것으로 보입니다.',
  strengths: [
    {
      label: '클로즈업 시연',
      detail:
        '스팀 피처링 각도와 거품 결을 클로즈업으로 보여줘 초보자가 따라 하기 쉽다는 반응이 많습니다.',
    },
    {
      label: '실패 사례 설명',
      detail: '실패 사례를 먼저 보여주고 원인을 짚어주는 구성이 실용적이라는 호평이 반복됩니다.',
    },
    {
      label: '차분한 진행',
      detail: '말 속도가 차분하고 설명이 군더더기 없이 정리되어 있어 집중이 잘 된다는 의견이 많습니다.',
    },
    {
      label: '낮은 진입 장벽',
      detail:
        '가정용 머신·우유 종류 등 현실적인 장비 기준으로 설명해 진입 장벽이 낮다는 점이 강점으로 꼽힙니다.',
    },
  ],
  actionItems: [
    {
      label: '우유 온도 수치 표기',
      detail: '우유 온도와 스팀 시간을 수치로 자막에 표기해 달라는 요청이 가장 많습니다.',
      priority: 'high',
    },
    {
      label: '로제타 슬로모션',
      detail:
        '로제타 단계에서 화면이 빠르게 넘어가 슬로모션이나 반복 재생이 필요하다는 피드백이 있습니다.',
      priority: 'high',
    },
    {
      label: '반대 각도 컷 추가',
      detail: '왼손잡이 시점 또는 반대 각도 컷을 추가해 달라는 의견이 여러 건 있습니다.',
      priority: 'medium',
    },
    {
      label: '장비 정보 정리',
      detail: '사용한 우유·머신·피처 모델을 더보기란에 정리해 달라는 요청이 반복됩니다.',
      priority: 'low',
    },
    {
      label: '볼륨 밸런스 조정',
      detail: '배경 음악이 설명 음성보다 커서 볼륨 밸런스를 조정해 달라는 지적이 일부 있습니다.',
      priority: 'low',
    },
  ],
  keywords: [
    { text: '스팀 피처링', mentionCount: 86 },
    { text: '우유 거품', mentionCount: 64 },
    { text: '로제타', mentionCount: 58 },
    { text: '하트', mentionCount: 41 },
    { text: '우유 온도', mentionCount: 33 },
    { text: '가정용 머신', mentionCount: 27 },
    { text: '연습', mentionCount: 19 },
  ],
  representativeComments: [
    {
      commentId: 'sample-c1',
      text: '실패 영상부터 보여주니까 제가 왜 안 됐는지 바로 이해됐어요. 오늘 처음으로 하트 비슷하게 나왔습니다.',
      likeCount: 128,
      sentiment: 'positive',
      topic: '실패 사례 설명',
    },
    {
      commentId: 'sample-c2',
      text: '우유 온도를 몇 도까지 올리는지 자막으로 알려주시면 더 좋을 것 같아요. 감으로 하니까 매번 달라져요.',
      likeCount: 94,
      sentiment: 'neutral',
      topic: '우유 온도 표기',
    },
    {
      commentId: 'sample-c3',
      text: '로제타 만드는 부분이 너무 빨라서 몇 번을 돌려봤어요. 슬로모션 한 번만 넣어주세요.',
      likeCount: 71,
      sentiment: 'negative',
      topic: '로제타 속도',
    },
    {
      commentId: 'sample-c4',
      text: '가정용 머신 기준으로 설명해주셔서 정말 도움됐습니다. 비싼 장비 없어도 된다니 안심이에요.',
      likeCount: 63,
      sentiment: 'positive',
      topic: '장비 접근성',
    },
    {
      commentId: 'sample-c5',
      text: '설명은 좋은데 배경음악이 좀 커요. 이어폰으로 들으니 목소리가 묻혀요.',
      likeCount: 38,
      sentiment: 'negative',
      topic: '음향 밸런스',
    },
  ],
};

// 고정 시각 (UTC) — 결정적 표시.
export const SAMPLE_ANALYZED_AT = '2026-05-20T09:30:00.000Z';

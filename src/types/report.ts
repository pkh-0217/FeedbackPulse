export type Sentiment = 'positive' | 'negative' | 'neutral';

// 리포트 스키마 v2 (ADR-015) — 위계 있는 데이터 구조.

// AnalysisOutput — OpenAI 구조화 출력 스키마와 1:1. 대표 댓글은 본문이 아니라 "인덱스 참조" (ADR-011)
export interface AnalysisOutput {
  sentiment: { positive: number; negative: number; neutral: number };
  summary: string; // AI 총평 2~3문장 (한국어)
  strengths: Array<{
    // 3~7개 (프롬프트로 지시)
    label: string; // 5~15자 명사형 요약 (스캔용)
    detail: string; // 근거·부연 1~2문장
  }>;
  actionItems: Array<{
    // 3~7개 — v1의 improvements 대체
    label: string;
    detail: string;
    priority: 'high' | 'medium' | 'low'; // 영향도 기준
  }>;
  keywords: Array<{
    // 언급 많은 순 최대 10개 (LLM이 의미 단위로 집계)
    text: string;
    mentionCount: number;
  }>;
  representativeComments: Array<{
    sourceIndex: number; // 입력 댓글 배열의 인덱스 — 원문은 로컬에서 복원
    sentiment: Sentiment;
    topic: string;
  }>; // 4~8개
}

// Report — UI/히스토리용 (인덱스를 실제 댓글로 해석한 뒤의 형태)
export interface Report {
  sentiment: { positive: number; negative: number; neutral: number };
  summary: string;
  strengths: Array<{ label: string; detail: string }>;
  actionItems: Array<{ label: string; detail: string; priority: 'high' | 'medium' | 'low' }>;
  keywords: Array<{ text: string; mentionCount: number }>;
  representativeComments: Array<{
    commentId: string; // 딥링크: watch?v={videoId}&lc={commentId}
    text: string; // 원문 그대로 (LLM 변형 불가능 — 로컬 복원이므로)
    likeCount: number;
    sentiment: Sentiment;
    topic: string;
  }>;
}

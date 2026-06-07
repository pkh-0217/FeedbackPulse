export type Sentiment = 'positive' | 'negative' | 'neutral';

// AnalysisOutput — OpenAI 구조화 출력 스키마와 1:1. 대표 댓글은 본문이 아니라 "인덱스 참조" (ADR-011)
export interface AnalysisOutput {
  sentiment: { positive: number; negative: number; neutral: number };
  strengths: string[]; // 3~7개 (프롬프트로 지시)
  improvements: string[]; // 3~7개
  keywords: string[]; // 5~10개
  representativeComments: Array<{
    sourceIndex: number; // 입력 댓글 배열의 인덱스 — 원문은 로컬에서 복원
    sentiment: Sentiment;
    topic: string;
  }>; // 4~8개
}

// Report — UI/히스토리용 (인덱스를 실제 댓글로 해석한 뒤의 형태)
export interface Report {
  sentiment: { positive: number; negative: number; neutral: number };
  strengths: string[];
  improvements: string[];
  keywords: string[];
  representativeComments: Array<{
    commentId: string; // 딥링크: watch?v={videoId}&lc={commentId}
    text: string; // 원문 그대로 (LLM 변형 불가능 — 로컬 복원이므로)
    likeCount: number;
    sentiment: Sentiment;
    topic: string;
  }>;
}

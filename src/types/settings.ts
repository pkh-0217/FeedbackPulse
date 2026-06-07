export type ModelId = 'gpt-5.1' | 'gpt-5-mini' | 'gpt-5-nano';

export const DEFAULT_MODEL: ModelId = 'gpt-5.1';

export interface Settings {
  v: 2; // v1은 Anthropic 키 스키마 — 로드 시 폐기 (ADR-014)
  youtubeApiKey: string;
  openaiApiKey: string;
  model: ModelId;
}

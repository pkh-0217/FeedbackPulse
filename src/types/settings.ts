export type ModelId = 'claude-sonnet-4-6' | 'claude-opus-4-8' | 'claude-haiku-4-5';

export const DEFAULT_MODEL: ModelId = 'claude-sonnet-4-6';

export interface Settings {
  v: 1;
  youtubeApiKey: string;
  anthropicApiKey: string;
  model: ModelId;
}

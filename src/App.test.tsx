import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import type { Comment, VideoMeta } from './types/comment';
import type { Report } from './types/report';
import type { Settings } from './types/settings';
import type { HistoryEntry } from './services/storage';
import { appError } from './types/errors';

// 외부 호출·스토리지는 전부 모킹한다 — App은 훅/서비스만 경유하므로 여기만 막으면 충분.
const h = vi.hoisted(() => ({
  fetchVideoMeta: vi.fn(),
  fetchComments: vi.fn(),
  validateYoutubeKey: vi.fn(),
  analyzeComments: vi.fn(),
  validateOpenAIKey: vi.fn(),
  isStorageAvailable: vi.fn(),
  loadSettings: vi.fn(),
  loadHistory: vi.fn(),
  saveSettings: vi.fn(),
  removeSettings: vi.fn(),
  addHistory: vi.fn(),
  removeHistory: vi.fn(),
  clearHistory: vi.fn(),
}));

vi.mock('./services/youtube', () => ({
  fetchVideoMeta: h.fetchVideoMeta,
  fetchComments: h.fetchComments,
  validateYoutubeKey: h.validateYoutubeKey,
}));
vi.mock('./services/openai', () => ({
  analyzeComments: h.analyzeComments,
  validateOpenAIKey: h.validateOpenAIKey,
}));
vi.mock('./services/storage', () => ({
  isStorageAvailable: h.isStorageAvailable,
  loadSettings: h.loadSettings,
  loadHistory: h.loadHistory,
  saveSettings: h.saveSettings,
  removeSettings: h.removeSettings,
  addHistory: h.addHistory,
  removeHistory: h.removeHistory,
  clearHistory: h.clearHistory,
}));

import App from './App';

const SETTINGS: Settings = {
  v: 2,
  youtubeApiKey: 'yt',
  openaiApiKey: 'oa',
  model: 'gpt-5.1',
};

const URL = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
const VIDEO_ID = 'dQw4w9WgXcQ';

const META: VideoMeta = {
  videoId: VIDEO_ID,
  title: '테스트 영상 제목',
  channelTitle: '테스트 채널',
  commentCount: 12,
  thumbnailUrl: `https://i.ytimg.com/vi/${VIDEO_ID}/mqdefault.jpg`,
};

const COMMENTS: Comment[] = Array.from({ length: 12 }, (_, i) => ({
  id: `c${i}`,
  text: `좋은 영상이에요 정말 도움이 많이 됐습니다 ${i}`,
  likeCount: i,
}));

const REPORT: Report = {
  sentiment: { positive: 8, negative: 1, neutral: 3 },
  summary: '전반적으로 긍정적인 반응입니다.',
  strengths: [{ label: '친절한 설명이 강점입니다', detail: '설명이 친절합니다' }],
  actionItems: [{ label: '자막 추가', detail: '자막을 추가해 주세요', priority: 'high' }],
  keywords: [
    { text: '설명', mentionCount: 5 },
    { text: '도움', mentionCount: 3 },
  ],
  representativeComments: [],
};

const HISTORY_ENTRY: HistoryEntry = {
  id: 'entry-1',
  meta: { ...META, title: '저장된 히스토리 영상' },
  analyzedAt: '2026-05-01T00:00:00.000Z',
  analyzedCommentCount: 10,
  model: 'gpt-5.1',
  report: { ...REPORT, strengths: [{ label: '히스토리에 저장된 강점', detail: '저장된 상세' }] },
};

beforeEach(() => {
  vi.clearAllMocks();
  h.isStorageAvailable.mockReturnValue(true);
  h.loadSettings.mockReturnValue(null);
  h.loadHistory.mockReturnValue([]);
  h.fetchVideoMeta.mockResolvedValue(META);
  h.fetchComments.mockResolvedValue(COMMENTS);
  h.analyzeComments.mockResolvedValue(REPORT);
});

describe('App', () => {
  it('renders the FeedbackPulse title', () => {
    render(<App />);
    expect(screen.getByText('FeedbackPulse')).toBeInTheDocument();
  });

  it('키 미설정 상태에서 URL을 제출하면 안내를 띄우고 입력 URL을 보존한다', async () => {
    h.loadSettings.mockReturnValue(null);
    render(<App />);

    const input = screen.getByLabelText('유튜브 영상 URL');
    await userEvent.type(input, URL);
    await userEvent.click(screen.getByRole('button', { name: '분석' }));

    expect(screen.getByText(/API 키 설정이 필요합니다/)).toBeInTheDocument();
    // 입력값은 유지된다.
    expect(input).toHaveValue(URL);
    // 분석 파이프라인은 시작되지 않는다.
    expect(h.fetchVideoMeta).not.toHaveBeenCalled();
  });

  it('정상 분석 플로우: 리포트를 렌더하고 히스토리에 1회 저장한다', async () => {
    h.loadSettings.mockReturnValue(SETTINGS);
    render(<App />);

    await userEvent.type(screen.getByLabelText('유튜브 영상 URL'), URL);
    await userEvent.click(screen.getByRole('button', { name: '분석' }));

    await waitFor(() => {
      expect(screen.getByText(/친절한 설명이 강점입니다/)).toBeInTheDocument();
    });
    expect(h.fetchVideoMeta).toHaveBeenCalledOnce();
    expect(h.analyzeComments).toHaveBeenCalledOnce();
    expect(h.addHistory).toHaveBeenCalledOnce();
  });

  it('샘플 리포트는 배너와 함께 렌더되고 히스토리에 저장하지 않는다', async () => {
    h.loadSettings.mockReturnValue(null);
    render(<App />);

    await userEvent.click(screen.getByRole('button', { name: '샘플 리포트 보기' }));

    expect(await screen.findByText('샘플 데이터입니다')).toBeInTheDocument();
    expect(h.addHistory).not.toHaveBeenCalled();
    expect(h.fetchVideoMeta).not.toHaveBeenCalled();
  });

  it('히스토리 항목을 클릭하면 저장된 리포트를 서비스 호출 없이 표시한다', async () => {
    h.loadSettings.mockReturnValue(SETTINGS);
    h.loadHistory.mockReturnValue([HISTORY_ENTRY]);
    render(<App />);

    await userEvent.click(screen.getByText('저장된 히스토리 영상'));

    expect(await screen.findByText(/히스토리에 저장된 강점/)).toBeInTheDocument();
    expect(h.fetchVideoMeta).not.toHaveBeenCalled();
    expect(h.analyzeComments).not.toHaveBeenCalled();
  });

  it('분석 실패 시 ErrorBanner를 표시한다', async () => {
    h.loadSettings.mockReturnValue(SETTINGS);
    h.fetchVideoMeta.mockRejectedValue(appError('VIDEO_NOT_FOUND'));
    render(<App />);

    await userEvent.type(screen.getByLabelText('유튜브 영상 URL'), URL);
    await userEvent.click(screen.getByRole('button', { name: '분석' }));

    expect(
      await screen.findByText(/영상을 찾을 수 없습니다/),
    ).toBeInTheDocument();
    expect(h.addHistory).not.toHaveBeenCalled();
  });
});

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  isStorageAvailable,
  loadSettings,
  saveSettings,
  loadHistory,
  addHistory,
  removeHistory,
  clearHistory,
} from './storage';
import type { HistoryEntry } from './storage';
import type { Settings } from '../types/settings';
import { AppError } from '../types/errors';

const SETTINGS_KEY = 'fp:settings';
const HISTORY_KEY = 'fp:history';

function makeSettings(): Settings {
  return {
    v: 2,
    youtubeApiKey: 'test-yt-key',
    openaiApiKey: 'test-openai-key',
    model: 'gpt-5.1',
  };
}

function makeEntry(id: string): HistoryEntry {
  return {
    id,
    meta: {
      videoId: 'dQw4w9WgXcQ',
      title: `영상 ${id}`,
      channelTitle: '채널',
      commentCount: 100,
      thumbnailUrl: 'https://i.ytimg.com/vi/dQw4w9WgXcQ/mqdefault.jpg',
    },
    analyzedAt: '2026-06-07T14:30:00.000Z',
    analyzedCommentCount: 42,
    model: 'gpt-5.1',
    report: {
      sentiment: { positive: 30, negative: 5, neutral: 7 },
      strengths: ['강점1', '강점2', '강점3'],
      improvements: ['개선1', '개선2', '개선3'],
      keywords: ['키워드1', '키워드2', '키워드3', '키워드4', '키워드5'],
      representativeComments: [
        {
          commentId: 'c1',
          text: '좋은 영상',
          likeCount: 12,
          sentiment: 'positive',
          topic: '품질',
        },
      ],
    },
  };
}

describe('storage service', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  describe('isStorageAvailable', () => {
    it('returns true in jsdom', () => {
      expect(isStorageAvailable()).toBe(true);
    });
  });

  describe('settings', () => {
    it('round-trips settings', () => {
      const s = makeSettings();
      saveSettings(s);
      expect(loadSettings()).toEqual(s);
      expect(localStorage.getItem(SETTINGS_KEY)).toBe(JSON.stringify(s));
    });

    it('returns null when no settings stored', () => {
      expect(loadSettings()).toBeNull();
    });

    it('returns null and removes the key on corrupt JSON', () => {
      localStorage.setItem(SETTINGS_KEY, '{{{');
      expect(loadSettings()).toBeNull();
      expect(localStorage.getItem(SETTINGS_KEY)).toBeNull();
    });

    it('discards a v1 (Anthropic-era) settings schema and removes the key (ADR-014)', () => {
      localStorage.setItem(
        SETTINGS_KEY,
        JSON.stringify({
          v: 1,
          youtubeApiKey: 'yt',
          anthropicApiKey: 'an',
          model: 'claude-sonnet-4-6',
        }),
      );
      expect(loadSettings()).toBeNull();
      expect(localStorage.getItem(SETTINGS_KEY)).toBeNull();
    });
  });

  describe('history', () => {
    it('round-trips history', () => {
      const e = makeEntry('a');
      addHistory(e);
      expect(loadHistory()).toEqual([e]);
    });

    it('returns [] when no history stored', () => {
      expect(loadHistory()).toEqual([]);
    });

    it('returns [] and removes the key on corrupt JSON', () => {
      localStorage.setItem(HISTORY_KEY, '{{{');
      expect(loadHistory()).toEqual([]);
      expect(localStorage.getItem(HISTORY_KEY)).toBeNull();
    });

    it('returns [] and removes the key when stored value is not an array', () => {
      localStorage.setItem(HISTORY_KEY, JSON.stringify({ not: 'array' }));
      expect(loadHistory()).toEqual([]);
      expect(localStorage.getItem(HISTORY_KEY)).toBeNull();
    });

    it('puts newest entry first', () => {
      addHistory(makeEntry('a'));
      addHistory(makeEntry('b'));
      const list = loadHistory();
      expect(list.map((e) => e.id)).toEqual(['b', 'a']);
    });

    it('caps history at 20 entries, dropping the oldest', () => {
      for (let i = 0; i < 21; i++) {
        addHistory(makeEntry(String(i)));
      }
      const list = loadHistory();
      expect(list).toHaveLength(20);
      // newest first: 20 down to 1; the oldest (0) was dropped
      expect(list[0].id).toBe('20');
      expect(list[list.length - 1].id).toBe('1');
      expect(list.find((e) => e.id === '0')).toBeUndefined();
    });

    it('removes a single entry by id', () => {
      addHistory(makeEntry('a'));
      addHistory(makeEntry('b'));
      removeHistory('a');
      expect(loadHistory().map((e) => e.id)).toEqual(['b']);
    });

    it('clears all history', () => {
      addHistory(makeEntry('a'));
      addHistory(makeEntry('b'));
      clearHistory();
      expect(loadHistory()).toEqual([]);
    });
  });

  describe('addHistory quota handling', () => {
    it('throws STORAGE_FULL after eviction retries are exhausted', () => {
      // seed some entries to evict
      for (let i = 0; i < 5; i++) addHistory(makeEntry(String(i)));

      const spy = vi
        .spyOn(Storage.prototype, 'setItem')
        .mockImplementation(() => {
          throw new DOMException('quota', 'QuotaExceededError');
        });

      let thrown: unknown;
      try {
        addHistory(makeEntry('new'));
      } catch (err) {
        thrown = err;
      }
      expect(thrown).toBeInstanceOf(AppError);
      expect((thrown as AppError).code).toBe('STORAGE_FULL');
      expect((thrown as AppError).retryable).toBe(true);
      // initial write + 3 eviction retries = 4 attempts
      expect(spy).toHaveBeenCalledTimes(4);
    });

    it('succeeds after evicting the oldest entry once', () => {
      for (let i = 0; i < 5; i++) addHistory(makeEntry(String(i)));

      vi.spyOn(Storage.prototype, 'setItem').mockImplementationOnce(() => {
        throw new DOMException('quota', 'QuotaExceededError');
      });

      expect(() => addHistory(makeEntry('new'))).not.toThrow();
      const list = loadHistory();
      expect(list[0].id).toBe('new');
      // one oldest entry was evicted during the retry
      expect(list.find((e) => e.id === '0')).toBeUndefined();
    });
  });

  describe('in-memory fallback when localStorage is unavailable', () => {
    it('uses an in-memory backend without throwing', async () => {
      vi.resetModules();
      vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
        throw new DOMException('denied', 'SecurityError');
      });
      vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
        throw new DOMException('denied', 'SecurityError');
      });

      const mod = await import('./storage');
      expect(mod.isStorageAvailable()).toBe(false);

      const s = makeSettings();
      expect(() => mod.saveSettings(s)).not.toThrow();
      expect(mod.loadSettings()).toEqual(s);

      const e = makeEntry('a');
      expect(() => mod.addHistory(e)).not.toThrow();
      expect(mod.loadHistory()).toEqual([e]);
    });
  });
});

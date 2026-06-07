import { describe, it, expect, beforeEach, vi } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { Settings } from '../types/settings';
import { appError } from '../types/errors';

// 서비스(스토리지/검증)는 전부 모킹 — 훅은 서비스만 경유한다 (localStorage/네트워크 직접 접근 금지).
const h = vi.hoisted(() => ({
  loadSettings: vi.fn(),
  saveSettings: vi.fn(),
  removeSettings: vi.fn(),
  isStorageAvailable: vi.fn(() => true),
  validateYoutubeKey: vi.fn(),
  validateAnthropicKey: vi.fn(),
}));

vi.mock('../services/storage', () => ({
  loadSettings: h.loadSettings,
  saveSettings: h.saveSettings,
  removeSettings: h.removeSettings,
  isStorageAvailable: h.isStorageAvailable,
}));
vi.mock('../services/youtube', () => ({ validateYoutubeKey: h.validateYoutubeKey }));
vi.mock('../services/claude', () => ({ validateAnthropicKey: h.validateAnthropicKey }));

import { useSettings } from './useSettings';

const NEXT = {
  youtubeApiKey: 'yt-key',
  anthropicApiKey: 'an-key',
  model: 'claude-sonnet-4-6' as const,
};

const STORED: Settings = {
  v: 1,
  youtubeApiKey: 'stored-yt',
  anthropicApiKey: 'stored-an',
  model: 'claude-opus-4-8',
};

beforeEach(() => {
  vi.clearAllMocks();
  h.loadSettings.mockReturnValue(null);
  h.isStorageAvailable.mockReturnValue(true);
});

// 검증을 수동으로 제어하기 위한 지연 프로미스 헬퍼.
function deferred<T>() {
  let resolve!: (v: T) => void;
  let reject!: (e: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

describe('useSettings', () => {
  it('초기값은 loadSettings 결과와 idle 검증 상태', () => {
    h.loadSettings.mockReturnValue(STORED);
    const { result } = renderHook(() => useSettings());
    expect(result.current.settings).toEqual(STORED);
    expect(result.current.validation).toEqual({ youtube: 'idle', anthropic: 'idle' });
    expect(result.current.storageAvailable).toBe(true);
  });

  it('미설정 시 settings는 null', () => {
    const { result } = renderHook(() => useSettings());
    expect(result.current.settings).toBeNull();
  });

  it('storageAvailable는 isStorageAvailable를 반영', () => {
    h.isStorageAvailable.mockReturnValue(false);
    const { result } = renderHook(() => useSettings());
    expect(result.current.storageAvailable).toBe(false);
  });

  it('save: 검증 상태가 idle→checking→valid로 전이', async () => {
    const yt = deferred<boolean>();
    const an = deferred<boolean>();
    h.validateYoutubeKey.mockReturnValue(yt.promise);
    h.validateAnthropicKey.mockReturnValue(an.promise);

    const { result } = renderHook(() => useSettings());

    let savePromise!: Promise<void>;
    act(() => {
      savePromise = result.current.save(NEXT);
    });
    expect(result.current.validation).toEqual({ youtube: 'checking', anthropic: 'checking' });

    await act(async () => {
      yt.resolve(true);
      an.resolve(true);
      await savePromise;
    });
    expect(result.current.validation).toEqual({ youtube: 'valid', anthropic: 'valid' });
  });

  it('save: 저장은 검증과 무관하게 즉시 settings에 반영', async () => {
    h.validateYoutubeKey.mockResolvedValue(true);
    h.validateAnthropicKey.mockResolvedValue(true);
    const { result } = renderHook(() => useSettings());

    await act(async () => {
      await result.current.save(NEXT);
    });

    expect(h.saveSettings).toHaveBeenCalledWith({ v: 1, ...NEXT });
    expect(result.current.settings).toEqual({ v: 1, ...NEXT });
  });

  it('save: 검증 실패(false)해도 저장은 수행되고 해당 필드는 invalid (ADR-012)', async () => {
    h.validateYoutubeKey.mockResolvedValue(false);
    h.validateAnthropicKey.mockResolvedValue(true);
    const { result } = renderHook(() => useSettings());

    await act(async () => {
      await result.current.save(NEXT);
    });

    expect(h.saveSettings).toHaveBeenCalledTimes(1);
    expect(result.current.validation).toEqual({ youtube: 'invalid', anthropic: 'valid' });
  });

  it('save: 검증 호출이 throw(NETWORK 등)해도 저장은 수행되고 해당 필드는 invalid', async () => {
    h.validateYoutubeKey.mockRejectedValue(appError('NETWORK'));
    h.validateAnthropicKey.mockRejectedValue(appError('NETWORK'));
    const { result } = renderHook(() => useSettings());

    await act(async () => {
      await result.current.save(NEXT);
    });

    expect(h.saveSettings).toHaveBeenCalledTimes(1);
    expect(result.current.validation).toEqual({ youtube: 'invalid', anthropic: 'invalid' });
  });

  it('clearKeys: settings를 null로 만들고 removeSettings 호출, 검증 idle로 리셋', async () => {
    h.loadSettings.mockReturnValue(STORED);
    h.validateYoutubeKey.mockResolvedValue(false);
    h.validateAnthropicKey.mockResolvedValue(false);
    const { result } = renderHook(() => useSettings());

    await act(async () => {
      await result.current.save(NEXT);
    });
    expect(result.current.validation.youtube).toBe('invalid');

    act(() => {
      result.current.clearKeys();
    });

    expect(h.removeSettings).toHaveBeenCalledTimes(1);
    expect(result.current.settings).toBeNull();
    expect(result.current.validation).toEqual({ youtube: 'idle', anthropic: 'idle' });
  });

  it('save: 두 검증을 병렬로 호출', async () => {
    const yt = deferred<boolean>();
    const an = deferred<boolean>();
    h.validateYoutubeKey.mockReturnValue(yt.promise);
    h.validateAnthropicKey.mockReturnValue(an.promise);
    const { result } = renderHook(() => useSettings());

    let savePromise!: Promise<void>;
    act(() => {
      savePromise = result.current.save(NEXT);
    });
    // 한쪽이 끝나기 전에 두 호출이 모두 시작돼야 한다 (병렬).
    expect(h.validateYoutubeKey).toHaveBeenCalledWith('yt-key');
    expect(h.validateAnthropicKey).toHaveBeenCalledWith('an-key');

    await act(async () => {
      yt.resolve(true);
      an.resolve(true);
      await savePromise;
    });
    await waitFor(() => expect(result.current.validation.anthropic).toBe('valid'));
  });
});

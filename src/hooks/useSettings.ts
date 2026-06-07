import { useCallback, useState } from 'react';
import type { ModelId, Settings } from '../types/settings';
import {
  isStorageAvailable,
  loadSettings,
  removeSettings,
  saveSettings,
} from '../services/storage';
import { validateYoutubeKey } from '../services/youtube';
import { validateAnthropicKey } from '../services/claude';

// fp:settings 동기화 + 키 검증 상태 (ADR-005, ADR-012).
// localStorage/네트워크 직접 접근 금지 — 반드시 services를 경유한다.

export type KeyValidation = 'idle' | 'checking' | 'valid' | 'invalid';

interface Validation {
  youtube: KeyValidation;
  anthropic: KeyValidation;
}

const IDLE_VALIDATION: Validation = { youtube: 'idle', anthropic: 'idle' };

// 검증 함수가 false를 반환하거나 throw(NETWORK 등)하면 invalid, true면 valid (ADR-012).
async function checkKey(run: () => Promise<boolean>): Promise<KeyValidation> {
  try {
    return (await run()) ? 'valid' : 'invalid';
  } catch {
    return 'invalid';
  }
}

export function useSettings(): {
  settings: Settings | null;
  save(next: {
    youtubeApiKey: string;
    anthropicApiKey: string;
    model: ModelId;
  }): Promise<void>;
  clearKeys(): void;
  validation: Validation;
  storageAvailable: boolean;
} {
  const [settings, setSettings] = useState<Settings | null>(() => loadSettings());
  const [validation, setValidation] = useState<Validation>(IDLE_VALIDATION);
  // 가용성은 모듈 로드 시점에 1회 판정되므로 초기값으로 고정.
  const [storageAvailable] = useState<boolean>(() => isStorageAvailable());

  const save = useCallback(
    async (next: {
      youtubeApiKey: string;
      anthropicApiKey: string;
      model: ModelId;
    }) => {
      const nextSettings: Settings = { v: 1, ...next };
      // 검증 결과와 무관하게 저장은 즉시 수행한다 (ADR-012 — 검증 실패 시 경고만).
      saveSettings(nextSettings);
      setSettings(nextSettings);

      setValidation({ youtube: 'checking', anthropic: 'checking' });
      // 두 키를 병렬로 검증.
      const [youtube, anthropic] = await Promise.all([
        checkKey(() => validateYoutubeKey(next.youtubeApiKey)),
        checkKey(() => validateAnthropicKey(next.anthropicApiKey)),
      ]);
      setValidation({ youtube, anthropic });
    },
    [],
  );

  const clearKeys = useCallback(() => {
    removeSettings();
    setSettings(null);
    setValidation(IDLE_VALIDATION);
  }, []);

  return { settings, save, clearKeys, validation, storageAvailable };
}

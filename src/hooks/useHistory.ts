import { useCallback, useState } from 'react';
import {
  addHistory,
  clearHistory,
  loadHistory,
  removeHistory,
  type HistoryEntry,
} from '../services/storage';
import { AppError } from '../types/errors';

// fp:history 동기화 (ADR-005). 각 변이 후 loadHistory로 state를 재동기화한다.
// 저장 실패(STORAGE_FULL)는 throw하지 않고 플래그로 변환 — 리포트 표시를 막지 않는다 (ADR-008).

export function useHistory(): {
  entries: HistoryEntry[];
  add(e: HistoryEntry): { storageFailed: boolean };
  remove(id: string): void;
  clear(): void;
} {
  const [entries, setEntries] = useState<HistoryEntry[]>(() => loadHistory());

  const add = useCallback((e: HistoryEntry): { storageFailed: boolean } => {
    let storageFailed = false;
    try {
      addHistory(e);
    } catch (err) {
      // STORAGE_FULL만 플래그로 흡수 — 그 외 예외는 그대로 전파.
      if (err instanceof AppError && err.code === 'STORAGE_FULL') {
        storageFailed = true;
      } else {
        throw err;
      }
    }
    setEntries(loadHistory());
    return { storageFailed };
  }, []);

  const remove = useCallback((id: string) => {
    removeHistory(id);
    setEntries(loadHistory());
  }, []);

  const clear = useCallback(() => {
    clearHistory();
    setEntries(loadHistory());
  }, []);

  return { entries, add, remove, clear };
}

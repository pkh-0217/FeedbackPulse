import type { VideoMeta } from '../types/comment';
import type { Report } from '../types/report';
import type { ModelId, Settings } from '../types/settings';
import { appError } from '../types/errors';

// localStorage 영속화 래퍼 (ADR-005). 외부에서 localStorage를 직접 호출하지 않고
// 반드시 이 모듈을 경유한다. read 계열은 절대 throw하지 않는다 (손상 데이터로 앱이 죽지 않도록).

export interface HistoryEntry {
  id: string; // crypto.randomUUID()
  meta: VideoMeta;
  analyzedAt: string; // ISO 8601
  analyzedCommentCount: number;
  model: ModelId;
  report: Report;
}

const SETTINGS_KEY = 'fp:settings';
const HISTORY_KEY = 'fp:history';
const PROBE_KEY = '__fp_probe__';
const HISTORY_CAP = 20;
const MAX_EVICT_RETRIES = 3;

// 최소 KV 인터페이스 — 실제 localStorage 또는 인메모리 폴백이 구현한다.
interface KVBackend {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

function createMemoryBackend(): KVBackend {
  const map = new Map<string, string>();
  return {
    getItem: (key) => (map.has(key) ? (map.get(key) as string) : null),
    setItem: (key, value) => {
      map.set(key, value);
    },
    removeItem: (key) => {
      map.delete(key);
    },
  };
}

// 임시 키 setItem/removeItem 프로브로 가용성을 1회 판정 (모듈 로드 시점).
function probeLocalStorage(): boolean {
  try {
    localStorage.setItem(PROBE_KEY, '1');
    localStorage.removeItem(PROBE_KEY);
    return true;
  } catch {
    return false;
  }
}

const storageAvailable = probeLocalStorage();
const memoryBackend = createMemoryBackend();
const backend: KVBackend = storageAvailable ? localStorage : memoryBackend;

export function isStorageAvailable(): boolean {
  return storageAvailable;
}

export function loadSettings(): Settings | null {
  const raw = backend.getItem(SETTINGS_KEY);
  if (raw === null) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<Settings> | null;
    // 구버전 스키마(v1 — Anthropic 키)는 폐기한다 — OpenAI 키 재입력 필요 (ADR-014).
    if (parsed?.v !== 2) {
      backend.removeItem(SETTINGS_KEY);
      return null;
    }
    return parsed as Settings;
  } catch {
    backend.removeItem(SETTINGS_KEY);
    return null;
  }
}

export function saveSettings(s: Settings): void {
  backend.setItem(SETTINGS_KEY, JSON.stringify(s));
}

export function removeSettings(): void {
  backend.removeItem(SETTINGS_KEY);
}

// 리포트 스키마 v2 항목인지 판정 (ADR-015). 구 스키마(improvements/string[] keywords)는 summary·actionItems가 없다.
function isCurrentSchemaEntry(e: HistoryEntry): boolean {
  const report = (e as { report?: { summary?: unknown; actionItems?: unknown } }).report;
  return typeof report?.summary === 'string' && Array.isArray(report?.actionItems);
}

export function loadHistory(): HistoryEntry[] {
  const raw = backend.getItem(HISTORY_KEY);
  if (raw === null) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      backend.removeItem(HISTORY_KEY);
      return [];
    }
    // 구 스키마(v1) 리포트 항목은 폐기 — 마이그레이션하지 않음 (ADR-015, settings v1 폐기와 동일 전례).
    return (parsed as HistoryEntry[]).filter(isCurrentSchemaEntry);
  } catch {
    backend.removeItem(HISTORY_KEY);
    return [];
  }
}

export function addHistory(e: HistoryEntry): void {
  // 최신 항목이 앞에 오도록 추가, 20개 초과 시 오래된 항목(끝) 제거.
  let next = [e, ...loadHistory()].slice(0, HISTORY_CAP);

  for (let attempt = 0; attempt <= MAX_EVICT_RETRIES; attempt++) {
    try {
      backend.setItem(HISTORY_KEY, JSON.stringify(next));
      return;
    } catch (err) {
      // 더 비울 항목이 없거나 재시도 횟수를 소진하면 STORAGE_FULL.
      if (attempt === MAX_EVICT_RETRIES || next.length === 0) {
        throw appError('STORAGE_FULL', { cause: err });
      }
      // 가장 오래된 항목부터 제거하고 재시도.
      next = next.slice(0, -1);
    }
  }
}

export function removeHistory(id: string): void {
  const next = loadHistory().filter((e) => e.id !== id);
  backend.setItem(HISTORY_KEY, JSON.stringify(next));
}

export function clearHistory(): void {
  backend.removeItem(HISTORY_KEY);
}

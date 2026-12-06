/** 雲端「其他存檔」同步用的本機讀寫（extra.ts 的 ExtraIO 真實作）。 */
import { loadRaw, saveRaw } from '../game/storage';
import { META_KEY, RAW_KEYS, type ExtraIO, type ExtraMeta } from './extra';

const rawMemory = new Map<string, string>();
const isRawKey = (key: string): boolean => (RAW_KEYS as readonly string[]).includes(key);

function readRaw(key: string): string | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) return window.localStorage.getItem(key);
  } catch {
    /* 無 localStorage（私密瀏覽、沙盒 iframe）時用記憶體 */
  }
  return rawMemory.get(key) ?? null;
}

function writeRaw(key: string, value: string | null): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      if (value === null) window.localStorage.removeItem(key);
      else window.localStorage.setItem(key, value);
      return;
    }
  } catch {
    /* 退回記憶體 */
  }
  if (value === null) rawMemory.delete(key);
  else rawMemory.set(key, value);
}

function loadMeta(): ExtraMeta {
  const out: ExtraMeta = {};
  try {
    const raw = loadRaw(META_KEY);
    const o: unknown = raw ? JSON.parse(raw) : null;
    if (o && typeof o === 'object' && !Array.isArray(o)) {
      for (const [k, v] of Object.entries(o as Record<string, unknown>)) {
        const e = v as { h?: unknown; t?: unknown } | null;
        if (e && typeof e.h === 'string' && typeof e.t === 'number' && Number.isFinite(e.t)) out[k] = { h: e.h, t: e.t };
      }
    }
  } catch {
    /* 壞掉的記錄當成沒有 */
  }
  return out;
}

export const extraIO: ExtraIO = {
  read: (key) => (isRawKey(key) ? readRaw(key) : loadRaw(key)),
  write: (key, value) => (isRawKey(key) ? writeRaw(key, value) : saveRaw(key, value)),
  loadMeta,
  saveMeta: (meta) => saveRaw(META_KEY, JSON.stringify(meta)),
  now: () => Date.now(),
};

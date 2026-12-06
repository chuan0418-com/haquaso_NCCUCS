/** localStorage 包一層：在沙箱 iframe 等不能用儲存空間的環境，改存在記憶體裡，遊戲照樣能玩。 */
const memory = new Map<string, string>();
const PREFIX = 'git-adventure:';

function storage(): Storage | null {
  try {
    const s = window.localStorage;
    const probe = PREFIX + 'probe';
    s.setItem(probe, '1');
    s.removeItem(probe);
    return s;
  } catch {
    return null;
  }
}

const backend = typeof window === 'undefined' ? null : storage();

export const persistent = backend !== null;

type SaveListener = (key: string) => void;
const listeners = new Set<SaveListener>();

/** 存檔後通知（雲端同步用）。回傳取消訂閱的函式。 */
export function onSave(fn: SaveListener): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function load<T>(key: string, fallback: T): T {
  try {
    const raw = backend ? backend.getItem(PREFIX + key) : (memory.get(key) ?? null);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

/** 讀原始字串（不解析 JSON），雲端同步用。 */
export function loadRaw(key: string): string | null {
  try {
    return backend ? backend.getItem(PREFIX + key) : (memory.get(key) ?? null);
  } catch {
    return null;
  }
}

/** 寫原始字串，不觸發 onSave（雲端把別台裝置的存檔帶下來時用）；null 代表刪除。 */
export function saveRaw(key: string, raw: string | null): void {
  if (raw === null) {
    remove(key);
    return;
  }
  try {
    if (backend) backend.setItem(PREFIX + key, raw);
    else memory.set(key, raw);
  } catch {
    memory.set(key, raw);
  }
}

export function save(key: string, value: unknown): void {
  const raw = JSON.stringify(value);
  try {
    if (backend) backend.setItem(PREFIX + key, raw);
    else memory.set(key, raw);
  } catch {
    memory.set(key, raw);
  }
  for (const fn of listeners) {
    try {
      fn(key);
    } catch {
      /* 監聽者出錯不影響存檔 */
    }
  }
}

export function remove(key: string): void {
  try {
    if (backend) backend.removeItem(PREFIX + key);
  } catch {
    /* 忽略 */
  }
  memory.delete(key);
}

/** 刪掉的存檔：鍵名（不含前綴）→ 原始 JSON 字串，可用 restoreAll 還原 */
export type StorageBackup = Map<string, string>;

/**
 * 刪掉所有遊戲存檔（本模組前綴下的鍵與記憶體備援），keep 裡的鍵保留。
 * 回傳刪掉的內容，必要時可用 restoreAll 放回去。
 */
export function clearAll(keep: readonly string[] = []): StorageBackup {
  const keepSet = new Set(keep);
  const removed: StorageBackup = new Map();
  try {
    if (backend) {
      const keys: string[] = [];
      for (let i = 0; i < backend.length; i++) {
        const k = backend.key(i);
        if (k && k.startsWith(PREFIX)) keys.push(k.slice(PREFIX.length));
      }
      for (const k of keys) {
        if (keepSet.has(k)) continue;
        const raw = backend.getItem(PREFIX + k);
        backend.removeItem(PREFIX + k);
        if (raw !== null) removed.set(k, raw);
      }
    }
  } catch {
    /* 忽略 */
  }
  for (const k of [...memory.keys()]) {
    if (keepSet.has(k)) continue;
    if (!removed.has(k)) removed.set(k, memory.get(k)!);
    memory.delete(k);
  }
  return removed;
}

/** 把 clearAll 刪掉的存檔放回去（不觸發 onSave）。 */
export function restoreAll(backup: StorageBackup): void {
  for (const [k, raw] of backup) {
    try {
      if (backend) backend.setItem(PREFIX + k, raw);
      else memory.set(k, raw);
    } catch {
      memory.set(k, raw);
    }
  }
}

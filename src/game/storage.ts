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

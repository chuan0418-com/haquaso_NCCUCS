/**
 * 雲端同步：關卡進度以外的「其他所有存檔」（勳章與星塵幣、Bash 試煉工坊、已學指令、程度測驗、
 * 關卡快照、上次關卡、已讀劇情、線索筆記、語言、天賦樹檢視模式、導覽看過旗標）。
 *
 * 全部打包成一個字串存在 users/{uid}/extra/main 的 blob 欄位：{ 鍵: { v: 原始字串或 null(已清除), t: 時間 } }。
 * 合併規則：
 *  - 勳章／工坊／已學指令／已讀劇情／測驗：把兩邊的內容「聯集」，不會因為換裝置而掉東西
 *  - 其餘（快照、語言…）：最近改的那邊勝（以偵測到變動的時間為準）
 *  - 本機清除（重新開始進度）會留下 v: null，讓別台裝置也跟著清掉
 * 本檔只做「純邏輯」：讀寫本機用傳進來的 io，方便測試。
 * 不同步：面板版面（dockLayout.v2，跟螢幕大小有關）與登入資訊。
 */
import { sanitizeRewards } from '../game/badges';

/** 走 game/storage.ts（有 git-adventure: 前綴）的存檔鍵 */
export const STORE_KEYS = ['rewards', 'bash-labs-v1', 'learned-commands', 'placement', 'snapshot', 'lastLevel', 'storyRead', 'clueNotes'] as const;
/** 直接寫 localStorage 的鍵（沒有前綴） */
export const RAW_KEYS = ['sq_locale', 'sq_level_view_mode', 'sq_prologue_seen', 'sq_panel_tour_seen', 'sq_linux_intro_seen'] as const;
export const EXTRA_KEYS: readonly string[] = [...STORE_KEYS, ...RAW_KEYS];

/** 本機記錄「上次同步時每個鍵長怎樣、什麼時候變的」的存檔鍵（不同步） */
export const META_KEY = 'extra-meta';

export interface ExtraEntry {
  /** 原始字串；null 代表這個鍵已被清除 */
  v: string | null;
  t: number;
}
export type ExtraBlob = Record<string, ExtraEntry>;
export type ExtraMeta = Record<string, { h: string; t: number }>;

/** 整包上限（字元）；超過就先丟最大的（通常是關卡快照），其餘照樣同步 */
export const BLOB_MAX = 300_000;

export interface ExtraIO {
  read(key: string): string | null;
  write(key: string, value: string | null): void;
  loadMeta(): ExtraMeta;
  saveMeta(meta: ExtraMeta): void;
  now(): number;
}

export function hashOf(raw: string | null): string {
  if (raw === null) return 'null';
  let h = 5381;
  for (let i = 0; i < raw.length; i++) h = ((h << 5) + h + raw.charCodeAt(i)) | 0;
  return `${raw.length}:${(h >>> 0).toString(36)}`;
}

function stable(x: unknown): string {
  if (Array.isArray(x)) return `[${x.map(stable).join(',')}]`;
  if (x && typeof x === 'object') {
    const o = x as Record<string, unknown>;
    return `{${Object.keys(o)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${stable(o[k])}`)
      .join(',')}}`;
  }
  return JSON.stringify(x) ?? 'null';
}

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const strs = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);
const uniq = (...lists: string[][]): string[] => [...new Set(lists.flat())];

type Combiner = (a: unknown, b: unknown, preferB: boolean) => unknown;

const combineRewards: Combiner = (a, b, preferB) => {
  const A = sanitizeRewards(a);
  const B = sanitizeRewards(b);
  const W = preferB ? B : A;
  return {
    ...W,
    unlocked: uniq(A.unlocked, B.unlocked),
    owned: uniq(A.owned, B.owned),
    tldrUsed: A.tldrUsed || B.tldrUsed,
    rewardedClear: uniq(A.rewardedClear, B.rewardedClear),
    rewardedThreeStar: uniq(A.rewardedThreeStar, B.rewardedThreeStar),
    noHintLevels: uniq(A.noHintLevels, B.noHintLevels),
  };
};

const combineLabs: Combiner = (a, b, preferB) => {
  const A = isObj(a) ? a : {};
  const B = isObj(b) ? b : {};
  const solved: Record<string, unknown> = {};
  const sa = isObj(A.solved) ? A.solved : {};
  const sb = isObj(B.solved) ? B.solved : {};
  for (const id of uniq(Object.keys(sa), Object.keys(sb))) {
    const x = isObj(sa[id]) ? (sa[id] as Record<string, unknown>) : null;
    const y = isObj(sb[id]) ? (sb[id] as Record<string, unknown>) : null;
    const n = (v: unknown, d: number) => (typeof v === 'number' && Number.isFinite(v) ? v : d);
    solved[id] = {
      solvedAt: Math.min(n(x?.solvedAt, Infinity), n(y?.solvedAt, Infinity)),
      attempts: Math.max(n(x?.attempts, 0), n(y?.attempts, 0)),
    };
    if (!Number.isFinite((solved[id] as { solvedAt: number }).solvedAt)) (solved[id] as { solvedAt: number }).solvedAt = 0;
  }
  const da = isObj(A.drafts) ? A.drafts : {};
  const db = isObj(B.drafts) ? B.drafts : {};
  return { solved, drafts: preferB ? { ...da, ...db } : { ...db, ...da } };
};

const combineLearned: Combiner = (a, b) => {
  const A = isObj(a) ? a : {};
  const B = isObj(b) ? b : {};
  const out: Record<string, { count: number; first: number }> = {};
  for (const k of uniq(Object.keys(A), Object.keys(B))) {
    const x = isObj(A[k]) ? (A[k] as Record<string, unknown>) : null;
    const y = isObj(B[k]) ? (B[k] as Record<string, unknown>) : null;
    const ok = (o: Record<string, unknown> | null) => !!o && typeof o.count === 'number' && typeof o.first === 'number';
    if (ok(x) && ok(y)) out[k] = { count: Math.max(x!.count as number, y!.count as number), first: Math.min(x!.first as number, y!.first as number) };
    else if (ok(x)) out[k] = { count: x!.count as number, first: x!.first as number };
    else if (ok(y)) out[k] = { count: y!.count as number, first: y!.first as number };
  }
  return out;
};

const combineStory: Combiner = (a, b) => uniq(strs(a), strs(b)).slice(-500);

const combinePlacement: Combiner = (a, b) => {
  const at = (v: unknown) => (isObj(v) && typeof v.at === 'string' ? v.at : '');
  return at(b) > at(a) ? b : a;
};

const COMBINERS: Record<string, Combiner> = {
  rewards: combineRewards,
  'bash-labs-v1': combineLabs,
  'learned-commands': combineLearned,
  storyRead: combineStory,
  placement: combinePlacement,
};

/** 兩邊都有值時的合併；回傳 null 代表這個鍵不適用聯集（改用最近改的那邊）。 */
export function combineRaw(key: string, local: string, remote: string, remoteNewer: boolean): string | null {
  const fn = COMBINERS[key];
  if (!fn) return null;
  try {
    const a: unknown = JSON.parse(local);
    const b: unknown = JSON.parse(remote);
    const merged = fn(a, b, remoteNewer);
    if (stable(merged) === stable(a)) return local;
    if (stable(merged) === stable(b)) return remote;
    return JSON.stringify(merged);
  } catch {
    return null;
  }
}

/** 一個鍵的本機值＋本機版本時間，和雲端那一筆合併，回傳最後的值與版本時間。 */
export function resolveEntry(key: string, local: string | null, localT: number, remote: ExtraEntry | undefined, now: number): ExtraEntry {
  if (!remote) return { v: local, t: localT };
  if (local !== null && remote.v !== null && local !== remote.v) {
    const merged = combineRaw(key, local, remote.v, remote.t > localT);
    if (merged !== null) {
      if (merged === remote.v) return { v: merged, t: remote.t };
      if (merged === local) return { v: merged, t: localT };
      return { v: merged, t: now };
    }
  }
  return remote.t > localT ? { v: remote.v, t: remote.t } : { v: local, t: localT };
}

export function parseBlob(raw: unknown): ExtraBlob {
  const out: ExtraBlob = {};
  if (typeof raw !== 'string' || !raw) return out;
  try {
    const o: unknown = JSON.parse(raw);
    if (!isObj(o)) return out;
    for (const [k, e] of Object.entries(o)) {
      if (!EXTRA_KEYS.includes(k) || !isObj(e)) continue;
      const v = e.v;
      const t = e.t;
      if ((typeof v === 'string' || v === null) && typeof t === 'number' && Number.isFinite(t)) out[k] = { v, t };
    }
  } catch {
    /* 壞掉的資料當成沒有 */
  }
  return out;
}

export function serializeBlob(blob: ExtraBlob): string {
  const entries = Object.entries(blob);
  let s = JSON.stringify(blob);
  if (s.length <= BLOB_MAX) return s;
  // 太大：從最大的值開始丟（雲端少這一項，其他照樣同步）
  entries.sort((x, y) => (y[1].v?.length ?? 0) - (x[1].v?.length ?? 0));
  const keep: ExtraBlob = { ...blob };
  for (const [k] of entries) {
    delete keep[k];
    s = JSON.stringify(keep);
    if (s.length <= BLOB_MAX) break;
  }
  return s;
}

export interface MergeResult {
  /** 要寫回雲端的內容 */
  blob: ExtraBlob;
  /** 因為雲端比較新（或合併）而改動了本機的鍵 */
  applied: string[];
}

/**
 * 偵測本機哪些鍵變了、和雲端合併、把結果寫回本機並更新 meta。
 * 本機沒有這個鍵、也從沒同步過（meta 沒有）：版本時間 0，所以雲端的值會帶下來。
 */
export function mergeExtra(remote: ExtraBlob, io: ExtraIO): MergeResult {
  const meta = io.loadMeta();
  const now = io.now();
  const blob: ExtraBlob = {};
  const applied: string[] = [];
  const nextMeta: ExtraMeta = {};
  for (const key of EXTRA_KEYS) {
    const raw = io.read(key);
    const m = meta[key];
    let t: number;
    if (m && m.h === hashOf(raw)) t = m.t;
    else if (raw === null && !m) t = 0;
    else t = now;
    const r = resolveEntry(key, raw, t, remote[key], now);
    if (r.v !== raw) {
      io.write(key, r.v);
      applied.push(key);
    }
    nextMeta[key] = { h: hashOf(r.v), t: r.t };
    // 從沒有過的鍵（版本時間 0、沒有值）不用寫進雲端
    if (r.v !== null || r.t > 0) blob[key] = r;
  }
  io.saveMeta(nextMeta);
  return { blob, applied };
}

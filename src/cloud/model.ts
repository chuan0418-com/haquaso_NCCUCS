/** 雲端資料的純函式：進度合併、摘要、班級代碼、名稱檢查（不碰網路，方便測試）。 */
import type { LevelResult, Progress } from '../game/game';
import { levelById, levelsOfTrack, TRACKS, type TrackId } from '../game/levels';
import type { Plain } from './value';

export interface ProgressSummary {
  stars: number;
  cleared: number;
  tracks: Record<TrackId, number>;
}

/** 同一關取較好的成績：星數高者，同星數取指令少者（和本機過關紀錄同一規則）。 */
export function better(a: LevelResult | undefined, b: LevelResult | undefined): LevelResult | undefined {
  if (!a) return b;
  if (!b) return a;
  if (b.stars > a.stars || (b.stars === a.stars && b.commands < a.commands)) return b;
  return a;
}

export function mergeProgress(a: Progress, b: Progress): Progress {
  const completed: Record<string, LevelResult> = {};
  for (const id of new Set([...Object.keys(a.completed), ...Object.keys(b.completed)])) {
    const r = better(a.completed[id], b.completed[id]);
    if (r) completed[id] = r;
  }
  return { completed };
}

export function summarize(p: Progress): ProgressSummary {
  const tracks = { unix: 0, bash: 0, git: 0 } as Record<TrackId, number>;
  let stars = 0;
  let cleared = 0;
  for (const t of TRACKS) {
    for (const l of levelsOfTrack(t.id)) {
      const r = p.completed[l.id];
      if (!r) continue;
      tracks[t.id]++;
      cleared++;
      stars += r.stars;
    }
  }
  return { stars, cleared, tracks };
}

export function trackTotals(): Record<TrackId, number> {
  const out = {} as Record<TrackId, number>;
  for (const t of TRACKS) out[t.id] = levelsOfTrack(t.id).length;
  return out;
}

/** 進度轉成雲端格式：{ 關卡 id: [星數, 指令數] }，欄位精簡、好寫安全規則。 */
export function progressToCloud(p: Progress): { [k: string]: Plain } {
  const out: { [k: string]: Plain } = {};
  for (const [id, r] of Object.entries(p.completed)) out[id] = [r.stars, r.commands];
  return out;
}

/** 雲端格式轉回進度，並檢查型別（雲端資料可能被改過）。 */
export function progressFromCloud(raw: Plain | undefined): Progress {
  const completed: Record<string, LevelResult> = {};
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    for (const [id, v] of Object.entries(raw)) {
      if (!levelById(id) || !Array.isArray(v)) continue;
      const [s, c] = v;
      if (typeof s !== 'number' || typeof c !== 'number') continue;
      completed[id] = { stars: Math.min(3, Math.max(1, Math.trunc(s) || 1)), commands: Math.max(0, Math.trunc(c) || 0) };
    }
  }
  return { completed };
}

/** 班級代碼：6 碼，去掉容易看錯的 0/O、1/I/L。 */
const CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

/** 班級代碼等於入班鑰匙，用密碼學亂數（Math.random 可被推算） */
function secureRandom(): number {
  const buf = new Uint32Array(1);
  globalThis.crypto.getRandomValues(buf);
  return buf[0] / 2 ** 32;
}

export function makeClassCode(rand: () => number = secureRandom): string {
  let s = '';
  for (let i = 0; i < 6; i++) s += CODE_CHARS[Math.floor(rand() * CODE_CHARS.length) % CODE_CHARS.length];
  return s;
}

export function normalizeClassCode(input: string): string | null {
  const s = input.trim().toUpperCase().replace(/[\s-]/g, '');
  if (s.length !== 6) return null;
  for (const ch of s) if (!CODE_CHARS.includes(ch)) return null;
  return s;
}

export const NAME_MAX = 20;

/** 顯示名稱：去頭尾空白、壓縮空白、去掉控制字元，1～20 字。 */
export function cleanName(input: string): string | null {
  // eslint-disable-next-line no-control-regex
  const s = input.replace(/[\u0000-\u001f\u007f]/g, '').replace(/\s+/g, ' ').trim();
  if (!s || [...s].length > NAME_MAX) return null;
  return s;
}

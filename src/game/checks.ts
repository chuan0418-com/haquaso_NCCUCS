/** 關卡目標常用的判斷函式。 */
import { HOME, join } from '../engine/path';
import type { GameEvent } from '../engine/types';
import type { CheckState } from './levels';

export const H = (rel: string) => join(HOME, rel);

export function ev<T extends GameEvent['type']>(s: CheckState, type: T, pred: (e: Extract<GameEvent, { type: T }>) => boolean = () => true): boolean {
  return s.events.some((e) => e.type === type && pred(e as Extract<GameEvent, { type: T }>));
}

export function fileHas(s: CheckState, rel: string, text: string): boolean {
  const c = s.world.fs.read(H(rel));
  return c !== undefined && c.includes(text);
}

export function isFile(s: CheckState, rel: string): boolean {
  return s.world.fs.isFile(H(rel));
}

export function isDir(s: CheckState, rel: string): boolean {
  return s.world.fs.isDir(H(rel));
}

export function exists(s: CheckState, rel: string): boolean {
  return s.world.fs.exists(H(rel));
}

/** 使用者輸入過符合 re 的指令。 */
export function typed(s: CheckState, re: RegExp): boolean {
  return s.history.some((h) => re.test(h));
}

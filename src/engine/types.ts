import type { GitData } from './git';
import type { Vfs, VfsJSON } from './vfs';

export type LineKind = 'out' | 'err' | 'ok' | 'info' | 'dim' | 'warn' | 'add' | 'del' | 'hint' | 'cmd';

export interface Seg {
  text: string;
  cls?: string;
}

export interface OutLine {
  text: string;
  kind?: LineKind;
  segs?: Seg[];
}

/** 指令執行時發生的事，關卡目標靠這些事件判斷。 */
export type GameEvent =
  | { type: 'pwd' }
  | { type: 'ls'; path: string; all: boolean; long: boolean }
  | { type: 'cd'; path: string }
  | { type: 'read'; path: string }
  | { type: 'write'; path: string; append: boolean }
  | { type: 'mkdir'; path: string }
  | { type: 'touch'; path: string }
  | { type: 'rm'; path: string }
  | { type: 'mv'; from: string; to: string }
  | { type: 'cp'; from: string; to: string }
  | { type: 'grep'; pattern: string; piped: boolean; hits: number }
  | { type: 'pipe'; commands: string[] }
  | { type: 'tree'; path: string }
  | { type: 'git'; sub: string; ok: boolean; args: string[] }
  | { type: 'edit'; path: string }
  | { type: 'unknown'; name: string };

export interface World {
  fs: Vfs;
  cwd: string;
  git: GitData | null;
}

export interface WorldJSON {
  fs: VfsJSON;
  cwd: string;
  git: GitData | null;
}

export interface Effects {
  clear?: boolean;
  edit?: string;
  help?: boolean;
  hint?: boolean;
}

export interface Ctx {
  world: World;
  stdin: string | null;
  out: OutLine[];
  err: OutLine[];
  events: GameEvent[];
  effects: Effects;
}

export function line(text: string, kind?: LineKind): OutLine {
  return kind ? { text, kind } : { text };
}

export function segs(...parts: Seg[]): OutLine {
  return { text: parts.map((p) => p.text).join(''), segs: parts };
}

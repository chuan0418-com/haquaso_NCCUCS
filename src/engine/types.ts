import type { FuncDef } from './bash';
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
  /** false 代表這一行後面沒有換行（echo -n、printf） */
  nl?: false;
}

/** Bash 的狀態：變數、哪些變數有 export、函式、上一個指令的結束狀態。 */
export interface ShellState {
  vars: Record<string, string>;
  exported: string[];
  funcs: Record<string, FuncDef>;
  status: number;
  opts: { e?: boolean; x?: boolean; u?: boolean };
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
  | { type: 'unknown'; name: string }
  | { type: 'var'; name: string; value: string }
  | { type: 'expand'; name: string; value: string }
  | { type: 'syntax'; kind: string }
  | { type: 'call'; name: string; args: string[] }
  | { type: 'script'; path: string; code: number; via: 'exec' | 'bash' | 'source' }
  | { type: 'chmod'; path: string; mode: number }
  | { type: 'cmd'; name: string; code: number };

export interface World {
  fs: Vfs;
  cwd: string;
  git: GitData | null;
  /** 第一次執行指令時才建立 */
  sh?: ShellState;
}

export interface WorldJSON {
  fs: VfsJSON;
  cwd: string;
  git: GitData | null;
  sh?: ShellState;
}

export interface Effects {
  clear?: boolean;
  edit?: string;
  help?: boolean;
  hint?: boolean;
  tldr?: boolean;
}

/** 把一行加到輸出：上一行沒有換行（nl: false）時接在它後面。 */
export function pushLine(dst: OutLine[], l: OutLine): void {
  const last = dst[dst.length - 1];
  if (last && last.nl === false) {
    const merged: OutLine = { text: last.text + l.text };
    if (last.segs || l.segs) merged.segs = [...(last.segs ?? [{ text: last.text }]), ...(l.segs ?? [{ text: l.text }])];
    const kind = last.kind ?? l.kind;
    if (kind) merged.kind = kind;
    if (l.nl === false) merged.nl = false;
    dst[dst.length - 1] = merged;
    return;
  }
  dst.push(l);
}

/** 輸出轉成文字（給管線、重新導向、$() 用）。 */
export function toText(lines: OutLine[]): string {
  return lines.map((l) => l.text + (l.nl === false ? '' : '\n')).join('');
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

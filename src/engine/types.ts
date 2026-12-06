import type { FuncDef } from './bash';
import type { GitData } from './git';
import type { Vfs, VfsJSON } from './vfs';

export type LineKind = 'out' | 'err' | 'ok' | 'info' | 'dim' | 'warn' | 'add' | 'del' | 'hint' | 'cmd';

export interface Seg {
  text: string;
  cls?: string;
  /** 設定時，這段文字在終端機裡可以點，點了顯示 `tldr <link>`（或 via 為 man 時 `man <link>`）的說明；只顯示，不會執行或填入指令。 */
  link?: string;
  via?: 'tldr' | 'man';
}

export interface OutLine {
  text: string;
  kind?: LineKind;
  segs?: Seg[];
  /** false 代表這一行後面沒有換行（echo -n、printf） */
  nl?: false;
}

/** 一個陣列變數；assoc 為 true 是關聯陣列（declare -A） */
export interface ShellArray {
  assoc?: boolean;
  items: Record<string, string>;
}

/** Bash 的狀態：變數、哪些變數有 export、函式、別名、上一個指令的結束狀態。 */
export interface ShellState {
  vars: Record<string, string>;
  exported: string[];
  funcs: Record<string, FuncDef>;
  aliases?: Record<string, string>;
  /** 陣列變數：arr=(a b c)、declare -A m。items 的鍵是索引（字串）或關聯陣列的鍵 */
  arrays?: Record<string, ShellArray>;
  status: number;
  opts: { e?: boolean; x?: boolean; u?: boolean };
}

/** 模擬系統程序（供 ps、top、kill、jobs、& 使用）。 */
export interface SimProc {
  pid: number;
  user: string;
  cpu: number;
  mem: number;
  cmd: string;
  state: 'running' | 'stopped' | 'stubborn';
  job?: number;
}

/** 模擬遠端主機（供離線 ssh、scp、rsync 使用）。 */
export interface RemoteHost {
  host: string;
  user: string;
  files: Record<string, string>;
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
  | { type: 'vim'; path: string; saved: boolean; forcedQuit: boolean; actions: string[] }
  | { type: 'unknown'; name: string }
  | { type: 'var'; name: string; value: string }
  | { type: 'expand'; name: string; value: string }
  | { type: 'syntax'; kind: string }
  | { type: 'call'; name: string; args: string[] }
  | { type: 'script'; path: string; code: number; via: 'exec' | 'bash' | 'source' }
  | { type: 'chmod'; path: string; mode: number }
  | { type: 'cmd'; name: string; code: number }
  | { type: 'extra'; name: string; args: string[]; ok: boolean };

/** 關卡檔案保護清單：阻擋玩家把關卡重要文物或地點刪光／覆寫。 */
export interface ProtectRules {
  /** 禁止刪除（rm / rm -r / git rm / find -delete / gzip）的路徑 */
  remove: string[];
  /** 禁止搬離（mv 來源）的路徑 */
  move: string[];
  /** 禁止覆寫內容（> / >> / cp 蓋檔 / mv 蓋檔 / sed -i / ln -sf / tar 蓋檔）的路徑 */
  overwrite: string[];
}

/** 互動式 rm -i 或 rm -r 刪除有內容資料夾時的待確認項目。 */
export interface PendingRmItem {
  label: string;
  path: string;
  isDir: boolean;
  childCount: number;
}

export interface PendingRm {
  queue: PendingRmItem[];
  reason: 'interactive' | 'dir';
}

/** 模擬離線 Docker 映像檔。 */
export interface DockerImage {
  id: string;
  repo: string;
  tag: string;
  base: string;
  size: string;
  created: string;
  expose?: number;
  cmd?: string;
  workdir?: string;
  env?: Record<string, string>;
  contextDir?: string;
}

/** 模擬離線 Docker 容器。 */
export interface DockerContainer {
  id: string;
  name: string;
  image: string;
  status: 'running' | 'exited';
  hostPort?: number;
  containerPort?: number;
  cmd: string;
  logs: string[];
  env: Record<string, string>;
  composeProject?: string;
  composeService?: string;
  contextDir?: string;
}

/** 模擬離線 Docker 引擎狀態（懶初始化，不影響舊關卡或存檔）。 */
export interface DockerState {
  images: DockerImage[];
  containers: DockerContainer[];
  nextSeq: number;
}

export interface World {
  fs: Vfs;
  cwd: string;
  git: GitData | null;
  /** 第一次執行指令時才建立 */
  sh?: ShellState;
  /** 目前使用者身分（預設 apprentice，sudo 暫升 root，su 可切換） */
  user?: string;
  userStack?: string[];
  /** 模擬程序與背景工作清單 */
  procs?: SimProc[];
  /** 模擬 apt 套件管理狀態 */
  aptUpdated?: boolean;
  pkgs?: string[];
  /** 模擬離線遠端主機（供 ssh / scp / rsync） */
  remotes?: Record<string, RemoteHost>;
  sshHost?: string | null;
  /** 同步自 Game.history 供 history 指令回放 */
  history?: string[];
  /** 正式關卡自動啟用的受保護路徑（沙盒與純單元測試未設定時不攔截） */
  protect?: ProtectRules;
  /** 是否在 rm -r 刪除有內容的非保護資料夾前要求確認（正式關卡啟用） */
  confirmDirRm?: boolean;
  /** rm -i / rm -r 風險確認中的待刪清單 */
  pendingRm?: PendingRm;
  /** 沙盒／關卡專屬離線虛擬 HTTP 回應表（供 curl 離線測試用，不連外網） */
  http?: Record<string, string>;
  /** 模擬離線 Docker 引擎狀態（懶初始化） */
  docker?: DockerState;
}

export interface WorldJSON {
  fs: VfsJSON;
  cwd: string;
  git: GitData | null;
  sh?: ShellState;
  user?: string;
  userStack?: string[];
  procs?: SimProc[];
  aptUpdated?: boolean;
  pkgs?: string[];
  remotes?: Record<string, RemoteHost>;
  sshHost?: string | null;
  docker?: DockerState;
}

export interface Effects {
  clear?: boolean;
  edit?: string;
  vim?: string;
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

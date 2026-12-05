/** 關卡目標常用的判斷函式。 */
import { ancestors, headId, type GitData } from '../engine/git';
import { HOME, join } from '../engine/path';
import type { GameEvent } from '../engine/types';
import type { CheckState } from './levels';

export const H = (rel: string) => join(HOME, rel);

export function ev<T extends GameEvent['type']>(s: CheckState, type: T, pred: (e: Extract<GameEvent, { type: T }>) => boolean = () => true): boolean {
  return s.events.some((e) => e.type === type && pred(e as Extract<GameEvent, { type: T }>));
}

/** 事件依序發生過：先有符合第一個條件的事件，之後才有符合第二個的，以此類推。 */
export function evSeq(s: CheckState, ...preds: Array<(e: GameEvent) => boolean>): boolean {
  let i = 0;
  for (const p of preds) {
    while (i < s.events.length && !p(s.events[i])) i++;
    if (i >= s.events.length) return false;
    i++;
  }
  return true;
}

/** 成功執行的 git 子指令。 */
export const gitOk =
  (sub: string, pred: (args: string[]) => boolean = () => true) =>
  (e: GameEvent): boolean =>
    e.type === 'git' && e.sub === sub && e.ok && pred(e.args);

export const wrote =
  (rel: string) =>
  (e: GameEvent): boolean =>
    e.type === 'write' && e.path === H(rel);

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

/** 這些指令的參數只是被印出來或被忽略，不是「真的下了那個指令」 */
const INERT_COMMANDS = new Set(['echo', 'printf', ':', 'true', 'false']);
/** 出現在指令開頭、後面仍然是下一個指令的關鍵字 */
const COMMAND_PREFIX = new Set(['then', 'do', 'else', 'elif', 'if', 'while', 'until', '!', '{', 'time']);

/**
 * 把玩家輸入的一行整理成「真正會執行的指令」，給 typed() 判斷用，避免用文字假造過關：
 * - 去掉 `#` 註解（`# grep redmist patrol.log` 不算下過 grep）。
 * - 去掉 here-doc 的內文（`cat <<EOF` 後面的文字只是資料）。
 * - keepInert 為 false 時，echo／printf／:／true／false 的參數清掉，只留下 `$變數` 引用和導向（`>> report.txt`），
 *   所以 `echo "grep redmist patrol.log"` 不算下過 grep，但 `echo "$HERO" >> a.txt` 仍然看得到 `$HERO` 和導向。
 * 輸出的片段用空白相連、保留換行。
 *
 * 每個指令後都會對整份歷史重新判斷目標，所以結果快取起來（最多 2000 筆，滿了就清空重來）。
 */
export function codeView(src: string, keepInert = false): string {
  const cache = keepInert ? CODE_VIEW_TEXT : CODE_VIEW_CODE;
  let v = cache.get(src);
  if (v === undefined) {
    if (cache.size >= 2000) cache.clear();
    v = computeCodeView(src, keepInert);
    cache.set(src, v);
  }
  return v;
}

const CODE_VIEW_CODE = new Map<string, string>();
const CODE_VIEW_TEXT = new Map<string, string>();

function computeCodeView(src: string, keepInert: boolean): string {
  const out: string[] = [];
  const n = src.length;
  let i = 0;
  let cmdPos = true;
  let blanking = false;
  let keepNext = false;
  let heredocNext = false;
  const heredocs: string[] = [];
  while (i < n) {
    const c = src[i];
    if (c === ' ' || c === '\t') {
      i++;
      continue;
    }
    if (c === '\n') {
      out.push('\n');
      i++;
      cmdPos = true;
      blanking = false;
      // 跳過 here-doc 內文，直到結尾記號那一行
      while (heredocs.length && i < n) {
        const end = src.indexOf('\n', i);
        const lineText = src.slice(i, end < 0 ? n : end);
        i = end < 0 ? n : end + 1;
        if (lineText.trim() === heredocs[0]) heredocs.shift();
      }
      continue;
    }
    if (c === '#') {
      while (i < n && src[i] !== '\n') i++;
      continue;
    }
    const rest = src.slice(i);
    const redir = /^(\d*>&\d+-?|&>>?|\d*>>|\d*>\||\d*>|<<<|<<-?|\d*<)/.exec(rest);
    if (redir) {
      out.push(redir[0]);
      i += redir[0].length;
      heredocNext = redir[0].startsWith('<<') && redir[0] !== '<<<';
      keepNext = !/>&\d/.test(redir[0]);
      continue;
    }
    const op = /^(&&|\|\||;;|[;&|()])/.exec(rest);
    if (op) {
      out.push(op[0]);
      i += op[0].length;
      cmdPos = true;
      blanking = false;
      continue;
    }
    // 讀一個字（引號、跳脫、$( ) 與反引號視為同一個字）
    let w = '';
    let depth = 0;
    while (i < n) {
      const ch = src[i];
      if (ch === '\\') {
        w += src.slice(i, i + 2);
        i += 2;
      } else if (ch === "'" || ch === '`') {
        const j = src.indexOf(ch, i + 1);
        const e = j < 0 ? n : j + 1;
        w += src.slice(i, e);
        i = e;
      } else if (ch === '"') {
        let j = i + 1;
        while (j < n && src[j] !== '"') j += src[j] === '\\' ? 2 : 1;
        const e = Math.min(n, j + 1);
        w += src.slice(i, e);
        i = e;
      } else if (ch === '$' && src[i + 1] === '(') {
        depth++;
        w += '$(';
        i += 2;
      } else if (depth > 0) {
        if (ch === '(') depth++;
        else if (ch === ')') depth--;
        w += ch;
        i++;
      } else if (/[\s;&|()<>]/.test(ch)) break;
      else {
        w += ch;
        i++;
      }
    }
    if (!w) {
      // 理論上不會發生；保險起見前進一格避免無窮迴圈
      i++;
      continue;
    }
    if (keepNext) {
      keepNext = false;
      if (heredocNext) {
        heredocs.push(w.replace(/^['"]|['"]$/g, ''));
        heredocNext = false;
      }
      out.push(w);
      continue;
    }
    if (blanking) {
      const refs = w.match(/\$\{?[A-Za-z_][A-Za-z0-9_]*\}?|\$[0-9@#?*]/g);
      if (refs) out.push(refs.join(' '));
      continue;
    }
    if (cmdPos) {
      if (COMMAND_PREFIX.has(w) || /^[A-Za-z_][A-Za-z0-9_]*\+?=/.test(w)) {
        out.push(w);
        continue;
      }
      cmdPos = false;
      if (!keepInert && INERT_COMMANDS.has(w)) blanking = true;
    }
    out.push(w);
  }
  return out.join(' ');
}

/** 使用者真的成功執行過符合 re 的指令（不算失敗指令、不算註解、不算 echo／printf 印出來的文字）。 */
export function typed(s: CheckState, re: RegExp): boolean {
  const list = s.okHistory ?? s.history;
  return list.some((h) => re.test(codeView(h)));
}

/** 同一個成功執行的指令（同一筆歷史紀錄）同時符合所有條件（判斷方式同 typed）。 */
export function typedAll(s: CheckState, ...res: RegExp[]): boolean {
  const list = s.okHistory ?? s.history;
  return list.some((h) => {
    const code = codeView(h);
    return res.every((re) => re.test(code));
  });
}

/**
 * 同一筆成功執行的歷史紀錄：code 條件要出現在真正執行的指令裡（同 typed），
 * text 條件可以出現在 echo 印出的文字裡（但仍不算註解）。
 * 用在「寫一道 if，裡面 echo 某句話」這類目標。
 */
export function typedWithText(s: CheckState, code: RegExp[], text: RegExp[]): boolean {
  const list = s.okHistory ?? s.history;
  return list.some((h) => {
    const c = codeView(h);
    const t = codeView(h, true);
    return code.every((re) => re.test(c)) && text.every((re) => re.test(t));
  });
}

// ───── Bash ─────

/** 目前 shell 裡變數的值（沒設定是 undefined）。 */
export function shVar(s: CheckState, name: string): string | undefined {
  const vars = s.world.sh?.vars;
  return vars && Object.prototype.hasOwnProperty.call(vars, name) ? vars[name] : undefined;
}

/** 變數有設定，而且不是空字串。 */
export function varSet(s: CheckState, name: string): boolean {
  return (shVar(s, name) ?? '').trim() !== '';
}

/** 找出某個檔名的檔案內容（不管玩家把它建在哪個資料夾）；有好幾個時取第一個符合 pred 的。 */
export function fileNamed(s: CheckState, name: string, pred: (text: string) => boolean = () => true): string | undefined {
  for (const [p, c] of s.world.fs.files) if ((p.endsWith('/' + name) || p === name) && pred(c)) return c;
  return undefined;
}

export const wroteNamed =
  (name: string) =>
  (e: GameEvent): boolean =>
    e.type === 'write' && e.path.endsWith('/' + name);

export const readNamed =
  (name: string) =>
  (e: GameEvent): boolean =>
    e.type === 'read' && e.path.endsWith('/' + name);

// ───── Git ─────

export function repo(s: CheckState): GitData | null {
  return s.world.git;
}

/** 找出儲存庫裡以 name 結尾的路徑（儲存庫不一定建在預期的資料夾）。 */
function findPath(paths: string[], name: string): string | undefined {
  return paths.find((p) => p === name || p.endsWith('/' + name));
}

/** HEAD 提交裡某個檔案的內容（name 可以只寫檔名）。 */
export function headFile(s: CheckState, name: string): string | undefined {
  const g = s.world.git;
  const id = g && headId(g);
  if (!g || !id) return undefined;
  const tree = g.commits[id].tree;
  const p = findPath(Object.keys(tree), name);
  return p === undefined ? undefined : tree[p];
}

export function indexFile(s: CheckState, name: string): string | undefined {
  const g = s.world.git;
  if (!g) return undefined;
  const p = findPath(Object.keys(g.index), name);
  return p === undefined ? undefined : g.index[p];
}

export function commitCount(s: CheckState): number {
  const g = s.world.git;
  const id = g && headId(g);
  return g && id ? ancestors(g, id).size : 0;
}

/** 從任何分支或 HEAD 走得到的提交裡，有沒有哪個含有這個檔案。 */
export function anyCommitHas(s: CheckState, name: string): boolean {
  const g = s.world.git;
  if (!g) return false;
  const tips = [...Object.values(g.branches)];
  const h = headId(g);
  if (h) tips.push(h);
  const seen = new Set<string>();
  for (const t of tips) for (const id of ancestors(g, t)) seen.add(id);
  return [...seen].some((id) => findPath(Object.keys(g.commits[id].tree), name) !== undefined);
}

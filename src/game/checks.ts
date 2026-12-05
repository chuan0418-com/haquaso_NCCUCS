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

/** 使用者輸入過符合 re 的指令。 */
export function typed(s: CheckState, re: RegExp): boolean {
  return s.history.some((h) => re.test(h));
}

/** 同一個指令（同一筆歷史紀錄）同時符合所有條件。 */
export function typedAll(s: CheckState, ...res: RegExp[]): boolean {
  return s.history.some((h) => res.every((re) => re.test(h)));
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

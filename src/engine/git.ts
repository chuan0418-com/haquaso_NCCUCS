/** 用 JS 模擬的 Git：提交、分支、HEAD、暫存區、合併與重定基底的資料模型。 */
import { merge3 } from './diff';
import { dirname, join } from './path';
import type { Vfs } from './vfs';

export type Tree = Record<string, string>;

export interface Commit {
  id: string;
  parents: string[];
  message: string;
  tree: Tree;
  seq: number;
}

export type Head = { kind: 'branch'; name: string } | { kind: 'detached'; id: string };

export interface MergeState {
  theirs: string;
  label: string;
  message: string;
  conflicts: string[];
}

export interface RebaseState {
  branch: string | null;
  onto: string;
  ontoLabel: string;
  origHead: string;
  todo: string[];
  current: string | null;
  conflicts: string[];
  total: number;
}

/** cherry-pick 或 revert 遇到衝突、等待解決時的狀態 */
export interface PickState {
  kind: 'cherry-pick' | 'revert';
  id: string;
  message: string;
  conflicts: string[];
}

export interface StashEntry {
  base: string;
  work: Tree;
  message: string;
}

export interface BisectState {
  bad: string | null;
  good: string[];
  orig: Head;
  found: string | null;
}

export interface GitData {
  root: string;
  commits: Record<string, Commit>;
  branches: Record<string, string>;
  branchOrder: string[];
  head: Head;
  index: Tree;
  merge: MergeState | null;
  rebase: RebaseState | null;
  pick: PickState | null;
  stash: StashEntry[];
  reflog: Array<{ id: string; msg: string }>;
  bisect: BisectState | null;
  seq: number;
}

export function newRepo(root: string, branch = 'main'): GitData {
  return {
    root,
    commits: {},
    branches: {},
    branchOrder: [branch],
    head: { kind: 'branch', name: branch },
    index: {},
    merge: null,
    rebase: null,
    pick: null,
    stash: [],
    reflog: [],
    bisect: null,
    seq: 0,
  };
}

/** 目前等待解決的衝突檔案（合併、重定基底、cherry-pick、revert）。 */
export function pendingConflicts(g: GitData): string[] {
  return g.merge?.conflicts ?? g.rebase?.conflicts ?? g.pick?.conflicts ?? [];
}

export function logHead(g: GitData, msg: string): void {
  const id = headId(g);
  if (id) g.reflog.push({ id, msg });
}

function hash(str: string): string {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (h2 >>> 0).toString(16).padStart(8, '0') + (h1 >>> 0).toString(16).padStart(8, '0');
}

export function createCommit(g: GitData, parents: string[], message: string, tree: Tree): Commit {
  const seq = ++g.seq;
  let salt = 0;
  let id = '';
  do {
    id = hash(`${parents.join(',')}|${message}|${JSON.stringify(tree)}|${seq}|${salt++}`).slice(0, 7);
  } while (g.commits[id] || /^\d+$/.test(id));
  const c: Commit = { id, parents, message, tree: { ...tree }, seq };
  g.commits[id] = c;
  return c;
}

export function headId(g: GitData): string | null {
  if (g.head.kind === 'detached') return g.head.id;
  return g.branches[g.head.name] ?? null;
}

export function currentBranch(g: GitData): string | null {
  return g.head.kind === 'branch' ? g.head.name : null;
}

export function treeOf(g: GitData, id: string | null): Tree {
  return id ? g.commits[id].tree : {};
}

/** HEAD 往前移到新的提交（在分支上就移動分支）。 */
export function advanceHead(g: GitData, id: string): void {
  if (g.head.kind === 'branch') {
    g.branches[g.head.name] = id;
    if (!g.branchOrder.includes(g.head.name)) g.branchOrder.push(g.head.name);
  } else g.head = { kind: 'detached', id };
}

export function ancestors(g: GitData, id: string): Set<string> {
  const seen = new Set<string>();
  const stack = [id];
  while (stack.length) {
    const cur = stack.pop()!;
    if (seen.has(cur) || !g.commits[cur]) continue;
    seen.add(cur);
    stack.push(...g.commits[cur].parents);
  }
  return seen;
}

/** a 是不是 b 的祖先（或就是 b）。 */
export function isAncestor(g: GitData, a: string, b: string): boolean {
  return ancestors(g, b).has(a);
}

export function mergeBase(g: GitData, a: string, b: string): string | null {
  const aa = ancestors(g, a);
  let best: Commit | null = null;
  for (const id of ancestors(g, b)) {
    if (!aa.has(id)) continue;
    const c = g.commits[id];
    if (!best || c.seq > best.seq) best = c;
  }
  return best ? best.id : null;
}

/** 解析 HEAD、HEAD@{N}、分支名稱、提交編號（至少 4 碼），以及 ~N、^N 後綴。 */
export function resolveRef(g: GitData, ref: string): string | null {
  const m = /^(.*?)((?:[~^]\d*)*)$/.exec(ref);
  if (!m || !m[1]) return null;
  const name = m[1];
  let id: string | null = null;
  const reflogMatch = /^(?:HEAD|@)@\{(\d+)\}$/.exec(name);
  if (reflogMatch) {
    const idx = Number(reflogMatch[1]);
    const entry = g.reflog[g.reflog.length - 1 - idx];
    id = entry ? entry.id : null;
  } else if (name === 'HEAD' || name === '@') id = headId(g);
  else if (g.branches[name]) id = g.branches[name];
  else if (/^[0-9a-f]{4,40}$/i.test(name)) {
    const hits = Object.keys(g.commits).filter((c) => c.startsWith(name.toLowerCase()));
    if (hits.length === 1) id = hits[0];
  }
  if (!id) return null;
  const suffix = m[2];
  const re = /([~^])(\d*)/g;
  let s: RegExpExecArray | null;
  while ((s = re.exec(suffix))) {
    const n = s[2] === '' ? 1 : Number(s[2]);
    if (s[1] === '~') {
      for (let i = 0; i < n; i++) {
        const p: string | undefined = g.commits[id!]?.parents[0];
        if (!p) return null;
        id = p;
      }
    } else {
      if (n === 0) continue;
      const p: string | undefined = g.commits[id!]?.parents[n - 1];
      if (!p) return null;
      id = p;
    }
  }
  return id;
}

/** 某個提交上的分支名稱。 */
export function branchesAt(g: GitData, id: string): string[] {
  return g.branchOrder.filter((b) => g.branches[b] === id);
}

export function workTree(fs: Vfs, g: GitData): Tree {
  return fs.snapshot(g.root);
}

export interface StatusInfo {
  staged: Array<{ path: string; kind: 'new' | 'modified' | 'deleted' }>;
  unstaged: Array<{ path: string; kind: 'modified' | 'deleted' }>;
  untracked: string[];
  conflicts: string[];
}

export function getStatus(fs: Vfs, g: GitData): StatusInfo {
  const head = treeOf(g, headId(g));
  const work = workTree(fs, g);
  const conflicts = new Set(pendingConflicts(g));
  const info: StatusInfo = { staged: [], unstaged: [], untracked: [], conflicts: [...conflicts].sort() };
  const paths = [...new Set([...Object.keys(head), ...Object.keys(g.index), ...Object.keys(work)])].sort();
  for (const p of paths) {
    if (conflicts.has(p)) continue;
    const h = head[p];
    const i = g.index[p];
    const w = work[p];
    if (i !== h) {
      if (h === undefined) info.staged.push({ path: p, kind: 'new' });
      else if (i === undefined) info.staged.push({ path: p, kind: 'deleted' });
      else info.staged.push({ path: p, kind: 'modified' });
    }
    if (i === undefined) {
      if (w !== undefined) info.untracked.push(p);
    } else if (w === undefined) info.unstaged.push({ path: p, kind: 'deleted' });
    else if (w !== i) info.unstaged.push({ path: p, kind: 'modified' });
  }
  return info;
}

export function isClean(fs: Vfs, g: GitData): boolean {
  const s = getStatus(fs, g);
  return !s.staged.length && !s.unstaged.length && !s.conflicts.length;
}

/** 切換到 to 這棵樹之前，找出會被覆蓋的本機修改。 */
export function checkoutBlockers(fs: Vfs, g: GitData, to: Tree): { overwritten: string[]; untracked: string[] } {
  const from = treeOf(g, headId(g));
  const work = workTree(fs, g);
  const overwritten: string[] = [];
  const untracked: string[] = [];
  const paths = new Set([...Object.keys(from), ...Object.keys(g.index), ...Object.keys(work)]);
  for (const p of [...paths].sort()) {
    const changed = work[p] !== from[p] || g.index[p] !== from[p];
    if (!changed || to[p] === from[p]) continue;
    if (!(p in from) && !(p in g.index)) {
      if (p in to) untracked.push(p);
    } else overwritten.push(p);
  }
  return { overwritten, untracked };
}

/** 把工作目錄和暫存區從 from 換成 to，保留 keep 裡的本機修改。 */
export function switchTree(fs: Vfs, g: GitData, from: Tree, to: Tree, keep: Set<string> = new Set()): void {
  for (const p of Object.keys(from)) {
    if (p in to || keep.has(p)) continue;
    const abs = join(g.root, p);
    fs.remove(abs);
    fs.pruneEmptyDirs(dirname(abs), g.root);
    delete g.index[p];
  }
  for (const [p, c] of Object.entries(to)) {
    if (keep.has(p)) continue;
    fs.write(join(g.root, p), c);
    g.index[p] = c;
  }
}

/** 有本機修改（含已暫存）的路徑。 */
export function locallyChanged(fs: Vfs, g: GitData): Set<string> {
  const from = treeOf(g, headId(g));
  const work = workTree(fs, g);
  const out = new Set<string>();
  for (const p of new Set([...Object.keys(from), ...Object.keys(g.index), ...Object.keys(work)])) {
    if (work[p] !== from[p] || g.index[p] !== from[p]) out.add(p);
  }
  return out;
}

export interface TreeMerge {
  tree: Tree;
  conflicts: string[];
  /** 有衝突的檔案，內容含衝突標記 */
  conflictContent: Tree;
}

export function mergeTrees(base: Tree, ours: Tree, theirs: Tree, oursLabel: string, theirsLabel: string): TreeMerge {
  const result: TreeMerge = { tree: {}, conflicts: [], conflictContent: {} };
  const paths = new Set([...Object.keys(base), ...Object.keys(ours), ...Object.keys(theirs)]);
  for (const p of [...paths].sort()) {
    const b = base[p];
    const o = ours[p];
    const t = theirs[p];
    let merged: string | undefined;
    if (o === t) merged = o;
    else if (o === b) merged = t;
    else if (t === b) merged = o;
    else {
      const m = merge3(b ?? '', o ?? '', t ?? '', oursLabel, theirsLabel);
      if (m.conflict || o === undefined || t === undefined) {
        result.conflicts.push(p);
        result.conflictContent[p] = m.conflict ? m.content : (o ?? t ?? '');
        if (o !== undefined) result.tree[p] = o;
        continue;
      }
      merged = m.content;
    }
    if (merged !== undefined) result.tree[p] = merged;
  }
  return result;
}

/** 在 head 有、在 base 沒有的提交（不含合併提交），由舊到新。 */
export function commitsToReplay(g: GitData, head: string, upstream: string): string[] {
  const exclude = ancestors(g, upstream);
  return [...ancestors(g, head)]
    .filter((id) => !exclude.has(id) && g.commits[id].parents.length <= 1)
    .sort((a, b) => g.commits[a].seq - g.commits[b].seq);
}

export function isValidBranchName(name: string): boolean {
  return (
    /^[A-Za-z0-9._/\-一-鿿]+$/.test(name) &&
    !name.startsWith('-') &&
    !name.startsWith('.') &&
    !name.endsWith('/') &&
    !name.endsWith('.lock') &&
    !name.includes('..') &&
    !name.includes('//') &&
    name !== 'HEAD'
  );
}

export function cloneGit(g: GitData): GitData {
  return JSON.parse(JSON.stringify(g)) as GitData;
}

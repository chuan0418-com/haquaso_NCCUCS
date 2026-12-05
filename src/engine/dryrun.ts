/**
 * 危險指令預演室：在世界的「複本」裡執行指令，原本的世界完全不動，
 * 再比較執行前後的檔案、權限、Git 分支與提交，告訴你這行指令真正會造成什麼後果。
 */
import { explainCommand, type ExplainWarning, type Risk } from './cmdexplain';
import { countChanges } from './diff';
import { ancestors, currentBranch, headId, type GitData } from './git';
import { runLine } from './shell';
import type { OutLine, World } from './types';

export type FsChangeKind = 'added' | 'removed' | 'modified' | 'mode';

export interface FsChange {
  path: string;
  kind: FsChangeKind;
  isDir: boolean;
  /** 修改：增加／刪除幾行 */
  added?: number;
  removed?: number;
  /** 權限變化：舊／新（八進位字串） */
  modeBefore?: string;
  modeAfter?: string;
}

export type GitChangeKind = 'repo-created' | 'head-moved' | 'branch-created' | 'branch-deleted' | 'branch-moved' | 'commit-added' | 'commit-lost' | 'stash' | 'state';

export interface GitChange {
  kind: GitChangeKind;
  text: string;
  level: Risk;
}

export interface CommitRow {
  id: string;
  message: string;
  /** 指在這個提交上的分支 */
  refs: string[];
  /** 執行前有、執行後不在任何分支上（前）／這次新增（後） */
  mark?: 'lost' | 'new';
}

export interface DryRunResult {
  lines: OutLine[];
  ok: boolean;
  /** 指令還沒打完（例如 if 沒有 fi） */
  incomplete: boolean;
  fs: FsChange[];
  git: GitChange[];
  cwdBefore: string;
  cwdAfter: string;
  /** 執行前後的提交清單（從所有分支與 HEAD 可達，新的在上面） */
  commitsBefore: CommitRow[];
  commitsAfter: CommitRow[];
  warnings: ExplainWarning[];
  risk: Risk;
  /** 預演中需要回答的問題（rm -i）一律當作回答「n」 */
  notes: string[];
  after: World;
}

/** 深拷貝整個世界（檔案系統用 Vfs.clone，其餘用 JSON）。 */
export function cloneWorld(w: World): World {
  const { fs, ...rest } = w;
  const copy = JSON.parse(JSON.stringify(rest)) as Omit<World, 'fs'>;
  return { ...copy, fs: fs.clone() };
}

const isGitInternal = (p: string) => /(^|\/)\.git(\/|$)/.test(p);

function modeStr(m: number | undefined): string {
  return m === undefined ? '' : m.toString(8).padStart(3, '0');
}

/** 比較兩個世界的檔案系統。 */
export function diffFs(before: World, after: World): FsChange[] {
  const a = before.fs;
  const b = after.fs;
  const out: FsChange[] = [];
  const allDirs = new Set([...a.dirs, ...b.dirs]);
  for (const d of allDirs) {
    if (d === '/' || isGitInternal(d)) continue;
    const ina = a.dirs.has(d);
    const inb = b.dirs.has(d);
    if (ina && !inb) out.push({ path: d, kind: 'removed', isDir: true });
    else if (!ina && inb) out.push({ path: d, kind: 'added', isDir: true });
  }
  const allFiles = new Set([...a.files.keys(), ...b.files.keys(), ...a.symlinks.keys(), ...b.symlinks.keys()]);
  for (const f of allFiles) {
    if (isGitInternal(f)) continue;
    const ca = a.files.get(f) ?? (a.symlinks.has(f) ? `→ ${a.symlinks.get(f)}` : undefined);
    const cb = b.files.get(f) ?? (b.symlinks.has(f) ? `→ ${b.symlinks.get(f)}` : undefined);
    if (ca !== undefined && cb === undefined) out.push({ path: f, kind: 'removed', isDir: false });
    else if (ca === undefined && cb !== undefined) out.push({ path: f, kind: 'added', isDir: false });
    else if (ca !== undefined && cb !== undefined && ca !== cb) {
      const { added, removed } = countChanges(ca, cb);
      out.push({ path: f, kind: 'modified', isDir: false, added, removed });
    }
  }
  for (const p of new Set([...a.modes.keys(), ...b.modes.keys()])) {
    if (isGitInternal(p) || !a.exists(p) || !b.exists(p)) continue;
    const ma = a.mode(p);
    const mb = b.mode(p);
    if (ma !== mb) out.push({ path: p, kind: 'mode', isDir: b.isDir(p), modeBefore: modeStr(ma), modeAfter: modeStr(mb) });
  }
  // 刪除整個資料夾時，裡面的東西不用一個一個列（只留最上層那個資料夾，另外記數量）
  const removedDirs = out.filter((c) => c.kind === 'removed' && c.isDir).map((c) => c.path);
  const addedDirs = out.filter((c) => c.kind === 'added' && c.isDir).map((c) => c.path);
  const coveredBy = (p: string, dirs: string[]) => dirs.some((d) => d !== p && p.startsWith(d + '/'));
  return out
    .filter((c) => !(c.kind === 'removed' && coveredBy(c.path, removedDirs)) && !(c.kind === 'added' && coveredBy(c.path, addedDirs)))
    .sort((x, y) => (x.path < y.path ? -1 : x.path > y.path ? 1 : 0));
}

/** 被整個刪掉的資料夾裡原本有幾個檔案。 */
export function removedCount(before: World, dir: string): number {
  let n = 0;
  for (const f of before.fs.files.keys()) if (f.startsWith(dir + '/') && !isGitInternal(f)) n++;
  return n;
}

function reachable(g: GitData): Set<string> {
  const set = new Set<string>();
  const heads = [...Object.values(g.branches)];
  const h = headId(g);
  if (h) heads.push(h);
  for (const id of heads) for (const x of ancestors(g, id)) set.add(x);
  return set;
}

function commitRows(g: GitData | null, other: GitData | null, side: 'before' | 'after', limit = 10): CommitRow[] {
  if (!g) return [];
  const mine = reachable(g);
  const theirs = other ? reachable(other) : new Set<string>();
  const rows = [...mine]
    .map((id) => g.commits[id])
    .filter(Boolean)
    .sort((x, y) => y.seq - x.seq)
    .slice(0, limit)
    .map((c) => {
      const refs = Object.entries(g.branches)
        .filter(([, id]) => id === c.id)
        .map(([b]) => b);
      if (g.head.kind === 'detached' && g.head.id === c.id) refs.unshift('HEAD');
      else if (g.head.kind === 'branch') {
        const hb = g.head.name;
        const i = refs.indexOf(hb);
        if (i >= 0) refs[i] = `HEAD → ${hb}`;
      }
      const row: CommitRow = { id: c.id, message: c.message.split('\n')[0], refs };
      if (!theirs.has(c.id)) row.mark = side === 'before' ? 'lost' : 'new';
      return row;
    });
  return rows;
}

const short = (id: string | null | undefined) => (id ? id.slice(0, 7) : '（無）');

/** 比較兩個世界的 Git 狀態。 */
export function diffGit(before: World, after: World): GitChange[] {
  const a = before.git;
  const b = after.git;
  const out: GitChange[] = [];
  if (!a && !b) return out;
  if (!a && b) {
    out.push({ kind: 'repo-created', text: `建立了新的 Git 倉庫（${b.root}）`, level: 'safe' });
    for (const c of Object.values(b.commits)) out.push({ kind: 'commit-added', text: `新增提交 ${short(c.id)}「${c.message.split('\n')[0]}」`, level: 'safe' });
    return out;
  }
  if (a && !b) {
    out.push({ kind: 'state', text: '整個 Git 倉庫（.git）被刪除了：所有提交紀錄、分支、reflog 全部消失', level: 'danger' });
    return out;
  }
  const ga = a as GitData;
  const gb = b as GitData;
  const ha = headId(ga);
  const hb = headId(gb);
  const ba = currentBranch(ga);
  const bb = currentBranch(gb);
  if (ba !== bb) out.push({ kind: 'head-moved', text: `目前分支：${ba ?? `（分離 HEAD ${short(ha)}）`} → ${bb ?? `（分離 HEAD ${short(hb)}）`}`, level: bb === null ? 'caution' : 'safe' });
  for (const [name, id] of Object.entries(gb.branches)) {
    if (!(name in ga.branches)) out.push({ kind: 'branch-created', text: `新分支 ${name}（指向 ${short(id)}）`, level: 'safe' });
    else if (ga.branches[name] !== id) {
      const old = ga.branches[name];
      const forward = ancestors(gb, id).has(old);
      out.push({
        kind: 'branch-moved',
        text: `分支 ${name}：${short(old)} → ${short(id)}${forward ? '（往前）' : '（往回或改寫歷史）'}`,
        level: forward ? 'safe' : 'caution',
      });
    }
  }
  for (const name of Object.keys(ga.branches)) {
    if (!(name in gb.branches)) out.push({ kind: 'branch-deleted', text: `刪除分支 ${name}（原本指向 ${short(ga.branches[name])}）`, level: 'caution' });
  }
  const ra = reachable(ga);
  const rb = reachable(gb);
  const added = Object.values(gb.commits).filter((c) => !(c.id in ga.commits)).sort((x, y) => x.seq - y.seq);
  for (const c of added) out.push({ kind: 'commit-added', text: `新增提交 ${short(c.id)}「${c.message.split('\n')[0]}」`, level: 'safe' });
  const lost = [...ra].filter((id) => !rb.has(id)).map((id) => ga.commits[id]).filter(Boolean).sort((x, y) => x.seq - y.seq);
  for (const c of lost) {
    out.push({ kind: 'commit-lost', text: `提交 ${short(c.id)}「${c.message.split('\n')[0]}」不在任何分支上了，只能用 git reflog 找回`, level: 'danger' });
  }
  if (gb.stash.length > ga.stash.length) out.push({ kind: 'stash', text: `收起了 ${gb.stash.length - ga.stash.length} 筆修改到 stash`, level: 'safe' });
  if (gb.stash.length < ga.stash.length) out.push({ kind: 'stash', text: `從 stash 拿出或丟掉了 ${ga.stash.length - gb.stash.length} 筆修改`, level: 'safe' });
  if (!ga.merge && gb.merge) out.push({ kind: 'state', text: '合併中斷在衝突狀態：要解完衝突再 commit，或 git merge --abort', level: 'caution' });
  if (!ga.rebase && gb.rebase) out.push({ kind: 'state', text: 'rebase 中斷在衝突狀態：要解完衝突再 git rebase --continue，或 --abort', level: 'caution' });
  const ia = JSON.stringify(ga.index);
  const ib = JSON.stringify(gb.index);
  if (ia !== ib && !added.length) out.push({ kind: 'state', text: '暫存區（git add 過的內容）有變動', level: 'safe' });
  return out;
}

/** 在 base 的複本裡執行 script（可以多行），回報差異。base 不會被修改。 */
export function dryRun(base: World, script: string): DryRunResult {
  const before = cloneWorld(base);
  before.pendingRm = undefined;
  const after = cloneWorld(before);
  const notes: string[] = [];
  const lines: OutLine[] = [];
  let ok = true;
  let incomplete = false;
  const text = script.replace(/\r\n?/g, '\n').trim();
  if (text) {
    let res;
    try {
      res = runLine(after, text);
    } catch (e) {
      res = { lines: [{ text: `（執行時出錯：${e instanceof Error ? e.message : String(e)}）`, kind: 'err' as const }], ok: false, events: [], effects: {} };
    }
    lines.push(...res.lines);
    ok = res.ok;
    if ('incomplete' in res && res.incomplete) {
      incomplete = true;
      ok = false;
    }
    let guard = 0;
    while (after.pendingRm?.queue.length && guard++ < 200) {
      const r = runLine(after, 'n');
      lines.push(...r.lines);
      if (!notes.length) notes.push('rm 詢問「要刪除嗎？」時，預演室一律當作回答 n（不刪）');
    }
  }
  const ex = explainCommand(text);
  return {
    lines,
    ok,
    incomplete,
    fs: diffFs(before, after),
    git: diffGit(before, after),
    cwdBefore: before.cwd,
    cwdAfter: after.cwd,
    commitsBefore: commitRows(before.git, after.git, 'before'),
    commitsAfter: commitRows(after.git, before.git, 'after'),
    warnings: ex.warnings,
    risk: ex.risk,
    notes,
    after,
  };
}

/** git 指令：解析參數、操作 git.ts 的資料模型，依語系輸出診斷。 */
import { engineText, isEngineEnglish } from './language';
import { countChanges, diffLines, hasConflictMarkers } from './diff';
import { GIT_SUBCOMMANDS, suggest } from './docs';
import {
  advanceHead,
  ancestors,
  branchesAt,
  checkoutBlockers,
  commitsToReplay,
  createCommit,
  currentBranch,
  getStatus,
  headId,
  isAncestor,
  isValidBranchName,
  locallyChanged,
  logHead,
  mergeBase,
  mergeTrees,
  newRepo,
  pendingConflicts,
  resolveRef,
  switchTree,
  treeOf,
  workTree,
  type Commit,
  type GitData,
  type Head,
  type Tree,
} from './git';
import { isIgnored, parseIgnore } from './ignore';
import { dirname, displayPath, isInside, join, relativePath, relativeTo, resolvePath } from './path';
import { isProtectedFor, protectMessage } from './protect';
import type { Ctx, LineKind, OutLine, World } from './types';
import { line, segs } from './types';

const short = (id: string) => id.slice(0, 7);
const firstLine = (msg: string) => msg.split('\n')[0];

function out(ctx: Ctx, text: string, kind?: LineKind): void {
  ctx.out.push(line(text, kind));
}

function fail(ctx: Ctx, text: string, code = 128): number {
  for (const t of text.split('\n')) ctx.err.push(line(t, 'err'));
  return code;
}

function hint(ctx: Ctx, text: string): void {
  ctx.err.push(line(text, 'hint'));
}

function toRel(ctx: Ctx, g: GitData, p: string): string | null {
  const abs = resolvePath(ctx.world.cwd, p);
  if (!isInside(abs, g.root)) return null;
  return relativeTo(g.root, abs);
}

function shown(ctx: Ctx, g: GitData, rel: string): string {
  return relativePath(ctx.world.cwd, join(g.root, rel));
}

function under(rel: string, spec: string): boolean {
  return spec === '' || rel === spec || rel.startsWith(spec + '/');
}

function ignoreRules(ctx: Ctx, g: GitData) {
  return parseIgnore(ctx.world.fs.read(join(g.root, '.gitignore')) ?? '');
}

function displayStashMessage(message: string): string {
  // Translate only the generated prefix and keep the stored message intact.
  return isEngineEnglish() ? message.replace(/^(On |WIP on )分離 HEAD (?=[0-9a-f]+:)/, '$1detached HEAD ') : message;
}

function headLabel(g: GitData, english = isEngineEnglish()): string {
  const b = currentBranch(g);
  return b ?? (english ? `detached HEAD ${short(headId(g) ?? '')}` : `分離 HEAD ${short(headId(g) ?? '')}`);
}

/** 檔案變動統計，像 git 的 diffstat。 */
function diffStat(from: Tree, to: Tree, ctx: Ctx, g: GitData): void {
  const paths = [...new Set([...Object.keys(from), ...Object.keys(to)])].sort();
  let files = 0;
  let add = 0;
  let del = 0;
  for (const p of paths) {
    if (from[p] === to[p]) continue;
    files++;
    const c = countChanges(from[p] ?? '', to[p] ?? '');
    add += c.added;
    del += c.removed;
    const tag = from[p] === undefined ? engineText('（新檔案）', " (new file)") : to[p] === undefined ? engineText('（刪除）', " (deleted)") : '';
    ctx.out.push(segs({ text: ` ${shown(ctx, g, p)} ` }, { text: `| `, cls: 'dim' }, { text: '+'.repeat(Math.min(c.added, 12)), cls: 'ok' }, { text: '-'.repeat(Math.min(c.removed, 12)), cls: 'err' }, { text: tag ? ' ' + tag : '', cls: 'dim' }));
  }
  if (files) out(ctx, (isEngineEnglish() ? ` ${files} file(s) changed, ${add} insertion(s)(+), ${del} deletion(s)(-)` : ` ${files} 個檔案變更，${add} 行新增(+)，${del} 行刪除(-)`));
}

function commitLine(ctx: Ctx, g: GitData, c: Commit, from: Tree): void {
  const root = c.parents.length === 0 ? engineText('（根提交） ', "(root commit) ") : '';
  ctx.out.push(segs({ text: `[${headLabel(g)} ${root}` }, { text: short(c.id), cls: 'hash' }, { text: `] ${firstLine(c.message)}` }));
  diffStat(from, c.tree, ctx, g);
}

/** 丟掉追蹤中檔案的本機修改，讓工作目錄和暫存區都變成 target。 */
function hardReset(ctx: Ctx, g: GitData, target: Tree): void {
  const { fs } = ctx.world;
  const head = treeOf(g, headId(g));
  const conflicts = [g.merge, g.rebase, g.pick].flatMap((st) => st?.conflicts ?? []);
  for (const p of new Set([...Object.keys(head), ...Object.keys(g.index), ...conflicts])) {
    if (p in target) continue;
    const abs = join(g.root, p);
    fs.remove(abs);
    fs.pruneEmptyDirs(dirname(abs), g.root);
    delete g.index[p];
  }
  for (const [p, c] of Object.entries(target)) {
    fs.write(join(g.root, p), c);
    g.index[p] = c;
  }
}

function trackedChanges(ctx: Ctx, g: GitData): boolean {
  const s = getStatus(ctx.world.fs, g);
  return s.staged.length > 0 || s.unstaged.length > 0;
}

function busy(ctx: Ctx, g: GitData): boolean {
  if (g.merge) return fail(ctx, engineText('error: 你正在合併中。請先完成（git commit）或放棄（git merge --abort）。', "error: A merge is in progress. Finish with git commit or cancel with git merge --abort."), 1) > 0;
  if (g.rebase) return fail(ctx, engineText('error: 你正在重定基底中。請先完成（git rebase --continue）或放棄（git rebase --abort）。', "error: A rebase is in progress. Run git rebase --continue or git rebase --abort."), 1) > 0;
  if (g.pick) return fail(ctx, (isEngineEnglish() ? `error: A ${g.pick.kind} is in progress. Run git ${g.pick.kind} --continue or git ${g.pick.kind} --abort.` : `error: 你正在 ${g.pick.kind} 中。請先完成（git ${g.pick.kind} --continue）或放棄（git ${g.pick.kind} --abort）。`), 1) > 0;
  return false;
}

function writeConflicts(ctx: Ctx, g: GitData, merged: { tree: Tree; conflicts: string[]; conflictContent: Tree }, from: Tree): void {
  const { fs } = ctx.world;
  switchTree(fs, g, from, merged.tree);
  for (const p of merged.conflicts) fs.write(join(g.root, p), merged.conflictContent[p]);
  for (const p of merged.conflicts) {
    out(ctx, (isEngineEnglish() ? `Auto-merging ${shown(ctx, g, p)}` : `自動合併 ${shown(ctx, g, p)}`));
    ctx.out.push(line((isEngineEnglish() ? `CONFLICT (content): Merge conflict in ${shown(ctx, g, p)}` : `衝突（內容）：${shown(ctx, g, p)} 有合併衝突`), 'warn'));
  }
}

type Sub = (g: GitData, ctx: Ctx, args: string[]) => number;

const SUBS: Record<string, Sub> = {
  status(g, ctx, args) {
    const { fs } = ctx.world;
    const st = getStatus(fs, g);
    const rules = ignoreRules(ctx, g);
    const untracked = st.untracked.filter((p) => !isIgnored(rules, p));
    if (args.includes('-s') || args.includes('--short')) {
      const rows = new Map<string, [string, string]>();
      const code = { new: 'A', modified: 'M', deleted: 'D' } as const;
      for (const s of st.staged) rows.set(s.path, [code[s.kind], ' ']);
      for (const u of st.unstaged) {
        const r = rows.get(u.path) ?? [' ', ' '];
        r[1] = u.kind === 'deleted' ? 'D' : 'M';
        rows.set(u.path, r);
      }
      for (const c of st.conflicts) rows.set(c, ['U', 'U']);
      for (const [p, [x, y]] of [...rows].sort(([a], [b]) => (a < b ? -1 : 1))) ctx.out.push(segs({ text: x, cls: 'ok' }, { text: y, cls: 'err' }, { text: ' ' + shown(ctx, g, p) }));
      for (const p of untracked) ctx.out.push(segs({ text: '??', cls: 'err' }, { text: ' ' + shown(ctx, g, p) }));
      return 0;
    }
    const branch = currentBranch(g);
    if (g.rebase) out(ctx, (isEngineEnglish() ? `Rebasing ${g.rebase.branch ?? short(g.rebase.origHead)} onto ${g.rebase.ontoLabel}` : `正在重定基底：把 ${g.rebase.branch ?? short(g.rebase.origHead)} 搬到 ${g.rebase.ontoLabel} 上面`));
    else if (branch) out(ctx, (isEngineEnglish() ? `On branch ${branch}` : `位於分支 ${branch}`));
    else out(ctx, (isEngineEnglish() ? `HEAD detached at ${short(headId(g) ?? '')}` : `HEAD 分離於 ${short(headId(g) ?? '')}`));
    if (g.bisect) out(ctx, engineText('正在用二分搜尋（git bisect）找壞掉的提交', "A bisect is in progress to find the first bad commit"), 'info');
    if (!headId(g)) {
      out(ctx, '');
      out(ctx, engineText('還沒有任何提交', "No commits yet"));
    }
    if (st.conflicts.length) {
      out(ctx, '');
      if (g.merge) {
        out(ctx, engineText('你有尚未合併的路徑。', "You have unmerged paths."));
        out(ctx, engineText('  （修正衝突後用 "git add <檔案>" 標記為已解決，再執行 "git commit"）', "  (fix conflicts and run \"git add <file>\", then \"git commit\")"), 'dim');
        out(ctx, engineText('  （使用 "git merge --abort" 放棄這次合併）', "  (use \"git merge --abort\" to abort the merge)"), 'dim');
      } else if (g.rebase) out(ctx, engineText('  （修正衝突後用 "git add <檔案>"，再執行 "git rebase --continue"）', "  (fix conflicts and run \"git add <file>\", then \"git rebase --continue\")"), 'dim');
      else if (g.pick) out(ctx, (isEngineEnglish() ? `  (fix conflicts and run "git add <file>", then "git ${g.pick.kind} --continue")` : `  （修正衝突後用 "git add <檔案>"，再執行 "git ${g.pick.kind} --continue"）`), 'dim');
    } else if (g.merge) {
      out(ctx, '');
      out(ctx, engineText('所有衝突都解決了，但你還在合併中。', "All conflicts fixed but you are still merging."));
      out(ctx, engineText('  （使用 "git commit" 完成合併）', "  (use \"git commit\" to conclude the merge)"), 'dim');
    }
    const label = { new: engineText('新檔案：', "new file: "), modified: engineText('修改：  ', "modified:   "), deleted: engineText('刪除：  ', "deleted:   ") } as const;
    if (st.staged.length) {
      out(ctx, '');
      out(ctx, engineText('要提交的變更：', "Changes to be committed:"));
      out(ctx, engineText('  （使用 "git restore --staged <檔案>..." 取消暫存）', "  (use \"git restore --staged <file>...\" to unstage)"), 'dim');
      for (const s of st.staged) out(ctx, `\t${label[s.kind]}  ${shown(ctx, g, s.path)}`, 'add');
    }
    if (st.conflicts.length) {
      out(ctx, '');
      out(ctx, engineText('未合併的路徑：', "Unmerged paths:"));
      out(ctx, engineText('  （使用 "git add <檔案>..." 標記為已解決）', "  (use \"git add <file>...\" to mark resolution)"), 'dim');
      for (const c of st.conflicts) out(ctx, (isEngineEnglish() ? `	both modified:  ${shown(ctx, g, c)}` : `\t雙方修改：  ${shown(ctx, g, c)}`), 'del');
    }
    if (st.unstaged.length) {
      out(ctx, '');
      out(ctx, engineText('尚未暫存的變更：', "Changes not staged for commit:"));
      out(ctx, engineText('  （使用 "git add <檔案>..." 更新要提交的內容）', "  (use \"git add <file>...\" to update what will be committed)"), 'dim');
      out(ctx, engineText('  （使用 "git restore <檔案>..." 捨棄工作目錄的修改）', "  (use \"git restore <file>...\" to discard changes in the working directory)"), 'dim');
      for (const u of st.unstaged) out(ctx, `\t${label[u.kind]}  ${shown(ctx, g, u.path)}`, 'del');
    }
    if (untracked.length) {
      out(ctx, '');
      out(ctx, engineText('未追蹤的檔案：', "Untracked files:"));
      out(ctx, engineText('  （使用 "git add <檔案>..." 把它們加入要提交的內容）', "  (use \"git add <file>...\" to include in what will be committed)"), 'dim');
      for (const p of untracked) out(ctx, `\t${shown(ctx, g, p)}`, 'del');
    }
    if (!st.staged.length && !st.conflicts.length) {
      out(ctx, '');
      if (st.unstaged.length) out(ctx, engineText('沒有加入任何變更到提交（使用 "git add" 和／或 "git commit -a"）', "no changes added to commit (use \"git add\" and/or \"git commit -a\")"));
      else if (untracked.length) out(ctx, engineText('沒有加入任何東西到提交，但是有未追蹤的檔案（使用 "git add" 開始追蹤）', "nothing added to commit but untracked files present (use \"git add\" to track)"));
      else out(ctx, engineText('沒有要提交的變更，工作目錄是乾淨的', "nothing to commit, working tree clean"));
    }
    return 0;
  },

  add(g, ctx, args) {
    const { fs } = ctx.world;
    let all = false;
    let force = false;
    let update = false;
    const specs: string[] = [];
    for (const a of args) {
      if (a === '-A' || a === '--all') all = true;
      else if (a === '-f' || a === '--force') force = true;
      else if (a === '-u' || a === '--update') update = true;
      else if (a.startsWith('-') && a !== '-') return fail(ctx, (isEngineEnglish() ? `error: Unsupported option '${a}'` : `error: 不支援的選項 '${a}'`), 129);
      else specs.push(a);
    }
    if (!specs.length && !all && !update) {
      return fail(ctx, engineText('沒有指定檔案，什麼都沒有加入。\n提示：要加入全部，可以用 git add .（點代表目前的資料夾）', "Nothing specified, nothing added.\nHint: Use git add . to stage changes in the current directory."), 1);
    }
    const work = workTree(fs, g);
    const rules = ignoreRules(ctx, g);
    const candidates = [...new Set([...Object.keys(work), ...Object.keys(g.index)])].sort();
    const targets = new Set<string>();
    const ignoredHits: string[] = [];
    let code = 0;
    const consider = (p: string, explicit: boolean) => {
      if (!(p in g.index) && isIgnored(rules, p) && !force) {
        if (explicit) ignoredHits.push(p);
        return;
      }
      if (update && !(p in g.index)) return;
      targets.add(p);
    };
    if (all || (update && !specs.length)) for (const p of candidates) consider(p, false);
    for (const spec of specs) {
      const r = toRel(ctx, g, spec);
      if (r === null) {
        code = fail(ctx, (isEngineEnglish() ? `fatal: ${spec}: outside repository ${displayPath(g.root)}` : `fatal: ${spec}：在儲存庫 ${displayPath(g.root)} 外面`));
        continue;
      }
      const hits = candidates.filter((p) => under(p, r));
      if (!hits.length) {
        code = fail(ctx, (isEngineEnglish() ? `fatal: pathspec '${spec}' did not match any files` : `fatal: 路徑規格 '${spec}' 沒有符合任何檔案`));
        continue;
      }
      for (const p of hits) consider(p, p === r);
    }
    const added: string[] = [];
    const resolved: string[] = [];
    for (const p of targets) {
      if (p in work) {
        if (g.index[p] !== work[p]) added.push(p);
        g.index[p] = work[p];
        if (hasConflictMarkers(work[p])) hint(ctx, (isEngineEnglish() ? `Warning: ${shown(ctx, g, p)} still contains <<<<<<< or >>>>>>> conflict markers. Check the resolution.` : `注意：${shown(ctx, g, p)} 裡面還有 <<<<<<< 或 >>>>>>> 衝突標記，確定已經改好了嗎？`));
      } else if (p in g.index) {
        delete g.index[p];
        added.push(p);
      }
      for (const st of [g.merge, g.rebase, g.pick]) {
        if (st && st.conflicts.includes(p)) {
          st.conflicts = st.conflicts.filter((c) => c !== p);
          resolved.push(p);
        }
      }
    }
    if (ignoredHits.length) {
      ctx.err.push(line(engineText('下列路徑被 .gitignore 忽略了：', "The following paths are ignored by .gitignore:"), 'err'));
      for (const p of ignoredHits) ctx.err.push(line(`  ${shown(ctx, g, p)}`, 'err'));
      hint(ctx, engineText('提示：被忽略通常是故意的（例如金鑰檔 .env）。真的要加入才用 git add -f。', "Hint: Files such as .env are often ignored on purpose. Use git add -f only if you intend to include them."));
      code = 1;
    }
    if (added.length) {
      const names = added.map((p) => shown(ctx, g, p));
      ctx.err.push(line((isEngineEnglish() ? `(Staged: ${names.length > 4 ? names.slice(0, 4).join(', ') + (isEngineEnglish() ? ` and others (${names.length} files total)` : ` 等 ${names.length} 個檔案`) : names.join('、')})` : `（已加入暫存區：${names.length > 4 ? names.slice(0, 4).join('、') + (isEngineEnglish() ? ` and others (${names.length} files total)` : ` 等 ${names.length} 個檔案`) : names.join('、')}）`), 'dim'));
    }
    if (resolved.length) ctx.err.push(line((isEngineEnglish() ? `(Marked resolved: ${resolved.map((p) => shown(ctx, g, p)).join(', ')})` : `（已標記為解決衝突：${resolved.map((p) => shown(ctx, g, p)).join('、')}）`), 'dim'));
    return code;
  },

  rm(g, ctx, args) {
    const { fs } = ctx.world;
    let cached = false;
    let recursive = false;
    const specs: string[] = [];
    for (const a of args) {
      if (a === '--cached') cached = true;
      else if (a === '-r' || a === '-R') recursive = true;
      else if (a === '-f' || a === '--force' || a === '-rf' || a === '-fr') {
        if (a !== '-f' && a !== '--force') recursive = true;
      } else if (a.startsWith('-')) return fail(ctx, (isEngineEnglish() ? `error: Unsupported option '${a}'` : `error: 不支援的選項 '${a}'`), 129);
      else specs.push(a);
    }
    if (!specs.length) return fail(ctx, engineText('用法：git rm [--cached] [-r] <檔案>…', "Usage: git rm [--cached] [-r] <file>..."), 129);
    let code = 0;
    for (const spec of specs) {
      const r = toRel(ctx, g, spec);
      if (r === null) {
        code = fail(ctx, (isEngineEnglish() ? `fatal: ${spec}: outside repository` : `fatal: ${spec}：在儲存庫外面`));
        continue;
      }
      const conflictPaths = [g.merge, g.rebase, g.pick].flatMap((st) => st?.conflicts ?? []);
      const hits = [...new Set([...Object.keys(g.index), ...conflictPaths])].filter((p) => under(p, r));
      if (!hits.length) {
        code = fail(ctx, (isEngineEnglish() ? `fatal: pathspec '${spec}' did not match any tracked files` : `fatal: 路徑規格 '${spec}' 沒有符合任何被追蹤的檔案`));
        continue;
      }
      if (hits.some((p) => p !== r) && !recursive) {
        code = fail(ctx, (isEngineEnglish() ? `fatal: not removing directory '${spec}' without -r` : `fatal: 沒有加 -r，不會刪除整個資料夾 '${spec}'`));
        continue;
      }
      const resolved: string[] = [];
      for (const p of hits) {
        const abs = join(g.root, p);
        if (!cached && isProtectedFor(ctx.world, abs, 'remove')) {
          code = fail(ctx, protectMessage('git rm', p, false, 'remove'));
          continue;
        }
        delete g.index[p];
        for (const st of [g.merge, g.rebase, g.pick]) {
          if (st && st.conflicts.includes(p)) {
            st.conflicts = st.conflicts.filter((c) => c !== p);
            resolved.push(p);
          }
        }
        if (!cached) {
          fs.remove(abs);
          fs.pruneEmptyDirs(dirname(abs), g.root);
        }
        out(ctx, `rm '${p}'`);
      }
      if (resolved.length) {
        const left = g.merge?.conflicts.length ?? g.rebase?.conflicts.length ?? g.pick?.conflicts.length ?? 0;
        hint(ctx, left ? (isEngineEnglish() ? `Marked ${resolved.join(', ')} as resolved by removal. ${left} file(s) still need attention.` : `已標記 ${resolved.join('、')} 衝突已解決（移除），還有 ${left} 個檔案要處理。`) : engineText('所有衝突都解決了！可以執行 git commit（或 --continue）完成。', "All conflicts resolved. Finish with git commit or the relevant --continue command."));
      }
      if (cached) ctx.err.push(line(engineText('（只從 Git 的追蹤中移除，檔案還留在資料夾裡）', "(Removed from Git tracking only. The files are still on disk.)"), 'dim'));
    }
    return code;
  },

  commit(g, ctx, args) {
    const { fs } = ctx.world;
    const msgs: string[] = [];
    let all = false;
    let amend = false;
    let allowEmpty = false;
    for (let i = 0; i < args.length; i++) {
      const a = args[i];
      if (a === '-m' || a === '--message') {
        if (args[i + 1] === undefined) return fail(ctx, engineText('error: -m 後面要接提交說明，例如：git commit -m "加入菜單"', "error: -m requires a commit message, for example: git commit -m \"Update menu\""), 129);
        msgs.push(args[++i]);
      } else if (a.startsWith('--message=')) msgs.push(a.slice(10));
      else if (a === '-a' || a === '--all') all = true;
      else if (a === '--amend') amend = true;
      else if (a === '--allow-empty') allowEmpty = true;
      else if (/^-[a-z]+$/.test(a)) {
        for (const f of a.slice(1)) {
          if (f === 'a') all = true;
          else if (f === 'm') {
            if (args[i + 1] === undefined) return fail(ctx, engineText('error: -m 後面要接提交說明', "error: -m requires a commit message"), 129);
            msgs.push(args[++i]);
          } else return fail(ctx, (isEngineEnglish() ? `error: Unsupported option '-${f}'` : `error: 不支援的選項 '-${f}'`), 129);
        }
      } else if (a.startsWith('-')) return fail(ctx, (isEngineEnglish() ? `error: Unsupported option '${a}'` : `error: 不支援的選項 '${a}'`), 129);
      else if (msgs.length) return fail(ctx, (isEngineEnglish() ? `error: Quote a commit message containing spaces: git commit -m "${[msgs[msgs.length - 1], ...args.slice(i)].join(' ')}"` : `error: 提交說明有空白時要加引號，例如：git commit -m "${[msgs[msgs.length - 1], ...args.slice(i)].join(' ')}"`), 1);
      else return fail(ctx, engineText('error: 這個遊戲的 git commit 不支援指定檔案，請先 git add 再 git commit -m "說明"', "error: This simulator does not accept file arguments for git commit. Use git add first, then git commit -m \"message\"."), 1);
    }
    if (g.rebase) return fail(ctx, engineText('error: 正在重定基底。解決衝突並 git add 之後，請執行 git rebase --continue（不用自己 commit）', "error: A rebase is in progress. Resolve conflicts, stage with git add, and run git rebase --continue."), 1);
    const conflicts = pendingConflicts(g);
    if (conflicts.length) {
      fail(ctx, engineText('error: 還有沒解決的衝突，不能提交：', "error: Committing is not possible because you have unresolved conflicts:"), 1);
      for (const c of conflicts) ctx.err.push(line(`\t${shown(ctx, g, c)}`, 'err'));
      hint(ctx, engineText('提示：打開檔案把 <<<<<<<、=======、>>>>>>> 這些標記整理掉，再用 git add 標記為已解決。', "Hint: Remove conflict markers <<<<<<<, ======= and >>>>>>>, then run git add to mark the file as resolved."));
      return 1;
    }
    if (all) {
      const work = workTree(fs, g);
      for (const p of Object.keys(g.index)) {
        if (p in work) g.index[p] = work[p];
        else delete g.index[p];
      }
    }
    const head = headId(g);
    const headTree = treeOf(g, head);
    let message = msgs.join('\n\n');
    if (!message) {
      if (g.merge) message = g.merge.message;
      else if (g.pick) message = g.pick.message;
      else if (amend && head) message = g.commits[head].message;
      else return fail(ctx, engineText('error: 這個遊戲沒有文字編輯器，請用 -m 寫提交說明，例如：git commit -m "加入菜單"', "error: Supply a message with -m in this simulator, for example: git commit -m \"Update menu\""), 1);
    }
    const tree = { ...g.index };
    const same = JSON.stringify(Object.entries(tree).sort()) === JSON.stringify(Object.entries(headTree).sort());
    if (same && !allowEmpty && !amend && !g.merge && !g.pick) {
      const st = getStatus(fs, g);
      out(ctx, (isEngineEnglish() ? `On branch ${headLabel(g)}` : `位於分支 ${headLabel(g)}`));
      if (st.unstaged.length || st.untracked.length) {
        out(ctx, engineText('沒有加入任何變更到提交（先用 "git add" 把修改放進暫存區）', "no changes added to commit (use \"git add\" to stage changes)"));
        hint(ctx, engineText('提示：git commit 只會存「暫存區」裡的東西。先 git add 檔案，再 commit。', "Hint: git commit records staged changes. Run git add on your files first."));
      } else out(ctx, engineText('沒有要提交的變更，工作目錄是乾淨的', "nothing to commit, working tree clean"));
      return 1;
    }
    let parents: string[] = head ? [head] : [];
    let kind = head ? 'commit' : 'commit (initial)';
    if (amend) {
      if (!head) return fail(ctx, engineText('fatal: 還沒有任何提交，沒有東西可以修改（--amend）', "fatal: No commits yet. There is nothing to amend."), 128);
      parents = g.commits[head].parents;
      kind = 'commit (amend)';
    } else if (g.merge) {
      parents = [head!, g.merge.theirs];
      kind = 'commit (merge)';
    }
    const from = amend && head ? treeOf(g, g.commits[head].parents[0] ?? null) : headTree;
    const c = createCommit(g, parents, message, tree);
    advanceHead(g, c.id);
    logHead(g, `${kind}: ${firstLine(message)}`);
    g.merge = null;
    g.pick = null;
    commitLine(ctx, g, c, from);
    return 0;
  },

  log(g, ctx, args) {
    let oneline = false;
    let all = false;
    let limit = Infinity;
    const refs: string[] = [];
    for (let i = 0; i < args.length; i++) {
      const a = args[i];
      if (a === '--oneline') oneline = true;
      else if (a === '--all') all = true;
      else if (a === '--graph' || a === '--decorate') continue;
      else if (a === '-n') limit = Number(args[++i]);
      else if (/^-\d+$/.test(a)) limit = Number(a.slice(1));
      else if (a.startsWith('-')) return fail(ctx, (isEngineEnglish() ? `error: Unsupported option '${a}'` : `error: 不支援的選項 '${a}'`), 129);
      else refs.push(a);
    }
    const starts: string[] = [];
    if (all) starts.push(...Object.values(g.branches));
    for (const r of refs) {
      const id = resolveRef(g, r);
      if (!id) return fail(ctx, (isEngineEnglish() ? `fatal: unknown revision '${r}'` : `fatal: 不認得的參考 '${r}'`));
      starts.push(id);
    }
    if (!all && !refs.length) {
      const h = headId(g);
      if (!h) return fail(ctx, (isEngineEnglish() ? `fatal: your current branch '${currentBranch(g)}' has no commits yet` : `fatal: 你目前的分支 '${currentBranch(g)}' 還沒有任何提交`));
      starts.push(h);
    } else if (all && headId(g)) starts.push(headId(g)!);
    const ids = new Set<string>();
    for (const s of starts) for (const id of ancestors(g, s)) ids.add(id);
    const list = [...ids].map((id) => g.commits[id]).sort((a, b) => b.seq - a.seq).slice(0, limit);
    for (const c of list) {
      const deco = decorations(g, c.id);
      if (oneline) {
        ctx.out.push(segs({ text: short(c.id), cls: 'hash' }, ...(deco ? [{ text: ` (${deco})`, cls: 'deco' }] : []), { text: ' ' + firstLine(c.message) }));
      } else {
        ctx.out.push(segs({ text: `commit ${c.id}`, cls: 'hash' }, ...(deco ? [{ text: ` (${deco})`, cls: 'deco' }] : [])));
        if (c.parents.length > 1) out(ctx, `Merge: ${c.parents.map(short).join(' ')}`);
        out(ctx, engineText('作者：apprentice <apprentice@shellandia>', "Author: apprentice <apprentice@shellandia>"), 'dim');
        out(ctx, '');
        for (const l of c.message.split('\n')) out(ctx, `    ${l}`);
        out(ctx, '');
      }
    }
    return 0;
  },

  diff(g, ctx, args) {
    const { fs } = ctx.world;
    let staged = false;
    const refs: string[] = [];
    const paths: string[] = [];
    let afterDash = false;
    for (const a of args) {
      if (a === '--') afterDash = true;
      else if (!afterDash && (a === '--staged' || a === '--cached')) staged = true;
      else if (!afterDash && a.startsWith('-')) return fail(ctx, (isEngineEnglish() ? `error: Unsupported option '${a}'` : `error: 不支援的選項 '${a}'`), 129);
      else if (!afterDash && resolveRef(g, a)) refs.push(a);
      else paths.push(a);
    }
    let from: Tree;
    let to: Tree;
    const work = workTree(fs, g);
    const trackedWork: Tree = {};
    for (const p of Object.keys(work)) if (p in g.index) trackedWork[p] = work[p];
    if (refs.length >= 2) {
      from = treeOf(g, resolveRef(g, refs[0]));
      to = treeOf(g, resolveRef(g, refs[1]));
    } else if (refs.length === 1) {
      from = treeOf(g, resolveRef(g, refs[0]));
      to = staged ? { ...g.index } : { ...trackedWork };
    } else if (staged) {
      from = treeOf(g, headId(g));
      to = { ...g.index };
    } else {
      from = { ...g.index };
      to = trackedWork;
    }
    const specs = paths.map((p) => toRel(ctx, g, p)).filter((p): p is string => p !== null);
    const all = [...new Set([...Object.keys(from), ...Object.keys(to)])].sort().filter((p) => !specs.length || specs.some((s) => under(p, s)));
    let any = false;
    for (const p of all) {
      if (from[p] === to[p]) continue;
      any = true;
      ctx.out.push(line(`diff --git a/${p} b/${p}`, 'info'));
      if (from[p] === undefined) out(ctx, engineText('新檔案', "new file"), 'dim');
      if (to[p] === undefined) out(ctx, engineText('刪除的檔案', "deleted file"), 'dim');
      out(ctx, `--- ${from[p] === undefined ? '/dev/null' : 'a/' + p}`, 'dim');
      out(ctx, `+++ ${to[p] === undefined ? '/dev/null' : 'b/' + p}`, 'dim');
      const ops = diffLines(from[p] ?? '', to[p] ?? '');
      // 只顯示變動附近的內容（前後 2 行）
      const keep = ops.map((o, i) => o.op !== ' ' || ops.slice(Math.max(0, i - 2), i + 3).some((x) => x.op !== ' '));
      let skipped = false;
      ops.forEach((o, i) => {
        if (!keep[i]) {
          if (!skipped) out(ctx, '  ⋯', 'dim');
          skipped = true;
          return;
        }
        skipped = false;
        if (o.op === '+') out(ctx, `+${o.text}`, 'add');
        else if (o.op === '-') out(ctx, `-${o.text}`, 'del');
        else out(ctx, ` ${o.text}`, 'dim');
      });
    }
    if (!any) {
      const ctxTty = (ctx as Ctx & { tty?: boolean }).tty;
      if (ctxTty) ctx.err.push(line(staged ? engineText('（暫存區和最新的提交一樣，沒有差異）', "(No differences between the staging area and the latest commit.)") : engineText('（工作目錄和暫存區一樣，沒有差異。已經 git add 的修改要用 git diff --staged 看）', "(No differences between the working tree and the staging area. Use git diff --staged to see staged changes.)"), 'dim'));
    }
    return 0;
  },

  show(g, ctx, args) {
    const statOnly = args.includes('--stat');
    const target = args.find((a) => !a.startsWith('-')) ?? 'HEAD';
    const id = resolveRef(g, target);
    if (!id) return fail(ctx, (isEngineEnglish() ? `fatal: unknown revision '${target}'` : `fatal: 不認得的參考 '${target}'`));
    const c = g.commits[id];
    const deco = decorations(g, id);
    ctx.out.push(segs({ text: `commit ${c.id}`, cls: 'hash' }, ...(deco ? [{ text: ` (${deco})`, cls: 'deco' }] : [])));
    if (c.parents.length > 1) out(ctx, `Merge: ${c.parents.map(short).join(' ')}`);
    out(ctx, '');
    for (const l of c.message.split('\n')) out(ctx, `    ${l}`);
    out(ctx, '');
    if (statOnly) {
      diffStat(treeOf(g, c.parents[0] ?? null), c.tree, ctx, g);
      return 0;
    }
    if (c.parents.length === 1) {
      const sub = { ...ctx, out: [] as OutLine[], err: [] as OutLine[] };
      SUBS.diff(g, sub, [c.parents[0], c.id]);
      ctx.out.push(...sub.out);
    } else if (!c.parents.length) {
      for (const [p, content] of Object.entries(c.tree)) {
        ctx.out.push(line(`diff --git a/${p} b/${p}`, 'info'));
        out(ctx, engineText('新檔案', "new file"), 'dim');
        for (const l of content.replace(/\n$/, '').split('\n')) out(ctx, `+${l}`, 'add');
      }
    }
    return 0;
  },

  branch(g, ctx, args) {
    const allowed = new Set(['-d', '-D', '--delete', '-m', '-M', '-v', '-vv', '-a', '--all', '--list']);
    const flags: string[] = [];
    const names: string[] = [];
    let endOpts = false;
    for (const a of args) {
      if (!endOpts && a === '--') {
        endOpts = true;
        continue;
      }
      if (!endOpts && a.startsWith('-')) {
        if (!allowed.has(a)) return fail(ctx, (isEngineEnglish() ? `error: Unsupported option '${a}'` : `error: 不支援的選項 '${a}'`), 129);
        flags.push(a);
      } else names.push(a);
    }
    const del = flags.find((f) => f === '-d' || f === '-D' || f === '--delete');
    const move = flags.find((f) => f === '-m' || f === '-M');
    const verbose = flags.includes('-v') || flags.includes('-vv');
    if (del) {
      if (!names.length) return fail(ctx, engineText('fatal: 要刪除哪個分支？例如：git branch -d spicy', "fatal: Specify the branch to delete, for example: git branch -d spicy"), 129);
      let code = 0;
      for (const n of names) {
        const id = g.branches[n];
        if (!id) {
          code = fail(ctx, (isEngineEnglish() ? `error: branch '${n}' not found` : `error: 找不到分支 '${n}'`), 1);
          continue;
        }
        if (currentBranch(g) === n) {
          code = fail(ctx, (isEngineEnglish() ? `error: cannot delete the currently checked-out branch '${n}'. Switch branches first.` : `error: 不能刪除目前所在的分支 '${n}'，請先切換到別的分支`), 1);
          continue;
        }
        const h = headId(g);
        if (del === '-d' && h && !isAncestor(g, id, h)) {
          code = fail(ctx, (isEngineEnglish() ? `error: branch '${n}' is not fully merged.\nIf you intend to delete it, run 'git branch -D ${n}'.` : `error: 分支 '${n}' 還沒有完全合併。\n如果確定要刪除，請執行 'git branch -D ${n}'。`), 1);
          continue;
        }
        delete g.branches[n];
        g.branchOrder = g.branchOrder.filter((b) => b !== n);
        out(ctx, (isEngineEnglish() ? `Deleted branch ${n} (was ${short(id)}).` : `已刪除分支 ${n}（曾經指向 ${short(id)}）。`));
      }
      return code;
    }
    if (move) {
      const [a, b] = names.length >= 2 ? names : [currentBranch(g) ?? '', names[0]];
      if (!a || !b) return fail(ctx, engineText('用法：git branch -m <舊名稱> <新名稱>', "Usage: git branch -m <old-name> <new-name>"), 129);
      if (!g.branches[a] && !(currentBranch(g) === a && !headId(g))) return fail(ctx, (isEngineEnglish() ? `error: branch '${a}' not found` : `error: 找不到分支 '${a}'`), 1);
      if (g.branches[b] && move === '-m') return fail(ctx, (isEngineEnglish() ? `fatal: branch '${b}' already exists` : `fatal: 分支 '${b}' 已經存在`));
      if (!isValidBranchName(b)) return fail(ctx, (isEngineEnglish() ? `fatal: '${b}' is not a valid branch name` : `fatal: '${b}' 不是合法的分支名稱`));
      if (g.branches[a]) g.branches[b] = g.branches[a];
      delete g.branches[a];
      g.branchOrder = g.branchOrder.map((x) => (x === a ? b : x));
      if (g.head.kind === 'branch' && g.head.name === a) g.head = { kind: 'branch', name: b };
      return 0;
    }
    if (!names.length) {
      const cur = currentBranch(g);
      if (g.rebase) ctx.out.push(line((isEngineEnglish() ? `* (rebasing ${g.rebase.branch ?? ''})` : `* （正在重定基底 ${g.rebase.branch ?? ''}）`), 'ok'));
      else if (!cur && headId(g)) ctx.out.push(line((isEngineEnglish() ? `* (HEAD detached at ${short(headId(g)!)})` : `* （HEAD 分離於 ${short(headId(g)!)}）`), 'ok'));
      for (const b of Object.keys(g.branches).sort()) {
        const extra = verbose ? ` ${short(g.branches[b])} ${firstLine(g.commits[g.branches[b]].message)}` : '';
        if (b === cur && !g.rebase) ctx.out.push(segs({ text: `* ${b}`, cls: 'ok' }, { text: extra, cls: 'dim' }));
        else ctx.out.push(segs({ text: `  ${b}` }, { text: extra, cls: 'dim' }));
      }
      if (!Object.keys(g.branches).length) ctx.err.push(line((isEngineEnglish() ? `(No commits or branches yet. ${cur ?? 'main'} will appear after the first commit.)` : `（還沒有任何提交，所以還沒有分支。第一次 commit 之後才會出現 ${cur ?? 'main'}）`), 'dim'));
      return 0;
    }
    const [name, start] = names;
    if (!isValidBranchName(name)) return fail(ctx, (isEngineEnglish() ? `fatal: '${name}' is not a valid branch name (spaces and leading - or . are not allowed)` : `fatal: '${name}' 不是合法的分支名稱（不能有空白，也不能用 - 或 . 開頭）`));
    if (g.branches[name]) return fail(ctx, (isEngineEnglish() ? `fatal: branch '${name}' already exists` : `fatal: 分支 '${name}' 已經存在`));
    const id = resolveRef(g, start ?? 'HEAD');
    if (!id) return fail(ctx, start ? (isEngineEnglish() ? `fatal: not a valid commit: '${start}'` : `fatal: 不是有效的提交：'${start}'`) : (isEngineEnglish() ? `fatal: Cannot create branch '${name}' before the first commit.` : `fatal: 還沒有任何提交，無法建立分支 '${name}'。請先 commit 一次。`));
    g.branches[name] = id;
    if (!g.branchOrder.includes(name)) g.branchOrder.push(name);
    ctx.err.push(line((isEngineEnglish() ? `(Created branch ${name} at ${short(id)}. Use git switch ${name} to switch to it.)` : `（已建立分支 ${name}，指向 ${short(id)}。要切換過去請用 git switch ${name}）`), 'dim'));
    return 0;
  },

  switch(g, ctx, args) {
    const allowed = new Set(['-c', '-C', '--create', '-d', '--detach']);
    let create: string | undefined;
    let detach = false;
    const names: string[] = [];
    let endOpts = false;
    for (const a of args) {
      if (!endOpts && a === '--') {
        endOpts = true;
        continue;
      }
      if (!endOpts && a.startsWith('-')) {
        if (!allowed.has(a)) return fail(ctx, (isEngineEnglish() ? `error: Unsupported option '${a}'` : `error: 不支援的選項 '${a}'`), 129);
        if (a === '-c' || a === '-C' || a === '--create') create = a;
        if (a === '-d' || a === '--detach') detach = true;
      } else names.push(a);
    }
    if (create) {
      const [name, start] = names;
      if (!name) return fail(ctx, engineText('fatal: 要給新分支的名稱，例如：git switch -c spicy', "fatal: Specify a new branch name, for example: git switch -c spicy"), 129);
      return createAndSwitch(g, ctx, name, start, create === '-C');
    }
    const target = names[0];
    if (!target) return fail(ctx, engineText('fatal: 要切換到哪個分支？例如：git switch main', "fatal: Specify a branch to switch to, for example: git switch main"), 129);
    if (g.branches[target] !== undefined || (currentBranch(g) === target && !headId(g))) {
      if (detach) return switchTo(g, ctx, g.branches[target], { kind: 'detached', id: g.branches[target] }, target);
      return switchTo(g, ctx, g.branches[target] ?? null, { kind: 'branch', name: target }, target);
    }
    const id = resolveRef(g, target);
    if (id) {
      if (detach) return switchTo(g, ctx, id, { kind: 'detached', id }, target);
      return fail(ctx, (isEngineEnglish() ? `fatal: Expected a branch, but '${target}' is a commit.\nHint: To inspect it, use git switch --detach ${target} or git checkout ${target}.` : `fatal: 需要一個分支，但 '${target}' 是一個提交。\n提示：要切換到某個提交看看，請用 git switch --detach ${target}（或 git checkout ${target}）`));
    }
    return fail(ctx, (isEngineEnglish() ? `fatal: invalid reference: ${target}` : `fatal: 無效的參考：${target}`));
  },

  checkout(g, ctx, args) {
    const dash = args.indexOf('--');
    const headArgs = dash >= 0 ? args.slice(0, dash) : args;
    const allowed = new Set(['-b', '-B', '--detach', '-d']);
    let create: string | undefined;
    const names: string[] = [];
    for (const a of headArgs) {
      if (a.startsWith('-')) {
        if (!allowed.has(a)) return fail(ctx, (isEngineEnglish() ? `error: Unsupported option '${a}'` : `error: 不支援的選項 '${a}'`), 129);
        if (a === '-b' || a === '-B') create = a;
      } else names.push(a);
    }
    if (create) {
      const [name, start] = names;
      if (!name) return fail(ctx, engineText('fatal: 要給新分支的名稱，例如：git checkout -b spicy', "fatal: Specify a new branch name, for example: git checkout -b spicy"), 129);
      return createAndSwitch(g, ctx, name, start, create === '-B');
    }
    if (dash >= 0) {
      const src = names[0];
      return restoreFiles(g, ctx, args.slice(dash + 1), src ? resolveRef(g, src) : null, !!src, src);
    }
    const target = names[0];
    if (!target) return fail(ctx, engineText('用法：git checkout <分支或提交>', "Usage: git checkout <branch or commit>"), 129);
    if (g.branches[target] !== undefined || (currentBranch(g) === target && !headId(g))) return switchTo(g, ctx, g.branches[target] ?? null, { kind: 'branch', name: target }, target);
    const id = resolveRef(g, target);
    if (id) return switchTo(g, ctx, id, { kind: 'detached', id }, target);
    const r = toRel(ctx, g, target);
    if (r !== null && Object.keys(g.index).some((p) => under(p, r))) return restoreFiles(g, ctx, [target], null, false);
    return fail(ctx, (isEngineEnglish() ? `error: pathspec '${target}' did not match any file or branch known to Git` : `error: 路徑規格 '${target}' 不符合任何 git 已知的檔案或分支`), 1);
  },

  restore(g, ctx, args) {
    const staged = args.includes('--staged') || args.includes('-S');
    let source: string | null = null;
    const files: string[] = [];
    for (let i = 0; i < args.length; i++) {
      const a = args[i];
      if (a === '--source' || a === '-s') source = args[++i] ?? null;
      else if (a.startsWith('--source=')) source = a.slice(9);
      else if (a === '--staged' || a === '-S' || a === '--worktree' || a === '-W') continue;
      else if (a.startsWith('-')) return fail(ctx, (isEngineEnglish() ? `error: Unsupported option '${a}'` : `error: 不支援的選項 '${a}'`), 129);
      else files.push(a);
    }
    if (!files.length) return fail(ctx, engineText('fatal: 要還原哪個檔案？例如：git restore menu.txt', "fatal: Specify a file to restore, for example: git restore menu.txt"), 129);
    if (staged) {
      const head = treeOf(g, headId(g));
      let code = 0;
      for (const f of files) {
        const r = toRel(ctx, g, f);
        const hits = r === null ? [] : [...new Set([...Object.keys(g.index), ...Object.keys(head)])].filter((p) => under(p, r));
        if (!hits.length) {
          code = fail(ctx, (isEngineEnglish() ? `error: pathspec '${f}' did not match any file known to Git` : `error: 路徑規格 '${f}' 不符合任何 git 已知的檔案`), 1);
          continue;
        }
        for (const p of hits) {
          if (p in head) g.index[p] = head[p];
          else delete g.index[p];
        }
      }
      return code;
    }
    const src = source ? resolveRef(g, source) : null;
    if (source && !src) return fail(ctx, (isEngineEnglish() ? `fatal: unknown revision '${source}'` : `fatal: 不認得的參考 '${source}'`));
    return restoreFiles(g, ctx, files, src, !!source, source ?? undefined);
  },

  reset(g, ctx, args) {
    let mode: 'soft' | 'mixed' | 'hard' = 'mixed';
    let modeExplicit = false;
    const beforeDash: string[] = [];
    const afterDash: string[] = [];
    let seenDash = false;
    for (const a of args) {
      if (seenDash) {
        afterDash.push(a);
        continue;
      }
      if (a === '--') {
        seenDash = true;
        continue;
      }
      if (a === '--soft') {
        mode = 'soft';
        modeExplicit = true;
      } else if (a === '--hard') {
        mode = 'hard';
        modeExplicit = true;
      } else if (a === '--mixed') {
        mode = 'mixed';
        modeExplicit = true;
      } else if (a.startsWith('-')) return fail(ctx, (isEngineEnglish() ? `error: Unsupported option '${a}'` : `error: 不支援的選項 '${a}'`), 129);
      else beforeDash.push(a);
    }
    const first = beforeDash[0];
    const asRef = first === undefined ? headId(g) : resolveRef(g, first);
    let fileSpecs: string[] = [];
    let refId: string | null = asRef;
    if (afterDash.length > 0) {
      if (first !== undefined && !asRef) return fail(ctx, (isEngineEnglish() ? `fatal: unknown revision '${first}'` : `fatal: 不認得的參考 '${first}'`));
      fileSpecs = [...beforeDash.slice(1), ...afterDash];
    } else if (first !== undefined && !asRef) {
      if (modeExplicit) return fail(ctx, (isEngineEnglish() ? `fatal: unknown revision '${first}'` : `fatal: 不認得的參考 '${first}'`));
      refId = headId(g);
      fileSpecs = beforeDash;
    } else if (beforeDash.length > 1) {
      fileSpecs = beforeDash.slice(1);
    }
    if (fileSpecs.length > 0) {
      if (modeExplicit) return fail(ctx, (isEngineEnglish() ? `fatal: cannot use paths with --${mode}` : `fatal: 不能同時指定檔案路徑與 --${mode}`), 129);
      const srcTree = treeOf(g, refId);
      let code = 0;
      for (const f of fileSpecs) {
        const r = toRel(ctx, g, f);
        const hits = r === null ? [] : [...new Set([...Object.keys(g.index), ...Object.keys(srcTree)])].filter((p) => under(p, r));
        if (!hits.length) {
          code = fail(ctx, (isEngineEnglish() ? `error: pathspec '${f}' did not match any file known to Git` : `error: 路徑規格 '${f}' 不符合任何 git 已知的檔案`), 1);
          continue;
        }
        for (const p of hits) {
          if (p in srcTree) g.index[p] = srcTree[p];
          else delete g.index[p];
        }
      }
      return code;
    }
    if (!asRef) return fail(ctx, engineText('fatal: 還沒有任何提交，沒有地方可以 reset', "fatal: No commits yet. There is nothing to reset to."));
    const target = asRef;
    const oldHead = headId(g);
    const targetTree = treeOf(g, target);
    if (mode === 'hard') hardReset(ctx, g, targetTree);
    if (g.head.kind === 'branch') g.branches[g.head.name] = target;
    else g.head = { kind: 'detached', id: target };
    if (mode === 'mixed') g.index = { ...targetTree };
    if (mode !== 'soft') {
      g.merge = null;
      g.pick = null;
    }
    logHead(g, `reset: moving to ${first ?? 'HEAD'}`);
    if (mode === 'hard') out(ctx, (isEngineEnglish() ? `HEAD is now at ${short(target)} ${firstLine(g.commits[target].message)}` : `HEAD 現在位於 ${short(target)} ${firstLine(g.commits[target].message)}`));
    else if (mode === 'mixed') {
      const st = getStatus(ctx.world.fs, g);
      if (st.unstaged.length) {
        out(ctx, engineText('重設後，下列修改回到「尚未暫存」：', "Unstaged changes after reset:"));
        for (const u of st.unstaged) out(ctx, `${u.kind === 'deleted' ? 'D' : 'M'}\t${shown(ctx, g, u.path)}`, 'del');
      }
    }
    if (oldHead && oldHead !== target && !isAncestor(g, oldHead, target)) {
      ctx.err.push(line((isEngineEnglish() ? `(The original commit ${short(oldHead)} still exists. Use git reflog to look it up.)` : `（原本的提交 ${short(oldHead)} 還在，忘記編號時可以用 git reflog 找回來）`), 'dim'));
    }
    return 0;
  },

  revert(g, ctx, args) {
    return pick(g, ctx, args, 'revert');
  },

  'cherry-pick'(g, ctx, args) {
    return pick(g, ctx, args, 'cherry-pick');
  },

  merge(g, ctx, args) {
    const { fs } = ctx.world;
    if (args.includes('--abort')) {
      if (!g.merge) return fail(ctx, engineText('fatal: 目前沒有進行中的合併，不需要 --abort', "fatal: No merge in progress to abort"));
      hardReset(ctx, g, treeOf(g, headId(g)));
      g.merge = null;
      out(ctx, engineText('已放棄合併，回到合併前的狀態。', "Merge aborted. Restored the pre-merge state."));
      return 0;
    }
    if (args.includes('--continue')) {
      if (!g.merge) return fail(ctx, engineText('fatal: 目前沒有進行中的合併', "fatal: No merge in progress"));
      return SUBS.commit(g, ctx, []);
    }
    const noff = args.includes('--no-ff');
    let msg: string | null = null;
    const names: string[] = [];
    for (let i = 0; i < args.length; i++) {
      const a = args[i];
      if (a === '-m') msg = args[++i] ?? null;
      else if (a === '--no-ff' || a === '--ff') continue;
      else if (a.startsWith('-')) return fail(ctx, (isEngineEnglish() ? `error: Unsupported option '${a}'` : `error: 不支援的選項 '${a}'`), 129);
      else names.push(a);
    }
    const label = names[0];
    if (!label) return fail(ctx, engineText('fatal: 要合併哪個分支？例如：git merge spicy', "fatal: Specify a branch to merge, for example: git merge spicy"), 129);
    if (busy(ctx, g)) return 1;
    const theirs = resolveRef(g, label);
    if (!theirs) return fail(ctx, (isEngineEnglish() ? `merge: ${label} - not something we can merge (branch not found)` : `merge: ${label} - 不是可以合併的東西（找不到這個分支）`), 1);
    const head = headId(g);
    if (!head) return fail(ctx, engineText('fatal: 目前的分支還沒有任何提交，先 commit 一次再合併', "fatal: Commit on the current branch before merging."));
    if (trackedChanges(ctx, g)) {
      fail(ctx, engineText('error: 你有還沒提交的修改，合併可能會蓋掉它們。', "error: Your uncommitted changes would be overwritten by merge."), 1);
      hint(ctx, engineText('提示：先 git commit（或 git stash）再合併。', "Hint: Run git commit or git stash before merging."));
      return 1;
    }
    if (theirs === head || isAncestor(g, theirs, head)) {
      out(ctx, engineText('已經是最新的。', "Already up to date."));
      return 0;
    }
    const oursTree = treeOf(g, head);
    const theirsTree = treeOf(g, theirs);
    if (isAncestor(g, head, theirs) && !noff) {
      const blockers = checkoutBlockers(fs, g, theirsTree);
      if (blockers.untracked.length) return fail(ctx, (isEngineEnglish() ? `error: The following untracked working tree files would be overwritten by merge:\n\t${blockers.untracked.join('\n\t')}` : `error: 工作目錄裡未追蹤的檔案會被合併覆蓋：\n\t${blockers.untracked.join('\n\t')}`), 1);
      out(ctx, (isEngineEnglish() ? `Updating ${short(head)}..${short(theirs)}` : `更新 ${short(head)}..${short(theirs)}`));
      out(ctx, engineText('Fast-forward（快轉：直接把分支往前移，不用建立合併提交）', "Fast-forward (the branch moved forward without a merge commit)"), 'ok');
      switchTree(fs, g, oursTree, theirsTree);
      if (g.head.kind === 'branch') g.branches[g.head.name] = theirs;
      else g.head = { kind: 'detached', id: theirs };
      logHead(g, `merge ${label}: Fast-forward`);
      diffStat(oursTree, theirsTree, ctx, g);
      return 0;
    }
    const base = mergeBase(g, head, theirs);
    const result = mergeTrees(treeOf(g, base), oursTree, theirsTree, 'HEAD', label);
    const cur = currentBranch(g);
    const message = msg ?? (cur && cur !== 'main' && cur !== 'master' ? `Merge branch '${label}' into ${cur}` : `Merge branch '${label}'`);
    if (result.conflicts.length) {
      writeConflicts(ctx, g, result, oursTree);
      g.merge = { theirs, label, message, conflicts: [...result.conflicts] };
      ctx.out.push(line(engineText('自動合併失敗：請修正衝突，然後提交結果。', "Automatic merge failed. Fix conflicts and then commit the result."), 'err'));
      hint(ctx, engineText('提示：用 cat 看衝突的檔案，用 edit 修改，再 git add 和 git commit。', "Hint: Use cat to inspect conflicts, edit to resolve them, then git add and git commit."));
      return 1;
    }
    switchTree(fs, g, oursTree, result.tree);
    const c = createCommit(g, [head, theirs], message, result.tree);
    advanceHead(g, c.id);
    logHead(g, `merge ${label}: Merge made by the 'ort' strategy.`);
    out(ctx, engineText("由 'ort' 策略完成合併。", "Merge made by the 'ort' strategy."));
    diffStat(oursTree, result.tree, ctx, g);
    return 0;
  },

  rebase(g, ctx, args) {
    const { fs } = ctx.world;
    if (args.includes('--abort')) {
      const r = g.rebase;
      if (!r) return fail(ctx, engineText('fatal: 目前沒有進行中的重定基底', "fatal: No rebase in progress"));
      hardReset(ctx, g, treeOf(g, r.origHead));
      if (r.branch) {
        g.branches[r.branch] = r.origHead;
        g.head = { kind: 'branch', name: r.branch };
      } else g.head = { kind: 'detached', id: r.origHead };
      g.rebase = null;
      logHead(g, 'rebase (abort)');
      out(ctx, engineText('已放棄重定基底，回到原本的狀態。', "Rebase aborted. Restored the pre-rebase state."));
      return 0;
    }
    if (args.includes('--continue') || args.includes('--skip')) {
      const r = g.rebase;
      if (!r) return fail(ctx, engineText('fatal: 目前沒有進行中的重定基底', "fatal: No rebase in progress"));
      if (args.includes('--skip')) {
        hardReset(ctx, g, treeOf(g, headId(g)));
        r.conflicts = [];
        r.current = null;
      } else {
        if (r.conflicts.length) {
          fail(ctx, engineText('還有沒解決的衝突：', "Unresolved conflicts:"), 1);
          for (const c of r.conflicts) ctx.err.push(line(`\t${shown(ctx, g, c)}`, 'err'));
          hint(ctx, engineText('提示：改好檔案後先 git add，再 git rebase --continue。', "Hint: Fix and stage the files with git add, then run git rebase --continue."));
          return 1;
        }
        if (r.current) {
          const orig = g.commits[r.current];
          const head = headId(g)!;
          const c = createCommit(g, [head], orig.message, { ...g.index });
          g.head = { kind: 'detached', id: c.id };
          logHead(g, `rebase (continue): ${firstLine(orig.message)}`);
          r.current = null;
        }
      }
      return replay(g, ctx);
    }
    if (args.includes('-i') || args.includes('--interactive')) return fail(ctx, engineText('error: 這個遊戲還不支援互動式 rebase（-i）', "error: This simulator does not support interactive rebase (-i)"), 1);
    const target = args.filter((a) => !a.startsWith('-'))[0];
    if (!target) return fail(ctx, engineText('fatal: 要把目前的分支搬到哪裡？例如：git rebase main', "fatal: Specify a new base, for example: git rebase main"), 129);
    if (busy(ctx, g)) return 1;
    const onto = resolveRef(g, target);
    if (!onto) return fail(ctx, (isEngineEnglish() ? `fatal: invalid upstream '${target}'` : `fatal: 無效的上游 '${target}'`));
    const head = headId(g);
    if (!head) return fail(ctx, engineText('fatal: 目前的分支還沒有任何提交', "fatal: The current branch has no commits."));
    if (trackedChanges(ctx, g)) {
      fail(ctx, engineText('error: 不能重定基底：你有還沒提交的修改。', "error: Cannot rebase: you have uncommitted changes."), 1);
      hint(ctx, engineText('提示：先 git commit 或 git stash。', "Hint: Run git commit or git stash first."));
      return 1;
    }
    const branch = currentBranch(g);
    if (isAncestor(g, onto, head)) {
      out(ctx, (isEngineEnglish() ? `Current branch ${branch ?? short(head)} is up to date.` : `目前的分支 ${branch ?? short(head)} 已經是最新的。`));
      return 0;
    }
    if (isAncestor(g, head, onto)) {
      switchTree(fs, g, treeOf(g, head), treeOf(g, onto));
      if (branch) g.branches[branch] = onto;
      else g.head = { kind: 'detached', id: onto };
      logHead(g, `rebase (finish): ${branch ?? ''} onto ${short(onto)}`);
      out(ctx, (isEngineEnglish() ? `Successfully rebased and updated refs/heads/${branch ?? 'HEAD'}. (Fast-forward)` : `成功重定基底並更新 refs/heads/${branch ?? 'HEAD'}。（快轉）`), 'ok');
      return 0;
    }
    const todo = commitsToReplay(g, head, onto);
    switchTree(fs, g, treeOf(g, head), treeOf(g, onto));
    g.head = { kind: 'detached', id: onto };
    logHead(g, `rebase (start): checkout ${target}`);
    g.rebase = { branch, onto, ontoLabel: target, origHead: head, todo, current: null, conflicts: [], total: todo.length };
    return replay(g, ctx);
  },

  stash(g, ctx, args) {
    const { fs } = ctx.world;
    const sub = args[0] && !args[0].startsWith('-') ? args[0] : 'push';
    const rest = args[0] && !args[0].startsWith('-') ? args.slice(1) : args;
    const head = headId(g);
    if (sub === 'push' || sub === 'save') {
      if (!head) return fail(ctx, engineText('fatal: 還沒有任何提交，不能 stash', "fatal: Cannot stash before the first commit"));
      if (busy(ctx, g)) return 1;
      if (!trackedChanges(ctx, g)) {
        out(ctx, engineText('沒有要儲藏的本機修改', "No local changes to save"));
        return 1;
      }
      let note = '';
      const mi = rest.indexOf('-m');
      if (mi >= 0) note = rest[mi + 1] ?? '';
      const work = workTree(fs, g);
      const tracked: Tree = {};
      for (const p of new Set([...Object.keys(g.index), ...Object.keys(treeOf(g, head))])) {
        if (p in work) tracked[p] = work[p];
      }
      for (const p of Object.keys(g.index)) if (!(p in work)) delete tracked[p];
      const label = headLabel(g, false);
      const message = note ? `On ${label}: ${note}` : `WIP on ${label}: ${short(head)} ${firstLine(g.commits[head].message)}`;
      g.stash.unshift({ base: head, work: tracked, message });
      hardReset(ctx, g, treeOf(g, head));
      out(ctx, (isEngineEnglish() ? `Saved working directory and index state: ${displayStashMessage(message)}` : `已儲藏工作目錄和暫存區的狀態：${message}`));
      ctx.err.push(line(engineText('（修改先收起來了，工作目錄回到最新提交的樣子。之後用 git stash pop 拿回來）', "(Your working tree is back to the latest commit. Use git stash pop to recover the saved changes.)"), 'dim'));
      return 0;
    }
    if (sub === 'list') {
      g.stash.forEach((s, i) => out(ctx, `stash@{${i}}: ${displayStashMessage(s.message)}`));
      if (!g.stash.length) ctx.err.push(line(engineText('（目前沒有儲藏的修改）', "(No stashed changes.)"), 'dim'));
      return 0;
    }
    const n = rest.length ? Number(/\d+/.exec(rest[0])?.[0] ?? 'NaN') : 0;
    const entry = g.stash[n];
    if (sub === 'drop') {
      if (!entry) return fail(ctx, (isEngineEnglish() ? `error: stash@{${n}} does not exist` : `error: stash@{${n}} 不存在`), 1);
      g.stash.splice(n, 1);
      out(ctx, (isEngineEnglish() ? `Dropped stash@{${n}}` : `已丟棄 stash@{${n}}`));
      return 0;
    }
    if (sub === 'pop' || sub === 'apply') {
      if (!entry) return fail(ctx, engineText('目前沒有儲藏的修改', "No stashed changes"), 1);
      if (!head) return fail(ctx, engineText('fatal: 還沒有任何提交', "fatal: No commits yet"));
      if (busy(ctx, g)) return 1;
      if (trackedChanges(ctx, g)) {
        fail(ctx, engineText('error: 你的本機修改會被 stash 的內容蓋掉，請先 commit 或還原它們。', "error: Your local changes would be overwritten by stash. Commit or restore them first."), 1);
        return 1;
      }
      const cur = treeOf(g, head);
      const merged = mergeTrees(treeOf(g, entry.base), cur, entry.work, 'Updated upstream', 'Stashed changes');
      if (merged.conflicts.length) {
        return fail(ctx, (isEngineEnglish() ? `error: Applying the stash caused conflicts: ${merged.conflicts.join(', ')}\nThis simulator leaves the stash in place.` : `error: 套用 stash 時發生衝突：${merged.conflicts.join('、')}\n這個遊戲先不處理這種情況，stash 仍然保留著。`), 1);
      }
      for (const p of Object.keys(cur)) {
        if (!(p in merged.tree)) {
          const abs = join(g.root, p);
          fs.remove(abs);
          fs.pruneEmptyDirs(dirname(abs), g.root);
        }
      }
      for (const [p, c] of Object.entries(merged.tree)) {
        fs.write(join(g.root, p), c);
        if (!(p in cur)) g.index[p] = c;
      }
      if (sub === 'pop') g.stash.splice(n, 1);
      SUBS.status(g, ctx, []);
      if (sub === 'pop') out(ctx, (isEngineEnglish() ? `Dropped refs/stash@{${n}}` : `已丟棄 refs/stash@{${n}}`));
      return 0;
    }
    return fail(ctx, (isEngineEnglish() ? `error: Unsupported git stash subcommand ${sub} (use push, list, pop, apply, or drop)` : `error: 不支援 git stash ${sub}（可以用 push、list、pop、apply、drop）`), 1);
  },

  reflog(g, ctx) {
    if (!g.reflog.length) {
      ctx.err.push(line(engineText('（還沒有紀錄）', "(No entries yet.)"), 'dim'));
      return 0;
    }
    const list = [...g.reflog].reverse();
    list.forEach((r, i) => ctx.out.push(segs({ text: short(r.id), cls: 'hash' }, { text: ` HEAD@{${i}}: `, cls: 'deco' }, { text: r.msg })));
    return 0;
  },

  bisect(g, ctx, args) {
    const { fs } = ctx.world;
    const sub = args[0];
    const head = headId(g);
    if (sub === 'start') {
      if (busy(ctx, g)) return 1;
      if (!head) return fail(ctx, engineText('fatal: 還沒有任何提交', "fatal: No commits yet"));
      g.bisect = { bad: null, good: [], orig: { ...g.head } as Head, found: null };
      for (const [i, r] of args.slice(1).entries()) {
        const id = resolveRef(g, r);
        if (!id) return fail(ctx, (isEngineEnglish() ? `fatal: unknown revision '${r}'` : `fatal: 不認得的參考 '${r}'`));
        if (i === 0) g.bisect.bad = id;
        else g.bisect.good.push(id);
      }
      out(ctx, engineText('開始二分搜尋：請用 git bisect bad 標記壞掉的版本，用 git bisect good 標記正常的版本。', "Bisect started. Use git bisect bad for a failing version and git bisect good for a working version."));
      return bisectStep(g, ctx);
    }
    if (!g.bisect) return fail(ctx, engineText('還沒開始二分搜尋，請先執行 git bisect start', "Run git bisect start first."), 1);
    if (sub === 'reset') {
      const orig = g.bisect.orig;
      const target = orig.kind === 'branch' ? g.branches[orig.name] : orig.id;
      switchTree(fs, g, treeOf(g, head), treeOf(g, target));
      g.head = orig;
      g.bisect = null;
      logHead(g, 'checkout: bisect reset');
      out(ctx, (isEngineEnglish() ? `Bisect ended. Returned to ${orig.kind === 'branch' ? orig.name : short(orig.id)}.` : `二分搜尋結束，已經回到 ${orig.kind === 'branch' ? orig.name : short(orig.id)}。`));
      return 0;
    }
    if (sub === 'bad' || sub === 'good' || sub === 'new' || sub === 'old') {
      const ref = args[1];
      const id = ref ? resolveRef(g, ref) : head;
      if (!id) return fail(ctx, (isEngineEnglish() ? `fatal: unknown revision '${ref}'` : `fatal: 不認得的參考 '${ref}'`));
      if (sub === 'bad' || sub === 'new') g.bisect.bad = id;
      else g.bisect.good.push(id);
      return bisectStep(g, ctx);
    }
    return fail(ctx, engineText('用法：git bisect start | bad | good | reset', "Usage: git bisect start | bad | good | reset"), 1);
  },

  config(_g, ctx, args) {
    const keys = args.filter((a) => !a.startsWith('--'));
    if (keys[0] === 'user.name' || keys[0] === 'user.email') {
      if (keys.length === 1) out(ctx, keys[0] === 'user.name' ? 'apprentice' : 'apprentice@shellandia');
      else ctx.err.push(line(engineText('（遊戲裡的作者固定是 you，這個設定只是示範，在真正的電腦上才會生效）', "(The simulator uses a fixed author. This setting takes effect in a real repository.)"), 'dim'));
      return 0;
    }
    return fail(ctx, engineText('這個遊戲只模擬 git config user.name 和 user.email', "This simulator only supports git config user.name and user.email."), 1);
  },
};

for (const remote of ['push', 'pull', 'fetch', 'clone', 'remote']) {
  SUBS[remote] = (_g, ctx) => fail(ctx, (isEngineEnglish() ? `git ${remote}: Remote operations are unavailable in this offline simulator. In a real project, ${remote === 'push' ? engineText('push 會把提交上傳到 GitHub 之類的遠端', "push uploads commits to a remote such as GitHub") : engineText('這個指令會和遠端儲存庫交換資料', "this command exchanges data with a remote repository")}.` : `git ${remote}：這台電腦沒有連網路，遊戲裡不能用遠端指令。在真正的專案裡，${remote === 'push' ? engineText('push 會把提交上傳到 GitHub 之類的遠端', "push uploads commits to a remote such as GitHub") : engineText('這個指令會和遠端儲存庫交換資料', "this command exchanges data with a remote repository")}。`), 1);
}

function decorations(g: GitData, id: string): string {
  const labels: string[] = [];
  const cur = currentBranch(g);
  if (g.head.kind === 'detached' && g.head.id === id) labels.push('HEAD');
  for (const b of branchesAt(g, id)) labels.push(b === cur ? `HEAD -> ${b}` : b);
  labels.sort((a, b) => (a.startsWith('HEAD') ? -1 : b.startsWith('HEAD') ? 1 : 0));
  return labels.join(', ');
}

function createAndSwitch(g: GitData, ctx: Ctx, name: string, start: string | undefined, force: boolean): number {
  if (busy(ctx, g)) return 1;
  if (!isValidBranchName(name)) return fail(ctx, (isEngineEnglish() ? `fatal: '${name}' is not a valid branch name (spaces and leading - or . are not allowed)` : `fatal: '${name}' 不是合法的分支名稱（不能有空白，也不能用 - 或 . 開頭）`));
  if (g.branches[name] && !force) return fail(ctx, (isEngineEnglish() ? `fatal: branch '${name}' already exists` : `fatal: 分支 '${name}' 已經存在`));
  const head = headId(g);
  if (!head && !start) {
    // 還沒有提交：只是換掉還沒誕生的分支名稱
    g.head = { kind: 'branch', name };
    g.branchOrder = [name, ...g.branchOrder.filter((b) => b !== name)];
    out(ctx, (isEngineEnglish() ? `Switched to a new branch '${name}'` : `已切換到新分支 '${name}'`));
    return 0;
  }
  const id = start ? resolveRef(g, start) : head;
  if (!id) return fail(ctx, (isEngineEnglish() ? `fatal: not a valid commit: '${start}'` : `fatal: 不是有效的提交：'${start}'`));
  if (id !== head) {
    const code = switchTo(g, ctx, id, { kind: 'detached', id }, start ?? '', true);
    if (code) return code;
  }
  g.branches[name] = id;
  if (!g.branchOrder.includes(name)) g.branchOrder.push(name);
  g.head = { kind: 'branch', name };
  logHead(g, `checkout: moving to ${name}`);
  out(ctx, (isEngineEnglish() ? `Switched to a new branch '${name}'` : `已切換到新分支 '${name}'`));
  return 0;
}

function switchTo(g: GitData, ctx: Ctx, id: string | null, head: Head, label: string, quiet = false): number {
  const { fs } = ctx.world;
  if (busy(ctx, g)) return 1;
  const cur = currentBranch(g);
  if (head.kind === 'branch' && cur === head.name) {
    out(ctx, (isEngineEnglish() ? `Already on '${head.name}'` : `已經位於 '${head.name}'`));
    return 0;
  }
  const from = treeOf(g, headId(g));
  const to = treeOf(g, id);
  const blockers = checkoutBlockers(fs, g, to);
  if (blockers.overwritten.length || blockers.untracked.length) {
    if (blockers.overwritten.length) {
      fail(ctx, engineText('error: 你對下列檔案的修改會被切換動作蓋掉：', "error: Your changes to the following files would be overwritten by checkout:"), 1);
      for (const p of blockers.overwritten) ctx.err.push(line(`\t${shown(ctx, g, p)}`, 'err'));
    }
    if (blockers.untracked.length) {
      fail(ctx, engineText('error: 工作目錄裡下列未追蹤的檔案會被切換動作蓋掉：', "error: The following untracked working tree files would be overwritten by checkout:"), 1);
      for (const p of blockers.untracked) ctx.err.push(line(`\t${shown(ctx, g, p)}`, 'err'));
    }
    hint(ctx, engineText('提示：先 git commit 或 git stash 你的修改，再切換。', "Hint: Commit or stash your changes before switching."));
    return 1;
  }
  const keep = locallyChanged(fs, g);
  const fromLabel = cur ?? short(headId(g) ?? '');
  switchTree(fs, g, from, to, keep);
  g.head = head;
  logHead(g, `checkout: moving from ${fromLabel} to ${head.kind === 'branch' ? head.name : label}`);
  if (quiet) return 0;
  if (head.kind === 'branch') out(ctx, (isEngineEnglish() ? `Switched to branch '${head.name}'` : `已切換到分支 '${head.name}'`));
  else {
    out(ctx, (isEngineEnglish() ? `Note: switching to '${label}'.` : `注意：正在切換到 '${label}'。`));
    out(ctx, '');
    out(ctx, engineText('你現在處於「分離 HEAD」狀態：可以到處看看、做實驗，', "You are in detached HEAD state. You can inspect the files or experiment here."), 'warn');
    out(ctx, engineText('但在這裡做的提交不屬於任何分支。想保留的話，用 git switch -c <新分支名稱> 建立分支。', "Commits made here belong to no branch. Use git switch -c <new-branch> to keep them."), 'warn');
    out(ctx, engineText('要回去的時候，輸入 git switch main（或其他分支）。', "Use git switch main (or another branch) to return."), 'warn');
    out(ctx, '');
    out(ctx, (isEngineEnglish() ? `HEAD is now at ${short(head.id)} ${firstLine(g.commits[head.id].message)}` : `HEAD 目前位於 ${short(head.id)} ${firstLine(g.commits[head.id].message)}`));
  }
  const kept = [...keep].filter((p) => (p in to) || (p in from));
  if (kept.length) for (const p of kept) out(ctx, `M\t${shown(ctx, g, p)}`, 'del');
  return 0;
}

function restoreFiles(g: GitData, ctx: Ctx, files: string[], src: string | null, fromCommit: boolean, srcLabel?: string): number {
  const { fs } = ctx.world;
  if (fromCommit && !src) return fail(ctx, (isEngineEnglish() ? `fatal: unknown revision '${srcLabel}'` : `fatal: 不認得的參考 '${srcLabel}'`));
  const source: Tree = fromCommit ? treeOf(g, src) : g.index;
  let code = 0;
  for (const f of files) {
    const r = toRel(ctx, g, f);
    const hits = r === null ? [] : Object.keys(source).filter((p) => under(p, r));
    if (!hits.length) {
      code = fail(ctx, (isEngineEnglish() ? `error: pathspec '${f}' did not match any file known to Git` : `error: 路徑規格 '${f}' 不符合任何 git 已知的檔案`), 1);
      continue;
    }
    for (const p of hits) {
      fs.write(join(g.root, p), source[p]);
      if (fromCommit) g.index[p] = source[p];
    }
  }
  if (!code) ctx.err.push(line((isEngineEnglish() ? `(Restored: ${files.join(', ')})` : `（已還原：${files.join('、')}）`), 'dim'));
  return code;
}

function pick(g: GitData, ctx: Ctx, args: string[], kind: 'revert' | 'cherry-pick'): number {
  const { fs } = ctx.world;
  if (args.includes('--abort')) {
    if (!g.pick) return fail(ctx, (isEngineEnglish() ? `fatal: No ${kind} in progress` : `fatal: 目前沒有進行中的 ${kind}`));
    hardReset(ctx, g, treeOf(g, headId(g)));
    g.pick = null;
    out(ctx, (isEngineEnglish() ? `Aborted ${kind}.` : `已放棄 ${kind}。`));
    return 0;
  }
  if (args.includes('--continue')) {
    if (!g.pick) return fail(ctx, (isEngineEnglish() ? `fatal: No ${kind} in progress` : `fatal: 目前沒有進行中的 ${kind}`));
    return SUBS.commit(g, ctx, []);
  }
  const ref = args.filter((a) => !a.startsWith('-'))[0];
  if (!ref) return fail(ctx, (isEngineEnglish() ? `Usage: git ${kind} <commit>` : `用法：git ${kind} <提交>`), 129);
  if (busy(ctx, g)) return 1;
  const id = resolveRef(g, ref);
  if (!id) return fail(ctx, (isEngineEnglish() ? `fatal: unknown revision '${ref}'` : `fatal: 不認得的提交 '${ref}'`));
  const head = headId(g);
  if (!head) return fail(ctx, engineText('fatal: 目前的分支還沒有任何提交', "fatal: The current branch has no commits."));
  if (trackedChanges(ctx, g)) {
    fail(ctx, (isEngineEnglish() ? `error: You have uncommitted changes. Commit or stash them before ${kind}.` : `error: 你有還沒提交的修改，請先 commit 或 stash 再 ${kind}。`), 1);
    return 1;
  }
  const c = g.commits[id];
  if (c.parents.length > 1) return fail(ctx, (isEngineEnglish() ? `error: This simulator does not support ${kind} on merge commits.` : `error: 這個遊戲不支援 ${kind} 合併提交`), 1);
  const parentTree = treeOf(g, c.parents[0] ?? null);
  const oursTree = treeOf(g, head);
  const message = kind === 'revert' ? `Revert "${firstLine(c.message)}"\n\nThis reverts commit ${c.id}.` : c.message;
  const merged =
    kind === 'revert'
      ? mergeTrees(c.tree, oursTree, parentTree, 'HEAD', `parent of ${short(id)}`)
      : mergeTrees(parentTree, oursTree, c.tree, 'HEAD', `${short(id)} (${firstLine(c.message)})`);
  if (merged.conflicts.length) {
    writeConflicts(ctx, g, merged, oursTree);
    g.pick = { kind, id, message, conflicts: [...merged.conflicts] };
    fail(ctx, (isEngineEnglish() ? `error: could not apply ${short(id)}... ${firstLine(c.message)}` : `error: 無法套用 ${short(id)}... ${firstLine(c.message)}`), 1);
    hint(ctx, (isEngineEnglish() ? `Hint: Fix and stage conflicts, then run git ${kind} --continue or git ${kind} --abort.` : `提示：修正衝突後 git add 檔案，再執行 git ${kind} --continue；或用 git ${kind} --abort 放棄。`));
    return 1;
  }
  if (JSON.stringify(Object.entries(merged.tree).sort()) === JSON.stringify(Object.entries(oursTree).sort())) {
    return fail(ctx, (isEngineEnglish() ? `This ${kind} made no changes (it may already have been applied).` : `這個 ${kind} 之後沒有任何變化（可能已經套用過了）。`), 1);
  }
  switchTree(fs, g, oursTree, merged.tree);
  const nc = createCommit(g, [head], message, merged.tree);
  advanceHead(g, nc.id);
  logHead(g, `${kind}: ${firstLine(message)}`);
  commitLine(ctx, g, nc, oursTree);
  return 0;
}

/** 重定基底：一個一個重播提交，遇到衝突就停下來。 */
function replay(g: GitData, ctx: Ctx): number {
  const { fs } = ctx.world;
  const r = g.rebase!;
  while (r.todo.length) {
    const id = r.todo.shift()!;
    const c = g.commits[id];
    const head = headId(g)!;
    const oursTree = treeOf(g, head);
    const merged = mergeTrees(treeOf(g, c.parents[0] ?? null), oursTree, c.tree, 'HEAD', `${short(id)} (${firstLine(c.message)})`);
    if (merged.conflicts.length) {
      writeConflicts(ctx, g, merged, oursTree);
      r.current = id;
      r.conflicts = [...merged.conflicts];
      fail(ctx, (isEngineEnglish() ? `error: could not apply ${short(id)}... ${firstLine(c.message)}` : `error: 無法套用 ${short(id)}... ${firstLine(c.message)}`), 1);
      hint(ctx, engineText('提示：修正衝突後用 git add <檔案> 標記為已解決，再執行 git rebase --continue。', "Hint: Fix conflicts, use git add <file> to mark each one resolved, then run git rebase --continue."));
      hint(ctx, engineText('　　　想放棄的話，執行 git rebase --abort 回到開始之前。', "      To return to the pre-rebase state, run git rebase --abort."));
      return 1;
    }
    if (JSON.stringify(Object.entries(merged.tree).sort()) === JSON.stringify(Object.entries(oursTree).sort())) {
      ctx.err.push(line((isEngineEnglish() ? `(Skipped ${short(id)}: the changes are already present.)` : `（略過 ${short(id)}：內容已經在上面了）`), 'dim'));
      continue;
    }
    switchTree(fs, g, oursTree, merged.tree);
    const nc = createCommit(g, [head], c.message, merged.tree);
    g.head = { kind: 'detached', id: nc.id };
    logHead(g, `rebase (pick): ${firstLine(c.message)}`);
  }
  const tip = headId(g)!;
  if (r.branch) {
    g.branches[r.branch] = tip;
    g.head = { kind: 'branch', name: r.branch };
  }
  logHead(g, `rebase (finish): returning to refs/heads/${r.branch ?? 'HEAD'}`);
  g.rebase = null;
  out(ctx, (isEngineEnglish() ? `Successfully rebased and updated refs/heads/${r.branch ?? 'HEAD'}.` : `成功重定基底並更新 refs/heads/${r.branch ?? 'HEAD'}。`), 'ok');
  ctx.err.push(line(engineText('（原本的提交被複製成新的提交，接在新的基底後面；舊的提交沒有分支指著，會漸漸淡出）', "(The original commits were copied onto the new base. The old commits are no longer referenced by the branch.)"), 'dim'));
  return 0;
}

function bisectStep(g: GitData, ctx: Ctx): number {
  const { fs } = ctx.world;
  const b = g.bisect!;
  if (!b.bad || !b.good.length) {
    out(ctx, b.bad ? engineText('還需要至少一個正常的版本（git bisect good <提交>）', "Need at least one working version (git bisect good <commit>)") : engineText('還需要一個壞掉的版本（git bisect bad）', "Need a failing version (git bisect bad)"), 'dim');
    return 0;
  }
  const excluded = new Set<string>();
  for (const good of b.good) for (const id of ancestors(g, good)) excluded.add(id);
  const candidates = [...ancestors(g, b.bad)].filter((id) => !excluded.has(id)).sort((x, y) => g.commits[x].seq - g.commits[y].seq);
  if (!candidates.length) return fail(ctx, engineText('標記互相矛盾：壞掉的版本比正常的版本還早？', "Inconsistent labels: the bad version comes before the good version."), 1);
  if (candidates.length === 1) {
    const id = candidates[0];
    b.found = id;
    ctx.out.push(segs({ text: short(id), cls: 'hash' }, { text: engineText(' 是第一個壞掉的提交', " is the first bad commit"), cls: 'warn' }));
    out(ctx, `    ${firstLine(g.commits[id].message)}`);
    ctx.err.push(line(engineText('（找到了！用 git bisect reset 結束搜尋、回到原本的分支）', "(Use git bisect reset to end the search and return to your branch.)"), 'dim'));
    ctx.events.push({ type: 'extra', name: 'bisect-found', args: [id, firstLine(g.commits[id].message)], ok: true });
    return 0;
  }
  const mid = candidates[Math.floor((candidates.length - 1) / 2)];
  const remaining = candidates.length - 1;
  const steps = Math.ceil(Math.log2(candidates.length));
  const head = headId(g);
  switchTree(fs, g, treeOf(g, head), treeOf(g, mid));
  g.head = { kind: 'detached', id: mid };
  logHead(g, `checkout: bisect ${short(mid)}`);
  out(ctx, (isEngineEnglish() ? `Bisecting: About ${remaining} revisions left to test after this one (roughly ${steps} steps).` : `二分搜尋中：這個版本之後大約還剩 ${remaining} 個版本要測（大約 ${steps} 步）`));
  ctx.out.push(segs({ text: `[${short(mid)}]`, cls: 'hash' }, { text: ' ' + firstLine(g.commits[mid].message) }));
  ctx.err.push(line(engineText('（現在檔案已經換成這個版本。檢查看看正不正常，再輸入 git bisect good 或 git bisect bad）', "(The files now reflect this revision. Test it, then run git bisect good or git bisect bad.)"), 'dim'));
  return 0;
}

function gitInit(ctx: Ctx, args: string[]): number {
  const { world } = ctx;
  const dir = args.filter((a) => !a.startsWith('-'))[0];
  const root = dir ? resolvePath(world.cwd, dir) : world.cwd;
  if (world.git) {
    if (world.git.root === root || isInside(root, world.git.root)) {
      out(ctx, (isEngineEnglish() ? `Reinitialized existing Git repository in ${displayPath(world.git.root)}/.git/` : `已重新初始化既有的 Git 儲存庫於 ${displayPath(world.git.root)}/.git/`));
      ctx.events.push({ type: 'git', sub: 'init', ok: true, args });
      return 0;
    }
    return fail(ctx, (isEngineEnglish() ? `This simulator supports one Git repository at a time (already in ${displayPath(world.git.root)}).` : `這個遊戲一次只能有一個 Git 儲存庫（已經在 ${displayPath(world.git.root)}）`), 1);
  }
  if (dir) world.fs.mkdirp(root);
  if (!world.fs.isDir(root)) return fail(ctx, (isEngineEnglish() ? `fatal: cannot create '${dir}'` : `fatal: 無法建立 '${dir}'`));
  world.git = newRepo(root);
  world.fs.mkdirp(join(root, '.git'));
  syncGitDir(world);
  out(ctx, (isEngineEnglish() ? `Initialized empty Git repository in ${displayPath(root)}/.git/` : `已初始化空的 Git 儲存庫於 ${displayPath(root)}/.git/`));
  ctx.err.push(line(engineText('（多了一個隱藏的 .git 資料夾，所有版本都存在裡面。用 ls -a 可以看到它）', "(Git stores version history in the hidden .git directory. Use ls -a to see it.)"), 'dim'));
  ctx.events.push({ type: 'git', sub: 'init', ok: true, args });
  return 0;
}

export function runGit(ctx: Ctx, args: string[]): number {
  const [sub, ...rest] = args;
  if (!sub || sub === 'help' || sub === '--help' || sub === '-h') {
    out(ctx, engineText('用法：git <指令> [參數]', "Usage: git <command> [arguments]"), 'info');
    out(ctx, engineText('這個遊戲支援：', 'Supported commands: ') + GIT_SUBCOMMANDS.filter((s) => s !== 'help').join(engineText('、', ', ')));
    out(ctx, engineText('想看某個指令的說明，輸入 man git，或 man git commit。', "Use man git or man git commit to read command documentation."), 'dim');
    return 0;
  }
  if (sub === '--version' || sub === 'version') {
    out(ctx, engineText('git version 2.49.0（Shell Quest 模擬版）', "git version 2.49.0 (Shell Quest simulator)"));
    return 0;
  }
  if (sub === 'init') return gitInit(ctx, rest);
  const { world } = ctx;
  const g = world.git;
  const fn = Object.prototype.hasOwnProperty.call(SUBS, sub) ? SUBS[sub] : undefined;
  if (!fn) {
    const guess = suggest(sub, Object.keys(SUBS));
    ctx.events.push({ type: 'git', sub, ok: false, args: rest });
    return fail(ctx, (isEngineEnglish() ? `git: '${sub}' is not a git command. ${guess ? (isEngineEnglish() ? `Did you mean git ${guess}?` : `你是不是要輸入 git ${guess}？`) : engineText('輸入 git help 看看有哪些指令。', "Use git help to see the available commands.")}` : `git：'${sub}' 不是 git 指令。${guess ? (isEngineEnglish() ? `Did you mean git ${guess}?` : `你是不是要輸入 git ${guess}？`) : engineText('輸入 git help 看看有哪些指令。', "Use git help to see the available commands.")}`), 1);
  }
  if (!g || !isInside(world.cwd, g.root)) {
    ctx.events.push({ type: 'git', sub, ok: false, args: rest });
    fail(ctx, engineText('fatal: 這裡不是 Git 儲存庫（上層資料夾也不是）', "fatal: not a git repository (or any parent directory)"));
    hint(ctx, g ? (isEngineEnglish() ? `Hint: The repository is in ${displayPath(g.root)}. Use cd to go there first.` : `提示：儲存庫在 ${displayPath(g.root)}，先 cd 過去。`) : engineText('提示：先用 git init 建立儲存庫。', "Hint: Use git init to create a repository."));
    return 128;
  }
  const code = fn(g, ctx, rest);
  ctx.events.push({ type: 'git', sub, ok: code === 0, args: rest });
  return code;
}

/** 讓 .git 資料夾裡看得到 HEAD 和分支檔案（cat .git/HEAD 會印出 ref: refs/heads/main）。 */
export function syncGitDir(world: World): void {
  const g = world.git;
  if (!g) return;
  const dir = join(g.root, '.git');
  if (!world.fs.isDir(dir)) {
    // .git 被刪掉，整個儲存庫就消失了
    world.git = null;
    return;
  }
  const { fs } = world;
  fs.write(join(dir, 'HEAD'), g.head.kind === 'branch' ? `ref: refs/heads/${g.head.name}\n` : `${g.head.id}\n`);
  fs.mkdirp(join(dir, 'objects'));
  fs.mkdirp(join(dir, 'refs/heads'));
  const heads = join(dir, 'refs/heads');
  for (const e of fs.children(heads)) if (!e.dir && !(e.name in g.branches)) fs.remove(e.path);
  for (const [b, id] of Object.entries(g.branches)) fs.write(join(heads, b), `${id}\n`);
}

/**
 * QA：Git 進階指令（reflog 與 HEAD@{N}、git show --stat、git bisect）行為測試。
 * 標準是真實 git 2.4x 的行為（狀態變化與結束碼）；訊息是中文，只比對意思。
 * 還沒修好的差異以 it.skip 標記並寫上 QA-G 編號（接續第一批的 QA-G01～G05）。
 */
import { describe, expect, it } from 'vitest';
import { currentBranch, headId } from '../src/engine/git';
import { HOME } from '../src/engine/path';
import { runLine } from '../src/engine/shell';
import type { World } from '../src/engine/types';
import { buildVfs } from '../src/engine/vfs';

const R = `${HOME}/tower`;

function repo(): World {
  return { fs: buildVfs(HOME, { 'tower/readme.txt': 'tower\n' }), cwd: R, git: null };
}

/** 每一步都必須成功，失敗時把訊息印出來方便除錯。 */
function ok(w: World, ...cmds: string[]) {
  for (const c of cmds) {
    const r = runLine(w, c);
    if (!r.ok) throw new Error(`指令失敗：${c}\n${r.lines.map((l) => l.text).join('\n')}`);
  }
}

const text = (w: World, cmd: string) => runLine(w, cmd).lines.map((l) => l.text).join('\n');
const head = (w: World) => headId(w.git!)!;
const msg = (w: World, id = head(w)) => w.git!.commits[id].message;
const file = (w: World, rel: string) => w.fs.read(`${R}/${rel}`);

/** c1、c2、c3 三個提交，f.txt 依序是 v1、v2、v3。 */
function threeCommits(): World {
  const w = repo();
  ok(w, 'git init', 'echo v1 > f.txt', 'git add .', 'git commit -m c1');
  ok(w, 'echo v2 > f.txt', 'git commit -am c2');
  ok(w, 'echo v3 > f.txt', 'git commit -am c3');
  return w;
}

describe('git reflog 與 HEAD@{N}', () => {
  it('reflog 由新到舊列出 HEAD 的每一次移動', () => {
    const w = threeCommits();
    const lines = text(w, 'git reflog').split('\n');
    expect(lines).toHaveLength(3);
    expect(lines[0]).toMatch(/HEAD@\{0\}: commit: c3$/);
    expect(lines[1]).toMatch(/HEAD@\{1\}: commit: c2$/);
    expect(lines[2]).toMatch(/HEAD@\{2\}: commit \(initial\): c1$/);
  });

  it('reset --hard 走錯之後，用 HEAD@{1} 救回原本的提交與檔案', () => {
    const w = threeCommits();
    const c3 = head(w);
    ok(w, 'git reset --hard HEAD~2');
    expect(file(w, 'f.txt')).toBe('v1\n');
    expect(text(w, 'git reflog').split('\n')[0]).toMatch(/HEAD@\{0\}: reset: moving to HEAD~2$/);
    ok(w, 'git reset --hard HEAD@{1}');
    expect(head(w)).toBe(c3);
    expect(file(w, 'f.txt')).toBe('v3\n');
    // 救回這一步本身也會記進 reflog
    expect(text(w, 'git reflog').split('\n')[0]).toMatch(/HEAD@\{0\}: reset: moving to HEAD@\{1\}$/);
  });

  it('切換分支也會留下紀錄；HEAD@{N} 可以接 ~、可以拿來開救援分支', () => {
    const w = threeCommits();
    const c2 = w.git!.commits[head(w)].parents[0];
    const c1 = w.git!.commits[c2].parents[0];
    ok(w, 'git switch -c feature');
    // HEAD@{0} 切到 feature（同一個提交）、HEAD@{1} c3、HEAD@{2} c2
    expect(text(w, 'git reflog').split('\n')[0]).toContain('HEAD@{0}: checkout');
    expect(text(w, 'git log --oneline -1 HEAD@{2}')).toContain('c2');
    expect(text(w, 'git log --oneline -1 HEAD@{2}~1')).toContain('c1');
    ok(w, 'git branch rescue HEAD@{2}');
    expect(w.git!.branches.rescue).toBe(c2);
    ok(w, 'git branch old HEAD@{1}~2');
    expect(w.git!.branches.old).toBe(c1);
  });

  it('HEAD@{1} 不會被 shell 的大括號展開改掉；超出紀錄範圍要失敗', () => {
    const w = threeCommits();
    expect(text(w, 'echo HEAD@{1}')).toBe('HEAD@{1}');
    const r = runLine(w, 'git show --stat HEAD@{99}');
    expect(r.ok).toBe(false);
  });
});

describe('git show --stat', () => {
  function changed(): World {
    const w = repo();
    ok(w, 'git init', "printf 'l1\\nl2\\nl3\\n' > f.txt", 'echo x > g.txt', 'git add .', 'git commit -m init');
    ok(w, "printf 'l1\\nL2\\nl3\\nl4\\n' > f.txt", 'git rm g.txt', 'git commit -am change');
    return w;
  }

  it('顯示提交編號、訊息與變動的檔案清單，不印出內容差異', () => {
    const w = changed();
    const out = text(w, 'git show --stat');
    expect(out).toContain(`commit ${head(w)}`);
    expect(out).toContain('change');
    expect(out).toContain('f.txt');
    expect(out).toContain('g.txt');
    expect(out).toMatch(/2 個檔案變更/);
    // --stat 只要統計，不要 +L2 這種逐行差異
    expect(out).not.toMatch(/^\+L2$/m);
    expect(out).not.toMatch(/^-l2$/m);
  });

  it('可以指定舊提交；根提交列出所有新檔案', () => {
    const w = changed();
    const out = text(w, 'git show --stat HEAD~1');
    expect(out).toContain('init');
    expect(out).toContain('f.txt');
    expect(out).toContain('g.txt');
    expect(out).toContain('readme.txt');
  });

  it.skip('每個檔案後面要顯示變動行數（file | 3 ++-）', () => {
    // QA-G06（未修，低）：模擬器只印 f.txt | ++-，少了中間的行數；git commit 的統計也一樣
    // git：  f.txt | 3 ++-
    const w = changed();
    expect(text(w, 'git show --stat')).toMatch(/f\.txt\s*\|\s*3 \+\+-/);
  });

  it.skip('git show <提交>:<檔案> 印出那個版本的檔案內容', () => {
    // QA-G07（未修）：回「fatal: 不認得的參考 'HEAD:f.txt'」，讓人以為 HEAD 打錯；這是查看舊版檔案最常用的寫法
    const w = changed();
    expect(text(w, 'git show HEAD:f.txt')).toBe('l1\nL2\nl3\nl4');
    expect(text(w, 'git show HEAD~1:g.txt')).toBe('x');
  });
});

describe('git bisect', () => {
  /** C1～C8，從 C5 開始 shield.txt 壞掉（POWER=0）。回傳各提交編號。 */
  function history(): { w: World; ids: string[] } {
    const w = repo();
    const ids: string[] = [];
    ok(w, 'git init');
    for (let i = 1; i <= 8; i++) {
      ok(w, `echo POWER=${i >= 5 ? 0 : 100} > shield.txt`, `echo ${i} > counter.txt`, 'git add .', `git commit -m C${i}`);
      ids.push(head(w));
    }
    return { w, ids };
  }

  it('依檔案內容標記 good／bad，3 步內找到第一個壞掉的提交 C5', () => {
    const { w, ids } = history();
    ok(w, 'git bisect start', 'git bisect bad', `git bisect good ${ids[0]}`);
    let steps = 0;
    let last = '';
    while (!w.git!.bisect!.found && steps < 10) {
      const broken = file(w, 'shield.txt') === 'POWER=0\n';
      last = text(w, broken ? 'git bisect bad' : 'git bisect good');
      steps++;
    }
    expect(w.git!.bisect!.found).toBe(ids[4]);
    expect(msg(w, ids[4])).toBe('C5');
    expect(steps).toBeLessThanOrEqual(3);
    expect(last).toContain(ids[4].slice(0, 7));
    expect(last).toContain('第一個壞掉的提交');
  });

  it('git bisect start <壞> <好> 一次給齊，馬上跳到中間的版本（HEAD 分離）', () => {
    const { w, ids } = history();
    ok(w, `git bisect start ${ids[7]} ${ids[0]}`);
    expect(w.git!.head.kind).toBe('detached');
    expect(ids.slice(1, 7)).toContain(head(w));
    expect(text(w, 'git status')).toContain('二分搜尋');
  });

  it('bisect reset 回到原本的分支，檔案也回到最新版', () => {
    const { w, ids } = history();
    ok(w, 'git bisect start', 'git bisect bad', `git bisect good ${ids[0]}`);
    expect(w.git!.head.kind).toBe('detached');
    ok(w, 'git bisect reset');
    expect(currentBranch(w.git!)).toBe('main');
    expect(head(w)).toBe(ids[7]);
    expect(file(w, 'counter.txt')).toBe('8\n');
    expect(w.git!.bisect).toBeNull();
  });

  it('還沒 start 就標記、或標記互相矛盾：失敗', () => {
    const { w, ids } = history();
    expect(runLine(w, 'git bisect good').ok).toBe(false);
    ok(w, 'git bisect start');
    ok(w, `git bisect bad ${ids[0]}`);
    // 「好的」比「壞的」還新：真實 git 會回 some good revs are not ancestors of the bad rev
    expect(runLine(w, `git bisect good ${ids[7]}`).ok).toBe(false);
  });
});

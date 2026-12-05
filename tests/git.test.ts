import { describe, expect, it } from 'vitest';
import { currentBranch, headId, treeOf } from '../src/engine/git';
import { HOME } from '../src/engine/path';
import { runLine } from '../src/engine/shell';
import type { World } from '../src/engine/types';
import { buildVfs } from '../src/engine/vfs';

const R = HOME + '/shop';

function repo(): World {
  const w: World = { fs: buildVfs(HOME, { 'shop/menu.txt': '珍奶 55\n紅茶 30\n', 'shop/note.txt': 'hi\n' }), cwd: R, git: null };
  return w;
}

function run(w: World, ...cmds: string[]) {
  let last = runLine(w, '');
  for (const c of cmds) last = runLine(w, c);
  return last;
}

const text = (w: World, cmd: string) => runLine(w, cmd).lines.map((l) => l.text).join('\n');

function committed(): World {
  const w = repo();
  run(w, 'git init', 'git add .', 'git commit -m "first"');
  return w;
}

describe('git 基礎', () => {
  it('init 建立 .git，git 指令在儲存庫外會報錯', () => {
    const w = repo();
    w.cwd = HOME;
    expect(runLine(w, 'git status').ok).toBe(false);
    w.cwd = R;
    expect(run(w, 'git init').ok).toBe(true);
    expect(w.fs.isDir(R + '/.git')).toBe(true);
    expect(w.fs.read(R + '/.git/HEAD')).toBe('ref: refs/heads/main\n');
  });

  it('add 與 commit：沒有 add 就不能 commit', () => {
    const w = repo();
    run(w, 'git init');
    expect(runLine(w, 'git commit -m "x"').ok).toBe(false);
    run(w, 'git add menu.txt');
    expect(w.git!.index['menu.txt']).toBe('珍奶 55\n紅茶 30\n');
    expect(run(w, 'git commit -m "加入菜單"').ok).toBe(true);
    const h = headId(w.git!)!;
    expect(w.git!.commits[h].message).toBe('加入菜單');
    expect(Object.keys(treeOf(w.git!, h))).toEqual(['menu.txt']);
  });

  it('commit 說明沒加引號會提醒', () => {
    const w = repo();
    run(w, 'git init', 'git add .');
    expect(text(w, 'git commit -m 加入 菜單')).toContain('要加引號');
  });

  it('status 顯示未追蹤、已暫存、已修改', () => {
    const w = committed();
    run(w, 'echo 冬瓜 20 >> menu.txt', 'touch new.txt');
    const s = text(w, 'git status');
    expect(s).toContain('尚未暫存的變更');
    expect(s).toContain('未追蹤的檔案');
    run(w, 'git add menu.txt');
    expect(text(w, 'git status')).toContain('要提交的變更');
    expect(text(w, 'git status -s')).toContain('M  menu.txt');
  });

  it('diff 與 diff --staged', () => {
    const w = committed();
    run(w, 'echo 冬瓜 20 >> menu.txt');
    expect(text(w, 'git diff')).toContain('+冬瓜 20');
    run(w, 'git add menu.txt');
    expect(text(w, 'git diff')).toContain('沒有差異');
    expect(text(w, 'git diff --staged')).toContain('+冬瓜 20');
  });

  it('log 與 log --oneline', () => {
    const w = committed();
    run(w, 'echo a >> note.txt', 'git commit -am "second"');
    const l = text(w, 'git log --oneline');
    expect(l.split('\n')).toHaveLength(2);
    expect(l).toContain('(HEAD -> main) second');
  });

  it('.gitignore 會讓 git add . 略過檔案，明確指定會提醒', () => {
    const w = committed();
    run(w, 'echo "KEY=abc" > .env', 'echo .env > .gitignore', 'git add .');
    expect(w.git!.index['.env']).toBeUndefined();
    expect(w.git!.index['.gitignore']).toBeDefined();
    expect(runLine(w, 'git add .env').ok).toBe(false);
    expect(text(w, 'git status')).not.toContain('.env\n');
  });

  it('rm --cached 只取消追蹤，檔案還在', () => {
    const w = committed();
    run(w, 'git rm --cached note.txt');
    expect(w.git!.index['note.txt']).toBeUndefined();
    expect(w.fs.isFile(R + '/note.txt')).toBe(true);
  });

  it('restore 與 restore --staged', () => {
    const w = committed();
    run(w, 'echo 壞掉 > menu.txt', 'git add menu.txt', 'git restore --staged menu.txt');
    expect(w.git!.index['menu.txt']).toBe('珍奶 55\n紅茶 30\n');
    run(w, 'git restore menu.txt');
    expect(w.fs.read(R + '/menu.txt')).toBe('珍奶 55\n紅茶 30\n');
  });
});

describe('git 分支與合併', () => {
  it('branch、switch、檔案跟著分支變化', () => {
    const w = committed();
    run(w, 'git switch -c spicy', 'echo 麻辣 > spicy.txt', 'git add .', 'git commit -m "麻辣"');
    expect(currentBranch(w.git!)).toBe('spicy');
    run(w, 'git switch main');
    expect(w.fs.exists(R + '/spicy.txt')).toBe(false);
    run(w, 'git checkout spicy');
    expect(w.fs.isFile(R + '/spicy.txt')).toBe(true);
    expect(text(w, 'git branch')).toContain('* spicy');
  });

  it('有沒提交的修改時，切換分支會被擋下', () => {
    const w = committed();
    run(w, 'git switch -c b2', 'echo v2 > note.txt', 'git commit -am "v2"', 'git switch main', 'echo local > note.txt');
    expect(runLine(w, 'git switch b2').ok).toBe(false);
  });

  it('fast-forward 合併', () => {
    const w = committed();
    run(w, 'git switch -c f', 'echo x > x.txt', 'git add .', 'git commit -m "x"', 'git switch main');
    expect(text(w, 'git merge f')).toContain('Fast-forward');
    expect(w.git!.branches.main).toBe(w.git!.branches.f);
  });

  it('三方合併會建立有兩個父提交的合併提交', () => {
    const w = committed();
    run(w, 'git switch -c f', 'echo x > x.txt', 'git add .', 'git commit -m "x"', 'git switch main', 'echo y > y.txt', 'git add .', 'git commit -m "y"');
    run(w, 'git merge f');
    const m = w.git!.commits[headId(w.git!)!];
    expect(m.parents).toHaveLength(2);
    expect(w.fs.isFile(R + '/x.txt') && w.fs.isFile(R + '/y.txt')).toBe(true);
  });

  it('衝突：寫入衝突標記，解決後 add、commit', () => {
    const w = committed();
    run(w, 'git switch -c sweet', 'echo "珍奶 60" > menu.txt', 'git commit -am "漲價"', 'git switch main', 'echo "珍奶 50" > menu.txt', 'git commit -am "特價"');
    expect(runLine(w, 'git merge sweet').ok).toBe(false);
    expect(w.fs.read(R + '/menu.txt')).toContain('<<<<<<< HEAD');
    expect(runLine(w, 'git commit -m "合併"').ok).toBe(false);
    run(w, 'echo "珍奶 55" > menu.txt', 'git add menu.txt');
    expect(run(w, 'git commit -m "合併"').ok).toBe(true);
    expect(w.git!.merge).toBeNull();
    expect(w.git!.commits[headId(w.git!)!].parents).toHaveLength(2);
  });

  it('merge --abort 回到合併前', () => {
    const w = committed();
    run(w, 'git switch -c s', 'echo "A" > menu.txt', 'git commit -am "A"', 'git switch main', 'echo "B" > menu.txt', 'git commit -am "B"', 'git merge s', 'git merge --abort');
    expect(w.fs.read(R + '/menu.txt')).toBe('B\n');
    expect(w.git!.merge).toBeNull();
  });

  it('branch -d 不能刪除還沒合併的分支，-D 可以', () => {
    const w = committed();
    run(w, 'git switch -c f', 'echo x > x.txt', 'git add .', 'git commit -m "x"', 'git switch main');
    expect(runLine(w, 'git branch -d f').ok).toBe(false);
    expect(runLine(w, 'git branch -D f').ok).toBe(true);
  });

  it('stash 收起修改，pop 拿回來', () => {
    const w = committed();
    run(w, 'echo 改到一半 >> menu.txt', 'git stash');
    expect(w.fs.read(R + '/menu.txt')).toBe('珍奶 55\n紅茶 30\n');
    expect(text(w, 'git stash list')).toContain('stash@{0}');
    run(w, 'git stash pop');
    expect(w.fs.read(R + '/menu.txt')).toContain('改到一半');
    expect(w.git!.stash).toHaveLength(0);
  });
});

describe('git 補救', () => {
  it('reset --soft、--mixed、--hard', () => {
    const w = committed();
    run(w, 'echo 2 >> note.txt', 'git commit -am "second"');
    run(w, 'git reset --soft HEAD~1');
    expect(w.git!.index['note.txt']).toBe('hi\n2\n');
    run(w, 'git commit -m "again"', 'git reset HEAD~1');
    expect(w.git!.index['note.txt']).toBe('hi\n');
    expect(w.fs.read(R + '/note.txt')).toBe('hi\n2\n');
    run(w, 'git reset --hard');
    expect(w.fs.read(R + '/note.txt')).toBe('hi\n');
  });

  it('revert 建立反向提交', () => {
    const w = committed();
    run(w, 'echo 壞掉 >> menu.txt', 'git commit -am "bad"', 'git revert HEAD');
    expect(w.fs.read(R + '/menu.txt')).toBe('珍奶 55\n紅茶 30\n');
    expect(w.git!.commits[headId(w.git!)!].message).toMatch(/^Revert "bad"/);
  });

  it('reflog 救回被刪掉的分支', () => {
    const w = committed();
    run(w, 'git switch -c lost', 'echo x > x.txt', 'git add .', 'git commit -m "很重要"', 'git switch main', 'git branch -D lost');
    const log = text(w, 'git reflog');
    const id = /^(\w{7}) HEAD@\{\d+\}: commit: 很重要/m.exec(log)?.[1];
    expect(id).toBeTruthy();
    run(w, `git branch lost ${id}`);
    expect(w.git!.commits[w.git!.branches.lost].message).toBe('很重要');
  });

  it('amend 修改上一個提交', () => {
    const w = committed();
    run(w, 'git commit --amend -m "第一版"');
    expect(w.git!.commits[headId(w.git!)!].message).toBe('第一版');
    expect(text(w, 'git log --oneline').split('\n')).toHaveLength(1);
  });
});

describe('git 專家', () => {
  it('rebase 把分支搬到 main 最新的提交後面', () => {
    const w = committed();
    run(w, 'git switch -c f', 'echo x > x.txt', 'git add .', 'git commit -m "x"', 'git switch main', 'echo y > y.txt', 'git add .', 'git commit -m "y"', 'git switch f');
    expect(run(w, 'git rebase main').ok).toBe(true);
    const tip = w.git!.commits[w.git!.branches.f];
    expect(tip.parents[0]).toBe(w.git!.branches.main);
    expect(w.fs.isFile(R + '/y.txt')).toBe(true);
  });

  it('rebase 遇到衝突可以 --continue', () => {
    const w = committed();
    run(w, 'git switch -c f', 'echo A > menu.txt', 'git commit -am "A"', 'git switch main', 'echo B > menu.txt', 'git commit -am "B"', 'git switch f');
    expect(runLine(w, 'git rebase main').ok).toBe(false);
    expect(w.git!.rebase).not.toBeNull();
    run(w, 'echo AB > menu.txt', 'git add menu.txt');
    expect(run(w, 'git rebase --continue').ok).toBe(true);
    expect(currentBranch(w.git!)).toBe('f');
    expect(w.fs.read(R + '/menu.txt')).toBe('AB\n');
  });

  it('cherry-pick 複製一個提交過來', () => {
    const w = committed();
    run(w, 'git switch -c f', 'echo fix > fix.txt', 'git add .', 'git commit -m "修好"', 'git switch main');
    const id = w.git!.branches.f.slice(0, 7);
    run(w, `git cherry-pick ${id}`);
    expect(w.fs.isFile(R + '/fix.txt')).toBe(true);
    expect(w.git!.commits[headId(w.git!)!].message).toBe('修好');
  });

  it('bisect 找出第一個壞掉的提交', () => {
    const w = committed();
    for (let i = 1; i <= 7; i++) run(w, `echo v${i} >> note.txt`, `git commit -am "v${i}"`);
    // 第 5 版開始壞掉：檔案裡出現 v5
    const good = w.git!.reflog.find((r) => r.msg === 'commit (initial): first')!.id;
    run(w, 'git bisect start', 'git bisect bad', `git bisect good ${good}`);
    for (let i = 0; i < 6 && !w.git!.bisect!.found; i++) {
      const broken = (w.fs.read(R + '/note.txt') ?? '').includes('v5');
      run(w, broken ? 'git bisect bad' : 'git bisect good');
    }
    const found = w.git!.bisect!.found!;
    expect(w.git!.commits[found].message).toBe('v5');
    run(w, 'git bisect reset');
    expect(currentBranch(w.git!)).toBe('main');
  });

  it('打錯 git 子指令會建議', () => {
    const w = committed();
    expect(text(w, 'git stauts')).toContain('git status');
  });

  it('QA-G01：branch／switch／checkout 拒絕未知的選項', () => {
    const w = committed();
    expect(runLine(w, 'git branch -bad').ok).toBe(false);
    expect(runLine(w, 'git branch --nope').ok).toBe(false);
    expect(runLine(w, 'git switch --nope main').ok).toBe(false);
    expect(runLine(w, 'git checkout --nope main').ok).toBe(false);
  });

  it('QA-G02：git reset <ref> <單檔> 只重設該檔暫存，不移動分支', () => {
    const w = committed();
    const firstId = headId(w.git!)!;
    run(w, 'echo v2 > note.txt', 'echo v2 > menu.txt', 'git add .', 'git commit -m "v2"');
    const secondId = headId(w.git!)!;
    run(w, 'echo v3 > note.txt', 'echo v3 > menu.txt', 'git add .');
    expect(runLine(w, 'git reset HEAD note.txt').ok).toBe(true);
    expect(w.git!.index['note.txt']).toBe('v2\n');
    expect(w.git!.index['menu.txt']).toBe('v3\n');
    expect(headId(w.git!)).toBe(secondId);

    expect(runLine(w, 'git reset HEAD~1 note.txt').ok).toBe(true);
    expect(w.git!.index['note.txt']).toBe(treeOf(w.git!, firstId)['note.txt']);
    expect(w.git!.index['menu.txt']).toBe('v3\n');
    expect(headId(w.git!)).toBe(secondId);
  });

  it('QA-G03：我方刪除、對方修改的衝突在 git merge --abort 後不殘留檔案', () => {
    const w = committed();
    run(w, 'git switch -c f', 'echo changed > note.txt', 'git commit -am "mod"', 'git switch main', 'git rm note.txt', 'git commit -m "del"');
    expect(runLine(w, 'git merge f').ok).toBe(false);
    expect(w.git!.merge?.conflicts).toContain('note.txt');
    expect(runLine(w, 'git merge --abort').ok).toBe(true);
    expect(w.git!.merge).toBeNull();
    expect(w.fs.exists(R + '/note.txt')).toBe(false);
  });

  it('QA-G04：git rm 可解決 modify/delete 衝突並完成合併', () => {
    const w = committed();
    run(w, 'git switch -c f', 'git rm note.txt', 'git commit -m "del"', 'git switch main', 'echo edit > note.txt', 'git commit -am "mod"');
    expect(runLine(w, 'git merge f').ok).toBe(false);
    expect(w.git!.merge?.conflicts).toContain('note.txt');
    expect(runLine(w, 'git rm note.txt').ok).toBe(true);
    expect(w.git!.merge?.conflicts).toEqual([]);
    expect(runLine(w, 'git commit -m "接受刪除"').ok).toBe(true);
    expect(w.git!.merge).toBeNull();
    expect(w.fs.exists(R + '/note.txt')).toBe(false);
  });

  it('QA-G05：合併衝突進行中拒絕 git switch -c 與 git checkout -b', () => {
    const w = committed();
    run(w, 'git switch -c sweet', 'echo "珍奶 60" > menu.txt', 'git commit -am "漲價"', 'git switch main', 'echo "珍奶 50" > menu.txt', 'git commit -am "特價"');
    expect(runLine(w, 'git merge sweet').ok).toBe(false);
    expect(runLine(w, 'git switch -c escape').ok).toBe(false);
    expect(runLine(w, 'git checkout -b escape2').ok).toBe(false);
    expect(currentBranch(w.git!)).toBe('main');
    expect(w.git!.branches.escape).toBeUndefined();
    expect(w.git!.branches.escape2).toBeUndefined();
  });
});

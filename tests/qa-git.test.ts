/**
 * QA：Git 模擬器行為測試。標準是真實 git 2.4x 的行為（狀態變化與結束碼），
 * 訊息是中文，只比對意思。還沒修好的差異用 it.skip 標記並寫上 QA 編號；QA-G01～G05 已在 3847fed 修好，轉為正式測試。
 */
import { describe, expect, it } from 'vitest';
import { currentBranch, headId, treeOf } from '../src/engine/git';
import { HOME } from '../src/engine/path';
import { runLine } from '../src/engine/shell';
import type { World } from '../src/engine/types';
import { buildVfs } from '../src/engine/vfs';

const R = `${HOME}/shop`;

function repo(): World {
  return {
    fs: buildVfs(HOME, { 'shop/menu.txt': '珍奶 55\n紅茶 30\n', 'shop/note.txt': 'hi\n', 'shop/src/app.js': 'v1\n' }),
    cwd: R,
    git: null,
  };
}

function run(w: World, ...cmds: string[]) {
  let last = runLine(w, '');
  for (const c of cmds) {
    last = runLine(w, c);
  }
  return last;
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
const msg = (w: World, ref = head(w)) => w.git!.commits[ref].message;
const file = (w: World, rel: string) => w.fs.read(`${R}/${rel}`);
const commitCount = (w: World) => text(w, 'git log --oneline').split('\n').filter(Boolean).length;

function committed(): World {
  const w = repo();
  ok(w, 'git init', 'git add .', 'git commit -m "first"');
  return w;
}

describe('git add', () => {
  it('add 子資料夾會加入裡面所有檔案', () => {
    const w = repo();
    ok(w, 'git init', 'git add src');
    expect(Object.keys(w.git!.index)).toEqual(['src/app.js']);
  });

  it('在子資料夾裡 add . 只加入這個資料夾', () => {
    const w = repo();
    ok(w, 'git init', 'cd src', 'git add .');
    expect(Object.keys(w.git!.index)).toEqual(['src/app.js']);
  });

  it('add 不存在的檔案：pathspec did not match any files，結束碼非 0、暫存區不變', () => {
    const w = repo();
    ok(w, 'git init');
    const r = runLine(w, 'git add nope.txt');
    expect(r.ok).toBe(false);
    expect(Object.keys(w.git!.index)).toHaveLength(0);
  });

  it('add 已刪除的檔案會暫存刪除', () => {
    const w = committed();
    ok(w, 'rm note.txt', 'git add note.txt');
    expect(w.git!.index['note.txt']).toBeUndefined();
    ok(w, 'git commit -m "刪掉"');
    expect(Object.keys(treeOf(w.git!, head(w)))).not.toContain('note.txt');
  });

  it('add -A 包含刪除、修改、新檔案', () => {
    const w = committed();
    ok(w, 'rm note.txt', 'echo x >> menu.txt', 'touch new.txt', 'git add -A');
    expect(Object.keys(w.git!.index).sort()).toEqual(['menu.txt', 'new.txt', 'src/app.js']);
  });

  it('add -u 不加入未追蹤的檔案', () => {
    const w = committed();
    ok(w, 'echo x >> menu.txt', 'touch new.txt', 'git add -u');
    expect(w.git!.index['new.txt']).toBeUndefined();
    expect(w.git!.index['menu.txt']).toBe('珍奶 55\n紅茶 30\nx\n');
  });

  it('add 後再修改：暫存區保留 add 當下的內容', () => {
    const w = committed();
    ok(w, 'echo A >> note.txt', 'git add note.txt', 'echo B >> note.txt');
    expect(w.git!.index['note.txt']).toBe('hi\nA\n');
    const s = text(w, 'git status -s');
    expect(s).toContain('MM note.txt');
  });

  it('.gitignore：add . 略過忽略檔、明確指定會失敗、add -f 可強制加入、已追蹤檔案不受影響', () => {
    const w = committed();
    ok(w, 'echo ".env" > .gitignore', 'echo "SECRET=1" > .env', 'git add .');
    expect(w.git!.index['.env']).toBeUndefined();
    expect(w.git!.index['.gitignore']).toBe('.env\n');
    expect(runLine(w, 'git add .env').ok).toBe(false);
    ok(w, 'git add -f .env');
    expect(w.git!.index['.env']).toBe('SECRET=1\n');
    // 已追蹤的 note.txt 即使寫進 .gitignore，後續修改仍會被追蹤
    ok(w, 'echo "note.txt" >> .gitignore', 'echo "updated" >> note.txt', 'git add note.txt');
    expect(w.git!.index['note.txt']).toBe('hi\nupdated\n');
  });

  it('不在儲存庫裡：not a git repository', () => {
    const w = repo();
    w.cwd = HOME;
    expect(runLine(w, 'git add .').ok).toBe(false);
  });
});

describe('git commit', () => {
  it('沒有變更時 commit 失敗、不產生新提交', () => {
    const w = committed();
    const before = head(w);
    expect(runLine(w, 'git commit -m "空"').ok).toBe(false);
    expect(head(w)).toBe(before);
  });

  it('--allow-empty 可以建立空提交', () => {
    const w = committed();
    ok(w, 'git commit --allow-empty -m "空"');
    expect(commitCount(w)).toBe(2);
  });

  it('commit -a 只包含已追蹤的檔案', () => {
    const w = committed();
    ok(w, 'echo x >> note.txt', 'touch new.txt', 'git commit -a -m "a"');
    const tree = treeOf(w.git!, head(w));
    expect(tree['note.txt']).toBe('hi\nx\n');
    expect(tree['new.txt']).toBeUndefined();
  });

  it('commit -am 合寫', () => {
    const w = committed();
    ok(w, 'echo x >> note.txt', 'git commit -am "am"');
    expect(msg(w)).toBe('am');
  });

  it('commit 沒有 -m：遊戲沒有編輯器，失敗', () => {
    const w = committed();
    ok(w, 'echo x >> note.txt', 'git add .');
    expect(runLine(w, 'git commit').ok).toBe(false);
  });

  it('多個 -m 用空行接起來', () => {
    const w = committed();
    ok(w, 'echo x >> note.txt', 'git commit -am "標題" -m "內文"');
    expect(msg(w)).toBe('標題\n\n內文');
  });

  it('commit 只存暫存區，不存之後的修改', () => {
    const w = committed();
    ok(w, 'echo A >> note.txt', 'git add note.txt', 'echo B >> note.txt', 'git commit -m "A"');
    expect(treeOf(w.git!, head(w))['note.txt']).toBe('hi\nA\n');
    expect(file(w, 'note.txt')).toBe('hi\nA\nB\n');
  });

  it('--amend 不增加提交數，內容換成新的暫存區', () => {
    const w = committed();
    ok(w, 'echo x >> note.txt', 'git commit -am "second"', 'echo y >> note.txt', 'git add .', 'git commit --amend -m "second v2"');
    expect(commitCount(w)).toBe(2);
    expect(msg(w)).toBe('second v2');
    expect(treeOf(w.git!, head(w))['note.txt']).toBe('hi\nx\ny\n');
  });

  it('提交的父提交是原本的 HEAD', () => {
    const w = committed();
    const first = head(w);
    ok(w, 'echo x >> note.txt', 'git commit -am "2"');
    expect(w.git!.commits[head(w)].parents).toEqual([first]);
  });
});

describe('git branch / switch / checkout', () => {
  it('branch 新分支指向目前的 HEAD，不會切換過去', () => {
    const w = committed();
    ok(w, 'git branch feat');
    expect(w.git!.branches.feat).toBe(head(w));
    expect(currentBranch(w.git!)).toBe('main');
  });

  it('branch 已存在：already exists', () => {
    const w = committed();
    ok(w, 'git branch feat');
    expect(runLine(w, 'git branch feat').ok).toBe(false);
    expect(runLine(w, 'git checkout -b feat').ok).toBe(false);
    expect(runLine(w, 'git switch -c feat').ok).toBe(false);
  });

  it('不合法的分支名稱被拒絕（空白、..、. 開頭、.lock、//、HEAD）', () => {
    const w = committed();
    expect(runLine(w, 'git branch "a b"').ok).toBe(false);
    expect(runLine(w, 'git branch a..b').ok).toBe(false);
    expect(runLine(w, 'git branch .hidden').ok).toBe(false);
    expect(runLine(w, 'git branch foo.lock').ok).toBe(false);
    expect(runLine(w, 'git branch a//b').ok).toBe(false);
    expect(runLine(w, 'git branch HEAD').ok).toBe(false);
  });

  it('以 - 開頭的分支名稱或未知選項應被拒絕（git：error: unknown switch）', () => {
    // QA-G01（3847fed 已修好；原問題）：branch / switch / checkout 會把未知的 - 參數直接濾掉，不會報錯
    const w = committed();
    expect(runLine(w, 'git branch -bad').ok).toBe(false);
    expect(runLine(w, 'git branch --nope').ok).toBe(false);
    expect(runLine(w, 'git switch --nope main').ok).toBe(false);
  });

  it('branch 指定起點', () => {
    const w = committed();
    const first = head(w);
    ok(w, 'echo x >> note.txt', 'git commit -am "2"', 'git branch old HEAD~1');
    expect(w.git!.branches.old).toBe(first);
  });

  it('switch 到不存在的分支：invalid reference，留在原地', () => {
    const w = committed();
    expect(runLine(w, 'git switch nope').ok).toBe(false);
    expect(currentBranch(w.git!)).toBe('main');
  });

  it('不能刪除目前所在的分支', () => {
    const w = committed();
    expect(runLine(w, 'git branch -d main').ok).toBe(false);
    expect(w.git!.branches.main).toBeDefined();
  });

  it('branch -d 已合併的分支可以刪；未合併的分支會被拒，改用 -D 才能強制刪', () => {
    const w = committed();
    ok(w, 'git branch done', 'git branch -d done');
    expect(w.git!.branches.done).toBeUndefined();
    ok(w, 'git switch -c wip', 'echo wip > wip.txt', 'git add .', 'git commit -m "wip"', 'git switch main');
    expect(runLine(w, 'git branch -d wip').ok).toBe(false);
    expect(w.git!.branches.wip).toBeDefined();
    ok(w, 'git branch -D wip');
    expect(w.git!.branches.wip).toBeUndefined();
  });

  it('branch -m 改名，HEAD 跟著改', () => {
    const w = committed();
    ok(w, 'git branch -m trunk');
    expect(currentBranch(w.git!)).toBe('trunk');
    expect(w.git!.branches.main).toBeUndefined();
  });

  it('沒有衝突的修改會跟著切換分支（未提交的修改留在工作目錄）', () => {
    const w = committed();
    ok(w, 'git branch other', 'echo 改 >> note.txt', 'git switch other');
    expect(currentBranch(w.git!)).toBe('other');
    expect(file(w, 'note.txt')).toBe('hi\n改\n');
  });

  it('checkout <提交> 進入 detached HEAD', () => {
    const w = committed();
    const first = head(w);
    ok(w, 'echo x >> note.txt', 'git commit -am "2"', `git checkout ${first.slice(0, 7)}`);
    expect(currentBranch(w.git!)).toBeNull();
    expect(head(w)).toBe(first);
    expect(file(w, 'note.txt')).toBe('hi\n');
  });

  it('switch 到提交要加 --detach', () => {
    const w = committed();
    ok(w, 'echo x >> note.txt', 'git commit -am "2"');
    expect(runLine(w, 'git switch HEAD~1').ok).toBe(false);
    ok(w, 'git switch --detach HEAD~1');
    expect(currentBranch(w.git!)).toBeNull();
  });

  it('checkout -- 檔案：捨棄工作目錄的修改', () => {
    const w = committed();
    ok(w, 'echo 壞 > note.txt', 'git checkout -- note.txt');
    expect(file(w, 'note.txt')).toBe('hi\n');
  });

  it('切換分支時，未追蹤但會被覆蓋的檔案會擋下切換', () => {
    const w = committed();
    ok(w, 'git switch -c f', 'echo f > x.txt', 'git add .', 'git commit -m "x"', 'git switch main', 'echo local > x.txt');
    expect(runLine(w, 'git switch f').ok).toBe(false);
    expect(file(w, 'x.txt')).toBe('local\n');
  });

  it('切換分支會刪掉只在舊分支的檔案、空資料夾也一起清掉', () => {
    const w = committed();
    ok(w, 'git switch -c f', 'mkdir lib', 'echo 1 > lib/x.js', 'git add .', 'git commit -m "lib"', 'git switch main');
    expect(w.fs.exists(`${R}/lib/x.js`)).toBe(false);
    expect(w.fs.exists(`${R}/lib`)).toBe(false);
  });
});

describe('git merge 與衝突', () => {
  function diverged(): World {
    const w = committed();
    ok(w, 'git switch -c sweet', 'echo "珍奶 60" > menu.txt', 'git commit -am "漲價"', 'git switch main', 'echo "珍奶 50" > menu.txt', 'git commit -am "特價"');
    return w;
  }

  it('已經合併過：Already up to date，不產生提交', () => {
    const w = committed();
    ok(w, 'git branch same');
    const before = head(w);
    expect(text(w, 'git merge same')).toContain('已經是最新的');
    expect(head(w)).toBe(before);
  });

  it('合併不存在的分支失敗', () => {
    expect(runLine(committed(), 'git merge nope').ok).toBe(false);
  });

  it('--no-ff 一定建立合併提交', () => {
    const w = committed();
    ok(w, 'git switch -c f', 'echo x > x.txt', 'git add .', 'git commit -m "x"', 'git switch main', 'git merge --no-ff f');
    expect(w.git!.commits[head(w)].parents).toHaveLength(2);
  });

  it('不同檔案的修改自動合併', () => {
    const w = committed();
    ok(w, 'git switch -c f', 'echo f >> note.txt', 'git commit -am "f"', 'git switch main', 'echo m >> menu.txt', 'git commit -am "m"', 'git merge f');
    expect(file(w, 'note.txt')).toBe('hi\nf\n');
    expect(file(w, 'menu.txt')).toBe('珍奶 55\n紅茶 30\nm\n');
  });

  it('同一個檔案改不同行可以自動三方合併', () => {
    const w = repo();
    w.fs.write(`${R}/list.txt`, 'L1\nL2\nL3\nL4\nL5\n');
    ok(w, 'git init', 'git add .', 'git commit -m "base"');
    ok(w, 'git switch -c f');
    w.fs.write(`${R}/list.txt`, 'L1\nL2\nL3\nL4\nL5-feat\n');
    ok(w, 'git commit -am "tail"');
    ok(w, 'git switch main');
    w.fs.write(`${R}/list.txt`, 'L1-main\nL2\nL3\nL4\nL5\n');
    ok(w, 'git commit -am "head"', 'git merge f');
    expect(file(w, 'list.txt')).toBe('L1-main\nL2\nL3\nL4\nL5-feat\n');
  });

  it('兩邊各自新增同名不同內容的檔案：add/add 衝突', () => {
    const w = committed();
    ok(w, 'git switch -c f', 'echo from-f > same.txt', 'git add .', 'git commit -m "f"');
    ok(w, 'git switch main', 'echo from-m > same.txt', 'git add .', 'git commit -m "m"');
    expect(runLine(w, 'git merge f').ok).toBe(false);
    expect(file(w, 'same.txt')).toContain('<<<<<<< HEAD');
    expect(file(w, 'same.txt')).toContain('>>>>>>> f');
  });

  it('衝突檔案有 <<<<<<< HEAD、=======、>>>>>>> 分支名，雙方內容都在', () => {
    const w = diverged();
    expect(runLine(w, 'git merge sweet').ok).toBe(false);
    const c = file(w, 'menu.txt')!;
    expect(c).toMatch(/<<<<<<< HEAD\n珍奶 50\n=======\n珍奶 60\n>>>>>>> sweet/);
    expect(text(w, 'git status')).toContain('未合併的路徑');
    expect(text(w, 'git status -s')).toContain('UU menu.txt');
  });

  it('衝突中不能切換分支、不能再合併', () => {
    const w = diverged();
    run(w, 'git merge sweet');
    expect(runLine(w, 'git switch sweet').ok).toBe(false);
    expect(runLine(w, 'git merge sweet').ok).toBe(false);
  });

  it('衝突中不能用 switch -c / checkout -b 切到新分支', () => {
    // QA-G05（3847fed 已修好；原問題）：createAndSwitch 在 start 省略時沒有呼叫 busy()，衝突期間仍會切換分支
    const w = diverged();
    run(w, 'git merge sweet');
    expect(runLine(w, 'git switch -c escape').ok).toBe(false);
    expect(runLine(w, 'git checkout -b escape2').ok).toBe(false);
  });

  it('git add 解決衝突後 commit，不給 -m 會用預設合併訊息', () => {
    const w = diverged();
    run(w, 'git merge sweet');
    ok(w, 'echo "珍奶 55" > menu.txt', 'git add menu.txt', 'git commit');
    expect(msg(w)).toBe("Merge branch 'sweet'");
    expect(w.git!.commits[head(w)].parents).toHaveLength(2);
  });

  it('merge --continue 等同完成合併', () => {
    const w = diverged();
    run(w, 'git merge sweet');
    ok(w, 'echo "珍奶 55" > menu.txt', 'git add menu.txt', 'git merge --continue');
    expect(w.git!.merge).toBeNull();
  });

  it('沒有合併進行中時 merge --abort 失敗', () => {
    expect(runLine(committed(), 'git merge --abort').ok).toBe(false);
  });

  it('工作目錄有修改到會被合併的檔案時，merge 被擋下', () => {
    const w = diverged();
    ok(w, 'echo 本地 >> menu.txt');
    expect(runLine(w, 'git merge sweet').ok).toBe(false);
    expect(file(w, 'menu.txt')).toBe('珍奶 50\n本地\n');
  });

  it('一邊刪除、一邊修改：衝突（modify/delete）', () => {
    const w = committed();
    ok(w, 'git switch -c f', 'git rm note.txt', 'git commit -m "刪"', 'git switch main', 'echo m >> note.txt', 'git commit -am "改"');
    expect(runLine(w, 'git merge f').ok).toBe(false);
    expect(w.git!.merge).not.toBeNull();
  });

  it('我方刪除、對方修改的衝突，merge --abort 後不應殘留檔案', () => {
    // QA-G03（3847fed 已修好；原問題）：writeConflicts 寫出的衝突檔不在 head 也不在 index，hardReset 沒刪掉它
    const w = committed();
    ok(w, 'git switch -c f', 'echo f >> note.txt', 'git commit -am "改"', 'git switch main', 'git rm note.txt', 'git commit -m "刪"');
    expect(runLine(w, 'git merge f').ok).toBe(false);
    ok(w, 'git merge --abort');
    expect(w.fs.exists(`${R}/note.txt`)).toBe(false);
  });

  it('modify/delete 衝突時用 git rm 接受刪除後，應該可以完成 commit', () => {
    // QA-G04（3847fed 已修好；原問題）：git rm 沒有把檔案從 merge.conflicts 移除，導致永遠卡在衝突狀態
    const w = committed();
    ok(w, 'git switch -c f', 'git rm note.txt', 'git commit -m "刪"', 'git switch main', 'echo m >> note.txt', 'git commit -am "改"');
    expect(runLine(w, 'git merge f').ok).toBe(false);
    ok(w, 'git rm note.txt', 'git commit -m "接受刪除"');
    expect(w.git!.merge).toBeNull();
    expect(w.fs.exists(`${R}/note.txt`)).toBe(false);
  });
});

describe('git reset', () => {
  function three(): World {
    const w = committed();
    ok(w, 'echo 2 >> note.txt', 'git commit -am "2"', 'echo 3 >> note.txt', 'git commit -am "3"');
    return w;
  }

  it('reset --soft HEAD~2：分支往回，暫存區與工作目錄不變', () => {
    const w = three();
    ok(w, 'git reset --soft HEAD~2');
    expect(msg(w)).toBe('first');
    expect(w.git!.index['note.txt']).toBe('hi\n2\n3\n');
    expect(file(w, 'note.txt')).toBe('hi\n2\n3\n');
  });

  it('reset（mixed）HEAD~1：暫存區回去，工作目錄不變', () => {
    const w = three();
    ok(w, 'git reset HEAD~1');
    expect(msg(w)).toBe('2');
    expect(w.git!.index['note.txt']).toBe('hi\n2\n');
    expect(file(w, 'note.txt')).toBe('hi\n2\n3\n');
  });

  it('reset --hard HEAD^：三個都回去', () => {
    const w = three();
    ok(w, 'git reset --hard HEAD^');
    expect(msg(w)).toBe('2');
    expect(file(w, 'note.txt')).toBe('hi\n2\n');
  });

  it('reset --hard 會保留未追蹤的檔案', () => {
    const w = three();
    ok(w, 'echo u > untracked.txt', 'git reset --hard HEAD~1');
    expect(file(w, 'untracked.txt')).toBe('u\n');
  });

  it('reset --hard 會刪除新提交才加入的已追蹤檔案', () => {
    const w = committed();
    ok(w, 'echo n > added.txt', 'git add .', 'git commit -m "add"', 'git reset --hard HEAD~1');
    expect(w.fs.exists(`${R}/added.txt`)).toBe(false);
  });

  it('reset 檔案：只取消暫存', () => {
    const w = committed();
    ok(w, 'echo x >> note.txt', 'git add note.txt', 'git reset note.txt');
    expect(w.git!.index['note.txt']).toBe('hi\n');
    expect(file(w, 'note.txt')).toBe('hi\nx\n');
  });

  it('reset HEAD 檔案：取消暫存（舊式寫法）', () => {
    // git reset HEAD note.txt 是教學上很常見的寫法
    const w = committed();
    ok(w, 'echo x >> note.txt', 'git add note.txt', 'git reset HEAD note.txt');
    expect(w.git!.index['note.txt']).toBe('hi\n');
    expect(msg(w)).toBe('first');
  });

  it('git reset HEAD <單檔> 只取消該檔暫存，不應把其他已暫存檔案一起取消', () => {
    // QA-G02（3847fed 已修好；原問題）：reset 只看第一個參數是不是 ref，忽略後面的檔名，直接把整個暫存區重設
    const w = committed();
    ok(w, 'echo x >> note.txt', 'echo y >> menu.txt', 'git add .', 'git reset HEAD note.txt');
    expect(w.git!.index['note.txt']).toBe('hi\n');
    expect(w.git!.index['menu.txt']).toBe('珍奶 55\n紅茶 30\ny\n');
  });

  it('reset 到不存在的提交失敗', () => {
    const w = committed();
    expect(runLine(w, 'git reset --hard HEAD~5').ok).toBe(false);
    expect(msg(w)).toBe('first');
  });

  it('reset --hard 會中止進行中的合併', () => {
    const w = committed();
    ok(w, 'git switch -c s', 'echo A > menu.txt', 'git commit -am "A"', 'git switch main', 'echo B > menu.txt', 'git commit -am "B"');
    run(w, 'git merge s');
    ok(w, 'git reset --hard');
    expect(w.git!.merge).toBeNull();
    expect(file(w, 'menu.txt')).toBe('B\n');
  });

  it('reset 後，原本的提交可以用 reflog 找回', () => {
    const w = three();
    const lost = head(w);
    ok(w, 'git reset --hard HEAD~2');
    expect(text(w, 'git reflog')).toContain(lost.slice(0, 7));
    ok(w, `git reset --hard ${lost.slice(0, 7)}`);
    expect(file(w, 'note.txt')).toBe('hi\n2\n3\n');
  });
});

describe('git revert', () => {
  it('revert 中間的提交：只撤銷那一個，後面的保留', () => {
    const w = committed();
    ok(w, 'echo bad > bad.txt', 'git add .', 'git commit -m "bad"', 'echo good >> note.txt', 'git commit -am "good"');
    ok(w, 'git revert HEAD~1');
    expect(w.fs.exists(`${R}/bad.txt`)).toBe(false);
    expect(file(w, 'note.txt')).toBe('hi\ngood\n');
    expect(commitCount(w)).toBe(4);
  });

  it('revert 不改寫歷史：原本的提交還在 log 裡', () => {
    const w = committed();
    ok(w, 'echo x >> note.txt', 'git commit -am "x"', 'git revert HEAD');
    const log = text(w, 'git log --oneline');
    expect(log).toContain(' x');
    expect(log).toMatch(/Revert "x"/);
  });

  it('revert 兩次等於回到原狀', () => {
    const w = committed();
    ok(w, 'echo x >> note.txt', 'git commit -am "x"', 'git revert HEAD', 'git revert HEAD');
    expect(file(w, 'note.txt')).toBe('hi\nx\n');
  });

  it('有未提交的修改時 revert 被擋下', () => {
    const w = committed();
    ok(w, 'echo x >> note.txt', 'git commit -am "x"', 'echo 本地 >> note.txt');
    expect(runLine(w, 'git revert HEAD').ok).toBe(false);
  });

  it('revert 衝突：可以解決後 --continue', () => {
    const w = committed();
    ok(w, 'echo A > menu.txt', 'git commit -am "A"', 'echo B > menu.txt', 'git commit -am "B"');
    const r = runLine(w, 'git revert HEAD~1');
    expect(r.ok).toBe(false);
    expect(file(w, 'menu.txt')).toContain('<<<<<<<');
    ok(w, 'echo C > menu.txt', 'git add menu.txt', 'git revert --continue');
    expect(msg(w)).toMatch(/^Revert "A"/);
  });

  it('revert 衝突：--abort 回到原狀', () => {
    const w = committed();
    ok(w, 'echo A > menu.txt', 'git commit -am "A"', 'echo B > menu.txt', 'git commit -am "B"');
    const before = head(w);
    run(w, 'git revert HEAD~1');
    ok(w, 'git revert --abort');
    expect(head(w)).toBe(before);
    expect(file(w, 'menu.txt')).toBe('B\n');
  });

  it('revert 刪除檔案的提交會把檔案還原', () => {
    const w = committed();
    ok(w, 'git rm note.txt', 'git commit -m "del"', 'git revert HEAD');
    expect(file(w, 'note.txt')).toBe('hi\n');
  });

  it('revert 不存在的提交失敗', () => {
    expect(runLine(committed(), 'git revert deadbeef').ok).toBe(false);
  });
});

describe('其他行為', () => {
  it('git status 在全新儲存庫：還沒有提交', () => {
    const w = repo();
    ok(w, 'git init');
    expect(text(w, 'git status')).toContain('還沒有任何提交');
  });

  it('重複 git init 不會清掉歷史', () => {
    const w = committed();
    const h = head(w);
    run(w, 'git init');
    expect(head(w)).toBe(h);
  });

  it('git log 依時間倒序', () => {
    const w = committed();
    ok(w, 'echo 2 >> note.txt', 'git commit -am "second"');
    const lines = text(w, 'git log --oneline').split('\n');
    expect(lines[0]).toContain('second');
    expect(lines[1]).toContain('first');
  });

  it('git log -n 1 只顯示一筆', () => {
    const w = committed();
    ok(w, 'echo 2 >> note.txt', 'git commit -am "second"');
    expect(text(w, 'git log --oneline -n 1').split('\n')).toHaveLength(1);
  });

  it('git rm 刪檔並暫存刪除', () => {
    const w = committed();
    ok(w, 'git rm note.txt');
    expect(w.fs.exists(`${R}/note.txt`)).toBe(false);
    expect(w.git!.index['note.txt']).toBeUndefined();
  });

  it('git rm 資料夾要 -r', () => {
    const w = committed();
    expect(runLine(w, 'git rm src').ok).toBe(false);
    ok(w, 'git rm -r src');
    expect(w.fs.exists(`${R}/src/app.js`)).toBe(false);
  });

  it('remote 指令在離線遊戲中失敗', () => {
    expect(runLine(committed(), 'git push').ok).toBe(false);
  });

  it('不能用 > 直接改 .git 裡的檔案', () => {
    const w = committed();
    expect(runLine(w, 'echo x > .git/HEAD').ok).toBe(false);
  });
});

/**
 * QA：UNIX 指令模擬器行為測試。
 * 標準是真實 Linux（GNU coreutils + bash）的行為；遊戲把錯誤訊息翻成中文，
 * 所以錯誤只比對「意思」（例如「沒有這個檔案或資料夾」對應 No such file or directory）和結束碼。
 * 還沒修好的差異用 it.skip 標記，並在註解寫上 QA 編號；QA-U01、U03～U07、U09、U10 已在 3847fed 修好，轉為正式測試。
 */
import { describe, expect, it } from 'vitest';
import { HOME } from '../src/engine/path';
import { runLine } from '../src/engine/shell';
import type { World } from '../src/engine/types';
import { buildVfs } from '../src/engine/vfs';

function world(): World {
  return {
    fs: buildVfs(HOME, {
      'a.txt': '蘋果\n香蕉\n珍珠奶茶\n',
      'b.txt': '紅茶\n珍珠\n',
      'c.md': '# 標題\n',
      'dir/inner.txt': 'hello\n',
      'dir/.hidden': 'secret\n',
      'dir/sub/deep.txt': 'deep\n',
      'empty/': null,
      '.profile': 'export X=1\n',
    }),
    cwd: HOME,
    git: null,
  };
}

const run = (w: World, cmd: string) => runLine(w, cmd);
const out = (w: World, cmd: string) => runLine(w, cmd).lines.filter((l) => l.kind !== 'err' && l.kind !== 'dim' && l.kind !== 'hint').map((l) => l.text).join('\n');
const errs = (w: World, cmd: string) => runLine(w, cmd).lines.filter((l) => l.kind === 'err').map((l) => l.text).join('\n');
const NOENT = '沒有這個檔案或資料夾';

describe('路徑解析：. .. ~ 絕對與相對', () => {
  it('cd . 不動、cd .. 往上、cd ../.. 連續往上', () => {
    const w = world();
    run(w, 'cd dir/sub');
    expect(w.cwd).toBe(`${HOME}/dir/sub`);
    run(w, 'cd .');
    expect(w.cwd).toBe(`${HOME}/dir/sub`);
    run(w, 'cd ..');
    expect(w.cwd).toBe(`${HOME}/dir`);
    run(w, 'cd ../..');
    expect(w.cwd).toBe('/home');
  });

  it('根目錄的 .. 還是根目錄', () => {
    const w = world();
    run(w, 'cd /');
    expect(w.cwd).toBe('/');
    run(w, 'cd ..');
    expect(w.cwd).toBe('/');
    run(w, 'cd ../../..');
    expect(w.cwd).toBe('/');
  });

  it('~、~/路徑、cd 不加參數都回家目錄', () => {
    const w = world();
    run(w, 'cd /');
    run(w, 'cd ~');
    expect(w.cwd).toBe(HOME);
    run(w, 'cd /');
    run(w, 'cd ~/dir/sub');
    expect(w.cwd).toBe(`${HOME}/dir/sub`);
    run(w, 'cd');
    expect(w.cwd).toBe(HOME);
  });

  it('絕對路徑和相對路徑指到同一個檔案', () => {
    const w = world();
    run(w, 'cd dir');
    expect(out(w, 'cat inner.txt')).toBe('hello');
    expect(out(w, 'cat ./inner.txt')).toBe('hello');
    expect(out(w, `cat ${HOME}/dir/inner.txt`)).toBe('hello');
    expect(out(w, 'cat ~/dir/inner.txt')).toBe('hello');
    expect(out(w, 'cat ../dir/sub/../inner.txt')).toBe('hello');
    expect(out(w, 'cat sub/../../a.txt')).toBe('蘋果\n香蕉\n珍珠奶茶');
  });

  it('多個斜線、結尾斜線都能用', () => {
    const w = world();
    run(w, 'cd dir//sub/');
    expect(w.cwd).toBe(`${HOME}/dir/sub`);
  });

  it('pwd 印出絕對路徑', () => {
    const w = world();
    run(w, 'cd dir/sub');
    expect(out(w, 'pwd')).toBe(`${HOME}/dir/sub`);
  });

  it('引號裡的 ~ 不會展開（bash：cd "~" → No such file or directory）', () => {
    const w = world();
    // QA-U07（3847fed 已修好；原問題）：引號裡的 ~ 在 bash 不展開
    const r = run(w, 'ls "~"');
    expect(r.ok).toBe(false);
  });

  it('路徑中間是檔案時要報「不是資料夾」（bash：Not a directory）', () => {
    // QA-U01（3847fed 已修好；原問題）：路徑中間是檔案時，模擬器會把 .. 直接抵銷
    const w = world();
    expect(run(w, 'cd a.txt/..').ok).toBe(false);
    expect(w.cwd).toBe(HOME);
    expect(errs(w, 'cd a.txt/..')).toContain('不是資料夾');
    expect(run(w, 'cat a.txt/').ok).toBe(false);
  });
});

describe('錯誤訊息與結束碼', () => {
  it('cat 不存在的檔案：No such file or directory，結束碼 1', () => {
    const w = world();
    const r = run(w, 'cat nope.txt');
    expect(r.ok).toBe(false);
    expect(errs(w, 'cat nope.txt')).toContain(NOENT);
    expect(errs(w, 'cat nope.txt')).toContain('nope.txt');
  });

  it('cat 有一個檔案不存在時，其他檔案照樣印出，但整體失敗', () => {
    const w = world();
    const r = run(w, 'cat b.txt nope.txt');
    expect(r.ok).toBe(false);
    expect(r.lines.map((l) => l.text)).toEqual(expect.arrayContaining(['紅茶', '珍珠']));
  });

  it('cd 不存在 / cd 到檔案都失敗，而且 cwd 不變', () => {
    const w = world();
    expect(errs(w, 'cd nowhere')).toContain(NOENT);
    expect(run(w, 'cd a.txt').ok).toBe(false);
    expect(w.cwd).toBe(HOME);
  });

  it('ls 不存在：ls: cannot access，失敗', () => {
    const w = world();
    expect(run(w, 'ls nope').ok).toBe(false);
    expect(errs(w, 'ls nope')).toContain(NOENT);
  });

  it('rm 不存在會失敗，rm -f 不存在不報錯也不失敗', () => {
    const w = world();
    expect(run(w, 'rm nope').ok).toBe(false);
    const r = run(w, 'rm -f nope');
    expect(r.ok).toBe(true);
    expect(r.lines.filter((l) => l.kind === 'err')).toHaveLength(0);
  });

  it('rm 資料夾沒加 -r：Is a directory，檔案還在', () => {
    const w = world();
    expect(run(w, 'rm dir').ok).toBe(false);
    expect(w.fs.isDir(`${HOME}/dir`)).toBe(true);
  });

  it('mkdir 已存在：File exists；mkdir -p 已存在不報錯', () => {
    const w = world();
    expect(run(w, 'mkdir dir').ok).toBe(false);
    expect(run(w, 'mkdir -p dir').ok).toBe(true);
    expect(run(w, 'mkdir a.txt').ok).toBe(false);
  });

  it('mkdir 上層不存在：沒加 -p 失敗', () => {
    const w = world();
    expect(run(w, 'mkdir x/y/z').ok).toBe(false);
    expect(w.fs.exists(`${HOME}/x`)).toBe(false);
  });

  it('touch 已存在的檔案不會清空內容', () => {
    const w = world();
    run(w, 'touch a.txt');
    expect(w.fs.read(`${HOME}/a.txt`)).toBe('蘋果\n香蕉\n珍珠奶茶\n');
  });

  it('touch 上層資料夾不存在要失敗', () => {
    const w = world();
    expect(run(w, 'touch nodir/x.txt').ok).toBe(false);
    expect(w.fs.exists(`${HOME}/nodir`)).toBe(false);
  });

  it('cp 資料夾沒加 -r 失敗；mv 不存在的來源失敗', () => {
    const w = world();
    expect(run(w, 'cp dir dir2').ok).toBe(false);
    expect(run(w, 'mv nope.txt x.txt').ok).toBe(false);
    expect(errs(w, 'mv nope.txt x.txt')).toContain(NOENT);
  });

  it('找不到指令：command not found，結束碼 127（後面的 && 不會執行）', () => {
    const w = world();
    const r = run(w, 'foobar && touch made.txt');
    expect(r.ok).toBe(false);
    expect(w.fs.exists(`${HOME}/made.txt`)).toBe(false);
  });

  it('不支援的選項：invalid option，失敗', () => {
    const w = world();
    expect(run(w, 'ls -Z').ok).toBe(false);
    expect(run(w, 'rm -Z a.txt').ok).toBe(false);
    expect(w.fs.isFile(`${HOME}/a.txt`)).toBe(true);
  });

  it('不能刪除家目錄或它的上層', () => {
    const w = world();
    expect(run(w, 'rm -rf ~').ok).toBe(false);
    expect(run(w, 'rm -rf /home').ok).toBe(false);
    expect(run(w, 'rm -rf /').ok).toBe(false);
    expect(w.fs.isDir(HOME)).toBe(true);
  });

  it('chmod 000 檔案後 cat 要出現權限不足', () => {
    const w = world();
    run(w, 'chmod 000 a.txt');
    const r = run(w, 'cat a.txt');
    expect(r.ok).toBe(false);
    expect(r.lines.map((l) => l.text).join('\n')).toContain('權限不足');
  });

  it.skip('對唯讀資料夾 touch 或用 > 建檔要出現 Permission denied', () => {
    // QA-U02（未修）：touch 與 > 沒有檢查上層資料夾的寫入權限，chmod 555 之後仍能在裡面建檔
    // bash：chmod 555 dir; touch dir/new.txt → touch: cannot touch 'dir/new.txt': Permission denied
    const w = world();
    run(w, 'chmod 555 dir');
    const r = run(w, 'touch dir/new.txt');
    expect(r.ok).toBe(false);
    expect(r.lines.map((l) => l.text).join('\n')).toContain('權限不足');
    expect(w.fs.exists(`${HOME}/dir/new.txt`)).toBe(false);
    expect(run(w, 'echo hi > dir/new2.txt').ok).toBe(false);
    expect(w.fs.exists(`${HOME}/dir/new2.txt`)).toBe(false);
  });
});

describe('mkdir / mv / cp 的邊界', () => {
  it('mkdir -p 一次建立多層', () => {
    const w = world();
    expect(run(w, 'mkdir -p x/y/z').ok).toBe(true);
    expect(w.fs.isDir(`${HOME}/x/y/z`)).toBe(true);
  });

  it('mkdir 多個名稱一次建立', () => {
    const w = world();
    run(w, 'mkdir p q r');
    expect(['p', 'q', 'r'].every((d) => w.fs.isDir(`${HOME}/${d}`))).toBe(true);
  });

  it('mv 檔案到已存在的檔案會覆蓋', () => {
    const w = world();
    run(w, 'mv a.txt b.txt');
    expect(w.fs.read(`${HOME}/b.txt`)).toBe('蘋果\n香蕉\n珍珠奶茶\n');
    expect(w.fs.exists(`${HOME}/a.txt`)).toBe(false);
  });

  it('mv 資料夾改名，裡面的檔案跟著走', () => {
    const w = world();
    run(w, 'mv dir box');
    expect(w.fs.read(`${HOME}/box/sub/deep.txt`)).toBe('deep\n');
    expect(w.fs.exists(`${HOME}/dir`)).toBe(false);
  });

  it('cp 到資料夾會放進資料夾裡、原檔還在', () => {
    const w = world();
    run(w, 'cp a.txt empty');
    expect(w.fs.isFile(`${HOME}/empty/a.txt`)).toBe(true);
    expect(w.fs.isFile(`${HOME}/a.txt`)).toBe(true);
  });

  it('cp -r 到已存在的資料夾會放在裡面', () => {
    const w = world();
    run(w, 'cp -r dir empty');
    expect(w.fs.read(`${HOME}/empty/dir/sub/deep.txt`)).toBe('deep\n');
  });

  it('cp 同一個檔案：are the same file', () => {
    const w = world();
    expect(run(w, 'cp a.txt ./a.txt').ok).toBe(false);
    expect(w.fs.read(`${HOME}/a.txt`)).toBe('蘋果\n香蕉\n珍珠奶茶\n');
  });

  it('rm -r 目前所在的資料夾後，cwd 退回存在的地方', () => {
    const w = world();
    run(w, 'cd dir/sub');
    run(w, 'rm -r ~/dir');
    expect(w.fs.isDir(w.cwd)).toBe(true);
  });

  it('mv 到不存在的資料夾（結尾有 /）要失敗，不能改名成那個名字', () => {
    // QA-U03（3847fed 已修好；原問題）：GNU mv：mv a.txt nodir/ → cannot move 'a.txt' to 'nodir/': Not a directory
    const w = world();
    const r = run(w, 'mv a.txt nodir/');
    expect(r.ok).toBe(false);
    expect(w.fs.isFile(`${HOME}/a.txt`)).toBe(true);
  });

  it('mkdir -p 經過檔案時要失敗，不能讓同一個路徑同時是檔案和資料夾', () => {
    // QA-U04（3847fed 已修好）
    const w = world();
    const r = run(w, 'mkdir -p a.txt/x');
    expect(r.ok).toBe(false);
    expect(w.fs.isFile(`${HOME}/a.txt`) && w.fs.isDir(`${HOME}/a.txt`)).toBe(false);
  });
});

describe('管線與重新導向', () => {
  it('> 建立檔案、覆蓋；>> 附加', () => {
    const w = world();
    run(w, 'echo one > o.txt');
    run(w, 'echo two >> o.txt');
    expect(w.fs.read(`${HOME}/o.txt`)).toBe('one\ntwo\n');
    run(w, 'echo three > o.txt');
    expect(w.fs.read(`${HOME}/o.txt`)).toBe('three\n');
  });

  it('>> 到不存在的檔案會建立它', () => {
    const w = world();
    run(w, 'echo x >> new.txt');
    expect(w.fs.read(`${HOME}/new.txt`)).toBe('x\n');
  });

  it('重新導向不加空白也可以：echo hi>f.txt', () => {
    const w = world();
    run(w, 'echo hi>f.txt');
    expect(w.fs.read(`${HOME}/f.txt`)).toBe('hi\n');
  });

  it('重新導向寫在指令中間也可以：echo > f.txt hi', () => {
    const w = world();
    run(w, 'echo > f.txt hi');
    expect(w.fs.read(`${HOME}/f.txt`)).toBe('hi\n');
  });

  it('重新導向時畫面上不印 stdout', () => {
    const w = world();
    expect(out(w, 'cat a.txt > copy.txt')).toBe('');
    expect(w.fs.read(`${HOME}/copy.txt`)).toBe('蘋果\n香蕉\n珍珠奶茶\n');
  });

  it('指令失敗時，> 還是會建立（清空）目標檔，錯誤訊息印在畫面上', () => {
    const w = world();
    const r = run(w, 'cat nope.txt > out.txt');
    expect(r.ok).toBe(false);
    expect(w.fs.read(`${HOME}/out.txt`)).toBe('');
    expect(r.lines.some((l) => l.text.includes(NOENT))).toBe(true);
  });

  it('導向到資料夾、上層不存在都失敗', () => {
    const w = world();
    expect(run(w, 'echo x > dir').ok).toBe(false);
    expect(run(w, 'echo x > nodir/f.txt').ok).toBe(false);
  });

  it('> 後面沒有檔名是語法錯誤', () => {
    expect(run(world(), 'echo x >').ok).toBe(false);
  });

  it('cat a | cat b：有檔名參數時忽略 stdin', () => {
    expect(out(world(), 'cat a.txt | cat b.txt')).toBe('紅茶\n珍珠');
  });

  it('管線：sort 之前先 grep，再 head/tail/wc', () => {
    const w = world();
    expect(out(w, 'cat a.txt | head -n 2 | tail -n 1')).toBe('香蕉');
    expect(out(w, 'cat a.txt b.txt | grep 珍珠 | wc -l')).toBe('2');
    expect(out(w, 'grep 珍珠 a.txt b.txt | wc -l')).toBe('2');
  });

  it('管線裡的 ls 一行一個名稱（不是 tty）', () => {
    expect(out(world(), 'ls | wc -l')).toBe('5');
    expect(out(world(), 'ls dir | cat')).toBe('inner.txt\nsub');
  });

  it('管線最後一個指令決定結束碼', () => {
    const w = world();
    expect(run(w, 'grep 不存在 a.txt | wc -l').ok).toBe(true);
    expect(run(w, 'cat a.txt | grep 不存在').ok).toBe(false);
  });

  it('管線 + 重新導向：結果寫進檔案', () => {
    const w = world();
    run(w, 'cat a.txt b.txt | grep 珍珠 > pearls.txt');
    expect(w.fs.read(`${HOME}/pearls.txt`)).toBe('珍珠奶茶\n珍珠\n');
  });

  it('管線少了指令是語法錯誤', () => {
    expect(run(world(), 'cat a.txt |').ok).toBe(false);
    expect(run(world(), '| wc').ok).toBe(false);
  });

  it('; 不管成功失敗都繼續，&& 只在成功時繼續', () => {
    const w = world();
    run(w, 'cd nowhere ; touch semi.txt');
    expect(w.fs.exists(`${HOME}/semi.txt`)).toBe(true);
    run(w, 'cd dir && touch amp.txt');
    expect(w.fs.exists(`${HOME}/dir/amp.txt`)).toBe(true);
  });

  it('&& 失敗後，後面用 ; 接的指令仍然要執行（bash：false && a ; b 會跑 b）', () => {
    const w = world();
    run(w, 'cd nowhere && touch skip.txt ; touch after.txt');
    expect(w.fs.exists(`${HOME}/skip.txt`)).toBe(false);
    expect(w.fs.exists(`${HOME}/after.txt`)).toBe(true);
  });

  it('wc -c 計算位元組（中文 UTF-8 一個字 3 bytes）', () => {
    // QA-U06（3847fed 已修好；原問題）：GNU wc -c 是 bytes，-m 才是字元；printf '珍珠\n' | wc -c → 7
    expect(out(world(), 'cat b.txt | wc -c')).toBe('14');
  });

  it('wc -l 計算換行數、wc -w 計算字數', () => {
    const w = world();
    expect(out(w, 'wc -l a.txt')).toBe('3 a.txt');
    expect(out(w, 'echo a b c | wc -w')).toBe('3');
  });

  it('head/tail 預設 10 行、-n 指定行數', () => {
    const w = world();
    const lines = Array.from({ length: 15 }, (_, i) => `L${i + 1}`).join('\n') + '\n';
    w.fs.write(`${HOME}/long.txt`, lines);
    expect(out(w, 'head long.txt').split('\n')).toHaveLength(10);
    expect(out(w, 'tail long.txt').split('\n')[0]).toBe('L6');
    expect(out(w, 'head -n 3 long.txt')).toBe('L1\nL2\nL3');
    expect(out(w, 'tail -3 long.txt')).toBe('L13\nL14\nL15');
  });

  it('grep -v 搭配管線、-c 計數、-n 行號', () => {
    const w = world();
    expect(out(w, 'cat a.txt | grep -v 珍珠')).toBe('蘋果\n香蕉');
    expect(out(w, 'cat a.txt | grep -c 香')).toBe('1');
    expect(out(w, 'grep -n 香蕉 a.txt')).toBe('2:香蕉');
  });

  it('grep -c 沒有符合時印出 0，結束碼 1', () => {
    const r = run(world(), 'grep -c 不存在 a.txt');
    expect(r.lines.map((l) => l.text)).toContain('0');
    expect(r.ok).toBe(false);
  });

  it('2> 把錯誤訊息導向檔案、|| 失敗時執行、 < 輸入導向', () => {
    const w = world();
    run(w, 'cat nope.txt 2> err.txt');
    expect(w.fs.read(`${HOME}/err.txt`)).toContain(NOENT);
    expect(out(w, 'cd nowhere 2>/dev/null || echo fallback')).toBe('fallback');
    expect(out(w, 'wc -l < a.txt')).toBe('3');
  });

  it.skip('grep 不加 -E 也支援基本正規表示式（^、$、.、[ ]）', () => {
    // QA-U08（未修）：grep 不加 -E 時只比對固定字串；真實 grep 預設就是 BRE 正規表示式，
    // unix-7-2 教了 Regex 之後，玩家照真實系統打 grep '^SPELL' 會什麼都找不到
    const w = world();
    expect(out(w, "grep '^香' a.txt")).toBe('香蕉');
    expect(out(w, "grep '茶$' a.txt")).toBe('珍珠奶茶');
    expect(out(w, "grep '珍.奶' a.txt")).toBe('珍珠奶茶');
    expect(out(w, "grep '^[蘋香]' a.txt")).toBe('蘋果\n香蕉');
    expect(out(w, "grep -c '果$' a.txt")).toBe('1');
  });

  it('grep -E 支援延伸正規表示式', () => {
    const w = world();
    expect(out(w, "grep -E '^香' a.txt")).toBe('香蕉');
    expect(out(w, "grep -E '茶$' a.txt")).toBe('珍珠奶茶');
    expect(out(w, "grep -E '^(蘋|香)' a.txt")).toBe('蘋果\n香蕉');
  });
});

describe('引號與跳脫', () => {
  it('單引號、雙引號保留空白', () => {
    const w = world();
    expect(out(w, "echo 'a   b'")).toBe('a   b');
    expect(out(w, 'echo "a   b"')).toBe('a   b');
    expect(out(w, 'echo a   b')).toBe('a b');
  });

  it('引號和文字黏在一起組成一個參數', () => {
    const w = world();
    run(w, 'touch "my file".txt');
    expect(w.fs.isFile(`${HOME}/my file.txt`)).toBe(true);
    expect(out(w, 'cat my\\ file.txt')).toBe('');
  });

  it('引號裡的 | > ; 是一般文字', () => {
    const w = world();
    expect(out(w, 'echo "a | b > c ; d"')).toBe('a | b > c ; d');
    expect(w.fs.exists(`${HOME}/c`)).toBe(false);
  });

  it('單引號裡的反斜線保留原樣', () => {
    expect(out(world(), "echo 'a\\nb'")).toBe('a\\nb');
  });

  it('雙引號裡的 \\n 保留反斜線（bash：echo "a\\nb" → a\\nb）', () => {
    expect(out(world(), 'echo "a\\nb"')).toBe('a\\nb');
  });

  it('echo -n 寫入檔案時不加換行', () => {
    const w = world();
    run(w, 'echo -n hi > n.txt');
    expect(w.fs.read(`${HOME}/n.txt`)).toBe('hi');
  });
});

describe('萬用字元', () => {
  it('* 依字母排序展開、不含隱藏檔', () => {
    const w = world();
    expect(out(w, 'echo *')).toBe('a.txt b.txt c.md dir empty');
    expect(out(w, 'echo *.txt')).toBe('a.txt b.txt');
  });

  it('? 比對單一字元', () => {
    expect(out(world(), 'echo ?.md')).toBe('c.md');
    expect(out(world(), 'echo ??.txt')).toBe('??.txt');
  });

  it('沒有符合時保留原字串（bash 預設）', () => {
    const w = world();
    expect(out(w, 'echo *.zip')).toBe('*.zip');
    expect(run(w, 'cat *.zip').ok).toBe(false);
  });

  it('.* 會比對隱藏檔', () => {
    expect(out(world(), 'echo .p*')).toBe('.profile');
  });

  it('引號裡的 * 不展開', () => {
    expect(out(world(), 'echo "*.txt"')).toBe('*.txt');
    expect(out(world(), "echo '*'")).toBe('*');
  });

  it('子資料夾路徑裡的萬用字元', () => {
    const w = world();
    expect(out(w, 'echo dir/*')).toBe('dir/inner.txt dir/sub');
    expect(out(w, 'echo */*.txt')).toBe('dir/inner.txt');
  });

  it('~ 會先展開成家目錄再比對（bash：echo ~/dir/*.txt → /home/you/dir/inner.txt；echo ~ → /home/you）', () => {
    const w = world();
    expect(out(w, 'echo ~/dir/*.txt')).toBe(`${HOME}/dir/inner.txt`);
    expect(out(w, 'echo ~')).toBe(HOME);
  });

  it('絕對路徑的萬用字元', () => {
    expect(out(world(), `echo ${HOME}/*.md`)).toBe(`${HOME}/c.md`);
  });

  it('從子資料夾用 ../* 展開', () => {
    const w = world();
    run(w, 'cd dir');
    expect(out(w, 'echo ../*.md')).toBe('../c.md');
  });

  it('rm *.txt 刪掉全部符合的檔案', () => {
    const w = world();
    run(w, 'rm *.txt');
    expect(w.fs.exists(`${HOME}/a.txt`) || w.fs.exists(`${HOME}/b.txt`)).toBe(false);
    expect(w.fs.isFile(`${HOME}/c.md`)).toBe(true);
  });

  it('cp *.txt 資料夾', () => {
    const w = world();
    run(w, 'cp *.txt empty');
    expect(w.fs.isFile(`${HOME}/empty/a.txt`) && w.fs.isFile(`${HOME}/empty/b.txt`)).toBe(true);
  });

  it('[abc] 字元集合', () => {
    expect(out(world(), 'echo [ab].txt')).toBe('a.txt b.txt');
  });
});

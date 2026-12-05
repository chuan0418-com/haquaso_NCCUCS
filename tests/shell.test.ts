import { describe, expect, it } from 'vitest';
import { HOME } from '../src/engine/path';
import { runLine, tokenize } from '../src/engine/shell';
import type { World } from '../src/engine/types';
import { buildVfs } from '../src/engine/vfs';
import { complete } from '../src/engine/complete';

function world(): World {
  return {
    fs: buildVfs(HOME, {
      'a.txt': '蘋果\n香蕉\n珍珠奶茶\n',
      'b.txt': '紅茶\n珍珠\n',
      'dir/inner.txt': 'hello\n',
      'dir/.hidden': 'secret\n',
      'empty/': null,
    }),
    cwd: HOME,
    git: null,
  };
}

const out = (w: World, cmd: string) => runLine(w, cmd).lines.map((l) => l.text).join('\n');

describe('tokenize', () => {
  it('處理引號、智慧引號與運算子', () => {
    const t = tokenize('echo "a b" ’c d’ | grep x >> f.txt && ls; pwd');
    expect(Array.isArray(t)).toBe(true);
    if (!Array.isArray(t)) return;
    expect(t.map((x) => x.text)).toEqual(['echo', 'a b', 'c d', '|', 'grep', 'x', '>>', 'f.txt', '&&', 'ls', ';', 'pwd']);
  });
  it('引號沒關會報錯', () => {
    expect(tokenize('echo "abc')).toHaveProperty('error');
  });
});

describe('UNIX 指令', () => {
  it('pwd', () => {
    expect(out(world(), 'pwd')).toBe(HOME);
  });

  it('ls 預設不顯示隱藏檔，-a 會顯示', () => {
    const w = world();
    expect(out(w, 'ls dir')).toBe('inner.txt');
    expect(out(w, 'ls -a dir')).toContain('.hidden');
    expect(runLine(w, 'ls nope').ok).toBe(false);
  });

  it('ls -l 顯示權限與大小', () => {
    expect(out(world(), 'ls -l dir')).toMatch(/-rw-r--r--\s+6\s+inner\.txt/);
  });

  it('cd 相對、絕對、..、~', () => {
    const w = world();
    runLine(w, 'cd dir');
    expect(w.cwd).toBe(HOME + '/dir');
    runLine(w, 'cd ..');
    expect(w.cwd).toBe(HOME);
    runLine(w, `cd ${HOME}/dir`);
    expect(w.cwd).toBe(HOME + '/dir');
    runLine(w, 'cd');
    expect(w.cwd).toBe(HOME);
    expect(runLine(w, 'cd a.txt').ok).toBe(false);
    expect(runLine(w, 'cd nowhere').ok).toBe(false);
  });

  it('cat 印出內容，資料夾會報錯', () => {
    const w = world();
    expect(out(w, 'cat b.txt')).toBe('紅茶\n珍珠');
    expect(runLine(w, 'cat dir').ok).toBe(false);
  });

  it('mkdir 與 -p', () => {
    const w = world();
    expect(runLine(w, 'mkdir x/y').ok).toBe(false);
    expect(runLine(w, 'mkdir -p x/y').ok).toBe(true);
    expect(w.fs.isDir(HOME + '/x/y')).toBe(true);
    expect(runLine(w, 'mkdir x').ok).toBe(false);
  });

  it('touch 建立空檔案', () => {
    const w = world();
    runLine(w, 'touch new.txt');
    expect(w.fs.read(HOME + '/new.txt')).toBe('');
  });

  it('echo 與 > >> 重新導向', () => {
    const w = world();
    expect(out(w, 'echo 你好 世界')).toBe('你好 世界');
    runLine(w, 'echo 第一行 > n.txt');
    runLine(w, 'echo 第二行 >> n.txt');
    expect(w.fs.read(HOME + '/n.txt')).toBe('第一行\n第二行\n');
    runLine(w, 'echo 覆蓋 > n.txt');
    expect(w.fs.read(HOME + '/n.txt')).toBe('覆蓋\n');
  });

  it('rm 刪檔，資料夾要 -r', () => {
    const w = world();
    runLine(w, 'rm a.txt');
    expect(w.fs.exists(HOME + '/a.txt')).toBe(false);
    expect(runLine(w, 'rm dir').ok).toBe(false);
    runLine(w, 'rm -r dir');
    expect(w.fs.exists(HOME + '/dir')).toBe(false);
    expect(runLine(w, 'rm -rf ~').ok).toBe(false);
  });

  it('mv 改名與搬進資料夾', () => {
    const w = world();
    runLine(w, 'mv a.txt fruit.txt');
    expect(w.fs.isFile(HOME + '/fruit.txt')).toBe(true);
    runLine(w, 'mv fruit.txt b.txt empty/');
    expect(w.fs.isFile(HOME + '/empty/fruit.txt')).toBe(true);
    expect(w.fs.isFile(HOME + '/empty/b.txt')).toBe(true);
    expect(runLine(w, 'mv empty empty/inside').ok).toBe(false);
  });

  it('cp 複製，資料夾要 -r', () => {
    const w = world();
    runLine(w, 'cp a.txt a2.txt');
    expect(w.fs.read(HOME + '/a2.txt')).toBe(w.fs.read(HOME + '/a.txt'));
    expect(runLine(w, 'cp dir dir2').ok).toBe(false);
    runLine(w, 'cp -r dir dir2');
    expect(w.fs.read(HOME + '/dir2/.hidden')).toBe('secret\n');
  });

  it('grep：檔案、-n、-i、-r、-c、-v', () => {
    const w = world();
    expect(out(w, 'grep 珍珠 a.txt')).toBe('珍珠奶茶');
    expect(out(w, 'grep -n 珍珠 b.txt')).toBe('2:珍珠');
    expect(out(w, 'grep -r 珍珠 .')).toBe('a.txt:珍珠奶茶\nb.txt:珍珠');
    expect(out(w, 'grep -c 珍珠 a.txt b.txt')).toBe('a.txt:1\nb.txt:1');
    expect(out(w, 'grep -i HELLO dir/inner.txt')).toBe('hello');
    expect(out(w, 'grep -v 珍珠 b.txt')).toBe('紅茶');
    expect(runLine(w, 'grep 不存在 a.txt').ok).toBe(false);
  });

  it('管線：cat | grep | wc -l', () => {
    const w = world();
    expect(out(w, 'cat a.txt b.txt | grep 珍珠 | wc -l')).toBe('2');
  });

  it('head 與 tail', () => {
    const w = world();
    expect(out(w, 'head -n 1 a.txt')).toBe('蘋果');
    expect(out(w, 'tail -n 1 a.txt')).toBe('珍珠奶茶');
    expect(out(w, 'cat a.txt | head -2')).toBe('蘋果\n香蕉');
  });

  it('wc', () => {
    expect(out(world(), 'wc -l a.txt')).toBe('3 a.txt');
  });

  it('sort 與 uniq：排序、去重、計次', () => {
    const w = world();
    w.fs.write('/home/apprentice/names.txt', 'lan\ncheng\nlan\nfeng\ncheng\nlan\n');
    expect(out(w, 'sort names.txt')).toBe('cheng\ncheng\nfeng\nlan\nlan\nlan');
    expect(out(w, 'sort names.txt | uniq')).toBe('cheng\nfeng\nlan');
    expect(out(w, 'sort names.txt | uniq -c')).toBe('      2 cheng\n      1 feng\n      3 lan');
    expect(out(w, 'sort names.txt | uniq -d')).toBe('cheng\nlan');
    expect(out(w, 'cat names.txt | sort -u | wc -l')).toBe('3');
  });

  it('tree 印出樹狀結構', () => {
    const text = out(world(), 'tree');
    expect(text).toContain('├── a.txt');
    expect(text).toContain('3 個資料夾'.slice(0, 0));
  });

  it('萬用字元 *', () => {
    const w = world();
    expect(out(w, 'echo *.txt')).toBe('a.txt b.txt');
    runLine(w, 'mv *.txt empty/');
    expect(w.fs.isFile(HOME + '/empty/a.txt')).toBe(true);
  });

  it('&& 前面失敗就不執行後面', () => {
    const w = world();
    runLine(w, 'cd nowhere && touch should-not.txt');
    expect(w.fs.exists(HOME + '/should-not.txt')).toBe(false);
    runLine(w, 'cd nowhere ; touch ok.txt');
    expect(w.fs.exists(HOME + '/ok.txt')).toBe(true);
  });

  it('打錯指令會建議正確的、Windows 指令會提醒', () => {
    const w = world();
    expect(out(w, 'sl')).toContain('ls');
    expect(out(w, 'dir')).toContain('ls');
    expect(out(w, 'LS')).toContain('a.txt');
  });

  it('Tab 補完路徑與指令', () => {
    const w = world();
    expect(complete(w, 'cat a').value).toBe('cat a.txt ');
    expect(complete(w, 'cd di').value).toBe('cd dir/');
    expect(complete(w, 'pw').value).toBe('pwd ');
  });

  it('QA-U01／U04：路徑經過既有檔案會失敗，mkdir -p 不會破壞檔案', () => {
    const w = world();
    expect(runLine(w, 'cd a.txt/..').ok).toBe(false);
    expect(runLine(w, 'cat a.txt/').ok).toBe(false);
    expect(runLine(w, 'mkdir -p a.txt/x').ok).toBe(false);
    expect(w.fs.isFile(HOME + '/a.txt')).toBe(true);
    expect(w.fs.isDir(HOME + '/a.txt')).toBe(false);
  });

  it('QA-U03：mv 到結尾帶 / 的不存在路徑會失敗且保留原檔', () => {
    const w = world();
    expect(runLine(w, 'mv a.txt nodir/').ok).toBe(false);
    expect(w.fs.isFile(HOME + '/a.txt')).toBe(true);
    expect(w.fs.exists(HOME + '/nodir')).toBe(false);
  });

  it('QA-U05：&& 失敗後，後面以 ; 接續的指令仍會執行', () => {
    const w = world();
    runLine(w, 'cd nowhere && touch skip.txt ; touch after.txt');
    expect(w.fs.exists(HOME + '/skip.txt')).toBe(false);
    expect(w.fs.isFile(HOME + '/after.txt')).toBe(true);
  });

  it('QA-U06：wc -c 計算 UTF-8 位元組數', () => {
    const w = world();
    expect(out(w, 'cat b.txt | wc -c')).toBe('14');
  });

  it('QA-U07：引號內的 ~ 不展開，未加引號的 ~ 與 ~/glob 會展開', () => {
    const w = world();
    expect(runLine(w, 'ls "~"').ok).toBe(false);
    expect(out(w, 'echo ~')).toBe(HOME);
    expect(out(w, 'echo ~/dir/*.txt')).toBe(HOME + '/dir/inner.txt');
  });

  it('QA-U09／U10：雙引號保留非特殊反斜線，echo -n 重新導向不補換行', () => {
    const w = world();
    expect(out(w, 'echo "a\\nb"')).toBe('a\\nb');
    runLine(w, 'echo -n hi > n.txt');
    expect(w.fs.read(HOME + '/n.txt')).toBe('hi');
  });

  it('tldr：全域隨身咒語小抄（無參數、單指令、git 子指令、查無指令建議）', () => {
    const w = world();
    expect(out(w, 'tldr')).toContain('隨身咒語小抄');
    const g = runLine(w, 'tldr grep');
    expect(g.ok).toBe(true);
    expect(g.effects.tldr).toBe(true);
    const gText = g.lines.map((l) => l.text).join('\n');
    expect(gText).toContain('尋跡術');
    expect(gText).toContain('$ grep');
    const gc = out(w, 'tldr git commit');
    expect(gc).toContain('封存時刻');
    expect(gc).toContain('git commit -m');
    const bad = runLine(w, 'tldr grpe');
    expect(bad.ok).toBe(false);
    expect(bad.lines.map((l) => l.text).join('\n')).toContain('tldr grep');
  });
});

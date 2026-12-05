/**
 * QA：Linux 系統指令（tar、gzip、ln -s、chown、sudo）與 Bash 設定（alias、PATH、heredoc）行為測試。
 * 標準是真實 GNU tar／gzip／coreutils、sudo 與 GNU Bash 5.x；錯誤訊息是中文，只比對意思與結束碼。
 * 還沒修好的差異以 it.skip 標記並寫上 QA 編號（UNIX 指令 QA-U、Bash 行為 QA-B）。
 */
import { describe, expect, it } from 'vitest';
import { HOME } from '../src/engine/path';
import { runLine } from '../src/engine/shell';
import type { World } from '../src/engine/types';
import { buildVfs } from '../src/engine/vfs';

function world(): World {
  const w: World = {
    fs: buildVfs(HOME, {
      'notes.txt': 'apple\ncherry\n',
      'scores.txt': 'alice 90\nbob 72\n',
      'data.csv': 'name,score\n',
      'status.json': '{"ok":true}\n',
      'logs/app.log': 'INFO start\n',
      'logs/error.log': 'ERROR disk\n',
      'supply/potion.txt': 'heal\n',
      'supply/maps/north.txt': 'north\n',
      'empty/': null,
    }),
    cwd: HOME,
    git: null,
  };
  w.fs.write('/root/royal_edict.txt', 'secret\n');
  w.fs.write('/var/log/syslog', 'boot ok\n');
  return w;
}

const run = (w: World, cmd: string) => runLine(w, cmd);
const text = (w: World, cmd: string) => runLine(w, cmd).lines.map((l) => l.text).join('\n');
const out = (w: World, cmd: string) =>
  runLine(w, cmd)
    .lines.filter((l) => l.kind !== 'err' && l.kind !== 'dim' && l.kind !== 'hint' && l.kind !== 'info')
    .map((l) => l.text)
    .join('\n');
const read = (w: World, rel: string) => w.fs.read(rel.startsWith('/') ? rel : `${HOME}/${rel}`);
const exists = (w: World, rel: string) => w.fs.exists(rel.startsWith('/') ? rel : `${HOME}/${rel}`);
const NOENT = '沒有這個檔案或資料夾';

describe('tar：打包與解包', () => {
  it('-czf 打包、-tzf 查看、-xzf 解包後內容完全一樣', () => {
    const w = world();
    expect(run(w, 'tar -czf pack.tar.gz supply').ok).toBe(true);
    expect(exists(w, 'pack.tar.gz')).toBe(true);
    run(w, 'rm -r supply');
    const listing = out(w, 'tar -tzf pack.tar.gz');
    expect(listing).toContain('supply/potion.txt');
    expect(listing).toContain('supply/maps/north.txt');
    expect(run(w, 'tar -xzf pack.tar.gz').ok).toBe(true);
    expect(read(w, 'supply/maps/north.txt')).toBe('north\n');
    expect(read(w, 'supply/potion.txt')).toBe('heal\n');
  });

  it('舊式寫法（不加 -）與一次打包多個目標；-v 列出處理的檔案', () => {
    const w = world();
    expect(run(w, 'tar czf p.tgz supply notes.txt').ok).toBe(true);
    const listing = out(w, 'tar -tzf p.tgz');
    expect(listing).toContain('notes.txt');
    expect(listing).toContain('supply/potion.txt');
    expect(out(w, 'tar -cvf p.tar supply')).toContain('supply/potion.txt');
  });

  it('解包會覆蓋同名檔案（GNU tar 預設行為）', () => {
    const w = world();
    run(w, 'tar -czf pack.tar.gz supply');
    run(w, 'echo changed > supply/potion.txt');
    run(w, 'tar -xzf pack.tar.gz');
    expect(read(w, 'supply/potion.txt')).toBe('heal\n');
  });

  it('壓縮檔或打包目標不存在：失敗', () => {
    const w = world();
    expect(run(w, 'tar -xzf missing.tar.gz').ok).toBe(false);
    const r = run(w, 'tar -czf bad.tar.gz nope');
    expect(r.ok).toBe(false);
    expect(r.lines.map((l) => l.text).join('\n')).toContain(NOENT);
  });

  it.skip('-C 資料夾：解到指定資料夾，不能動到目前資料夾', () => {
    // QA-U29（未修）：-C 被當成旗標字母忽略，檔案直接解到目前資料夾，還會安靜地蓋掉同名檔案
    // GNU tar：tar -xzf pack.tar.gz -C dest → dest/supply/...
    const w = world();
    run(w, 'tar -czf pack.tar.gz supply');
    run(w, 'echo changed > supply/potion.txt');
    run(w, 'mkdir dest');
    expect(run(w, 'tar -xzf pack.tar.gz -C dest').ok).toBe(true);
    expect(read(w, 'dest/supply/potion.txt')).toBe('heal\n');
    expect(read(w, 'supply/potion.txt')).toBe('changed\n');
  });
});

describe('gzip：壓縮與解壓縮', () => {
  it('gzip 產生 .gz 並移除原檔；gzip -d 與 gunzip 還原', () => {
    const w = world();
    expect(run(w, 'gzip notes.txt').ok).toBe(true);
    expect(exists(w, 'notes.txt')).toBe(false);
    expect(exists(w, 'notes.txt.gz')).toBe(true);
    expect(run(w, 'gzip -d notes.txt.gz').ok).toBe(true);
    expect(read(w, 'notes.txt')).toBe('apple\ncherry\n');
    expect(exists(w, 'notes.txt.gz')).toBe(false);
    run(w, 'gzip data.csv');
    expect(run(w, 'gunzip data.csv.gz').ok).toBe(true);
    expect(read(w, 'data.csv')).toBe('name,score\n');
  });

  it('檔案不存在：失敗', () => {
    const w = world();
    expect(run(w, 'gzip nofile').ok).toBe(false);
  });

  it.skip('-k 保留原檔；-c 輸出到 stdout，不動原檔也不產生 .gz', () => {
    // QA-U30（未修）：-k、-c 都被當成沒有作用的旗標：-k 仍刪掉原檔；
    // gzip -c status.json > s.gz 反而刪掉 status.json、產生 status.json.gz，而 s.gz 是空的
    const w = world();
    run(w, 'gzip -k scores.txt');
    expect(exists(w, 'scores.txt')).toBe(true);
    expect(exists(w, 'scores.txt.gz')).toBe(true);
    run(w, 'gzip -c status.json > s.gz');
    expect(read(w, 'status.json')).toBe('{"ok":true}\n');
    expect(exists(w, 'status.json.gz')).toBe(false);
    expect(read(w, 's.gz')).not.toBe('');
    run(w, 'gzip -d s.gz');
    expect(read(w, 's')).toBe('{"ok":true}\n');
  });
});

describe('ln -s：符號連結（傳送門）', () => {
  it('連到檔案：cat 讀到目標內容、ls -l 顯示 l 與箭頭、寫入會寫進目標', () => {
    const w = world();
    expect(run(w, 'ln -s notes.txt link.txt').ok).toBe(true);
    expect(out(w, 'cat link.txt')).toBe('apple\ncherry');
    const ls = out(w, 'ls -l link.txt');
    expect(ls).toMatch(/^l/);
    expect(ls).toContain('link.txt -> notes.txt');
    run(w, 'echo more >> link.txt');
    expect(read(w, 'notes.txt')).toBe('apple\ncherry\nmore\n');
  });

  it('相對路徑的目標是從「連結所在的資料夾」算起', () => {
    const w = world();
    run(w, 'ln -s ../notes.txt logs/up.txt');
    expect(out(w, 'cat logs/up.txt')).toBe('apple\ncherry');
    run(w, 'ln -s notes.txt logs/bad.txt');
    const r = run(w, 'cat logs/bad.txt');
    expect(r.ok).toBe(false);
    expect(r.lines.map((l) => l.text).join('\n')).toContain(NOENT);
  });

  it('連結已存在要失敗，-f 才覆蓋；rm 只刪連結；目標刪掉後連結失效', () => {
    const w = world();
    run(w, 'ln -s notes.txt link.txt');
    expect(run(w, 'ln -s notes.txt link.txt').ok).toBe(false);
    expect(run(w, 'ln -sf scores.txt link.txt').ok).toBe(true);
    expect(out(w, 'cat link.txt')).toBe('alice 90\nbob 72');
    run(w, 'rm link.txt');
    expect(exists(w, 'link.txt')).toBe(false);
    expect(exists(w, 'scores.txt')).toBe(true);
    run(w, 'ln -s notes.txt l2');
    run(w, 'rm notes.txt');
    expect(run(w, 'cat l2').ok).toBe(false);
  });

  it.skip('連到資料夾：ls 列出目標內容、可以穿過連結讀檔、cd 進去後相對路徑可用', () => {
    // QA-U31（未修）：路徑中間經過連結資料夾時不會解析——ls loglink 只印出「loglink」，
    // cat loglink/syslog 與 cd loglink 後的 cat syslog 都說找不到檔案。ln -s 最常見的用途就是幫深層資料夾開捷徑
    const w = world();
    run(w, 'ln -s /var/log loglink');
    expect(out(w, 'ls loglink')).toBe('syslog');
    expect(out(w, 'cat loglink/syslog')).toBe('boot ok');
    run(w, 'cd loglink');
    expect(out(w, 'pwd')).toBe(`${HOME}/loglink`);
    expect(out(w, 'cat syslog')).toBe('boot ok');
  });

  it.skip('test -L／-h 判斷符號連結', () => {
    // QA-U32（未修）：[ -L link ] 一律回傳假
    const w = world();
    run(w, 'ln -s notes.txt link.txt');
    expect(out(w, '[ -L link.txt ] && echo yes || echo no')).toBe('yes');
    expect(out(w, 'test -h link.txt && echo yes || echo no')).toBe('yes');
    expect(out(w, '[ -L notes.txt ] && echo yes || echo no')).toBe('no');
  });
});

describe('chown：變更擁有者', () => {
  it('一般使用者不能 chown；sudo chown 之後別人的檔案就不能寫', () => {
    const w = world();
    const r = run(w, 'chown guard notes.txt');
    expect(r.ok).toBe(false);
    expect(r.lines.map((l) => l.text).join('\n')).toContain('Operation not permitted');
    expect(run(w, 'sudo chown guard notes.txt').ok).toBe(true);
    expect(out(w, 'ls -l notes.txt')).toContain('guard');
    expect(run(w, 'echo x >> notes.txt').ok).toBe(false);
    expect(read(w, 'notes.txt')).toBe('apple\ncherry\n');
  });

  it('-R 遞迴、使用者:群組 寫法、目標不存在要失敗', () => {
    const w = world();
    run(w, 'sudo chown -R guard logs');
    for (const l of out(w, 'ls -l logs').split('\n')) expect(l).toContain('guard');
    expect(run(w, 'sudo chown apprentice:adventurers logs/app.log').ok).toBe(true);
    expect(out(w, 'ls -l logs/app.log')).not.toContain('guard');
    expect(run(w, 'sudo chown guard nope.txt').ok).toBe(false);
  });

  it.skip('不存在的使用者要報錯，不能改成任意名字', () => {
    // QA-U33（未修，低）：GNU chown：sudo chown nosuchuser f → chown: invalid user: 'nosuchuser'（結束碼 1）
    const w = world();
    expect(run(w, 'sudo chown nosuchuser scores.txt').ok).toBe(false);
    expect(out(w, 'ls -l scores.txt')).not.toContain('nosuchuser');
  });
});

describe('sudo：借用 root 權限', () => {
  it('沒有權限的檔案要加 sudo 讀取；sudo 的身分不會留到下一個指令', () => {
    const w = world();
    const denied = run(w, 'cat /root/royal_edict.txt');
    expect(denied.ok).toBe(false);
    expect(denied.lines.map((l) => l.text).join('\n')).toContain('Permission denied');
    expect(out(w, 'sudo cat /root/royal_edict.txt')).toBe('secret');
    expect(out(w, 'sudo whoami')).toBe('root');
    expect(out(w, 'whoami')).toBe('apprentice');
    expect(out(w, 'sudo -u guard whoami')).toBe('guard');
  });

  it.skip('sudo 建立的檔案擁有者是 root，之後一般身分不能寫', () => {
    // QA-U41（未修，低）：sudo touch 在家目錄建立的檔案仍記成 apprentice 擁有，之後照樣能寫。
    // 真實系統：-rw-r--r-- 1 root root … mine.txt，再 echo y >> mine.txt → Permission denied（常見的 sudo 後遺症）
    const w = world();
    run(w, 'sudo touch mine.txt');
    expect(out(w, 'ls -l mine.txt')).toContain('root');
    expect(run(w, 'echo y >> mine.txt').ok).toBe(false);
  });

  it('沒有接指令：用法錯誤', () => {
    const w = world();
    expect(run(w, 'sudo').ok).toBe(false);
  });

  it.skip('sudo 不能執行 cd 這類 shell 內建指令', () => {
    // QA-U34（未修）：sudo cd /root 會成功並把目前位置換到 /root。
    // 真實系統：sudo: cd: command not found（結束碼 1），目前位置不變——這是新手最常見的誤解，遊戲不該教反
    const w = world();
    expect(run(w, 'sudo cd /root').ok).toBe(false);
    expect(w.cwd).toBe(HOME);
  });

  it.skip('sudo echo … > 檔案 的重新導向是由一般身分的 shell 做的，寫不進 /root', () => {
    // QA-U35（未修）：重新導向也用 root 身分寫入，/root/x.txt 被成功建立。
    // 真實系統：bash: /root/x.txt: Permission denied；正確做法是 echo hi | sudo tee /root/x.txt
    const w = world();
    const r = run(w, 'sudo echo hi > /root/x.txt');
    expect(r.ok).toBe(false);
    expect(r.lines.map((l) => l.text).join('\n')).toMatch(/Permission denied|權限不足/);
    expect(w.fs.exists('/root/x.txt')).toBe(false);
  });

  it.skip('不在 sudo 群組的使用者（guard）不能用 sudo', () => {
    // QA-U36（未修，低）：id 顯示 guard 只在 watchtower 群組，sudo 卻照樣成功。
    // 真實系統：guard is not in the sudoers file. This incident will be reported.
    const w = world();
    run(w, 'su guard');
    expect(run(w, 'sudo cat /root/royal_edict.txt').ok).toBe(false);
  });
});

describe('alias、PATH 與 type／which', () => {
  it('定義、帶參數使用、列出、查單一個、取消別名', () => {
    const w = world();
    run(w, "alias ll='ls -la'");
    expect(out(w, 'll logs')).toContain('app.log');
    expect(out(w, 'alias')).toBe("alias ll='ls -la'");
    expect(out(w, 'alias ll')).toBe("alias ll='ls -la'");
    run(w, "alias greet='echo hello'");
    expect(out(w, 'greet world')).toBe('hello world');
    run(w, 'unalias ll');
    expect(run(w, 'll').ok).toBe(false);
    expect(w.sh?.status).toBe(127);
  });

  it('別名不吃位置參數（$1 是 shell 自己的）；同名別名不會無限展開', () => {
    const w = world();
    run(w, "alias say='echo [$1]'");
    expect(out(w, 'say hi')).toBe('[] hi');
    run(w, "alias ls='ls -l'");
    expect(out(w, 'ls logs')).toMatch(/^-rw/m);
  });

  it('寫進 .bashrc 的 alias 與 PATH 要 source 後才生效', () => {
    const w = world();
    run(w, 'mkdir -p tools');
    run(w, "echo 'echo tool-ran' > tools/mytool");
    run(w, 'chmod +x tools/mytool');
    expect(run(w, 'mytool').ok).toBe(false);
    run(w, `echo "alias gs='git status'" >> .bashrc`);
    run(w, `echo 'export PATH="$HOME/tools:$PATH"' >> .bashrc`);
    expect(run(w, 'alias gs').ok).toBe(false);
    run(w, 'source .bashrc');
    expect(out(w, 'alias gs')).toBe("alias gs='git status'");
    expect(out(w, 'mytool')).toBe('tool-ran');
  });

  it.skip('別名只在互動式 shell 有效，bash script.sh 與 ./script.sh 不會繼承', () => {
    // QA-B12（未修）：別名會一路帶進子 shell 執行的腳本。
    // 真實 Bash：非互動式 shell 預設不展開別名，子 shell 也不繼承 → s.sh: line 1: greet: command not found（127）
    // 玩家會誤以為腳本可以依賴自己的 alias，換到真實系統就壞掉
    const w = world();
    run(w, "alias greet='echo hello'");
    run(w, "echo 'greet from-script' > s.sh");
    expect(run(w, 'bash s.sh').ok).toBe(false);
    expect(w.sh?.status).toBe(127);
    run(w, 'chmod +x s.sh');
    expect(run(w, './s.sh').ok).toBe(false);
  });

  it.skip('type 認得別名、type 與 which 認得 PATH 裡的自訂工具', () => {
    // QA-B13（未修）：type ll 回「找不到」；加進 PATH 的 mytool 能執行，但 which mytool 沒有輸出、type mytool 回「找不到」
    // 真實 Bash：ll is aliased to `ls -la'；mytool is /home/apprentice/tools/mytool；which → /home/apprentice/tools/mytool
    const w = world();
    run(w, "alias ll='ls -la'");
    expect(text(w, 'type ll')).toContain('ls -la');
    run(w, 'mkdir -p tools');
    run(w, "echo 'echo tool-ran' > tools/mytool");
    run(w, 'chmod +x tools/mytool');
    run(w, 'export PATH="$HOME/tools:$PATH"');
    expect(out(w, 'which mytool')).toBe(`${HOME}/tools/mytool`);
    expect(text(w, 'type mytool')).toContain(`${HOME}/tools/mytool`);
  });
});

describe('heredoc（<<）', () => {
  it('結束標記沒加引號會展開變數；加單引號或雙引號就原樣保留', () => {
    const w = world();
    expect(out(w, 'cat << EOF\nHi $USER\nEOF')).toBe('Hi apprentice');
    expect(out(w, "cat << 'EOF'\nHi $USER\nEOF")).toBe('Hi $USER');
    expect(out(w, 'cat << "EOF"\nHi $USER\nEOF')).toBe('Hi $USER');
  });

  it('<<- 去掉開頭的 Tab；可以接重新導向、管線與 while read', () => {
    const w = world();
    expect(out(w, 'cat <<- EOF\n\tindented\n\tEOF')).toBe('indented');
    run(w, 'cat << EOF > out.txt\nline1\nline2\nEOF');
    expect(read(w, 'out.txt')).toBe('line1\nline2\n');
    expect(out(w, 'cat << EOF | wc -l\na\nb\nEOF')).toBe('2');
    expect(out(w, 'while read l; do echo "[$l]"; done << EOF\na\nb\nEOF')).toBe('[a]\n[b]');
  });

  it('結束標記那一行要完全相同（後面多空白不算結束）；函式裡也能用', () => {
    const w = world();
    expect(out(w, 'cat << EOF\nx\nEOF \nEOF')).toBe('x\nEOF ');
    expect(out(w, 'f() { cat << EOF\nin func $1\nEOF\n}; f arg')).toBe('in func arg');
  });

  it('還沒遇到結束標記：等待繼續輸入', () => {
    const w = world();
    expect(run(w, 'cat << EOF\nline1').incomplete).toBe(true);
  });

  it.skip('沒加引號的 heredoc 也要展開 $( ) 與 $(( ))，\\$ 是字面的 $', () => {
    // QA-B11（未修）：只展開 $變數；$(echo sub)、$((1+2)) 原樣印出，\$HOME 印成「\/home/apprentice」
    // 真實 Bash：cat << EOF 內容 $(echo sub) $((1+2)) \$HOME → sub 3 $HOME
    const w = world();
    expect(out(w, 'cat << EOF\n$(echo sub) $((1+2)) \\$HOME\nEOF')).toBe('sub 3 $HOME');
  });
});

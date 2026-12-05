/** 歷史展開 `!!`／`!$`／`sudo !!` 測試。 */
import { describe, expect, it } from 'vitest';
import { expandHistory, lastWord } from '../src/engine/histexpand';
import { COMMAND_DOCS } from '../src/engine/docs';
import { Game } from '../src/game/game';
import { levelById } from '../src/game/levels';

/** 每個測試都從頭開始這一關（Game 會讀回記憶體存檔，所以要重新 start 清空歷史） */
function fresh(id: string): Game {
  const g = new Game(id);
  g.start(levelById(id)!);
  return g;
}

const text = (r: { lines: { text: string }[] }) => r.lines.map((l) => l.text).join('\n');

describe('expandHistory', () => {
  it('沒有 !! 或 !$ 時不動', () => {
    expect(expandHistory('ls -a', ['pwd'])).toEqual({ kind: 'none' });
    expect(expandHistory('[ "$a" != "b" ]', ['pwd'])).toEqual({ kind: 'none' });
    expect(expandHistory('if ! true; then echo x; fi', ['pwd'])).toEqual({ kind: 'none' });
  });

  it('!! 換成上一條指令，sudo !! 前面加 sudo', () => {
    expect(expandHistory('!!', ['pwd', 'cat /root/a.txt'])).toEqual({ kind: 'ok', text: 'cat /root/a.txt' });
    expect(expandHistory('sudo !!', ['cat /root/a.txt'])).toEqual({ kind: 'ok', text: 'sudo cat /root/a.txt' });
    expect(expandHistory('!! | wc -l', ['ls'])).toEqual({ kind: 'ok', text: 'ls | wc -l' });
  });

  it('!$ 換成上一條指令的最後一個參數', () => {
    expect(expandHistory('cd !$', ['mkdir shed'])).toEqual({ kind: 'ok', text: 'cd shed' });
    expect(expandHistory('cat !$', ['echo hi > "my note.txt"'])).toEqual({ kind: 'ok', text: "cat 'my note.txt'" });
  });

  it('單引號裡和 \\! 跳脫的不展開；雙引號裡照 Bash 展開', () => {
    expect(expandHistory("echo 'wow!!'", ['ls'])).toEqual({ kind: 'none' });
    expect(expandHistory('echo \\!!', ['ls'])).toEqual({ kind: 'none' });
    expect(expandHistory('echo "!!"', ['ls'])).toEqual({ kind: 'ok', text: 'echo "ls"' });
  });

  it('沒有上一條指令時回報 event not found', () => {
    const r = expandHistory('sudo !!', []);
    expect(r.kind).toBe('error');
    if (r.kind === 'error') expect(r.message).toContain('!!: event not found');
  });

  it('lastWord 處理引號與空白', () => {
    expect(lastWord('mkdir -p a/b')).toBe('a/b');
    expect(lastWord('echo "a b"')).toBe("'a b'");
    expect(lastWord('ls')).toBe('ls');
  });
});

describe('Game 裡的 !! 與 sudo !!', () => {
  it('權限不足後 sudo !! 能用 root 權限讀到 /root 檔案', () => {
    const g = fresh('unix-3-2');
    const denied = g.run('cat /root/royal_edict.txt');
    expect(denied.ok).toBe(false);
    const res = g.run('sudo !!');
    expect(res.expanded).toBe('sudo cat /root/royal_edict.txt');
    expect(res.ok).toBe(true);
    expect(text(res)).toContain('國王密令');
    expect(g.history[g.history.length - 1]).toBe('sudo cat /root/royal_edict.txt');
  });

  it('!! 重新執行上一條，歷史記錄存展開後的指令', () => {
    const g = fresh('unix-1-1');
    g.run('pwd');
    const res = g.run('!!');
    expect(res.expanded).toBe('pwd');
    expect(text(res)).toContain('/home/');
    expect(g.history.slice(-2)).toEqual(['pwd', 'pwd']);
  });

  it('第一條就打 !! 會報錯、不會寫進歷史也不會當掉', () => {
    const g = fresh('unix-1-1');
    const res = g.run('!!');
    expect(res.ok).toBe(false);
    expect(text(res)).toContain('event not found');
    expect(g.history).toEqual([]);
  });

  it('mkdir 之後 cd !$ 走進剛建好的資料夾', () => {
    const g = fresh('unix-1-1');
    g.run('mkdir shed');
    const res = g.run('cd !$');
    expect(res.expanded).toBe('cd shed');
    expect(g.world.cwd.endsWith('/shed')).toBe(true);
  });

  it('tldr sudo 與 tldr history 有 !! 範例', () => {
    const sudo = COMMAND_DOCS.find((d) => d.name === 'sudo');
    const hist = COMMAND_DOCS.find((d) => d.name === 'history');
    expect(sudo?.tldr?.some((t) => t.cmd === 'sudo !!')).toBe(true);
    expect(hist?.tldr?.some((t) => t.cmd === '!!')).toBe(true);
  });
});

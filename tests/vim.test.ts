import { describe, expect, it } from 'vitest';
import { HOME, join } from '../src/engine/path';
import { VimSession, runVimBatch } from '../src/engine/vim';
import { Game } from '../src/game/game';
import { levelById } from '../src/game/levels';

describe('VimSession 純引擎狀態機', () => {
  it('NORMAL 移動：h/j/k/l、0/$、gg/G 與 :行號', () => {
    const v = new VimSession({
      path: '/home/apprentice/a.txt',
      displayName: 'a.txt',
      content: 'hello\nworld\nlast line\n',
    });
    expect(v.mode).toBe('NORMAL');
    expect([v.row, v.col]).toEqual([0, 0]);

    v.handleKey('l');
    v.handleKey('l');
    expect([v.row, v.col]).toEqual([0, 2]);
    v.handleKey('h');
    expect([v.row, v.col]).toEqual([0, 1]);
    v.handleKey('$');
    expect(v.col).toBe(4);
    v.handleKey('0');
    expect(v.col).toBe(0);

    v.handleKey('G');
    expect(v.row).toBe(2);
    v.handleKey('g');
    v.handleKey('g');
    expect(v.row).toBe(0);

    v.handleKey(':');
    v.insertText('2');
    v.handleKey('Enter');
    expect(v.row).toBe(1);
    expect(v.mode).toBe('NORMAL');
  });

  it('INSERT 模式：i/a/o/O、中文輸入、Enter、Backspace、Esc 返回 NORMAL', () => {
    const v = new VimSession({
      path: '/home/apprentice/note.txt',
      displayName: 'note.txt',
      content: '星火\n',
    });
    // a 在游標後插入
    v.handleKey('a');
    expect(v.mode).toBe('INSERT');
    v.insertText('不滅');
    v.handleKey('Escape');
    expect(v.mode).toBe('NORMAL');
    expect(v.lines[0]).toBe('星不滅火');

    // o 在下方開新行、Backspace 刪字
    v.handleKey('o');
    expect(v.mode).toBe('INSERT');
    v.insertText('第二行測試X');
    v.handleKey('Backspace');
    v.handleKey('Escape');
    expect(v.lines[1]).toBe('第二行測試');

    // O 在上方開新行
    v.handleKey('O');
    v.insertText('插在中間');
    v.handleKey('Escape');
    expect(v.lines).toEqual(['星不滅火', '插在中間', '第二行測試']);
  });

  it('x 刪字、dd 刪整行、yy 複製、p 貼上、u 多步復原', () => {
    const v = new VimSession({
      path: '/home/apprentice/edit.txt',
      displayName: 'edit.txt',
      content: 'alpha\nbeta\ngamma\n',
    });
    // x 刪第一字
    v.handleKey('x');
    expect(v.lines[0]).toBe('lpha');

    // j -> dd 刪第二行
    v.handleKey('j');
    v.handleKey('d');
    v.handleKey('d');
    expect(v.lines).toEqual(['lpha', 'gamma']);
    expect(v.yankReg).toEqual(['beta']);

    // p 貼到下一行
    v.handleKey('p');
    expect(v.lines).toEqual(['lpha', 'gamma', 'beta']);

    // yy 複製 + p 貼上
    v.handleKey('y');
    v.handleKey('y');
    v.handleKey('p');
    expect(v.lines).toEqual(['lpha', 'gamma', 'beta', 'beta']);

    // 連續 u 多步復原回原貌
    v.handleKey('u');
    v.handleKey('u');
    v.handleKey('u');
    v.handleKey('u');
    expect(v.lines).toEqual(['alpha', 'beta', 'gamma']);
    expect(v.dirty).toBe(false);
  });

  it('/ 搜尋與 n 跳下一個符合位置', () => {
    const v = new VimSession({
      path: '/home/apprentice/log.txt',
      displayName: 'log.txt',
      content: 'ok line\nWARN one\nok again\nWARN two\n',
    });
    v.handleKey('/');
    expect(v.mode).toBe('SEARCH');
    v.insertText('WARN');
    v.handleKey('Enter');
    expect(v.mode).toBe('NORMAL');
    expect(v.row).toBe(1);
    expect(v.col).toBe(0);

    v.handleKey('n');
    expect(v.row).toBe(3);
    expect(v.col).toBe(0);
  });

  it(':q 在未存檔時顯示 E37 拒絕離開；:w 存檔、:q! 放棄離開、:wq 存檔離開', () => {
    const v = new VimSession({
      path: '/home/apprentice/test.txt',
      displayName: 'test.txt',
      content: 'original\n',
    });
    v.handleKey('i');
    v.insertText('edited ');
    v.handleKey('Escape');
    expect(v.dirty).toBe(true);

    // :q 必須被 E37 擋下
    v.handleKey(':');
    v.insertText('q');
    const qRes = v.handleKey('Enter');
    expect(qRes.action).toBeUndefined();
    expect(v.closed).toBe(false);
    expect(v.statusIsError).toBe(true);
    expect(v.statusMsg).toContain('E37');

    // :w 存檔後清除 dirty
    const wRes = v.execEx('w');
    expect(wRes.action).toBe('save');
    expect(v.dirty).toBe(false);
    expect(v.savedOnce).toBe(true);

    // 再次修改後用 :q! 強制放棄離開
    v.handleKey('x');
    expect(v.dirty).toBe(true);
    const fqRes = v.execEx('q!');
    expect(fqRes.action).toBe('force-quit');
    expect(v.closed).toBe(true);
    expect(v.forcedQuit).toBe(true);
  });

  it('受保護文物與唯讀檔：阻擋 :w / :wq 寫入，但允許 :q! 離開', () => {
    const prot = new VimSession({
      path: '/home/apprentice/royal_oath.txt',
      displayName: 'royal_oath.txt',
      content: '誓約\n',
      protectedOverwrite: true,
    });
    const wRes = prot.execEx('wq');
    expect(wRes.action).toBeUndefined();
    expect(prot.closed).toBe(false);
    expect(prot.statusIsError).toBe(true);
    expect(prot.statusMsg).toContain('王國的重要文物');

    const fq = prot.execEx('q!');
    expect(fq.action).toBe('force-quit');
    expect(prot.closed).toBe(true);

    const ro = runVimBatch(
      { path: '/etc/ro.conf', displayName: 'ro.conf', content: 'A=1\n', readonly: true },
      ['s/1/2/', 'wq'],
    );
    expect(ro.ok).toBe(false);
    expect(ro.saved).toBe(false);
    expect(ro.message).toContain('E45');
  });
});

describe('vim 指令整合與保護機制', () => {
  it('無參數、資料夾、受保護檔 -c wq 寫入都會正確報錯，且原檔不受影響', () => {
    const g = new Game('unix-1-1');
    g.start(levelById('unix-1-1')!);

    expect(g.run('vim').ok).toBe(false);
    expect(g.run('vim village').ok).toBe(false);

    g.run('cd village');
    const notice = join(HOME, 'village/royal_notice.txt');
    const before = g.world.fs.read(notice);
    const blocked = g.run("vim -c 'a:hacked' -c 'wq' royal_notice.txt");
    expect(blocked.ok).toBe(false);
    expect(blocked.lines.some((l) => l.text.includes('王國的重要文物'))).toBe(true);
    expect(g.world.fs.read(notice)).toBe(before);

    // 互動開檔觸發 effects.vim（不轉跳 edit）
    const openRes = g.run('vim royal_notice.txt');
    expect(openRes.ok).toBe(true);
    expect(openRes.effects.vim).toBe(notice);
    expect(openRes.effects.edit).toBeUndefined();
  });

  it('vim 支援開新檔、vi 別名與 tldr/man vim', () => {
    const g = new Game('unix-6-5');
    g.start(levelById('unix-6-5')!);
    expect(g.run("vi -c 'a:hello' -c 'wq' brand_new.txt").ok).toBe(true);
    expect(g.world.fs.read(join(HOME, 'workshop/brand_new.txt'))).toBe('hello\n');

    const tldr = g.run('tldr vim');
    expect(tldr.ok).toBe(true);
    expect(tldr.lines.map((l) => l.text).join('\n')).toContain(':wq');
  });

  it('unix-6-6：互動式 applyVim 模擬 :q! 撤退與 dd 刪錯行過關', () => {
    const g = new Game('unix-6-6');
    g.start(levelById('unix-6-6')!);
    const oathPath = join(HOME, 'workshop/royal_oath.txt');
    const draftPath = join(HOME, 'workshop/draft_spell.txt');

    // 先 :q! 撤退
    const r1 = g.applyVim(oathPath, {
      saved: false,
      forcedQuit: true,
      content: g.world.fs.read(oathPath) ?? '',
      actions: [':q!'],
    });
    expect(g.done[0]).toBe(true);
    expect(r1.completed).toBe(false);

    // 再刪掉雜訊行並存檔
    const r2 = g.applyVim(draftPath, {
      saved: true,
      forcedQuit: false,
      content: '星銅鍛造步驟：\n點燃藍焰爐火\n冷卻並封裝\n',
      actions: ['dd', ':wq'],
    });
    expect(g.done[1]).toBe(true);
    expect(r2.completed).toBe(true);
  });
});

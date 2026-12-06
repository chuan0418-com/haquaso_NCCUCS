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

describe('Mini-Vim 深度升級（進階快捷鍵、次數前綴、Redo、VISUAL、搜尋高亮與相對行號）', () => {
  it('單字移動 w/b/e、行首非空白 ^ 與流暢插入入口 I/A', () => {
    const v = new VimSession({
      path: '/home/apprentice/words.txt',
      displayName: 'words.txt',
      content: '  hello world\nfoo bar\n',
    });

    // ^ 跳行首第一個非空白字元
    v.handleKey('^');
    expect([v.row, v.col]).toEqual([0, 2]);

    // w 跳下一個單字開頭（含跨行）
    v.handleKey('w');
    expect([v.row, v.col]).toEqual([0, 8]);
    v.handleKey('w');
    expect([v.row, v.col]).toEqual([1, 0]);

    // e 跳單字結尾、b 跳上一個單字開頭
    v.handleKey('e');
    expect([v.row, v.col]).toEqual([1, 2]);
    v.handleKey('b');
    expect([v.row, v.col]).toEqual([1, 0]);
    v.handleKey('b');
    expect([v.row, v.col]).toEqual([0, 8]);

    // I 在行首第一個非空白字元進 INSERT
    v.handleKey('I');
    expect(v.mode).toBe('INSERT');
    expect([v.row, v.col]).toEqual([0, 2]);
    v.insertText('>>');
    v.handleKey('Escape');
    expect(v.lines[0]).toBe('  >>hello world');

    // A 在行尾進 INSERT
    v.handleKey('A');
    expect(v.mode).toBe('INSERT');
    v.insertText('!');
    v.handleKey('Escape');
    expect(v.lines[0]).toBe('  >>hello world!');
  });

  it('組合編輯：dw/cw/cc/D/C/r/J 與字元級／行級 p/P、N 反向搜尋', () => {
    const v = new VimSession({
      path: '/home/apprentice/ops.txt',
      displayName: 'ops.txt',
      content: 'alpha beta gamma\n  second line\nthird line\n',
    });

    // dw 刪單字並存入字元級剪貼簿，再用 P 貼於游標前
    v.handleKey('d');
    v.handleKey('w');
    expect(v.lines[0]).toBe('beta gamma');
    expect(v.yankMode).toBe('char');
    v.handleKey('P');
    expect(v.lines[0]).toBe('alpha beta gamma');

    // cw 刪單字並直接進 INSERT
    v.handleKey('0');
    v.handleKey('c');
    v.handleKey('w');
    expect(v.mode).toBe('INSERT');
    v.insertText('ALPHA');
    v.handleKey('Escape');
    expect(v.lines[0]).toBe('ALPHA beta gamma');

    // r<char> 單字元替換（不進 INSERT）
    v.handleKey('0');
    v.handleKey('r');
    v.handleKey('X');
    expect(v.mode).toBe('NORMAL');
    expect(v.lines[0]).toBe('XLPHA beta gamma');

    // D 刪到行尾
    v.handleKey('w');
    v.handleKey('D');
    expect(v.lines[0]).toBe('XLPHA ');

    // J 合併下一行（單空白）
    v.handleKey('0');
    v.handleKey('J');
    expect(v.lines).toEqual(['XLPHA  second line', 'third line']);

    // cc 清空整行並進 INSERT
    v.handleKey('j');
    v.handleKey('c');
    v.handleKey('c');
    expect(v.mode).toBe('INSERT');
    v.insertText('brand new');
    v.handleKey('Escape');
    expect(v.lines[1]).toBe('brand new');

    // C 刪到行尾並進 INSERT
    v.handleKey('0');
    v.handleKey('w');
    v.handleKey('C');
    expect(v.mode).toBe('INSERT');
    v.insertText('OLD');
    v.handleKey('Escape');
    expect(v.lines[1]).toBe('brand OLD');

    // 行級 P 貼到目前行上方
    v.handleKey('y');
    v.handleKey('y');
    v.handleKey('P');
    expect(v.lines).toEqual(['XLPHA  second line', 'brand OLD', 'brand OLD']);

    // N 往回搜尋上一個命中
    const s = new VimSession({
      path: '/home/apprentice/s.txt',
      displayName: 's.txt',
      content: 'HIT 1\nmid\nHIT 2\nHIT 3\n',
    });
    s.handleKey('/');
    s.insertText('HIT');
    s.handleKey('Enter');
    expect(s.row).toBe(2);
    s.handleKey('n');
    expect(s.row).toBe(3);
    s.handleKey('N');
    expect(s.row).toBe(2);
    s.handleKey('N');
    expect(s.row).toBe(0);
  });

  it('數字次數前綴（3j、2dd、4w、3x、5l、0 維持行首、Esc 清除）與 Ctrl+r Redo', () => {
    const v = new VimSession({
      path: '/home/apprentice/count.txt',
      displayName: 'count.txt',
      content: 'one two three four five\nline 2\nline 3\nline 4\nline 5\n',
    });

    // 4w 跳 4 個單字，0（尚無前綴）仍跳行首，5l 往右 5 格
    v.handleKey('4');
    expect(v.pendingDisplay).toBe('4');
    v.handleKey('w');
    expect([v.row, v.col]).toEqual([0, 19]);
    v.handleKey('0');
    expect(v.col).toBe(0);
    v.handleKey('5');
    v.handleKey('l');
    expect(v.col).toBe(5);

    // 3x 連刪 3 字元
    v.handleKey('0');
    v.handleKey('3');
    v.handleKey('x');
    expect(v.lines[0]).toBe(' two three four five');

    // Esc 清除前綴
    v.handleKey('2');
    v.handleKey('d');
    expect(v.pendingDisplay).toBe('2d');
    v.handleKey('Escape');
    expect(v.pendingDisplay).toBe('');

    // 3j 下移 3 行，2dd 刪 2 行
    v.handleKey('3');
    v.handleKey('j');
    expect(v.row).toBe(3);
    v.handleKey('2');
    v.handleKey('d');
    v.handleKey('d');
    expect(v.lines).toEqual([' two three four five', 'line 2', 'line 3']);

    // u 復原 + Ctrl+r Redo 重做 + 新編輯清空 redoStack
    v.handleKey('u');
    expect(v.lines).toHaveLength(5);
    v.handleKey('Ctrl+r');
    expect(v.lines).toHaveLength(3);
    v.handleKey('u');
    expect(v.lines).toHaveLength(5);
    // 新編輯後 Ctrl+r 不可再套用舊 redo
    v.handleKey('x');
    const afterNewEdit = [...v.lines];
    v.handleKey('Ctrl+r');
    expect(v.lines).toEqual(afterNewEdit);
  });

  it('ZZ 快捷存檔離開與 ZQ 快捷強制離開', () => {
    const a = new VimSession({
      path: '/home/apprentice/z1.txt',
      displayName: 'z1.txt',
      content: 'abc\n',
    });
    a.handleKey('x');
    a.handleKey('Z');
    const zz = a.handleKey('Z');
    expect(zz.action).toBe('save-close');
    expect(a.savedOnce).toBe(true);
    expect(a.closed).toBe(true);

    const b = new VimSession({
      path: '/home/apprentice/z2.txt',
      displayName: 'z2.txt',
      content: 'abc\n',
    });
    b.handleKey('x');
    b.handleKey('Z');
    const zq = b.handleKey('Q');
    expect(zq.action).toBe('force-quit');
    expect(b.forcedQuit).toBe(true);
    expect(b.closed).toBe(true);
  });

  it('VISUAL（v）與 VISUAL_LINE（V）選區、互切、y/d/c 操作與 Esc/Ctrl+c 退出', () => {
    const v = new VimSession({
      path: '/home/apprentice/vis.txt',
      displayName: 'vis.txt',
      content: 'hello world\nsecond row\nthird row\n',
    });

    // v 字元級選區 + 移動 + y 複製
    v.handleKey('v');
    expect(v.mode).toBe('VISUAL');
    v.handleKey('e');
    expect(v.getSelectionRange()).toEqual({
      startRow: 0,
      startCol: 0,
      endRow: 0,
      endCol: 4,
      linewise: false,
    });
    v.handleKey('y');
    expect(v.mode).toBe('NORMAL');
    expect(v.getSelectionRange()).toBeNull();
    expect(v.yankMode).toBe('char');
    expect(v.yankReg).toEqual(['hello']);

    // v ↔ V 互切 + Ctrl+c 退出
    v.handleKey('v');
    expect(v.mode).toBe('VISUAL');
    v.handleKey('V');
    expect(v.mode).toBe('VISUAL_LINE');
    v.handleKey('Ctrl+c');
    expect(v.mode).toBe('NORMAL');

    // V 整行選取兩行並 d 刪除
    v.handleKey('j');
    v.handleKey('V');
    v.handleKey('j');
    expect(v.getSelectionRange()).toMatchObject({ startRow: 1, endRow: 2, linewise: true });
    v.handleKey('d');
    expect(v.mode).toBe('NORMAL');
    expect(v.lines).toEqual(['hello world']);

    // v 選取並 c 刪除後直接進 INSERT
    v.handleKey('0');
    v.handleKey('v');
    v.handleKey('e');
    v.handleKey('c');
    expect(v.mode).toBe('INSERT');
    v.insertText('HI');
    v.handleKey('Escape');
    expect(v.lines[0]).toBe('HI world');
  });

  it('搜尋高亮與 :noh 關閉高亮、:set rnu / :set nornu 相對行號切換', () => {
    const v = new VimSession({
      path: '/home/apprentice/hl.txt',
      displayName: 'hl.txt',
      content: 'foo 1\nbar 2\nfoo 3\n',
    });

    expect(v.searchHighlight).toBe(false);
    v.handleKey('/');
    v.insertText('foo');
    v.handleKey('Enter');
    expect(v.searchHighlight).toBe(true);

    v.execEx('noh');
    expect(v.searchHighlight).toBe(false);

    expect(v.relativeNumber).toBe(false);
    v.execEx('set rnu');
    expect(v.relativeNumber).toBe(true);
    v.execEx('set nornu');
    expect(v.relativeNumber).toBe(false);
    v.execEx('set relativenumber');
    expect(v.relativeNumber).toBe(true);
  });
});

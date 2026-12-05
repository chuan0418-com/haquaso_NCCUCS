/** 錯誤分析引擎 explainError 與防暴雷過濾單元測試。 */
import { describe, expect, it } from 'vitest';
import { explainError } from '../src/engine/explain';
import { sanitizeTryNext } from '../src/ui/why';
import { levelById } from '../src/game/levels';

describe('explainError 錯誤分析引擎', () => {
  it('指令成功時回傳 null', () => {
    expect(explainError({ input: 'ls', stderr: '', exitCode: 0, cwd: '/home/apprentice' })).toBeNull();
    expect(explainError({ input: '   ', stderr: '', exitCode: 1, cwd: '/home/apprentice' })).toBeNull();
  });

  it('辨識大寫指令、拼字錯誤與 Windows 指令', () => {
    const upper = explainError({ input: 'LS', stderr: 'bash: 找不到指令：LS', exitCode: 127, cwd: '/home/apprentice' });
    expect(upper?.title).toContain('小寫');

    const typo = explainError({ input: 'sl', stderr: 'bash: 找不到指令：sl', exitCode: 127, cwd: '/home/apprentice' });
    expect(typo?.title).toContain('不認得');
    expect(typo?.tryNext).toContain('ls');

    const win = explainError({ input: 'dir', stderr: 'bash: dir：這是 Windows 的指令', exitCode: 127, cwd: '/home/apprentice' });
    expect(win?.title).toContain('Windows');
    expect(win?.tryNext).toContain('ls');
  });

  it('辨識 Bash 等號空白與 [ ] 少空白', () => {
    const eq = explainError({ input: 'HERO = 法師', stderr: 'bash: HERO：找不到指令。設定變數時，= 的兩邊不能有空格', exitCode: 127, cwd: '/opt/staracademy' });
    expect(eq?.title).toContain('=');

    const br = explainError({ input: 'if [-f a.txt]; then echo ok; fi', stderr: 'bash: [-f：找不到指令。[ 的後面要空一格', exitCode: 127, cwd: '/opt/staracademy' });
    expect(br?.title).toContain('[ ]');
  });

  it('辨識權限不足（chmod 與 sudo）與路徑不存在', () => {
    const perm = explainError({ input: 'cat sealed.txt', stderr: 'cat: sealed.txt：Permission denied', exitCode: 1, cwd: '/home/apprentice' });
    expect(perm?.title).toContain('權限');
    expect(perm?.tryNext).toContain('chmod');

    const sudo = explainError({ input: 'cat /root/royal_edict.txt', stderr: 'cat: /root/royal_edict.txt：Permission denied', exitCode: 1, cwd: '/home/apprentice' });
    expect(sudo?.title).toContain('sudo');

    const miss = explainError({ input: 'cat nope.txt', stderr: 'cat: nope.txt：沒有這個檔案或資料夾', exitCode: 1, cwd: '/home/apprentice', knownPaths: ['.moon_seal.txt'] });
    expect(miss?.title).toContain('找不到');
    expect(miss?.tryNext).toContain('ls -a');
  });

  it('辨識資料夾誤用與 Git 常見錯誤', () => {
    const dirRm = explainError({ input: 'rm old_dir', stderr: "rm: 無法刪除 'old_dir'：是資料夾（要刪整個資料夾請加 -r）", exitCode: 1, cwd: '/home/apprentice' });
    expect(dirRm?.tryNext).toContain('-r');

    const notGit = explainError({ input: 'git status', stderr: 'fatal: 這裡不是 Git 儲存庫', exitCode: 128, cwd: '/srv/whitetower' });
    expect(notGit?.title).toContain('Git');

    const emptyCommit = explainError({ input: 'git commit -m "hi"', stderr: '沒有可提交的變更（暫存區是空的）', exitCode: 1, cwd: '/srv/whitetower/chronicle' });
    expect(emptyCommit?.tryNext).toContain('git status');
  });

  it('辨識引號未關閉與 YAML 驗證失敗', () => {
    const quote = explainError({ input: 'echo "hello', stderr: 'bash: 雙引號沒有對應的結尾', exitCode: 2, cwd: '/home/apprentice' });
    expect(quote?.title).toContain('引號');

    const yaml = explainError({ input: 'check_yaml ritual.yml', stderr: 'YAML 驗證失敗（共有 2 處格式問題）', exitCode: 1, cwd: '/opt/staracademy/spire' });
    expect(yaml?.title).toContain('YAML');
  });

  it('sanitizeTryNext 會過濾包含關卡完整指令解答的建議', () => {
    const lv = levelById('unix-1-1')!;
    expect(sanitizeTryNext('你可以先輸入 ls 看看', lv)).toBe('你可以先輸入 ls 看看');
    expect(sanitizeTryNext('直接打 cd village 進去吧', lv)).toBeUndefined();
  });
});

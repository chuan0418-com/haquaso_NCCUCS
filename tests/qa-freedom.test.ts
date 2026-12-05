/** WORKLOG 0.6 回歸測試：/root 權限阻擋與等價指令過關自由度。 */
import { describe, expect, it } from 'vitest';
import { runLine } from '../src/engine/shell';
import { Game } from '../src/game/game';
import { levelById } from '../src/game/levels';

function errText(res: ReturnType<typeof runLine>): string {
  return res.lines.filter((l) => l.kind === 'err').map((l) => l.text).join('\n');
}

function outText(res: ReturnType<typeof runLine>): string {
  return res.lines.filter((l) => l.kind !== 'err').map((l) => l.text).join('\n');
}

describe('WORKLOG 0.6：/root 權限阻擋（非 root 不可窺視）', () => {
  it('普通學徒 ls /root、cd /root、tree /root、find /root、head/grep/wc 讀 /root 檔案皆回傳權限不足', () => {
    const lv = levelById('unix-4-2')!;
    const w = lv.setup();

    for (const cmd of [
      'ls /root',
      'ls /root/royal_edict.txt',
      'cd /root',
      'tree /root',
      'find /root',
      'head -n 1 /root/royal_edict.txt',
      'grep 密令 /root/royal_edict.txt',
      'wc -l /root/royal_edict.txt',
      'sort /root/royal_edict.txt',
    ]) {
      const r = runLine(w, cmd);
      expect(r.ok, cmd).toBe(false);
      expect(errText(r), cmd).toMatch(/Permission denied|權限不足/);
      expect(outText(r), cmd).not.toContain('royal_edict');
    }
  });

  it('使用 sudo ls /root 與 sudo cat /root/royal_edict.txt 可正常存取', () => {
    const lv = levelById('unix-4-2')!;
    const w = lv.setup();

    const rLs = runLine(w, 'sudo ls /root');
    expect(rLs.ok).toBe(true);
    expect(outText(rLs)).toContain('royal_edict.txt');

    const rCat = runLine(w, 'sudo cat /root/royal_edict.txt');
    expect(rCat.ok).toBe(true);
  });
});

describe('WORKLOG 0.6：UNIX 關卡等價寫法自由度', () => {
  it('unix-2-1：grep -i -n 分開寫與引號寫法皆可過關', () => {
    const g = new Game();
    g.start(levelById('unix-2-1')!);
    g.run("grep 'redmist' patrol.log");
    g.run('grep -i redmist patrol.log');
    g.run('grep -i -n redmist patrol.log');
    expect(g.allDone()).toBe(true);
  });

  it('unix-2-2：head -3、tail -3 與 cat | wc -l 皆可過關', () => {
    const g = new Game();
    g.start(levelById('unix-2-2')!);
    g.run('head -3 visitors.log');
    g.run('tail -3 visitors.log');
    g.run('cat visitors.log | wc -l');
    expect(g.allDone()).toBe(true);
  });

  it('unix-2-3：sort -u 與 cat | sort | uniq -c 皆可過關', () => {
    const g = new Game();
    g.start(levelById('unix-2-3')!);
    g.run('sort gate_scans.txt');
    g.run('sort -u gate_scans.txt');
    g.run('cat gate_scans.txt | sort | uniq -c');
    expect(g.allDone()).toBe(true);
  });

  it('unix-6-3：建完符號連結後直接 ls -l（不指定檔名）即可通過詳查目標', () => {
    const g = new Game();
    g.start(levelById('unix-6-3')!);
    g.run('ln -s /mnt/echomine/level3/deep_shaft/ore_config.txt quick_ore.txt');
    g.run('ls -l');
    g.run('cat quick_ore.txt');
    expect(g.allDone()).toBe(true);
  });

  it('git-2-4（P0）：開場時第 2 個目標不能提早成立，修掉誤植並封存才算完成', () => {
    const g = new Game();
    g.start(levelById('git-2-4')!);
    g.evaluate();
    expect(g.done[1]).toBe(false);
    g.run('git stash');
    expect(g.done[1]).toBe(false);
  });

  it('bash-2-3（P1）：抽查任一份 .scroll（例如 cat fire.scroll）皆可過關', () => {
    const g = new Game();
    g.start(levelById('bash-2-3')!);
    g.run('ls');
    g.run('for f in *.scroll; do echo "【已通過星符檢核】" >> "$f"; done');
    g.run('cat fire.scroll');
    expect(g.allDone()).toBe(true);
  });
});

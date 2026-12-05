/** 失敗指令絕不能誤判任務完成（回歸測試：unix-3-2 tail -n gate.log 與全站 typed()/pipe/grep）。 */
import { describe, expect, it } from 'vitest';
import { Game } from '../src/game/game';
import { levelById } from '../src/game/levels';

function fresh(id: string): Game {
  const g = new Game(id);
  g.start(levelById(id)!);
  return g;
}

describe('失敗指令不會誤判任務達成', () => {
  it('unix-3-2：先 cat gate.log 再打錯 tail -n gate.log（缺行數）不得完成第 2 個目標', () => {
    const g = fresh('unix-3-2');
    expect(g.run('cd /var/log').ok).toBe(true);
    expect(g.run('ls').ok).toBe(true);
    expect(g.done[0]).toBe(true);

    // 先讀過 gate.log（發出 read 事件），再打錯誤的 tail -n gate.log
    expect(g.run('cat gate.log').ok).toBe(true);
    const bad = g.run('tail -n gate.log');
    expect(bad.ok).toBe(false);
    expect(g.done[1]).toBe(false);

    // 即使包成 tail -n gate.log || true，因 tail 本身退出碼非 0 也不得算完成
    g.run('tail -n gate.log || true');
    expect(g.done[1]).toBe(false);

    // 真正打對 tail -n 5 gate.log 才算達成
    const good = g.run('tail -n 5 gate.log');
    expect(good.ok).toBe(true);
    expect(g.done[1]).toBe(true);
  });

  it('unix-2-2：在錯誤目錄或下錯誤參數的 head / tail / wc 不得誤判完成', () => {
    const g = fresh('unix-2-2');
    expect(g.run('head -n visitors.log').ok).toBe(false);
    expect(g.run('tail -n visitors.log').ok).toBe(false);
    expect(g.run('cd ~').ok).toBe(true);
    expect(g.run('head -n 3 visitors.log').ok).toBe(false);
    expect(g.run('tail -n 3 visitors.log').ok).toBe(false);
    expect(g.run('wc -l visitors.log').ok).toBe(false);
    expect(g.done).toEqual([false, false, false]);
  });

  it('unix-2-3：檔案不存在或參數錯誤的 sort / uniq 管線不得誤判完成', () => {
    const g = fresh('unix-2-3');
    expect(g.run('cd ~').ok).toBe(true);
    expect(g.run('sort gate_scans.txt').ok).toBe(false);
    expect(g.run('sort gate_scans.txt | uniq -Z').ok).toBe(false);
    expect(g.done).toEqual([false, false, false]);
  });

  it('unix-2-1：無效選項或讀不到檔的 grep 不得誤判完成', () => {
    const g = fresh('unix-2-1');
    expect(g.run('grep -Z redmist patrol.log').ok).toBe(false);
    expect(g.run('cd ~').ok).toBe(true);
    expect(g.run('grep -in redmist patrol.log').ok).toBe(false);
    expect(g.done).toEqual([false, false, false]);
  });

  it('bash-2-1 / bash-2-4：語法錯誤或執行失敗的條件／迴圈不得誤判完成', () => {
    const g1 = fresh('bash-2-1');
    const badIf = g1.run('if [ -f pass.txt ]; then echo 歡迎入場; else echo 請先補辦');
    expect(badIf.ok).toBe(true); // incomplete，等 fi
    g1.cancelPending();
    const badTest = g1.run('[ -f pass.txt ] && nonexistent_cmd');
    expect(badTest.ok).toBe(false);
    expect(g1.done[0]).toBe(false);

    const g2 = fresh('bash-2-4');
    const badWhile = g2.run('while read name; do nonexistent_cmd; done < mancers.txt');
    expect(badWhile.ok).toBe(false);
    expect(g2.done[2]).toBe(false);
  });

  it('失敗指令仍保留在 history，不影響 sudo !! 歷史展開', () => {
    const g = fresh('unix-4-2');
    const denied = g.run('cat /root/royal_edict.txt');
    expect(denied.ok).toBe(false);
    expect(g.history).toContain('cat /root/royal_edict.txt');
    expect(g.okHistory).not.toContain('cat /root/royal_edict.txt');

    const retried = g.run('sudo !!');
    expect(retried.ok).toBe(true);
    expect(g.done[1]).toBe(true);
  });
});

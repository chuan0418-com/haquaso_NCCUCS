import { describe, expect, it } from 'vitest';
import { Game } from '../src/game/game';
import { DIR_BATCH_LIMIT, buildTreeModel, gitBadges } from '../src/ui/fstree';

describe('資料夾樹效能優化（簽章快取、折疊與分批渲染）', () => {
  it('唯讀指令（pwd / echo / cat）不改變快照簽章，確保 0 DOM 重繪', () => {
    const g = new Game('unix-1-1');
    g.startSandbox('unix');
    const m1 = buildTreeModel(g, gitBadges(g.world));

    g.run('pwd');
    const m2 = buildTreeModel(g, gitBadges(g.world));
    expect(m2.signature).toBe(m1.signature);

    g.run('echo hello');
    const m3 = buildTreeModel(g, gitBadges(g.world));
    expect(m3.signature).toBe(m1.signature);

    g.run('cat README.txt');
    const m4 = buildTreeModel(g, gitBadges(g.world));
    expect(m4.signature).toBe(m1.signature);

    // 建新檔或改權限後簽章立刻改變
    g.run('touch new_file.txt');
    const m5 = buildTreeModel(g, gitBadges(g.world));
    expect(m5.signature).not.toBe(m1.signature);

    g.run('chmod +x new_file.txt');
    const m6 = buildTreeModel(g, gitBadges(g.world));
    expect(m6.signature).not.toBe(m5.signature);
    expect(m6.badges['/home/apprentice/new_file.txt']?.text).toBe('x');
  });

  it('資料夾手動折疊會隱藏子項，且 cwd 及其祖先一律保持展開', () => {
    const g = new Game('unix-1-1');
    g.startSandbox('unix');
    const notesDir = '/home/apprentice/notes';

    const openModel = buildTreeModel(g);
    expect(openModel.rows.some((r) => r.entry.path === '/home/apprentice/notes/spells.txt')).toBe(true);

    const overrides = new Map<string, boolean>([[notesDir, true]]);
    const collapsedModel = buildTreeModel(g, {}, { collapseOverrides: overrides });
    expect(collapsedModel.rows.some((r) => r.entry.path === '/home/apprentice/notes/spells.txt')).toBe(false);
    const notesRow = collapsedModel.rows.find((r) => r.entry.path === notesDir);
    expect(notesRow?.collapsed).toBe(true);
    expect(notesRow?.childCount).toBeGreaterThan(0);

    // 若 cwd 移進 notes，即使 overrides 為 true 也會強制展開
    g.run('cd notes');
    const insideModel = buildTreeModel(g, {}, { collapseOverrides: overrides });
    expect(insideModel.rows.some((r) => r.entry.path === '/home/apprentice/notes/spells.txt')).toBe(true);
  });

  it('260 個檔案的大目錄預設只渲染前 24 筆並附「顯示其餘 N 項」，效能流暢且展開後全部可見', () => {
    const g = new Game('unix-1-1');
    g.startSandbox('unix');
    g.world.fs.mkdirp('/home/apprentice/bulk');
    for (let i = 1; i <= 260; i++) {
      const name = String(i).padStart(3, '0');
      g.world.fs.write(`/home/apprentice/bulk/file_${name}.txt`, 'ok\n');
    }
    g.run('cd bulk');

    const t0 = performance.now();
    const batched = buildTreeModel(g);
    const elapsed = performance.now() - t0;

    // 計算 /home/apprentice/bulk 底下的檔案列
    const bulkFiles = batched.rows.filter((r) => !r.moreFor && r.entry.path.startsWith('/home/apprentice/bulk/file_'));
    expect(bulkFiles.length).toBe(DIR_BATCH_LIMIT);
    const moreRow = batched.rows.find((r) => r.moreFor === '/home/apprentice/bulk');
    expect(moreRow?.moreCount).toBe(260 - DIR_BATCH_LIMIT);
    expect(elapsed).toBeLessThan(200);

    // 展開分批後全部 260 筆皆可見且無 more 列
    const expanded = buildTreeModel(g, {}, { expandedBatches: new Set(['/home/apprentice/bulk']) });
    const allBulkFiles = expanded.rows.filter((r) => !r.moreFor && r.entry.path.startsWith('/home/apprentice/bulk/file_'));
    expect(allBulkFiles.length).toBe(260);
    expect(expanded.rows.some((r) => r.moreFor === '/home/apprentice/bulk')).toBe(false);
  });

  it('與目前位置無關的深層大目錄（depth >= 2 且項目 >= 8）首次載入預設折疊', () => {
    const g = new Game('unix-1-1');
    g.startSandbox('unix');
    g.world.fs.mkdirp('/home/apprentice/notes/deep_archive');
    for (let i = 1; i <= 10; i++) {
      g.world.fs.write(`/home/apprentice/notes/deep_archive/log_${i}.txt`, 'x\n');
    }
    const model = buildTreeModel(g);
    const deepRow = model.rows.find((r) => r.entry.path === '/home/apprentice/notes/deep_archive');
    expect(deepRow?.collapsed).toBe(true);
    expect(model.rows.some((r) => r.entry.path === '/home/apprentice/notes/deep_archive/log_1.txt')).toBe(false);
  });
});

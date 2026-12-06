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

  it('關卡涉及家目錄以外的系統路徑（unix-3-2 / unix-3-3 / unix-4-2 / unix-6-3 / bash-4-4）時，資料夾樹自動從共同上層根目錄顯示', () => {
    // unix-3-3：同時顯示 /home/apprentice/satchel 與 /tmp/{junk_note.tmp, mine_blueprint.txt}
    const g33 = new Game('unix-3-3');
    g33.start(g33.level);
    const m33 = buildTreeModel(g33);
    expect(m33.treeRoot).toBe('/');
    const paths33 = m33.rows.filter((r) => !r.fog).map((r) => r.entry.path);
    expect(paths33).toContain('/home');
    expect(paths33).toContain('/home/apprentice');
    expect(paths33).toContain('/home/apprentice/satchel');
    expect(paths33).toContain('/tmp');
    expect(paths33).toContain('/tmp/junk_note.tmp');
    expect(paths33).toContain('/tmp/mine_blueprint.txt');

    // unix-3-2：同時顯示 /home/apprentice 與 /var/log/gate.log
    const g32 = new Game('unix-3-2');
    g32.start(g32.level);
    const m32 = buildTreeModel(g32);
    expect(m32.treeRoot).toBe('/');
    expect(m32.rows.some((r) => r.entry.path === '/var/log/gate.log')).toBe(true);

    // unix-4-2：同時顯示 /home/apprentice 與 /root
    const g42 = new Game('unix-4-2');
    g42.start(g42.level);
    const m42 = buildTreeModel(g42);
    expect(m42.treeRoot).toBe('/');
    expect(m42.rows.some((r) => r.entry.path === '/root')).toBe(true);

    // bash-4-4：同時顯示 /home/apprentice 與 /home/new_tablet
    const gb44 = new Game('bash-4-4');
    gb44.start(gb44.level);
    const mb44 = buildTreeModel(gb44);
    expect(mb44.treeRoot).toBe('/home');
    expect(mb44.rows.some((r) => r.entry.path === '/home/new_tablet')).toBe(true);

    // unix-1-1（純家目錄內關卡）維持從 ~ 顯示
    const g11 = new Game('unix-1-1');
    g11.start(g11.level);
    expect(buildTreeModel(g11).treeRoot).toBe('/home/apprentice');
  });
});

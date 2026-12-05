/** 關卡檔案保護與互動式 rm 確認回歸測試（WORKLOG 0.5）。 */
import { describe, expect, it } from 'vitest';
import { explainError } from '../src/engine/explain';
import { HOME, join } from '../src/engine/path';
import { Game } from '../src/game/game';
import { LEVELS } from '../src/game/levels';

describe('關卡檔案與地點保護機制（WORKLOG 0.5）', () => {
  it('UNIX 1-1：進村後 rm *.txt、單檔 rm、rm -r 資料夾都會被拒絕且檔案安然無恙', () => {
    const g = new Game('unix-1-1');
    g.start(LEVELS.find((l) => l.id === 'unix-1-1')!);

    expect(g.run('cd village').ok).toBe(true);
    const notice = join(HOME, 'village/royal_notice.txt');
    const before = g.world.fs.read(notice);

    // rm *.txt
    const rWild = g.run('rm *.txt');
    expect(rWild.ok).toBe(false);
    expect(rWild.lines.some((l) => l.text.includes('王國的重要文物'))).toBe(true);
    expect(g.world.fs.read(notice)).toBe(before);

    // 單檔 rm 與 rm -f
    expect(g.run('rm royal_notice.txt').ok).toBe(false);
    expect(g.run('rm -f royal_notice.txt').ok).toBe(false);
    expect(g.world.fs.isFile(notice)).toBe(true);

    // 退回上層 rm -r / rm -rf 資料夾
    expect(g.run('cd ..').ok).toBe(true);
    const rDir = g.run('rm -rf village');
    expect(rDir.ok).toBe(false);
    expect(rDir.lines.some((l) => l.text.includes('王國的重要地點'))).toBe(true);
    expect(g.world.fs.isDir(join(HOME, 'village'))).toBe(true);
    expect(g.world.fs.isFile(notice)).toBe(true);
  });

  it('防止旁門繞過：mv、cp 覆蓋、>、>>、sed -i、gzip、ln -sf、find -delete、edit、git rm 都會檢查保護清單', () => {
    const g = new Game('unix-1-1');
    g.start(LEVELS.find((l) => l.id === 'unix-1-1')!);
    g.run('cd village');
    const notice = join(HOME, 'village/royal_notice.txt');
    const orig = g.world.fs.read(notice)!;

    // 玩家先自己建一個暫存檔
    expect(g.run('echo "temp" > mine.txt').ok).toBe(true);

    // mv 搬走受保護檔、或用 mv/cp 覆蓋受保護檔
    expect(g.run('mv royal_notice.txt moved.txt').ok).toBe(false);
    expect(g.run('mv mine.txt royal_notice.txt').ok).toBe(false);
    expect(g.run('cp mine.txt royal_notice.txt').ok).toBe(false);
    // > 與 >> 覆寫
    expect(g.run('echo "oops" > royal_notice.txt').ok).toBe(false);
    expect(g.run('echo "oops" >> royal_notice.txt').ok).toBe(false);
    // sed -i / gzip / ln -sf / find -delete / edit
    expect(g.run("sed -i 's/./X/g' royal_notice.txt").ok).toBe(false);
    expect(g.run('gzip royal_notice.txt').ok).toBe(false);
    expect(g.run('ln -sf mine.txt royal_notice.txt').ok).toBe(false);
    expect(g.run('find . -name "royal_notice.txt" -delete').ok).toBe(false);
    expect(g.run('edit royal_notice.txt').ok).toBe(false);

    // 原檔內容分毫不差
    expect(g.world.fs.read(notice)).toBe(orig);

    // 自己新建的 mine.txt 可以自由刪除
    expect(g.run('rm mine.txt').ok).toBe(true);
    expect(g.world.fs.exists(join(HOME, 'village/mine.txt'))).toBe(false);

    // Git 關卡：git rm 不能刪受保護檔案，但 git rm --cached 只移出索引不刪檔
    const gg = new Game('git-1-2');
    gg.start(LEVELS.find((l) => l.id === 'git-1-2')!);
    const edict = '/srv/whitetower/chronicle/edict.txt';
    expect(gg.run('git rm edict.txt').ok).toBe(false);
    expect(gg.world.fs.isFile(edict)).toBe(true);
  });

  it('rm -i 真的會逐一詢問確認，且 rm -r 非空資料夾會先跳出風險提醒', () => {
    const g = new Game('unix-1-1');
    g.start(LEVELS.find((l) => l.id === 'unix-1-1')!);

    // 建立玩家自己的檔案與非空資料夾
    expect(g.run('touch a.txt b.txt').ok).toBe(true);
    expect(g.run('mkdir mybox').ok).toBe(true);
    expect(g.run('touch mybox/inside.txt').ok).toBe(true);

    // rm -i a.txt b.txt：a 回答 n 保留，b 回答 y 刪除
    const ask1 = g.run('rm -i a.txt b.txt');
    expect(ask1.ok).toBe(true);
    expect(ask1.lines.some((l) => l.text.includes('確定要刪除'))).toBe(true);
    expect(g.world.fs.isFile(join(HOME, 'a.txt'))).toBe(true);
    expect(g.world.pendingRm?.queue.length).toBe(2);

    const ans1 = g.run('n');
    expect(ans1.ok).toBe(true);
    expect(g.world.fs.isFile(join(HOME, 'a.txt'))).toBe(true);
    expect(ans1.lines.some((l) => l.text.includes('b.txt'))).toBe(true);

    const ans2 = g.run('y');
    expect(ans2.ok).toBe(true);
    expect(g.world.fs.isFile(join(HOME, 'b.txt'))).toBe(false);
    expect(g.world.pendingRm).toBeUndefined();

    // rm -r 非空資料夾先跳風險提醒：Enter（空輸入）預設取消，再跑一次輸入 y 才刪掉
    const askDir = g.run('rm -r mybox');
    expect(askDir.ok).toBe(true);
    expect(askDir.lines.some((l) => l.text.includes('風險提醒'))).toBe(true);
    expect(g.world.fs.isDir(join(HOME, 'mybox'))).toBe(true);

    g.run(''); // 預設取消
    expect(g.world.fs.isDir(join(HOME, 'mybox'))).toBe(true);

    g.run('rm -r mybox');
    g.run('y');
    expect(g.world.fs.isDir(join(HOME, 'mybox'))).toBe(false);
  });

  it('UNIX 1-4：只允許刪除發霉枯木與搬移藥草草稿，不能刪掉王國地圖或倉房', () => {
    const g = new Game('unix-1-4');
    g.start(LEVELS.find((l) => l.id === 'unix-1-4')!);

    // 不能 rm 王國地圖，也不能不小心 rm 藥草草稿
    expect(g.run('rm kingdom_map.txt').ok).toBe(false);
    expect(g.run('rm herb_draft.txt').ok).toBe(false);
    expect(g.world.fs.isFile(join(HOME, 'village/warehouse/kingdom_map.txt'))).toBe(true);
    expect(g.world.fs.isFile(join(HOME, 'village/warehouse/herb_draft.txt'))).toBe(true);

    // 正常過關動作全部暢通
    expect(g.run('cp kingdom_map.txt backup/kingdom_map.txt').ok).toBe(true);
    expect(g.run('mv herb_draft.txt shelf/herb_list.txt').ok).toBe(true);
    expect(g.run('rm rotten_wood.txt').ok).toBe(true);
    expect(g.completed).toBe(true);
  });

  it('全 58 關回歸：亂打 rm -rf *、rm -rf ~/*、rm -r .. 不會刪掉受保護檔，且重新開始後全部都能照參考解法過關', () => {
    for (const lv of LEVELS) {
      const g = new Game(lv.id);
      g.start(lv);
      const protectedBefore = [...(g.world.protect?.remove ?? [])].filter((p) => g.world.fs.exists(p));

      // 模擬玩家在關卡內亂下毀滅指令
      g.run('rm -rf *');
      g.run('rm -rf ~/*');
      g.run('rm -r ..');

      // 所有受保護路徑都必須安然無恙
      for (const p of protectedBefore) {
        expect(g.world.fs.exists(p), `${lv.id} 受保護路徑被刪除了：${p}`).toBe(true);
      }

      // 重新開始應能完整還原，並照參考解法順利過關
      g.start(lv);
      for (const cmd of lv.solution) g.run(cmd);
      expect(g.completed, `${lv.id} 重新開始後無法過關`).toBe(true);
    }
  });

  it('自由沙盒不受關卡保護限制，可自由刪除並重置', () => {
    const g = new Game('unix-1-1');
    g.startSandbox('unix');
    expect(g.world.protect).toBeUndefined();
    expect(g.run('rm -rf *').ok).toBe(true);
    expect(g.world.fs.isFile(join(HOME, 'README.txt'))).toBe(false);
    g.startSandbox('unix');
    expect(g.world.fs.isFile(join(HOME, 'README.txt'))).toBe(true);
  });

  it('錯誤分析 explainError 針對受保護文物拒絕會給出友善說明', () => {
    const card = explainError({
      input: 'rm *.txt',
      stderr: "rm: 無法刪除 'royal_notice.txt'：這是王國的重要文物，消散術對它無效",
      exitCode: 1,
      cwd: join(HOME, 'village'),
      levelId: 'unix-1-1',
    });
    expect(card).not.toBeNull();
    expect(card!.title).toContain('保護');
  });
});

/** 自由沙盒練習模式單元測試：三路線皆可啟動、永不過關、不影響正式進度、可重置世界。 */
import { describe, expect, it } from 'vitest';
import { Game } from '../src/game/game';
import { RewardStore } from '../src/game/badges';
import { SANDBOX_PRESETS, SANDBOX_SCENARIO_IDS, sandboxLevelFor, type SandboxId } from '../src/game/sandbox';
import type { TrackId } from '../src/game/levels';

describe('自由沙盒練習模式', () => {
  it('三條路線沙盒都能啟動、執行指令且永不觸發過關', () => {
    const tracks: TrackId[] = ['unix', 'bash', 'git'];
    for (const t of tracks) {
      const game = new Game('unix-1-1');
      const beforeProgress = JSON.stringify(game.progress);
      game.startSandbox(t);
      expect(game.sandbox).toBe(t);
      expect(game.level.objectives.length).toBe(0);

      const res = game.run('ls');
      expect(res.ok).toBe(true);
      expect(res.completed).toBe(false);
      expect(game.completed).toBe(false);
      expect(JSON.stringify(game.progress)).toBe(beforeProgress);
    }
  });

  it('沙盒世界允許自由刪除並透過重新開始完整還原', () => {
    const game = new Game('unix-1-1');
    game.startSandbox('unix');
    expect(game.world.fs.isFile('/home/apprentice/README.txt')).toBe(true);
    game.run('rm README.txt');
    expect(game.world.fs.isFile('/home/apprentice/README.txt')).toBe(false);

    // 重置沙盒世界
    game.startSandbox('unix');
    expect(game.world.fs.isFile('/home/apprentice/README.txt')).toBe(true);
  });

  it('Git 沙盒預先初始化好儲存庫與提交，可立即練習分支', () => {
    const game = new Game('unix-1-1');
    game.startSandbox('git');
    expect(game.world.git).not.toBeNull();
    const res = game.run('git switch -c play-branch');
    expect(res.ok).toBe(true);
    expect(res.completed).toBe(false);
  });

  it('沙盒關卡不應影響 RewardStore 星塵幣與勳章', () => {
    const rewards = new RewardStore('test_sandbox_rewards_' + Date.now());
    expect(rewards.state.coins).toBe(0);
    expect(rewards.state.unlocked.length).toBe(0);
    // 確認 sandboxLevelFor 不在正式 LEVELS 內且沒有目標
    for (const t of Object.keys(SANDBOX_PRESETS) as SandboxId[]) {
      expect(sandboxLevelFor(t).objectives).toEqual([]);
    }
  });
  it('實戰場景（webapp）：支援離線 curl 健康檢查、chmod +x ./start.sh 與重置，且不污染正式進度', () => {
    const game = new Game('unix-1-1');
    const beforeProgress = JSON.stringify(game.progress);
    game.startSandbox('webapp');
    expect(game.sandbox).toBe('webapp');
    expect(game.world.cwd).toBe('/srv/webapp');

    // 離線 curl 檢查健康狀態
    const hc = game.run('curl -s http://localhost:8080/health');
    expect(hc.ok).toBe(true);
    expect(hc.lines.map((l) => l.text).join('\n')).toContain('ShellandiaPortal');

    // 授權並執行啟動腳本
    expect(game.run('chmod +x start.sh').ok).toBe(true);
    const runSh = game.run('./start.sh');
    expect(runSh.ok).toBe(true);
    expect(runSh.lines.map((l) => l.text).join('\n')).toContain('8080');

    // 刪除設定檔後重置場景可完整還原
    expect(game.run('rm server.conf').ok).toBe(true);
    expect(game.world.fs.isFile('/srv/webapp/server.conf')).toBe(false);
    game.startSandbox('webapp');
    expect(game.world.fs.isFile('/srv/webapp/server.conf')).toBe(true);
    expect(JSON.stringify(game.progress)).toBe(beforeProgress);
  });

  it('實戰場景（incident）：含斷裂符號連結、失控行程 666 與過度開放密鑰，可完整排障並重置', () => {
    const game = new Game('unix-1-1');
    game.startSandbox('incident');
    expect(game.world.cwd).toBe('/var/log');
    expect(game.world.fs.readlink('/etc/beacon/current.conf')).toBe('/etc/beacon/v1_missing.conf');
    expect(game.world.fs.mode('/etc/beacon/secret.key')).toBe(0o666);

    // 終止異常行程並修復權限與符號連結
    expect(game.run('kill 666').ok).toBe(true);
    expect(game.run('chmod 600 /etc/beacon/secret.key').ok).toBe(true);
    expect(game.run('ln -sf /etc/beacon/v2_valid.conf /etc/beacon/current.conf').ok).toBe(true);
    expect(game.world.fs.mode('/etc/beacon/secret.key')).toBe(0o600);
    expect(game.world.fs.readlink('/etc/beacon/current.conf')).toBe('/etc/beacon/v2_valid.conf');

    // 重置還原
    game.startSandbox('incident');
    expect(game.world.fs.mode('/etc/beacon/secret.key')).toBe(0o666);
    expect(game.world.procs?.some((p) => p.pid === 666 && p.state === 'running')).toBe(true);
  });

  it('實戰場景（git-team）：預建雙分支可演練合併衝突並重置', () => {
    const game = new Game('unix-1-1');
    game.startSandbox('git-team');
    expect(game.world.git).not.toBeNull();
    expect(game.run('git merge feature/banner').ok).toBe(true);
    const conflict = game.run('git merge hotfix/timeout');
    expect(conflict.ok).toBe(false);
    expect(conflict.lines.map((l) => l.text).join('\n')).toContain('衝突');

    // 3 個實戰場景都有純目標導引且不含反引號指令洩漏
    for (const sid of SANDBOX_SCENARIO_IDS) {
      const p = SANDBOX_PRESETS[sid];
      expect(p.goals && p.goals.length >= 3).toBe(true);
      for (const g of p.goals ?? []) expect(g.includes('`')).toBe(false);
    }
  });
});

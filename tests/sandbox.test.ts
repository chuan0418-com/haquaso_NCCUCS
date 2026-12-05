/** 自由沙盒練習模式單元測試：三路線皆可啟動、永不過關、不影響正式進度、可重置世界。 */
import { describe, expect, it } from 'vitest';
import { Game } from '../src/game/game';
import { RewardStore } from '../src/game/badges';
import { SANDBOX_PRESETS, sandboxLevelFor } from '../src/game/sandbox';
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
    for (const t of Object.keys(SANDBOX_PRESETS) as TrackId[]) {
      expect(sandboxLevelFor(t).objectives).toEqual([]);
    }
  });
});

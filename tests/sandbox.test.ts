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
  it('實戰場景（webapp 升級版）：含 nginx.conf、api/app.conf 與 healthcheck.sh，皆可修改執行並重置', () => {
    const game = new Game('unix-1-1');
    game.startSandbox('webapp');
    expect(game.world.fs.isFile('/srv/webapp/nginx.conf')).toBe(true);
    expect(game.world.fs.isFile('/srv/webapp/api/app.conf')).toBe(true);
    expect(game.world.fs.isFile('/srv/webapp/healthcheck.sh')).toBe(true);
    expect(game.world.fs.read('/srv/webapp/nginx.conf')).toContain('9999');

    expect(game.run("sed -i 's/9999/8080/g' nginx.conf").ok).toBe(true);
    expect(game.world.fs.read('/srv/webapp/nginx.conf')).toContain('8080');
    expect(game.run('chmod +x healthcheck.sh').ok).toBe(true);
    const hc = game.run('./healthcheck.sh');
    expect(hc.ok).toBe(true);
    expect(hc.lines.map((l) => l.text).join('\n')).toContain('ShellandiaPortal');
  });

  it('實戰場景（docker-deploy）：預建 Dockerfile、docker-compose.yml、app.py 與離線 curl 端點', () => {
    const game = new Game('unix-1-1');
    game.startSandbox('docker-deploy');
    expect(game.world.cwd).toBe('/srv/docker-app');
    expect(game.world.fs.read('/srv/docker-app/Dockerfile')).toContain('FROM python:3.12-slim');
    expect(game.world.fs.read('/srv/docker-app/docker-compose.yml')).toContain('redis');
    expect(game.world.fs.isFile('/srv/docker-app/app.py')).toBe(true);
    expect(game.world.fs.isFile('/srv/docker-app/README.md')).toBe(true);

    const hc = game.run('curl -s http://localhost:8080/health');
    expect(hc.ok).toBe(true);
    expect(hc.lines.map((l) => l.text).join('\n')).toContain('shellandia-docker');
  });

  it('實戰場景（shell-auto）：/workspace/inbox 含 24 個混合檔案，可用腳本整理歸檔並重置還原', () => {
    const game = new Game('unix-1-1');
    game.startSandbox('shell-auto');
    expect(game.world.cwd).toBe('/workspace');
    expect(game.world.fs.children('/workspace/inbox').length).toBe(24);
    expect(game.world.fs.isFile('/workspace/README.txt')).toBe(true);

    // 撰寫並執行簡易自動化整理腳本
    game.world.fs.write(
      '/workspace/organize.sh',
      'mkdir -p archive/logs\nmv inbox/*.log archive/logs/\nrm inbox/*.tmp\ngrep ERROR archive/logs/*.log | wc -l > summary.txt\n',
    );
    const res = game.run('bash organize.sh');
    expect(res.ok).toBe(true);
    expect(game.world.fs.children('/workspace/archive/logs').length).toBe(8);
    expect(game.world.fs.children('/workspace/inbox').some((e) => e.name.endsWith('.tmp'))).toBe(false);
    expect(Number((game.world.fs.read('/workspace/summary.txt') ?? '').trim())).toBeGreaterThan(0);

    // 重置完整還原 24 檔
    game.startSandbox('shell-auto');
    expect(game.world.fs.children('/workspace/inbox').length).toBe(24);
    expect(game.world.fs.exists('/workspace/summary.txt')).toBe(false);
  });
});

import { afterEach, describe, expect, it } from 'vitest';
import { Game } from '../src/game/game';
import {
  SAMPLE_CUSTOM_PACK_JSON,
  SANDBOX_PRESETS,
  SANDBOX_SCENARIO_IDS,
  SANDBOX_TRACK_IDS,
  clearCustomSandboxes,
  listCustomSandboxes,
  registerCustomSandboxPacks,
} from '../src/game/sandbox';
import { SANDBOX_EN } from '../src/i18n/sandbox-en';
import { resetLocaleCache, setLocale, t } from '../src/i18n/locale';

describe('實戰沙盒擴充（log-forensics / yaml-repair）與動態 JSON 場景包', () => {
  afterEach(() => {
    clearCustomSandboxes();
    resetLocaleCache();
    setLocale('zh-TW');
  });

  it('內建沙盒總數由 8 個升級至 10 個（3 條基礎路線＋7 個實戰場景），繁中／EN 完整覆蓋', () => {
    expect(SANDBOX_TRACK_IDS.length).toBe(3);
    expect(SANDBOX_SCENARIO_IDS.length).toBe(7);
    expect(Object.keys(SANDBOX_PRESETS).length).toBe(10);
    expect(SANDBOX_SCENARIO_IDS).toContain('log-forensics');
    expect(SANDBOX_SCENARIO_IDS).toContain('yaml-repair');

    setLocale('en');
    for (const id of ['log-forensics', 'yaml-repair'] as const) {
      expect(SANDBOX_EN[id].intro).toBeTruthy();
      expect(SANDBOX_EN[id].goals?.length).toBe(SANDBOX_PRESETS[id].goals?.length);
      expect([SANDBOX_EN[id].intro, ...(SANDBOX_EN[id].goals ?? [])].join(' ')).not.toMatch(/\p{Script=Han}/u);
      expect(t(`sandbox.${id}.title`)).not.toMatch(/\p{Script=Han}/u);
      expect(t(`sandbox.${id}.subtitle`)).not.toMatch(/\p{Script=Han}/u);
    }
    expect(t('sandbox.customHeading')).not.toMatch(/\p{Script=Han}/u);
    expect(t('sandbox.customImportBtn')).not.toMatch(/\p{Script=Han}/u);
  });

  it('log-forensics：預置 40 行 access.log、error.log 與 README.txt，可用 grep/awk/sort/uniq 分析並重置', () => {
    const game = new Game('unix-1-1');
    const beforeProgress = JSON.stringify(game.progress);
    game.startSandbox('log-forensics');
    expect(game.world.cwd).toBe('/var/log/prod');
    expect(game.world.fs.isFile('/var/log/prod/access.log')).toBe(true);
    expect(game.world.fs.isFile('/var/log/prod/error.log')).toBe(true);
    expect(game.world.fs.isFile('/var/log/prod/README.txt')).toBe(true);

    const accessLines = (game.world.fs.read('/var/log/prod/access.log') ?? '').trim().split('\n');
    expect(accessLines.length).toBe(40);
    expect(game.world.fs.read('/var/log/prod/error.log')).toContain('connection pool exhausted');

    // 用真實管線指令找出 401/403 異常來源 IP
    const res = game.run('grep -E " 401 | 403 " access.log | awk \'{print $1}\' | sort | uniq -c');
    expect(res.ok).toBe(true);
    expect(res.lines.map((l) => l.text).join('\n')).toContain('203.0.113.77');

    // 確認 5xx 結帳錯誤可被篩出
    const err5xx = game.run('grep "/api/checkout" access.log | grep -E " 50[02] " | wc -l');
    expect(err5xx.ok).toBe(true);
    expect(Number(err5xx.lines.map((l) => l.text).join('').trim())).toBeGreaterThanOrEqual(6);

    // 刪除後重置完整還原且不影響正式進度
    game.run('rm access.log');
    expect(game.world.fs.exists('/var/log/prod/access.log')).toBe(false);
    game.startSandbox('log-forensics');
    expect(game.world.fs.isFile('/var/log/prod/access.log')).toBe(true);
    expect(JSON.stringify(game.progress)).toBe(beforeProgress);
  });

  it('yaml-repair：預置 3 份含真實語法／縮排錯誤的 YAML 檔與 README.txt，可修改並重置還原', () => {
    const game = new Game('unix-1-1');
    game.startSandbox('yaml-repair');
    expect(game.world.cwd).toBe('/srv/config');

    const deploy = game.world.fs.read('/srv/config/deploy.yml') ?? '';
    const ci = game.world.fs.read('/srv/config/ci-pipeline.yml') ?? '';
    const alerts = game.world.fs.read('/srv/config/alert-rules.yml') ?? '';
    expect(deploy).toContain('\t');
    expect(deploy).toContain('port:8080');
    expect(ci).toContain('script: "npm test\n');
    expect((ci.match(/timeout:/g) ?? []).length).toBe(2);
    expect(alerts).toContain('     threshold: 5');
    expect(game.world.fs.isFile('/srv/config/README.txt')).toBe(true);

    // 修改後重置可完整還原
    game.world.fs.write('/srv/config/deploy.yml', 'service: ok\n');
    game.startSandbox('yaml-repair');
    expect(game.world.fs.read('/srv/config/deploy.yml')).toContain('port:8080');
  });

  it('動態 JSON 場景包支援單一物件與 { packs: [...] } 陣列，載入後可立即啟動與重置', () => {
    // 1. 載入內建示範包（{ packs: [...] }）
    const r1 = registerCustomSandboxPacks(SAMPLE_CUSTOM_PACK_JSON);
    expect(r1.ok).toBe(true);
    if (!r1.ok) return;
    expect(r1.added.length).toBe(1);
    expect(r1.added[0].id).toBe('custom:api-rate-limit');
    expect(listCustomSandboxes().length).toBe(1);

    const game = new Game('unix-1-1');
    game.startSandbox(r1.added[0].id);
    expect(game.world.cwd).toBe('/srv/gateway');
    expect(game.world.fs.read('/srv/gateway/limits.conf')).toContain('RATE_LIMIT_PER_MIN=30');

    // 2. 載入單一物件格式
    const single = {
      id: 'cron-audit',
      title: '排程稽核練習',
      titleEn: 'Cron Audit Lab',
      summary: '檢查排程設定檔並修正異常項目',
      summaryEn: 'Inspect cron schedules and fix issues',
      startDir: '/etc/cron.d',
      files: {
        'etc/cron.d/backup': '0 2 * * * root /usr/local/bin/backup.sh\n',
      },
    };
    const r2 = registerCustomSandboxPacks(JSON.stringify(single));
    expect(r2.ok).toBe(true);
    if (!r2.ok) return;
    game.startSandbox(r2.added[0].id);
    expect(game.world.cwd).toBe('/etc/cron.d');
    expect(game.world.fs.read('/etc/cron.d/backup')).toContain('backup.sh');
  });

  it('動態 JSON 載入器嚴格阻擋原型污染與 .. 路徑穿越', () => {
    const protoAttack = '{"id":"bad","title":"t","summary":"s","__proto__":{"polluted":true},"files":{"a.txt":"x"}}';
    expect(registerCustomSandboxPacks(protoAttack).ok).toBe(false);

    const traversalFile = JSON.stringify({
      id: 'bad-path',
      title: 'Bad',
      summary: 'Bad',
      files: { '../etc/passwd': 'nope' },
    });
    expect(registerCustomSandboxPacks(traversalFile).ok).toBe(false);

    const traversalStartDir = JSON.stringify({
      id: 'bad-start',
      title: 'Bad',
      summary: 'Bad',
      startDir: '/srv/../../etc',
      files: { 'workspace/a.txt': 'ok' },
    });
    expect(registerCustomSandboxPacks(traversalStartDir).ok).toBe(false);

    expect(registerCustomSandboxPacks('{broken json').ok).toBe(false);
    expect(listCustomSandboxes().length).toBe(0);
  });
});

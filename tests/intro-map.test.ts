import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Game } from '../src/game/game';
import { LEVELS } from '../src/game/levels';
import { resetLocaleCache, setLocale, t } from '../src/i18n/locale';
import { LINUX_INTRO_CARDS, LINUX_INTRO_KEY, hasSeenLinuxIntro, markLinuxIntroSeen } from '../src/ui/linux-intro';
import { buildCdCommand, buildKingdomMapModel, shellQuoteArg } from '../src/ui/kingdom-map';

describe('Linux 環境介紹（src/ui/linux-intro.ts）', () => {
  beforeEach(() => {
    resetLocaleCache();
    setLocale('zh-TW');
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    resetLocaleCache();
  });

  it('包含 4 張圖文卡片且繁中／英文皆完整無缺，英文無殘留漢字', () => {
    expect(LINUX_INTRO_CARDS.map((c) => c.id)).toEqual(['prompt', 'tree', 'anatomy', 'tips']);
    for (const c of LINUX_INTRO_CARDS) {
      expect(c.tabLabel['zh-TW'].length).toBeGreaterThan(0);
      expect(c.title['zh-TW'].length).toBeGreaterThan(0);
      expect(c.lead['zh-TW'].length).toBeGreaterThan(0);

      expect(c.tabLabel.en.length).toBeGreaterThan(0);
      expect(c.title.en.length).toBeGreaterThan(0);
      expect(c.lead.en.length).toBeGreaterThan(0);
      expect(`${c.tabLabel.en} ${c.title.en} ${c.lead.en}`).not.toMatch(/\p{Script=Han}/u);
    }

    setLocale('en');
    expect(t('intro.title')).toBe('Linux Basics');
    expect(t('intro.levelId')).toBe('0-0');
    expect(t('intro.levelTitle')).toBe('Linux Basics');
    expect(t('intro.chapterTitle')).not.toMatch(/\p{Script=Han}/u);
    expect(t('intro.chapterRank')).not.toMatch(/\p{Script=Han}/u);
    expect(t('intro.chapterSub')).not.toMatch(/\p{Script=Han}/u);
    expect(t('intro.chapterCount')).not.toMatch(/\p{Script=Han}/u);
    expect(t('intro.levelMeta')).not.toMatch(/\p{Script=Han}/u);
    expect(t('intro.startUnix1')).not.toMatch(/\p{Script=Han}/u);
    expect(t('intro.nudgeOpen')).not.toMatch(/\p{Script=Han}/u);
    expect(t('map.tabTree')).toBe('File Tree');
    expect(t('map.tabMap')).toBe('Kingdom Map');
    // 0-0 屬行前準備選讀卡片，不計入全站 61 關
    expect(LEVELS.length).toBe(61);
  });

  it('hasSeenLinuxIntro / markLinuxIntroSeen 可正確讀寫且無 localStorage 時不報錯', () => {
    const store = new Map<string, string>();
    vi.stubGlobal('window', {
      localStorage: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => store.set(k, v),
      },
    });
    expect(hasSeenLinuxIntro()).toBe(false);
    markLinuxIntroSeen();
    expect(store.get(LINUX_INTRO_KEY)).toBe('1');
    expect(hasSeenLinuxIntro()).toBe(true);

    vi.stubGlobal('window', {
      localStorage: {
        getItem: () => {
          throw new Error('SecurityError');
        },
        setItem: () => {
          throw new Error('QuotaExceededError');
        },
      },
    });
    expect(hasSeenLinuxIntro()).toBe(false);
    expect(() => markLinuxIntroSeen()).not.toThrow();
  });
});

describe('王國地圖模型與 cd 指令生成（src/ui/kingdom-map.ts）', () => {
  beforeEach(() => {
    resetLocaleCache();
    setLocale('zh-TW');
  });

  afterEach(() => {
    resetLocaleCache();
  });

  it('buildCdCommand 產生最自然的 cd 指令，並安全處理含空白路徑', () => {
    expect(buildCdCommand('/home/apprentice', '/home/apprentice')).toBeNull();
    expect(buildCdCommand('/home/apprentice/village', '/home/apprentice')).toBe('cd ..');
    expect(buildCdCommand('/home/apprentice', '/home/apprentice/village')).toBe('cd village');
    expect(buildCdCommand('/home/apprentice/village', '/home/apprentice/satchel')).toBe('cd ../satchel');
    expect(buildCdCommand('/home/apprentice/a/b', '/home/apprentice')).toBe('cd ~');
    expect(buildCdCommand('/home/apprentice', '/home/apprentice/my folder')).toBe("cd 'my folder'");
    expect(shellQuoteArg("rock'n")).toBe("'rock'\\''n'");
  });

  it('嚴格遵守未探索迷霧（不暴雷），ls 揭露後出現子地點與檔案，點擊產生的 cd 可合法導航', () => {
    const g = new Game('unix-1-1');
    g.start(LEVELS.find((l) => l.id === 'unix-1-1')!);

    const beforeLs = buildKingdomMapModel(g);
    expect(beforeLs.current.path).toBe('/home/apprentice');
    // 執行 ls 前未揭露完整目錄
    expect(beforeLs.current.fog).toBe(true);

    // 執行 ls 揭露後，霧氣散去
    g.run('ls');
    const afterLs = buildKingdomMapModel(g);
    expect(afterLs.current.fog).toBe(false);
    expect(afterLs.signature).not.toBe(beforeLs.signature);

    // 唯讀指令不改變地圖簽章
    g.run('pwd');
    const afterPwd = buildKingdomMapModel(g);
    expect(afterPwd.signature).toBe(afterLs.signature);

    // 未探索的子目錄 childCount 必須為 null（不暴雷內部檔案數）
    for (const d of afterLs.childDirs) {
      if (!d.explored) expect(d.childCount).toBeNull();
    }

    // 透過地圖產生的 cd 指令往子目錄或上層移動皆合法生效
    const target = afterLs.childDirs[0] ?? afterLs.ancestors[0];
    expect(target).toBeDefined();
    if (target) {
      const res = g.run(target.cdCmd);
      expect(res.ok).toBe(true);
      expect(g.world.cwd).toBe(target.path);
    }
  });

  it('語系切換時王國地圖簽章與地標說明同步更新為英文', () => {
    const g = new Game('unix-1-1');
    g.start(LEVELS.find((l) => l.id === 'unix-1-1')!);
    g.run('ls');
    g.run('cd village');

    setLocale('zh-TW');
    const zh = buildKingdomMapModel(g);
    expect(zh.current.note).toBe('霧語村');

    setLocale('en');
    const en = buildKingdomMapModel(g);
    expect(en.current.note).toBe('Mistwood Village');
    expect(en.signature).not.toBe(zh.signature);
  });
});

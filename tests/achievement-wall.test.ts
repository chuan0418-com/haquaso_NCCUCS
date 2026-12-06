import { afterEach, describe, expect, it } from 'vitest';
import {
  badgeNextStep,
  buildAchievementWall,
  filterAchievementEntries,
  formatLevelCode,
} from '../src/game/achievement-wall';
import {
  BADGES,
  RewardStore,
  sanitizeRewards,
  type LevelProgressMap,
} from '../src/game/badges';
import { levelById, levelsOfStage } from '../src/game/levels';
import { setLocale } from '../src/i18n/locale';

afterEach(() => {
  setLocale('zh-TW');
});

describe('動態成就牆（buildAchievementWall / badgeNextStep / 舊檔與雙語）', () => {
  it('全新進度應顯示空近期達成，並優先推薦新手起手勳章與可行下一步', () => {
    const store = new RewardStore('test_ach_fresh_' + Math.random());
    const wall = buildAchievementWall({}, store.state);

    expect(wall.recent).toEqual([]);
    expect(wall.counts).toEqual({ all: BADGES.length, near: 3, unlocked: 0, locked: BADGES.length });
    expect(wall.nearUnlock.map((e) => e.badge.id)).toEqual([
      'badge_tldr_fan',
      'badge_unix_1',
      'badge_bash_1',
    ]);
    expect(wall.nearUnlock[0].nextStep).toMatchObject({ kind: 'terminal', command: 'tldr' });
    expect(wall.nearUnlock[1].nextStep).toMatchObject({ kind: 'level', levelId: 'unix-1-1', code: 'UNIX 1-1' });

    // 每枚未解鎖勳章都應有明確下一步可點擊
    for (const entry of wall.all) {
      expect(entry.nextStep).not.toBeNull();
    }
  });

  it('解鎖前後應即時更新接近解鎖排序、下一步與近期達成順序', () => {
    const store = new RewardStore('test_ach_unlock_' + Math.random());
    const ch1 = levelsOfStage('unix-1');
    const completed: LevelProgressMap = {};
    for (let i = 0; i < ch1.length - 1; i++) {
      completed[ch1[i].id] = { stars: 3, commands: ch1[i].par };
      store.onLevelClear(ch1[i], 3, false, completed);
    }

    // 解鎖前：badge_unix_1 差最後 1 關，排進接近解鎖最前並指向最後一關
    const lastLv = ch1[ch1.length - 1];
    const before = buildAchievementWall(completed, store.state);
    expect(before.recent).toEqual([]);
    expect(before.nearUnlock[0].badge.id).toBe('badge_unix_1');
    expect(before.nearUnlock[0].remaining).toBe(1);
    expect(before.nearUnlock[0].nextStep).toMatchObject({ kind: 'level', levelId: lastLv.id });

    // 完成最後一關解鎖 badge_unix_1（與無傷三星手 badge_clean_hands）
    completed[lastLv.id] = { stars: 3, commands: lastLv.par };
    store.onLevelClear(lastLv, 3, false, completed);

    const afterChapter = buildAchievementWall(completed, store.state);
    expect(afterChapter.recent.map((e) => e.badge.id)).toContain('badge_unix_1');
    expect(afterChapter.nearUnlock.map((e) => e.badge.id)).not.toContain('badge_unix_1');
    expect(afterChapter.counts.unlocked).toBe(2);

    // 接著用 tldr 解鎖 badge_tldr_fan：它應躍升為近期達成第 1 名
    store.onTldrUsed();
    const afterTldr = buildAchievementWall(completed, store.state);
    expect(afterTldr.recent[0].badge.id).toBe('badge_tldr_fan');
    expect(afterTldr.counts.unlocked).toBe(3);
  });

  it('應完全相容舊版存檔且不收集任何新個人資料欄位', () => {
    // 模擬早期舊存檔：缺少 noHintLevels／rewardedClear／rewardedThreeStar，且混入已不存在的舊 ID
    const legacyState = sanitizeRewards({
      coins: 120,
      unlocked: ['badge_unix_1', 'legacy_removed_badge', 'badge_secret_guard'],
      owned: ['flame_emerald'],
      tldrUsed: false,
    });

    const completed: LevelProgressMap = {
      'unix-1-1': { stars: 3, commands: 2 },
      'unix-1-2': { stars: 2, commands: 4 },
      'unix-1-3': { stars: 3, commands: 3 },
      'unix-1-4': { stars: 3, commands: 4 },
      'git-1-4': { stars: 3, commands: 4 },
      'unix-2-1': { stars: 3, commands: 3 },
    };

    const wall = buildAchievementWall(completed, legacyState);
    // 舊存檔的解鎖順序保留：badge_secret_guard 在 badge_unix_1 之後
    expect(wall.recent.map((e) => e.badge.id)).toEqual(['badge_secret_guard', 'badge_unix_1']);
    expect(wall.counts.unlocked).toBe(2);
    // unix-2 已過 1 關，應出現在接近解鎖並指向 unix-2-2
    const unix2 = wall.nearUnlock.find((e) => e.badge.id === 'badge_unix_2');
    expect(unix2).toBeDefined();
    expect(unix2?.nextStep).toMatchObject({ kind: 'level', levelId: 'unix-2-2' });

    // RewardState 不應新增任何個人資料欄位
    expect(Object.keys(legacyState).sort()).toEqual([
      'coins',
      'flame',
      'noHintLevels',
      'owned',
      'potions',
      'rewardedClear',
      'rewardedThreeStar',
      'theme',
      'tldrUsed',
      'unlocked',
    ]);
  });

  it('切換繁中與 EN 時狀態文字與下一步標籤皆即時雙語且 EN 無殘留漢字', () => {
    const store = new RewardStore('test_ach_i18n_' + Math.random());
    const completed: LevelProgressMap = {
      'unix-1-1': { stars: 3, commands: 2 },
      'unix-1-2': { stars: 3, commands: 3 },
    };

    setLocale('zh-TW');
    const zhWall = buildAchievementWall(completed, store.state);
    expect(zhWall.nearUnlock[0].statusText).toContain('還差');
    expect(zhWall.nearUnlock[0].nextStep?.label).toBe('前往 UNIX 1-3');

    setLocale('en');
    const enWall = buildAchievementWall(completed, store.state);
    expect(enWall.nearUnlock[0].statusText).toMatch(/levels? left/);
    expect(enWall.nearUnlock[0].nextStep?.label).toBe('Go to UNIX 1-3');

    for (const entry of enWall.all) {
      expect(entry.statusText).not.toMatch(/[\u4e00-\u9fff]/);
      if (entry.nextStep) expect(entry.nextStep.label).not.toMatch(/[\u4e00-\u9fff]/);
      if (entry.progress) expect(entry.progress.label).not.toMatch(/[\u4e00-\u9fff]/);
    }
  });

  it('篩選與特殊勳章下一步計算應涵蓋文本四神器與大賢者', () => {
    const store = new RewardStore('test_ach_filter_' + Math.random());
    const lv = levelById('git-1-4')!;
    const completed: LevelProgressMap = {
      'git-1-4': { stars: 3, commands: lv.par },
      'unix-2-1': { stars: 3, commands: 3 },
    };
    store.onLevelClear(lv, 3, false, completed);

    expect(formatLevelCode('unix-7-2')).toBe('UNIX 7-2');
    expect(badgeNextStep('badge_four_relics', completed, store.state)).toMatchObject({
      kind: 'level',
      levelId: 'unix-7-2',
    });

    const wall = buildAchievementWall(completed, store.state);
    expect(filterAchievementEntries(wall, 'all')).toHaveLength(BADGES.length);
    expect(filterAchievementEntries(wall, 'unlocked').map((e) => e.badge.id)).toEqual(['badge_secret_guard']);
    expect(filterAchievementEntries(wall, 'locked')).toHaveLength(BADGES.length - 1);
    expect(filterAchievementEntries(wall, 'near')[0].hasProgress).toBe(true);
  });
});

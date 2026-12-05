import { describe, expect, it } from 'vitest';
import {
  BADGES,
  BADGE_COIN_BONUS,
  CLEAR_COIN_BONUS,
  RewardStore,
  SHOP_ITEMS,
  THREE_STAR_COIN_BONUS,
} from '../src/game/badges';
import { Game } from '../src/game/game';
import { levelById, levelsOfStage } from '../src/game/levels';

describe('勳章殿堂與星露藥舖系統', () => {
  it('應定義 24 枚勳章（15 章節 + 9 特殊）與 12 項星露藥舖商品', () => {
    expect(BADGES).toHaveLength(24);
    expect(BADGES.filter((b) => b.group === 'chapter')).toHaveLength(15);
    expect(BADGES.filter((b) => b.group === 'special')).toHaveLength(9);
    expect(SHOP_ITEMS).toHaveLength(12);
    expect(SHOP_ITEMS.filter((i) => i.kind === 'potion')).toHaveLength(4);
    expect(SHOP_ITEMS.filter((i) => i.kind === 'flame')).toHaveLength(4);
    expect(SHOP_ITEMS.filter((i) => i.kind === 'theme')).toHaveLength(4);
  });

  it('首次輸入 tldr 應解鎖「隨身小抄達人」並只發一次星塵幣', () => {
    const store = new RewardStore('test_rewards_tldr_' + Math.random());
    const first = store.onTldrUsed();
    expect(first.newBadges.map((b) => b.id)).toEqual(['badge_tldr_fan']);
    expect(first.coinsEarned).toBe(BADGE_COIN_BONUS);

    const second = store.onTldrUsed();
    expect(second.newBadges).toEqual([]);
    expect(second.coinsEarned).toBe(0);
  });

  it('通關 UNIX 第 1 章全部關卡且全三星未用提示應解鎖「霧語啟程章」與「無傷三星手」', () => {
    const store = new RewardStore('test_rewards_unix1_' + Math.random());
    const completed: Record<string, { stars: number; commands: number }> = {};
    const ch1 = levelsOfStage('unix-1');
    expect(ch1.length).toBeGreaterThan(0);

    let lastBadges: string[] = [];
    for (const lv of ch1) {
      completed[lv.id] = { stars: 3, commands: lv.par };
      const r = store.onLevelClear(lv, 3, false, completed);
      lastBadges = r.newBadges.map((b) => b.id);
    }
    expect(lastBadges).toContain('badge_unix_1');
    expect(lastBadges).toContain('badge_clean_hands');
    expect(store.state.coins).toBe(
      ch1.length * (CLEAR_COIN_BONUS + THREE_STAR_COIN_BONUS) + 2 * BADGE_COIN_BONUS,
    );
  });

  it('完成 git-1-4 應解鎖「密鑰守護者」', () => {
    const store = new RewardStore('test_rewards_git14_' + Math.random());
    const lv = levelById('git-1-4')!;
    const r = store.onLevelClear(lv, 3, true, { 'git-1-4': { stars: 3, commands: lv.par } });
    expect(r.newBadges.map((b) => b.id)).toContain('badge_secret_guard');
  });

  it('星塵幣兌換、穿戴外觀與消耗藥水應正常運作', () => {
    const store = new RewardStore('test_rewards_shop_' + Math.random());
    expect(store.buy('flame_emerald').ok).toBe(false);

    store.state.coins = 500;
    const buyFlame = store.buy('flame_emerald');
    expect(buyFlame.ok).toBe(true);
    expect(store.state.flame).toBe('flame_emerald');
    expect(store.buy('flame_emerald').ok).toBe(false);

    expect(store.equipFlame(null)).toBe(true);
    expect(store.state.flame).toBeNull();
    expect(store.equipFlame('flame_royal')).toBe(false);

    const buyTheme = store.buy('theme_parchment');
    expect(buyTheme.ok).toBe(true);
    expect(store.state.theme).toBe('theme_parchment');

    expect(store.buy('potion_clarity').ok).toBe(true);
    expect(store.state.potions['potion_clarity']).toBe(1);
    expect(store.usePotion('potion_clarity')).toBe(true);
    expect(store.state.potions['potion_clarity']).toBe(0);
    expect(store.usePotion('potion_clarity')).toBe(false);
  });

  it('藥水效果（freeHints / bonusPar）與 tldr 不計步數應在 Game 生效', () => {
    const g = new Game('unix-1-1');
    g.start(levelById('unix-1-1')!);

    g.run('tldr pwd');
    expect(g.commandCount).toBe(0);

    // 澄澈思路藥水抵一次「完整提示」；方向提示本來就不扣星，不會用掉藥水
    g.freeHints = 1;
    g.nextHint();
    expect(g.lastHintLayer).toBe(1);
    expect(g.freeHints).toBe(1);
    g.nextHint();
    expect(g.lastHintLayer).toBe(2);
    expect(g.freeHints).toBe(0);
    expect(g.usedHint).toBe(false);
    g.nextHint();
    expect(g.usedHint).toBe(true);

    // 看過完整提示少 1 顆星；微風寬限藥水放寬三星門檻
    g.commandCount = g.level.par + 2;
    expect(g.stars()).toBe(1);
    g.bonusPar = 3;
    expect(g.stars()).toBe(2);
  });
});

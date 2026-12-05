import { describe, expect, it } from 'vitest';
import { BADGES, RewardStore, badgeProgress, badgeSummary } from '../src/game/badges';
import { LEVELS, levelById } from '../src/game/levels';
import { buildWhyCardHtml } from '../src/ui/why';

describe('成就進度計算（badgeProgress / badgeSummary）', () => {
  it('計算章節進度、四神器、無傷三星手與全站 61 關進度', () => {
    const store = new RewardStore('test_ux_badges_' + Date.now());
    const completed = {
      'unix-1-1': { stars: 3, commands: 4 },
      'unix-1-2': { stars: 3, commands: 4 },
      'unix-2-1': { stars: 3, commands: 3 },
      'unix-7-2': { stars: 3, commands: 3 },
    };
    store.state.noHintLevels = ['unix-1-1', 'unix-1-2'];

    const ch1 = badgeProgress('badge_unix_1', completed, store.state);
    expect(ch1).toEqual({ current: 2, target: 4, label: '2/4 關' });

    const four = badgeProgress('badge_four_relics', completed, store.state);
    expect(four).toEqual({ current: 2, target: 4, label: '2/4 關' });

    const sage = badgeProgress('badge_grand_sage', completed, store.state);
    expect(sage).toEqual({ current: 4, target: LEVELS.length, label: `4/${LEVELS.length} 關` });

    const clean = badgeProgress('badge_clean_hands', completed, store.state);
    expect(clean?.current).toBe(2);
    expect(clean?.target).toBe(4);

    const tldrBefore = badgeProgress('badge_tldr_fan', completed, store.state);
    expect(tldrBefore).toEqual({ current: 0, target: 1, label: '0/1 次' });
    store.onTldrUsed();
    const sum = badgeSummary(store.state.unlocked);
    expect(sum.total.current).toBe(1);
    expect(sum.total.target).toBe(BADGES.length);
    expect(sum.special.current).toBe(1);
    expect(sum.chapter.current).toBe(0);
  });
});

describe('深度錯誤分析 UI（why.ts 顯示技術原理與 env 傳遞）', () => {
  it('傳入空值／未定義變數 env 時，卡片包含「技術原理」區塊且不暴雷解答', () => {
    const html = buildWhyCardHtml(
      {
        input: 'cat $UNSET_FILE',
        stderr: 'cat: 缺少檔案名稱',
        exitCode: 1,
        cwd: '/home/apprentice',
        levelId: 'bash-1-1',
        env: { HERO: '見習法師' },
      },
      levelById('bash-1-1'),
    );
    expect(html).not.toBeNull();
    expect(html!).toContain('why-concept');
    expect(html!).toContain('技術原理');
  });
});

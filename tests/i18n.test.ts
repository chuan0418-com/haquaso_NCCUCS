import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Game } from '../src/game/game';
import { COMMAND_DOCS } from '../src/engine/docs';
import { manLines, tldrLines } from '../src/engine/commands';
import { BADGES, SHOP_ITEMS } from '../src/game/badges';
import { SANDBOX_PRESETS, type SandboxId } from '../src/game/sandbox';
import { LEVELS, STAGES, TRACKS, type Speaker } from '../src/game/levels';
import {
  LEVELS_EN,
  PLAYER_TITLES_EN,
  SPEAKER_EN,
  STAGES_EN,
  tLevelClue,
  tLevelOutro,
  tLevelStory,
  tLevelTitle,
  tPlayerTitle,
  tSpeaker,
  tStageSubtitle,
  tStageTitle,
} from '../src/i18n/levels-en';
import {
  LOCALE_STORAGE_KEY,
  getLocale,
  resetLocaleCache,
  setLocale,
  t,
  tRank,
  toggleLocale,
  type I18nKey,
} from '../src/i18n/locale';
import { rich } from '../src/ui/dom';
import { SANDBOX_EN, sandboxEnglishReference } from '../src/i18n/sandbox-en';
import { learnedLabel, localCommandDoc } from '../src/i18n/command-reference';
import { localReward } from '../src/i18n/rewards-en';

it('covers English sandbox intros, goals, and reference entries', () => {
  for (const id of Object.keys(SANDBOX_PRESETS) as SandboxId[]) {
    const english = SANDBOX_EN[id];
    expect(english.intro).toBeTruthy();
    expect(english.goals?.length ?? 0).toBe(SANDBOX_PRESETS[id].goals?.length ?? 0);
    expect([english.intro, ...(english.goals ?? [])].join(' ')).not.toMatch(/\p{Script=Han}/u);
  }
  for (const doc of COMMAND_DOCS) {
    const english = sandboxEnglishReference(doc);
    expect(english.desc, doc.name).toBeTruthy();
    expect(`${english.name} ${english.desc}`).not.toMatch(/\p{Script=Han}/u);
  }
});

describe('多語系架構（src/i18n/locale.ts）', () => {
  beforeEach(() => {
    resetLocaleCache();
    setLocale('zh-TW');
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    resetLocaleCache();
  });

  it('localizes reference prose, rewards and learned labels while preserving command links and IDs', () => {
    setLocale('en');
    for (const doc of COMMAND_DOCS) {
      const { name, usage, desc } = localCommandDoc(doc);
      expect(`${name} ${usage} ${desc}`, doc.name).not.toMatch(/\p{Script=Han}/u);
    }
    const bash = manLines('bash');
    expect(bash.out.flatMap((line) => line.segs ?? [])).toContainEqual(expect.objectContaining({ link: '變數', via: 'man' }));
    expect(tldrLines('docker').out[0]?.text).toContain('offline simulation');
    for (const reward of [...BADGES, ...SHOP_ITEMS]) {
      const localized = localReward(reward);
      expect(localized.id).toBe(reward.id);
      expect(`${localized.name} ${localized.desc}`, reward.id).not.toMatch(/\p{Script=Han}/u);
    }
    for (const level of LEVELS) {
      expect(level.learned.map(learnedLabel).join(' '), level.id).not.toMatch(/\p{Script=Han}/u);
    }
    setLocale('zh-TW');
    expect(localReward(BADGES[0])).toBe(BADGES[0]);
    expect(tldrLines('docker').out[0]?.text).toContain('容器方舟');
  });

  it('預設為 zh-TW，setLocale 與 toggleLocale 可即時切換並寫入 localStorage', () => {
    const store = new Map<string, string>();
    vi.stubGlobal('window', {
      localStorage: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => store.set(k, v),
      },
    });
    resetLocaleCache();
    expect(getLocale()).toBe('zh-TW');
    expect(t('mission.step1Title')).toBe('先讀劇情');

    expect(toggleLocale()).toBe('en');
    expect(store.get(LOCALE_STORAGE_KEY)).toBe('en');
    expect(t('mission.step1Title')).toBe('Read Story');
    expect(t('mission.step2Title')).toBe('Adventure Notes');
    expect(t('mission.storyLangNote')).toBe('');

    // 重新初始化快取後能從 localStorage 讀回 en
    resetLocaleCache();
    expect(getLocale()).toBe('en');

    expect(toggleLocale()).toBe('zh-TW');
    expect(store.get(LOCALE_STORAGE_KEY)).toBe('zh-TW');
  });

  it('變數插值正確替換，未知佔位符安全保留，難度標籤可雙語轉換', () => {
    setLocale('zh-TW');
    expect(t('rewards.tabBadges', { got: 3, total: 24 })).toBe('勳章殿堂（3/24）');
    expect(tRank('進階')).toBe('進階');

    setLocale('en');
    expect(t('rewards.tabBadges', { got: 3, total: 24 })).toBe('Badges Hall (3/24)');
    expect(t('tour.kicker', { cur: 2, total: 4 })).toBe('Quick Tour 2/4');
    expect(tRank('新手')).toBe('Beginner');
    expect(tRank('進階')).toBe('Intermediate');
    expect(tRank('專家')).toBe('Expert');
  });

  it('缺鍵或異常語系時安全 fallback，不拋例外', () => {
    const fallback = t('non.existent.key' as I18nKey);
    expect(fallback).toBe('non.existent.key');
  });

  it('無 localStorage 或存取拋錯（私密瀏覽／沙盒 iframe）時不報錯且記憶體內仍可切換', () => {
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
    resetLocaleCache();
    expect(getLocale()).toBe('zh-TW');
    expect(() => setLocale('en')).not.toThrow();
    expect(getLocale()).toBe('en');
    expect(t('app.sandboxEntry')).toBe('Sandbox Labs');
  });

  it('全 61 關、15 章節、角色名與路線稱號皆有完整英文翻譯，且劇情／線索長度一致、無殘留 ** 或洩題符號', () => {
    // 1. 全部 15 章節
    for (const st of STAGES) {
      expect(STAGES_EN[st.id], `缺少章節英文翻譯：${st.id}`).toBeDefined();
      expect(tStageTitle(st, 'en')).not.toBe(st.title);
      expect(tStageSubtitle(st, 'en').length).toBeGreaterThan(0);
    }

    // 2. 全部角色名與路線稱號
    const speakers: Speaker[] = ['cursor', 'king', 'bran', 'elin', 'baldo', 'mog', 'note'];
    for (const sp of speakers) {
      expect(SPEAKER_EN[sp].length).toBeGreaterThan(0);
      expect(tSpeaker(sp, '測試', 'en')).toBe(SPEAKER_EN[sp]);
    }
    for (const tr of TRACKS) {
      for (const title of tr.titles) {
        expect(PLAYER_TITLES_EN[title], `缺少稱號英文翻譯：${title}`).toBeDefined();
        expect(tPlayerTitle(title, 'en')).toBe(PLAYER_TITLES_EN[title]);
      }
    }

    // 3. 全部 61 關卡名稱、劇情、冒險筆記線索與過關結語
    expect(LEVELS.length).toBe(61);
    for (const lv of LEVELS) {
      const en = LEVELS_EN[lv.id];
      expect(en, `缺少關卡英文翻譯：${lv.id}`).toBeDefined();
      expect(en.title.trim().length, `${lv.id} 英文標題不可為空`).toBeGreaterThan(0);
      expect(tLevelTitle(lv, 'en')).toBe(en.title);
      expect(tLevelTitle(lv, 'zh-TW')).toBe(lv.title);
      expect(en.story.length, `${lv.id} 英文劇情筆數需與原關卡一致`).toBe(lv.story.length);
      expect(en.clues.length, `${lv.id} 英文線索筆數需與目標數一致`).toBe(lv.objectives.length);
      expect(en.outro.trim().length, `${lv.id} 英文過關結語不可為空`).toBeGreaterThan(0);
      expect(tLevelOutro(lv, 'en')).toBe(en.outro);

      const enStory = tLevelStory(lv, 'en');
      expect(en.title, `${lv.id} 英文標題不應殘留中文字`).not.toMatch(/[\u4e00-\u9fff]/);
      for (const d of enStory) {
        expect(d.text.trim().length).toBeGreaterThan(0);
        expect(d.text, `${lv.id} 英文劇情不應殘留中文字`).not.toMatch(/[\u4e00-\u9fff]/);
        expect(rich(d.text), `${lv.id} 英文劇情渲染後不可殘留 **`).not.toContain('**');
      }
      expect(en.outro, `${lv.id} 英文結語不應殘留中文字`).not.toMatch(/[\u4e00-\u9fff]/);
      expect(rich(en.outro), `${lv.id} 英文結語渲染後不可殘留 **`).not.toContain('**');

      lv.objectives.forEach((_o, idx) => {
        const clue = tLevelClue(lv, idx, 'en');
        expect(clue.length, `${lv.id}#${idx} 英文線索不可為空`).toBeGreaterThan(0);
        expect(clue, `${lv.id}#${idx} 英文線索不應殘留中文字`).not.toMatch(/[\u4e00-\u9fff]/);
        expect(clue, `${lv.id}#${idx} 英文線索不可含反引號或旗標`).not.toMatch(/`|--|\/|\||>|\$/);
        expect(rich(clue), `${lv.id}#${idx} 英文線索渲染後不可殘留 **`).not.toContain('**');
      });
    }
  });

  it('英文玩家使用純英文內容（例如 bash-1-1 Fireball、bash-4-3 [ALERT]/[OK]）也能順利過關', () => {
    const g1 = new Game('bash-1-1');
    g1.start(LEVELS.find((l) => l.id === 'bash-1-1')!);
    g1.run('HERO=Apprentice');
    g1.run('SPELL=Fireball');
    g1.run('echo "$HERO cast $SPELL"');
    expect(g1.completed).toBe(true);

    const g2 = new Game('bash-4-3');
    g2.start(LEVELS.find((l) => l.id === 'bash-4-3')!);
    g2.run(
      "cat << 'EOF' > patrol_check.sh\n#!/bin/bash\nset -e\n> alert_summary.txt\nfor f in *.log; do\n  ERR=$(grep -c FAIL \"$f\" || true)\n  if [ \"$ERR\" -gt 0 ]; then\n    echo \"[ALERT] $f: $ERR anomalies\" >> alert_summary.txt\n  else\n    echo \"[OK] $f\" >> alert_summary.txt\n  fi\ndone\nEOF",
    );
    g2.run('chmod +x patrol_check.sh');
    g2.run('./patrol_check.sh');
    g2.run('cat alert_summary.txt');
    expect(g2.completed).toBe(true);
  });
});

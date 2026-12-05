import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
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

describe('多語系架構（src/i18n/locale.ts）', () => {
  beforeEach(() => {
    resetLocaleCache();
    setLocale('zh-TW');
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    resetLocaleCache();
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
    expect(t('mission.storyLangNote')).toContain('Traditional Chinese');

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
});

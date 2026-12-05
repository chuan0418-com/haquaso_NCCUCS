/** 首次進站互動序章：咒語判定、雙語文案齊全、閱讀時間控制在 10～30 秒。 */
import { describe, expect, it } from 'vitest';
import { PROLOGUE_STEPS, isLsSpell } from '../src/ui/prologue';
import { t, type I18nKey } from '../src/i18n/locale';

const EXTRA: I18nKey[] = ['prologue.kicker', 'prologue.skip', 'prologue.prev', 'prologue.next', 'prologue.go', 'prologue.replay', 'prologue.inputAria', 'prologue.auto', 'prologue.ok', 'prologue.miss'];
const readKeys = (): I18nKey[] => [...PROLOGUE_STEPS.flatMap((s) => [s.titleKey, s.bodyKey]), 'prologue.ok'];

describe('序章小終端機', () => {
  it('ls（可帶參數、前後空白）算施法成功', () => {
    for (const cmd of ['ls', ' ls ', 'ls -a', 'ls -la ~']) expect(isLsSpell(cmd)).toBe(true);
  });
  it('其他指令或像 ls 開頭的字不算', () => {
    for (const cmd of ['', 'l', 'lss', 'cd', 'echo ls', 'LS']) expect(isLsSpell(cmd)).toBe(false);
  });
});

describe('序章內容', () => {
  it('4 步：故事 → 打字 → 框路線 → 框開始按鈕', () => {
    expect(PROLOGUE_STEPS).toHaveLength(4);
    expect(PROLOGUE_STEPS.filter((s) => s.terminal)).toHaveLength(1);
    expect(PROLOGUE_STEPS.map((s) => s.spotlight).filter(Boolean)).toEqual(['.track-cards', '.title-go']);
    expect(PROLOGUE_STEPS[2].compact).toBe('.track-card');
  });

  it('中英文案都有，英文版不含中文', () => {
    for (const key of [...readKeys(), ...EXTRA]) {
      expect(t(key, { cur: 1, total: 4 }, 'zh-TW')).not.toBe(key);
      const en = t(key, { cur: 1, total: 4 }, 'en');
      expect(en).not.toBe(key);
      expect(en).not.toMatch(/[\u4e00-\u9fff]/);
    }
  });

  it('閱讀＋操作時間在 10～30 秒內', () => {
    // 中文約每秒 6 字、英文約每秒 4 字；另抓打 ls 與按按鈕約 6 秒
    const zhChars = readKeys().reduce((n, k) => n + t(k, undefined, 'zh-TW').replace(/\s/g, '').length, 0);
    const enWords = readKeys().reduce((n, k) => n + t(k, undefined, 'en').split(/\s+/).length, 0);
    for (const sec of [zhChars / 6 + 6, enWords / 4 + 6]) {
      expect(sec).toBeGreaterThanOrEqual(10);
      expect(sec).toBeLessThanOrEqual(30);
    }
  });
});

/**
 * 開發伺服器與單元測試使用的同步英文資料包。
 * 正式建置（vite build）時會由 scripts/lazy-chunks-plugin.mjs 替換為空殼，
 * 改由 dist/assets/chunk-en.js 按需載入。
 */
import { BASH_LEVELS_EN } from '../i18n/levels-en-bash';
import { GIT_LEVELS_EN } from '../i18n/levels-en-git';
import type { LevelEn } from '../i18n/levels-en-types';
import { UNIX_LEVELS_EN } from '../i18n/levels-en-unix';
import { FULL_HINTS_EN, RESCUE_HINTS_EN } from '../i18n/learning-hints-en';

export interface EnPackPayload {
  levels: Record<string, LevelEn>;
  fullHints: Partial<Record<string, readonly string[]>>;
  rescueHints: Partial<Record<string, string>>;
}

export const INLINE_EN_PACK: EnPackPayload | null = {
  levels: {
    ...UNIX_LEVELS_EN,
    ...BASH_LEVELS_EN,
    ...GIT_LEVELS_EN,
  },
  fullHints: FULL_HINTS_EN,
  rescueHints: RESCUE_HINTS_EN,
};

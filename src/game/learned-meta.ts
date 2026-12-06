/**
 * 開發者工具（咒語書／試煉工坊）的輕量中繼資料，
 * 讓首屏頂欄與首頁按鈕不需要提早載入整套 DevToolsView／cmdexplain 模組。
 */
import type { World } from '../engine/types';
import { getLocale } from '../i18n/locale';

export type DevTab = 'dry' | 'catalog' | 'explain' | 'export';
/** 兩個入口：咒語書（圖鑑、小抄）與試煉工坊（試施法、鑑定） */
export type DevGroup = 'spellbook' | 'workshop';

export interface DevToolsHost {
  /** 目前遊戲裡的世界（預演會先複製一份，不會改到它）；null 代表沒有 */
  currentWorld(): World | null;
  /** 目前世界的名稱（例如「UNIX 1-1」） */
  currentLabel(): string;
  /** 有新學會的指令（給頂欄／提示用） */
  onLearned(fresh: string[]): void;
  close(): void;
}

const REF_NAME_EN: Record<string, string> = {
  變數: 'variable',
  引號: 'quote',
  函式: 'function',
  腳本: 'script',
};

export function devGroupOf(tab: DevTab): DevGroup {
  return tab === 'catalog' || tab === 'export' ? 'spellbook' : 'workshop';
}

export function devGroupLabel(group: DevGroup): string {
  const en = getLocale() === 'en';
  if (group === 'spellbook') return en ? 'Spellbook' : '咒語書';
  return en ? 'Trial Workshop' : '試煉工坊';
}

export function learnedToastText(fresh: string[]): string {
  const en = getLocale() === 'en';
  const names = fresh.slice(0, 4).map((n) => (en ? REF_NAME_EN[n] ?? n : n));
  const list = names.join(en ? ', ' : '、') + (fresh.length > 4 ? '…' : '');
  return en ? `New command learned: ${list}` : `新學會指令：${list}`;
}

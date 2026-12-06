/**
 * 英文關卡劇情與提示的按需載入管理器。
 * 繁中首屏不載入 61 關英文長文與提示；切換英文或存檔為英文時才透過 classic <script> 載入 chunk-en.js。
 */
import type { LevelEn } from '../i18n/levels-en-types';
import { INLINE_EN_PACK, type EnPackPayload } from './en-inline';
import { loadClassicChunk } from './script-loader';

export const EN_LEVELS_STORE: Record<string, LevelEn> = {};
export const EN_FULL_HINTS_STORE: Partial<Record<string, readonly string[]>> = {};
export const EN_RESCUE_HINTS_STORE: Partial<Record<string, string>> = {};

let loaded = false;

export function registerEnPack(pack: EnPackPayload): void {
  Object.assign(EN_LEVELS_STORE, pack.levels);
  Object.assign(EN_FULL_HINTS_STORE, pack.fullHints);
  Object.assign(EN_RESCUE_HINTS_STORE, pack.rescueHints);
  loaded = true;
}

if (INLINE_EN_PACK) {
  registerEnPack(INLINE_EN_PACK);
}

declare global {
  // eslint-disable-next-line no-var
  var __SQ_REGISTER_EN__: ((pack: EnPackPayload) => void) | undefined;
}

globalThis.__SQ_REGISTER_EN__ = registerEnPack;

export function isEnPackLoaded(): boolean {
  return loaded;
}

export async function ensureEnPack(): Promise<void> {
  if (loaded) return;
  await loadClassicChunk('chunk-en');
}

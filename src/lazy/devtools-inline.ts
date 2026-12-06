/**
 * 開發伺服器與單元測試使用的同步開發者工具模組。
 * 正式建置（vite build）時會由 scripts/lazy-chunks-plugin.mjs 替換為空殼，
 * 改由 dist/assets/chunk-devtools.js 按需載入。
 */
import { recordLearned, seedLearnedFromLevels } from '../game/devtools';
import type { DevTab, DevToolsHost } from '../game/learned-meta';
import { DevToolsView } from '../ui/devtools-view';

export interface DevToolsPackPayload {
  createView(host: DevToolsHost, tab: DevTab): { root: HTMLElement };
  recordLearned: typeof recordLearned;
  seedLearnedFromLevels: typeof seedLearnedFromLevels;
}

export const INLINE_DEVTOOLS_PACK: DevToolsPackPayload | null = {
  createView: (host, tab) => new DevToolsView(host, tab),
  recordLearned,
  seedLearnedFromLevels,
};

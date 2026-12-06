/** 獨立分包入口：dist/assets/chunk-devtools.js（咒語書＋試煉工坊，按需載入）。 */
import { recordLearned, seedLearnedFromLevels } from '../game/devtools';
import { DevToolsView } from '../ui/devtools-view';

globalThis.__SQ_REGISTER_DEVTOOLS__?.({
  createView: (host, tab) => new DevToolsView(host, tab),
  recordLearned,
  seedLearnedFromLevels,
});

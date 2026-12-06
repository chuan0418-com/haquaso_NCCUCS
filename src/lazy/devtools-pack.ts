/**
 * 開發者工具（咒語書＋試煉工坊）按需載入管理器。
 * 首屏不打包 DevToolsView／cmdexplain／dryrun／devtools／i18n/devtools（省下 ~150 KB）；
 * 玩家點開按鈕、成功執行指令（背景預載）或瀏覽器閒置時才載入 chunk-devtools.js。
 */
import { INLINE_DEVTOOLS_PACK, type DevToolsPackPayload } from './devtools-inline';
import { installHostBridge } from './host-bridge';
import { loadClassicChunk } from './script-loader';

let pack: DevToolsPackPayload | null = INLINE_DEVTOOLS_PACK;
let pendingSeedLists: (() => string[][]) | null = null;
const pendingCommands: Array<{ cmd: string; onFresh?: (fresh: string[]) => void }> = [];

function flushPending(loaded: DevToolsPackPayload): void {
  if (pendingSeedLists) {
    const getLists = pendingSeedLists;
    pendingSeedLists = null;
    loaded.seedLearnedFromLevels(getLists());
  }
  while (pendingCommands.length) {
    const item = pendingCommands.shift()!;
    const fresh = loaded.recordLearned(item.cmd);
    if (fresh.length) item.onFresh?.(fresh);
  }
}

export function registerDevToolsPack(payload: DevToolsPackPayload): void {
  pack = payload;
  flushPending(payload);
}

declare global {
  // eslint-disable-next-line no-var
  var __SQ_REGISTER_DEVTOOLS__: ((payload: DevToolsPackPayload) => void) | undefined;
}

globalThis.__SQ_REGISTER_DEVTOOLS__ = registerDevToolsPack;

export function isDevToolsPackLoaded(): boolean {
  return pack !== null;
}

export async function ensureDevToolsPack(): Promise<DevToolsPackPayload> {
  if (pack) return pack;
  installHostBridge();
  await loadClassicChunk('chunk-devtools');
  if (!pack) throw new Error('DevTools chunk loaded without registering payload');
  return pack;
}

/** 記錄已學會指令：若分包尚未載入，先暫存並在背景載入完成後立即補記並觸發提示。 */
export function recordLearnedLazy(cmdLine: string, onFresh?: (fresh: string[]) => void): void {
  if (pack) {
    const fresh = pack.recordLearned(cmdLine);
    if (fresh.length) onFresh?.(fresh);
    return;
  }
  pendingCommands.push({ cmd: cmdLine, onFresh });
  void ensureDevToolsPack().catch(() => {
    /* 離線且尚未快取時安靜略過，不影響正常遊戲 */
  });
}

/** 延遲補記既有過關進度的已學指令（不佔用首屏同步初始化時間）。 */
export function deferSeedLearned(getLists: () => string[][]): void {
  if (pack) {
    const run = () => pack?.seedLearnedFromLevels(getLists());
    if (typeof window !== 'undefined' && 'requestIdleCallback' in window) {
      (window as Window & { requestIdleCallback: (cb: () => void, opts?: { timeout: number }) => number }).requestIdleCallback(run, { timeout: 2500 });
    } else if (typeof setTimeout === 'function') {
      setTimeout(run, 1200);
    } else {
      run();
    }
    return;
  }
  pendingSeedLists = getLists;
}

/**
 * 相容 file://、沙箱 iframe 與 HTTP(S) 的 classic <script> 按需載入器。
 * 不依賴 ESM dynamic import()，避免在 file:// 離線開啟時遭遇 CORS 封鎖。
 */

const inflight = new Map<string, Promise<void>>();

/** 依據主腳本 app.js 的相對路徑與版本參數 ?v=... 推導分包腳本網址。 */
export function resolveChunkUrl(chunkName: string, appScriptSrc?: string | null): string {
  const src =
    appScriptSrc !== undefined
      ? appScriptSrc
      : typeof document !== 'undefined'
        ? document.querySelector<HTMLScriptElement>('script[src*="app.js"]')?.getAttribute('src') ?? null
        : null;
  if (src) {
    const m = src.match(/^(.*?)app\.js(\?[^#]*)?(?:#.*)?$/);
    if (m) return `${m[1]}${chunkName}.js${m[2] ?? ''}`;
  }
  return `./assets/${chunkName}.js`;
}

/** 載入一次 classic IIFE 分包腳本；重複呼叫共用同一個 Promise，失敗後可重試。 */
export function loadClassicChunk(chunkName: string): Promise<void> {
  const existing = inflight.get(chunkName);
  if (existing) return existing;
  if (typeof document === 'undefined') {
    return Promise.reject(new Error(`Cannot load chunk "${chunkName}" outside a browser document`));
  }

  const url = resolveChunkUrl(chunkName);
  const promise = new Promise<void>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = url;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => {
      inflight.delete(chunkName);
      script.remove();
      reject(new Error(`Failed to load chunk: ${url}`));
    };
    document.head.append(script);
  });
  inflight.set(chunkName, promise);
  return promise;
}

/** 僅供測試重設內部狀態。 */
export function _resetChunkLoader(): void {
  inflight.clear();
}

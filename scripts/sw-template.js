/* Shell Quest service worker（由 vite.config.ts 在建置時產生 dist/sw.js，請改這個範本） */
const CACHE = 'shell-quest-__CACHE_VERSION__';
const PRECACHE = __PRECACHE_URLS__;
const DEFERRED_PRECACHE = __DEFERRED_PRECACHE_URLS__;
const BG_BATCH_SIZE = 4;

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(PRECACHE.map((url) => new Request(url, { cache: 'reload' }))))
      .then(() => self.skipWaiting()),
  );
});

/** 背景分批預快取次要圖片與按需分包，不阻塞首屏載入，同時維持完整離線遊玩。 */
async function warmDeferredCache() {
  if (!DEFERRED_PRECACHE.length) return;
  const cache = await caches.open(CACHE);
  for (let i = 0; i < DEFERRED_PRECACHE.length; i += BG_BATCH_SIZE) {
    const batch = DEFERRED_PRECACHE.slice(i, i + BG_BATCH_SIZE);
    await Promise.allSettled(
      batch.map(async (url) => {
        if (await cache.match(url)) return;
        const res = await fetch(new Request(url, { cache: 'reload' }));
        if (res.ok) await cache.put(url, res);
      }),
    );
  }
}

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('shell-quest-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
      .then(() => {
        // 不阻塞 activate：放進背景分批溫熱次要快取
        void warmDeferredCache();
      }),
  );
});

/** 先連網拿最新版，失敗（離線）再用快取 */
async function networkFirst(request, fallbackUrl) {
  const cache = await caches.open(CACHE);
  try {
    const res = await fetch(request);
    if (res.ok) cache.put(fallbackUrl || request, res.clone());
    return res;
  } catch (err) {
    const hit = (await cache.match(fallbackUrl || request)) || (await cache.match(request, { ignoreSearch: true }));
    if (hit) return hit;
    throw err;
  }
}

/** 先用快取，沒有才連網並存起來 */
async function cacheFirst(request) {
  const cache = await caches.open(CACHE);
  const hit = (await cache.match(request)) || (await cache.match(request, { ignoreSearch: true }));
  if (hit) return hit;
  const res = await fetch(request);
  if (res.ok) cache.put(request, res.clone());
  return res;
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  // 只處理自己網站的檔案；雲端存檔、登入（googleapis、/__/ 登入處理頁）一律直接連網
  if (url.origin !== self.location.origin || url.pathname.startsWith('/__/')) return;

  if (request.mode === 'navigate') {
    event.respondWith(networkFirst(request, new URL('index.html', self.registration.scope).href));
  } else if (url.pathname.endsWith('.json') || url.pathname.endsWith('.webmanifest')) {
    event.respondWith(networkFirst(request));
  } else {
    event.respondWith(cacheFirst(request));
  }
});

/**
 * PWA：註冊 service worker，讓遊戲可以安裝到桌面／主畫面，離線也能玩。
 * 只在 http(s) 正式建置下註冊；file:// 開啟、開發伺服器、沙箱 iframe 都安靜跳過。
 *
 * 新版本：定期檢查 sw.js；新版接手後顯示「有新版本，點此更新」。
 * 玩家沒點的話，分頁切到背景或閒置一段時間（且沒有打到一半的內容）就自動重新載入，
 * 關卡進度存在 localStorage，重新載入後會還原。
 */
import './pwa.css';
import { getLocale } from './i18n/locale';

/** 多久檢查一次新版 */
export const UPDATE_CHECK_MS = 30 * 60 * 1000;
/** 玩家多久沒操作就自動更新 */
export const IDLE_UPDATE_MS = 20 * 1000;

const TEXT = {
  'zh-TW': { title: '有新版本，點此更新', sub: '沒在操作時會自動更新，進度會保留' },
  en: { title: 'New version available, tap to update', sub: 'Updates automatically when idle; progress is kept' },
} as const;

/** 現在重新載入會不會弄丟玩家打到一半的東西 */
export function hasUnsavedInput(doc: Document = document): boolean {
  // 遊戲內的文字編輯器（nano／vim）開著時一定不要重新載入
  if (doc.querySelector('.editor-text')) return true;
  const active = doc.activeElement;
  if (active instanceof HTMLInputElement || active instanceof HTMLTextAreaElement) {
    return active.value.trim() !== '';
  }
  return false;
}

/** 可以自動更新了嗎：在背景，或閒置夠久且沒有打到一半的內容 */
export function canAutoUpdate(opts: { hidden: boolean; idleMs: number; unsaved: boolean }): boolean {
  if (opts.unsaved) return false;
  return opts.hidden || opts.idleMs >= IDLE_UPDATE_MS;
}

function showUpdateBanner(onClick: () => void): HTMLElement {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'pwa-update';
  btn.setAttribute('role', 'status');
  const render = () => {
    const tx = TEXT[getLocale()] ?? TEXT['zh-TW'];
    btn.innerHTML = '';
    const icon = document.createElement('span');
    icon.className = 'pwa-update-icon';
    icon.setAttribute('aria-hidden', 'true');
    icon.innerHTML =
      '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M12 4a8 8 0 0 1 7.75 6h-2.1A6 6 0 1 0 18 13h2a8 8 0 1 1-8-9Zm5 0 4 4-4 4z"/></svg>';
    const text = document.createElement('span');
    text.className = 'pwa-update-text';
    const title = document.createElement('strong');
    title.textContent = tx.title;
    const sub = document.createElement('small');
    sub.textContent = tx.sub;
    text.append(title, sub);
    btn.append(icon, text);
  };
  render();
  // 切換中文／EN 時跟著換字
  new MutationObserver(render).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  btn.addEventListener('click', onClick);
  document.body.append(btn);
  return btn;
}

function watchForUpdate(reg: ServiceWorkerRegistration): void {
  const check = () => {
    if (navigator.onLine !== false) reg.update().catch(() => {});
  };
  window.setInterval(check, UPDATE_CHECK_MS);
  window.addEventListener('online', check);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') check();
  });

  // 第一次安裝時頁面原本沒有 controller，那次的 controllerchange 不是「新版本」
  if (!navigator.serviceWorker.controller) {
    navigator.serviceWorker.addEventListener('controllerchange', () => listenForNewVersion(), { once: true });
  } else {
    listenForNewVersion();
  }
}

/** 等 service worker 進入 activated（最多 15 秒） */
function untilActivated(sw: ServiceWorker | null): Promise<void> {
  if (!sw || sw.state === 'activated' || sw.state === 'redundant') return Promise.resolve();
  return new Promise((resolve) => {
    const done = () => {
      if (sw.state === 'activated' || sw.state === 'redundant') resolve();
    };
    sw.addEventListener('statechange', done);
    window.setTimeout(resolve, 15000);
  });
}

/** 這一頁的建置版本（index.html 載入 app.js 時帶的 ?v=） */
function pageBuildId(): string | null {
  const script = document.querySelector<HTMLScriptElement>('script[src*="app.js?v="]');
  if (!script) return null;
  try {
    return new URL(script.src).searchParams.get('v');
  } catch {
    return null;
  }
}

/** 頁面已經由某一版 service worker 控制，之後的 controllerchange 就代表新版接手 */
function listenForNewVersion(): void {
  let reloading = false;
  navigator.serviceWorker.addEventListener('controllerchange', async () => {
    if (reloading || document.querySelector('.pwa-update')) return;
    // 這一頁本來就是新版（例如剛打開時已從網路拿到新的 index.html），不用提示。
    // controllerchange 會在新版 activate（清舊快取）之前觸發，所以等它 activated 再比對快取名稱。
    await untilActivated(navigator.serviceWorker.controller);
    const mine = pageBuildId();
    if (mine && (await caches.has(`shell-quest-${mine}`).catch(() => false))) return;
    let lastActive = Date.now();
    const bump = () => (lastActive = Date.now());
    for (const ev of ['keydown', 'pointerdown', 'input', 'wheel', 'touchstart']) {
      window.addEventListener(ev, bump, { passive: true, capture: true });
    }
    const reload = () => {
      if (reloading) return;
      reloading = true;
      location.reload();
    };
    showUpdateBanner(reload);
    const tryAuto = () => {
      if (canAutoUpdate({ hidden: document.hidden, idleMs: Date.now() - lastActive, unsaved: hasUnsavedInput() })) reload();
    };
    document.addEventListener('visibilitychange', tryAuto);
    window.setInterval(tryAuto, 2000);
  });
}

export function registerServiceWorker(): void {
  if (import.meta.env.DEV) return;
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
  if (location.protocol !== 'https:' && location.protocol !== 'http:') return;
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('./sw.js', { scope: './' })
      .then(watchForUpdate)
      .catch(() => {
        /* 不支援或被擋（例如沙箱 iframe）時照常線上遊玩 */
      });
  });
}

/**
 * PWA：註冊 service worker，讓遊戲可以安裝到桌面／主畫面，離線也能玩。
 * 只在 http(s) 正式建置下註冊；file:// 開啟、開發伺服器、沙箱 iframe 都安靜跳過。
 */
export function registerServiceWorker(): void {
  if (import.meta.env.DEV) return;
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
  if (location.protocol !== 'https:' && location.protocol !== 'http:') return;
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(() => {
      /* 不支援或被擋（例如沙箱 iframe）時照常線上遊玩 */
    });
  });
}

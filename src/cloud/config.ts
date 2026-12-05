/**
 * 雲端功能（Firebase）設定。只在建置時設定了環境變數才啟用：
 *   VITE_FIREBASE_API_KEY、VITE_FIREBASE_PROJECT_ID
 * 部署到 Cloudflare Pages 時在專案的環境變數設定；repo 與離線繳交包都不含這些值，
 * 沒設定時整個雲端功能（首頁入口、同步）都不出現，遊戲照常離線遊玩。
 */
const env = (import.meta.env ?? {}) as Record<string, string | undefined>;

export const cloudConfig = {
  apiKey: (env.VITE_FIREBASE_API_KEY ?? '').trim(),
  projectId: (env.VITE_FIREBASE_PROJECT_ID ?? '').trim(),
};

export const cloudEnabled = cloudConfig.apiKey !== '' && cloudConfig.projectId !== '';

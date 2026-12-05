/**
 * Google 登入：按下按鈕時才從 Google 官方網址載入 Firebase Auth（不打包、不裝套件），
 * 用彈出視窗登入後取出權杖，之後一律走 api.ts 的 REST 流程（權杖換新也一樣）。
 * 只在線上版（有 Firebase 設定）使用，離線版不會執行到這裡。
 */
import { CloudError, type Session } from './api';
import { cloudConfig } from './config';

const SDK_VERSION = '13.4.0';
const SDK_BASE = `https://www.gstatic.com/firebasejs/${SDK_VERSION}/`;

export interface GoogleResult {
  session: Session;
  displayName: string;
}

/**
 * 登入處理頁一律用 <專案>.firebaseapp.com：Firebase 自動建立的 Google OAuth 用戶端只登記這個網址，
 * 用 web.app 會被 Google 拒絕（redirect_uri_mismatch）。彈出視窗登入可以跨網域使用。
 * 若要改用自訂網域，先到 Google Cloud 憑證頁替該用戶端加上授權重新導向 URI，再設 VITE_FIREBASE_AUTH_DOMAIN。
 */
function authDomain(): string {
  const custom = ((import.meta.env ?? {}) as Record<string, string | undefined>).VITE_FIREBASE_AUTH_DOMAIN?.trim();
  return custom || `${cloudConfig.projectId}.firebaseapp.com`;
}

/* eslint-disable @typescript-eslint/no-explicit-any */
async function loadSdk(): Promise<{ app: any; auth: any }> {
  try {
    const app = await import(/* @vite-ignore */ `${SDK_BASE}firebase-app.js`);
    const auth = await import(/* @vite-ignore */ `${SDK_BASE}firebase-auth.js`);
    return { app, auth };
  } catch {
    throw new CloudError('NETWORK');
  }
}

let authInstance: any = null;

export async function googleSignIn(): Promise<GoogleResult> {
  const { app: appMod, auth: authMod } = await loadSdk();
  if (!authInstance) {
    const app = appMod.getApps().length ? appMod.getApp() : appMod.initializeApp({ apiKey: cloudConfig.apiKey, authDomain: authDomain(), projectId: cloudConfig.projectId });
    // 登入狀態由我們自己的 session 保存，SDK 不另存一份
    authInstance = authMod.initializeAuth(app, { persistence: authMod.inMemoryPersistence, popupRedirectResolver: authMod.browserPopupRedirectResolver });
  }
  let cred: any;
  try {
    const provider = new authMod.GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    cred = await authMod.signInWithPopup(authInstance, provider);
  } catch (e) {
    const code = String((e as { code?: string })?.code ?? 'GOOGLE_FAILED').replace(/^auth\//, '').toUpperCase().replace(/-/g, '_');
    throw new CloudError(code);
  }
  const user = cred.user;
  const token = await user.getIdTokenResult();
  const session: Session = {
    uid: String(user.uid),
    email: String(user.email ?? ''),
    idToken: String(token.token),
    refreshToken: String(user.refreshToken),
    expiresAt: Date.parse(token.expirationTime) || Date.now() + 3600_000,
  };
  return { session, displayName: String(user.displayName ?? '') };
}
/* eslint-enable @typescript-eslint/no-explicit-any */

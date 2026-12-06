/** 雲端對話框，三個獨立入口：帳號（右上角，登入／註冊／同步）、排行榜、班級（學生加入、導師看全班進度）。 */
import { bilingual } from '../i18n/copy';
import { tLevelTitle } from '../i18n/levels-en';
import { levelById, levelLabel, trackOf, TRACKS, type TrackId } from '../game/levels';
import { classifyCloudError, CloudError, type CloudErrorKind } from '../cloud/api';
import { NAME_MAX, trackTotals } from '../cloud/model';
import { cloud, type BoardRow, type ClassInfo, type StudentRow } from '../cloud/service';
import { button, el, esc } from './dom';
import { ICONS } from './art';
import { busyShell, sk } from './skeleton';
import { signOutAndClear } from './local-reset-actions';

export type CloudTab = 'account' | 'board' | 'class';

/** 多久沒動靜就提醒導師關心（毫秒） */
const IDLE_MS = 3 * 24 * 3600 * 1000;

export function cloudLabel(tab: CloudTab): string {
  if (tab === 'board') return bilingual('排行榜', 'Leaderboard');
  if (tab === 'class') return bilingual('班級', 'Classes');
  return cloud.signedIn ? bilingual('我的帳號', 'My account') : bilingual('登入', 'Sign in');
}

export interface CloudRecoveryInfo {
  kind: CloudErrorKind;
  title: string;
  detail: string;
  localSafe: string;
  canRetry: boolean;
  needSignIn: boolean;
}

export function errorText(e: unknown): string {
  const code = e instanceof CloudError ? e.code : typeof e === 'string' ? e : '';
  const map: Record<string, [string, string]> = {
    OFFLINE: [
      '目前處於離線狀態，已暫停自動同步。本機存檔完整保留，恢復連線後再手動重試即可。',
      'You are offline, so auto-sync is paused. Your local progress is safe—retry manually once reconnected.',
    ],
    NETWORK: [
      '連不上雲端，已暫停自動同步。本機存檔完整保留，請確認網路後再手動重試。',
      'Cannot reach the cloud, so auto-sync is paused. Your local progress is safe—check your connection and retry.',
    ],
    UNAVAILABLE: [
      '雲端服務暫時忙碌或無法連線，已暫停自動同步。本機存檔完整保留，請稍後再手動重試。',
      'Cloud service is temporarily unavailable, so auto-sync is paused. Your local progress is safe—try again shortly.',
    ],
    HTTP_503: [
      '雲端服務暫時無法使用，已暫停自動同步。本機存檔完整保留，請稍後再手動重試。',
      'Cloud service is temporarily unavailable, so auto-sync is paused. Your local progress is safe—try again shortly.',
    ],
    TOKEN_EXPIRED: [
      '登入權杖已到期，已安全暫停雲端同步。本機存檔完整保留，請重新登入以恢復同步。',
      'Your sign-in token expired, so cloud sync is paused. Your local progress is safe—sign in again to resume syncing.',
    ],
    ID_TOKEN_EXPIRED: [
      '登入權杖已到期，已安全暫停雲端同步。本機存檔完整保留，請重新登入以恢復同步。',
      'Your sign-in token expired, so cloud sync is paused. Your local progress is safe—sign in again to resume syncing.',
    ],
    UNAUTHENTICATED: [
      '登入狀態已失效或到期，已安全暫停雲端同步。本機存檔完整保留，請重新登入以恢復同步。',
      'Your session is no longer authenticated, so cloud sync is paused. Your local progress is safe—sign in again to resume.',
    ],
    HTTP_401: [
      '登入狀態已失效或到期，已安全暫停雲端同步。本機存檔完整保留，請重新登入以恢復同步。',
      'Your session is no longer authenticated, so cloud sync is paused. Your local progress is safe—sign in again to resume.',
    ],
    TOKEN_REVOKED: [
      '登入憑證已遭撤銷，已安全登出並停止自動同步。本機存檔完整保留，請重新登入。',
      'Your sign-in credential was revoked. You have been signed out and auto-sync stopped. Your local progress is safe—sign in again.',
    ],
    INVALID_REFRESH_TOKEN: [
      '登入憑證已遭撤銷或無效，已安全登出並停止自動同步。本機存檔完整保留，請重新登入。',
      'Your refresh token was revoked or invalidated. You have been signed out and auto-sync stopped. Your local progress is safe—sign in again.',
    ],
    USER_TOKEN_EXPIRED: [
      '帳號安全憑證已更新或失效，已安全登出並停止自動同步。本機存檔完整保留，請重新登入。',
      'Your account credential changed or expired. You have been signed out and auto-sync stopped. Your local progress is safe—sign in again.',
    ],
    USER_NOT_FOUND: [
      '找不到這個帳號，已停止雲端同步。本機存檔仍完整保留於這台裝置。',
      'This account no longer exists, so cloud sync has stopped. Your local progress is still safe on this device.',
    ],
    EMAIL_EXISTS: ['這個電子郵件已經註冊過，請直接登入。', 'This email is already registered. Please sign in.'],
    INVALID_EMAIL: ['電子郵件格式不正確。', 'That email address is not valid.'],
    WEAK_PASSWORD: ['密碼至少要 6 個字元。', 'Password must be at least 6 characters.'],
    INVALID_PASSWORD: ['電子郵件或密碼錯誤。', 'Wrong email or password.'],
    INVALID_LOGIN_CREDENTIALS: ['電子郵件或密碼錯誤。', 'Wrong email or password.'],
    EMAIL_NOT_FOUND: ['電子郵件或密碼錯誤。', 'Wrong email or password.'],
    MISSING_PASSWORD: ['請輸入密碼。', 'Please enter a password.'],
    MISSING_EMAIL: ['請輸入電子郵件。', 'Please enter an email.'],
    POPUP_CLOSED_BY_USER: ['已取消 Google 登入。', 'Google sign-in was cancelled.'],
    CANCELLED_POPUP_REQUEST: ['已取消 Google 登入。', 'Google sign-in was cancelled.'],
    POPUP_BLOCKED: ['瀏覽器擋住了登入視窗，請允許此網站開啟彈出視窗後再試。', 'The sign-in popup was blocked. Allow popups for this site and try again.'],
    UNAUTHORIZED_DOMAIN: ['這個網域還沒加入 Firebase 已授權網域。', 'This domain is not in Firebase’s authorized domains.'],
    ACCOUNT_EXISTS_WITH_DIFFERENT_CREDENTIAL: ['這個電子郵件已用密碼註冊，請改用電子郵件登入。', 'This email already uses password sign-in. Sign in with email instead.'],
    TOO_MANY_ATTEMPTS_TRY_LATER: ['嘗試太多次，請稍後再試。', 'Too many attempts. Try again later.'],
    USER_DISABLED: [
      '這個帳號已停用，已停止雲端同步。本機存檔仍完整保留於這台裝置。',
      'This account is disabled, so cloud sync has stopped. Your local progress is still safe on this device.',
    ],
    OPERATION_NOT_ALLOWED: ['雲端尚未開啟電子郵件登入（Firebase Authentication）。', 'Email sign-in is not enabled in Firebase Authentication.'],
    PERMISSION_DENIED: [
      '雲端存取權限遭拒，已暫停自動同步以避免重複錯誤。本機存檔完整保留；請重新登入或確認已部署 firestore.rules。',
      'Cloud permission was denied, so auto-sync is paused to avoid retry loops. Your local progress is safe—sign in again or verify firestore.rules.',
    ],
    HTTP_403: [
      '雲端存取權限遭拒，已暫停自動同步以避免重複錯誤。本機存檔完整保留；請重新登入或確認已部署 firestore.rules。',
      'Cloud permission was denied, so auto-sync is paused to avoid retry loops. Your local progress is safe—sign in again or verify firestore.rules.',
    ],
    NOT_SIGNED_IN: ['請先登入。', 'Please sign in first.'],
    BAD_NAME: [`名稱需要 1～${NAME_MAX} 個字。`, `Names must be 1–${NAME_MAX} characters.`],
    BAD_CODE: ['班級代碼是 6 個英文字母或數字。', 'Class codes are 6 letters or digits.'],
    CLASS_NOT_FOUND: ['找不到這個班級，請向導師確認代碼。', 'No class with that code. Check with your mentor.'],
    CODE_EXHAUSTED: ['建立班級失敗，請再試一次。', 'Could not create the class. Please try again.'],
  };
  const m = map[code];
  if (m) return bilingual(m[0], m[1]);
  return bilingual(`發生錯誤（${code || String(e)}），本機存檔不受影響，請稍後再試。`, `Something went wrong (${code || String(e)}). Your local progress is safe—try again later.`);
}

export function cloudRecoveryInfo(code: string): CloudRecoveryInfo {
  const err = new CloudError(code);
  const kind = classifyCloudError(err);
  const localSafe = bilingual(
    '你的本機過關存檔完整保留在這台裝置，不會因雲端錯誤而遺失。',
    'Your local progress is safely stored on this device and will not be lost.',
  );
  if (kind === 'expired') {
    return {
      kind,
      title: bilingual('登入權杖已到期', 'Sign-in session expired'),
      detail: errorText(err),
      localSafe,
      canRetry: false,
      needSignIn: true,
    };
  }
  if (kind === 'revoked') {
    return {
      kind,
      title: bilingual('登入憑證已撤銷或失效', 'Sign-in credential revoked'),
      detail: errorText(err),
      localSafe,
      canRetry: false,
      needSignIn: true,
    };
  }
  if (kind === 'permission') {
    return {
      kind,
      title: bilingual('雲端存取權限遭拒（已暫停自動同步）', 'Cloud permission denied (auto-sync paused)'),
      detail: errorText(err),
      localSafe,
      canRetry: true,
      needSignIn: true,
    };
  }
  if (kind === 'offline') {
    return {
      kind,
      title: bilingual('離線或無法連線（已暫停自動同步）', 'Offline or unreachable (auto-sync paused)'),
      detail: errorText(err),
      localSafe,
      canRetry: true,
      needSignIn: false,
    };
  }
  return {
    kind,
    title: bilingual('雲端同步發生錯誤', 'Cloud sync error'),
    detail: errorText(err),
    localSafe,
    canRetry: true,
    needSignIn: false,
  };
}

function timeAgo(ms: number): string {
  if (!ms) return '—';
  const s = Math.max(0, Math.round((Date.now() - ms) / 1000));
  if (s < 60) return bilingual('剛剛', 'just now');
  const m = Math.round(s / 60);
  if (m < 60) return bilingual(`${m} 分鐘前`, `${m} min ago`);
  const h = Math.round(m / 60);
  if (h < 24) return bilingual(`${h} 小時前`, `${h} h ago`);
  const d = Math.round(h / 24);
  return bilingual(`${d} 天前`, `${d} d ago`);
}

function levelName(id: string): string {
  const l = levelById(id);
  return l ? `${trackOf(l).name} ${levelLabel(l)} ${tLevelTitle(l)}` : '—';
}

function trackName(id: TrackId): string {
  return TRACKS.find((t) => t.id === id)?.name ?? id;
}

interface Field {
  label: string;
  name: string;
  type?: string;
  value: string;
  autocomplete?: string;
  max?: number;
  placeholder?: string;
  /** 密碼欄：右側加「顯示／隱藏」切換 */
  reveal?: boolean;
}

const EYE = `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M12 5C6.5 5 2.7 9.4 1.5 12c1.2 2.6 5 7 10.5 7s9.3-4.4 10.5-7C21.3 9.4 17.5 5 12 5zm0 11.2A4.2 4.2 0 1 1 12 7.8a4.2 4.2 0 0 1 0 8.4zm0-2.2a2 2 0 1 0 0-4 2 2 0 0 0 0 4z" fill="currentColor"/></svg>`;
const EYE_OFF = `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M3.3 2.3 2 3.6l3.4 3.4C3.4 8.4 2.1 10.3 1.5 12c1.2 2.6 5 7 10.5 7 1.9 0 3.6-.5 5-1.3l3.4 3.4 1.3-1.3zM12 16.2A4.2 4.2 0 0 1 7.8 12c0-.7.2-1.4.5-2l1.6 1.6a2 2 0 0 0 2.5 2.5l1.6 1.6c-.6.3-1.3.5-2 .5zM12 5c-1.2 0-2.3.2-3.3.6l2 2c.4-.1.9-.2 1.3-.2a4.2 4.2 0 0 1 4.2 4.2c0 .4-.1.9-.2 1.3l3 3c1.6-1.3 2.8-2.9 3.5-3.9C21.3 9.4 17.5 5 12 5z" fill="currentColor"/></svg>`;

export class CloudView {
  readonly root = el('div', 'modal cloud-modal');
  private tab: CloudTab;
  /** 從排行榜／班級點「登入」時記住原本的頁面，登入成功後回去 */
  private returnTab: CloudTab | null = null;
  private busy = false;
  private msg: { text: string; kind: 'ok' | 'err' } | null = null;
  private authMode: 'login' | 'register' = 'login';
  private showPassword = false;
  private form: Record<string, string> = { name: '', email: '', password: '', code: '', className: '', rename: '' };
  private board: BoardRow[] | null = null;
  private joined: ClassInfo[] | null = null;
  private mine: ClassInfo[] | null = null;
  private selected: string | null = null;
  private students: StudentRow[] | null = null;
  private loadToken = 0;
  private readonly unsubscribe: () => void;

  constructor(
    private readonly onClose: () => void,
    tab: CloudTab = 'account',
  ) {
    this.tab = tab;
    this.unsubscribe = cloud.subscribe(() => {
      if (this.root.isConnected && !this.busy) this.render();
    });
    this.render();
    this.loadTab();
  }

  dispose(): void {
    this.unsubscribe();
  }

  // ---- 共用 ----

  render(): void {
    const top = this.root.scrollTop;
    const focusName = (document.activeElement as HTMLInputElement | null)?.name;
    this.root.replaceChildren();
    const icon = this.tab === 'board' ? ICONS.trophy : this.tab === 'class' ? ICONS.users : ICONS.user;
    const head = el('div', 'modal-head', `<h2>${icon} ${esc(cloudLabel(this.tab))}</h2>`);
    if (this.returnTab) {
      // 登入是從排行榜／班級過來的：可以直接回去
      const back = this.returnTab;
      head.prepend(button('icon-btn cloud-back', ICONS.chevron, () => { this.returnTab = null; this.switchTab(back); }, bilingual('返回', 'Back')));
    }
    head.append(button('icon-btn', ICONS.close, this.onClose, bilingual('關閉', 'Close')));
    this.root.append(head);
    this.root.dataset.tab = this.tab;

    if (this.msg) this.root.append(el('p', `cloud-msg ${this.msg.kind}`, esc(this.msg.text)));
    const body = el('div', 'cloud-body');
    if (this.tab === 'account') this.renderAccount(body);
    else if (this.tab === 'board') this.renderBoard(body);
    else this.renderClass(body);
    this.root.append(body);
    this.root.scrollTop = top;
    if (focusName) this.root.querySelector<HTMLInputElement>(`input[name="${focusName}"]`)?.focus({ preventScroll: true });
  }

  private switchTab(tab: CloudTab): void {
    this.tab = tab;
    this.msg = null;
    this.render();
    this.loadTab();
  }

  private loadTab(): void {
    if (this.tab === 'board' && !this.board) void this.loadBoard();
    if (this.tab === 'class' && cloud.signedIn && !this.joined) void this.loadClasses();
  }

  /** 執行非同步動作：期間按鈕停用，完成或失敗都顯示訊息 */
  private async run(fn: () => Promise<string | void>): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    this.msg = null;
    this.root.classList.add('busy');
    this.render();
    try {
      const ok = await fn();
      if (ok) this.msg = { text: ok, kind: 'ok' };
    } catch (e) {
      this.msg = { text: errorText(e), kind: 'err' };
    } finally {
      this.busy = false;
      this.root.classList.remove('busy');
      if (this.root.isConnected) this.render();
    }
  }

  private input(f: Field): HTMLLabelElement {
    const label = el('label', 'cloud-field', `<span>${esc(f.label)}</span>`);
    const inp = el('input');
    inp.name = f.name;
    inp.type = f.type ?? 'text';
    inp.value = f.value;
    if (f.autocomplete) inp.autocomplete = f.autocomplete as AutoFill;
    if (f.max) inp.maxLength = f.max;
    if (f.placeholder) inp.placeholder = f.placeholder;
    inp.disabled = this.busy;
    inp.addEventListener('input', () => {
      this.form[f.name] = inp.value;
    });
    if (!f.reveal) {
      label.append(inp);
      return label;
    }
    // 密碼欄：右側眼睛按鈕切換顯示，重繪後維持原本狀態
    const wrap = el('span', 'cloud-input-wrap');
    const shown = () => inp.type === 'text';
    const eye = el('button', 'cloud-eye');
    eye.type = 'button';
    eye.disabled = this.busy;
    const paint = () => {
      eye.innerHTML = shown() ? EYE_OFF : EYE;
      const tip = shown() ? bilingual('隱藏密碼', 'Hide password') : bilingual('顯示密碼', 'Show password');
      eye.setAttribute('aria-label', tip);
      eye.title = tip;
      eye.setAttribute('aria-pressed', String(shown()));
    };
    if (this.showPassword) inp.type = 'text';
    paint();
    eye.addEventListener('click', () => {
      this.showPassword = !shown();
      inp.type = this.showPassword ? 'text' : 'password';
      paint();
      inp.focus({ preventScroll: true });
    });
    wrap.append(inp, eye);
    label.append(wrap);
    return label;
  }

  private formEl(onSubmit: () => void, ...children: HTMLElement[]): HTMLFormElement {
    const form = el('form', 'cloud-form');
    form.noValidate = true;
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      onSubmit();
    });
    form.append(...children);
    return form;
  }

  private submit(label: string, primary = true): HTMLButtonElement {
    const b = el('button', `btn${primary ? ' primary' : ''}`, esc(label));
    b.type = 'submit';
    b.disabled = this.busy;
    return b;
  }

  private act(label: string, fn: () => void, cls = 'btn'): HTMLButtonElement {
    const b = button(cls, esc(label), fn);
    b.disabled = this.busy;
    return b;
  }

  private needSignIn(box: HTMLElement, why: string): void {
    box.append(
      el('p', 'cloud-note', esc(why)),
      this.act(bilingual('登入或註冊', 'Sign in or register'), () => {
        this.returnTab = this.tab;
        this.switchTab('account');
      }, 'btn primary'),
    );
  }

  /** 登入成功：如果是從排行榜／班級過來的，回到原本那一頁 */
  private afterSignIn(): void {
    const back = this.returnTab;
    this.returnTab = null;
    if (back) {
      this.tab = back;
      this.joined = this.mine = this.students = null;
      this.board = null;
      window.setTimeout(() => this.loadTab(), 0);
    }
  }

  // ---- 帳號 ----

  private renderAccount(box: HTMLElement): void {
    if (cloud.signedIn) this.renderProfile(box);
    else this.renderAuth(box);
  }

  private renderRecoveryBanner(box: HTMLElement): void {
    if (cloud.syncState !== 'error' || !cloud.lastError) return;
    const info = cloudRecoveryInfo(cloud.lastError);
    const panel = el('div', 'cloud-msg err cloud-recovery');
    panel.dataset.errorKind = info.kind;
    panel.setAttribute('role', 'alert');
    panel.append(
      el('strong', '', esc(info.title)),
      el('p', '', esc(info.detail)),
      el('p', 'dim', esc(info.localSafe)),
    );
    const actions = el('div', 'cloud-actions');
    if (cloud.signedIn && info.canRetry) {
      actions.append(
        this.act(
          info.kind === 'offline' ? bilingual('恢復連線後重試', 'Retry sync') : bilingual('手動重試同步', 'Retry sync'),
          () =>
            void this.run(async () => {
              await cloud.sync();
              if (cloud.syncState === 'error') throw new CloudError(cloud.lastError);
              return bilingual('同步完成。', 'Synced.');
            }),
          'btn primary',
        ),
      );
    }
    if (cloud.signedIn && info.needSignIn) {
      actions.append(
        this.act(
          bilingual('重新登入', 'Sign in again'),
          () => {
            cloud.logout(true);
            this.joined = this.mine = this.students = null;
            this.selected = null;
            if (!this.form.email && cloud.lastEmail) this.form.email = cloud.lastEmail;
            this.authMode = 'login';
            this.msg = null;
            this.render();
          },
          'btn',
        ),
      );
    }
    actions.append(
      this.act(
        bilingual('繼續離線遊玩', 'Keep playing offline'),
        () => {
          cloud.clearError();
          this.msg = null;
          this.render();
        },
        'btn ghost',
      ),
    );
    panel.append(actions);
    box.append(panel);
  }

  /** 已登入：帳號卡片（頭像、名稱、信箱、同步狀態）＋雲端存檔＋顯示名稱＋登出 */
  private renderProfile(box: HTMLElement): void {
    const s = cloud.session!;
    const name = cloud.name || s.email.split('@')[0] || '?';
    const initial = [...name][0].toUpperCase();
    const state =
      cloud.syncState === 'syncing'
        ? bilingual('同步中…', 'Syncing…')
        : cloud.syncState === 'error'
          ? cloud.lastErrorKind === 'offline'
            ? bilingual('離線（已暫停同步）', 'Offline (sync paused)')
            : cloud.lastErrorKind === 'permission'
              ? bilingual('權限不足（已暫停）', 'Permission denied (paused)')
              : bilingual('同步失敗', 'Sync failed')
          : cloud.lastSync
            ? bilingual(`已同步・${timeAgo(cloud.lastSync)}`, `Synced · ${timeAgo(cloud.lastSync)}`)
            : bilingual('尚未同步', 'Not synced yet');
    box.append(
      el(
        'div',
        'account-card',
        `<span class="account-avatar lg" aria-hidden="true">${esc(initial)}</span>` +
          `<div class="account-id"><b>${esc(name)}</b><span>${esc(s.email)}</span></div>` +
          `<span class="sync-pill sync-${cloud.syncState}" role="status"><i aria-hidden="true"></i>${esc(state)}</span>`,
      ),
    );

    const save = el('section', 'cloud-section account-sec');
    save.append(
      el('h3', '', `${ICONS.upload} ${esc(bilingual('雲端存檔', 'Cloud save'))}`),
      el('p', 'cloud-note', esc(bilingual('過關後會自動上傳進度。換電腦時登入同一個帳號，進度會合併，每關保留較好的成績。', 'Progress uploads after each clear. Sign in on another device to merge progress; the best result per level is kept.'))),
    );
    if (cloud.syncState === 'error') this.renderRecoveryBanner(save);
    save.append(
      this.act(
        cloud.syncState === 'syncing' ? bilingual('同步中…', 'Syncing…') : bilingual('立即同步', 'Sync now'),
        () => void this.run(async () => { await cloud.sync(); if (cloud.syncState === 'error') throw new CloudError(cloud.lastError); return bilingual('同步完成。', 'Synced.'); }),
        'btn primary',
      ),
    );

    if (!this.form.rename) this.form.rename = cloud.name;
    const rename = el('section', 'cloud-section account-sec');
    rename.append(
      el('h3', '', `${ICONS.user} ${esc(bilingual('顯示名稱', 'Display name'))}`),
      el('p', 'cloud-note', esc(bilingual('排行榜和班級裡別人看到的名字。', 'The name others see on the leaderboard and in classes.'))),
      this.formEl(
        () => void this.run(async () => { await cloud.rename(this.form.rename); return bilingual('名稱已更新。', 'Name updated.'); }),
        this.input({ label: bilingual('名稱', 'Name'), name: 'rename', value: this.form.rename, max: NAME_MAX, autocomplete: 'nickname' }),
        this.submit(bilingual('儲存', 'Save'), false),
      ),
    );

    const foot = el('div', 'account-foot');
    foot.append(
      el('span', 'dim', esc(bilingual('登出時會先上傳進度，再清除這台裝置上的遊戲紀錄。', 'Signing out uploads your progress first, then clears game records on this device.'))),
      this.act(bilingual('登出', 'Sign out'), () => {
        void this.run(async () => {
          // 成功會重新載入頁面；使用者取消時留在原畫面
          if (!(await signOutAndClear())) return bilingual('已取消登出。', 'Sign-out cancelled.');
          return bilingual('已登出，本機紀錄已清除。', 'Signed out. Local records cleared.');
        });
      }, 'btn ghost danger'),
    );
    box.append(save, rename, foot);
  }

  /** 沒登入：好處說明、Google 登入、電子郵件登入／註冊 */
  private renderAuth(box: HTMLElement): void {
    if (!this.form.email && cloud.lastEmail) this.form.email = cloud.lastEmail;
    if (cloud.syncState === 'error' && cloud.lastError) this.renderRecoveryBanner(box);
    const reg = this.authMode === 'register';
    const perks: Array<[string, string]> = [
      [ICONS.upload, bilingual('雲端存檔', 'Cloud save')],
      [ICONS.trophy, bilingual('排行榜', 'Leaderboard')],
      [ICONS.users, bilingual('加入班級', 'Join a class')],
    ];
    box.append(
      el(
        'div',
        'auth-hero',
        `<p class="auth-lead">${esc(bilingual('登入後，進度跟著你走', 'Sign in and take your progress anywhere'))}</p>` +
          `<ul class="auth-perks">${perks.map(([i, t]) => `<li>${i}<span>${esc(t)}</span></li>`).join('')}</ul>` +
          `<p class="cloud-note">${esc(bilingual('不登入也能照常玩，進度存在這台裝置。', 'You can play without an account; progress stays on this device.'))}</p>`,
      ),
    );

    const google = this.act(
      bilingual('使用 Google 帳號繼續', 'Continue with Google'),
      () =>
        void this.run(async () => {
          await cloud.loginWithGoogle();
          this.form.rename = cloud.name;
          this.afterSignIn();
          return bilingual(`歡迎，${cloud.name}！進度已同步。`, `Welcome, ${cloud.name}! Progress synced.`);
        }),
      'btn google-btn',
    );
    google.insertAdjacentHTML('afterbegin', '<span class="g-mark" aria-hidden="true">G</span>');

    const switcher = el('div', 'auth-switch');
    switcher.setAttribute('role', 'tablist');
    const seg = (mode: 'login' | 'register', label: string) => {
      const on = this.authMode === mode;
      const b = this.act(label, () => { if (on) return; this.authMode = mode; this.msg = null; this.render(); }, `seg-btn${on ? ' on' : ''}`);
      b.setAttribute('role', 'tab');
      b.setAttribute('aria-selected', String(on));
      return b;
    };
    switcher.append(seg('login', bilingual('登入', 'Sign in')), seg('register', bilingual('註冊新帳號', 'Create account')));

    const fields: HTMLElement[] = [];
    if (reg) fields.push(this.input({ label: bilingual('顯示名稱', 'Display name'), name: 'name', value: this.form.name, max: NAME_MAX, autocomplete: 'nickname', placeholder: bilingual('排行榜、班級看得到', 'Shown to others') }));
    fields.push(
      this.input({ label: bilingual('電子郵件', 'Email'), name: 'email', type: 'email', value: this.form.email, autocomplete: 'email', placeholder: 'you@example.com' }),
      this.input({ label: bilingual('密碼', 'Password'), name: 'password', type: 'password', value: this.form.password, autocomplete: reg ? 'new-password' : 'current-password', placeholder: bilingual('至少 6 個字元', 'At least 6 characters'), reveal: true }),
    );
    if (!reg) {
      fields.push(
        this.act(
          bilingual('忘記密碼？', 'Forgot password?'),
          () =>
            void this.run(async () => {
              await cloud.resetPassword(this.form.email);
              return bilingual('如果這個電子郵件有註冊，重設信已寄出。', 'If that email is registered, a reset link has been sent.');
            }),
          'btn link-btn forgot',
        ),
      );
      fields[fields.length - 1].title = bilingual('先填電子郵件，再按這裡寄重設信', 'Enter your email first, then click to get a reset link');
    }
    fields.push(this.submit(this.busy ? bilingual('處理中…', 'Working…') : reg ? bilingual('建立帳號', 'Create account') : bilingual('登入', 'Sign in')));

    const form = this.formEl(
      () =>
        void this.run(async () => {
          if (reg) await cloud.register(this.form.name, this.form.email, this.form.password);
          else await cloud.login(this.form.email, this.form.password);
          this.form.password = '';
          this.showPassword = false;
          this.form.rename = cloud.name;
          this.afterSignIn();
          return bilingual(`歡迎，${cloud.name}！進度已同步。`, `Welcome, ${cloud.name}! Progress synced.`);
        }),
      ...fields,
    );
    form.classList.add('auth-form');

    const card = el('div', 'auth-card');
    card.append(google, el('div', 'cloud-or', `<span>${esc(bilingual('或使用電子郵件', 'or use email'))}</span>`), switcher, form);
    box.append(card);
  }

  // ---- 排行榜 ----

  private async loadBoard(): Promise<void> {
    await this.run(async () => {
      this.board = await cloud.leaderboard();
    });
  }

  private renderBoard(box: HTMLElement): void {
    const bar = el('div', 'cloud-actions');
    bar.append(this.act(bilingual('重新整理', 'Refresh'), () => void this.loadBoard()));
    box.append(bar);
    if (!this.board) {
      box.append(this.busy ? boardSkeleton() : el('p', 'cloud-note', '—'));
      return;
    }
    if (!this.board.length) {
      box.append(el('p', 'cloud-note', esc(bilingual('還沒有人上榜，登入並過一關就能成為第一名！', 'No one is on the board yet. Sign in and clear a level to be first!'))));
      return;
    }
    const me = cloud.session?.uid;
    const totals = trackTotals();
    const rows = this.board
      .map((r, i) => {
        const rank = i + 1;
        const medal = rank <= 3 ? `<span class="rank-medal r${rank}" aria-label="${rank}">${ICONS.medal}</span>` : String(rank);
        return `<tr class="${r.uid === me ? 'me' : ''}"><td class="rank">${medal}</td><td class="name">${esc(r.name)}</td><td class="num">★ ${r.stars}</td><td class="num">${r.cleared}</td>${(['unix', 'bash', 'git'] as TrackId[]).map((t) => `<td class="num dim" title="${esc(trackName(t))}">${r[t]}/${totals[t]}</td>`).join('')}</tr>`;
      })
      .join('');
    box.append(
      el(
        'div',
        'cloud-table-wrap',
        `<table class="cloud-table">${boardHead()}<tbody>${rows}</tbody></table>`,
      ),
    );
    if (!cloud.signedIn) box.append(el('p', 'cloud-note', esc(bilingual('登入後你的成績也會出現在榜上。', 'Sign in to appear on the leaderboard.'))));
  }

  // ---- 班級 ----

  private async loadClasses(): Promise<void> {
    await this.run(async () => {
      const infos = await Promise.all(cloud.classes.map((c) => cloud.classInfo(c).catch(() => null)));
      this.joined = infos.filter((x): x is ClassInfo => x !== null);
      this.mine = await cloud.myClasses();
      if (this.selected && !this.mine.some((c) => c.code === this.selected)) this.selected = null;
      if (!this.selected && this.mine.length) this.selected = this.mine[0].code;
      if (this.selected) this.students = await cloud.classStudents(this.selected);
    });
  }

  private async openClass(code: string): Promise<void> {
    this.selected = code;
    this.students = null;
    const token = ++this.loadToken;
    await this.run(async () => {
      const list = await cloud.classStudents(code);
      if (token === this.loadToken) this.students = list;
    });
  }

  private renderClass(box: HTMLElement): void {
    if (!cloud.signedIn) {
      this.needSignIn(box, bilingual('學生用導師給的代碼加入班級；導師可以開班，看全班的學習進度。這些都需要先登入。', 'Students join a class with their mentor’s code; mentors create classes and follow everyone’s progress. Sign in first.'));
      return;
    }
    if (!this.joined && this.busy) {
      box.append(classesSkeleton());
      return;
    }

    // 學生：加入班級
    const student = el('section', 'cloud-section', `<h3>${esc(bilingual('我加入的班級', 'My classes'))}</h3>`);
    if (this.joined?.length) {
      const ul = el('ul', 'cloud-list');
      for (const c of this.joined) {
        const li = el('li', '', `<span><strong>${esc(c.name)}</strong> <span class="dim">${esc(bilingual(`導師 ${c.mentorName}`, `Mentor ${c.mentorName}`))} · <code>${esc(c.code)}</code></span></span>`);
        li.append(
          copyCodeBtn(c.code),
          this.act(bilingual('退出', 'Leave'), () => {
            if (!confirm(bilingual(`確定退出「${c.name}」？導師將看不到你的進度。`, `Leave “${c.name}”? Your mentor will no longer see your progress.`))) return;
            void this.run(async () => {
              await cloud.leaveClass(c.code);
              this.joined = (this.joined ?? []).filter((x) => x.code !== c.code);
              return bilingual('已退出班級。', 'You left the class.');
            });
          }, 'btn small'),
        );
        ul.append(li);
      }
      student.append(ul);
    } else {
      student.append(el('p', 'cloud-note', esc(bilingual('還沒加入班級。加入後，導師可以看到你的過關進度和星數。', 'Not in a class yet. After joining, your mentor can see your cleared levels and stars.'))));
    }
    student.append(
      this.formEl(
        () =>
          void this.run(async () => {
            const info = await cloud.joinClass(this.form.code);
            this.form.code = '';
            this.joined = [...(this.joined ?? []).filter((x) => x.code !== info.code), info];
            return bilingual(`已加入「${info.name}」。`, `Joined “${info.name}”.`);
          }),
        this.input({ label: bilingual('班級代碼', 'Class code'), name: 'code', value: this.form.code, max: 7, autocomplete: 'off' }),
        this.submit(bilingual('加入', 'Join')),
      ),
    );
    box.append(student);

    // 導師：開班、看進度
    const mentor = el('section', 'cloud-section', `<h3>${esc(bilingual('導師：我開的班級', 'Mentor: classes I run'))}</h3>`);
    mentor.append(
      this.formEl(
        () =>
          void this.run(async () => {
            const info = await cloud.createClass(this.form.className);
            this.form.className = '';
            this.mine = [info, ...(this.mine ?? [])];
            this.selected = info.code;
            this.students = [];
            return bilingual(`班級已建立，代碼 ${info.code}，請發給學生。`, `Class created. Share code ${info.code} with your students.`);
          }),
        this.input({ label: bilingual('新班級名稱', 'New class name'), name: 'className', value: this.form.className, max: NAME_MAX }),
        this.submit(bilingual('開班', 'Create'), false),
      ),
    );
    if (this.mine?.length) {
      const pick = el('div', 'cloud-seg wrap');
      for (const c of this.mine) {
        pick.append(this.act(`${c.name} · ${c.code}`, () => void this.openClass(c.code), `btn small${c.code === this.selected ? ' on' : ''}`));
      }
      mentor.append(pick);
      const cls = this.mine.find((c) => c.code === this.selected);
      if (cls) this.renderRoster(mentor, cls);
    }
    box.append(mentor);
  }

  /** 導師看全班：人數、平均完成率、近 3 天有活動的人數，以及每位學生各路線進度與目前關卡 */
  private renderRoster(box: HTMLElement, cls: ClassInfo): void {
    const head = el('div', 'cloud-roster-head', `<span>${esc(bilingual('班級代碼', 'Class code'))} <code class="cloud-code">${esc(cls.code)}</code></span>`);
    head.append(copyCodeBtn(cls.code), this.act(bilingual('重新整理', 'Refresh'), () => void this.openClass(cls.code), 'btn small'));
    box.append(head);
    const list = this.students;
    if (!list) {
      box.append(rosterSkeleton());
      return;
    }
    if (!list.length) {
      box.append(el('p', 'cloud-note', esc(bilingual(`還沒有學生。請學生登入後在「班級」輸入代碼 ${cls.code}。`, `No students yet. Ask students to sign in and enter code ${cls.code} under Classes.`))));
      return;
    }
    const totals = trackTotals();
    const all = totals.unix + totals.bash + totals.git;
    const now = Date.now();
    const active = list.filter((s) => now - s.updatedAt < IDLE_MS).length;
    const avg = Math.round((list.reduce((n, s) => n + s.cleared, 0) / list.length / all) * 100);
    box.append(
      el(
        'div',
        'cloud-stats',
        rosterStats([String(list.length), `${avg}%`, String(active)]),
      ),
    );
    const sorted = [...list].sort((a, b) => b.cleared - a.cleared || b.stars - a.stars);
    const table = el('table', 'cloud-table roster');
    table.innerHTML = rosterHead();
    const tbody = el('tbody');
    for (const s of sorted) {
      const idle = now - s.updatedAt >= IDLE_MS;
      const tr = el('tr', idle ? 'idle' : '');
      const bars = (['unix', 'bash', 'git'] as TrackId[])
        .map((t) => {
          const pct = totals[t] ? Math.round((s[t] / totals[t]) * 100) : 0;
          return `<td><div class="cloud-bar" title="${pct}%"><i style="width:${pct}%"></i></div><span class="dim">${s[t]}/${totals[t]}</span></td>`;
        })
        .join('');
      tr.innerHTML = `<td class="name">${esc(s.name)}</td>${bars}<td class="num">★ ${s.stars}</td><td>${esc(levelName(s.current))}</td><td class="${idle ? 'warn' : 'dim'}">${esc(timeAgo(s.updatedAt))}${idle ? ` · ${esc(bilingual('需要關心', 'check in'))}` : ''}</td>`;
      const td = el('td');
      td.append(
        this.act(bilingual('移除', 'Remove'), () => {
          if (!confirm(bilingual(`把 ${s.name} 移出「${cls.name}」？`, `Remove ${s.name} from “${cls.name}”?`))) return;
          void this.run(async () => {
            await cloud.removeStudent(cls.code, s.uid);
            this.students = (this.students ?? []).filter((x) => x.uid !== s.uid);
          });
        }, 'btn small'),
      );
      tr.append(td);
      tbody.append(tr);
    }
    table.append(tbody);
    const wrap = el('div', 'cloud-table-wrap');
    wrap.append(table);
    box.append(wrap);
  }
}

// ───────────── 表頭與載入中骨架（骨架沿用真實表格／清單的 class 與表頭文字） ─────────────

const TRACK_IDS: TrackId[] = ['unix', 'bash', 'git'];

function boardHead(): string {
  return `<thead><tr><th>#</th><th>${esc(bilingual('玩家', 'Player'))}</th><th>${esc(bilingual('星數', 'Stars'))}</th><th>${esc(bilingual('過關', 'Cleared'))}</th><th>UNIX</th><th>Bash</th><th>Git</th></tr></thead>`;
}

function rosterHead(): string {
  return `<thead><tr><th>${esc(bilingual('學生', 'Student'))}</th>${TRACK_IDS.map((t) => `<th>${esc(trackName(t))}</th>`).join('')}<th>${esc(bilingual('星數', 'Stars'))}</th><th>${esc(bilingual('目前關卡', 'Current level'))}</th><th>${esc(bilingual('最後進度', 'Last update'))}</th><th></th></tr></thead>`;
}

/** 導師名單上方三格統計；values 已是安全字串或骨架 HTML */
function rosterStats(values: [string, string, string]): string {
  const labels = [bilingual('學生', 'Students'), bilingual('平均完成率', 'Avg. completion'), bilingual('3 天內有進度', 'Active in 3 days')];
  return labels.map((l, i) => `<div><b>${values[i]}</b><span>${esc(l)}</span></div>`).join('');
}

const NAME_W = [96, 72, 120, 84, 104, 66];

/** 排行榜讀取中：真實表格＋真實表頭，名次、玩家、數字欄換成閃光條 */
export function boardSkeleton(): HTMLElement {
  const rows = Array.from({ length: 6 }, (_, i) =>
    `<tr><td>${sk(16, 16, { inline: true })}</td><td class="name">${sk(NAME_W[i], 13, { inline: true })}</td><td class="num">${sk(36, 13, { inline: true })}</td><td class="num">${sk(22, 13, { inline: true })}</td>${TRACK_IDS.map(() => `<td class="num dim">${sk(34, 12, { inline: true })}</td>`).join('')}</tr>`,
  ).join('');
  return busyShell('div', 'cloud-table-wrap', bilingual('讀取排行榜中…', 'Loading leaderboard…'), `<table class="cloud-table">${boardHead()}<tbody>${rows}</tbody></table>`);
}

/** 班級讀取中：「我加入的班級」「導師：我開的班級」兩個真實區塊，清單項目與班級按鈕換成閃光條 */
export function classesSkeleton(): HTMLElement {
  const li = (w: number) => `<li><span>${sk(w, 14, { inline: true })} ${sk(150, 12, { inline: true })}</span><span class="btn small skel-btn">${sk(28, 11, { inline: true })}</span></li>`;
  const html =
    `<section class="cloud-section"><h3>${esc(bilingual('我加入的班級', 'My classes'))}</h3><ul class="cloud-list">${li(96)}${li(72)}</ul></section>` +
    `<section class="cloud-section"><h3>${esc(bilingual('導師：我開的班級', 'Mentor: classes I run'))}</h3><div class="cloud-seg wrap">${[120, 96].map((w) => `<span class="btn small skel-btn">${sk(w, 11, { inline: true })}</span>`).join('')}</div></section>`;
  return busyShell('div', 'skel-classes', bilingual('讀取班級中…', 'Loading classes…'), html);
}

/** 學生名單讀取中：三格統計＋真實名單表頭，每列進度條留空、文字換成閃光條 */
export function rosterSkeleton(): HTMLElement {
  const v = sk(32, 20, { inline: true });
  const rows = Array.from({ length: 4 }, (_, i) =>
    `<tr><td class="name">${sk(NAME_W[i], 13, { inline: true })}</td>${TRACK_IDS.map(() => `<td><div class="cloud-bar"><i style="width:0"></i></div>${sk(30, 10)}</td>`).join('')}<td class="num">${sk(30, 13, { inline: true })}</td><td>${sk(92, 12, { inline: true })}</td><td class="dim">${sk(56, 12, { inline: true })}</td><td><span class="btn small skel-btn">${sk(28, 11, { inline: true })}</span></td></tr>`,
  ).join('');
  return busyShell(
    'div',
    'skel-roster',
    bilingual('讀取學生名單中…', 'Loading students…'),
    `<div class="cloud-stats">${rosterStats([v, v, v])}</div><div class="cloud-table-wrap"><table class="cloud-table roster">${rosterHead()}<tbody>${rows}</tbody></table></div>`,
  );
}

/** 把文字複製到剪貼簿；不支援 Clipboard API 時退回 execCommand。 */
export async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    /* 退回下面的作法 */
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.append(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  } catch {
    return false;
  }
}

/** 班級代碼旁的「複製」按鈕：按下後短暫顯示「已複製」。 */
export function copyCodeBtn(code: string): HTMLButtonElement {
  const label = bilingual('複製', 'Copy');
  const b = button('btn small copy-code-btn', esc(label), () => {
    void copyText(code).then((ok) => {
      b.textContent = ok ? bilingual('已複製', 'Copied') : bilingual('複製失敗', 'Copy failed');
      b.classList.toggle('copied', ok);
      window.setTimeout(() => {
        b.textContent = label;
        b.classList.remove('copied');
      }, 1600);
    });
  });
  b.title = bilingual(`複製班級代碼 ${code}`, `Copy class code ${code}`);
  return b;
}

/** 雲端對話框，三個獨立入口：帳號（右上角，登入／註冊／同步）、排行榜、班級（學生加入、導師看全班進度）。 */
import { bilingual } from '../i18n/copy';
import { tLevelTitle } from '../i18n/levels-en';
import { levelById, levelLabel, trackOf, TRACKS, type TrackId } from '../game/levels';
import { CloudError } from '../cloud/api';
import { NAME_MAX, trackTotals } from '../cloud/model';
import { cloud, type BoardRow, type ClassInfo, type StudentRow } from '../cloud/service';
import { button, el, esc } from './dom';
import { ICONS } from './art';

export type CloudTab = 'account' | 'board' | 'class';

/** 多久沒動靜就提醒導師關心（毫秒） */
const IDLE_MS = 3 * 24 * 3600 * 1000;

export function cloudLabel(tab: CloudTab): string {
  if (tab === 'board') return bilingual('排行榜', 'Leaderboard');
  if (tab === 'class') return bilingual('班級', 'Classes');
  return cloud.signedIn ? bilingual('我的帳號', 'My account') : bilingual('登入', 'Sign in');
}

export function errorText(e: unknown): string {
  const code = e instanceof CloudError ? e.code : '';
  const map: Record<string, [string, string]> = {
    NETWORK: ['連不上雲端，請確認網路後再試。', 'Cannot reach the cloud. Check your connection.'],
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
    USER_DISABLED: ['這個帳號已停用。', 'This account is disabled.'],
    OPERATION_NOT_ALLOWED: ['雲端尚未開啟電子郵件登入（Firebase Authentication）。', 'Email sign-in is not enabled in Firebase Authentication.'],
    PERMISSION_DENIED: ['沒有權限，請重新登入；若持續發生，請確認已部署 firestore.rules。', 'Permission denied. Sign in again, or check that firestore.rules is deployed.'],
    NOT_SIGNED_IN: ['請先登入。', 'Please sign in first.'],
    BAD_NAME: [`名稱需要 1～${NAME_MAX} 個字。`, `Names must be 1–${NAME_MAX} characters.`],
    BAD_CODE: ['班級代碼是 6 個英文字母或數字。', 'Class codes are 6 letters or digits.'],
    CLASS_NOT_FOUND: ['找不到這個班級，請向導師確認代碼。', 'No class with that code. Check with your mentor.'],
    CODE_EXHAUSTED: ['建立班級失敗，請再試一次。', 'Could not create the class. Please try again.'],
  };
  const m = map[code];
  if (m) return bilingual(m[0], m[1]);
  return bilingual(`發生錯誤（${code || String(e)}），請稍後再試。`, `Something went wrong (${code || String(e)}). Try again later.`);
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
}

export class CloudView {
  readonly root = el('div', 'modal cloud-modal');
  private tab: CloudTab;
  /** 從排行榜／班級點「登入」時記住原本的頁面，登入成功後回去 */
  private returnTab: CloudTab | null = null;
  private busy = false;
  private msg: { text: string; kind: 'ok' | 'err' } | null = null;
  private authMode: 'login' | 'register' = 'login';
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
    inp.disabled = this.busy;
    inp.addEventListener('input', () => {
      this.form[f.name] = inp.value;
    });
    label.append(inp);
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
    if (cloud.signedIn) {
      const s = cloud.session!;
      const state =
        cloud.syncState === 'syncing'
          ? bilingual('同步中…', 'Syncing…')
          : cloud.syncState === 'error'
            ? errorText(new CloudError(cloud.lastError))
            : cloud.lastSync
              ? bilingual(`已同步（${timeAgo(cloud.lastSync)}）`, `Synced (${timeAgo(cloud.lastSync)})`)
              : '—';
      box.append(
        el(
          'dl',
          'cloud-profile',
          `<dt>${esc(bilingual('名稱', 'Name'))}</dt><dd>${esc(cloud.name)}</dd>` +
            `<dt>${esc(bilingual('電子郵件', 'Email'))}</dt><dd>${esc(s.email)}</dd>` +
            `<dt>${esc(bilingual('雲端存檔', 'Cloud save'))}</dt><dd class="sync-${cloud.syncState}">${esc(state)}</dd>`,
        ),
        el('p', 'cloud-note', esc(bilingual('過關後會自動上傳進度。換電腦時登入同一個帳號，進度會合併，每關保留較好的成績。', 'Progress uploads after each clear. Sign in on another device to merge progress; the best result per level is kept.'))),
      );
      const actions = el('div', 'cloud-actions');
      actions.append(
        this.act(bilingual('立即同步', 'Sync now'), () => void this.run(async () => { await cloud.sync(); if (cloud.syncState === 'error') throw new CloudError(cloud.lastError); return bilingual('同步完成。', 'Synced.'); }), 'btn primary'),
        this.act(bilingual('登出', 'Sign out'), () => {
          cloud.logout();
          this.joined = this.mine = this.students = null;
          this.selected = null;
          this.msg = { text: bilingual('已登出。本機進度仍保留。', 'Signed out. Local progress is kept.'), kind: 'ok' };
          this.render();
        }),
      );
      box.append(actions);
      if (!this.form.rename) this.form.rename = cloud.name;
      box.append(
        this.formEl(
          () => void this.run(async () => { await cloud.rename(this.form.rename); return bilingual('名稱已更新。', 'Name updated.'); }),
          this.input({ label: bilingual('排行榜與班級顯示的名稱', 'Name shown on leaderboard and classes'), name: 'rename', value: this.form.rename, max: NAME_MAX }),
          this.submit(bilingual('改名稱', 'Rename'), false),
        ),
      );
      return;
    }

    const reg = this.authMode === 'register';
    const switcher = el('div', 'cloud-seg');
    switcher.append(
      this.act(bilingual('登入', 'Sign in'), () => { this.authMode = 'login'; this.msg = null; this.render(); }, `btn${reg ? '' : ' on'}`),
      this.act(bilingual('註冊', 'Register'), () => { this.authMode = 'register'; this.msg = null; this.render(); }, `btn${reg ? ' on' : ''}`),
    );
    box.append(el('p', 'cloud-note', esc(bilingual('登入後可以雲端存檔、上排行榜，並加入導師的班級。不登入也能照常玩。', 'Sign in to save to the cloud, join the leaderboard and your mentor’s class. You can still play without an account.'))));
    const google = this.act(
      bilingual('使用 Google 登入', 'Sign in with Google'),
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
    box.append(google, el('div', 'cloud-or', `<span>${esc(bilingual('或使用電子郵件', 'or use email'))}</span>`), switcher);
    const fields: HTMLElement[] = [];
    if (reg) fields.push(this.input({ label: bilingual('顯示名稱（排行榜、班級看得到）', 'Display name (shown to others)'), name: 'name', value: this.form.name, max: NAME_MAX, autocomplete: 'nickname' }));
    fields.push(
      this.input({ label: bilingual('電子郵件', 'Email'), name: 'email', type: 'email', value: this.form.email, autocomplete: 'email' }),
      this.input({ label: bilingual('密碼（至少 6 個字元）', 'Password (6+ characters)'), name: 'password', type: 'password', value: this.form.password, autocomplete: reg ? 'new-password' : 'current-password' }),
      this.submit(reg ? bilingual('建立帳號', 'Create account') : bilingual('登入', 'Sign in')),
    );
    box.append(
      this.formEl(
        () =>
          void this.run(async () => {
            if (reg) await cloud.register(this.form.name, this.form.email, this.form.password);
            else await cloud.login(this.form.email, this.form.password);
            this.form.password = '';
            this.form.rename = cloud.name;
            this.afterSignIn();
            return bilingual(`歡迎，${cloud.name}！進度已同步。`, `Welcome, ${cloud.name}! Progress synced.`);
          }),
        ...fields,
      ),
    );
    if (!reg) {
      box.append(
        this.act(
          bilingual('忘記密碼？寄重設信', 'Forgot password? Send reset email'),
          () =>
            void this.run(async () => {
              await cloud.resetPassword(this.form.email);
              return bilingual('如果這個電子郵件有註冊，重設信已寄出。', 'If that email is registered, a reset link has been sent.');
            }),
          'btn link-btn',
        ),
      );
    }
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
      box.append(el('p', 'cloud-note', esc(this.busy ? bilingual('讀取中…', 'Loading…') : '—')));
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
        `<table class="cloud-table"><thead><tr><th>#</th><th>${esc(bilingual('玩家', 'Player'))}</th><th>${esc(bilingual('星數', 'Stars'))}</th><th>${esc(bilingual('過關', 'Cleared'))}</th><th>UNIX</th><th>Bash</th><th>Git</th></tr></thead><tbody>${rows}</tbody></table>`,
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
      box.append(el('p', 'cloud-note', esc(bilingual('讀取中…', 'Loading…'))));
      return;
    }

    // 學生：加入班級
    const student = el('section', 'cloud-section', `<h3>${esc(bilingual('我加入的班級', 'My classes'))}</h3>`);
    if (this.joined?.length) {
      const ul = el('ul', 'cloud-list');
      for (const c of this.joined) {
        const li = el('li', '', `<span><strong>${esc(c.name)}</strong> <span class="dim">${esc(bilingual(`導師 ${c.mentorName}`, `Mentor ${c.mentorName}`))} · <code>${esc(c.code)}</code></span></span>`);
        li.append(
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
    head.append(this.act(bilingual('重新整理', 'Refresh'), () => void this.openClass(cls.code), 'btn small'));
    box.append(head);
    const list = this.students;
    if (!list) {
      box.append(el('p', 'cloud-note', esc(bilingual('讀取中…', 'Loading…'))));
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
        `<div><b>${list.length}</b><span>${esc(bilingual('學生', 'Students'))}</span></div><div><b>${avg}%</b><span>${esc(bilingual('平均完成率', 'Avg. completion'))}</span></div><div><b>${active}</b><span>${esc(bilingual('3 天內有進度', 'Active in 3 days'))}</span></div>`,
      ),
    );
    const sorted = [...list].sort((a, b) => b.cleared - a.cleared || b.stars - a.stars);
    const table = el('table', 'cloud-table roster');
    table.innerHTML = `<thead><tr><th>${esc(bilingual('學生', 'Student'))}</th>${(['unix', 'bash', 'git'] as TrackId[]).map((t) => `<th>${esc(trackName(t))}</th>`).join('')}<th>${esc(bilingual('星數', 'Stars'))}</th><th>${esc(bilingual('目前關卡', 'Current level'))}</th><th>${esc(bilingual('最後進度', 'Last update'))}</th><th></th></tr></thead>`;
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

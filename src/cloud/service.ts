/**
 * 雲端服務：登入狀態、進度同步、排行榜、班級（導生）。
 *
 * Firestore 資料結構（權限見 firestore.rules）：
 *   users/{uid}                      自己的名稱、完整進度、加入的班級代碼（只有本人能讀寫）
 *   users/{uid}/extra/main           其他所有存檔（勳章、星塵幣、試煉工坊、已學指令…，見 extra.ts；只有本人能讀寫）
 *   leaderboard/{uid}                名稱、星數、過關數、各路線過關數（大家都能讀，本人寫）
 *   classes/{code}                   班級名稱、導師 uid 與名稱（登入者可讀，導師建立）
 *   classes/{code}/students/{uid}    學生進度摘要（學生本人寫，導師與本人可讀，導師可移除）
 */
import { loadProgress, type Progress } from '../game/game';
import { load, onSave, remove, save } from '../game/storage';
import * as api from './api';
import { classifyCloudError, CloudError, type CloudErrorKind, type Doc, type Session } from './api';
import { cloudEnabled } from './config';
import { EXTRA_KEYS, META_KEY, mergeExtra, parseBlob, serializeBlob } from './extra';
import { extraIO } from './extra-io';
import { googleSignIn, type GoogleResult } from './google';
import { cleanName, makeClassCode, mergeProgress, normalizeClassCode, progressFromCloud, progressToCloud, summarize } from './model';

const SESSION_KEY = 'cloud-session';
/** 其他存檔（非進度）變動後，等這麼久再上傳 */
const EXTRA_PUSH_DELAY = 4000;

export type SyncState = 'idle' | 'syncing' | 'ok' | 'error';

export interface BoardRow {
  uid: string;
  name: string;
  stars: number;
  cleared: number;
  unix: number;
  bash: number;
  git: number;
  updatedAt: number;
}

export interface ClassInfo {
  code: string;
  name: string;
  mentorUid: string;
  mentorName: string;
  createdAt: number;
}

export interface StudentRow extends BoardRow {
  current: string;
  progress: Progress;
}

const num = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
const str = (v: unknown): string => (typeof v === 'string' ? v : '');

function toBoardRow(d: Doc): BoardRow {
  return {
    uid: d.id,
    name: str(d.data.name) || '?',
    stars: num(d.data.stars),
    cleared: num(d.data.cleared),
    unix: num(d.data.unix),
    bash: num(d.data.bash),
    git: num(d.data.git),
    updatedAt: num(d.data.updatedAt),
  };
}

function toClass(d: Doc): ClassInfo {
  return { code: d.id, name: str(d.data.name), mentorUid: str(d.data.mentorUid), mentorName: str(d.data.mentorName), createdAt: num(d.data.createdAt) };
}

function sameProgress(a: Progress, b: Progress): boolean {
  const ka = Object.keys(a.completed);
  if (ka.length !== Object.keys(b.completed).length) return false;
  return ka.every((k) => {
    const x = a.completed[k];
    const y = b.completed[k];
    return y && x.stars === y.stars && x.commands === y.commands;
  });
}

function isSession(v: unknown): v is Session {
  if (!v || typeof v !== 'object') return false;
  const s = v as Record<string, unknown>;
  return typeof s.uid === 'string' && typeof s.refreshToken === 'string' && typeof s.idToken === 'string' && typeof s.expiresAt === 'number';
}

export class CloudService {
  session: Session | null = null;
  name = '';
  classes: string[] = [];
  syncState: SyncState = 'idle';
  lastSync = 0;
  lastError = '';
  lastErrorKind: CloudErrorKind | null = null;
  /** 發生權杖失效、權限拒絕或離線錯誤時暫停自動背景上傳，避免重試循環；使用者手動同步或重新登入後恢復。 */
  autoSyncPaused = false;
  /** 權杖到期／撤銷時暫存帳號信箱，方便重新登入表單預填（不存密碼或權杖）。 */
  lastEmail = '';
  private listeners = new Set<() => void>();
  private applyProgress: ((p: Progress) => void) | null = null;
  private pushTimer: ReturnType<typeof setTimeout> | null = null;
  private extraTimer: ReturnType<typeof setTimeout> | null = null;
  /** 雲端的其他存檔合併回本機後通知畫面（參數是被改動的鍵） */
  private applyExtra: ((keys: string[]) => void) | null = null;
  /** 最近一次「其他存檔」同步失敗的原因（例如雲端規則還沒更新）；不影響進度同步 */
  extraError = '';
  private refreshInFlight: Promise<Session> | null = null;
  private started = false;
  /** 雲端還沒有名稱時用的預設名稱（Google 帳號名稱） */
  private suggestedName = '';

  get signedIn(): boolean {
    return this.session !== null;
  }

  subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private emit(): void {
    for (const fn of this.listeners) fn();
  }

  /** 啟動：恢復上次登入，並在進度存檔時自動上傳。applyProgress：雲端進度合併回本機時通知遊戲。 */
  start(applyProgress: (p: Progress) => void, applyExtra?: (keys: string[]) => void): void {
    if (!cloudEnabled || this.started) return;
    this.started = true;
    this.applyProgress = applyProgress;
    this.applyExtra = applyExtra ?? null;
    onSave((key) => {
      if (!this.session || this.autoSyncPaused) return;
      if (key === 'progress') this.schedulePush();
      else if (EXTRA_KEYS.includes(key)) this.scheduleExtraPush();
    });
    const saved = load<unknown>(SESSION_KEY, null);
    if (isSession(saved)) {
      this.session = saved;
      this.name = str(load<unknown>('cloud-name', ''));
      void this.sync();
    }
  }

  private persistSession(): void {
    if (this.session) save(SESSION_KEY, this.session);
    save('cloud-name', this.name);
  }

  /** 清除目前的錯誤提示狀態（使用者選擇暫時離線遊玩時呼叫）；不會更動本機存檔。 */
  clearError(): void {
    this.lastError = '';
    this.lastErrorKind = null;
    if (this.syncState === 'error') this.syncState = this.session ? 'idle' : 'idle';
    this.emit();
  }

  /**
   * 權杖到期或遭撤銷時安全結束登入狀態：
   * - 只清除雲端登入階段，絕不動本機進度（progress / snapshot）
   * - 保留 lastError、lastErrorKind 與 lastEmail，讓 UI 顯示明確復原指引
   * - 暫停自動背景同步，避免任何重試循環
   */
  private expireSession(code: string, kind: CloudErrorKind): void {
    if (this.pushTimer) clearTimeout(this.pushTimer);
    this.pushTimer = null;
    if (this.extraTimer) clearTimeout(this.extraTimer);
    this.extraTimer = null;
    this.refreshInFlight = null;
    if (this.session?.email) this.lastEmail = this.session.email;
    this.session = null;
    this.name = '';
    this.suggestedName = '';
    this.classes = [];
    this.lastSync = 0;
    this.autoSyncPaused = true;
    this.lastError = code;
    this.lastErrorKind = kind;
    this.syncState = 'error';
    remove(SESSION_KEY);
    remove('cloud-name');
    this.emit();
  }

  private async token(forceRefresh = false): Promise<string> {
    if (!this.session) throw new CloudError('NOT_SIGNED_IN');
    if (forceRefresh || this.session.expiresAt - 60_000 < Date.now()) {
      const target = this.session;
      try {
        if (!this.refreshInFlight) {
          this.refreshInFlight = api.refreshSession(target).finally(() => {
            this.refreshInFlight = null;
          });
        }
        const refreshed = await this.refreshInFlight;
        if (this.session && this.session.uid === refreshed.uid) {
          this.session = refreshed;
          this.persistSession();
        }
      } catch (e) {
        const kind = classifyCloudError(e);
        const code = e instanceof CloudError ? e.code : String(e);
        if (kind === 'expired' || kind === 'revoked') {
          this.expireSession(code, kind);
        } else if (kind === 'offline') {
          this.autoSyncPaused = true;
          this.lastError = code;
          this.lastErrorKind = kind;
        }
        throw e;
      }
    }
    return this.session.idToken;
  }

  /**
   * 帶權杖執行雲端請求：若伺服器回應 UNAUTHENTICATED / TOKEN_EXPIRED，最多強制換新權杖重試 1 次，
   * 絕不進入重試循環；換新或重試仍失敗時安全登出並保留本機存檔。
   */
  private async withToken<T>(op: (token: string) => Promise<T>): Promise<T> {
    const tok = await this.token(false);
    try {
      return await op(tok);
    } catch (e) {
      const kind = classifyCloudError(e);
      if (kind === 'expired' && this.session) {
        const fresh = await this.token(true);
        try {
          return await op(fresh);
        } catch (retryErr) {
          const retryKind = classifyCloudError(retryErr);
          const retryCode = retryErr instanceof CloudError ? retryErr.code : String(retryErr);
          if (retryKind === 'expired' || retryKind === 'revoked') {
            this.expireSession(retryCode, retryKind);
          }
          throw retryErr;
        }
      }
      if (kind === 'revoked') {
        const code = e instanceof CloudError ? e.code : String(e);
        this.expireSession(code, kind);
      } else if (kind === 'permission' || kind === 'offline') {
        this.autoSyncPaused = true;
      }
      throw e;
    }
  }

  private resetRecoveryOnSignIn(): void {
    this.autoSyncPaused = false;
    this.lastError = '';
    this.lastErrorKind = null;
    if (this.session?.email) this.lastEmail = this.session.email;
  }

  async register(name: string, email: string, password: string): Promise<void> {
    const n = cleanName(name);
    if (!n) throw new CloudError('BAD_NAME');
    this.session = await api.signUp(email.trim(), password);
    this.name = n;
    this.classes = [];
    this.resetRecoveryOnSignIn();
    this.persistSession();
    this.emit();
    await this.sync();
  }

  async login(email: string, password: string): Promise<void> {
    this.session = await api.signIn(email.trim(), password);
    this.resetRecoveryOnSignIn();
    this.persistSession();
    this.emit();
    await this.sync();
  }

  /** Google 登入（彈出視窗）。第一次登入時用 Google 帳號名稱當顯示名稱。signIn 可換掉（測試用）。 */
  async loginWithGoogle(signIn: () => Promise<GoogleResult> = googleSignIn): Promise<void> {
    const { session, displayName } = await signIn();
    this.session = session;
    this.name = '';
    this.suggestedName = cleanName(displayName) ?? '';
    this.resetRecoveryOnSignIn();
    this.persistSession();
    this.emit();
    await this.sync();
  }

  resetPassword(email: string): Promise<void> {
    return api.sendPasswordReset(email.trim());
  }

  /** 手動登出前把本機進度上傳一次，避免清除本機紀錄時遺失還沒同步的成績。回傳是否成功（沒登入視為成功）。 */
  async flushBeforeSignOut(): Promise<boolean> {
    if (!this.session) return true;
    await this.push();
    return this.session !== null && this.syncState !== 'error';
  }

  logout(keepEmail = false): void {
    if (this.pushTimer) clearTimeout(this.pushTimer);
    this.pushTimer = null;
    if (this.extraTimer) clearTimeout(this.extraTimer);
    this.extraTimer = null;
    this.refreshInFlight = null;
    if (keepEmail && this.session?.email) this.lastEmail = this.session.email;
    else if (!keepEmail) this.lastEmail = '';
    this.session = null;
    this.name = '';
    this.suggestedName = '';
    this.classes = [];
    this.syncState = 'idle';
    this.lastSync = 0;
    this.lastError = '';
    this.lastErrorKind = null;
    this.autoSyncPaused = false;
    this.extraError = '';
    remove(SESSION_KEY);
    remove('cloud-name');
    remove(META_KEY);
    this.emit();
  }

  async rename(name: string): Promise<void> {
    const n = cleanName(name);
    if (!n) throw new CloudError('BAD_NAME');
    this.name = n;
    this.persistSession();
    await this.push();
  }

  /** 下載雲端進度、和本機合併（每關取較好的成績），再上傳。換電腦登入就能接著玩。 */
  async sync(): Promise<void> {
    if (!this.session) return;
    if (this.pushTimer) {
      clearTimeout(this.pushTimer);
      this.pushTimer = null;
    }
    this.autoSyncPaused = false;
    this.setState('syncing');
    try {
      const uid = this.session.uid;
      const doc = await this.withToken((tok) => api.getDoc(tok, `users/${uid}`));
      if (!this.session) return;
      if (doc) {
        if (!this.name) this.name = str(doc.data.name);
        const cls = doc.data.classes;
        this.classes = Array.isArray(cls) ? cls.filter((c): c is string => typeof c === 'string' && normalizeClassCode(c) === c) : [];
        this.persistSession();
        const local = loadProgress();
        const merged = mergeProgress(local, progressFromCloud(doc.data.progress));
        if (!sameProgress(local, merged)) {
          save('progress', merged);
          this.applyProgress?.(merged);
        }
      }
      if (!this.name) this.name = this.suggestedName || (this.session.email.split('@')[0] || 'player').slice(0, 20);
      this.suggestedName = '';
      await this.pushNow();
    } catch (e) {
      this.fail(e);
    }
  }

  private schedulePush(): void {
    if (this.autoSyncPaused || !this.session) return;
    if (this.pushTimer) clearTimeout(this.pushTimer);
    this.pushTimer = setTimeout(() => {
      this.pushTimer = null;
      if (this.autoSyncPaused || !this.session) return;
      void this.push();
    }, 1500);
  }

  private scheduleExtraPush(): void {
    if (this.autoSyncPaused || !this.session) return;
    if (this.extraTimer) clearTimeout(this.extraTimer);
    this.extraTimer = setTimeout(() => {
      this.extraTimer = null;
      if (this.autoSyncPaused || !this.session) return;
      void this.syncExtra();
    }, EXTRA_PUSH_DELAY);
  }

  /**
   * 其他所有存檔（勳章、星塵幣、試煉工坊、已學指令、關卡快照、語言…）：下載雲端那份、和本機合併、
   * 把結果寫回本機再上傳。失敗只記在 extraError，不影響進度同步，也不會暫停自動同步
   * （例如雲端安全規則還沒更新時，進度照常同步）。
   */
  async syncExtra(): Promise<void> {
    if (!this.session) return;
    if (this.extraTimer) {
      clearTimeout(this.extraTimer);
      this.extraTimer = null;
    }
    const path = `users/${this.session.uid}/extra/main`;
    try {
      const tok = await this.token(false);
      const doc = await api.getDoc(tok, path);
      if (!this.session) return;
      const remoteRaw = typeof doc?.data.blob === 'string' ? doc.data.blob : '';
      const { blob, applied } = mergeExtra(parseBlob(remoteRaw), extraIO);
      if (applied.length) this.applyExtra?.(applied);
      const next = serializeBlob(blob);
      if (next !== remoteRaw) await api.setDoc(tok, path, { blob: next, updatedAt: Date.now() });
      this.extraError = '';
    } catch (e) {
      this.extraError = e instanceof CloudError ? e.code : String(e);
    }
  }

  async push(): Promise<void> {
    if (!this.session) return;
    this.autoSyncPaused = false;
    this.setState('syncing');
    try {
      await this.pushNow();
    } catch (e) {
      this.fail(e);
    }
  }

  /** joining：正在加入的班級代碼（只有它可以新建學生文件） */
  private async pushNow(joining?: string): Promise<void> {
    if (!this.session) throw new CloudError('NOT_SIGNED_IN');
    const uid = this.session.uid;
    const progress = loadProgress();
    const sum = summarize(progress);
    const now = Date.now();
    const board = { name: this.name, stars: sum.stars, cleared: sum.cleared, unix: sum.tracks.unix, bash: sum.tracks.bash, git: sum.tracks.git, updatedAt: now };
    const cloudProgress = progressToCloud(progress);
    const current = str(load<{ levelId?: unknown } | null>('snapshot', null)?.levelId);
    // 班級若被導師移除（NOT_FOUND），就從自己的清單拿掉；權限／認證／離線錯誤必須往外拋出
    const kept: string[] = [];
    for (const code of this.classes) {
      try {
        await this.withToken((tok) =>
          api.setDoc(tok, `classes/${code}/students/${uid}`, { ...board, current, progress: cloudProgress }, code === joining ? undefined : 'existing'),
        );
        kept.push(code);
      } catch (e) {
        if (e instanceof CloudError && (e.code === 'NOT_FOUND' || e.code === 'HTTP_404')) continue;
        throw e;
      }
    }
    this.classes = kept;
    await this.withToken((tok) => api.setDoc(tok, `users/${uid}`, { name: this.name, classes: kept, progress: cloudProgress, updatedAt: now }));
    await this.withToken((tok) => api.setDoc(tok, `leaderboard/${uid}`, board));
    await this.syncExtra();
    this.lastSync = now;
    this.lastError = '';
    this.lastErrorKind = null;
    this.autoSyncPaused = false;
    this.setState('ok');
  }

  private setState(s: SyncState): void {
    this.syncState = s;
    this.emit();
  }

  private fail(e: unknown): void {
    const code = e instanceof CloudError ? e.code : String(e);
    const kind = classifyCloudError(e);
    this.lastError = code;
    this.lastErrorKind = kind;
    if (kind === 'expired' || kind === 'revoked' || kind === 'permission' || kind === 'offline') {
      this.autoSyncPaused = true;
      if (this.pushTimer) {
        clearTimeout(this.pushTimer);
        this.pushTimer = null;
      }
    }
    this.setState('error');
  }

  // ---- 排行榜 ----

  async leaderboard(limit = 50): Promise<BoardRow[]> {
    const docs = this.session
      ? await this.withToken((tok) => api.runQuery(tok, { collection: 'leaderboard', orderBy: ['stars', 'DESCENDING'], limit }))
      : await api.runQuery(null, { collection: 'leaderboard', orderBy: ['stars', 'DESCENDING'], limit });
    return docs.map(toBoardRow).sort((a, b) => b.stars - a.stars || b.cleared - a.cleared || a.updatedAt - b.updatedAt);
  }

  // ---- 班級：學生 ----

  async joinClass(input: string): Promise<ClassInfo> {
    const code = normalizeClassCode(input);
    if (!code) throw new CloudError('BAD_CODE');
    const doc = await this.withToken((tok) => api.getDoc(tok, `classes/${code}`));
    if (!doc) throw new CloudError('CLASS_NOT_FOUND');
    if (!this.classes.includes(code)) this.classes.push(code);
    await this.pushNow(code);
    if (!this.classes.includes(code)) throw new CloudError('CLASS_NOT_FOUND');
    return toClass(doc);
  }

  async leaveClass(code: string): Promise<void> {
    const uid = this.session?.uid;
    if (!uid) throw new CloudError('NOT_SIGNED_IN');
    try {
      await this.withToken((tok) => api.deleteDoc(tok, `classes/${code}/students/${uid}`));
    } catch (e) {
      if (!(e instanceof CloudError) || (e.code !== 'NOT_FOUND' && e.code !== 'HTTP_404')) throw e;
    }
    this.classes = this.classes.filter((c) => c !== code);
    await this.pushNow();
  }

  async classInfo(code: string): Promise<ClassInfo | null> {
    const doc = await this.withToken((tok) => api.getDoc(tok, `classes/${code}`));
    return doc ? toClass(doc) : null;
  }

  // ---- 班級：導師 ----

  async createClass(name: string): Promise<ClassInfo> {
    const n = cleanName(name);
    if (!n) throw new CloudError('BAD_NAME');
    for (let i = 0; i < 5; i++) {
      const code = makeClassCode();
      const info = { name: n, mentorUid: this.session?.uid ?? '', mentorName: this.name, createdAt: Date.now() };
      try {
        await this.withToken((tok) => api.setDoc(tok, `classes/${code}`, { ...info, mentorUid: this.session!.uid }, 'new'));
        return { code, ...info, mentorUid: this.session!.uid };
      } catch (e) {
        // 代碼撞到已存在的班級就換一個
        if (e instanceof CloudError && (e.code === 'ALREADY_EXISTS' || e.code === 'FAILED_PRECONDITION' || e.code === 'HTTP_409')) continue;
        throw e;
      }
    }
    throw new CloudError('CODE_EXHAUSTED');
  }

  async myClasses(): Promise<ClassInfo[]> {
    const docs = await this.withToken((tok) => api.runQuery(tok, { collection: 'classes', where: ['mentorUid', this.session!.uid] }));
    return docs.map(toClass).sort((a, b) => b.createdAt - a.createdAt);
  }

  async classStudents(code: string): Promise<StudentRow[]> {
    const docs = await this.withToken((tok) => api.listDocs(tok, `classes/${code}/students`));
    return docs.map((d) => ({ ...toBoardRow(d), current: str(d.data.current), progress: progressFromCloud(d.data.progress) }));
  }

  async removeStudent(code: string, uid: string): Promise<void> {
    await this.withToken((tok) => api.deleteDoc(tok, `classes/${code}/students/${uid}`));
  }
}

export const cloud = new CloudService();

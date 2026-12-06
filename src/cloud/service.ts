/**
 * 雲端服務：登入狀態、進度同步、排行榜、班級（導生）。
 *
 * Firestore 資料結構（權限見 firestore.rules）：
 *   users/{uid}                      自己的名稱、完整進度、加入的班級代碼（只有本人能讀寫）
 *   leaderboard/{uid}                名稱、星數、過關數、各路線過關數（大家都能讀，本人寫）
 *   classes/{code}                   班級名稱、導師 uid 與名稱（登入者可讀，導師建立）
 *   classes/{code}/students/{uid}    學生進度摘要（學生本人寫，導師與本人可讀，導師可移除）
 */
import { loadProgress, type Progress } from '../game/game';
import { load, onSave, remove, save } from '../game/storage';
import * as api from './api';
import { CloudError, type Doc, type Session } from './api';
import { cloudEnabled } from './config';
import { googleSignIn, type GoogleResult } from './google';
import { cleanName, makeClassCode, mergeProgress, normalizeClassCode, progressFromCloud, progressToCloud, summarize } from './model';

const SESSION_KEY = 'cloud-session';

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
  private listeners = new Set<() => void>();
  private applyProgress: ((p: Progress) => void) | null = null;
  private pushTimer: ReturnType<typeof setTimeout> | null = null;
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
  start(applyProgress: (p: Progress) => void): void {
    if (!cloudEnabled || this.started) return;
    this.started = true;
    this.applyProgress = applyProgress;
    onSave((key) => {
      if (key === 'progress' && this.session) this.schedulePush();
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

  private async token(): Promise<string> {
    if (!this.session) throw new CloudError('NOT_SIGNED_IN');
    if (this.session.expiresAt - 60_000 < Date.now()) {
      try {
        this.session = await api.refreshSession(this.session);
        this.persistSession();
      } catch (e) {
        // 權杖被撤銷或帳號被刪：登出；網路問題則保留登入，下次再試
        if (e instanceof CloudError && e.code !== 'NETWORK') this.logout();
        throw e;
      }
    }
    return this.session.idToken;
  }

  async register(name: string, email: string, password: string): Promise<void> {
    const n = cleanName(name);
    if (!n) throw new CloudError('BAD_NAME');
    this.session = await api.signUp(email.trim(), password);
    this.name = n;
    this.classes = [];
    this.persistSession();
    this.emit();
    await this.sync();
  }

  async login(email: string, password: string): Promise<void> {
    this.session = await api.signIn(email.trim(), password);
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
    this.persistSession();
    this.emit();
    await this.sync();
  }

  resetPassword(email: string): Promise<void> {
    return api.sendPasswordReset(email.trim());
  }

  logout(): void {
    if (this.pushTimer) clearTimeout(this.pushTimer);
    this.pushTimer = null;
    this.session = null;
    this.name = '';
    this.suggestedName = '';
    this.classes = [];
    this.syncState = 'idle';
    this.lastSync = 0;
    remove(SESSION_KEY);
    remove('cloud-name');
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
    this.setState('syncing');
    try {
      const token = await this.token();
      const doc = await api.getDoc(token, `users/${this.session.uid}`);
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
    if (this.pushTimer) clearTimeout(this.pushTimer);
    this.pushTimer = setTimeout(() => {
      this.pushTimer = null;
      void this.push();
    }, 1500);
  }

  async push(): Promise<void> {
    if (!this.session) return;
    this.setState('syncing');
    try {
      await this.pushNow();
    } catch (e) {
      this.fail(e);
    }
  }

  /** joining：正在加入的班級代碼（只有它可以新建學生文件） */
  private async pushNow(joining?: string): Promise<void> {
    const token = await this.token();
    const uid = this.session!.uid;
    const progress = loadProgress();
    const sum = summarize(progress);
    const now = Date.now();
    const board = { name: this.name, stars: sum.stars, cleared: sum.cleared, unix: sum.tracks.unix, bash: sum.tracks.bash, git: sum.tracks.git, updatedAt: now };
    const cloudProgress = progressToCloud(progress);
    const current = str(load<{ levelId?: unknown } | null>('snapshot', null)?.levelId);
    // 班級若被導師移除或代碼失效，就從自己的清單拿掉
    const kept: string[] = [];
    for (const code of this.classes) {
      try {
        // 只有剛加入的班級可以建立學生文件；其他班級只更新已存在的文件，
        // 導師移除學生（刪掉文件）後這裡會 NOT_FOUND，班級就從清單拿掉，不會自己又加回去。
        await api.setDoc(token, `classes/${code}/students/${uid}`, { ...board, current, progress: cloudProgress }, code === joining ? undefined : 'existing');
        kept.push(code);
      } catch (e) {
        if (!(e instanceof CloudError) || e.code === 'NETWORK') throw e;
      }
    }
    this.classes = kept;
    await api.setDoc(token, `users/${uid}`, { name: this.name, classes: kept, progress: cloudProgress, updatedAt: now });
    await api.setDoc(token, `leaderboard/${uid}`, board);
    this.lastSync = now;
    this.lastError = '';
    this.setState('ok');
  }

  private setState(s: SyncState): void {
    this.syncState = s;
    this.emit();
  }

  private fail(e: unknown): void {
    this.lastError = e instanceof CloudError ? e.code : String(e);
    this.setState('error');
  }

  // ---- 排行榜 ----

  async leaderboard(limit = 50): Promise<BoardRow[]> {
    const token = this.session ? await this.token() : null;
    const docs = await api.runQuery(token, { collection: 'leaderboard', orderBy: ['stars', 'DESCENDING'], limit });
    return docs.map(toBoardRow).sort((a, b) => b.stars - a.stars || b.cleared - a.cleared || a.updatedAt - b.updatedAt);
  }

  // ---- 班級：學生 ----

  async joinClass(input: string): Promise<ClassInfo> {
    const code = normalizeClassCode(input);
    if (!code) throw new CloudError('BAD_CODE');
    const token = await this.token();
    const doc = await api.getDoc(token, `classes/${code}`);
    if (!doc) throw new CloudError('CLASS_NOT_FOUND');
    if (!this.classes.includes(code)) this.classes.push(code);
    await this.pushNow(code);
    if (!this.classes.includes(code)) throw new CloudError('CLASS_NOT_FOUND');
    return toClass(doc);
  }

  async leaveClass(code: string): Promise<void> {
    const token = await this.token();
    try {
      await api.deleteDoc(token, `classes/${code}/students/${this.session!.uid}`);
    } catch (e) {
      if (!(e instanceof CloudError) || e.code === 'NETWORK') throw e;
    }
    this.classes = this.classes.filter((c) => c !== code);
    await this.pushNow();
  }

  async classInfo(code: string): Promise<ClassInfo | null> {
    const doc = await api.getDoc(await this.token(), `classes/${code}`);
    return doc ? toClass(doc) : null;
  }

  // ---- 班級：導師 ----

  async createClass(name: string): Promise<ClassInfo> {
    const n = cleanName(name);
    if (!n) throw new CloudError('BAD_NAME');
    const token = await this.token();
    for (let i = 0; i < 5; i++) {
      const code = makeClassCode();
      const info = { name: n, mentorUid: this.session!.uid, mentorName: this.name, createdAt: Date.now() };
      try {
        await api.setDoc(token, `classes/${code}`, info, 'new');
        return { code, ...info };
      } catch (e) {
        // 代碼撞到已存在的班級就換一個
        if (e instanceof CloudError && (e.code === 'ALREADY_EXISTS' || e.code === 'FAILED_PRECONDITION' || e.code === 'HTTP_409')) continue;
        throw e;
      }
    }
    throw new CloudError('CODE_EXHAUSTED');
  }

  async myClasses(): Promise<ClassInfo[]> {
    const docs = await api.runQuery(await this.token(), { collection: 'classes', where: ['mentorUid', this.session!.uid] });
    return docs.map(toClass).sort((a, b) => b.createdAt - a.createdAt);
  }

  async classStudents(code: string): Promise<StudentRow[]> {
    const docs = await api.listDocs(await this.token(), `classes/${code}/students`);
    return docs.map((d) => ({ ...toBoardRow(d), current: str(d.data.current), progress: progressFromCloud(d.data.progress) }));
  }

  async removeStudent(code: string, uid: string): Promise<void> {
    await api.deleteDoc(await this.token(), `classes/${code}/students/${uid}`);
  }
}

export const cloud = new CloudService();

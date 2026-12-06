/** 登出清除本機紀錄、手動重新開始進度：清掉哪些、保留哪些，以及雲端歸零失敗時整個還原。 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { setFetch } from '../src/cloud/api';
import { cloud } from '../src/cloud/service';
import { clearLocalRecords, restoreLocalRecords } from '../src/game/local-reset';
import { clearAll, load, restoreAll, save } from '../src/game/storage';
import { LEVELS } from '../src/game/levels';
import { restartProgress, signOutAndClear, type ResetDeps } from '../src/ui/local-reset-actions';

const L1 = LEVELS[0].id;
const PROGRESS = { completed: { [L1]: { stars: 3, commands: 4 } } };
const SESSION = { uid: 'uid-a', email: 'a@example.test', idToken: 't', refreshToken: 'r', expiresAt: Date.now() + 3_600_000 };

function seed(): void {
  save('progress', PROGRESS);
  save('snapshot', { levelId: L1 });
  save('dockLayout.v2', { w: 1 });
  save('cloud-session', SESSION);
  save('cloud-name', '小明');
}

function deps(answer = true): ResetDeps & { calls: string[] } {
  const calls: string[] = [];
  return {
    calls,
    confirm: (m) => (calls.push(`confirm:${m}`), answer),
    notify: (m) => void calls.push(`notify:${m}`),
    reload: () => void calls.push('reload'),
  };
}

/** 假 Firestore：記下寫入的文件；fail=true 時模擬離線 */
function fakeServer(fail = false) {
  const writes = new Map<string, unknown>();
  const fetcher = async (input: string | URL, init?: RequestInit): Promise<Response> => {
    if (fail) throw new TypeError('Failed to fetch');
    const url = new URL(String(input));
    const path = decodeURIComponent(url.pathname.split('/documents/')[1] ?? '');
    if (init?.method === 'PATCH') writes.set(path, JSON.parse(String(init.body)).fields);
    return new Response(JSON.stringify({ name: path, fields: {} }), { status: 200, headers: { 'Content-Type': 'application/json' } });
  };
  return { writes, fetcher };
}

afterEach(() => {
  setFetch(null);
  cloud.logout();
  clearAll();
  vi.restoreAllMocks();
});

describe('storage.clearAll / restoreAll', () => {
  it('刪掉所有存檔但保留 keep 裡的鍵，還原後內容一致', () => {
    seed();
    const backup = clearAll(['dockLayout.v2']);
    expect(load('progress', null)).toBeNull();
    expect(load('snapshot', null)).toBeNull();
    expect(load('dockLayout.v2', null)).toEqual({ w: 1 });
    expect([...backup.keys()].sort()).toEqual(['cloud-name', 'cloud-session', 'progress', 'snapshot']);
    restoreAll(backup);
    expect(load('progress', null)).toEqual(PROGRESS);
  });
});

describe('clearLocalRecords', () => {
  it('預設清掉進度與登入資訊，保留面板版面', () => {
    seed();
    clearLocalRecords();
    expect(load('progress', null)).toBeNull();
    expect(load('cloud-session', null)).toBeNull();
    expect(load('dockLayout.v2', null)).toEqual({ w: 1 });
  });
  it('keepSession 時保留雲端登入資訊；可用備份還原', () => {
    seed();
    const backup = clearLocalRecords({ keepSession: true });
    expect(load('progress', null)).toBeNull();
    expect(load('cloud-session', null)).toEqual(SESSION);
    restoreLocalRecords(backup);
    expect(load('progress', null)).toEqual(PROGRESS);
  });
});

describe('重新開始進度', () => {
  it('取消時什麼都不動', async () => {
    seed();
    const d = deps(false);
    expect(await restartProgress(d)).toBe(false);
    expect(load('progress', null)).toEqual(PROGRESS);
    expect(d.calls).not.toContain('reload');
  });
  it('沒登入：清掉本機進度並重新載入', async () => {
    save('progress', PROGRESS);
    const d = deps();
    expect(await restartProgress(d)).toBe(true);
    expect(load('progress', null)).toBeNull();
    expect(d.calls.at(-1)).toBe('reload');
  });
  it('有登入：雲端進度一起歸零，仍保持登入', async () => {
    seed();
    cloud.session = { ...SESSION };
    const fb = fakeServer();
    setFetch(fb.fetcher as typeof fetch);
    const d = deps();
    expect(await restartProgress(d)).toBe(true);
    expect(d.calls[0]).toContain('雲端');
    expect(load('progress', null)).toBeNull();
    expect(load('cloud-session', null)).toEqual(SESSION);
    const user = fb.writes.get('users/uid-a') as { progress: { mapValue: { fields?: object } } };
    expect(user.progress.mapValue.fields ?? {}).toEqual({});
    expect(d.calls.at(-1)).toBe('reload');
  });
  it('有登入但雲端歸零失敗：本機紀錄整個還原、不重新載入', async () => {
    seed();
    cloud.session = { ...SESSION };
    setFetch(fakeServer(true).fetcher as typeof fetch);
    const d = deps();
    expect(await restartProgress(d)).toBe(false);
    expect(load('progress', null)).toEqual(PROGRESS);
    expect(load('snapshot', null)).toEqual({ levelId: L1 });
    expect(d.calls.some((c) => c.startsWith('notify:'))).toBe(true);
    expect(d.calls).not.toContain('reload');
  });
});

describe('登出並清除本機紀錄', () => {
  it('先上傳最新進度，再清掉本機紀錄與登入資訊', async () => {
    seed();
    cloud.session = { ...SESSION };
    const fb = fakeServer();
    setFetch(fb.fetcher as typeof fetch);
    const d = deps();
    expect(await signOutAndClear(d)).toBe(true);
    expect(fb.writes.has('users/uid-a')).toBe(true);
    expect(cloud.signedIn).toBe(false);
    expect(load('progress', null)).toBeNull();
    expect(load('cloud-session', null)).toBeNull();
    expect(load('dockLayout.v2', null)).toEqual({ w: 1 });
    expect(d.calls).toEqual(['reload']);
  });
  it('上傳失敗時先詢問；取消就不登出也不清除', async () => {
    seed();
    cloud.session = { ...SESSION };
    setFetch(fakeServer(true).fetcher as typeof fetch);
    const d = deps(false);
    expect(await signOutAndClear(d)).toBe(false);
    expect(d.calls[0]).toContain('同步失敗');
    expect(cloud.signedIn).toBe(true);
    expect(load('progress', null)).toEqual(PROGRESS);
  });
});

/** 雲端同步「其他所有存檔」：合併規則、兩台裝置來回、重新開始進度會讓別台也清掉。 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { setFetch } from '../src/cloud/api';
import { EXTRA_KEYS, combineRaw, mergeExtra, parseBlob, resolveEntry, serializeBlob, type ExtraIO, type ExtraMeta } from '../src/cloud/extra';
import { CloudService } from '../src/cloud/service';
import { decodeFields, decodeValue } from '../src/cloud/value';
import { BADGES } from '../src/game/badges';
import { clearLocalRecords } from '../src/game/local-reset';
import { clearAll, load, restoreAll, save, type StorageBackup } from '../src/game/storage';

/** 假的 Firebase：Identity Toolkit 登入＋Firestore 文件讀寫、列出、查詢（不檢查安全規則） */
function fakeFirebase() {
  const docs = new Map<string, Record<string, unknown>>();
  const users = new Map<string, string>();
  const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
  const fetcher = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const url = new URL(String(input));
    const method = init?.method ?? 'GET';
    const body = init?.body ? JSON.parse(String(init.body)) : null;
    if (url.hostname === 'identitytoolkit.googleapis.com') {
      const op = url.pathname.split(':').pop();
      const email = String(body.email);
      if (op === 'signUp') {
        if (users.has(email)) return json({ error: { code: 400, message: 'EMAIL_EXISTS', status: 'INVALID_ARGUMENT' } }, 400);
        users.set(email, String(body.password));
      } else if (op === 'signInWithPassword' && users.get(email) !== body.password) {
        return json({ error: { code: 400, message: 'INVALID_LOGIN_CREDENTIALS', status: 'INVALID_ARGUMENT' } }, 400);
      }
      return json({ localId: `uid-${email.split('@')[0]}`, email, idToken: email, refreshToken: 'r', expiresIn: '3600' });
    }
    const marker = '/documents';
    const rest = decodeURIComponent(url.pathname.slice(url.pathname.indexOf(marker) + marker.length));
    const name = (p: string) => `projects/p/databases/(default)/documents/${p}`;
    if (rest === ':runQuery') {
      const q = body.structuredQuery;
      const col = q.from[0].collectionId;
      let rows = [...docs.entries()].filter(([p]) => p.split('/').length === 2 && p.startsWith(col + '/')).map(([p, f]) => ({ p, d: decodeFields(f) }));
      if (q.where) {
        const { field, value } = q.where.fieldFilter;
        rows = rows.filter((r) => r.d[field.fieldPath] === decodeValue(value));
      }
      if (q.orderBy) {
        const f = q.orderBy[0].field.fieldPath;
        rows.sort((a, b) => Number(b.d[f]) - Number(a.d[f]));
      }
      if (q.limit) rows = rows.slice(0, q.limit);
      return json(rows.map((r) => ({ document: { name: name(r.p), fields: docs.get(r.p) } })));
    }
    const path = rest.replace(/^\//, '');
    const segs = path.split('/');
    if (method === 'GET' && segs.length % 2 === 1) {
      const list = [...docs.entries()].filter(([p]) => p.startsWith(path + '/') && p.split('/').length === segs.length + 1);
      return json({ documents: list.map(([p, f]) => ({ name: name(p), fields: f })) });
    }
    if (method === 'GET') return docs.has(path) ? json({ name: name(path), fields: docs.get(path) }) : json({ error: { code: 404, message: `Document "${name(path)}" not found.`, status: 'NOT_FOUND' } }, 404);
    if (method === 'PATCH') {
      if (url.searchParams.get('currentDocument.exists') === 'false' && docs.has(path)) return json({ error: { code: 409, message: `Document already exists: ${name(path)}`, status: 'ALREADY_EXISTS' } }, 409);
      if (url.searchParams.get('currentDocument.exists') === 'true' && !docs.has(path)) return json({ error: { code: 404, message: `No document to update: ${name(path)}`, status: 'NOT_FOUND' } }, 404);
      docs.set(path, body.fields);
      return json({ name: name(path), fields: body.fields });
    }
    if (method === 'DELETE') {
      docs.delete(path);
      return json({});
    }
    return json({ error: { status: 'UNIMPLEMENTED' } }, 501);
  };
  return { docs, fetcher };
}


const [B1, B2] = BADGES.map((b) => b.id);
const rewards = (o: Record<string, unknown>) => JSON.stringify({ coins: 0, unlocked: [], owned: [], potions: {}, flame: null, theme: null, tldrUsed: false, rewardedClear: [], rewardedThreeStar: [], noHintLevels: [], ...o });

function memoryIO(init: Record<string, string> = {}, meta: ExtraMeta = {}, now = 1000) {
  const store = new Map(Object.entries(init));
  let m = meta;
  const io: ExtraIO = {
    read: (k) => store.get(k) ?? null,
    write: (k, v) => (v === null ? store.delete(k) : void store.set(k, v)),
    loadMeta: () => m,
    saveMeta: (x) => (m = x),
    now: () => now,
  };
  return { io, store, meta: () => m };
}

afterEach(() => {
  setFetch(null);
  vi.useRealTimers();
});

describe('其他存檔的合併規則', () => {
  it('勳章與星塵幣：兩邊的勳章、已買商品、已領獎勵取聯集', () => {
    const a = rewards({ coins: 100, unlocked: [B1], rewardedClear: ['L1'] });
    const b = rewards({ coins: 40, unlocked: [B2], rewardedClear: ['L2'] });
    const m = JSON.parse(combineRaw('rewards', a, b, true)!);
    expect(m.unlocked.sort()).toEqual([B1, B2].sort());
    expect(m.rewardedClear.sort()).toEqual(['L1', 'L2']);
    expect(m.coins).toBe(40); // 星塵幣以較新的那邊為準
    expect(JSON.parse(combineRaw('rewards', a, b, false)!).coins).toBe(100);
  });
  it('已讀劇情聯集、已學指令取較多次數與較早時間、測驗取較新', () => {
    expect(JSON.parse(combineRaw('storyRead', '["a","b"]', '["b","c"]', true)!)).toEqual(['a', 'b', 'c']);
    const learned = JSON.parse(combineRaw('learned-commands', '{"ls":{"count":2,"first":50}}', '{"ls":{"count":5,"first":90},"cd":{"count":1,"first":7}}', true)!);
    expect(learned).toEqual({ ls: { count: 5, first: 50 }, cd: { count: 1, first: 7 } });
    const old = '{"at":"2026-01-01T00:00:00.000Z","correct":{"unix":1}}';
    const fresh = '{"at":"2026-02-01T00:00:00.000Z","correct":{"unix":3}}';
    expect(combineRaw('placement', old, fresh, true)).toBe(fresh);
    expect(combineRaw('placement', fresh, old, false)).toBe(fresh);
  });
  it('試煉工坊：解開的題目聯集、草稿以較新的那邊為準', () => {
    const a = JSON.stringify({ solved: { x: { solvedAt: 10, attempts: 2 } }, drafts: { y: 'old', z: 'only-a' } });
    const b = JSON.stringify({ solved: { x: { solvedAt: 5, attempts: 1 }, w: { solvedAt: 7, attempts: 1 } }, drafts: { y: 'new' } });
    expect(JSON.parse(combineRaw('bash-labs-v1', a, b, true)!)).toEqual({
      solved: { x: { solvedAt: 5, attempts: 2 }, w: { solvedAt: 7, attempts: 1 } },
      drafts: { y: 'new', z: 'only-a' },
    });
  });
  it('壞掉的 JSON 或沒有聯集規則的鍵，退回「較新的那邊勝」', () => {
    expect(combineRaw('rewards', '{壞', '{}', true)).toBeNull();
    expect(combineRaw('lastLevel', '"a"', '"b"', true)).toBeNull();
    expect(resolveEntry('lastLevel', '"a"', 5, { v: '"b"', t: 9 }, 100)).toEqual({ v: '"b"', t: 9 });
    expect(resolveEntry('lastLevel', '"a"', 9, { v: '"b"', t: 5 }, 100)).toEqual({ v: '"a"', t: 9 });
    expect(resolveEntry('lastLevel', '"a"', 9, { v: null, t: 20 }, 100)).toEqual({ v: null, t: 20 });
  });
});

describe('mergeExtra', () => {
  it('新裝置（本機沒有、從沒同步過）會把雲端的存檔全部帶下來，包含語言', () => {
    const { io, store } = memoryIO();
    const remote = parseBlob(JSON.stringify({ rewards: { v: rewards({ coins: 9 }), t: 50 }, sq_locale: { v: 'en', t: 60 }, snapshot: { v: '{"levelId":"x"}', t: 70 } }));
    const r = mergeExtra(remote, io);
    expect(store.get('sq_locale')).toBe('en');
    expect(store.get('snapshot')).toBe('{"levelId":"x"}');
    expect(r.applied.sort()).toEqual(['rewards', 'snapshot', 'sq_locale']);
  });
  it('本機這次改了的鍵版本時間 = 現在；沒改的沿用上次的時間', () => {
    const first = memoryIO({ lastLevel: '"a"' }, {}, 100);
    mergeExtra({}, first.io);
    expect(first.meta().lastLevel.t).toBe(100);
    const again = memoryIO({ lastLevel: '"a"' }, first.meta(), 500);
    mergeExtra({}, again.io);
    expect(again.meta().lastLevel.t).toBe(100);
    const changed = memoryIO({ lastLevel: '"b"' }, first.meta(), 900);
    const r = mergeExtra({}, changed.io);
    expect(r.blob.lastLevel).toEqual({ v: '"b"', t: 900 });
  });
  it('同步過的鍵在本機被清掉 → 變成「已清除」記號；從沒有過的鍵不會被寫進去', () => {
    const { io, meta } = memoryIO({ lastLevel: '"a"' }, {}, 100);
    mergeExtra({}, io);
    io.write('lastLevel', null);
    const r = mergeExtra({}, { ...io, now: () => 300 });
    expect(r.blob.lastLevel).toEqual({ v: null, t: 300 });
    expect(Object.keys(r.blob)).toEqual(['lastLevel']);
    expect(meta().lastLevel.t).toBe(300);
  });
  it('每個要同步的鍵都有處理，不同步面板版面與登入資訊', () => {
    expect(EXTRA_KEYS).toContain('rewards');
    expect(EXTRA_KEYS).not.toContain('dockLayout.v2');
    expect(EXTRA_KEYS).not.toContain('cloud-session');
  });
  it('整包太大時先丟最大的那一項', () => {
    const big = 'x'.repeat(310_000);
    const s = serializeBlob({ snapshot: { v: big, t: 1 }, lastLevel: { v: '"a"', t: 1 } });
    expect(parseBlob(s)).toEqual({ lastLevel: { v: '"a"', t: 1 } });
  });
});

describe('兩台裝置經過雲端（假伺服器）', () => {
  it('勳章、工坊、已讀劇情換裝置不會掉；重新開始進度後另一台也跟著清掉', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(1_000_000);
    const fb = fakeFirebase();
    setFetch(fb.fetcher as typeof fetch);
    clearAll();

    // 裝置 A
    save('progress', { completed: {} });
    save('rewards', JSON.parse(rewards({ coins: 80, unlocked: [B1] })));
    save('storyRead', ['s1']);
    save('bash-labs-v1', { solved: { lab1: { solvedAt: 1, attempts: 1 } }, drafts: {} });
    const a = new CloudService();
    await a.register('小明', 'ming@example.test', 'secret1');
    expect(a.extraError).toBe('');
    const blobA = parseBlob(decodeFields(fb.docs.get('users/uid-ming/extra/main')).blob);
    expect(Object.keys(blobA)).toEqual(expect.arrayContaining(['rewards', 'storyRead', 'bash-labs-v1']));
    const deviceA: StorageBackup = clearAll();

    // 裝置 B：本機有另外的東西，登入後兩邊都在
    vi.setSystemTime(2_000_000);
    save('progress', { completed: {} });
    save('rewards', JSON.parse(rewards({ coins: 10, unlocked: [B2] })));
    save('storyRead', ['s2']);
    const b = new CloudService();
    const seen: string[][] = [];
    (b as unknown as { applyExtra: (k: string[]) => void }).applyExtra = (k) => seen.push(k);
    await b.login('ming@example.test', 'secret1');
    expect(b.extraError).toBe('');
    expect(load<{ unlocked: string[] }>('rewards', { unlocked: [] }).unlocked.sort()).toEqual([B1, B2].sort());
    expect(load<string[]>('storyRead', []).sort()).toEqual(['s1', 's2']);
    expect(load<{ solved: object }>('bash-labs-v1', { solved: {} }).solved).toHaveProperty('lab1');
    expect(seen.flat()).toContain('rewards');

    // B 重新開始進度（保留登入）：清本機後上傳
    vi.setSystemTime(3_000_000);
    clearLocalRecords({ keepSession: true });
    await b.push();
    expect(load('rewards', null)).toBeNull();
    const blobB = parseBlob(decodeFields(fb.docs.get('users/uid-ming/extra/main')).blob);
    expect(blobB.rewards.v).toBeNull();

    // 裝置 A 回來再同步：勳章與工坊跟著被清掉
    vi.setSystemTime(4_000_000);
    clearAll();
    restoreAll(deviceA);
    const a2 = new CloudService();
    await a2.login('ming@example.test', 'secret1');
    expect(load('rewards', null)).toBeNull();
    expect(load('bash-labs-v1', null)).toBeNull();
    expect(load<string[]>('storyRead', [])).toEqual([]);
  });

  it('雲端規則還沒更新（其他存檔寫入被拒）時，進度照常同步、不暫停自動同步', async () => {
    const fb = fakeFirebase();
    const denied = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
      if (String(input).includes('/extra/')) return new Response(JSON.stringify({ error: { code: 403, message: 'Missing or insufficient permissions.', status: 'PERMISSION_DENIED' } }), { status: 403 });
      return fb.fetcher(input, init);
    };
    setFetch(denied as typeof fetch);
    clearAll();
    save('progress', { completed: {} });
    save('rewards', JSON.parse(rewards({ coins: 5 })));
    const s = new CloudService();
    await s.register('甲', 'a@example.test', 'secret1');
    expect(s.syncState).toBe('ok');
    expect(s.autoSyncPaused).toBe(false);
    expect(s.extraError).not.toBe('');
    expect(load<{ coins: number }>('rewards', { coins: 0 }).coins).toBe(5);
  });
});

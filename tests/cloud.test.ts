/** 雲端（Firebase REST）：欄位轉換、進度合併、班級代碼，以及用假伺服器跑登入、同步、排行榜、導生流程。 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { classifyCloudError, CloudError, setFetch } from '../src/cloud/api';
import { cleanName, makeClassCode, mergeProgress, normalizeClassCode, progressFromCloud, progressToCloud, summarize } from '../src/cloud/model';
import { CloudService } from '../src/cloud/service';
import { decodeFields, decodeValue, encodeFields, type Plain } from '../src/cloud/value';
import { loadProgress } from '../src/game/game';
import { LEVELS, levelsOfTrack } from '../src/game/levels';
import { save } from '../src/game/storage';
import { setLocale } from '../src/i18n/locale';
import { cloudRecoveryInfo, errorText } from '../src/ui/cloud-view';

const [L1, L2, L3] = LEVELS.map((l) => l.id);

describe('Firestore 欄位轉換', () => {
  it('來回轉換保留型別', () => {
    const data: { [k: string]: Plain } = { s: '名字', i: 3, d: 1.5, b: true, n: null, a: [1, 'x'], m: { [L1]: [3, 4] } };
    const enc = encodeFields(data);
    expect(enc.i).toEqual({ integerValue: '3' });
    expect(enc.d).toEqual({ doubleValue: 1.5 });
    expect(decodeFields(JSON.parse(JSON.stringify(enc)))).toEqual(data);
  });
  it('不認得的值當成 null', () => {
    expect(decodeValue({ geoPointValue: {} })).toBeNull();
    expect(decodeValue(undefined)).toBeNull();
  });
});

describe('進度與班級的純函式', () => {
  it('合併時每關取較好的成績', () => {
    const a = { completed: { [L1]: { stars: 2, commands: 5 }, [L2]: { stars: 3, commands: 9 } } };
    const b = { completed: { [L1]: { stars: 3, commands: 8 }, [L2]: { stars: 3, commands: 4 }, [L3]: { stars: 1, commands: 20 } } };
    const m = mergeProgress(a, b);
    expect(m.completed[L1]).toEqual({ stars: 3, commands: 8 });
    expect(m.completed[L2]).toEqual({ stars: 3, commands: 4 });
    expect(m.completed[L3]).toEqual({ stars: 1, commands: 20 });
  });
  it('摘要依路線計數', () => {
    const u = levelsOfTrack('unix')[0].id;
    const g = levelsOfTrack('git')[0].id;
    const s = summarize({ completed: { [u]: { stars: 3, commands: 1 }, [g]: { stars: 2, commands: 1 } } });
    expect(s).toEqual({ stars: 5, cleared: 2, tracks: { unix: 1, bash: 0, git: 1 } });
  });
  it('雲端進度格式來回轉換，並丟掉不存在的關卡與壞資料', () => {
    const p = { completed: { [L1]: { stars: 3, commands: 2 } } };
    expect(progressFromCloud(progressToCloud(p))).toEqual(p);
    expect(progressFromCloud({ nope: [3, 1], [L2]: ['x', 1], [L3]: [9, -4] }).completed).toEqual({ [L3]: { stars: 3, commands: 0 } });
    expect(progressFromCloud('壞掉').completed).toEqual({});
  });
  it('班級代碼 6 碼、不含易混淆字元，輸入可容忍小寫與空白', () => {
    for (let i = 0; i < 50; i++) expect(makeClassCode()).toMatch(/^[A-HJKMNP-Z2-9]{6}$/);
    expect(normalizeClassCode(' ab2-cd3 ')).toBe('AB2CD3');
    expect(normalizeClassCode('ABC0DE')).toBeNull();
    expect(normalizeClassCode('ABC')).toBeNull();
    expect(normalizeClassCode('../x/y')).toBeNull();
  });
  it('名稱 1～20 字，去掉控制字元', () => {
    expect(cleanName('  小明\n同學 ')).toBe('小明同學');
    expect(cleanName('   ')).toBeNull();
    expect(cleanName('字'.repeat(21))).toBeNull();
  });
});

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

afterEach(() => {
  setFetch(null);
  setLocale('zh-TW');
  vi.useRealTimers();
});

describe('雲端服務流程（假伺服器）', () => {
  it('註冊、上傳進度到排行榜；另一台裝置登入時合併雲端與本機進度', async () => {
    const fb = fakeFirebase();
    setFetch(fb.fetcher as typeof fetch);
    save('progress', { completed: { [L1]: { stars: 2, commands: 6 } } });
    const a = new CloudService();
    await a.register('小明', 'ming@example.test', 'secret1');
    expect(a.syncState).toBe('ok');
    const board = await a.leaderboard();
    expect(board).toMatchObject([{ uid: 'uid-ming', name: '小明', stars: 2, cleared: 1 }]);

    // 換一台裝置：本機有另一關、同一關成績較好
    save('progress', { completed: { [L1]: { stars: 3, commands: 4 }, [L2]: { stars: 1, commands: 30 } } });
    const b = new CloudService();
    let applied = 0;
    (b as unknown as { applyProgress: () => void }).applyProgress = () => applied++;
    await b.login('ming@example.test', 'secret1');
    expect(b.name).toBe('小明');
    expect(loadProgress().completed).toEqual({ [L1]: { stars: 3, commands: 4 }, [L2]: { stars: 1, commands: 30 } });
    expect(progressFromCloud(decodeFields(fb.docs.get('users/uid-ming')).progress).completed[L1]).toEqual({ stars: 3, commands: 4 });
    expect((await b.leaderboard())[0]).toMatchObject({ stars: 4, cleared: 2 });
    expect(applied).toBe(0);
  });

  it('密碼錯誤時拋出可辨識的錯誤代碼', async () => {
    const fb = fakeFirebase();
    setFetch(fb.fetcher as typeof fetch);
    const s = new CloudService();
    await s.register('甲', 'a@example.test', 'secret1');
    await expect(new CloudService().login('a@example.test', 'wrong')).rejects.toMatchObject({ code: 'INVALID_LOGIN_CREDENTIALS' });
  });

  it('導師開班 → 學生用代碼加入 → 導師看到學生進度 → 移除後學生清單同步', async () => {
    const fb = fakeFirebase();
    setFetch(fb.fetcher as typeof fetch);
    save('progress', { completed: {} });
    const mentor = new CloudService();
    await mentor.register('王老師', 'teacher@example.test', 'secret1');
    const cls = await mentor.createClass('資工一甲');
    expect(cls.code).toMatch(/^[A-Z2-9]{6}$/);
    expect((await mentor.myClasses()).map((c) => c.code)).toEqual([cls.code]);

    save('progress', { completed: { [L1]: { stars: 3, commands: 3 } } });
    const student = new CloudService();
    await student.register('小華', 'hua@example.test', 'secret1');
    await expect(student.joinClass('ZZZZZZ')).rejects.toMatchObject({ code: 'CLASS_NOT_FOUND' });
    const info = await student.joinClass(cls.code.toLowerCase());
    expect(info).toMatchObject({ name: '資工一甲', mentorName: '王老師' });
    expect(student.classes).toEqual([cls.code]);

    const roster = await mentor.classStudents(cls.code);
    expect(roster).toHaveLength(1);
    expect(roster[0]).toMatchObject({ name: '小華', cleared: 1, stars: 3 });
    expect(roster[0].progress.completed[L1]).toEqual({ stars: 3, commands: 3 });

    // 學生過了新的一關，再同步，導師看到更新
    save('progress', { completed: { [L1]: { stars: 3, commands: 3 }, [L2]: { stars: 2, commands: 9 } } });
    await student.push();
    expect((await mentor.classStudents(cls.code))[0].cleared).toBe(2);

    await mentor.removeStudent(cls.code, roster[0].uid);
    expect(await mentor.classStudents(cls.code)).toEqual([]);

    // 被移除的學生下次同步不會自己回到班上，而且班級從自己的清單拿掉
    save('progress', { completed: { [L1]: { stars: 3, commands: 3 }, [L2]: { stars: 3, commands: 5 } } });
    await student.push();
    expect(student.syncState).toBe('ok');
    expect(await mentor.classStudents(cls.code)).toEqual([]);
    expect(student.classes).toEqual([]);
    expect(decodeFields(fb.docs.get('users/uid-hua')).classes).toEqual([]);

    // 想回來要重新輸入代碼加入
    await student.joinClass(cls.code);
    expect(await mentor.classStudents(cls.code)).toHaveLength(1);
  });

  it('學生退出班級後，導師清單與學生的班級清單都移除', async () => {
    const fb = fakeFirebase();
    setFetch(fb.fetcher as typeof fetch);
    save('progress', { completed: {} });
    const mentor = new CloudService();
    await mentor.register('李老師', 'lee@example.test', 'secret1');
    const cls = await mentor.createClass('週末班');
    const student = new CloudService();
    await student.register('阿德', 'de@example.test', 'secret1');
    await student.joinClass(cls.code);
    await student.leaveClass(cls.code);
    expect(student.classes).toEqual([]);
    expect(await mentor.classStudents(cls.code)).toEqual([]);
    expect(decodeFields(fb.docs.get('users/uid-de')).classes).toEqual([]);
  });
});

describe('Google 登入（換掉彈出視窗）', () => {
  it('第一次登入用 Google 名稱，之後沿用雲端名稱；權杖走同一套同步', async () => {
    const fb = fakeFirebase();
    setFetch(fb.fetcher as typeof fetch);
    save('progress', { completed: { [L1]: { stars: 3, commands: 2 } } });
    const email = 'g@example.test';
    const session = { uid: 'g-1', email, idToken: email, refreshToken: 'r', expiresAt: Date.now() + 3600_000 };
    const a = new CloudService();
    await a.loginWithGoogle(async () => ({ session, displayName: '  Google 使用者 ' }));
    expect(a.name).toBe('Google 使用者');
    expect((await a.leaderboard())[0]).toMatchObject({ uid: 'g-1', name: 'Google 使用者', stars: 3 });
    await a.rename('改過的名字');
    const b = new CloudService();
    await b.loginWithGoogle(async () => ({ session, displayName: 'Google 使用者' }));
    expect(b.name).toBe('改過的名字');
  });
  it('取消登入時保持未登入', async () => {
    const s = new CloudService();
    await expect(s.loginWithGoogle(async () => { throw new CloudError('POPUP_CLOSED_BY_USER'); })).rejects.toMatchObject({ code: 'POPUP_CLOSED_BY_USER' });
    expect(s.signedIn).toBe(false);
  });
});

describe('錯誤代碼（真實 API 的錯誤格式）', () => {
  it('Firestore 用 status、登入 API 用訊息開頭的代碼', async () => {
    const { getDoc, signIn } = await import('../src/cloud/api');
    const body = (b: unknown, status: number) => new Response(JSON.stringify(b), { status });
    setFetch((async () => body({ error: { code: 404, message: 'Document "projects/p/x" not found.', status: 'NOT_FOUND' } }, 404)) as typeof fetch);
    expect(await getDoc('t', 'users/x')).toBeNull();
    setFetch((async () => body({ error: { code: 400, message: 'WEAK_PASSWORD : Password should be at least 6 characters', status: 'INVALID_ARGUMENT' } }, 400)) as typeof fetch);
    await expect(signIn('a@b.c', 'x')).rejects.toMatchObject({ code: 'WEAK_PASSWORD' });
    setFetch((async () => body([{ error: { code: 403, message: 'Missing or insufficient permissions.', status: 'PERMISSION_DENIED' } }], 403)) as typeof fetch);
    await expect(getDoc('t', 'users/y')).rejects.toMatchObject({ code: 'PERMISSION_DENIED' });
  });
});

describe('權杖到期、撤銷、權限拒絕與離線錯誤回饋、存檔保護與防重試循環', () => {
  const jsonRes = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

  it('權杖中途到期（401 UNAUTHENTICATED）時只換新 1 次並成功恢復同步', async () => {
    const fb = fakeFirebase();
    let refreshCalls = 0;
    let rejectedOnce = false;
    setFetch((async (input, init) => {
      const url = new URL(String(input));
      if (url.hostname === 'securetoken.googleapis.com') {
        refreshCalls++;
        return jsonRes({ user_id: 'uid-alice', id_token: 'fresh-tok', refresh_token: 'fresh-ref', expires_in: '3600' });
      }
      const auth = (init?.headers as Record<string, string> | undefined)?.Authorization;
      if (url.hostname === 'firestore.googleapis.com' && auth === 'Bearer stale-tok' && !rejectedOnce) {
        rejectedOnce = true;
        return jsonRes({ error: { code: 401, message: 'Request had invalid authentication credentials.', status: 'UNAUTHENTICATED' } }, 401);
      }
      return fb.fetcher(input, init);
    }) as typeof fetch);

    save('progress', { completed: { [L1]: { stars: 3, commands: 4 } } });
    const svc = new CloudService();
    svc.session = { uid: 'uid-alice', email: 'alice@example.test', idToken: 'stale-tok', refreshToken: 'r-1', expiresAt: Date.now() + 3600_000 };
    svc.name = '愛麗絲';

    await svc.sync();
    expect(refreshCalls).toBe(1);
    expect(svc.syncState).toBe('ok');
    expect(svc.session?.idToken).toBe('fresh-tok');
    expect(svc.autoSyncPaused).toBe(false);
    expect(loadProgress().completed).toEqual({ [L1]: { stars: 3, commands: 4 } });
  });

  it('權杖到期且換新失敗（TOKEN_EXPIRED）時停止重試、安全登出並完整保留本機存檔與信箱', async () => {
    let refreshCalls = 0;
    setFetch((async (input) => {
      const url = new URL(String(input));
      if (url.hostname === 'securetoken.googleapis.com') {
        refreshCalls++;
        return jsonRes({ error: { code: 400, message: 'TOKEN_EXPIRED', status: 'INVALID_ARGUMENT' } }, 400);
      }
      return jsonRes({ error: { code: 401, status: 'UNAUTHENTICATED' } }, 401);
    }) as typeof fetch);

    save('progress', { completed: { [L1]: { stars: 2, commands: 5 }, [L2]: { stars: 3, commands: 7 } } });
    const svc = new CloudService();
    svc.session = { uid: 'uid-bob', email: 'bob@example.test', idToken: 'old', refreshToken: 'expired-ref', expiresAt: Date.now() - 10_000 };

    await svc.sync();
    expect(refreshCalls).toBe(1);
    expect(svc.signedIn).toBe(false);
    expect(svc.syncState).toBe('error');
    expect(svc.lastError).toBe('TOKEN_EXPIRED');
    expect(svc.lastErrorKind).toBe('expired');
    expect(svc.lastEmail).toBe('bob@example.test');
    expect(svc.autoSyncPaused).toBe(true);
    // 本機存檔不受影響
    expect(loadProgress().completed).toEqual({ [L1]: { stars: 2, commands: 5 }, [L2]: { stars: 3, commands: 7 } });
  });

  it('權杖遭撤銷（TOKEN_REVOKED / INVALID_REFRESH_TOKEN）時安全登出，重新登入後恢復同步', async () => {
    const fb = fakeFirebase();
    let revoked = true;
    let refreshCalls = 0;
    setFetch((async (input, init) => {
      const url = new URL(String(input));
      if (url.hostname === 'securetoken.googleapis.com') {
        refreshCalls++;
        if (revoked) return jsonRes({ error: { code: 400, message: 'TOKEN_REVOKED', status: 'INVALID_ARGUMENT' } }, 400);
      }
      return fb.fetcher(input, init);
    }) as typeof fetch);

    save('progress', { completed: { [L1]: { stars: 3, commands: 3 } } });
    const svc = new CloudService();
    await svc.register('小華', 'hua@example.test', 'secret1');
    // 模擬權杖快過期並遭撤銷
    svc.session!.expiresAt = Date.now() - 5_000;
    await svc.sync();

    expect(refreshCalls).toBe(1);
    expect(svc.signedIn).toBe(false);
    expect(svc.lastErrorKind).toBe('revoked');
    expect(svc.autoSyncPaused).toBe(true);
    expect(loadProgress().completed).toEqual({ [L1]: { stars: 3, commands: 3 } });

    // 復原：重新登入後清除錯誤並恢復同步
    revoked = false;
    await svc.login('hua@example.test', 'secret1');
    expect(svc.signedIn).toBe(true);
    expect(svc.syncState).toBe('ok');
    expect(svc.lastError).toBe('');
    expect(svc.autoSyncPaused).toBe(false);
  });

  it('權限拒絕（PERMISSION_DENIED）時暫停自動背景上傳避免重試循環，本機存檔仍安全保留', async () => {
    vi.useFakeTimers();
    let firestoreCalls = 0;
    setFetch((async (input) => {
      const url = new URL(String(input));
      if (url.hostname === 'firestore.googleapis.com') {
        firestoreCalls++;
        return jsonRes({ error: { code: 403, message: 'Missing or insufficient permissions.', status: 'PERMISSION_DENIED' } }, 403);
      }
      return jsonRes({});
    }) as typeof fetch);

    save('progress', { completed: { [L1]: { stars: 1, commands: 10 } } });
    const svc = new CloudService();
    svc.session = { uid: 'uid-perm', email: 'perm@example.test', idToken: 'tok', refreshToken: 'ref', expiresAt: Date.now() + 3600_000 };
    svc.name = '測試員';

    await svc.sync();
    expect(firestoreCalls).toBe(1);
    expect(svc.signedIn).toBe(true);
    expect(svc.syncState).toBe('error');
    expect(svc.lastError).toBe('PERMISSION_DENIED');
    expect(svc.lastErrorKind).toBe('permission');
    expect(svc.autoSyncPaused).toBe(true);

    // 之後即使再次觸發自動排程也不應進入重試循環
    (svc as unknown as { schedulePush: () => void }).schedulePush();
    await vi.advanceTimersByTimeAsync(5_000);
    expect(firestoreCalls).toBe(1);
    expect(loadProgress().completed).toEqual({ [L1]: { stars: 1, commands: 10 } });
  });

  it('離線／網路失敗時暫停自動同步並保留登入與本機存檔，網路恢復後手動重試即復原', async () => {
    const fb = fakeFirebase();
    let online = false;
    let attempts = 0;
    setFetch((async (input, init) => {
      attempts++;
      if (!online) throw new TypeError('Failed to fetch');
      return fb.fetcher(input, init);
    }) as typeof fetch);

    save('progress', { completed: { [L2]: { stars: 3, commands: 6 } } });
    const svc = new CloudService();
    svc.session = { uid: 'uid-off', email: 'off@example.test', idToken: 'tok', refreshToken: 'ref', expiresAt: Date.now() + 3600_000 };
    svc.name = '離線勇者';

    await svc.sync();
    expect(attempts).toBe(1);
    expect(svc.signedIn).toBe(true);
    expect(svc.syncState).toBe('error');
    expect(svc.lastErrorKind).toBe('offline');
    expect(svc.autoSyncPaused).toBe(true);
    expect(loadProgress().completed).toEqual({ [L2]: { stars: 3, commands: 6 } });

    // 網路恢復後手動重試成功
    online = true;
    await svc.sync();
    expect(svc.syncState).toBe('ok');
    expect(svc.lastError).toBe('');
    expect(svc.autoSyncPaused).toBe(false);
    expect(loadProgress().completed).toEqual({ [L2]: { stars: 3, commands: 6 } });
  });

  it('繁中／EN 雙語錯誤回饋與復原建議涵蓋到期、撤銷、權限拒絕與離線，且 EN 無殘留漢字', () => {
    const cases: Array<[string, ReturnType<typeof classifyCloudError>]> = [
      ['TOKEN_EXPIRED', 'expired'],
      ['UNAUTHENTICATED', 'expired'],
      ['TOKEN_REVOKED', 'revoked'],
      ['INVALID_REFRESH_TOKEN', 'revoked'],
      ['PERMISSION_DENIED', 'permission'],
      ['OFFLINE', 'offline'],
      ['NETWORK', 'offline'],
    ];
    const hasHan = /\p{Script=Han}/u;

    for (const [code, expectedKind] of cases) {
      expect(classifyCloudError(new CloudError(code))).toBe(expectedKind);

      setLocale('zh-TW');
      const zhMsg = errorText(new CloudError(code));
      const zhInfo = cloudRecoveryInfo(code);
      expect(zhInfo.kind).toBe(expectedKind);
      expect(zhMsg).toContain('本機存檔');
      expect(zhInfo.localSafe).toContain('本機');

      setLocale('en');
      const enMsg = errorText(new CloudError(code));
      const enInfo = cloudRecoveryInfo(code);
      expect(enInfo.kind).toBe(expectedKind);
      expect(enMsg).toContain('local progress');
      expect([enMsg, enInfo.title, enInfo.detail, enInfo.localSafe].join(' ')).not.toMatch(hasHan);
    }
  });
});

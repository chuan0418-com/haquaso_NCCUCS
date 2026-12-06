/**
 * Firebase 的 REST API 薄包裝（不裝 Firebase SDK，打包檔不變大）：
 *  - 帳號：Identity Toolkit（電子郵件＋密碼註冊、登入、重設密碼）與 Secure Token（換新權杖）
 *  - 資料：Cloud Firestore REST（讀、寫、列出、查詢）
 * 權限一律由 firestore.rules 把關，前端只帶登入權杖。
 */
import { cloudConfig } from './config';
import { decodeFields, encodeFields, encodeValue, type Plain } from './value';

export class CloudError extends Error {
  constructor(
    readonly code: string,
    message?: string,
  ) {
    super(message ?? code);
  }
}

export interface Session {
  uid: string;
  email: string;
  idToken: string;
  refreshToken: string;
  /** 權杖到期時間（毫秒） */
  expiresAt: number;
}

type Fetch = typeof fetch;
let fetchImpl: Fetch | null = null;
/** 測試用：換掉 fetch */
export function setFetch(f: Fetch | null): void {
  fetchImpl = f;
}
const doFetch: Fetch = (input, init) => (fetchImpl ?? globalThis.fetch)(input, init);

/** Firestore 的錯誤看 status（NOT_FOUND 等），訊息是給人看的長句；登入 API 的 status 都是 INVALID_ARGUMENT，代碼在訊息開頭。 */
const FIRESTORE_STATUS = new Set(['NOT_FOUND', 'ALREADY_EXISTS', 'FAILED_PRECONDITION', 'PERMISSION_DENIED', 'UNAUTHENTICATED', 'RESOURCE_EXHAUSTED', 'UNAVAILABLE']);

export type CloudErrorKind = 'expired' | 'revoked' | 'permission' | 'offline' | 'other';

const EXPIRED_CODES = new Set(['TOKEN_EXPIRED', 'ID_TOKEN_EXPIRED', 'UNAUTHENTICATED', 'HTTP_401']);
const REVOKED_CODES = new Set(['TOKEN_REVOKED', 'INVALID_REFRESH_TOKEN', 'USER_TOKEN_EXPIRED', 'USER_DISABLED', 'USER_NOT_FOUND']);
const PERMISSION_CODES = new Set(['PERMISSION_DENIED', 'HTTP_403']);
const OFFLINE_CODES = new Set(['OFFLINE', 'NETWORK', 'UNAVAILABLE', 'HTTP_503']);

export function classifyCloudError(e: unknown): CloudErrorKind {
  const code = e instanceof CloudError ? e.code : typeof e === 'string' ? e : '';
  if (EXPIRED_CODES.has(code)) return 'expired';
  if (REVOKED_CODES.has(code)) return 'revoked';
  if (PERMISSION_CODES.has(code)) return 'permission';
  if (OFFLINE_CODES.has(code)) return 'offline';
  return 'other';
}

async function readError(res: Response): Promise<CloudError> {
  let code = `HTTP_${res.status}`;
  try {
    const data = (await res.json()) as { error?: { message?: string; status?: string } } | Array<{ error?: { message?: string; status?: string } }>;
    const err = Array.isArray(data) ? data[0]?.error : data.error;
    if (err?.status && FIRESTORE_STATUS.has(err.status)) code = err.status;
    // Identity Toolkit / Secure Token 的訊息像「WEAK_PASSWORD : Password should be…」或「TOKEN_EXPIRED」，只取代碼
    else if (err?.message && /^[A-Z_]+(\s*:|$)/.test(err.message)) code = err.message.split(/\s*:\s*/)[0];
    else if (err?.status) code = err.status;
  } catch {
    /* 不是 JSON */
  }
  if (res.status === 401 && code.startsWith('HTTP_')) code = 'UNAUTHENTICATED';
  else if (res.status === 403 && code.startsWith('HTTP_')) code = 'PERMISSION_DENIED';
  else if (res.status === 404 && code.startsWith('HTTP_')) code = 'NOT_FOUND';
  else if (res.status === 503 && code.startsWith('HTTP_')) code = 'UNAVAILABLE';
  return new CloudError(code);
}

async function send(url: string, init: RequestInit): Promise<Response> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    throw new CloudError('OFFLINE');
  }
  let res: Response;
  try {
    res = await doFetch(url, init);
  } catch {
    const offline = typeof navigator !== 'undefined' && navigator.onLine === false;
    throw new CloudError(offline ? 'OFFLINE' : 'NETWORK');
  }
  if (!res.ok) throw await readError(res);
  return res;
}

// ---- 帳號 ----

const ACCOUNTS = 'https://identitytoolkit.googleapis.com/v1/accounts:';

interface AuthReply {
  localId: string;
  email: string;
  idToken: string;
  refreshToken: string;
  expiresIn: string;
}

function toSession(r: AuthReply): Session {
  return { uid: r.localId, email: r.email, idToken: r.idToken, refreshToken: r.refreshToken, expiresAt: Date.now() + (Number(r.expiresIn) || 3600) * 1000 };
}

async function accounts(op: string, body: Record<string, unknown>): Promise<unknown> {
  const res = await send(`${ACCOUNTS}${op}?key=${encodeURIComponent(cloudConfig.apiKey)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  return res.json();
}

export async function signUp(email: string, password: string): Promise<Session> {
  return toSession((await accounts('signUp', { email, password, returnSecureToken: true })) as AuthReply);
}

export async function signIn(email: string, password: string): Promise<Session> {
  return toSession((await accounts('signInWithPassword', { email, password, returnSecureToken: true })) as AuthReply);
}

export async function sendPasswordReset(email: string): Promise<void> {
  await accounts('sendOobCode', { requestType: 'PASSWORD_RESET', email });
}

export async function refreshSession(s: Session): Promise<Session> {
  if (!s.refreshToken) throw new CloudError('INVALID_REFRESH_TOKEN');
  const res = await send(`https://securetoken.googleapis.com/v1/token?key=${encodeURIComponent(cloudConfig.apiKey)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: `grant_type=refresh_token&refresh_token=${encodeURIComponent(s.refreshToken)}`,
  });
  const r = (await res.json()) as { user_id: string; id_token: string; refresh_token: string; expires_in: string };
  if (!r.id_token || !r.refresh_token) throw new CloudError('INVALID_REFRESH_TOKEN');
  return { uid: r.user_id || s.uid, email: s.email, idToken: r.id_token, refreshToken: r.refresh_token, expiresAt: Date.now() + (Number(r.expires_in) || 3600) * 1000 };
}

// ---- 資料庫 ----

export interface Doc {
  id: string;
  data: { [k: string]: Plain };
}

function docsBase(): string {
  return `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(cloudConfig.projectId)}/databases/(default)/documents`;
}

/** 文件路徑每一段都編碼，避免使用者輸入（班級代碼）改到路徑 */
function docUrl(path: string): string {
  return `${docsBase()}/${path.split('/').map(encodeURIComponent).join('/')}`;
}

function headers(token: string | null, json = false): Record<string, string> {
  const h: Record<string, string> = {};
  if (token) h.Authorization = `Bearer ${token}`;
  if (json) h['Content-Type'] = 'application/json';
  return h;
}

function toDoc(raw: { name?: string; fields?: Record<string, unknown> }): Doc {
  const name = raw.name ?? '';
  return { id: decodeURIComponent(name.slice(name.lastIndexOf('/') + 1)), data: decodeFields(raw.fields) };
}

export async function getDoc(token: string | null, path: string): Promise<Doc | null> {
  try {
    const res = await send(docUrl(path), { headers: headers(token) });
    return toDoc(await res.json());
  } catch (e) {
    if (e instanceof CloudError && (e.code === 'HTTP_404' || e.code === 'NOT_FOUND')) return null;
    throw e;
  }
}

/**
 * 整份覆寫（不存在就建立）。must：'new' 只在文件不存在時建立（已存在 → ALREADY_EXISTS）；
 * 'existing' 只覆寫已存在的文件（不存在 → NOT_FOUND，不會重新建立）。
 */
export async function setDoc(token: string, path: string, data: { [k: string]: Plain }, must?: 'new' | 'existing'): Promise<void> {
  const q = must ? `?currentDocument.exists=${must === 'existing'}` : '';
  await send(docUrl(path) + q, { method: 'PATCH', headers: headers(token, true), body: JSON.stringify({ fields: encodeFields(data) }) });
}

export async function deleteDoc(token: string, path: string): Promise<void> {
  await send(docUrl(path), { method: 'DELETE', headers: headers(token) });
}

export async function listDocs(token: string | null, collectionPath: string, pageSize = 300): Promise<Doc[]> {
  const res = await send(`${docUrl(collectionPath)}?pageSize=${pageSize}`, { headers: headers(token) });
  const data = (await res.json()) as { documents?: Array<{ name?: string; fields?: Record<string, unknown> }> };
  return (data.documents ?? []).map(toDoc);
}

export interface Query {
  collection: string;
  where?: [field: string, value: Plain];
  orderBy?: [field: string, dir: 'ASCENDING' | 'DESCENDING'];
  limit?: number;
}

/** 根層集合的簡單查詢（一個等號條件、一個排序），只用單一欄位索引，不用另建複合索引。 */
export async function runQuery(token: string | null, q: Query): Promise<Doc[]> {
  const structuredQuery: Record<string, unknown> = { from: [{ collectionId: q.collection }] };
  if (q.where) structuredQuery.where = { fieldFilter: { field: { fieldPath: q.where[0] }, op: 'EQUAL', value: encodeValue(q.where[1]) } };
  if (q.orderBy) structuredQuery.orderBy = [{ field: { fieldPath: q.orderBy[0] }, direction: q.orderBy[1] }];
  if (q.limit) structuredQuery.limit = q.limit;
  const res = await send(`${docsBase()}:runQuery`, { method: 'POST', headers: headers(token, true), body: JSON.stringify({ structuredQuery }) });
  const rows = (await res.json()) as Array<{ document?: { name?: string; fields?: Record<string, unknown> } }>;
  return rows.filter((r) => r.document).map((r) => toDoc(r.document!));
}

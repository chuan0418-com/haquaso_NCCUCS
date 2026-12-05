/**
 * 靜態 JSON 動態內容載入器：相容 iife 離線（file://）安全降級與 HTTP(S) 按需載入。
 * 內建原型污染防護、路徑穿越阻擋、檔案數與容量上限驗證，回傳繁中／EN 雙語訊息。
 */
import { engineText } from '../engine/language';

export const MAX_PACK_FILES = 64;
export const MAX_PACK_BYTES = 256 * 1024; // 256 KB

const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const SAFE_ID_RE = /^[a-zA-Z0-9_-]{1,64}$/;

export interface DynamicSandboxSpec {
  id: string;
  title: string;
  titleEn: string;
  summary: string;
  summaryEn: string;
  goals: string[];
  goalsEn: string[];
  startDir: string;
  files: Record<string, string>;
}

export interface DynamicPackJSON {
  version?: number;
  packId?: string;
  title?: string;
  titleEn?: string;
  scenarios: DynamicSandboxSpec[];
}

export type ParsePackResult =
  | { ok: true; pack: DynamicPackJSON }
  | { ok: false; error: string; errorZh: string; errorEn: string };

export type FetchPackStatus = 'loaded' | 'cached' | 'offline-unsupported' | 'network-error' | 'invalid-pack';

export type FetchPackResult =
  | { ok: true; status: 'loaded' | 'cached'; pack: DynamicPackJSON }
  | { ok: false; status: 'offline-unsupported' | 'network-error' | 'invalid-pack'; error: string; errorZh: string; errorEn: string };

export interface FetchDynamicPackOptions {
  forceRefresh?: boolean;
  fetchImpl?: typeof fetch;
  /** 測試或呼叫端覆寫目前頁面協定（預設取 location.protocol） */
  protocol?: string;
}

const packCache = new Map<string, DynamicPackJSON>();

export function clearDynamicPackCache(): void {
  packCache.clear();
}

function failParse(zh: string, en: string): ParsePackResult {
  return { ok: false, error: engineText(zh, en), errorZh: zh, errorEn: en };
}

function failFetch(
  status: 'offline-unsupported' | 'network-error' | 'invalid-pack',
  zh: string,
  en: string,
): FetchPackResult {
  return { ok: false, status, error: engineText(zh, en), errorZh: zh, errorEn: en };
}

function utf8ByteLength(str: string): number {
  if (typeof TextEncoder !== 'undefined') {
    return new TextEncoder().encode(str).byteLength;
  }
  return unescape(encodeURIComponent(str)).length;
}

function isPlainRecord(v: unknown): v is Record<string, unknown> {
  if (v === null || typeof v !== 'object' || Array.isArray(v)) return false;
  const proto = Object.getPrototypeOf(v);
  return proto === Object.prototype || proto === null;
}

/** 遞迴檢查是否夾帶 __proto__ / constructor / prototype 鍵名（防原型污染）。 */
function findForbiddenKey(value: unknown, depth = 0): string | null {
  if (depth > 32 || value === null || typeof value !== 'object') return null;
  if (Array.isArray(value)) {
    for (const item of value) {
      const hit = findForbiddenKey(item, depth + 1);
      if (hit) return hit;
    }
    return null;
  }
  for (const key of Object.getOwnPropertyNames(value)) {
    if (FORBIDDEN_KEYS.has(key)) return key;
    const hit = findForbiddenKey((value as Record<string, unknown>)[key], depth + 1);
    if (hit) return hit;
  }
  return null;
}

function hasUnsafePath(p: string): boolean {
  if (!p || p.includes('\0') || p.includes('\\') || /[\r\n]/.test(p)) return true;
  const segments = p.split('/');
  return segments.some((seg) => seg === '..');
}

function isNonEmptyString(v: unknown): v is string {
  return typeof v === 'string' && v.trim().length > 0;
}

function isStringArray(v: unknown): v is string[] {
  return Array.isArray(v) && v.every((item) => typeof item === 'string');
}

/**
 * 驗證並淨化靜態 JSON 擴充包：
 * - 防原型污染（擋 __proto__ / constructor / prototype）
 * - 限制單包總大小（<= 256 KB）與總檔案數（<= 64）
 * - 阻擋路徑穿越（..、反斜線、空字元）
 */
export function parseDynamicPack(raw: string | unknown): ParsePackResult {
  let parsed: unknown;
  let totalBytes = 0;

  if (typeof raw === 'string') {
    totalBytes = utf8ByteLength(raw);
    if (totalBytes > MAX_PACK_BYTES) {
      return failParse(
        `擴充包大小超過上限（${totalBytes} 位元組，上限 ${MAX_PACK_BYTES} 位元組／256 KB）。`,
        `Pack size exceeds limit (${totalBytes} bytes; max ${MAX_PACK_BYTES} bytes / 256 KB).`,
      );
    }
    let poisonedKey: string | null = null;
    try {
      parsed = JSON.parse(raw, (key, value) => {
        if (FORBIDDEN_KEYS.has(key)) {
          poisonedKey = key;
        }
        return value;
      });
    } catch {
      return failParse(
        '擴充包 JSON 格式錯誤，無法解析。',
        'Invalid JSON format in dynamic pack.',
      );
    }
    if (poisonedKey) {
      return failParse(
        `偵測到不安全的屬性名稱「${poisonedKey}」（疑似原型污染），已拒絕載入。`,
        `Blocked unsafe property name "${poisonedKey}" (potential prototype pollution).`,
      );
    }
  } else {
    const forbidden = findForbiddenKey(raw);
    if (forbidden) {
      return failParse(
        `偵測到不安全的屬性名稱「${forbidden}」（疑似原型污染），已拒絕載入。`,
        `Blocked unsafe property name "${forbidden}" (potential prototype pollution).`,
      );
    }
    try {
      const serialized = JSON.stringify(raw);
      if (typeof serialized !== 'string') {
        return failParse('擴充包必須是 JSON 物件。', 'Dynamic pack must be a JSON object.');
      }
      totalBytes = utf8ByteLength(serialized);
    } catch {
      return failParse('擴充包內容無法序列化，已拒絕載入。', 'Dynamic pack content cannot be serialized.');
    }
    if (totalBytes > MAX_PACK_BYTES) {
      return failParse(
        `擴充包大小超過上限（${totalBytes} 位元組，上限 ${MAX_PACK_BYTES} 位元組／256 KB）。`,
        `Pack size exceeds limit (${totalBytes} bytes; max ${MAX_PACK_BYTES} bytes / 256 KB).`,
      );
    }
    parsed = raw;
  }

  const forbiddenAfter = findForbiddenKey(parsed);
  if (forbiddenAfter) {
    return failParse(
      `偵測到不安全的屬性名稱「${forbiddenAfter}」（疑似原型污染），已拒絕載入。`,
      `Blocked unsafe property name "${forbiddenAfter}" (potential prototype pollution).`,
    );
  }

  if (!isPlainRecord(parsed)) {
    return failParse('擴充包頂層必須是 JSON 物件。', 'Dynamic pack root must be a JSON object.');
  }

  if (!Array.isArray(parsed.scenarios) || parsed.scenarios.length === 0) {
    return failParse(
      '擴充包缺少有效的 scenarios 陣列（至少須包含 1 個場景）。',
      'Dynamic pack must contain a non-empty "scenarios" array.',
    );
  }

  const seenIds = new Set<string>();
  const sanitizedScenarios: DynamicSandboxSpec[] = [];
  let totalFiles = 0;

  for (let i = 0; i < parsed.scenarios.length; i++) {
    const entry = parsed.scenarios[i];
    if (!isPlainRecord(entry)) {
      return failParse(
        `第 ${i + 1} 個場景格式錯誤，必須是物件。`,
        `Scenario #${i + 1} must be an object.`,
      );
    }

    const { id, title, titleEn, summary, summaryEn, goals, goalsEn, startDir, files } = entry;
    if (typeof id !== 'string' || !SAFE_ID_RE.test(id)) {
      return failParse(
        `第 ${i + 1} 個場景的 id 無效（僅允許英數字、底線與連字號，1～64 字元）。`,
        `Scenario #${i + 1} has an invalid id (letters, digits, '_' or '-', 1-64 chars).`,
      );
    }
    if (seenIds.has(id)) {
      return failParse(
        `擴充包內有重複的場景 id：「${id}」。`,
        `Duplicate scenario id "${id}" in pack.`,
      );
    }
    seenIds.add(id);

    if (
      !isNonEmptyString(title) ||
      !isNonEmptyString(titleEn) ||
      !isNonEmptyString(summary) ||
      !isNonEmptyString(summaryEn)
    ) {
      return failParse(
        `場景「${id}」缺少必要的雙語標題或簡介（title / titleEn / summary / summaryEn）。`,
        `Scenario "${id}" is missing required bilingual fields (title, titleEn, summary, summaryEn).`,
      );
    }

    if (!isStringArray(goals) || !isStringArray(goalsEn)) {
      return failParse(
        `場景「${id}」的 goals 與 goalsEn 必須是字串陣列。`,
        `Scenario "${id}" must provide string arrays for goals and goalsEn.`,
      );
    }

    if (!isNonEmptyString(startDir) || !startDir.startsWith('/') || hasUnsafePath(startDir)) {
      return failParse(
        `場景「${id}」的 startDir 路徑不安全或格式無效（須以 / 開頭且不可包含 ..）。`,
        `Scenario "${id}" has an unsafe or invalid startDir (must start with '/' and disallow '..').`,
      );
    }

    if (!isPlainRecord(files)) {
      return failParse(
        `場景「${id}」缺少有效的 files 物件。`,
        `Scenario "${id}" must provide a "files" object.`,
      );
    }

    const cleanFiles: Record<string, string> = Object.create(null);
    const fileKeys = Object.getOwnPropertyNames(files);
    totalFiles += fileKeys.length;
    if (totalFiles > MAX_PACK_FILES) {
      return failParse(
        `擴充包檔案數量超過上限（目前 ${totalFiles} 個，上限 ${MAX_PACK_FILES} 個）。`,
        `Pack file count exceeds limit (${totalFiles} files; max ${MAX_PACK_FILES}).`,
      );
    }

    for (const filePath of fileKeys) {
      if (FORBIDDEN_KEYS.has(filePath)) {
        return failParse(
          `偵測到不安全的檔案鍵名「${filePath}」，已拒絕載入。`,
          `Blocked unsafe file key "${filePath}".`,
        );
      }
      if (hasUnsafePath(filePath) || filePath.startsWith('/')) {
        return failParse(
          `場景「${id}」包含不安全的檔案路徑「${filePath}」（禁止 .. 路徑穿越或以 / 開頭）。`,
          `Scenario "${id}" contains an unsafe file path "${filePath}" (path traversal '..' or leading '/' is blocked).`,
        );
      }
      const content = files[filePath];
      if (typeof content !== 'string') {
        return failParse(
          `場景「${id}」的檔案「${filePath}」內容必須是字串。`,
          `File "${filePath}" in scenario "${id}" must have string content.`,
        );
      }
      cleanFiles[filePath] = content;
    }

    sanitizedScenarios.push({
      id,
      title: title.trim(),
      titleEn: titleEn.trim(),
      summary: summary.trim(),
      summaryEn: summaryEn.trim(),
      goals: [...goals],
      goalsEn: [...goalsEn],
      startDir: startDir.trim(),
      files: cleanFiles,
    });
  }

  const pack: DynamicPackJSON = {
    scenarios: sanitizedScenarios,
  };
  if (typeof parsed.version === 'number' && Number.isFinite(parsed.version)) {
    pack.version = parsed.version;
  }
  if (isNonEmptyString(parsed.packId)) {
    pack.packId = parsed.packId.trim();
  }
  if (isNonEmptyString(parsed.title)) {
    pack.title = parsed.title.trim();
  }
  if (isNonEmptyString(parsed.titleEn)) {
    pack.titleEn = parsed.titleEn.trim();
  }

  return { ok: true, pack };
}

function isSafePackUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  const lower = trimmed.toLowerCase();
  if (lower.startsWith('javascript:') || lower.startsWith('data:') || lower.startsWith('vbscript:')) {
    return false;
  }
  return true;
}

/**
 * 按需載入靜態 JSON 擴充包：
 * - 在 http: / https: 環境下透過 fetch 載入並記憶體快取
 * - 在 file:// 或無網路／不支援 fetch 環境下安全降級，不拋未處理例外
 */
export async function fetchDynamicPack(
  url: string,
  options: FetchDynamicPackOptions = {},
): Promise<FetchPackResult> {
  const trimmedUrl = typeof url === 'string' ? url.trim() : '';
  if (!isSafePackUrl(trimmedUrl)) {
    return failFetch(
      'invalid-pack',
      '無效的擴充包網址。',
      'Invalid dynamic pack URL.',
    );
  }

  if (!options.forceRefresh && packCache.has(trimmedUrl)) {
    return { ok: true, status: 'cached', pack: packCache.get(trimmedUrl)! };
  }

  const protocol =
    options.protocol !== undefined
      ? options.protocol
      : typeof location !== 'undefined' && typeof location.protocol === 'string'
        ? location.protocol
        : '';

  const isHttpEnv = protocol === 'http:' || protocol === 'https:';
  if (!isHttpEnv) {
    return failFetch(
      'offline-unsupported',
      '目前為離線或本機檔案（file://）模式，已略過遠端擴充包載入並維持內建離線場景。',
      'Offline or local file (file://) mode detected; skipped dynamic pack fetch and kept built-in offline scenarios.',
    );
  }

  const fetcher = options.fetchImpl ?? (typeof fetch === 'function' ? fetch : undefined);
  if (!fetcher) {
    return failFetch(
      'offline-unsupported',
      '目前環境不支援 fetch，已安全維持內建離線場景。',
      'Fetch API is unavailable in this environment; kept built-in offline scenarios.',
    );
  }

  let text: string;
  try {
    const res = await fetcher(trimmedUrl, { cache: 'no-cache' });
    if (!res.ok) {
      return failFetch(
        'network-error',
        `無法載入擴充包（HTTP ${res.status}），已維持內建離線場景。`,
        `Failed to fetch dynamic pack (HTTP ${res.status}); kept built-in offline scenarios.`,
      );
    }
    text = await res.text();
  } catch {
    return failFetch(
      'network-error',
      '目前無法連線載入擴充包，已安全降級為內建離線場景。',
      'Network unavailable while loading dynamic pack; safely fell back to built-in offline scenarios.',
    );
  }

  const parsed = parseDynamicPack(text);
  if (!parsed.ok) {
    return {
      ok: false,
      status: 'invalid-pack',
      error: parsed.error,
      errorZh: parsed.errorZh,
      errorEn: parsed.errorEn,
    };
  }

  packCache.set(trimmedUrl, parsed.pack);
  return { ok: true, status: 'loaded', pack: parsed.pack };
}

/** 中後段與專家指令引擎（純前端離線模擬）：Linux 系統、文字四神器、YAML 驗證與 SSH 遠端模擬。 */
import { engineText, isEngineEnglish } from './language';
import { handleDockerLocalCurl, runDocker, runDockerCompose } from './docker';
import { HOME, basename, dirname, isInside, join, normalize, relativeTo, resolvePath } from './path';
import { isProtectedFor, protectMessage } from './protect';
import { detectSensitiveCommand, formatSecurityWarning, redactWorldHistory } from './security';
import type { Ctx, RemoteHost, SimProc, World } from './types';
import { line, segs } from './types';
import type { Cmd } from './commands';
import { UnsafeRegex, userRegExp } from './regex';

const TAR_MAGIC = '__SHELLQUEST_TAR_V1__\n';

/** 解析封存檔 JSON 並檢查型別（dirs 是字串陣列、files 是「路徑 → 字串內容」）；不合格回傳 null。 */
function parseTarData(json: string): { dirs: string[]; files: Array<[string, string]> } | null {
  let raw: unknown;
  try {
    raw = JSON.parse(json);
  } catch {
    return null;
  }
  if (!raw || typeof raw !== 'object') return null;
  const { dirs, files } = raw as { dirs?: unknown; files?: unknown };
  if (!Array.isArray(dirs) || !dirs.every((d) => typeof d === 'string')) return null;
  if (!files || typeof files !== 'object' || Array.isArray(files)) return null;
  const entries = Object.entries(files as Record<string, unknown>);
  if (!entries.every(([, c]) => typeof c === 'string')) return null;
  return { dirs, files: entries as Array<[string, string]> };
}

/** 能不能寫到 p：已存在就看檔案本身，不存在就看最近一層已存在的上層資料夾。 */
function tarWritable(ctx: Ctx, p: string): boolean {
  const { fs } = ctx.world;
  if (fs.exists(p)) return fs.can(p, 'w', ctx.world.user);
  let anc = dirname(p);
  while (anc !== '/' && !fs.exists(anc)) anc = dirname(anc);
  return fs.isDir(anc) && fs.can(anc, 'w', ctx.world.user);
}

const VIRTUAL_HTTP: Record<string, string> = {
  'http://beacon.shellandia/api/status': JSON.stringify({
    kingdom: 'Shellandia',
    beacons: [
      { name: 'north_spire', status: 'ok', mana: 92 },
      { name: 'mist_beacon', status: 'warning', mana: 28 },
      { name: 'echo_tower', status: 'warning', mana: 15 },
      { name: 'white_keep', status: 'ok', mana: 99 },
    ],
  }),
  'https://beacon.shellandia/api/status': JSON.stringify({
    kingdom: 'Shellandia',
    beacons: [
      { name: 'north_spire', status: 'ok', mana: 92 },
      { name: 'mist_beacon', status: 'warning', mana: 28 },
      { name: 'echo_tower', status: 'warning', mana: 15 },
      { name: 'white_keep', status: 'ok', mana: 99 },
    ],
  }),
};

const DEFAULT_PROCS: SimProc[] = [
  { pid: 1, user: 'root', cpu: 0.1, mem: 0.3, cmd: '/sbin/init', state: 'running' },
  { pid: 101, user: 'root', cpu: 0.2, mem: 0.8, cmd: 'kernel_heart', state: 'running' },
  { pid: 4242, user: 'apprentice', cpu: 0.0, mem: 0.4, cmd: 'bash', state: 'running' },
];

function contentLines(text: string): string[] {
  if (text === '') return [];
  return (text.endsWith('\n') ? text.slice(0, -1) : text).split('\n');
}

function readInputs(ctx: Ctx, files: string[], cmdName: string): { ok: boolean; texts: string[] } {
  const { fs, cwd } = ctx.world;
  if (!files.length) {
    if (ctx.stdin !== null) return { ok: true, texts: [ctx.stdin] };
    ctx.err.push(line((isEngineEnglish() ? `${cmdName}: Specify a file or pipe in input with |` : `${cmdName}: 請提供檔案或透過管線 | 傳入資料`), 'err'));
    return { ok: false, texts: [] };
  }
  const texts: string[] = [];
  for (const f of files) {
    const p = resolvePath(cwd, f);
    if (!fs.isFile(p)) {
      const detail = fs.isDir(p)
        ? engineText('是資料夾', 'Is a directory')
        : engineText('沒有這個檔案或資料夾', 'No such file or directory');
      ctx.err.push(line(`${cmdName}: ${f}${engineText('：', ': ')}${detail}`, 'err'));
      return { ok: false, texts: [] };
    }
    if (!fs.can(p, 'r', ctx.world.user)) {
      ctx.err.push(line((isEngineEnglish() ? `${cmdName}: ${f}: Permission denied` : `${cmdName}: ${f}：權限不足（Permission denied）`), 'err'));
      return { ok: false, texts: [] };
    }
    texts.push(fs.read(p)!);
    ctx.events.push({ type: 'read', path: p });
  }
  return { ok: true, texts };
}

function ensureProcs(w: World): SimProc[] {
  if (!w.procs) w.procs = DEFAULT_PROCS.map((p) => ({ ...p }));
  return w.procs;
}

/** 解析 ~/.ssh/config 的 Host 區塊 */
interface SshHostEntry {
  host: string;
  hostName?: string;
  user?: string;
  identityFile?: string;
}

function parseSshConfig(text: string): SshHostEntry[] {
  const entries: SshHostEntry[] = [];
  let cur: SshHostEntry | null = null;
  for (const raw of text.split('\n')) {
    const trimmed = raw.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const m = /^(\S+)\s+(.+)$/.exec(trimmed);
    if (!m) continue;
    const key = m[1].toLowerCase();
    const val = m[2].trim();
    if (key === 'host') {
      cur = { host: val };
      entries.push(cur);
    } else if (cur) {
      if (key === 'hostname') cur.hostName = val;
      else if (key === 'user') cur.user = val;
      else if (key === 'identityfile') cur.identityFile = val;
    }
  }
  return entries;
}

function resolveRemote(world: World, target: string): { key: string; host: RemoteHost; entry?: SshHostEntry } | null {
  const remotes = world.remotes ?? {};
  const cfgText = world.fs.read(join(HOME, '.ssh/config')) ?? '';
  const entries = parseSshConfig(cfgText);
  const clean = target.includes('@') ? target.split('@')[1] : target;
  const entry = entries.find((e) => e.host === clean || e.hostName === clean);
  if (remotes[clean]) return { key: clean, host: remotes[clean], entry };
  if (entry?.hostName) {
    for (const [k, r] of Object.entries(remotes)) {
      if (r.host === entry.hostName || k === entry.host) return { key: k, host: r, entry };
    }
  }
  for (const [k, r] of Object.entries(remotes)) {
    if (r.host === clean) return { key: k, host: r, entry };
  }
  return null;
}

// ───────────────────────── sed 解析與執行 ─────────────────────────

interface SedRule {
  kind: 'sub' | 'del';
  re: RegExp;
  rep?: string;
  nth?: number;
}

function sedBreToJs(pat: string): string {
  let out = '';
  let inClass = false;
  for (let i = 0; i < pat.length; i++) {
    const ch = pat[i];
    if (inClass) {
      out += ch;
      if (ch === '\\' && i + 1 < pat.length) out += pat[++i];
      else if (ch === ']') inClass = false;
      continue;
    }
    if (ch === '[') {
      inClass = true;
      out += ch;
      if (pat[i + 1] === '^') out += pat[++i];
      if (pat[i + 1] === ']') out += pat[++i];
      continue;
    }
    if (ch === '\\' && i + 1 < pat.length) {
      const next = pat[++i];
      if ('(){}+?|'.includes(next)) out += next;
      else out += '\\' + next;
      continue;
    }
    if ('(){}+?|'.includes(ch)) out += '\\' + ch;
    else out += ch;
  }
  return out;
}

function applySedRep(rep: string, match: string, groups: unknown[]): string {
  let out = '';
  for (let i = 0; i < rep.length; i++) {
    const ch = rep[i];
    if (ch === '\\' && i + 1 < rep.length) {
      const next = rep[++i];
      if (next >= '1' && next <= '9') {
        const g = groups[Number(next) - 1];
        out += typeof g === 'string' ? g : '';
      } else if (next === '&' || next === '\\') {
        out += next;
      } else if (next === 'n') {
        out += '\n';
      } else if (next === 't') {
        out += '\t';
      } else {
        out += next;
      }
    } else if (ch === '&') {
      out += match;
    } else {
      out += ch;
    }
  }
  return out;
}

function parseSedScript(expr: string, extended = false): SedRule[] | string {
  const rules: SedRule[] = [];
  let i = 0;
  const n = expr.length;
  while (i < n) {
    while (i < n && /[\s;]/.test(expr[i])) i++;
    if (i >= n) break;
    if (expr[i] === 's' && i + 3 < n) {
      const delim = expr[i + 1];
      let j = i + 2;
      const parts: string[] = [];
      let cur = '';
      while (j < n && parts.length < 2) {
        if (expr[j] === '\\' && j + 1 < n) {
          cur += expr[j + 1] === delim ? delim : expr[j] + expr[j + 1];
          j += 2;
        } else if (expr[j] === delim) {
          parts.push(cur);
          cur = '';
          j++;
        } else {
          cur += expr[j++];
        }
      }
      if (parts.length < 2) return (isEngineEnglish() ? `sed: Incomplete expression '${expr.slice(i)}' (for example, s/old/new/g)` : `sed: 語法不完整 '${expr.slice(i)}'（例如 s/舊字/新字/g）`);
      let flagsRaw = '';
      while (j < n && expr[j] !== ';' && expr[j] !== '\n') {
        flagsRaw += expr[j++];
      }
      const [pat, rep] = parts;
      const nthMatch = /\d+/.exec(flagsRaw);
      const nth = nthMatch ? Number(nthMatch[0]) : undefined;
      const isGlobal = flagsRaw.includes('g') || nth !== undefined;
      const flags = (isGlobal ? 'g' : '') + (flagsRaw.includes('i') ? 'i' : '');
      const jsPat = extended ? pat : sedBreToJs(pat);
      try {
        rules.push({ kind: 'sub', re: userRegExp(jsPat, flags), rep, nth });
      } catch (e) {
        return e instanceof UnsafeRegex ? `sed: ${e.message}` : (isEngineEnglish() ? `sed: Invalid regular expression '${pat}'` : `sed: 正規表示式語法錯誤 '${pat}'`);
      }
      i = j;
    } else if (expr[i] === '/') {
      let j = i + 1;
      let pat = '';
      let closed = false;
      while (j < n) {
        if (expr[j] === '\\' && j + 1 < n) {
          pat += expr[j] + expr[j + 1];
          j += 2;
        } else if (expr[j] === '/') {
          closed = true;
          j++;
          break;
        } else {
          pat += expr[j++];
        }
      }
      if (!closed || expr[j] !== 'd') {
        return (isEngineEnglish() ? `sed: Supported forms are substitution s/old/new/g and deletion /pattern/d (got '${expr.slice(i)}')` : `sed: 目前支援取代 s/舊/新/g 與刪除 /關鍵字/d（收到 '${expr.slice(i)}'）`);
      }
      j++;
      const jsPat = extended ? pat : sedBreToJs(pat);
      try {
        rules.push({ kind: 'del', re: userRegExp(jsPat) });
      } catch (e) {
        return e instanceof UnsafeRegex ? `sed: ${e.message}` : (isEngineEnglish() ? `sed: Invalid regular expression '${pat}'` : `sed: 正規表示式語法錯誤 '${pat}'`);
      }
      i = j;
    } else {
      return (isEngineEnglish() ? `sed: Supported forms are substitution s/old/new/g and deletion /pattern/d (got '${expr.slice(i)}')` : `sed: 目前支援取代 s/舊/新/g 與刪除 /關鍵字/d（收到 '${expr.slice(i)}'）`);
    }
  }
  return rules;
}

// ───────────────────────── awk 解析與執行 ─────────────────────────

type AwkTok =
  | { k: 'num'; v: number }
  | { k: 'str'; v: string }
  | { k: 'id'; v: string }
  | { k: 're'; v: string }
  | { k: 'op'; v: string };

function tokenizeAwk(src: string): AwkTok[] {
  const toks: AwkTok[] = [];
  let i = 0;
  const n = src.length;
  while (i < n) {
    if (/\s/.test(src[i])) {
      i++;
      continue;
    }
    const ch = src[i];
    if (ch === '"' || ch === "'") {
      const q = ch;
      i++;
      let s = '';
      while (i < n && src[i] !== q) {
        if (src[i] === '\\' && i + 1 < n) {
          const nx = src[++i];
          s += nx === 'n' ? '\n' : nx === 't' ? '\t' : nx;
        } else {
          s += src[i];
        }
        i++;
      }
      if (i < n) i++;
      toks.push({ k: 'str', v: s });
      continue;
    }
    const two = src.slice(i, i + 2);
    if (['&&', '||', '==', '!=', '>=', '<=', '!~'].includes(two)) {
      toks.push({ k: 'op', v: two });
      i += 2;
      continue;
    }
    const prevTok = toks[toks.length - 1];
    if (ch === '/' && (!prevTok || (prevTok.k === 'op' && !['+', '-', '*', '/', '%', ')'].includes(prevTok.v)))) {
      i++;
      let pat = '';
      while (i < n && src[i] !== '/') {
        if (src[i] === '\\' && i + 1 < n) {
          pat += src[i] + src[i + 1];
          i += 2;
        } else {
          pat += src[i++];
        }
      }
      if (i < n) i++;
      toks.push({ k: 're', v: pat });
      continue;
    }
    if (/[0-9]/.test(ch) || (ch === '.' && i + 1 < n && /[0-9]/.test(src[i + 1]))) {
      let j = i;
      while (j < n && /[0-9.]/.test(src[j])) j++;
      toks.push({ k: 'num', v: Number(src.slice(i, j)) });
      i = j;
      continue;
    }
    if (/[A-Za-z_]/.test(ch)) {
      let j = i;
      while (j < n && /[A-Za-z0-9_]/.test(src[j])) j++;
      toks.push({ k: 'id', v: src.slice(i, j) });
      i = j;
      continue;
    }
    toks.push({ k: 'op', v: ch });
    i++;
  }
  return toks;
}

function awkTruthy(v: number | string): boolean {
  if (typeof v === 'number') return v !== 0 && !Number.isNaN(v);
  return v !== '';
}

function evalAwkExpr(expr: string, fields: string[], vars: Record<string, number | string>): number | string {
  const toks = tokenizeAwk(expr.trim());
  if (!toks.length) return '';
  let pos = 0;
  const peek = () => toks[pos];
  const eat = (op?: string): AwkTok | undefined => {
    const t = toks[pos];
    if (!t) return undefined;
    if (op !== undefined && (t.k !== 'op' || t.v !== op)) return undefined;
    pos++;
    return t;
  };

  const parseOr = (): number | string => {
    let left = parseAnd();
    while (eat('||')) {
      const right = parseAnd();
      left = awkTruthy(left) || awkTruthy(right) ? 1 : 0;
    }
    return left;
  };

  const parseAnd = (): number | string => {
    let left = parseCmp();
    while (eat('&&')) {
      const right = parseCmp();
      left = awkTruthy(left) && awkTruthy(right) ? 1 : 0;
    }
    return left;
  };

  const parseCmp = (): number | string => {
    const left = parseConcat();
    const t = peek();
    if (t?.k === 'op' && ['==', '!=', '>=', '<=', '>', '<', '~', '!~'].includes(t.v)) {
      pos++;
      if (t.v === '~' || t.v === '!~') {
        const rhs = peek()?.k === 're' ? (pos++, (toks[pos - 1] as { k: 're'; v: string }).v) : String(parseConcat());
        let ok = false;
        try {
          ok = userRegExp(rhs).test(String(left));
        } catch {
          ok = false;
        }
        return (t.v === '~' ? ok : !ok) ? 1 : 0;
      }
      const right = parseConcat();
      const ln = Number(left);
      const rn = Number(right);
      const bothNum = String(left).trim() !== '' && String(right).trim() !== '' && Number.isFinite(ln) && Number.isFinite(rn);
      const a = bothNum ? ln : String(left);
      const b = bothNum ? rn : String(right);
      let ok = false;
      switch (t.v) {
        case '==': ok = a === b; break;
        case '!=': ok = a !== b; break;
        case '>': ok = a > b; break;
        case '>=': ok = a >= b; break;
        case '<': ok = a < b; break;
        case '<=': ok = a <= b; break;
      }
      return ok ? 1 : 0;
    }
    return left;
  };

  const isPrimaryStart = (t: AwkTok | undefined): boolean =>
    Boolean(t && (t.k === 'num' || t.k === 'str' || t.k === 'id' || t.k === 're' || (t.k === 'op' && (t.v === '$' || t.v === '(' || t.v === '!'))));

  const parseConcat = (): number | string => {
    let left = parseAdd();
    while (isPrimaryStart(peek())) {
      const right = parseAdd();
      left = `${left}${right}`;
    }
    return left;
  };

  const parseAdd = (): number | string => {
    let left = parseMul();
    while (peek()?.k === 'op' && (peek()!.v === '+' || peek()!.v === '-')) {
      const op = pos < toks.length ? toks[pos++].v : '+';
      const right = parseMul();
      const a = Number(left) || 0;
      const b = Number(right) || 0;
      left = op === '+' ? a + b : a - b;
    }
    return left;
  };

  const parseMul = (): number | string => {
    let left = parseUnary();
    while (peek()?.k === 'op' && (peek()!.v === '*' || peek()!.v === '/' || peek()!.v === '%')) {
      const op = toks[pos++].v;
      const right = parseUnary();
      const a = Number(left) || 0;
      const b = Number(right) || 0;
      left = op === '*' ? a * b : op === '/' ? (b === 0 ? 0 : a / b) : b === 0 ? 0 : a % b;
    }
    return left;
  };

  const parseUnary = (): number | string => {
    if (eat('!')) return awkTruthy(parseUnary()) ? 0 : 1;
    if (eat('-')) return -(Number(parseUnary()) || 0);
    if (eat('+')) return +(Number(parseUnary()) || 0);
    if (eat('$')) {
      const idx = Math.trunc(Number(parseUnary()) || 0);
      return idx >= 0 ? fields[idx] ?? '' : '';
    }
    return parsePrimary();
  };

  const parsePrimary = (): number | string => {
    const t = peek();
    if (!t) return '';
    if (t.k === 'num') {
      pos++;
      return t.v;
    }
    if (t.k === 'str') {
      pos++;
      return t.v;
    }
    if (t.k === 're') {
      pos++;
      try {
        return userRegExp(t.v).test(fields[0] ?? '') ? 1 : 0;
      } catch {
        return 0;
      }
    }
    if (t.k === 'op' && t.v === '(') {
      pos++;
      const v = parseOr();
      eat(')');
      return v;
    }
    if (t.k === 'id') {
      pos++;
      return Object.prototype.hasOwnProperty.call(vars, t.v) ? vars[t.v] : '';
    }
    pos++;
    return '';
  };

  return parseOr();
}

function evalAwkCond(cond: string, fields: string[], vars: Record<string, number | string>): boolean {
  const t = cond.trim();
  if (!t) return true;
  return awkTruthy(evalAwkExpr(t, fields, vars));
}

function execAwkBody(body: string, fields: string[], vars: Record<string, number | string>, out: string[]): void {
  const stmts = body.split(/[;\n]/).map((s) => s.trim()).filter(Boolean);
  for (const s of stmts) {
    if (s === 'print') {
      out.push(fields[0] ?? '');
      continue;
    }
    if (s.startsWith('print ')) {
      const argStr = s.slice(6).trim();
      // 逗號分隔輸出欄位（預設空白分隔）
      const parts: string[] = [];
      let cur = '';
      let q = '';
      for (const ch of argStr) {
        if (q) {
          cur += ch;
          if (ch === q) q = '';
        } else if (ch === '"' || ch === "'") {
          q = ch;
          cur += ch;
        } else if (ch === ',') {
          parts.push(cur);
          cur = '';
        } else cur += ch;
      }
      if (cur.trim()) parts.push(cur);
      out.push(parts.map((p) => String(evalAwkExpr(p, fields, vars))).join(' '));
      continue;
    }
    const inc = /^([A-Za-z_][A-Za-z0-9_]*)\s*\+\+$/.exec(s);
    if (inc) {
      vars[inc[1]] = (Number(vars[inc[1]]) || 0) + 1;
      continue;
    }
    const assign = /^([A-Za-z_][A-Za-z0-9_]*)\s*(\+=|-=|=)\s*(.+)$/.exec(s);
    if (assign) {
      const val = evalAwkExpr(assign[3], fields, vars);
      if (assign[2] === '+=') vars[assign[1]] = (Number(vars[assign[1]]) || 0) + (Number(val) || 0);
      else if (assign[2] === '-=') vars[assign[1]] = (Number(vars[assign[1]]) || 0) - (Number(val) || 0);
      else vars[assign[1]] = val;
    }
  }
}

function runAwkProgram(program: string, lines: string[], sep: string | null): string[] {
  const blocks: Array<{ kind: 'BEGIN' | 'END' | 'RULE'; cond: string; body: string }> = [];
  let i = 0;
  const src = program.trim();
  while (i < src.length) {
    while (i < src.length && /\s/.test(src[i])) i++;
    if (i >= src.length) break;
    const brace = src.indexOf('{', i);
    if (brace < 0) {
      // 只有條件沒有 body → 預設 {print}
      blocks.push({ kind: 'RULE', cond: src.slice(i).trim(), body: 'print' });
      break;
    }
    const head = src.slice(i, brace).trim();
    let depth = 1;
    let j = brace + 1;
    while (j < src.length && depth > 0) {
      if (src[j] === '{') depth++;
      else if (src[j] === '}') depth--;
      j++;
    }
    const body = src.slice(brace + 1, j - 1).trim();
    if (head === 'BEGIN') blocks.push({ kind: 'BEGIN', cond: '', body });
    else if (head === 'END') blocks.push({ kind: 'END', cond: '', body });
    else blocks.push({ kind: 'RULE', cond: head, body });
    i = j;
  }

  const vars: Record<string, number | string> = { NR: 0, NF: 0 };
  const out: string[] = [];
  for (const b of blocks) if (b.kind === 'BEGIN') execAwkBody(b.body, [''], vars, out);
  lines.forEach((rawLine, idx) => {
    const cols = sep ? rawLine.split(sep) : rawLine.trim() ? rawLine.trim().split(/\s+/) : [];
    const fields = [rawLine, ...cols];
    vars.NR = idx + 1;
    vars.NF = cols.length;
    for (const b of blocks) {
      if (b.kind === 'RULE' && evalAwkCond(b.cond, fields, vars)) {
        execAwkBody(b.body, fields, vars, out);
      }
    }
  });
  for (const b of blocks) if (b.kind === 'END') execAwkBody(b.body, [''], vars, out);
  return out;
}

// ───────────────────────── jq 解析與執行 ─────────────────────────

function splitJqPipes(filter: string): string[] {
  const parts: string[] = [];
  let cur = '';
  let depth = 0;
  let q = '';
  for (const ch of filter) {
    if (q) {
      cur += ch;
      if (ch === q) q = '';
    } else if (ch === '"' || ch === "'") {
      q = ch;
      cur += ch;
    } else if (ch === '(' || ch === '[') {
      depth++;
      cur += ch;
    } else if (ch === ')' || ch === ']') {
      depth--;
      cur += ch;
    } else if (ch === '|' && depth === 0) {
      parts.push(cur.trim());
      cur = '';
    } else cur += ch;
  }
  if (cur.trim()) parts.push(cur.trim());
  return parts;
}

function evalJqStep(values: unknown[], step: string): unknown[] {
  const t = step.trim();
  if (!t || t === '.') return values;
  if (t === 'length') {
    return values.map((v) => (Array.isArray(v) || typeof v === 'string' ? v.length : v && typeof v === 'object' ? Object.keys(v).length : 0));
  }
  if (t === 'keys') {
    return values.map((v) => (v && typeof v === 'object' ? Object.keys(v as Record<string, unknown>).sort() : []));
  }
  const sel = /^select\((.+)\)$/.exec(t);
  if (sel) {
    const expr = sel[1].trim();
    const cmp = /^(.+?)\s*(==|!=|>=|<=|>|<)\s*(.+)$/.exec(expr);
    if (!cmp) return values.filter((v) => Boolean(evalJqStep([v], expr)[0]));
    return values.filter((v) => {
      const lv = evalJqStep([v], cmp[1].trim())[0];
      let rv: unknown;
      try {
        rv = JSON.parse(cmp[3].trim());
      } catch {
        rv = evalJqStep([v], cmp[3].trim())[0];
      }
      switch (cmp[2]) {
        case '==': return lv === rv;
        case '!=': return lv !== rv;
        case '>': return Number(lv) > Number(rv);
        case '>=': return Number(lv) >= Number(rv);
        case '<': return Number(lv) < Number(rv);
        case '<=': return Number(lv) <= Number(rv);
        default: return false;
      }
    });
  }
  // 鏈式存取：.beacons[]、.a.b[0]、.[0]、.[-1]、.[]
  const tokens: Array<{ kind: 'prop'; name: string } | { kind: 'iter' } | { kind: 'idx'; n: number }> = [];
  let rest = t;
  while (rest.length) {
    if (rest.startsWith('.[]')) {
      tokens.push({ kind: 'iter' });
      rest = rest.slice(3);
    } else if (rest.startsWith('[]')) {
      tokens.push({ kind: 'iter' });
      rest = rest.slice(2);
    } else if (/^\.?\[-?\d+\]/.test(rest)) {
      const m = /^\.?\[(-?\d+)\]/.exec(rest)!;
      tokens.push({ kind: 'idx', n: Number(m[1]) });
      rest = rest.slice(m[0].length);
    } else if (/^\.[A-Za-z0-9_-]+/.test(rest)) {
      const m = /^\.([A-Za-z0-9_-]+)/.exec(rest)!;
      tokens.push({ kind: 'prop', name: m[1] });
      rest = rest.slice(m[0].length);
    } else if (rest === '.') {
      rest = '';
    } else {
      throw new Error((isEngineEnglish() ? `jq: Unsupported filter '${step}'` : `jq: 不支援的篩選語法 '${step}'`));
    }
  }
  let cur = values;
  for (const tok of tokens) {
    const next: unknown[] = [];
    for (const v of cur) {
      if (tok.kind === 'prop') {
        if (Array.isArray(v)) {
          throw new Error(`jq: error: Cannot index array with "${tok.name}"`);
        }
        next.push(v && typeof v === 'object' ? (v as Record<string, unknown>)[tok.name] ?? null : null);
      } else if (tok.kind === 'iter') {
        if (Array.isArray(v)) next.push(...v);
        else if (v && typeof v === 'object') next.push(...Object.values(v as Record<string, unknown>));
      } else if (tok.kind === 'idx') {
        if (Array.isArray(v)) {
          const i = tok.n < 0 ? v.length + tok.n : tok.n;
          next.push(i >= 0 && i < v.length ? v[i] : null);
        } else {
          next.push(null);
        }
      }
    }
    cur = next;
  }
  return cur;
}

// ───────────────────────── YAML 格式驗證器 ─────────────────────────

export interface YamlCheckResult {
  ok: boolean;
  errors: string[];
  name?: string;
}

export function validateYaml(text: string): YamlCheckResult {
  const errors: string[] = [];
  const rawLines = text.replace(/\r\n/g, '\n').split('\n');
  let docName: string | undefined;

  interface BlockCtx {
    indent: number;
    kind: 'map' | 'seq';
    childIndent: number | null;
    itemSubIndent: number | null;
  }
  const stack: BlockCtx[] = [{ indent: 0, kind: 'map', childIndent: 0, itemSubIndent: null }];

  rawLines.forEach((raw, idx) => {
    const ln = idx + 1;
    if (!raw.trim() || raw.trim().startsWith('#')) return;
    if (/^\t/.test(raw) || raw.includes('\t')) {
      errors.push((isEngineEnglish() ? `Line ${ln}: Tab found. YAML indentation must use spaces.` : `第 ${ln} 行：偵測到 Tab 字元（YAML 只能用空白格縮排，不可使用 Tab）`));
      return;
    }
    const indent = /^ */.exec(raw)![0].length;
    const trimmed = raw.trim();

    // 退回上層縮排
    while (stack.length > 1 && indent < stack[stack.length - 1].indent) {
      stack.pop();
    }
    const top = stack[stack.length - 1];

    const isListItem = trimmed === '-' || trimmed.startsWith('- ');
    const badListItem = /^-\S/.test(trimmed);
    if (badListItem) {
      errors.push((isEngineEnglish() ? `Line ${ln}: Add a space after the list marker '-' (got: ${trimmed})` : `第 ${ln} 行：清單項目「-」後面必須空一格（收到：${trimmed}）`));
      return;
    }

    if (isListItem) {
      if (top.kind === 'map' && top.childIndent === null) {
        top.kind = 'seq';
        top.childIndent = indent;
        top.indent = indent;
      } else if (top.kind === 'seq') {
        if (indent !== top.indent) {
          errors.push((isEngineEnglish() ? `Line ${ln}: List item has ${indent} spaces of indentation. Expected ${top.indent}.` : `第 ${ln} 行：清單項目縮排不一致（目前 ${indent} 格空白，預期應對齊 ${top.indent} 格空白）`));
        }
      } else if (indent !== top.indent) {
        errors.push((isEngineEnglish() ? `Line ${ln}: List entry has ${indent} spaces of indentation. Expected ${top.indent}.` : `第 ${ln} 行：清單項目縮排不對齊（目前 ${indent} 格空白，預期 ${top.indent} 格）`));
      }
      const rest = trimmed.slice(2).trim();
      if (rest) {
        if (rest.includes(':') && !/^[^:]+:\s/.test(rest) && !rest.endsWith(':')) {
          errors.push((isEngineEnglish() ? `Line ${ln}: Missing space after the colon (got: ${rest})` : `第 ${ln} 行：冒號後面少了空白（收到：${rest}）`));
        }
        top.itemSubIndent = indent + 2;
      }
      return;
    }

    // 鍵值對檢查
    const colon = trimmed.indexOf(':');
    if (colon < 0) {
      errors.push((isEngineEnglish() ? `Line ${ln}: Missing ':' between key and value (got: ${trimmed})` : `第 ${ln} 行：缺少冒號「:」鍵值對格式（收到：${trimmed}）`));
      return;
    }
    const key = trimmed.slice(0, colon).trim();
    const afterColon = trimmed.slice(colon + 1);
    if (afterColon.length > 0 && !afterColon.startsWith(' ')) {
      errors.push((isEngineEnglish() ? `Line ${ln}: Missing space after the colon. Use "${key}: ${afterColon.trim()}".` : `第 ${ln} 行：冒號後面少了空白（請改為「${key}: ${afterColon.trim()}」）`));
    }
    const val = afterColon.trim();
    if (indent === 0 && key === 'name' && val) docName = val.replace(/^['"]|['"]$/g, '');

    if (top.kind === 'seq') {
      if (top.itemSubIndent !== null && indent !== top.itemSubIndent) {
        errors.push((isEngineEnglish() ? `Line ${ln}: This field has ${indent} spaces of indentation. Use ${top.itemSubIndent} to align with the fields above.` : `第 ${ln} 行：清單項目底下的欄位縮排不對齊（目前 ${indent} 格空白，應為 ${top.itemSubIndent} 格以對齊上方欄位）`));
      }
    } else {
      if (top.childIndent === null) {
        if (indent <= top.indent) {
          errors.push((isEngineEnglish() ? `Line ${ln}: Nested field is not indented far enough (${indent} spaces).` : `第 ${ln} 行：子欄位縮排不足（目前 ${indent} 格空白）`));
        } else {
          top.childIndent = indent;
          top.indent = indent;
        }
      } else if (indent !== top.indent) {
        errors.push((isEngineEnglish() ? `Line ${ln}: This field has ${indent} spaces of indentation. Use ${top.indent} to align with other fields at this level.` : `第 ${ln} 行：同層欄位縮排不一致（目前 ${indent} 格空白，應對齊 ${top.indent} 格空白）`));
      }
    }

    // 若冒號後面沒有值，開啟新的子層區塊
    if (val === '') {
      stack.push({ indent: indent + 1, kind: 'map', childIndent: null, itemSubIndent: null });
    }
  });

  return { ok: errors.length === 0, errors, name: docName };
}

// ───────────────────────── 離線 yamllint 檢查器 ─────────────────────────

export interface YamlLintIssue {
  line: number;
  column: number;
  level: 'error' | 'warning';
  rule: string;
  message: string;
}

export interface YamlLintResult {
  ok: boolean;
  issues: YamlLintIssue[];
}

function findUnclosedQuote(str: string): { quote: '"' | "'"; offset: number } | null {
  let inSingle = false;
  let inDouble = false;
  let quoteStart = -1;
  for (let i = 0; i < str.length; i++) {
    const ch = str[i];
    if (inDouble) {
      if (ch === '\\') {
        i++;
        continue;
      }
      if (ch === '"') {
        inDouble = false;
        quoteStart = -1;
      }
      continue;
    }
    if (inSingle) {
      if (ch === "'") {
        if (str[i + 1] === "'") {
          i++;
          continue;
        }
        inSingle = false;
        quoteStart = -1;
      }
      continue;
    }
    if (ch === '#' && (i === 0 || /\s/.test(str[i - 1]))) break;
    if (ch === '"') {
      inDouble = true;
      quoteStart = i;
    } else if (ch === "'") {
      inSingle = true;
      quoteStart = i;
    }
  }
  if (inDouble) return { quote: '"', offset: quoteStart };
  if (inSingle) return { quote: "'", offset: quoteStart };
  return null;
}

/** 找出引號與註解之外的第一個鍵值分隔冒號位置；找不到回傳 -1。 */
function findKeyColonOutsideQuotes(str: string): number {
  let inSingle = false;
  let inDouble = false;
  for (let i = 0; i < str.length; i++) {
    const ch = str[i];
    if (inDouble) {
      if (ch === '\\') {
        i++;
        continue;
      }
      if (ch === '"') inDouble = false;
      continue;
    }
    if (inSingle) {
      if (ch === "'") {
        if (str[i + 1] === "'") {
          i++;
          continue;
        }
        inSingle = false;
      }
      continue;
    }
    if (ch === '#' && (i === 0 || /\s/.test(str[i - 1]))) break;
    if (ch === '"') {
      inDouble = true;
    } else if (ch === "'") {
      inSingle = true;
    } else if (ch === ':') {
      return i;
    }
  }
  return -1;
}

function stripInlineComment(str: string): string {
  let inSingle = false;
  let inDouble = false;
  for (let i = 0; i < str.length; i++) {
    const ch = str[i];
    if (inDouble) {
      if (ch === '\\') {
        i++;
        continue;
      }
      if (ch === '"') inDouble = false;
      continue;
    }
    if (inSingle) {
      if (ch === "'") {
        if (str[i + 1] === "'") {
          i++;
          continue;
        }
        inSingle = false;
      }
      continue;
    }
    if (ch === '#' && (i === 0 || /\s/.test(str[i - 1]))) {
      return str.slice(0, i).trim();
    }
    if (ch === '"') inDouble = true;
    else if (ch === "'") inSingle = true;
  }
  return str.trim();
}

export function lintYaml(text: string): YamlLintResult {
  const issues: YamlLintIssue[] = [];
  const rawLines = text.replace(/\r\n/g, '\n').split('\n');

  const hasContent = rawLines.some((l) => l.trim().length > 0 && !l.trim().startsWith('#'));
  if (!hasContent) {
    issues.push({
      line: 1,
      column: 1,
      level: 'warning',
      rule: 'empty-file',
      message: engineText(
        '空檔案警告：檔案沒有任何 YAML 內容（空檔案或僅含註解）',
        'warning: file is empty or contains only comments',
      ),
    });
    return { ok: true, issues };
  }

  interface LintScope {
    indent: number;
    parentIndent: number;
    kind: 'map' | 'seq';
    childIndent: number | null;
    itemSubIndent: number | null;
    keys: Set<string>;
  }

  let stack: LintScope[] = [
    { indent: 0, parentIndent: -2, kind: 'map', childIndent: 0, itemSubIndent: null, keys: new Set() },
  ];
  let blockScalarParentIndent: number | null = null;

  for (let idx = 0; idx < rawLines.length; idx++) {
    const raw = rawLines[idx];
    const ln = idx + 1;
    const trimmed = raw.trim();

    if (!trimmed) continue;

    // 跳過多行純文字區塊（| 或 >）內的文字行
    if (blockScalarParentIndent !== null) {
      const leadSpaces = /^ */.exec(raw)![0].length;
      if (leadSpaces > blockScalarParentIndent) continue;
      blockScalarParentIndent = null;
    }

    if (trimmed.startsWith('#')) continue;

    // 1. Tab 字元縮排偵測
    const leadingWs = /^[ \t]*/.exec(raw)![0];
    if (leadingWs.includes('\t')) {
      const tabCol = raw.indexOf('\t') + 1;
      issues.push({
        line: ln,
        column: tabCol,
        level: 'error',
        rule: 'syntax',
        message: engineText(
          "syntax error: found character '\\t'（YAML 不可使用 Tab 縮排，請改用空白格）",
          "syntax error: found character '\\t' that cannot start any token (use spaces for indentation)",
        ),
      });
      continue;
    }

    const indent = leadingWs.length;

    // 多文件分隔標記（--- / ...）重置頂層作用域
    if (indent === 0 && (trimmed === '---' || trimmed === '...')) {
      stack = [{ indent: 0, parentIndent: -2, kind: 'map', childIndent: 0, itemSubIndent: null, keys: new Set() }];
      continue;
    }

    // 2. 未閉合單／雙引號
    const unclosed = findUnclosedQuote(trimmed);
    if (unclosed) {
      issues.push({
        line: ln,
        column: indent + unclosed.offset + 1,
        level: 'error',
        rule: 'quoted-strings',
        message: engineText(
          `未閉合的${unclosed.quote === '"' ? '雙' : '單'}引號（${unclosed.quote}）`,
          `unclosed ${unclosed.quote === '"' ? 'double' : 'single'} quote (${unclosed.quote})`,
        ),
      });
    }

    // 3. 奇數縮排檢查
    const isOddIndent = indent % 2 !== 0;
    if (isOddIndent) {
      issues.push({
        line: ln,
        column: 1,
        level: 'error',
        rule: 'indentation',
        message: engineText(
          `縮排為奇數（${indent} 格空白），YAML 須使用偶數（2 的倍數）空白縮排`,
          `odd indentation (${indent} spaces); expected an even multiple of 2 spaces`,
        ),
      });
    }

    // 退回上層作用域
    while (stack.length > 1 && indent < stack[stack.length - 1].indent) {
      const cur = stack[stack.length - 1];
      // 若尚未確定子層縮排，且這行是與父鍵同層的序列項目（- ...），先留在同一個作用域判斷
      if (cur.childIndent === null && indent === cur.parentIndent && (trimmed === '-' || trimmed.startsWith('- '))) {
        break;
      }
      stack.pop();
    }
    const top = stack[stack.length - 1];

    // 4. 清單符號 '-' 後缺空白
    if (/^-\S/.test(trimmed)) {
      issues.push({
        line: ln,
        column: indent + 1,
        level: 'error',
        rule: 'hyphens',
        message: engineText(
          `清單符號「-」後面缺少空白（收到：${trimmed}）`,
          `missing space after list hyphen '-' (got: ${trimmed})`,
        ),
      });
      continue;
    }

    // 5. 清單項目處理
    if (trimmed === '-' || trimmed.startsWith('- ')) {
      if (top.kind === 'map' && top.childIndent === null) {
        if (!isOddIndent && indent !== top.parentIndent && indent !== top.parentIndent + 2) {
          issues.push({
            line: ln,
            column: 1,
            level: 'error',
            rule: 'indentation',
            message: engineText(
              `縮排層級錯亂（目前 ${indent} 格空白，預期應為 ${top.parentIndent + 2} 格空白）`,
              `wrong indentation: got ${indent} spaces, expected ${top.parentIndent + 2}`,
            ),
          });
        }
        top.kind = 'seq';
        top.childIndent = indent;
        top.indent = indent;
        top.keys = new Set();
        top.itemSubIndent = null;
      } else if (top.kind === 'seq') {
        if (!isOddIndent && indent !== top.indent) {
          issues.push({
            line: ln,
            column: 1,
            level: 'error',
            rule: 'indentation',
            message: engineText(
              `清單項目縮排不一致（目前 ${indent} 格空白，預期應對齊 ${top.indent} 格空白）`,
              `wrong indentation for list item: got ${indent} spaces, expected ${top.indent}`,
            ),
          });
        }
        top.keys = new Set();
        top.itemSubIndent = null;
      } else if (!isOddIndent && indent !== top.indent) {
        issues.push({
          line: ln,
          column: 1,
          level: 'error',
          rule: 'indentation',
          message: engineText(
            `清單項目縮排層級錯亂（目前 ${indent} 格空白，預期應對齊 ${top.indent} 格空白）`,
            `wrong indentation for list entry: got ${indent} spaces, expected ${top.indent}`,
          ),
        });
      }

      const rest = trimmed.slice(2).trim();
      if (rest) {
        const restColon = findKeyColonOutsideQuotes(rest);
        if (restColon > 0) {
          const k = rest.slice(0, restColon).trim();
          const after = rest.slice(restColon + 1);
          if (after.length > 0 && !after.startsWith(' ')) {
            issues.push({
              line: ln,
              column: indent + 2 + restColon + 2,
              level: 'error',
              rule: 'colons',
              message: engineText(
                `鍵值冒號「:」後面缺少空白（請改為「${k}: ${after.trim()}」）`,
                `missing space after colon ':' (expected "${k}: ${after.trim()}")`,
              ),
            });
          }
          if (k) top.keys.add(k);
          top.itemSubIndent = indent + 2;
          const valClean = stripInlineComment(after);
          if (/^[|>][+-]?$/.test(valClean)) {
            blockScalarParentIndent = indent + 2;
          } else if (valClean === '') {
            stack.push({
              indent: indent + 4,
              parentIndent: indent + 2,
              kind: 'map',
              childIndent: null,
              itemSubIndent: null,
              keys: new Set(),
            });
          }
        }
      }
      continue;
    }

    // 6. 鍵值對解析
    const colon = findKeyColonOutsideQuotes(trimmed);
    if (colon < 0) {
      issues.push({
        line: ln,
        column: indent + 1,
        level: 'error',
        rule: 'syntax',
        message: engineText(
          `缺少鍵值分隔冒號「:」（收到：${trimmed}）`,
          `syntax error: missing ':' between key and value (got: ${trimmed})`,
        ),
      });
      continue;
    }

    const key = trimmed.slice(0, colon).trim();
    const afterColon = trimmed.slice(colon + 1);

    // 7. 鍵值冒號後缺空白（如 port:8080）
    if (afterColon.length > 0 && !afterColon.startsWith(' ')) {
      issues.push({
        line: ln,
        column: indent + colon + 2,
        level: 'error',
        rule: 'colons',
        message: engineText(
          `鍵值冒號「:」後面缺少空白（請改為「${key}: ${afterColon.trim()}」）`,
          `missing space after colon ':' (expected "${key}: ${afterColon.trim()}")`,
        ),
      });
    }

    // 8. 縮排層級對齊檢查
    let aligned = true;
    if (top.kind === 'seq') {
      if (top.itemSubIndent !== null && indent !== top.itemSubIndent) {
        aligned = false;
        if (!isOddIndent) {
          issues.push({
            line: ln,
            column: 1,
            level: 'error',
            rule: 'indentation',
            message: engineText(
              `縮排層級錯亂（目前 ${indent} 格空白，預期應為 ${top.itemSubIndent} 格以對齊清單項目欄位）`,
              `wrong indentation: got ${indent} spaces, expected ${top.itemSubIndent} to align with list item fields`,
            ),
          });
        }
      }
    } else if (top.childIndent === null) {
      if (indent <= top.parentIndent || indent > top.parentIndent + 2) {
        aligned = false;
        if (!isOddIndent) {
          issues.push({
            line: ln,
            column: 1,
            level: 'error',
            rule: 'indentation',
            message: engineText(
              `縮排層級錯亂（目前 ${indent} 格空白，預期應為 ${top.parentIndent + 2} 格空白）`,
              `wrong indentation: got ${indent} spaces, expected ${top.parentIndent + 2}`,
            ),
          });
        }
      }
      top.childIndent = indent;
      top.indent = indent;
    } else if (indent !== top.indent) {
      aligned = false;
      if (!isOddIndent) {
        issues.push({
          line: ln,
          column: 1,
          level: 'error',
          rule: 'indentation',
          message: engineText(
            `縮排層級錯亂（目前 ${indent} 格空白，預期應對齊同層的 ${top.indent} 格空白）`,
            `wrong indentation: got ${indent} spaces, expected ${top.indent} to align with sibling keys`,
          ),
        });
      }
    }

    // 9. 同層重複鍵檢查
    if (aligned && key) {
      if (top.keys.has(key)) {
        issues.push({
          line: ln,
          column: indent + 1,
          level: 'error',
          rule: 'key-duplicates',
          message: engineText(
            `同層重複的鍵名「${key}」`,
            `duplication of key "${key}" in mapping`,
          ),
        });
      } else {
        top.keys.add(key);
      }
    }

    const valClean = stripInlineComment(afterColon);
    if (/^[|>][+-]?$/.test(valClean)) {
      blockScalarParentIndent = indent;
    } else if (valClean === '') {
      stack.push({
        indent: indent + 2,
        parentIndent: indent,
        kind: 'map',
        childIndent: null,
        itemSubIndent: null,
        keys: new Set(),
      });
    }
  }

  const hasError = issues.some((it) => it.level === 'error');
  return { ok: !hasError, issues };
}

// ───────────────────────── 匯出指令集 ─────────────────────────

export const EXTRA_COMMANDS: Record<string, Cmd> = {
  id(ctx) {
    const u = ctx.world.user ?? 'apprentice';
    if (u === 'root') ctx.out.push(line('uid=0(root) gid=0(root) groups=0(root)'));
    else if (u === 'guard') ctx.out.push(line('uid=1001(guard) gid=1001(watchtower) groups=1001(watchtower)'));
    else ctx.out.push(line(`uid=1000(${u}) gid=1000(adventurers) groups=1000(adventurers),27(sudo)`));
    ctx.events.push({ type: 'extra', name: 'id', args: [u], ok: true });
    return 0;
  },

  su(ctx, args) {
    const rest = args.filter((a) => a !== '-');
    const target = rest[0] ?? 'root';
    const allowed = new Set(['root', 'apprentice', 'guard']);
    if (!allowed.has(target)) {
      ctx.err.push(line((isEngineEnglish() ? `su: User '${target}' not found (available: guard, root, apprentice)` : `su: 找不到使用者 '${target}'（可用：guard、root、apprentice）`), 'err'));
      return 1;
    }
    const prev = ctx.world.user ?? 'apprentice';
    (ctx.world.userStack ??= []).push(prev);
    ctx.world.user = target;
    if (ctx.world.sh) ctx.world.sh.vars.USER = target;
    ctx.out.push(line((isEngineEnglish() ? `Switched to ${target} (type exit to return to ${prev})` : `已切換身分為 ${target}（輸入 exit 可返回 ${prev}）`), 'info'));
    ctx.events.push({ type: 'extra', name: 'su', args: [target], ok: true });
    return 0;
  },

  chown(ctx, args) {
    const recursive = args.some((a) => a === '-R' || a === '--recursive');
    const rest = args.filter((a) => !a.startsWith('-'));
    if (rest.length < 2) {
      ctx.err.push(line(engineText('chown: 用法：chown 新擁有者 檔案…，例如：sudo chown apprentice tower_key.txt', "Usage: chown <new-owner> <file>..., for example: sudo chown apprentice tower_key.txt"), 'err'));
      return 1;
    }
    if ((ctx.world.user ?? 'apprentice') !== 'root') {
      ctx.err.push(line(engineText('chown: 權限不足（Operation not permitted）。變更檔案擁有者需要國王王璽，請在前面加 sudo', "chown: Operation not permitted. Changing the owner requires root privileges. Use sudo."), 'err'));
      return 1;
    }
    const newOwner = rest[0].split(':')[0];
    const { fs, cwd } = ctx.world;
    let code = 0;
    const setTree = (p: string) => {
      fs.setOwner(p, newOwner);
      if (recursive && fs.isDir(p)) for (const e of fs.children(p)) setTree(e.path);
    };
    for (const t of rest.slice(1)) {
      const p = resolvePath(cwd, t);
      if (!fs.exists(p)) {
        ctx.err.push(line((isEngineEnglish() ? `chown: cannot access '${t}': No such file or directory` : `chown: 無法存取 '${t}'：沒有這個檔案或資料夾`), 'err'));
        code = 1;
        continue;
      }
      setTree(p);
    }
    ctx.events.push({ type: 'extra', name: 'chown', args: rest, ok: code === 0 });
    return code;
  },

  ps(ctx, args) {
    const procs = ensureProcs(ctx.world).filter((p) => p.state !== 'stopped');
    ctx.out.push(segs({ text: 'USER         PID  %CPU  %MEM  STAT  COMMAND', cls: 'dim' }));
    for (const p of procs) {
      const stat = p.cpu > 50 ? 'R+' : 'S';
      const row = `${p.user.padEnd(11)} ${String(p.pid).padStart(4)}  ${p.cpu.toFixed(1).padStart(4)}  ${p.mem.toFixed(1).padStart(4)}  ${stat.padEnd(5)} ${p.cmd}`;
      ctx.out.push(line(row, p.cpu > 50 ? 'warn' : undefined));
    }
    ctx.events.push({ type: 'extra', name: 'ps', args, ok: true });
    return 0;
  },

  top(ctx, args) {
    const procs = ensureProcs(ctx.world).filter((p) => p.state !== 'stopped').sort((a, b) => b.cpu - a.cpu);
    const totalCpu = procs.reduce((s, p) => s + p.cpu, 0);
    ctx.out.push(line((isEngineEnglish() ? `top - Shellandia load monitor (snapshot) | Total CPU load: ${totalCpu.toFixed(1)}% | Running processes: ${procs.length}` : `top - Shellandia 魔力負載監控（快照模式）｜CPU 總負載：${totalCpu.toFixed(1)}%｜運作中程序：${procs.length}`), 'info'));
    ctx.out.push(segs({ text: '  PID USER       %CPU  %MEM  COMMAND', cls: 'dim' }));
    for (const p of procs) {
      const row = `${String(p.pid).padStart(5)} ${p.user.padEnd(10)} ${p.cpu.toFixed(1).padStart(4)}  ${p.mem.toFixed(1).padStart(4)}  ${p.cmd}`;
      ctx.out.push(line(row, p.cpu > 50 ? 'warn' : undefined));
    }
    ctx.events.push({ type: 'extra', name: 'top', args, ok: true });
    return 0;
  },

  kill(ctx, args) {
    let force = false;
    const pids: number[] = [];
    for (const a of args) {
      if (a === '-9' || a === '-KILL' || a === '-SIGKILL') force = true;
      else if (a === '-15' || a === '-TERM' || a === '-SIGTERM') force = false;
      else if (a === '-s') continue;
      else if (/^\d+$/.test(a)) pids.push(Number(a));
      else if (a === 'KILL' || a === 'SIGKILL' || a === '9') force = true;
      else {
        ctx.err.push(line((isEngineEnglish() ? `kill: Unrecognized argument '${a}' (usage: kill <PID> or kill -9 <PID>)` : `kill: 不認得的參數 '${a}'（用法：kill <PID> 或 kill -9 <PID>）`), 'err'));
        return 1;
      }
    }
    if (!pids.length) {
      ctx.err.push(line(engineText('kill: 請提供要終止的程序編號 PID，例如：kill 418 或 kill -9 666', "kill: Specify a process ID, for example: kill 418 or kill -9 666"), 'err'));
      return 1;
    }
    const procs = ensureProcs(ctx.world);
    let code = 0;
    for (const pid of pids) {
      const p = procs.find((x) => x.pid === pid && x.state !== 'stopped');
      if (!p) {
        ctx.err.push(line((isEngineEnglish() ? `kill: (${pid}) - No such process` : `kill: (${pid}) - 找不到這個程序`), 'err'));
        code = 1;
        continue;
      }
      if (p.state === 'stubborn' && !force) {
        ctx.out.push(line((isEngineEnglish() ? `Sent SIGTERM to ${pid} (${p.cmd}), but the process is stuck. Use kill -9 ${pid} to force it to stop.` : `對 ${pid}（${p.cmd}）送出 SIGTERM，但魔像卡死拒絕停機！請改用 kill -9 ${pid} 強制封印。`), 'warn'));
        continue;
      }
      p.state = 'stopped';
      ctx.out.push(line((isEngineEnglish() ? `[${pid}] ${p.cmd} ${force ? engineText('強制封印（SIGKILL）', "was force-killed (SIGKILL)") : engineText('收到停機印（SIGTERM）並停止', "stopped after receiving SIGTERM")}.` : `[${pid}] ${p.cmd} 已${force ? engineText('強制封印（SIGKILL）', "was force-killed (SIGKILL)") : engineText('收到停機印（SIGTERM）並停止', "stopped after receiving SIGTERM")}。`), 'ok'));
    }
    ctx.events.push({ type: 'extra', name: 'kill', args, ok: code === 0 });
    return code;
  },

  jobs(ctx) {
    const list = ensureProcs(ctx.world).filter((p) => p.job !== undefined && p.state !== 'stopped');
    if (!list.length) {
      ctx.out.push(line(engineText('（目前沒有正在背景執行的分身工作）', "(No jobs running in the background)"), 'dim'));
    } else {
      for (const p of list) {
        ctx.out.push(line(`[${p.job}]+  Running                 ${p.cmd} & (PID ${p.pid})`));
      }
    }
    ctx.events.push({ type: 'extra', name: 'jobs', args: [], ok: true });
    return 0;
  },

  mist_scan(ctx) {
    ctx.world.fs.write(join(ctx.world.cwd, 'scan_done.txt'), '霧語森林掃描完成：異常區域已標記！\n');
    ctx.out.push(line(engineText('霧氣掃描完成！（提示：想讓它不卡住終端機在背景跑，可以在後面加 &：mist_scan &）', "Mistwood scan complete. Add & to run it in the background: mist_scan &"), 'info'));
    return 0;
  },

  apt(ctx, args) {
    const sub = args[0];
    if (!sub) {
      ctx.err.push(line(engineText('apt: 用法：sudo apt update 或 sudo apt install <套件名>', "Usage: sudo apt update or sudo apt install <package>"), 'err'));
      return 1;
    }
    if ((ctx.world.user ?? 'apprentice') !== 'root') {
      ctx.err.push(line((isEngineEnglish() ? `E: Could not open lock file (Permission denied). Run system package commands with sudo, for example: sudo apt ${args.join(' ')}` : `E: 無法開啟鎖定檔（權限不足）——系統套件操作請加上 sudo，例如：sudo apt ${args.join(' ')}`), 'err'));
      return 100;
    }
    if (sub === 'update') {
      ctx.world.aptUpdated = true;
      ctx.out.push(line(engineText('讀取王國官方工坊型錄（離線鏡像）：shellandia-main...', "Reading the official Shellandia package catalog (offline mirror): shellandia-main..."), 'dim'));
      ctx.out.push(line(engineText('已更新套件清單，發現可用法器：rune-radar (1.2.0)', "Package lists updated. Available tool: rune-radar (1.2.0)"), 'ok'));
      ctx.events.push({ type: 'extra', name: 'apt', args, ok: true });
      return 0;
    }
    if (sub === 'install') {
      const pkg = args.find((a, i) => i > 0 && !a.startsWith('-'));
      if (!pkg) {
        ctx.err.push(line(engineText('apt install: 請指定要安裝的套件名稱，例如：sudo apt install rune-radar', "apt install: Specify a package name, for example: sudo apt install rune-radar"), 'err'));
        return 1;
      }
      const catalog: Record<string, string> = {
        'rune-radar': engineText('地脈掃描儀 1.2.0', "Ground survey tool 1.2.0"),
        jq: engineText('晶石 JSON 解析器 1.7', "JSON processor 1.7"),
        tree: engineText('全景枝圖工具 2.1', "Directory tree viewer 2.1"),
      };
      if (!catalog[pkg]) {
        ctx.err.push(line((isEngineEnglish() ? `E: Unable to locate package '${pkg}'` : `E: 找不到套件 '${pkg}'`), 'err'));
        return 100;
      }
      const pkgs = (ctx.world.pkgs ??= []);
      if (!pkgs.includes(pkg)) pkgs.push(pkg);
      ctx.out.push(line((isEngineEnglish() ? `Installing ${pkg} (${catalog[pkg]})...` : `正在召喚並安裝 ${pkg}（${catalog[pkg]}）...`), 'dim'));
      ctx.out.push(line((isEngineEnglish() ? `Installation complete. Run ${pkg} to start it.` : `安裝完成！現在可直接輸入 ${pkg} 啟動。`), 'ok'));
      ctx.events.push({ type: 'extra', name: 'apt', args, ok: true });
      return 0;
    }
    ctx.err.push(line((isEngineEnglish() ? `apt: This simulator supports apt update and apt install (got '${sub}')` : `apt: 這個遊戲模擬 apt update 與 apt install（收到 '${sub}'）`), 'err'));
    return 1;
  },

  'rune-radar'(ctx) {
    if (!ctx.world.pkgs?.includes('rune-radar')) {
      ctx.err.push(line(engineText('rune-radar: 尚未安裝這套法器。先用 sudo apt update && sudo apt install rune-radar 召喚它！', "rune-radar: This tool is not installed. Run sudo apt update && sudo apt install rune-radar."), 'err'));
      return 127;
    }
    ctx.out.push(line(engineText('⚡ 地脈掃描完成：第三礦道發現古老晶石！', "⚡ Survey complete: an ancient crystal was found in the third mine tunnel."), 'ok'));
    ctx.events.push({ type: 'extra', name: 'rune-radar', args: [], ok: true });
    return 0;
  },

  tar(ctx, args) {
    if (!args.length) {
      ctx.err.push(line(engineText('tar: 用法：tar -czf 壓縮檔.tar.gz 資料夾（打包）或 tar -xzf 壓縮檔.tar.gz（解包）', "Usage: tar -czf archive.tar.gz directory (create) or tar -xzf archive.tar.gz (extract)"), 'err'));
      return 1;
    }
    let flags = '';
    let changeDir: string | null = null;
    const rest: string[] = [];
    for (let i = 0; i < args.length; i++) {
      const a = args[i];
      if ((a === '-C' || a === '--directory') && i + 1 < args.length) {
        changeDir = args[++i];
      } else if (a.startsWith('--directory=')) {
        changeDir = a.slice('--directory='.length);
      } else if (i === 0 && !a.startsWith('-') && /^[cxztvfz]+$/.test(a)) {
        flags += a;
      } else if (a.startsWith('-')) {
        flags += a.slice(1);
      } else {
        rest.push(a);
      }
    }
    const create = flags.includes('c');
    const extract = flags.includes('x');
    const list = flags.includes('t');
    const verbose = flags.includes('v');
    const archiveArg = rest[0];
    if (!archiveArg) {
      ctx.err.push(line(engineText('tar: 請指定壓縮檔名稱（搭配 -f）', "tar: Specify an archive name with -f"), 'err'));
      return 1;
    }
    const { fs, cwd } = ctx.world;
    const archivePath = resolvePath(cwd, archiveArg);

    if (create) {
      const targets = rest.slice(1);
      if (!targets.length) {
        ctx.err.push(line(engineText('tar: 請指定要打包的檔案或資料夾，例如：tar -czf supply.tar.gz supply_pack', "tar: Specify files or directories to archive, for example: tar -czf supply.tar.gz supply_pack"), 'err'));
        return 1;
      }
      // 沒有原型的物件：檔名叫 __proto__ 也只是普通的鍵
      const files = Object.create(null) as Record<string, string>;
      const dirs: string[] = [];
      for (const t of targets) {
        const p = resolvePath(cwd, t);
        if (!fs.exists(p)) {
          ctx.err.push(line((isEngineEnglish() ? `tar: ${t}: No such file or directory` : `tar: ${t}：沒有這個檔案或資料夾`), 'err'));
          return 1;
        }
        // 讀不到的檔案不能打包（不然 tar 就成了偷看 /root 的後門）
        const inside = fs.isFile(p) ? [p] : [...fs.files.keys()].filter((f) => isInside(f, p));
        const unreadable = inside.find((f) => !fs.can(f, 'r', ctx.world.user));
        if (unreadable || (fs.isDir(p) && !fs.can(p, 'r', ctx.world.user))) {
          ctx.err.push(line((isEngineEnglish() ? `tar: ${unreadable ?? t}: Cannot read: Permission denied` : `tar: ${unreadable ?? t}：Permission denied（權限不足，無法讀取）`), 'err'));
          return 2;
        }
        const baseName = t.replace(/\/+$/, '');
        if (fs.isFile(p)) {
          files[baseName] = fs.read(p)!;
          if (verbose) ctx.out.push(line(baseName));
        } else {
          dirs.push(baseName);
          for (const d of fs.dirs) {
            if (isInside(d, p) && d !== p) dirs.push(join(baseName, relativeTo(p, d)).replace(/^\//, ''));
          }
          for (const [f, content] of fs.files.entries()) {
            if (isInside(f, p)) {
              const rel = `${baseName}/${relativeTo(p, f)}`;
              files[rel] = content;
              if (verbose) ctx.out.push(line(rel));
            }
          }
        }
      }
      if (!tarWritable(ctx, archivePath)) {
        ctx.err.push(line((isEngineEnglish() ? `tar: ${archiveArg}: Cannot write: Permission denied` : `tar: ${archiveArg}：無法寫入：Permission denied（權限不足）`), 'err'));
        return 2;
      }
      if (fs.exists(archivePath) && isProtectedFor(ctx.world, archivePath, 'overwrite')) {
        ctx.err.push(line(protectMessage('tar', archiveArg, false, 'overwrite'), 'err'));
        return 1;
      }
      fs.write(archivePath, TAR_MAGIC + JSON.stringify({ dirs, files }));
      ctx.events.push({ type: 'write', path: archivePath, append: false });
      ctx.events.push({ type: 'extra', name: 'tar', args, ok: true });
      return 0;
    }

    if (extract || list) {
      if (!fs.isFile(archivePath)) {
        ctx.err.push(line((isEngineEnglish() ? `tar: ${archiveArg}: Archive not found` : `tar: ${archiveArg}：找不到壓縮檔`), 'err'));
        return 1;
      }
      if (!fs.can(archivePath, 'r', ctx.world.user)) {
        ctx.err.push(line((isEngineEnglish() ? `tar: ${archiveArg}: Permission denied` : `tar: ${archiveArg}：Permission denied（權限不足）`), 'err'));
        return 2;
      }
      const raw = fs.read(archivePath)!;
      if (!raw.startsWith(TAR_MAGIC)) {
        ctx.err.push(line((isEngineEnglish() ? `tar: ${archiveArg}: Not a valid tar archive` : `tar: ${archiveArg}：不是有效的 tar 封存檔`), 'err'));
        return 1;
      }
      // 封存檔是一般檔案，玩家可以自己用 echo 偽造：內容一律檢查型別再用
      const data = parseTarData(raw.slice(TAR_MAGIC.length));
      if (!data) {
        ctx.err.push(line((isEngineEnglish() ? `tar: ${archiveArg}: Cannot extract a corrupt archive` : `tar: ${archiveArg}：封存檔內容損毀，無法解開`), 'err'));
        return 2;
      }
      if (list) {
        for (const f of data.files.map(([name]) => name).sort()) ctx.out.push(line(f));
        ctx.events.push({ type: 'extra', name: 'tar', args, ok: true });
        return 0;
      }
      const extractBase = changeDir ? resolvePath(cwd, changeDir) : cwd;
      if (changeDir && !fs.isDir(extractBase)) {
        ctx.err.push(line((isEngineEnglish() ? `tar: ${changeDir}: No such directory` : `tar: ${changeDir}：沒有這個資料夾`), 'err'));
        return 2;
      }
      for (const d of data.dirs) {
        const dp = resolvePath(extractBase, d);
        if (fs.isDir(dp)) continue;
        if (!tarWritable(ctx, dp)) {
          ctx.err.push(line((isEngineEnglish() ? `tar: ${d}: Cannot create directory: Permission denied` : `tar: ${d}：無法建立資料夾：Permission denied（權限不足）`), 'err'));
          return 2;
        }
        fs.mkdirp(dp);
      }
      for (const [rel, content] of data.files) {
        const dest = resolvePath(extractBase, rel);
        if (fs.exists(dest) && isProtectedFor(ctx.world, dest, 'overwrite')) {
          ctx.err.push(line(protectMessage('tar', rel, false, 'overwrite'), 'err'));
          return 1;
        }
        if (fs.isDir(dest) || !tarWritable(ctx, dest)) {
          ctx.err.push(line((isEngineEnglish() ? `tar: ${rel}: Cannot write: Permission denied` : `tar: ${rel}：無法寫入：Permission denied（權限不足）`), 'err'));
          return 2;
        }
        fs.write(dest, content);
        ctx.events.push({ type: 'write', path: dest, append: false });
        if (verbose) ctx.out.push(line(rel));
      }
      ctx.events.push({ type: 'extra', name: 'tar', args, ok: true });
      return 0;
    }

    ctx.err.push(line(engineText('tar: 請指定動作 -c（打包）、-x（解包）或 -t（查看內容）', "tar: Specify -c to create, -x to extract, or -t to list archive contents"), 'err'));
    return 1;
  },

  gzip(ctx, args) {
    const decompress = args.includes('-d');
    const files = args.filter((a) => !a.startsWith('-'));
    if (!files.length) {
      ctx.err.push(line(engineText('gzip: 用法：gzip 檔案 或 gzip -d 檔案.gz', "Usage: gzip <file> or gzip -d <file.gz>"), 'err'));
      return 1;
    }
    const { fs, cwd } = ctx.world;
    for (const f of files) {
      const p = resolvePath(cwd, f);
      if (!fs.isFile(p)) {
        ctx.err.push(line((isEngineEnglish() ? `gzip: ${f}: No such file` : `gzip: ${f}：沒有這個檔案`), 'err'));
        return 1;
      }
      if (isProtectedFor(ctx.world, p, 'remove')) {
        ctx.err.push(line(protectMessage('gzip', f, false, 'remove'), 'err'));
        return 1;
      }
      const c = fs.read(p)!;
      if (decompress) {
        if (!p.endsWith('.gz')) {
          ctx.err.push(line((isEngineEnglish() ? `gzip: ${f}: Not a .gz archive` : `gzip: ${f}：不是 .gz 壓縮檔`), 'err'));
          return 1;
        }
        fs.write(p.slice(0, -3), c);
        fs.remove(p);
      } else {
        fs.write(p + '.gz', c);
        fs.remove(p);
      }
    }
    ctx.events.push({ type: 'extra', name: 'gzip', args, ok: true });
    return 0;
  },

  ln(ctx, args) {
    let symbolic = false;
    let force = false;
    const rest: string[] = [];
    for (const a of args) {
      if (a.startsWith('-') && a.length > 1) {
        for (const ch of a.slice(1)) {
          if (ch === 's') symbolic = true;
          else if (ch === 'f') force = true;
        }
      } else rest.push(a);
    }
    if (!symbolic) {
      ctx.err.push(line(engineText('ln: 這個遊戲請加上 -s 建立符號連結（傳送門），例如：ln -s 目標 連結名', "ln: Use -s to create a symbolic link in this simulator, for example: ln -s target link"), 'err'));
      return 1;
    }
    if (!rest.length || rest.length > 2) {
      ctx.err.push(line(engineText('ln: 用法：ln -s <真實目標> [傳送門名稱]', "Usage: ln -s <target> [link-name]"), 'err'));
      return 1;
    }
    const rawTarget = rest[0];
    const { fs, cwd } = ctx.world;
    let linkPath = rest[1] ? resolvePath(cwd, rest[1]) : join(cwd, basename(rawTarget));
    if (fs.isDir(linkPath) && !fs.isSymlink(linkPath)) {
      linkPath = join(linkPath, basename(rawTarget));
    }
    // 連結本身是建在 linkPath 所在的資料夾：那個資料夾要能寫
    if (fs.isDir(dirname(linkPath)) && !fs.can(dirname(linkPath), 'w', ctx.world.user)) {
      ctx.err.push(line((isEngineEnglish() ? `ln: failed to create symbolic link '${rest[1] ?? basename(rawTarget)}': Permission denied` : `ln: 無法建立符號連結 '${rest[1] ?? basename(rawTarget)}'：Permission denied（權限不足）`), 'err'));
      return 1;
    }
    if (fs.exists(linkPath)) {
      if (!force) {
        ctx.err.push(line((isEngineEnglish() ? `ln: failed to create symbolic link '${rest[1] ?? basename(rawTarget)}': File exists (use -f to overwrite)` : `ln: 無法建立符號連結 '${rest[1] ?? basename(rawTarget)}'：檔案已存在（可加 -f 強制覆蓋）`), 'err'));
        return 1;
      }
      if (isProtectedFor(ctx.world, linkPath, 'overwrite') || isProtectedFor(ctx.world, linkPath, 'remove')) {
        ctx.err.push(line(protectMessage('ln', rest[1] ?? basename(rawTarget), fs.isDir(linkPath), 'overwrite'), 'err'));
        return 1;
      }
      fs.remove(linkPath);
    }
    if (!fs.isDir(dirname(linkPath))) {
      ctx.err.push(line(engineText(`ln: 無法建立符號連結：上層資料夾不存在`, "ln: failed to create symbolic link: Parent directory does not exist"), 'err'));
      return 1;
    }
    fs.symlink(linkPath, rawTarget);
    ctx.events.push({ type: 'extra', name: 'ln', args: [rawTarget, linkPath], ok: true });
    return 0;
  },

  df(ctx, args) {
    const human = args.some((a) => a.includes('h'));
    ctx.out.push(segs({ text: human ? 'Filesystem      Size  Used Avail Use% Mounted on' : 'Filesystem     1K-blocks    Used Available Use% Mounted on', cls: 'dim' }));
    if (human) {
      ctx.out.push(line('/dev/rune0p1     32G   14G   17G  46% /'));
      ctx.out.push(line('/dev/rune0p2     64G   18G   43G  30% /home'));
      ctx.out.push(line('/dev/rune0p3     16G  6.2G  9.1G  41% /var/log'));
      ctx.out.push(line('tmpfs           2.0G   12M  2.0G   1% /tmp'));
    } else {
      ctx.out.push(line('/dev/rune0p1    33554432 14680064 17825792  46% /'));
      ctx.out.push(line('/dev/rune0p2    67108864 18874368 45088768  30% /home'));
    }
    ctx.events.push({ type: 'extra', name: 'df', args, ok: true });
    return 0;
  },

  du(ctx, args) {
    const human = args.some((a) => a.startsWith('-') && a.includes('h'));
    const targets = args.filter((a) => !a.startsWith('-'));
    const list = targets.length ? targets : ['.'];
    const { fs, cwd } = ctx.world;
    const mockSizes: Record<string, [string, number]> = {
      logs_archive: ['420M', 430080],
      blueprints: ['12K', 12],
      notes: ['4.0K', 4],
    };
    for (const t of list) {
      const p = resolvePath(cwd, t);
      if (!fs.exists(p)) {
        ctx.err.push(line((isEngineEnglish() ? `du: cannot access '${t}': No such file or directory` : `du: 無法存取 '${t}'：沒有這個檔案或資料夾`), 'err'));
        return 1;
      }
      const b = basename(p);
      if (mockSizes[b]) {
        const [h, k] = mockSizes[b];
        ctx.out.push(line(`${(human ? h : String(k)).padEnd(8)}${t}`));
        continue;
      }
      let bytes = 0;
      if (fs.isFile(p)) bytes = new TextEncoder().encode(fs.read(p) ?? '').length;
      else {
        for (const [f, c] of fs.files.entries()) if (isInside(f, p)) bytes += new TextEncoder().encode(c).length;
      }
      const kb = Math.max(4, Math.ceil(bytes / 1024));
      ctx.out.push(line(`${(human ? `${kb}K` : String(kb)).padEnd(8)}${t}`));
    }
    ctx.events.push({ type: 'extra', name: 'du', args, ok: true });
    return 0;
  },

  uname(ctx, args) {
    const all = args.includes('-a');
    if (all) ctx.out.push(line('ShellandiaLinux shellandia 6.8.0-rune #1 SMP x86_64 GNU/Linux'));
    else if (args.includes('-r')) ctx.out.push(line('6.8.0-rune'));
    else if (args.includes('-m')) ctx.out.push(line('x86_64'));
    else if (args.includes('-n')) ctx.out.push(line('shellandia'));
    else ctx.out.push(line('ShellandiaLinux'));
    ctx.events.push({ type: 'extra', name: 'uname', args, ok: true });
    return 0;
  },

  sed(ctx, args) {
    let inPlace = false;
    let extended = false;
    const exprs: string[] = [];
    const files: string[] = [];
    for (let i = 0; i < args.length; i++) {
      const a = args[i];
      if (a === '-i') inPlace = true;
      else if (a === '-E' || a === '-r') extended = true;
      else if (a === '-e' && i + 1 < args.length) exprs.push(args[++i]);
      else if (!exprs.length) exprs.push(a);
      else files.push(a);
    }
    if (!exprs.length) {
      ctx.err.push(line(engineText("sed: 用法：sed 's/舊字/新字/g' [檔案]，例如：sed 's/shade/shadow/g' ancient_spells.txt", "Usage: sed 's/old/new/g' [file], for example: sed 's/shade/shadow/g' ancient_spells.txt"), 'err'));
      return 1;
    }
    const allRules: SedRule[] = [];
    for (const ex of exprs) {
      const parsed = parseSedScript(ex, extended);
      if (typeof parsed === 'string') {
        ctx.err.push(line(parsed, 'err'));
        return 1;
      }
      allRules.push(...parsed);
    }
    const inp = readInputs(ctx, files, 'sed');
    if (!inp.ok) return 1;
    const transform = (text: string): string[] => {
      const res: string[] = [];
      for (const l of contentLines(text)) {
        let cur = l;
        let deleted = false;
        for (const r of allRules) {
          if (r.kind === 'del') {
            if (r.re.test(cur)) {
              deleted = true;
              break;
            }
          } else if (r.nth !== undefined) {
            let count = 0;
            cur = cur.replace(r.re, (m, ...groups) => (++count === r.nth ? applySedRep(r.rep ?? '', m, groups) : m));
          } else {
            cur = cur.replace(r.re, (m, ...groups) => applySedRep(r.rep ?? '', m, groups));
          }
        }
        if (!deleted) res.push(cur);
      }
      return res;
    };
    if (inPlace && files.length) {
      for (let idx = 0; idx < files.length; idx++) {
        const f = files[idx];
        const p = resolvePath(ctx.world.cwd, f);
        if (isProtectedFor(ctx.world, p, 'overwrite')) {
          ctx.err.push(line(protectMessage('sed', f, false, 'overwrite'), 'err'));
          return 1;
        }
        const out = transform(inp.texts[idx]);
        ctx.world.fs.write(p, out.length ? out.join('\n') + '\n' : '');
        ctx.events.push({ type: 'write', path: p, append: false });
      }
    } else {
      for (const text of inp.texts) for (const l of transform(text)) ctx.out.push(line(l));
    }
    ctx.events.push({ type: 'extra', name: 'sed', args, ok: true });
    return 0;
  },

  awk(ctx, args) {
    let sep: string | null = null;
    let prog: string | null = null;
    const files: string[] = [];
    for (let i = 0; i < args.length; i++) {
      const a = args[i];
      if (a === '-F' && i + 1 < args.length) sep = args[++i];
      else if (a.startsWith('-F') && a.length > 2) sep = a.slice(2);
      else if (prog === null) prog = a;
      else files.push(a);
    }
    if (prog === null) {
      ctx.err.push(line(engineText("awk: 用法：awk '{print $1, $3}' 檔案", "Usage: awk '{print $1, $3}' file"), 'err'));
      return 1;
    }
    const inp = readInputs(ctx, files, 'awk');
    if (!inp.ok) return 1;
    const lines = inp.texts.flatMap((t) => contentLines(t));
    for (const l of runAwkProgram(prog, lines, sep)) ctx.out.push(line(l));
    ctx.events.push({ type: 'extra', name: 'awk', args, ok: true });
    return 0;
  },

  curl(ctx, args) {
    const sec = detectSensitiveCommand('curl', args, ctx.world);
    if (sec.blocked) {
      redactWorldHistory(ctx.world);
      ctx.err.push(line(formatSecurityWarning(sec.reason!), 'err'));
      return 1;
    }

    let silent = false;
    let verbose = false;
    let method = 'GET';
    let outFile: string | null = null;
    let remoteName = false;
    let maxTimeSec: number | null = null;
    let retryMax = 0;
    const urls: string[] = [];
    const valueFlags = new Set(['-H', '-d', '-u', '-A', '-e', '--header', '--data', '--data-raw', '--data-binary', '--user', '--user-agent']);
    for (let i = 0; i < args.length; i++) {
      const a = args[i];
      if (a === '-o' || a === '--output') {
        if (i + 1 < args.length) outFile = args[++i];
      } else if (a.startsWith('--output=')) {
        outFile = a.slice('--output='.length);
      } else if (a === '-X' || a === '--request') {
        if (i + 1 < args.length) method = args[++i].toUpperCase();
      } else if (a.startsWith('--request=')) {
        method = a.slice('--request='.length).toUpperCase();
      } else if (a === '-m' || a === '--max-time') {
        if (i + 1 < args.length) {
          const parsed = Number(args[++i]);
          if (Number.isFinite(parsed) && parsed > 0) maxTimeSec = parsed;
        }
      } else if (a.startsWith('--max-time=')) {
        const parsed = Number(a.slice('--max-time='.length));
        if (Number.isFinite(parsed) && parsed > 0) maxTimeSec = parsed;
      } else if (a === '--retry') {
        if (i + 1 < args.length) {
          const parsed = Number(args[++i]);
          if (Number.isInteger(parsed) && parsed >= 0) retryMax = parsed;
        }
      } else if (a.startsWith('--retry=')) {
        const parsed = Number(a.slice('--retry='.length));
        if (Number.isInteger(parsed) && parsed >= 0) retryMax = parsed;
      } else if (a === '-O' || a === '--remote-name') {
        remoteName = true;
      } else if (a === '--silent') {
        silent = true;
      } else if (a === '--verbose') {
        verbose = true;
      } else if (valueFlags.has(a)) {
        if (i + 1 < args.length) i++;
      } else if (a.startsWith('--')) {
        // 忽略其他長選項（含 --foo=bar）
      } else if (a.startsWith('-') && a.length > 1) {
        const chars = a.slice(1);
        if (chars.includes('s')) silent = true;
        if (chars.includes('v')) verbose = true;
        if (chars.includes('O')) remoteName = true;
        const oIdx = chars.indexOf('o');
        if (oIdx >= 0) {
          const tail = chars.slice(oIdx + 1);
          if (tail) outFile = tail;
          else if (i + 1 < args.length) outFile = args[++i];
        }
      } else {
        urls.push(a);
      }
    }
    const url = urls[0];
    if (!url) {
      ctx.err.push(line(engineText('curl: 請提供網址，例如：curl -s http://beacon.shellandia/api/status', "curl: Specify a URL, for example: curl -s http://beacon.shellandia/api/status"), 'err'));
      return 2;
    }

    interface SimHttpRes {
      status: number;
      statusText: string;
      latencyMs: number;
      contentType: string;
      body: string;
      host: string;
      port: number;
      reqPath: string;
      recordLog?: (statusTextOverride?: string) => void;
    }

    const resolveEndpoint = (attempt: number): SimHttpRes | { err: string; code: number } | null => {
      const localRes = handleDockerLocalCurl(ctx.world, url, attempt);
      if (localRes.matched && localRes.ok) {
        return localRes;
      }
      const customBody = ctx.world.http?.[url] ?? VIRTUAL_HTTP[url];
      if (customBody !== undefined) {
        const um = /^https?:\/\/([^/:]+)(?::(\d+))?(\/.*)?$/i.exec(url);
        return {
          status: 200,
          statusText: 'OK',
          latencyMs: 38,
          contentType: 'application/json',
          body: customBody,
          host: um?.[1] ?? 'beacon.shellandia',
          port: um?.[2] ? Number(um[2]) : url.startsWith('https://') ? 443 : 80,
          reqPath: um?.[3] ?? '/',
        };
      }
      if (localRes.matched && !localRes.ok) {
        return { err: localRes.err, code: localRes.code };
      }
      const bm = /^https?:\/\/([a-z0-9.-]*\.shellandia)(?::(\d+))?(\/.*)?$/i.exec(url);
      if (bm) {
        const host = bm[1];
        const port = bm[2] ? Number(bm[2]) : url.startsWith('https://') ? 443 : 80;
        const reqPath = bm[3] || '/';
        if (reqPath === '/health' || reqPath === '/api/health') {
          return {
            status: 200,
            statusText: 'OK',
            latencyMs: 35,
            contentType: 'application/json',
            body: JSON.stringify({ status: 'ok', host, path: reqPath, uptime_sec: 3600, latency_ms: 35 }, null, 2),
            host,
            port,
            reqPath,
          };
        }
        if (reqPath === '/slow' || reqPath === '/api/slow') {
          return {
            status: 200,
            statusText: 'OK',
            latencyMs: 2400,
            contentType: 'application/json',
            body: JSON.stringify({ status: 'ok', host, endpoint: reqPath, note: 'simulated high-latency response', latency_ms: 2400 }, null, 2),
            host,
            port,
            reqPath,
          };
        }
        if (reqPath === '/unstable' || reqPath === '/api/unstable') {
          if (attempt < 2) {
            return {
              status: 503,
              statusText: 'Service Unavailable',
              latencyMs: 420,
              contentType: 'application/json',
              body: JSON.stringify({ status: 'error', code: 503, host, message: 'Service temporarily unavailable', attempt: attempt + 1 }, null, 2),
              host,
              port,
              reqPath,
            };
          }
          return {
            status: 200,
            statusText: 'OK',
            latencyMs: 420,
            contentType: 'application/json',
            body: JSON.stringify({ status: 'ok', host, endpoint: reqPath, recovered_on_retry: attempt, latency_ms: 420 }, null, 2),
            host,
            port,
            reqPath,
          };
        }
        if (reqPath === '/metrics' || reqPath === '/api/metrics') {
          return {
            status: 200,
            statusText: 'OK',
            latencyMs: 45,
            contentType: 'application/json',
            body: JSON.stringify({ service: host, rps: 142.5, p95_latency_ms: 48, error_rate: 0.012, uptime_pct: 99.95 }, null, 2),
            host,
            port,
            reqPath,
          };
        }
      }
      return null;
    };

    let finalRes: SimHttpRes | null = null;
    for (let attempt = 0; attempt <= retryMax; attempt++) {
      const r = resolveEndpoint(attempt);
      if (r === null) {
        ctx.err.push(line((isEngineEnglish() ? `curl: (6) Could not connect to '${url}' (offline simulator). Use http://beacon.shellandia/api/status, /health, /slow, /unstable, /metrics, or a running Docker service at http://localhost:<port>.` : `curl: (6) 無法連線至 '${url}'（本遊戲為純離線環境，目前開放王國內網端點：http://beacon.shellandia/api/status、/health、/slow、/unstable、/metrics 或本機已啟動的 Docker 容器 http://localhost:<port>）`), 'err'));
        return 6;
      }
      if ('err' in r) {
        ctx.err.push(line(r.err, 'err'));
        return r.code;
      }
      if (maxTimeSec !== null && r.latencyMs > maxTimeSec * 1000) {
        const limitMs = Math.round(maxTimeSec * 1000);
        r.recordLog?.(`408 Timed out (>${limitMs}ms)`);
        if (verbose) {
          ctx.err.push(line(`*   Trying ${r.host}:${r.port}...`, 'dim'));
          ctx.err.push(line(`* Operation timed out after ${limitMs}ms (simulated latency ${r.latencyMs}ms)`, 'dim'));
        }
        ctx.err.push(line(`curl: (28) Operation timed out after ${limitMs} milliseconds with 0 bytes received`, 'err'));
        return 28;
      }
      r.recordLog?.();
      finalRes = r;
      if (r.status >= 500 && attempt < retryMax) {
        const left = retryMax - attempt;
        ctx.err.push(line(`Warning: Transient problem: HTTP ${r.status} ${r.statusText}. Will retry in 1s. ${left} retries left.`, 'warn'));
        continue;
      }
      break;
    }

    if (!finalRes) return 6;

    if (verbose) {
      const dns = Math.max(2, Math.round(finalRes.latencyMs * 0.15));
      const tcp = Math.max(3, Math.round(finalRes.latencyMs * 0.25));
      const ttfb = Math.max(5, finalRes.latencyMs - dns - tcp);
      ctx.err.push(line(`*   Trying ${finalRes.host}:${finalRes.port}...`, 'dim'));
      ctx.err.push(line(`* Connected to ${finalRes.host} port ${finalRes.port} (simulated offline)`, 'dim'));
      ctx.err.push(line(`> ${method} ${finalRes.reqPath} HTTP/1.1`, 'dim'));
      ctx.err.push(line(`> Host: ${finalRes.host}:${finalRes.port}`, 'dim'));
      ctx.err.push(line(`> User-Agent: curl/8.7.1 (ShellQuest-Offline)`, 'dim'));
      ctx.err.push(line(`< HTTP/1.1 ${finalRes.status} ${finalRes.statusText}`, 'dim'));
      ctx.err.push(line(`< Content-Type: ${finalRes.contentType}`, 'dim'));
      ctx.err.push(line(`< X-Simulated-Latency-Ms: ${finalRes.latencyMs}`, 'dim'));
      ctx.err.push(line(`* Timing: DNS ${dns}ms | TCP ${tcp}ms | TTFB ${ttfb}ms | Total ${finalRes.latencyMs}ms`, 'dim'));
    } else if (!silent) {
      ctx.err.push(line(engineText('  % Total    Received  Time  --:--:--  100%（模擬離線法塔回應）', "  % Total    Received  Time  --:--:--  100% (simulated offline response)"), 'dim'));
    }

    if (finalRes.status >= 500) {
      ctx.err.push(line(`curl: (22) The requested URL returned error: ${finalRes.status} ${finalRes.statusText}`, 'err'));
      ctx.out.push(line(finalRes.body));
      ctx.events.push({ type: 'extra', name: 'curl', args: [url], ok: false });
      return 22;
    }

    const saveName = outFile ?? (remoteName ? url.replace(/\/+$/, '').split('/').pop() || 'index.html' : null);
    if (saveName) {
      const dest = resolvePath(ctx.world.cwd, saveName);
      if (ctx.world.fs.exists(dest) && isProtectedFor(ctx.world, dest, 'overwrite')) {
        ctx.err.push(line(protectMessage('curl', saveName, false, 'overwrite'), 'err'));
        return 23;
      }
      ctx.world.fs.write(dest, finalRes.body);
      ctx.events.push({ type: 'write', path: dest, append: false });
    } else {
      ctx.out.push(line(finalRes.body));
    }
    ctx.events.push({ type: 'extra', name: 'curl', args: [url], ok: true });
    return 0;
  },

  jq(ctx, args) {
    let rawOut = false;
    let compact = false;
    let filter: string | null = null;
    const files: string[] = [];
    for (const a of args) {
      if (a === '-r' || a === '--raw-output') rawOut = true;
      else if (a === '-c' || a === '--compact-output') compact = true;
      else if (filter === null) filter = a;
      else files.push(a);
    }
    if (filter === null) {
      ctx.err.push(line(engineText("jq: 用法：jq '.' 檔案 或 curl -s ... | jq -r '.beacons[] | .name'", "Usage: jq '.' file or curl -s ... | jq -r '.beacons[] | .name'"), 'err'));
      return 2;
    }
    const inp = readInputs(ctx, files, 'jq');
    if (!inp.ok) return 1;
    const combined = inp.texts.join('\n').trim();
    let parsed: unknown;
    try {
      parsed = JSON.parse(combined);
    } catch {
      ctx.err.push(line(engineText('jq: 輸入不是合法的 JSON 格式', "jq: Input is not valid JSON"), 'err'));
      return 4;
    }
    try {
      let values: unknown[] = [parsed];
      for (const step of splitJqPipes(filter)) values = evalJqStep(values, step);
      for (const v of values) {
        if (rawOut && typeof v === 'string') {
          ctx.out.push(line(v));
        } else {
          const text = compact ? JSON.stringify(v) : JSON.stringify(v, null, 2);
          for (const l of text.split('\n')) ctx.out.push(line(l));
        }
      }
      ctx.events.push({ type: 'extra', name: 'jq', args, ok: true });
      return 0;
    } catch (e) {
      ctx.err.push(line((e as Error).message, 'err'));
      return 3;
    }
  },

  check_yaml(ctx, args) {
    const file = args[0];
    if (!file) {
      ctx.err.push(line(engineText('check_yaml: 請指定要驗證的 YAML 檔案，例如：check_yaml ritual.yml', "check_yaml: Specify a YAML file, for example: check_yaml ritual.yml"), 'err'));
      return 1;
    }
    const p = resolvePath(ctx.world.cwd, file);
    if (!ctx.world.fs.isFile(p)) {
      ctx.err.push(line((isEngineEnglish() ? `check_yaml: ${file}: No such file` : `check_yaml: ${file}：沒有這個檔案`), 'err'));
      return 1;
    }
    const text = ctx.world.fs.read(p)!;
    const res = validateYaml(text);
    if (!res.ok) {
      ctx.err.push(line((isEngineEnglish() ? `YAML validation failed (${file}, ${res.errors.length} issues):` : `YAML 驗證失敗（${file} 共有 ${res.errors.length} 處格式問題）：`), 'err'));
      for (const err of res.errors) ctx.err.push(line(`  ✗ ${err}`, 'err'));
      ctx.events.push({ type: 'extra', name: 'check_yaml', args: [file], ok: false });
      return 1;
    }
    ctx.out.push(line((isEngineEnglish() ? `YAML validation passed. Automated ritual started: ${res.name ?? file}.` : `YAML 驗證通過！${res.name ?? file} 自動儀式已啟動。`), 'ok'));
    ctx.events.push({ type: 'extra', name: 'check_yaml', args: [file], ok: true });
    return 0;
  },

  yamllint(ctx, args) {
    let strict = false;
    const files: string[] = [];
    for (const arg of args) {
      if (arg === '-s' || arg === '--strict') {
        strict = true;
      } else if (arg.startsWith('-')) {
        ctx.err.push(line(
          isEngineEnglish()
            ? `yamllint: unknown option '${arg}' (supported: -s, --strict)`
            : `yamllint: 不認識的選項 '${arg}'（支援：-s、--strict）`,
          'err',
        ));
        return 1;
      } else {
        files.push(arg);
      }
    }
    if (files.length === 0) {
      ctx.err.push(line(
        engineText(
          'yamllint: 用法：yamllint [-s|--strict] <檔案...>，例如：yamllint config.yml',
          'yamllint: usage: yamllint [-s|--strict] <file...>, for example: yamllint config.yml',
        ),
        'err',
      ));
      return 1;
    }

    let failed = false;
    for (const file of files) {
      const p = resolvePath(ctx.world.cwd, file);
      if (!ctx.world.fs.exists(p)) {
        ctx.err.push(line(
          isEngineEnglish() ? `yamllint: ${file}: No such file or directory` : `yamllint: ${file}：沒有這個檔案或目錄`,
          'err',
        ));
        failed = true;
        continue;
      }
      if (ctx.world.fs.isDir(p)) {
        ctx.err.push(line(
          isEngineEnglish() ? `yamllint: ${file}: Is a directory` : `yamllint: ${file}：是一個資料夾，請指定 YAML 檔案`,
          'err',
        ));
        failed = true;
        continue;
      }
      if (!ctx.world.fs.can(p, 'r', ctx.world.user)) {
        ctx.err.push(line(
          isEngineEnglish() ? `yamllint: ${file}: Permission denied` : `yamllint: ${file}：權限不足（Permission denied）`,
          'err',
        ));
        failed = true;
        continue;
      }

      const text = ctx.world.fs.read(p) ?? '';
      const res = lintYaml(text);
      const errors = res.issues.filter((it) => it.level === 'error');
      const warnings = res.issues.filter((it) => it.level === 'warning');
      const fileFailed = errors.length > 0 || (strict && warnings.length > 0);

      if (res.issues.length > 0) {
        const headerTarget = fileFailed ? ctx.err : ctx.out;
        headerTarget.push(line(file, fileFailed ? 'err' : 'info'));
        for (const issue of res.issues) {
          const levelTag = issue.level === 'error' ? 'error' : 'warning';
          const formatted = `  ${issue.line}:${issue.column}  ${levelTag}  ${issue.message}  (${issue.rule})`;
          if (issue.level === 'error' || strict) {
            ctx.err.push(line(formatted, 'err'));
          } else {
            ctx.out.push(line(formatted, 'info'));
          }
        }
      }

      if (fileFailed) {
        failed = true;
      } else if (warnings.length === 0) {
        ctx.out.push(line(
          isEngineEnglish()
            ? `✓ ${file}: YAML syntax OK (0 errors)`
            : `✓ ${file}：YAML 語法檢查通過（0 個錯誤）`,
          'ok',
        ));
      } else {
        ctx.out.push(line(
          isEngineEnglish()
            ? `✓ ${file}: 0 errors, ${warnings.length} warning(s)`
            : `✓ ${file}：檢查完成（0 個錯誤，${warnings.length} 個警告）`,
          'info',
        ));
      }
    }

    ctx.events.push({ type: 'extra', name: 'yamllint', args: files, ok: !failed });
    return failed ? 1 : 0;
  },

  'ssh-keygen'(ctx, args) {
    const sec = detectSensitiveCommand('ssh-keygen', args, ctx.world);
    if (sec.blocked) {
      redactWorldHistory(ctx.world);
      ctx.err.push(line(formatSecurityWarning(sec.reason!), 'err'));
      return 1;
    }
    let type = 'ed25519';
    let keyPath = join(HOME, '.ssh/id_ed25519');
    for (let i = 0; i < args.length; i++) {
      if (args[i] === '-t' && args[i + 1]) {
        type = args[++i];
        keyPath = join(HOME, `.ssh/id_${type}`);
      } else if (args[i] === '-f' && args[i + 1]) {
        keyPath = resolvePath(ctx.world.cwd, args[++i]);
      }
    }
    const { fs } = ctx.world;
    // -f／-t 可以指到任何地方：跟一般寫檔一樣檢查權限與文物保護
    if (!tarWritable(ctx, keyPath) || !tarWritable(ctx, `${keyPath}.pub`)) {
      ctx.err.push(line((isEngineEnglish() ? `ssh-keygen: cannot write '${keyPath}': Permission denied` : `ssh-keygen: 無法寫入 '${keyPath}'：Permission denied（權限不足）`), 'err'));
      return 1;
    }
    if ([keyPath, `${keyPath}.pub`].some((p) => fs.exists(p) && isProtectedFor(ctx.world, p, 'overwrite'))) {
      ctx.err.push(line(protectMessage('ssh-keygen', keyPath, false, 'overwrite'), 'err'));
      return 1;
    }
    // 只有新建的 .ssh 資料夾才設成 700，不去改既有資料夾的權限
    const keyDirExisted = fs.isDir(dirname(keyPath));
    fs.mkdirp(dirname(keyPath));
    if (!keyDirExisted) fs.setMode(dirname(keyPath), 0o700);
    // 遊戲內模擬金鑰檔案：刻意不含真實 PEM 私鑰關鍵字，避免任何平台上傳掃描誤報
    fs.write(keyPath, `# SHELLANDIA SIMULATED ${type.toUpperCase()} SECRET FILE (DEMO ONLY)\n# Not a real cryptographic key.\nKEY_ID=shellandia-demo-${type}\n`);
    fs.setMode(keyPath, 0o600);
    fs.write(keyPath + '.pub', `ssh-${type} AAAAC3NzaC1lZDI1NTE5AAAAIShellandiaStarBridgeDemoKey2026 apprentice@shellandia\n`);
    fs.setMode(keyPath + '.pub', 0o644);
    ctx.out.push(line(`Generating public/private ${type} key pair.`, 'info'));
    ctx.out.push(line(`Your identification has been saved in ${keyPath}`));
    ctx.out.push(line(`Your public key has been saved in ${keyPath}.pub`, 'ok'));
    ctx.out.push(line(engineText('（離線教學資安提醒：實務上私鑰切勿提交進 Git 或貼給他人，並維持權限 600）', "(Offline training: keep private keys out of Git, never share them, and restrict their permissions to 600.)"), 'dim'));
    ctx.events.push({ type: 'extra', name: 'ssh-keygen', args: [type, keyPath], ok: true });
    return 0;
  },

  scp(ctx, args) {
    return transferRemote(ctx, args, 'scp');
  },

  rsync(ctx, args) {
    return transferRemote(ctx, args, 'rsync');
  },

  ssh(ctx, args) {
    const sec = detectSensitiveCommand('ssh', args, ctx.world);
    if (sec.blocked) {
      redactWorldHistory(ctx.world);
      ctx.err.push(line(formatSecurityWarning(sec.reason!), 'err'));
      return 1;
    }
    const rest = args.filter((a) => !a.startsWith('-'));
    const target = rest[0];
    if (!target) {
      ctx.err.push(line(engineText('ssh: 用法：ssh <別名或主機> [遠端指令]，例如：ssh star', "Usage: ssh <alias or host> [remote command], for example: ssh star"), 'err'));
      return 1;
    }
    const resolved = resolveRemote(ctx.world, target);
    if (!resolved) {
      ctx.err.push(line((isEngineEnglish() ? `ssh: Could not resolve host '${target}'. Check Host ${target} and HostName in ~/.ssh/config.` : `ssh: 無法解析主機 '${target}'（請確認 ~/.ssh/config 是否設定了 Host ${target} 與 HostName）`), 'err'));
      return 255;
    }
    const keyFile = resolved.entry?.identityFile
      ? resolvePath(HOME, resolved.entry.identityFile.replace(/^~\//, HOME + '/'))
      : join(HOME, '.ssh/id_ed25519');
    if (!ctx.world.fs.isFile(keyFile)) {
      ctx.err.push(line((isEngineEnglish() ? `ssh: Private key '${keyFile}' not found. Use ssh-keygen -t ed25519 to create a key pair.` : `ssh: 找不到私鑰 '${keyFile}'，請先用 ssh-keygen -t ed25519 鍛造雙鑰！`), 'err'));
      return 255;
    }
    const remoteCmd = rest.slice(1).join(' ').trim();
    if (remoteCmd) {
      // 執行單次遠端指令（支援 cat / ls / pwd）
      const parts = remoteCmd.split(/\s+/);
      const sub = parts[0];
      if (sub === 'cat' && parts[1]) {
        const rp = normalize(parts[1]);
        if (resolved.host.files[rp] !== undefined) {
          for (const l of contentLines(resolved.host.files[rp])) ctx.out.push(line(l));
          ctx.events.push({ type: 'read', path: `remote:${resolved.key}:${rp}` });
          ctx.events.push({ type: 'extra', name: 'ssh', args: [target, remoteCmd], ok: true });
          return 0;
        }
        ctx.err.push(line((isEngineEnglish() ? `cat: ${parts[1]}: No such file on the remote host` : `cat: ${parts[1]}：遠端找不到這個檔案`), 'err'));
        return 1;
      }
      if (sub === 'ls') {
        const dir = normalize(parts[1] ?? '/srv/beacon');
        const prefix = dir === '/' ? '/' : dir + '/';
        const items = [...new Set(Object.keys(resolved.host.files).filter((k) => k.startsWith(prefix)).map((k) => k.slice(prefix.length).split('/')[0]))].sort();
        if (items.length) ctx.out.push(line(items.join('  ')));
        ctx.events.push({ type: 'extra', name: 'ssh', args: [target, remoteCmd], ok: true });
        return 0;
      }
      ctx.out.push(line((isEngineEnglish() ? `[${resolved.key}] Ran without a password: ${remoteCmd}` : `[${resolved.key}] 已免密碼執行：${remoteCmd}`), 'ok'));
      ctx.events.push({ type: 'extra', name: 'ssh', args: [target, remoteCmd], ok: true });
      return 0;
    }
    // 互動式 SSH 會話
    ctx.world.sshHost = resolved.key;
    ctx.out.push(line((isEngineEnglish() ? `✨ Connected to ${resolved.key} (${resolved.host.host}) with public-key authentication.` : `✨ 已透過星橋公私鑰免密碼連上 ${resolved.key}（${resolved.host.host}）！`), 'ok'));
    ctx.out.push(line(engineText('（可輸入 ls /srv/beacon、cat /srv/beacon/repair_patch.txt 檢查檔案，輸入 exit 返回本地）', "(Use ls /srv/beacon or cat /srv/beacon/repair_patch.txt to inspect files. Type exit to return.)"), 'dim'));
    ctx.events.push({ type: 'extra', name: 'ssh', args: [target], ok: true });
    return 0;
  },

  docker(ctx, args) {
    return runDocker(ctx, args);
  },

  'docker-compose'(ctx, args) {
    return runDockerCompose(ctx, args);
  },
};

function transferRemote(ctx: Ctx, args: string[], name: 'scp' | 'rsync'): number {
  const sec = detectSensitiveCommand(name, args, ctx.world);
  if (sec.blocked) {
    redactWorldHistory(ctx.world);
    ctx.err.push(line(formatSecurityWarning(sec.reason!), 'err'));
    return 1;
  }
  const rest = args.filter((a) => !a.startsWith('-'));
  if (rest.length < 2) {
    ctx.err.push(line((isEngineEnglish() ? `${name}: Usage: ${name} <local-file> <remote-alias>:<remote-path>, for example: ${name} repair_patch.txt star:/srv/beacon/` : `${name}: 用法：${name} 本地檔案 遠端別名:遠端路徑，例如：${name} repair_patch.txt star:/srv/beacon/`), 'err'));
    return 1;
  }
  const srcArg = rest[0];
  const dstArg = rest[1];
  const colon = dstArg.indexOf(':');
  if (colon < 0) {
    ctx.err.push(line((isEngineEnglish() ? `${name}: The remote destination must contain a colon, for example: star:/srv/beacon/` : `${name}: 遠端目的地格式須包含冒號，例如 star:/srv/beacon/`), 'err'));
    return 1;
  }
  const hostSpec = dstArg.slice(0, colon);
  const remoteDirOrFile = dstArg.slice(colon + 1) || '/';
  const resolved = resolveRemote(ctx.world, hostSpec);
  if (!resolved) {
    ctx.err.push(line((isEngineEnglish() ? `${name}: Remote host '${hostSpec}' not found. Check ~/.ssh/config.` : `${name}: 找不到遠端主機 '${hostSpec}'（請先設定 ~/.ssh/config）`), 'err'));
    return 1;
  }
  const srcPath = resolvePath(ctx.world.cwd, srcArg);
  if (!ctx.world.fs.isFile(srcPath)) {
    ctx.err.push(line((isEngineEnglish() ? `${name}: ${srcArg}: No such local file` : `${name}: ${srcArg}：沒有這個本地檔案`), 'err'));
    return 1;
  }
  const content = ctx.world.fs.read(srcPath)!;
  const destPath = remoteDirOrFile.endsWith('/') ? normalize(remoteDirOrFile + basename(srcPath)) : normalize(remoteDirOrFile);
  resolved.host.files[destPath] = content;
  ctx.out.push(line(`${basename(srcPath)}  100%  ${content.length}B  →  ${hostSpec}:${destPath}`, 'ok'));
  ctx.events.push({ type: 'extra', name, args: [srcArg, dstArg], ok: true });
  return 0;
}

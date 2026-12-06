/**
 * Bash 直譯器：把指令文字切成詞（Lexer）、組成語法樹（Parser），再展開變數並執行（Interp）。
 * 支援：變數與引號、$( )、$(( ))、${ } 的常用變化、{a,b} 與 {1..5}、萬用字元、管線、重新導向、
 * && ||、if／for／while／until／case、函式、local、腳本（./run.sh 需要執行權限、bash、source）。
 * 每個 UNIX 指令放在 commands.ts，這裡負責流程控制和內建指令。
 */
import { engineText, isEngineEnglish } from './language';
import { COMMANDS, type Cmd } from './commands';
import { COMMAND_DOCS, UNIX_COMMANDS, WINDOWS_ALIASES, suggest } from './docs';
import { syncGitDir } from './gitcmd';
import { HOME, basename, dirname, displayPath, isInside, join, resolvePath } from './path';
import { compileGlob, type GlobMatcher } from './glob';
import { MAX_ARRAY_ITEMS, MAX_BRACE_WORDS, MAX_INPUT_LEN, MAX_PATTERN_SUBJECT, MAX_PRINTF_WIDTH, MAX_VAR_LEN, ResourceLimit } from './limits';
import { isProtectedFor, protectMessage, rmPromptText } from './protect';
import { UnsafeRegex, userRegExp } from './regex';
import type { Ctx, Effects, GameEvent, OutLine, ShellArray, ShellState, World } from './types';
import { line, pushLine, toText } from './types';

// ───────────────────────── 詞法分析 ─────────────────────────

type Q = 0 | 1 | 2; // 0 沒有引號、1 單引號（或跳脫字元）、2 雙引號

export type Part =
  | { k: 'lit'; v: string; q: Q }
  | { k: 'var'; name: string; q: Q; op?: string; arg?: string; sub?: string; ind?: boolean }
  | { k: 'cmd'; src: string; q: Q }
  | { k: 'arith'; src: string; q: Q };

export interface Word {
  parts: Part[];
  raw: string;
}

type Tok =
  | { t: 'w'; w: Word; line: number }
  | { t: 'op'; v: string; line: number; hd?: { body: string; expand: boolean } }
  | { t: 'arith'; src: string; line: number };

export class BashSyntaxError extends Error {
  constructor(
    message: string,
    readonly incomplete = false,
    readonly line = 0,
  ) {
    super(message);
  }
}

/** 執行時的錯誤（算式、變數展開），印出來之後這個指令的結束狀態是 1 */
class BashError extends Error {}

const DOUBLE_QUOTES = new Set(['"', '“', '”', '„']);
const SINGLE_QUOTES = new Set(["'", '‘', '’']);
const OPS = ['2>&1', '1>&2', '&>>', '2>>', '1>>', '>&2', '<<<', '<<-', '&&', '||', ';;', '>>', '&>', '2>', '1>', '<<', '|', '&', ';', '(', ')', '<', '>'];
const OP_ALIAS: Record<string, string> = { '1>&2': '>&2', '1>>': '>>', '1>': '>' };
const REDIR_OPS = new Set(['<', '>', '>>', '2>', '2>>', '&>', '&>>', '2>&1', '>&2', '<<', '<<-']);
const CMD_START_WORDS = new Set(['if', 'then', 'else', 'elif', 'do', 'while', 'until', 'for', '{', '!']);
const KEYWORDS = new Set(['if', 'then', 'else', 'elif', 'fi', 'for', 'in', 'do', 'done', 'while', 'until', 'case', 'esac', 'function', '{', '}', '!', '[[', ']]']);
const NAME_RE = /^[A-Za-z_][A-Za-z0-9_]*$/;
const FUNC_NAME_RE = /^[A-Za-z_][A-Za-z0-9_-]*$/;
const isSpace = (c: string) => c === ' ' || c === '\t' || c === '\r' || c === '　';

/** 找到對應的右括號（略過引號裡的內容），回傳位置；找不到回傳 -1。 */
function findClose(src: string, from: number, open: string, close: string): number {
  let depth = 1;
  for (let j = from; j < src.length; j++) {
    const c = src[j];
    if (c === '\\') {
      j++;
      continue;
    }
    if (c === "'" && open === '(') {
      const e = src.indexOf("'", j + 1);
      if (e < 0) return -1;
      j = e;
      continue;
    }
    if (c === '"') {
      let e = j + 1;
      while (e < src.length && src[e] !== '"') e += src[e] === '\\' ? 2 : 1;
      if (e >= src.length) return -1;
      j = e;
      continue;
    }
    if (c === open) depth++;
    else if (c === close && --depth === 0) return j;
  }
  return -1;
}

/** $(( 或 (( 之後，找到結尾 )) 的位置。 */
function findArithEnd(src: string, from: number): number {
  let depth = 0;
  for (let j = from; j < src.length; j++) {
    if (src[j] === '(') depth++;
    else if (src[j] === ')') {
      if (depth === 0) return src[j + 1] === ')' ? j : -1;
      depth--;
    }
  }
  return -1;
}

class Lexer {
  i = 0;
  line = 1;
  constructor(readonly src: string) {}

  /** 把一段文字當成一個詞來讀（空白和運算子都算普通文字），用在 ${x:-預設值} 和 $(( )) 裡。 */
  static inlineWord(src: string): Word {
    const lx = new Lexer(src);
    return lx.readWord(false);
  }

  tokens(): Tok[] {
    const { src } = this;
    const toks: Tok[] = [];
    const pendingHd: Array<{ delim: string; stripTabs: boolean; hd: { body: string; expand: boolean } }> = [];
    const readPendingHeredocs = () => {
      while (pendingHd.length) {
        const cur = pendingHd.shift()!;
        const lines: string[] = [];
        let found = false;
        while (this.i < src.length) {
          const nl = src.indexOf('\n', this.i);
          const rawLine = nl < 0 ? src.slice(this.i) : src.slice(this.i, nl);
          this.i = nl < 0 ? src.length : nl + 1;
          if (nl >= 0) this.line++;
          const check = cur.stripTabs ? rawLine.replace(/^\t+/, '') : rawLine;
          if (check === cur.delim) {
            found = true;
            break;
          }
          lines.push(cur.stripTabs ? rawLine.replace(/^\t+/, '') : rawLine);
        }
        if (!found) throw new BashSyntaxError((isEngineEnglish() ? `Here-document (<<) is missing closing delimiter ${cur.delim}` : `這裡文件（<<）還沒遇到結束標記 ${cur.delim}`), true, this.line);
        cur.hd.body = lines.length ? lines.join('\n') + '\n' : '';
      }
    };
    let cmdStart = true;
    while (this.i < src.length) {
      const c = src[this.i];
      if (isSpace(c)) {
        this.i++;
        continue;
      }
      if (c === '\\' && src[this.i + 1] === '\n') {
        this.i += 2;
        this.line++;
        continue;
      }
      if (c === '#') {
        while (this.i < src.length && src[this.i] !== '\n') this.i++;
        continue;
      }
      if (c === '\n') {
        toks.push({ t: 'op', v: '\n', line: this.line });
        this.line++;
        this.i++;
        if (pendingHd.length) readPendingHeredocs();
        cmdStart = true;
        continue;
      }
      if (cmdStart && c === '(' && src[this.i + 1] === '(') {
        const end = findArithEnd(src, this.i + 2);
        if (end < 0) throw new BashSyntaxError(engineText('(( 沒有對應的 ))', "Missing )) to close (("), true, this.line);
        const body = src.slice(this.i + 2, end);
        toks.push({ t: 'arith', src: body, line: this.line });
        this.countLines(body);
        this.i = end + 2;
        cmdStart = false;
        continue;
      }
      const op = this.readOp();
      if (op) {
        if (op === '<<<') throw new BashSyntaxError(engineText('這個遊戲不支援 <<<，可以用 echo "內容" | 指令 或 << \'EOF\'', "This simulator does not support <<<. Use echo \"text\" | command or << 'EOF'."), false, this.line);
        if (op === '<<' || op === '<<-') {
          const hd = { body: '', expand: true };
          toks.push({ t: 'op', v: op, line: this.line, hd });
          while (this.i < src.length && isSpace(src[this.i])) this.i++;
          if (this.i >= src.length || src[this.i] === '\n') throw new BashSyntaxError((isEngineEnglish() ? `Expected a delimiter after ${op}, for example: cat << 'EOF'` : `${op} 後面要給結束標記，例如：cat << 'EOF'`), false, this.line);
          const w = this.readWord(true);
          const quoted = w.parts.some((p) => p.q !== 0);
          const delim = w.parts.map((p) => (p.k === 'lit' ? p.v : '')).join('') || w.raw.replace(/^['"]|['"]$/g, '');
          hd.expand = !quoted;
          toks.push({ t: 'w', w, line: this.line });
          pendingHd.push({ delim, stripTabs: op === '<<-', hd });
          cmdStart = false;
          continue;
        }
        toks.push({ t: 'op', v: op, line: this.line });
        cmdStart = !REDIR_OPS.has(op);
        continue;
      }
      const w = this.readWord(true);
      toks.push({ t: 'w', w, line: this.line });
      const plain = plainText(w);
      cmdStart = plain !== null && CMD_START_WORDS.has(plain);
    }
    if (pendingHd.length) throw new BashSyntaxError((isEngineEnglish() ? `Here-document (<<) is missing closing delimiter ${pendingHd[0].delim}` : `這裡文件（<<）還沒遇到結束標記 ${pendingHd[0].delim}`), true, this.line);
    return toks;
  }

  private countLines(s: string): void {
    for (const ch of s) if (ch === '\n') this.line++;
  }

  private readOp(): string | null {
    const s = this.src.slice(this.i, this.i + 4);
    for (const op of OPS) {
      if (s.startsWith(op)) {
        this.i += op.length;
        return OP_ALIAS[op] ?? op;
      }
    }
    return null;
  }

  readWord(stopAtSpace: boolean): Word {
    const { src } = this;
    const start = this.i;
    const parts: Part[] = [];
    let lit = '';
    const flush = () => {
      if (lit) parts.push({ k: 'lit', v: lit, q: 0 });
      lit = '';
    };
    while (this.i < src.length) {
      const c = src[this.i];
      if (stopAtSpace && (isSpace(c) || c === '\n' || '|&;()<>'.includes(c))) break;
      if (c === '\\') {
        const nx = src[this.i + 1];
        if (nx === '\n') {
          this.i += 2;
          this.line++;
          continue;
        }
        if (nx !== undefined) {
          flush();
          parts.push({ k: 'lit', v: nx, q: 1 });
          this.i += 2;
          continue;
        }
        lit += c;
        this.i++;
        continue;
      }
      if (DOUBLE_QUOTES.has(c)) {
        flush();
        this.i++;
        this.readDouble(parts);
        continue;
      }
      if (SINGLE_QUOTES.has(c)) {
        flush();
        this.i++;
        this.readSingle(parts);
        continue;
      }
      if (c === '$') {
        const p = this.readDollar(0);
        if (p) {
          flush();
          parts.push(p);
          continue;
        }
      }
      if (c === '`') {
        flush();
        parts.push(this.readBacktick(0));
        continue;
      }
      if (c === '\n') this.line++;
      lit += c;
      this.i++;
    }
    flush();
    return { parts, raw: src.slice(start, this.i) };
  }

  private readDouble(parts: Part[]): void {
    const { src } = this;
    const before = parts.length;
    let buf = '';
    const flush = () => {
      if (buf) parts.push({ k: 'lit', v: buf, q: 2 });
      buf = '';
    };
    for (;;) {
      if (this.i >= src.length) throw new BashSyntaxError(engineText('引號沒有成對：少了結尾的 "', "Unclosed quote: missing closing \""), false, this.line);
      const c = src[this.i];
      if (DOUBLE_QUOTES.has(c)) {
        this.i++;
        break;
      }
      if (c === '\\' && this.i + 1 < src.length && '$`"\\\n'.includes(src[this.i + 1])) {
        const nx = src[this.i + 1];
        if (nx === '\n') this.line++;
        else buf += nx;
        this.i += 2;
        continue;
      }
      if (c === '$') {
        const p = this.readDollar(2);
        if (p) {
          flush();
          parts.push(p);
          continue;
        }
      }
      if (c === '`') {
        flush();
        parts.push(this.readBacktick(2));
        continue;
      }
      if (c === '\n') this.line++;
      buf += c;
      this.i++;
    }
    flush();
    if (parts.length === before) parts.push({ k: 'lit', v: '', q: 2 });
  }

  private readSingle(parts: Part[]): void {
    const { src } = this;
    let buf = '';
    for (;;) {
      if (this.i >= src.length) throw new BashSyntaxError(engineText("引號沒有成對：少了結尾的 '", "Unclosed quote: missing closing '"), false, this.line);
      const c = src[this.i];
      if (SINGLE_QUOTES.has(c)) {
        this.i++;
        break;
      }
      if (c === '\n') this.line++;
      buf += c;
      this.i++;
    }
    parts.push({ k: 'lit', v: buf, q: 1 });
  }

  private readBacktick(q: Q): Part {
    const end = this.src.indexOf('`', this.i + 1);
    if (end < 0) throw new BashSyntaxError(engineText('反引號 ` 沒有成對', "Unclosed backtick"), false, this.line);
    const body = this.src.slice(this.i + 1, end);
    this.countLines(body);
    this.i = end + 1;
    return { k: 'cmd', src: body, q };
  }

  private readDollar(q: Q): Part | null {
    const { src } = this;
    const c = src[this.i + 1];
    if (c === '(' && src[this.i + 2] === '(') {
      const end = findArithEnd(src, this.i + 3);
      if (end >= 0) {
        const body = src.slice(this.i + 3, end);
        this.countLines(body);
        this.i = end + 2;
        return { k: 'arith', src: body, q };
      }
    }
    if (c === '(') {
      const end = findClose(src, this.i + 2, '(', ')');
      if (end < 0) throw new BashSyntaxError(engineText('$( 沒有對應的 )', "Missing ) to close $("), false, this.line);
      const body = src.slice(this.i + 2, end);
      this.countLines(body);
      this.i = end + 1;
      return { k: 'cmd', src: body, q };
    }
    if (c === '{') {
      const end = findClose(src, this.i + 2, '{', '}');
      if (end < 0) throw new BashSyntaxError(engineText('${ 沒有對應的 }', "Missing } to close parameter expansion"), false, this.line);
      const inner = src.slice(this.i + 2, end);
      this.i = end + 1;
      return braceParam(inner, q, this.line);
    }
    if (c !== undefined && /[A-Za-z_]/.test(c)) {
      let j = this.i + 1;
      while (j < src.length && /[A-Za-z0-9_]/.test(src[j])) j++;
      const name = src.slice(this.i + 1, j);
      this.i = j;
      return { k: 'var', name, q };
    }
    if (c !== undefined && /[0-9?#@*$!]/.test(c)) {
      this.i += 2;
      return { k: 'var', name: c, q };
    }
    return null;
  }
}

const PARAM_OPS = [':-', ':=', ':+', ':?', '##', '%%', '//', '^^', ',,', '-', '=', '+', '?', '#', '%', '/', ':', '^', ','];

function braceParam(inner: string, q: Q, ln: number): Part {
  const bad = () => new BashSyntaxError((isEngineEnglish() ? `\${${inner}}: Invalid parameter expansion` : `\${${inner}}：看不懂的變數寫法`), false, ln);
  // ${#x}、${#arr[@]}、${#arr[2]}
  let m = /^#([A-Za-z_][A-Za-z0-9_]*|[0-9]+|[@*])(?:\[([^\]]*)\])?$/.exec(inner);
  if (m) {
    if (m[2] !== undefined && !/^[A-Za-z_]/.test(m[1])) throw bad();
    return { k: 'var', name: m[1], q, op: 'len', sub: m[2] };
  }
  // ${!arr[@]}：列出陣列的索引（關聯陣列是鍵）
  m = /^!([A-Za-z_][A-Za-z0-9_]*)\[([@*])\]$/.exec(inner);
  if (m) return { k: 'var', name: m[1], q, op: 'keys', sub: m[2] };
  // ${!name}：間接展開，先取 name 的值，再把那個值當變數名稱
  let ind = false;
  let body = inner;
  if (body.length > 1 && body[0] === '!') {
    ind = true;
    body = body.slice(1);
  }
  m = /^([A-Za-z_][A-Za-z0-9_]*|[0-9]+|[?#@*$!])(?:\[([^\]]*)\])?([\s\S]*)$/.exec(body);
  if (!m) throw bad();
  const [, name, sub, rest] = m;
  if (sub !== undefined && !/^[A-Za-z_]/.test(name)) throw bad();
  if (ind && (sub !== undefined || !/^([A-Za-z_][A-Za-z0-9_]*|[0-9]+)$/.test(name))) throw bad();
  const base: Part = { k: 'var', name, q };
  if (sub !== undefined) base.sub = sub;
  if (ind) base.ind = true;
  if (!rest) return base;
  for (const op of PARAM_OPS) if (rest.startsWith(op)) return { ...base, op, arg: rest.slice(op.length) };
  throw bad();
}

/** 沒有引號、也沒有任何展開的純文字詞；保留字（if、do…）一定是這種。 */
function plainText(w: Word): string | null {
  if (w.parts.length !== 1) return null;
  const p = w.parts[0];
  return p.k === 'lit' && p.q === 0 ? p.v : null;
}

function wordText(w: Word): string {
  return w.parts.map((p) => (p.k === 'lit' ? p.v : p.k === 'var' ? `$${p.name}` : p.k === 'cmd' ? `$(${p.src})` : `$((${p.src}))`)).join('');
}

// ───────────────────────── 語法分析 ─────────────────────────

export interface Assign {
  name: string;
  value: Word;
  append: boolean;
  /** arr[索引]=值 的索引原文（之後再展開／算） */
  index?: string;
  /** arr=(a b c) 的元素 */
  list?: Word[];
}

export interface Redir {
  op: string;
  target: Word | null;
  hd?: { body: string; expand: boolean };
}

export interface List {
  items: AndOr[];
}

export interface AndOr {
  first: Pipeline;
  rest: Array<{ op: '&&' | '||'; p: Pipeline }>;
  bg?: boolean;
}

export interface Pipeline {
  neg: boolean;
  cmds: Node[];
}

export type Node =
  | { t: 'simple'; assigns: Assign[]; words: Word[]; redirs: Redir[]; line: number }
  | { t: 'if'; clauses: Array<{ cond: List; body: List }>; else: List | null; redirs: Redir[] }
  | { t: 'for'; name: string; items: Word[] | null; body: List; redirs: Redir[] }
  | { t: 'cfor'; init: string; cond: string; step: string; body: List; redirs: Redir[] }
  | { t: 'while'; until: boolean; cond: List; body: List; redirs: Redir[] }
  | { t: 'case'; word: Word; arms: Array<{ pats: Word[]; body: List }>; redirs: Redir[] }
  | { t: 'group'; body: List; redirs: Redir[] }
  | { t: 'sub'; body: List; redirs: Redir[] }
  | { t: 'func'; name: string; body: Node }
  | { t: 'arith'; src: string; redirs: Redir[]; line: number }
  | { t: 'cond'; items: Array<Word | string>; redirs: Redir[]; line: number };

export type FuncDef = Extract<Node, { t: 'func' }>;
type Compound = Exclude<Node, { t: 'simple' } | { t: 'func' }>;

function toAssign(w: Word): Assign | null {
  const first = w.parts[0];
  if (!first || first.k !== 'lit' || first.q !== 0) return null;
  const m = /^([A-Za-z_][A-Za-z0-9_]*)(\+?)=/.exec(first.v);
  if (!m) {
    // arr[索引]=值：索引裡可以有 $i、$((i+1))，所以改用原文比對
    if (!/^[A-Za-z_][A-Za-z0-9_]*\[/.test(first.v)) return null;
    const mi = /^([A-Za-z_][A-Za-z0-9_]*)\[([^\]]*)\](\+?)=/.exec(w.raw);
    if (!mi) return null;
    return { name: mi[1], index: mi[2], append: mi[3] === '+', value: Lexer.inlineWord(w.raw.slice(mi[0].length)) };
  }
  const rest = first.v.slice(m[0].length);
  const parts: Part[] = rest ? [{ k: 'lit', v: rest, q: 0 }, ...w.parts.slice(1)] : w.parts.slice(1);
  return { name: m[1], append: m[2] === '+', value: { parts, raw: w.raw.slice(m[0].length) } };
}

class Parser {
  pos = 0;
  constructor(readonly toks: Tok[]) {}

  private peek(o = 0): Tok | undefined {
    return this.toks[this.pos + o];
  }

  private line(): number {
    return (this.peek() ?? this.toks[this.toks.length - 1])?.line ?? 1;
  }

  private isOp(v: string, o = 0): boolean {
    const t = this.peek(o);
    return !!t && t.t === 'op' && t.v === v;
  }

  private isWord(text: string): boolean {
    const t = this.peek();
    return !!t && t.t === 'w' && plainText(t.w) === text;
  }

  /** maybeIncomplete：如果是因為輸入結束才出錯，就當成「還沒打完」，讓玩家繼續輸入下一行 */
  private error(msg: string, maybeIncomplete = false): BashSyntaxError {
    return new BashSyntaxError(msg, maybeIncomplete && this.pos >= this.toks.length, this.line());
  }

  private skipNewlines(): void {
    while (this.isOp('\n')) this.pos++;
  }

  program(): List {
    const list = this.list(new Set());
    const t = this.peek();
    if (t) throw this.error((isEngineEnglish() ? `Syntax error: unexpected ${t.t === 'op' ? (t.v === '\n' ? engineText('換行', "newline") : t.v) : t.t === 'w' ? t.w.raw : '(('}` : `語法錯誤：這裡不應該出現 ${t.t === 'op' ? (t.v === '\n' ? engineText('換行', "newline") : t.v) : t.t === 'w' ? t.w.raw : '(('}`));
    return list;
  }

  private list(stops: Set<string>): List {
    const items: AndOr[] = [];
    for (;;) {
      this.skipNewlines();
      const t = this.peek();
      if (!t) break;
      if (t.t === 'w') {
        const p = plainText(t.w);
        if (p !== null && stops.has(p)) break;
      }
      if (t.t === 'op' && (t.v === ')' || t.v === ';;')) break;
      if (t.t === 'op' && t.v === ';') throw this.error(engineText('; 前面少了指令', "Missing command before ;"));
      const item = this.andOr();
      if (this.isOp('&')) {
        item.bg = true;
        this.pos++;
        items.push(item);
        continue;
      }
      items.push(item);
      if (this.isOp(';') || this.isOp('\n')) {
        this.pos++;
        continue;
      }
      break;
    }
    return { items };
  }

  private andOr(): AndOr {
    const first = this.pipeline();
    const rest: AndOr['rest'] = [];
    for (;;) {
      const t = this.peek();
      if (!t || t.t !== 'op' || (t.v !== '&&' && t.v !== '||')) break;
      this.pos++;
      this.skipNewlines();
      if (!this.peek()) throw this.error((isEngineEnglish() ? `Missing command after ${t.v}` : `${t.v} 後面少了指令`));
      rest.push({ op: t.v, p: this.pipeline() });
    }
    return { first, rest };
  }

  private pipeline(): Pipeline {
    let neg = false;
    if (this.isWord('!')) {
      neg = true;
      this.pos++;
    }
    const cmds = [this.command()];
    while (this.isOp('|')) {
      this.pos++;
      this.skipNewlines();
      if (!this.peek()) throw this.error(engineText('| 後面少了指令', "Missing command after |"));
      cmds.push(this.command());
    }
    return { neg, cmds };
  }

  private command(): Node {
    const t = this.peek();
    if (!t) throw this.error(engineText('少了指令', "Missing command"), true);
    if (t.t === 'arith') {
      this.pos++;
      return this.redirs({ t: 'arith', src: t.src, redirs: [], line: t.line });
    }
    if (t.t === 'op') {
      if (t.v === '(') {
        this.pos++;
        const body = this.nonEmpty(this.list(new Set()), engineText('( 裡面要有指令', "Expected a command inside parentheses"));
        this.expectOp(')', engineText('( 沒有對應的 )', "Missing ) to close ("));
        return this.redirs({ t: 'sub', body, redirs: [] });
      }
      if (REDIR_OPS.has(t.v)) return this.simple();
      throw this.error((isEngineEnglish() ? `Missing command before ${t.v === '\n' ? engineText('換行', "newline") : t.v}` : `${t.v === '\n' ? engineText('換行', "newline") : t.v} 前面少了指令`));
    }
    const w = plainText(t.w);
    switch (w) {
      case 'if':
        return this.ifCmd();
      case 'for':
        return this.forCmd();
      case 'while':
      case 'until':
        return this.whileCmd(w === 'until');
      case 'case':
        return this.caseCmd();
      case '{':
        return this.group();
      case 'function':
        return this.funcDef(true);
      case '[[':
        return this.condCmd();
      case 'then':
      case 'else':
      case 'elif':
      case 'fi':
      case 'do':
      case 'done':
      case 'esac':
      case '}':
      case 'in':
      case ']]':
        throw this.error((isEngineEnglish() ? `Syntax error: unexpected ${w}` : `語法錯誤：這裡不應該出現 ${w}`));
    }
    if (w !== null && FUNC_NAME_RE.test(w) && this.isOp('(', 1) && this.isOp(')', 2)) return this.funcDef(false);
    return this.simple();
  }

  private simple(): Node {
    const assigns: Assign[] = [];
    const words: Word[] = [];
    const redirs: Redir[] = [];
    const line = this.line();
    for (;;) {
      const t = this.peek();
      if (!t) break;
      if (t.t === 'op') {
        if (REDIR_OPS.has(t.v)) {
          redirs.push(this.redir());
          continue;
        }
        if (t.v === '(' && !words.length && assigns.length) {
          const last = assigns[assigns.length - 1];
          if (last.list || last.index !== undefined || last.value.raw !== '' || this.toks[this.pos - 1]?.t !== 'w') {
            throw this.error(engineText('( 前面要緊接著「名稱=」才是陣列，例如：list=(a b c)', "An array needs name= right before (, for example: list=(a b c)"));
          }
          last.list = this.arrayItems();
          continue;
        }
        break;
      }
      if (t.t === 'arith') throw this.error(engineText('(( )) 要放在指令的開頭', "Put (( )) at the start of the command"));
      if (!words.length) {
        const a = toAssign(t.w);
        if (a) {
          assigns.push(a);
          this.pos++;
          continue;
        }
      }
      words.push(t.w);
      this.pos++;
    }
    if (!words.length && !assigns.length && !redirs.length) throw this.error(engineText('少了指令', "Missing command"));
    return { t: 'simple', assigns, words, redirs, line };
  }

  /** 讀 arr=( … ) 括號裡的元素，可以跨行 */
  private arrayItems(): Word[] {
    this.pos++; // (
    const items: Word[] = [];
    for (;;) {
      const t = this.peek();
      if (!t) throw this.error(engineText('陣列少了結尾的 )', "Array is missing the closing )"), true);
      if (t.t === 'op' && t.v === '\n') {
        this.pos++;
        continue;
      }
      if (t.t === 'op' && t.v === ')') {
        this.pos++;
        return items;
      }
      if (t.t !== 'w') throw this.error(engineText('陣列的括號裡只能放值，例如：list=(a b c)', "Only values can go inside array parentheses, for example: list=(a b c)"));
      items.push(t.w);
      this.pos++;
    }
  }

  private redir(): Redir {
    const t = this.peek() as { v: string; hd?: { body: string; expand: boolean } };
    this.pos++;
    if (t.v === '2>&1' || t.v === '>&2') return { op: t.v, target: null };
    const target = this.peek();
    if (!target || target.t !== 'w') throw this.error((isEngineEnglish() ? `Expected a file name after ${t.v} for redirection, for example: echo hello ${t.v === '<' ? '>' : t.v} hello.txt` : `${t.v} 後面要接檔名，例如：echo 你好 ${t.v === '<' ? '>' : t.v} hello.txt`));
    this.pos++;
    return { op: t.v, target: target.w, hd: t.hd };
  }

  private redirs(node: Compound): Node {
    for (;;) {
      const t = this.peek();
      if (!t || t.t !== 'op' || !REDIR_OPS.has(t.v)) return node;
      node.redirs.push(this.redir());
    }
  }

  private nonEmpty(l: List, msg: string): List {
    if (!l.items.length) throw this.error(msg, true);
    return l;
  }

  private expectWord(w: string, msg: string): void {
    if (!this.isWord(w)) throw this.error(msg, true);
    this.pos++;
  }

  private expectOp(v: string, msg: string): void {
    if (!this.isOp(v)) throw this.error(msg, true);
    this.pos++;
  }

  private ifCmd(): Node {
    this.pos++;
    const clauses: Array<{ cond: List; body: List }> = [];
    let elseBody: List | null = null;
    let cond = this.nonEmpty(this.list(new Set(['then'])), engineText('if 後面要接條件，例如：if [ -f menu.txt ]; then', "Expected a condition after if, for example: if [ -f menu.txt ]; then"));
    this.expectWord('then', engineText('if 的條件後面要有 then，例如：if [ -f menu.txt ]; then echo 有; fi', "Expected then after the if condition, for example: if [ -f menu.txt ]; then echo yes; fi"));
    let body = this.nonEmpty(this.list(new Set(['elif', 'else', 'fi'])), engineText('then 後面要有指令', "Expected a command after then"));
    clauses.push({ cond, body });
    for (;;) {
      if (this.isWord('elif')) {
        this.pos++;
        cond = this.nonEmpty(this.list(new Set(['then'])), engineText('elif 後面要接條件', "Expected a condition after elif"));
        this.expectWord('then', engineText('elif 的條件後面要有 then', "Expected then after the elif condition"));
        body = this.nonEmpty(this.list(new Set(['elif', 'else', 'fi'])), engineText('then 後面要有指令', "Expected a command after then"));
        clauses.push({ cond, body });
        continue;
      }
      if (this.isWord('else')) {
        this.pos++;
        elseBody = this.nonEmpty(this.list(new Set(['fi'])), engineText('else 後面要有指令', "Expected a command after else"));
      }
      this.expectWord('fi', engineText('if 要用 fi 結尾（fi 就是 if 倒過來寫）', "Missing fi to close if"));
      break;
    }
    return this.redirs({ t: 'if', clauses, else: elseBody, redirs: [] });
  }

  private forCmd(): Node {
    this.pos++;
    const t = this.peek();
    if (t && t.t === 'arith') {
      this.pos++;
      const parts = t.src.split(';');
      if (parts.length !== 3) throw this.error(engineText('for (( 初始值; 條件; 每次怎麼變 )) 裡要有兩個分號', "Arithmetic for loops need two semicolons: for (( init; condition; update ))"));
      if (this.isOp(';')) this.pos++;
      this.skipNewlines();
      this.expectWord('do', engineText('for (( ... )) 後面要有 do', "Expected do after for (( ... ))"));
      const body = this.nonEmpty(this.list(new Set(['done'])), engineText('do 後面要有指令', "Expected a command after do"));
      this.expectWord('done', engineText('for 迴圈要用 done 結尾', "Missing done to close for"));
      return this.redirs({ t: 'cfor', init: parts[0], cond: parts[1], step: parts[2], body, redirs: [] });
    }
    const name = t && t.t === 'w' ? plainText(t.w) : null;
    if (name === null || !NAME_RE.test(name)) throw this.error(engineText('for 後面要接變數名稱，例如：for i in 1 2 3; do echo $i; done', "Expected a variable name after for, for example: for i in 1 2 3; do echo $i; done"), !t);
    this.pos++;
    let items: Word[] | null = null;
    this.skipNewlines();
    if (this.isWord('in')) {
      this.pos++;
      items = [];
      for (;;) {
        const x = this.peek();
        if (!x || x.t !== 'w') break;
        items.push(x.w);
        this.pos++;
      }
      if (items.some((w) => plainText(w) === 'do')) throw this.error(engineText('清單和 do 中間要有分號或換行，例如：for i in 1 2 3; do echo $i; done', "Separate the list and do with a semicolon or newline: for i in 1 2 3; do echo $i; done"));
    }
    if (this.isOp(';')) this.pos++;
    this.skipNewlines();
    this.expectWord('do', engineText('for 迴圈的清單後面要有 do，例如：for i in 1 2 3; do echo $i; done', "Expected do after the for loop list, for example: for i in 1 2 3; do echo $i; done"));
    const body = this.nonEmpty(this.list(new Set(['done'])), engineText('do 後面要有指令', "Expected a command after do"));
    this.expectWord('done', engineText('for 迴圈要用 done 結尾', "Missing done to close for"));
    return this.redirs({ t: 'for', name, items, body, redirs: [] });
  }

  private whileCmd(until: boolean): Node {
    const kw = until ? 'until' : 'while';
    this.pos++;
    const cond = this.nonEmpty(this.list(new Set(['do'])), (isEngineEnglish() ? `Expected a condition after ${kw}, for example: ${kw} [ $n -lt 3 ]; do ...; done` : `${kw} 後面要接條件，例如：${kw} [ $n -lt 3 ]; do …; done`));
    this.expectWord('do', (isEngineEnglish() ? `Expected do after the ${kw} condition` : `${kw} 的條件後面要有 do`));
    const body = this.nonEmpty(this.list(new Set(['done'])), engineText('do 後面要有指令', "Expected a command after do"));
    this.expectWord('done', (isEngineEnglish() ? `Missing done to close ${kw}` : `${kw} 迴圈要用 done 結尾`));
    return this.redirs({ t: 'while', until, cond, body, redirs: [] });
  }

  private caseCmd(): Node {
    this.pos++;
    const t = this.peek();
    if (!t || t.t !== 'w') throw this.error(engineText('case 後面要接要比對的值，例如：case $1 in', "Expected a value after case, for example: case $1 in"), !t);
    this.pos++;
    this.skipNewlines();
    this.expectWord('in', engineText('case 的值後面要有 in，例如：case $1 in', "Expected in after the case value, for example: case $1 in"));
    const arms: Array<{ pats: Word[]; body: List }> = [];
    for (;;) {
      this.skipNewlines();
      if (this.isWord('esac')) {
        this.pos++;
        break;
      }
      if (!this.peek()) throw this.error(engineText('case 要用 esac 結尾', "Missing esac to close case"), true);
      if (this.isOp('(')) this.pos++;
      const pats: Word[] = [];
      for (;;) {
        const p = this.peek();
        if (!p || p.t !== 'w') throw this.error(engineText('case 的每一項要寫成：模式) 指令 ;;', "Write each case arm as: pattern) command ;;"), !p);
        pats.push(p.w);
        this.pos++;
        if (this.isOp('|')) {
          this.pos++;
          continue;
        }
        break;
      }
      this.expectOp(')', engineText('case 的模式後面要有 )，例如：start) echo 開始 ;;', "Expected ) after the case pattern, for example: start) echo start ;;"));
      const body = this.list(new Set(['esac']));
      arms.push({ pats, body });
      if (this.isOp(';;')) {
        this.pos++;
        continue;
      }
      this.skipNewlines();
      if (this.isWord('esac')) {
        this.pos++;
        break;
      }
      throw this.error(engineText('case 的每一項要用 ;; 結尾', "Close each case arm with ;;"), !this.peek());
    }
    return this.redirs({ t: 'case', word: t.w, arms, redirs: [] });
  }

  private group(): Node {
    this.pos++;
    const body = this.nonEmpty(this.list(new Set(['}'])), engineText('{ 後面要有指令', "Expected a command after {"));
    this.expectWord('}', engineText('{ 要用 } 結尾（} 的前面要有分號或換行）', "Missing } to close {. Use a semicolon or newline before }."));
    return this.redirs({ t: 'group', body, redirs: [] });
  }

  private funcDef(keyword: boolean): Node {
    if (keyword) this.pos++;
    const t = this.peek();
    const name = t && t.t === 'w' ? plainText(t.w) : null;
    if (name === null || !FUNC_NAME_RE.test(name)) throw this.error(engineText('函式名稱只能用英文字母、數字和底線', "Function names may contain only ASCII letters, digits, and underscores"), !t);
    this.pos++;
    if (this.isOp('(')) {
      this.pos++;
      this.expectOp(')', engineText('函式名稱後面要寫 ()', "Expected () after the function name"));
    }
    this.skipNewlines();
    if (!this.peek()) throw this.error(engineText('函式要有內容，例如：hello() { echo 你好; }', "Expected a function body, for example: hello() { echo hello; }"), true);
    const body = this.command();
    if (body.t === 'simple') throw this.error(engineText('函式的內容要用 { } 包起來，例如：hello() { echo 你好; }', "Wrap the function body in braces, for example: hello() { echo hello; }"));
    return { t: 'func', name, body };
  }

  private condCmd(): Node {
    const line = this.line();
    this.pos++;
    const items: Array<Word | string> = [];
    for (;;) {
      const t = this.peek();
      if (!t) throw this.error(engineText('[[ 要用 ]] 結尾', "Missing ]] to close [["), true);
      if (t.t === 'w' && plainText(t.w) === ']]') {
        this.pos++;
        break;
      }
      if (t.t === 'op') {
        if (['&&', '||', '(', ')', '<', '>'].includes(t.v)) {
          items.push(t.v);
          this.pos++;
          continue;
        }
        throw this.error(engineText('[[ 要用 ]] 結尾', "Missing ]] to close [["));
      }
      if (t.t === 'arith') throw this.error(engineText('[[ ]] 裡面不能放 (( ))', "(( )) is not allowed inside [[ ]]"));
      items.push(t.w);
      this.pos++;
    }
    return this.redirs({ t: 'cond', items, redirs: [], line });
  }
}

export function parse(src: string): List {
  return new Parser(new Lexer(src).tokens()).program();
}

/** 給測試和舊程式用：把一行切成詞和運算子（引號已經拿掉）。 */
export function tokenize(input: string): Array<{ text: string }> | { error: string } {
  try {
    return new Lexer(input).tokens().map((t) => ({ text: t.t === 'op' ? t.v : t.t === 'arith' ? `((${t.src}))` : wordText(t.w) }));
  } catch (e) {
    if (e instanceof BashSyntaxError) return { error: e.message };
    throw e;
  }
}

// ───────────────────────── 萬用字元與大括號 ─────────────────────────

const escapeGlob = (s: string) => s.replace(/[\\*?[\]]/g, '\\$&');

function hasGlob(pat: string): boolean {
  for (let i = 0; i < pat.length; i++) {
    const c = pat[i];
    if (c === '\\') i++;
    else if (c === '*' || c === '?') return true;
    else if (c === '[' && pat.indexOf(']', i + 2) > 0) return true;
  }
  return false;
}

function unescapeGlob(pat: string): string {
  return pat.replace(/\\(.)/g, '$1');
}

/**
 * 萬用字元比對器；anyChar：* 也比對 /（case、[[ ]]、${x%…} 用）。
 * 不轉成 RegExp（`*a*a*a…` 會回溯到卡死），改用 glob.ts 的線性比對。
 */
function globRegex(pat: string, anyChar: boolean): GlobMatcher {
  return compileGlob(pat, anyChar);
}

function globMatch(pat: string, s: string): boolean {
  return globRegex(pat, true).test(s);
}

function splitTopLevel(s: string, sep: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let cur = '';
  for (const c of s) {
    if (c === '{') depth++;
    if (c === '}') depth--;
    if (c === sep && depth === 0) {
      out.push(cur);
      cur = '';
    } else cur += c;
  }
  out.push(cur);
  return out;
}

function rangeItems(a: string, b: string, stepStr?: string): string[] | null {
  const num = /^-?\d+$/;
  if (num.test(a) && num.test(b)) {
    const x = Number(a);
    const y = Number(b);
    const step = Math.abs(Number(stepStr ?? 1)) || 1;
    const width = /^-?0\d/.test(a) || /^-?0\d/.test(b) ? Math.max(a.length, b.length) : 0;
    const out: string[] = [];
    for (let v = x; x <= y ? v <= y : v >= y; v += x <= y ? step : -step) {
      out.push(width ? String(v).padStart(width, '0') : String(v));
      if (out.length > 10000) break;
    }
    return out;
  }
  if (/^[a-zA-Z]$/.test(a) && /^[a-zA-Z]$/.test(b)) {
    const x = a.charCodeAt(0);
    const y = b.charCodeAt(0);
    const out: string[] = [];
    for (let v = x; x <= y ? v <= y : v >= y; v += x <= y ? 1 : -1) out.push(String.fromCharCode(v));
    return out;
  }
  return null;
}

/** {a,b,c} 和 {1..5} 展開成好幾個字串 */
function expandBraces(s: string): string[] {
  for (let i = 0; i < s.length; i++) {
    if (s[i] !== '{') continue;
    let depth = 0;
    let j = i;
    for (; j < s.length; j++) {
      if (s[j] === '{') depth++;
      else if (s[j] === '}' && --depth === 0) break;
    }
    if (j >= s.length) return [s];
    const inner = s.slice(i + 1, j);
    let items: string[] | null = null;
    const r = /^(-?\w+)\.\.(-?\w+)(?:\.\.(-?\d+))?$/.exec(inner);
    if (r) items = rangeItems(r[1], r[2], r[3]);
    else {
      const parts = splitTopLevel(inner, ',');
      if (parts.length > 1) items = parts;
    }
    if (!items) continue;
    const pre = s.slice(0, i);
    const tails = expandBraces(s.slice(j + 1));
    const mids = items.flatMap((it) => expandBraces(it));
    // {a,b}{a,b}{a,b}… 每多一組就翻倍：先算總數，太多就停下來，不要真的生出來
    if (mids.length * tails.length > MAX_BRACE_WORDS) {
      throw new ResourceLimit((isEngineEnglish() ? `Brace expansion would generate ${(mids.length * tails.length).toLocaleString()} words, exceeding the limit of ${MAX_BRACE_WORDS.toLocaleString()}` : `大括號展開會產生 ${(mids.length * tails.length).toLocaleString()} 個字，超過上限 ${MAX_BRACE_WORDS.toLocaleString()}`));
    }
    const out: string[] = [];
    for (const mid of mids) for (const tail of tails) out.push(pre + mid + tail);
    return out;
  }
  return [s];
}

function braceExpand(w: Word): Word[] {
  const idx = w.parts.findIndex((p) => p.k === 'lit' && p.q === 0 && p.v.includes('{') && p.v.includes('}'));
  if (idx < 0) return [w];
  const p = w.parts[idx] as { v: string };
  const variants = expandBraces(p.v);
  if (variants.length <= 1) return [w];
  return variants.map((v) => ({ parts: [...w.parts.slice(0, idx), { k: 'lit', v, q: 0 } as Part, ...w.parts.slice(idx + 1)], raw: w.raw }));
}

// ───────────────────────── 算式 $(( )) ─────────────────────────

const ARITH_TOKEN = /\s*(0[xX][0-9a-fA-F]+|\d+|[A-Za-z_][A-Za-z0-9_]*|\*\*=|<<=|>>=|\*\*|\+\+|--|<<|>>|<=|>=|==|!=|&&|\|\||[-+*/%&|^]=|[-+*/%<>=!~&|^?:,()])/y;
const PREC: Record<string, number> = { '||': 1, '&&': 2, '|': 3, '^': 4, '&': 5, '==': 6, '!=': 6, '<': 7, '>': 7, '<=': 7, '>=': 7, '<<': 8, '>>': 8, '+': 9, '-': 9, '*': 10, '/': 10, '%': 10, '**': 11 };
const ASSIGN_OPS = new Set(['=', '+=', '-=', '*=', '/=', '%=', '**=', '<<=', '>>=', '&=', '|=', '^=']);

interface VarAccess {
  get(name: string): string | undefined;
  set(name: string, value: string): void;
}

function binop(op: string, a: number, b: number): number {
  switch (op) {
    case '+':
      return a + b;
    case '-':
      return a - b;
    case '*':
      return a * b;
    case '/':
      if (b === 0) throw new BashError(engineText('算式錯誤：不能除以 0', "Arithmetic error: division by zero"));
      return Math.trunc(a / b);
    case '%':
      if (b === 0) throw new BashError(engineText('算式錯誤：不能除以 0', "Arithmetic error: division by zero"));
      return a % b;
    case '**':
      if (b < 0) throw new BashError(engineText('算式錯誤：次方不能是負數', "Arithmetic error: negative exponent"));
      return a ** b;
    case '<<':
      return a << b;
    case '>>':
      return a >> b;
    case '&':
      return a & b;
    case '|':
      return a | b;
    case '^':
      return a ^ b;
    case '==':
      return a === b ? 1 : 0;
    case '!=':
      return a !== b ? 1 : 0;
    case '<':
      return a < b ? 1 : 0;
    case '>':
      return a > b ? 1 : 0;
    case '<=':
      return a <= b ? 1 : 0;
    case '>=':
      return a >= b ? 1 : 0;
    case '&&':
      return a && b ? 1 : 0;
    case '||':
      return a || b ? 1 : 0;
  }
  throw new BashError((isEngineEnglish() ? `Arithmetic error: unrecognized operator ${op}` : `算式錯誤：看不懂 ${op}`));
}

class Arith {
  toks: string[] = [];
  i = 0;
  constructor(
    src: string,
    readonly vars: VarAccess,
    readonly depth = 0,
  ) {
    ARITH_TOKEN.lastIndex = 0;
    let pos = 0;
    const s = src.trim();
    while (pos < s.length) {
      ARITH_TOKEN.lastIndex = pos;
      const m = ARITH_TOKEN.exec(s);
      if (!m) throw new BashError((isEngineEnglish() ? `Arithmetic error: unexpected "${s.slice(pos).trim()}" (use integers and operators such as + - * / %)` : `算式錯誤：看不懂「${s.slice(pos).trim()}」（只能用整數和 + - * / % 這些符號）`));
      this.toks.push(m[1]);
      pos = ARITH_TOKEN.lastIndex;
    }
  }

  run(): number {
    if (!this.toks.length) return 0;
    const v = this.expr();
    if (this.i < this.toks.length) throw new BashError((isEngineEnglish() ? `Arithmetic error: unexpected trailing tokens "${this.toks.slice(this.i).join(' ')}"` : `算式錯誤：「${this.toks.slice(this.i).join(' ')}」多出來了`));
    return v;
  }

  private peek(o = 0): string | undefined {
    return this.toks[this.i + o];
  }

  private num(name: string): number {
    const v = (this.vars.get(name) ?? '').trim();
    if (v === '') return 0;
    if (/^-?\d+$/.test(v)) return Number(v);
    if (this.depth < 5) return new Arith(v, this.vars, this.depth + 1).run();
    throw new BashError((isEngineEnglish() ? `Arithmetic error: ${name} is not a number` : `算式錯誤：${name} 的值不是數字`));
  }

  private expr(ev = true): number {
    let v = this.assign(ev);
    while (this.peek() === ',') {
      this.i++;
      v = this.assign(ev);
    }
    return v;
  }

  private assign(ev = true): number {
    const name = this.peek();
    const op = this.peek(1);
    if (name && NAME_RE.test(name) && op && ASSIGN_OPS.has(op)) {
      this.i += 2;
      const rhs = this.assign(ev);
      if (!ev) return 0;
      const v = op === '=' ? rhs : binop(op.slice(0, -1), this.num(name), rhs);
      this.vars.set(name, String(v));
      return v;
    }
    const c = this.binary(1, ev);
    if (this.peek() === '?') {
      this.i++;
      const a = this.assign(ev && c !== 0);
      if (this.peek() !== ':') throw new BashError(engineText('算式錯誤：? 後面要有 :', "Arithmetic error: expected : after ?"));
      this.i++;
      const b = this.assign(ev && c === 0);
      return ev ? (c ? a : b) : 0;
    }
    return c;
  }

  private binary(min: number, ev = true): number {
    let left = this.unary(ev);
    for (;;) {
      const op = this.peek();
      const p = op === undefined ? undefined : PREC[op];
      if (p === undefined || p < min) return left;
      this.i++;
      if (op === '&&') {
        const right = this.binary(p + 1, ev && left !== 0);
        left = ev ? (left && right ? 1 : 0) : 0;
      } else if (op === '||') {
        const right = this.binary(p + 1, ev && left === 0);
        left = ev ? (left || right ? 1 : 0) : 0;
      } else {
        const right = op === '**' ? this.binary(p, ev) : this.binary(p + 1, ev);
        left = ev ? binop(op!, left, right) : 0;
      }
    }
  }

  private unary(ev = true): number {
    const t = this.peek();
    if (t === '!') {
      this.i++;
      const v = this.unary(ev);
      return ev ? (v ? 0 : 1) : 0;
    }
    if (t === '-') {
      this.i++;
      const v = this.unary(ev);
      return ev ? -v : 0;
    }
    if (t === '+') {
      this.i++;
      return this.unary(ev);
    }
    if (t === '~') {
      this.i++;
      const v = this.unary(ev);
      return ev ? ~v : 0;
    }
    if (t === '++' || t === '--') {
      this.i++;
      const name = this.peek();
      if (!name || !NAME_RE.test(name)) throw new BashError((isEngineEnglish() ? `Arithmetic error: expected a variable name after ${t}` : `算式錯誤：${t} 後面要接變數名稱`));
      this.i++;
      if (!ev) return 0;
      const v = this.num(name) + (t === '++' ? 1 : -1);
      this.vars.set(name, String(v));
      return v;
    }
    const name = this.peek();
    const post = this.peek(1);
    if (name && NAME_RE.test(name) && (post === '++' || post === '--')) {
      this.i += 2;
      if (!ev) return 0;
      const old = this.num(name);
      this.vars.set(name, String(old + (post === '++' ? 1 : -1)));
      return old;
    }
    return this.primary(ev);
  }

  private primary(ev = true): number {
    const t = this.toks[this.i++];
    if (t === undefined) throw new BashError(engineText('算式錯誤：算式不完整', "Arithmetic error: incomplete expression"));
    if (t === '(') {
      const v = this.expr(ev);
      if (this.toks[this.i++] !== ')') throw new BashError(engineText('算式錯誤：少了 )', "Arithmetic error: missing )"));
      return v;
    }
    if (/^0[xX]/.test(t)) return ev ? parseInt(t, 16) : 0;
    if (/^\d+$/.test(t)) return ev ? Number(t) : 0;
    if (NAME_RE.test(t)) return ev ? this.num(t) : 0;
    throw new BashError((isEngineEnglish() ? `Arithmetic error: unexpected ${t}` : `算式錯誤：這裡不應該出現 ${t}`));
  }
}

// ───────────────────────── test、[、[[ ]] ─────────────────────────

const UNARY_TESTS = new Set(['-e', '-f', '-d', '-s', '-r', '-w', '-x', '-z', '-n', '-L', '-h']);
const BINARY_TESTS = new Set(['=', '==', '!=', '<', '>', '-eq', '-ne', '-lt', '-le', '-gt', '-ge']);

function toInt(s: string): number {
  if (!/^\s*[-+]?\d+\s*$/.test(s)) throw new BashError((isEngineEnglish() ? `${s === '' ? engineText('（空字串）', "(empty string)") : s}: integer expression expected (use = or != for text)` : `${s === '' ? engineText('（空字串）', "(empty string)") : s}：需要整數（比較文字請用 = 或 !=）`));
  return Number(s);
}

function unaryTest(world: World, op: string, arg: string): boolean {
  const { fs } = world;
  const p = resolvePath(world.cwd, arg || '.');
  switch (op) {
    case '-z':
      return arg === '';
    case '-n':
      return arg !== '';
    case '-e':
      return arg !== '' && fs.exists(p);
    case '-f':
      return arg !== '' && fs.isFile(p);
    case '-d':
      return arg !== '' && fs.isDir(p);
    case '-s':
      return arg !== '' && fs.isFile(p) && (fs.read(p) ?? '').length > 0;
    case '-r':
      return arg !== '' && fs.exists(p) && fs.can(p, 'r');
    case '-w':
      return arg !== '' && fs.exists(p) && fs.can(p, 'w');
    case '-x':
      return arg !== '' && fs.exists(p) && fs.can(p, 'x');
    case '-L':
    case '-h':
      return arg !== '' && fs.isSymlink(p);
    default:
      return false;
  }
}

function binaryTest(a: string, op: string, b: string): boolean {
  switch (op) {
    case '=':
    case '==':
      return a === b;
    case '!=':
      return a !== b;
    case '<':
      return a < b;
    case '>':
      return a > b;
    case '-eq':
      return toInt(a) === toInt(b);
    case '-ne':
      return toInt(a) !== toInt(b);
    case '-lt':
      return toInt(a) < toInt(b);
    case '-le':
      return toInt(a) <= toInt(b);
    case '-gt':
      return toInt(a) > toInt(b);
    case '-ge':
      return toInt(a) >= toInt(b);
  }
  return false;
}

/** test 和 [ 的判斷，參數少時照 POSIX 的規則，多時用 -a、-o、! 和括號組合 */
function testArgs(a: string[], world: World): boolean {
  const n = a.length;
  if (n === 0) return false;
  if (n === 1) return a[0] !== '';
  if (n === 2) {
    if (a[0] === '!') return a[1] === '';
    if (UNARY_TESTS.has(a[0])) return unaryTest(world, a[0], a[1]);
    throw new BashError((isEngineEnglish() ? `${a[0]}: unary operator expected (if the variable is empty, quote it as "$name")` : `${a[0]}：需要一元運算子（變數是空的嗎？記得用雙引號包起來，例如 "$name"）`));
  }
  if (n === 3) {
    if (BINARY_TESTS.has(a[1])) return binaryTest(a[0], a[1], a[2]);
    if (a[0] === '!') return !testArgs(a.slice(1), world);
    if (a[0] === '(' && a[2] === ')') return a[1] !== '';
    if (a[1] === '-a' || a[1] === '-o') return a[1] === '-a' ? a[0] !== '' && a[2] !== '' : a[0] !== '' || a[2] !== '';
    throw new BashError((isEngineEnglish() ? `${a[1]}: unsupported comparison (use -eq, -lt, or -gt for numbers, = or != for text)` : `${a[1]}：看不懂的比較方式（數字用 -eq -lt -gt，文字用 = !=）`));
  }
  if (n === 4 && a[0] === '!') return !testArgs(a.slice(1), world);
  if (n === 4 && a[0] === '(' && a[3] === ')') return testArgs(a.slice(1, 3), world);
  let i = 0;
  const or = (): boolean => {
    let v = and();
    while (a[i] === '-o') {
      i++;
      const r = and();
      v = v || r;
    }
    return v;
  };
  const and = (): boolean => {
    let v = not();
    while (a[i] === '-a') {
      i++;
      const r = not();
      v = v && r;
    }
    return v;
  };
  const not = (): boolean => {
    if (a[i] === '!') {
      i++;
      return !not();
    }
    return primary();
  };
  const primary = (): boolean => {
    if (a[i] === '(') {
      i++;
      const v = or();
      if (a[i++] !== ')') throw new BashError(engineText('少了 )', "Missing )"));
      return v;
    }
    if (UNARY_TESTS.has(a[i]) && i + 1 < n) {
      const op = a[i];
      i += 2;
      return unaryTest(world, op, a[i - 1]);
    }
    if (i + 2 < n + 1 && BINARY_TESTS.has(a[i + 1])) {
      const v = binaryTest(a[i], a[i + 1], a[i + 2] ?? '');
      i += 3;
      return v;
    }
    return (a[i++] ?? '') !== '';
  };
  const v = or();
  if (i < n) throw new BashError((isEngineEnglish() ? `Unexpected "${a.slice(i).join(' ')}"` : `看不懂「${a.slice(i).join(' ')}」`));
  return v;
}

// ───────────────────────── 執行 ─────────────────────────

class Signal {
  constructor(
    readonly kind: 'break' | 'continue' | 'return' | 'exit',
    readonly n: number,
  ) {}
}

class StepLimit extends Error {}

interface Stream {
  buf: string;
  pos: number;
}

interface IO {
  stdin: Stream | null;
  out: OutLine[];
  err: OutLine[];
  tty: boolean;
}

interface Frame {
  kind: 'top' | 'func' | 'script' | 'source';
  name: string;
  args: string[];
  /** local 變數在離開函式時要還原的舊值 */
  saved: Map<string, string | undefined>;
}

interface Field {
  text: string;
  pat: string;
  glob: boolean;
  keep: boolean;
}

interface SavedState {
  vars: Record<string, string>;
  arrays: Record<string, ShellArray> | undefined;
  exported: string[];
  funcs: Record<string, FuncDef>;
  opts: ShellState['opts'];
  cwd: string;
}

export interface RunResult {
  lines: OutLine[];
  events: GameEvent[];
  effects: Effects;
  ok: boolean;
  /** 還沒打完（例如 for 還沒有 done），要繼續輸入下一行 */
  incomplete?: boolean;
}

export const MAX_STEPS = 5000;

export function defaultShell(): ShellState {
  return {
    vars: { HOME, USER: 'apprentice', LOGNAME: 'apprentice', SHELL: '/bin/bash', PATH: '/usr/local/bin:/usr/bin:/bin', HOSTNAME: 'shellandia', LANG: 'zh_TW.UTF-8', TERM: 'xterm-256color', EDITOR: 'edit' },
    exported: ['HOME', 'USER', 'LOGNAME', 'SHELL', 'PATH', 'HOSTNAME', 'LANG', 'TERM', 'EDITOR'],
    funcs: {},
    status: 0,
    opts: {},
  };
}

const has = (o: object, k: string) => Object.prototype.hasOwnProperty.call(o, k);

function writeText(sink: OutLine[], text: string, nl: boolean): void {
  if (!nl && text === '') return;
  const parts = text.split('\n');
  parts.forEach((t, k) => pushLine(sink, k === parts.length - 1 && !nl ? { text: t, nl: false } : line(t)));
}

/** printf 這類「自己決定換行」的輸出 */
function writeRaw(sink: OutLine[], text: string): void {
  if (!text) return;
  const parts = text.split('\n');
  const trailing = parts[parts.length - 1] === '';
  if (trailing) parts.pop();
  parts.forEach((t, k) => pushLine(sink, k === parts.length - 1 && !trailing ? { text: t, nl: false } : line(t)));
}

function cEscape(s: string, i: number): { ch: string; end: number; stop?: boolean } {
  const n = s[i + 1];
  const map: Record<string, string> = { n: '\n', t: '\t', '\\': '\\', a: '', b: '', e: '', r: '', '"': '"', "'": "'", '0': '' };
  if (n === 'c') return { ch: '', end: i + 1, stop: true };
  if (n !== undefined && n in map) return { ch: map[n], end: i + 1 };
  return { ch: '\\', end: i };
}

function unescapeC(s: string): { text: string; stop: boolean } {
  let out = '';
  for (let i = 0; i < s.length; i++) {
    if (s[i] === '\\') {
      const r = cEscape(s, i);
      if (r.stop) return { text: out, stop: true };
      out += r.ch;
      i = r.end;
    } else out += s[i];
  }
  return { text: out, stop: false };
}

function formatPrintf(fmt: string, args: string[]): string {
  let out = '';
  let ai = 0;
  let pass = 0;
  do {
    const startAi = ai;
    for (let i = 0; i < fmt.length; i++) {
      const c = fmt[i];
      if (c === '\\') {
        const r = cEscape(fmt, i);
        if (r.stop) return out;
        out += r.ch;
        i = r.end;
        continue;
      }
      if (c !== '%') {
        out += c;
        continue;
      }
      if (fmt[i + 1] === '%') {
        out += '%';
        i++;
        continue;
      }
      const m = /^%([-+ 0#]*)(\d+)?(?:\.(\d+))?([sdifxXocbu])/.exec(fmt.slice(i));
      if (!m) {
        out += c;
        continue;
      }
      i += m[0].length - 1;
      const [, flags, widthStr, precStr, conv] = m;
      const arg = args[ai++] ?? '';
      let s: string;
      const intOf = (x: string) => {
        if (x === '') return 0;
        const v = Number(x.trim());
        if (!Number.isFinite(v)) throw new BashError((isEngineEnglish() ? `printf: ${x}: not a number` : `printf: ${x}：不是數字`));
        return Math.trunc(v);
      };
      switch (conv) {
        case 'd':
        case 'i':
        case 'u':
          s = String(intOf(arg));
          if (flags.includes('+') && !s.startsWith('-')) s = '+' + s;
          break;
        case 'f': {
          const v = arg === '' ? 0 : Number(arg);
          if (!Number.isFinite(v)) throw new BashError((isEngineEnglish() ? `printf: ${arg}: not a number` : `printf: ${arg}：不是數字`));
          s = v.toFixed(precStr ? Number(precStr) : 6);
          break;
        }
        case 'x':
          s = intOf(arg).toString(16);
          break;
        case 'X':
          s = intOf(arg).toString(16).toUpperCase();
          break;
        case 'o':
          s = intOf(arg).toString(8);
          break;
        case 'c':
          s = [...arg][0] ?? '';
          break;
        case 'b':
          s = unescapeC(arg).text;
          break;
        default:
          s = precStr ? [...arg].slice(0, Number(precStr)).join('') : arg;
      }
      const width = widthStr ? Number(widthStr) : 0;
      if (width > MAX_PRINTF_WIDTH || Number(precStr || 0) > MAX_PRINTF_WIDTH) throw new ResourceLimit((isEngineEnglish() ? `printf: Field width or precision exceeds ${MAX_PRINTF_WIDTH.toLocaleString()}` : `printf：欄寬太大了（上限 ${MAX_PRINTF_WIDTH.toLocaleString()}）`));
      const len = [...s].length;
      if (len < width) {
        if (flags.includes('-')) s = s + ' '.repeat(width - len);
        else if (flags.includes('0') && /[diufxXo]/.test(conv)) s = s.startsWith('-') ? '-' + s.slice(1).padStart(width - 1, '0') : s.padStart(width, '0');
        else s = ' '.repeat(width - len) + s;
      }
      out += s;
    }
    pass++;
    if (ai === startAi) break;
  } while (ai < args.length && pass < 1000);
  return out;
}

/** ${x#…}／${x##…}／${x%…}／${x%%…}：一次掃描找出所有符合的前綴（或尾巴），時間與字串長度成正比。 */
function trimPattern(val: string, pat: string, op: string): string {
  const matcher = globRegex(pat, true);
  const ch = [...val];
  const n = ch.length;
  // matchLengths 由小到大：最短取第一個、最長取最後一個
  const pick = (lens: number[], longest: boolean): number => (lens.length ? lens[longest ? lens.length - 1 : 0] : -1);
  if (op === '#' || op === '##') {
    const k = pick(matcher.matchLengths(ch), op === '##');
    return k < 0 ? val : ch.slice(k).join('');
  }
  if (op === '%' || op === '%%') {
    // 字串和樣式都顛倒，就變成找前綴
    const k = pick(matcher.reversed().matchLengths([...ch].reverse()), op === '%%');
    return k < 0 ? val : ch.slice(0, n - k).join('');
  }
  return val;
}

function replacePattern(val: string, pat: string, rep: string, all: boolean): string {
  if (!pat) return val;
  const matcher = globRegex(pat, true);
  const ch = [...val];
  // 每個位置都要往後掃；樣式有 * 時最壞要掃到字串尾巴，字串太長就停下來
  if (matcher.hasStar && ch.length > MAX_PATTERN_SUBJECT) {
    throw new ResourceLimit((isEngineEnglish() ? `Parameter substitution with * is limited to strings of ${MAX_PATTERN_SUBJECT.toLocaleString()} characters` : `\${變數//樣式/取代}：字串太長了（超過 ${MAX_PATTERN_SUBJECT.toLocaleString()} 個字），樣式有 * 時無法比對`));
  }
  let out = '';
  let i = 0;
  let done = false;
  while (i < ch.length) {
    let hit = -1;
    if (!done) {
      // 從 i 開始最長的符合（長度至少 1）
      const lens = matcher.matchLengths(ch, i);
      const longest = lens.length ? lens[lens.length - 1] : 0;
      if (longest > 0) hit = i + longest;
    }
    if (hit > 0) {
      out += rep;
      i = hit;
      if (!all) done = true;
    } else out += ch[i++];
  }
  return out;
}

function quoteIfNeeded(s: string): string {
  return s === '' || /[\s'"$`\\|&;<>()*?]/.test(s) ? `'${s.replace(/'/g, `'\\''`)}'` : s;
}

type Builtin = (it: Interp, args: string[], io: IO) => number;

class Interp {
  steps = 0;
  frames: Frame[] = [{ kind: 'top', name: 'bash', args: [], saved: new Map() }];
  loopDepth = 0;
  condDepth = 0;
  subDepth = 0;
  scriptDepth = 0;
  curLine = 0;
  substStatus = 0;
  private seen = new Set<string>();
  private aliasStack = new Set<string>();

  constructor(
    readonly world: World,
    readonly res: RunResult,
  ) {}

  get sh(): ShellState {
    return this.world.sh!;
  }

  get frame(): Frame {
    return this.frames[this.frames.length - 1];
  }

  emit(e: GameEvent, key?: string): void {
    if (key) {
      if (this.seen.has(key)) return;
      this.seen.add(key);
    }
    this.res.events.push(e);
  }

  tick(): void {
    if (++this.steps > MAX_STEPS) throw new StepLimit();
  }

  fail(io: IO, msg: string, kind: 'err' | 'hint' = 'err'): void {
    pushLine(io.err, line(msg, kind));
  }

  /** 在腳本裡出錯時，前面加上「檔名：第幾行：」 */
  where(): string {
    for (let i = this.frames.length - 1; i >= 0; i--) {
      const f = this.frames[i];
      if (f.kind === 'script' || f.kind === 'source') return (isEngineEnglish() ? `${f.name}: line ${this.curLine}: ` : `${f.name}：第 ${this.curLine} 行：`);
    }
    return 'bash: ';
  }

  // ── 變數 ──

  getVar(name: string): string | undefined {
    switch (name) {
      case '?':
        return String(this.sh.status);
      case '#':
        return String(this.frame.args.length);
      case '@':
      case '*':
        return this.frame.args.join(' ');
      case '$':
        return '4242';
      case '!':
        return '';
      case '0':
        return [...this.frames].reverse().find((f) => f.kind === 'script' || f.kind === 'source')?.name ?? 'bash';
      case 'PWD':
        return this.world.cwd;
      case 'RANDOM':
        return String(Math.floor(Math.random() * 32768));
    }
    if (/^\d+$/.test(name)) return this.frame.args[Number(name) - 1];
    if (has(this.sh.vars, name)) return this.sh.vars[name];
    // $arr 等於 ${arr[0]}
    const arr = this.getArray(name);
    return arr && has(arr.items, '0') ? arr.items['0'] : undefined;
  }

  // ── 陣列 ──

  getArray(name: string): ShellArray | undefined {
    const all = this.sh.arrays;
    return all && has(all, name) ? all[name] : undefined;
  }

  /** 建立（或取回）陣列；原本是一般變數的話，它的值變成第 0 個元素 */
  ensureArray(name: string, assoc = false): ShellArray {
    const existing = this.getArray(name);
    if (existing) return existing;
    const arr: ShellArray = { items: Object.create(null) as Record<string, string> };
    if (assoc) arr.assoc = true;
    if (has(this.sh.vars, name)) {
      putItem(arr, '0', this.sh.vars[name]);
      delete this.sh.vars[name];
    }
    defineOwn((this.sh.arrays ??= Object.create(null) as Record<string, ShellArray>), name, arr);
    return arr;
  }

  /** 陣列的索引／鍵，照 Bash 的順序（一般陣列由小到大） */
  arrayKeys(name: string): string[] {
    const arr = this.getArray(name);
    if (!arr) return this.getVar(name) !== undefined ? ['0'] : [];
    const keys = Object.keys(arr.items);
    return arr.assoc ? keys : keys.sort((a, b) => Number(a) - Number(b));
  }

  arrayValues(name: string): string[] {
    const arr = this.getArray(name);
    if (!arr) {
      const v = this.getVar(name);
      return v === undefined ? [] : [v];
    }
    return this.arrayKeys(name).map((k) => arr.items[k]);
  }

  /** 把索引原文變成真正的鍵：關聯陣列照字面展開，一般陣列當算式算（負數從尾巴數回來） */
  arrayKey(name: string, sub: string, io: IO, forWrite: boolean): string {
    const arr = this.getArray(name);
    if (arr?.assoc) return this.expandNoSplit(Lexer.inlineWord(sub), io);
    let idx = this.arithText(sub, io);
    if (idx < 0) {
      const keys = this.arrayKeys(name);
      const top = keys.length ? Number(keys[keys.length - 1]) + 1 : 0;
      idx += top;
      if (idx < 0) throw new BashError((isEngineEnglish() ? `${name}[${sub}]: bad array subscript` : `${name}[${sub}]：陣列索引超出範圍`));
    }
    if (forWrite && !Number.isSafeInteger(idx)) throw new BashError((isEngineEnglish() ? `${name}[${sub}]: bad array subscript` : `${name}[${sub}]：陣列索引超出範圍`));
    return String(idx);
  }

  getElement(name: string, sub: string, io: IO): string | undefined {
    const key = this.arrayKey(name, sub, io, false);
    const arr = this.getArray(name);
    if (!arr) return key === '0' ? this.getVar(name) : undefined;
    return has(arr.items, key) ? arr.items[key] : undefined;
  }

  setElement(name: string, sub: string, value: string, append: boolean, io: IO): void {
    const key = this.arrayKey(name, sub, io, true);
    const arr = this.ensureArray(name);
    const next = append && has(arr.items, key) ? arr.items[key] + value : value;
    this.checkVarLen(`${name}[${key}]`, next);
    if (!has(arr.items, key) && Object.keys(arr.items).length >= MAX_ARRAY_ITEMS) this.arrayTooBig(name);
    putItem(arr, key, next);
    this.emit({ type: 'var', name, value: next }, `var:${name}`);
  }

  /** arr=(a b c)、arr+=(d)、m=([鍵]=值 …) */
  setArrayList(a: Assign, io: IO): void {
    const existing = this.getArray(a.name);
    const assoc = !!existing?.assoc;
    const arr: ShellArray = a.append && existing ? existing : { items: Object.create(null) as Record<string, string> };
    if (assoc) arr.assoc = true;
    if (a.append && !existing && has(this.sh.vars, a.name)) putItem(arr, '0', this.sh.vars[a.name]);
    const keys = Object.keys(arr.items).map(Number).filter((n) => Number.isSafeInteger(n));
    let next = assoc || !keys.length ? 0 : Math.max(...keys) + 1;
    const put = (key: string, v: string) => {
      this.checkVarLen(`${a.name}[${key}]`, v);
      if (!has(arr.items, key) && Object.keys(arr.items).length >= MAX_ARRAY_ITEMS) this.arrayTooBig(a.name);
      putItem(arr, key, v);
    };
    for (const w of a.list ?? []) {
      const m = /^\[([^\]]*)\]=/.exec(w.raw);
      if (m && w.parts[0]?.k === 'lit' && w.parts[0].q === 0) {
        const v = this.expandNoSplit(Lexer.inlineWord(w.raw.slice(m[0].length)), io);
        let key: string;
        if (assoc) key = this.expandNoSplit(Lexer.inlineWord(m[1]), io);
        else {
          const idx = this.arithText(m[1], io);
          if (idx < 0 || !Number.isSafeInteger(idx)) throw new BashError((isEngineEnglish() ? `${a.name}[${m[1]}]: bad array subscript` : `${a.name}[${m[1]}]：陣列索引超出範圍`));
          key = String(idx);
          next = idx + 1;
        }
        put(key, v);
        continue;
      }
      if (assoc) throw new BashError((isEngineEnglish() ? `${a.name}: ${w.raw}: must use a subscript when assigning an associative array, e.g. ${a.name}=([key]=value)` : `${a.name}：${w.raw}：關聯陣列要寫成 [鍵]=值，例如 ${a.name}=([apple]=紅色)`));
      for (const v of this.expand(w, io)) put(String(next++), v);
    }
    delete this.sh.vars[a.name];
    defineOwn((this.sh.arrays ??= Object.create(null) as Record<string, ShellArray>), a.name, arr);
    this.emit({ type: 'var', name: a.name, value: this.arrayValues(a.name).join(' ') }, `var:${a.name}`);
  }

  unsetVar(name: string, io: IO): void {
    const m = /^([A-Za-z_][A-Za-z0-9_]*)\[([^\]]*)\]$/.exec(name);
    if (m) {
      const arr = this.getArray(m[1]);
      if (m[2] === '@' || m[2] === '*') {
        if (arr) delete this.sh.arrays![m[1]];
        return;
      }
      if (arr) delete arr.items[this.arrayKey(m[1], m[2], io, false)];
      else if (this.arrayKey(m[1], m[2], io, false) === '0') delete this.sh.vars[m[1]];
      return;
    }
    delete this.sh.vars[name];
    if (this.getArray(name)) delete this.sh.arrays![name];
    this.sh.exported = this.sh.exported.filter((x) => x !== name);
  }

  /** 一般的 名稱=值（含 arr[i]=值、arr=(…)） */
  assign(a: Assign, io: IO): void {
    if (a.list) return this.setArrayList(a, io);
    const v = this.expandNoSplit(a.value, io);
    if (a.index !== undefined) return this.setElement(a.name, a.index, v, a.append, io);
    this.setVar(a.name, a.append ? (this.getVar(a.name) ?? '') + v : v);
  }

  private arrayTooBig(name: string): never {
    throw new ResourceLimit((isEngineEnglish() ? `Array ${name} exceeds the ${MAX_ARRAY_ITEMS.toLocaleString()}-item limit` : `陣列 ${name} 太大了（超過 ${MAX_ARRAY_ITEMS.toLocaleString()} 個元素），已停止`));
  }

  private checkVarLen(name: string, value: string): void {
    if (value.length > MAX_VAR_LEN) throw new ResourceLimit((isEngineEnglish() ? `Variable ${name} exceeds the ${MAX_VAR_LEN.toLocaleString()}-character limit` : `變數 ${name} 太長了（超過 ${MAX_VAR_LEN.toLocaleString()} 個字），已停止`));
  }

  setVar(name: string, value: string): void {
    this.checkVarLen(name, value);
    // 對陣列設定一般值 = 設定第 0 個元素（和 Bash 一樣）
    const arr = this.getArray(name);
    if (arr) putItem(arr, '0', value);
    else this.sh.vars[name] = value;
    this.emit({ type: 'var', name, value }, `var:${name}`);
  }

  saveState(): SavedState {
    return { vars: { ...this.sh.vars }, arrays: cloneArrays(this.sh.arrays), exported: [...this.sh.exported], funcs: { ...this.sh.funcs }, opts: { ...this.sh.opts }, cwd: this.world.cwd };
  }

  restoreState(s: SavedState): void {
    this.sh.vars = s.vars;
    if (s.arrays) this.sh.arrays = s.arrays;
    else delete this.sh.arrays;
    this.sh.exported = s.exported;
    this.sh.funcs = s.funcs;
    this.sh.opts = s.opts;
    let cwd = s.cwd;
    while (cwd !== '/' && !this.world.fs.isDir(cwd)) cwd = dirname(cwd);
    this.world.cwd = cwd;
  }

  // ── 展開 ──

  private fields(w: Word, io: IO, split: boolean): Field[] {
    const fields: Field[] = [];
    let cur: Field | null = null;
    const get = (): Field => (cur ??= { text: '', pat: '', glob: false, keep: false });
    const end = () => {
      if (cur) fields.push(cur);
      cur = null;
    };
    w.parts.forEach((p, idx) => {
      if (p.k === 'lit') {
        let v = p.v;
        if (p.q === 0 && idx === 0 && ((v === '~' && w.parts.length === 1) || v.startsWith('~/'))) v = HOME + v.slice(1);
        const f = get();
        f.text += v;
        if (p.q === 0) {
          f.pat += v;
          if (hasGlob(v)) f.glob = true;
        } else {
          f.pat += escapeGlob(v);
          f.keep = true;
        }
        return;
      }
      if (p.k === 'var' && p.name === '@' && !p.op && p.q === 2) {
        this.emit({ type: 'expand', name: '@', value: this.frame.args.join(' ') }, 'expand:@');
        this.frame.args.forEach((a, k) => {
          if (k > 0) end();
          const f = get();
          f.text += a;
          f.pat += escapeGlob(a);
          f.keep = true;
        });
        return;
      }
      if (p.k === 'var' && p.q === 2 && p.sub === '@' && (!p.op || p.op === 'keys') && !p.ind) {
        const items = p.op === 'keys' ? this.arrayKeys(p.name) : this.arrayValues(p.name);
        this.emit({ type: 'expand', name: p.name, value: items.join(' ') }, `expand:${p.name}`);
        if (!items.length) {
          // "${arr[@]}" 是空陣列時一個字也不產生（"x${arr[@]}" 仍保留 x）
          return;
        }
        items.forEach((a, k) => {
          if (k > 0) end();
          const f = get();
          f.text += a;
          f.pat += escapeGlob(a);
          f.keep = true;
        });
        return;
      }
      const val = this.expandPart(p, io);
      if (p.q !== 0 || !split) {
        const f = get();
        f.text += val;
        f.pat += p.q !== 0 ? escapeGlob(val) : val;
        if (p.q !== 0) f.keep = true;
        return;
      }
      val.split(/[ \t\n]+/).forEach((piece, k) => {
        if (k > 0) end();
        if (!piece) return;
        const f = get();
        f.text += piece;
        f.pat += piece;
        if (hasGlob(piece)) f.glob = true;
      });
    });
    end();
    return fields;
  }

  /** 一般的展開：大括號、變數、指令替換、算式、分詞、萬用字元 */
  expand(w: Word, io: IO): string[] {
    const out: string[] = [];
    for (const word of braceExpand(w)) {
      for (const f of this.fields(word, io, true)) {
        if (f.glob) {
          const hits = this.glob(f.pat);
          if (hits.length) {
            out.push(...hits);
            continue;
          }
        }
        if (f.text !== '' || f.keep) out.push(f.text);
      }
    }
    return out;
  }

  /** 不分詞、不展開萬用字元（變數設定、case 的值、[[ ]]） */
  expandNoSplit(w: Word, io: IO): string {
    return this.fields(w, io, false)
      .map((f) => f.text)
      .join(' ');
  }

  /** 當成比對模式：有引號的部分照字面比對 */
  expandPattern(w: Word, io: IO): string {
    return this.fields(w, io, false)
      .map((f) => f.pat)
      .join(' ');
  }

  private expandPart(p: Exclude<Part, { k: 'lit' }>, io: IO): string {
    if (p.k === 'cmd') return this.substitute(p.src, io);
    if (p.k === 'arith') return String(this.arithText(p.src, io));
    return this.param(p, io);
  }

  private param(p: { name: string; op?: string; arg?: string; sub?: string; ind?: boolean }, io: IO): string {
    if (p.ind) {
      // ${!ref}：ref 的值是另一個變數的名字（也可以是 arr[2]）
      const ref = this.getVar(p.name) ?? '';
      const m = /^([A-Za-z_][A-Za-z0-9_]*|[0-9]+)(?:\[([^\]]*)\])?$/.exec(ref);
      if (!m) {
        if (ref === '' && !p.op) return '';
        throw new BashError((isEngineEnglish() ? `${p.name}: invalid indirect expansion (its value '${ref}' is not a variable name)` : `${p.name}：間接展開失敗（它的值「${ref}」不是變數名稱）`));
      }
      return this.param({ ...p, name: m[1], sub: m[2], ind: false }, io);
    }
    if (p.op === 'keys') return this.arrayKeys(p.name).join(' ');
    let val: string | undefined;
    if (p.sub === '@' || p.sub === '*') {
      const vs = this.arrayValues(p.name);
      if (p.op === 'len') return String(vs.length);
      val = vs.length ? vs.join(' ') : undefined;
    } else if (p.sub !== undefined) val = this.getElement(p.name, p.sub, io);
    else val = this.getVar(p.name);
    this.emit({ type: 'expand', name: p.name, value: val ?? '' }, `expand:${p.name}`);
    if (this.sh.opts.u && val === undefined && !p.op) throw new BashError((isEngineEnglish() ? `${p.name}: unbound variable (set -u)` : `${p.name}：變數沒有設定（set -u）`));
    const op = p.op;
    if (!op) return val ?? '';
    if (op === 'len') return String([...(val ?? '')].length);
    const arg = () => this.expandNoSplit(Lexer.inlineWord(p.arg ?? ''), io);
    const argPat = () => this.expandPattern(Lexer.inlineWord(p.arg ?? ''), io);
    switch (op) {
      case ':-':
        return val ? val : arg();
      case '-':
        return val !== undefined ? val : arg();
      case ':=':
      case '=':
        if (op === ':=' ? !val : val === undefined) {
          const v = arg();
          this.setVar(p.name, v);
          return v;
        }
        return val ?? '';
      case ':+':
        return val ? arg() : '';
      case '+':
        return val !== undefined ? arg() : '';
      case ':?':
      case '?':
        if (op === ':?' ? !val : val === undefined) throw new BashError(`${p.name}：${arg() || engineText('變數沒有設定', "unbound variable")}`);
        return val ?? '';
      case '#':
      case '##':
      case '%':
      case '%%':
        return trimPattern(val ?? '', argPat(), op);
      case '/':
      case '//': {
        const raw = p.arg ?? '';
        let k = 0;
        while (k < raw.length && raw[k] !== '/') k += raw[k] === '\\' ? 2 : 1;
        const pat = this.expandPattern(Lexer.inlineWord(raw.slice(0, k)), io);
        const rep = this.expandNoSplit(Lexer.inlineWord(raw.slice(k + 1)), io);
        return replacePattern(val ?? '', pat, rep, op === '//');
      }
      case ':': {
        const [offS, lenS] = (p.arg ?? '').split(':');
        const ch = [...(val ?? '')];
        let off = this.arithText(offS, io);
        if (off < 0) off = Math.max(0, ch.length + off);
        let endIdx = ch.length;
        if (lenS !== undefined) {
          const l = this.arithText(lenS, io);
          endIdx = l < 0 ? ch.length + l : off + l;
        }
        return ch.slice(off, Math.max(off, endIdx)).join('');
      }
      case '^^':
        return (val ?? '').toUpperCase();
      case ',,':
        return (val ?? '').toLowerCase();
      case '^':
        return (val ?? '').charAt(0).toUpperCase() + (val ?? '').slice(1);
      case ',':
        return (val ?? '').charAt(0).toLowerCase() + (val ?? '').slice(1);
    }
    return val ?? '';
  }

  /** $( 指令 )：在子 shell 執行，拿它的輸出（去掉結尾的換行） */
  substitute(src: string, io: IO): string {
    this.emit({ type: 'syntax', kind: 'subst' }, 'syntax:subst');
    let ast: List;
    try {
      ast = parse(src);
    } catch (e) {
      if (e instanceof BashSyntaxError) {
        this.fail(io, `${this.where()}$(${src})：${e.message}`);
        this.substStatus = 2;
        return '';
      }
      throw e;
    }
    const out: OutLine[] = [];
    const state = this.saveState();
    let code = 0;
    this.subDepth++;
    try {
      code = this.runList(ast, { stdin: io.stdin, out, err: io.err, tty: false });
    } catch (e) {
      if (e instanceof Signal && e.kind === 'exit') code = e.n;
      else throw e;
    } finally {
      this.subDepth--;
      this.restoreState(state);
    }
    this.substStatus = code;
    this.sh.status = code;
    return toText(out).replace(/\n+$/, '');
  }

  arithText(src: string, io: IO): number {
    this.emit({ type: 'syntax', kind: 'arith' }, 'syntax:arith');
    const text = this.expandNoSplit(Lexer.inlineWord(src), io);
    return new Arith(text, { get: (n) => this.getVar(n), set: (n, v) => this.setVar(n, v) }).run();
  }

  glob(pat: string): string[] {
    const { fs, cwd } = this.world;
    const absolute = pat.startsWith('/');
    const segs = pat.split('/').filter(Boolean);
    let partials: Array<{ disp: string; abs: string }> = [{ disp: absolute ? '/' : '', abs: absolute ? '/' : cwd }];
    const joinDisp = (a: string, b: string) => (a === '' ? b : a === '/' ? '/' + b : `${a}/${b}`);
    for (const seg of segs) {
      const next: typeof partials = [];
      for (const p of partials) {
        if (hasGlob(seg)) {
          if (!fs.isDir(p.abs)) continue;
          const re = globRegex(seg, false);
          for (const e of fs.children(p.abs)) {
            if (e.name.startsWith('.') && !seg.startsWith('.') && !seg.startsWith('\\.')) continue;
            if (re.test(e.name)) next.push({ disp: joinDisp(p.disp, e.name), abs: e.path });
          }
        } else {
          const name = unescapeGlob(seg);
          next.push({ disp: joinDisp(p.disp, name), abs: join(p.abs, name) });
        }
      }
      partials = next;
    }
    let hits = partials.filter((p) => fs.exists(p.abs));
    if (pat.endsWith('/')) hits = hits.filter((p) => fs.isDir(p.abs)).map((p) => ({ ...p, disp: p.disp + '/' }));
    return hits.map((p) => p.disp).sort();
  }

  // ── 執行 ──

  runList(list: List, io: IO): number {
    let code = 0;
    for (const item of list.items) {
      const { code: c, errExit } = this.runAndOr(item, io);
      code = c;
      if (errExit && this.sh.opts.e && code !== 0 && this.condDepth === 0 && (this.scriptDepth > 0 || this.subDepth > 0)) {
        throw new Signal('exit', code);
      }
    }
    return code;
  }

  private runAndOr(n: AndOr, io: IO): { code: number; errExit: boolean } {
    if (n.bg) {
      const first = n.first.cmds[0];
      const cmdWords = first && first.t === 'simple' ? first.words.flatMap((w) => this.expand(w, io)) : ['job'];
      const cmdLabel = cmdWords.join(' ') || 'job';
      const procs = (this.world.procs ??= []);
      const maxPid = procs.reduce((m, p) => Math.max(m, p.pid), 704);
      const pid = maxPid + 1;
      const job = procs.filter((p) => p.job !== undefined).length + 1;
      procs.push({ pid, user: this.world.user ?? 'apprentice', cpu: 3.2, mem: 1.1, cmd: cmdLabel, state: 'running', job });
      pushLine(io.out, line(`[${job}] ${pid}`));
      if (cmdWords[0] === 'mist_scan') {
        this.world.fs.write(join(this.world.cwd, 'scan_done.txt'), '霧語森林背景掃描完成：異常區域已標記！\n');
        this.emit({ type: 'cmd', name: 'mist_scan', code: 0 });
      }
      this.emit({ type: 'extra', name: 'bg', args: cmdWords, ok: true });
      this.sh.status = 0;
      return { code: 0, errExit: false };
    }
    const all = [n.first, ...n.rest.map((r) => r.p)];
    let code = 0;
    let errExit = false;
    for (let i = 0; i < all.length; i++) {
      if (i > 0) {
        const op = n.rest[i - 1].op;
        if ((op === '&&' && code !== 0) || (op === '||' && code === 0)) {
          errExit = false;
          continue;
        }
      }
      const last = i === all.length - 1;
      if (!last) this.condDepth++;
      try {
        code = this.runPipe(all[i], io);
        errExit = last && !all[i].neg;
      } finally {
        if (!last) this.condDepth--;
      }
    }
    return { code, errExit };
  }

  private runPipe(p: Pipeline, io: IO): number {
    let code = 0;
    if (p.cmds.length === 1) code = this.runNode(p.cmds[0], io);
    else {
      let stdin = io.stdin;
      p.cmds.forEach((c, i) => {
        const last = i === p.cmds.length - 1;
        const out: OutLine[] = last ? io.out : [];
        const snap = this.saveState();
        this.subDepth++;
        try {
          code = this.runNode(c, { stdin, out, err: io.err, tty: last && io.tty });
        } catch (e) {
          if (e instanceof Signal && e.kind === 'exit') code = e.n;
          else throw e;
        } finally {
          this.subDepth--;
          this.restoreState(snap);
        }
        if (!last) stdin = { buf: toText(out), pos: 0 };
      });
      if (code === 0) {
        this.emit({ type: 'pipe', commands: p.cmds.map((c) => (c.t === 'simple' && c.words[0] ? (plainText(c.words[0]) ?? c.words[0].raw) : c.t)) });
      }
    }
    if (p.neg) code = code === 0 ? 1 : 0;
    this.sh.status = code;
    return code;
  }

  runNode(node: Node, io: IO): number {
    try {
      if (node.t === 'simple') return this.runSimple(node, io);
      if (node.t === 'func') {
        this.sh.funcs[node.name] = node;
        this.emit({ type: 'syntax', kind: 'function' }, 'syntax:function');
        return 0;
      }
      return this.withRedirs(node.redirs, io, (io2) => this.runCompound(node, io2));
    } catch (e) {
      if (e instanceof BashError) {
        this.fail(io, this.where() + e.message);
        return 1;
      }
      throw e;
    }
  }

  private iterate(body: List, io: IO): { code: number; stop: boolean } {
    try {
      return { code: this.runList(body, io), stop: false };
    } catch (e) {
      if (e instanceof Signal && (e.kind === 'break' || e.kind === 'continue')) {
        if (e.n > 1) throw new Signal(e.kind, e.n - 1);
        return { code: 0, stop: e.kind === 'break' };
      }
      throw e;
    }
  }

  private cond(list: List, io: IO): number {
    this.condDepth++;
    try {
      return this.runList(list, io);
    } finally {
      this.condDepth--;
    }
  }

  private runCompound(node: Compound, io: IO): number {
    switch (node.t) {
      case 'if': {
        this.emit({ type: 'syntax', kind: 'if' }, 'syntax:if');
        for (const c of node.clauses) if (this.cond(c.cond, io) === 0) return this.runList(c.body, io);
        return node.else ? this.runList(node.else, io) : 0;
      }
      case 'for': {
        this.emit({ type: 'syntax', kind: 'for' }, 'syntax:for');
        const items = node.items ? node.items.flatMap((w) => this.expand(w, io)) : [...this.frame.args];
        let code = 0;
        this.loopDepth++;
        try {
          for (const v of items) {
            this.tick();
            this.setVar(node.name, v);
            const r = this.iterate(node.body, io);
            code = r.code;
            if (r.stop) break;
          }
        } finally {
          this.loopDepth--;
        }
        return code;
      }
      case 'cfor': {
        this.emit({ type: 'syntax', kind: 'for' }, 'syntax:for');
        let code = 0;
        this.loopDepth++;
        try {
          if (node.init.trim()) this.arithText(node.init, io);
          for (;;) {
            this.tick();
            if (node.cond.trim() && this.arithText(node.cond, io) === 0) break;
            const r = this.iterate(node.body, io);
            code = r.code;
            if (r.stop) break;
            if (node.step.trim()) this.arithText(node.step, io);
          }
        } finally {
          this.loopDepth--;
        }
        return code;
      }
      case 'while': {
        this.emit({ type: 'syntax', kind: node.until ? 'until' : 'while' }, `syntax:${node.until ? 'until' : 'while'}`);
        let code = 0;
        this.loopDepth++;
        try {
          for (;;) {
            this.tick();
            const c = this.cond(node.cond, io);
            if (node.until ? c === 0 : c !== 0) break;
            const r = this.iterate(node.body, io);
            code = r.code;
            if (r.stop) break;
          }
        } finally {
          this.loopDepth--;
        }
        return code;
      }
      case 'case': {
        this.emit({ type: 'syntax', kind: 'case' }, 'syntax:case');
        const value = this.expandNoSplit(node.word, io);
        for (const arm of node.arms) {
          for (const pat of arm.pats) if (globMatch(this.expandPattern(pat, io), value)) return this.runList(arm.body, io);
        }
        return 0;
      }
      case 'group':
        return this.runList(node.body, io);
      case 'sub': {
        const state = this.saveState();
        this.subDepth++;
        try {
          return this.runList(node.body, io);
        } catch (e) {
          if (e instanceof Signal && e.kind === 'exit') return e.n;
          throw e;
        } finally {
          this.subDepth--;
          this.restoreState(state);
        }
      }
      case 'arith':
        this.curLine = node.line;
        this.tick();
        return this.arithText(node.src, io) !== 0 ? 0 : 1;
      case 'cond':
        this.curLine = node.line;
        this.tick();
        return this.evalCond(node.items, io) ? 0 : 1;
    }
  }

  private runSimple(node: Extract<Node, { t: 'simple' }>, io: IO): number {
    this.tick();
    this.curLine = node.line;
    this.substStatus = 0;
    const argv: string[] = [];
    for (const w of node.words) argv.push(...this.expand(w, io));
    if (!argv.length) {
      for (const a of node.assigns) this.assign(a, io);
      if (node.redirs.length) return this.withRedirs(node.redirs, io, () => this.substStatus);
      return this.substStatus;
    }
    const restore: Array<[string, string | undefined, boolean]> = [];
    let lastValue = '';
    for (const a of node.assigns) {
      if (a.list || a.index !== undefined) {
        this.assign(a, io);
        continue;
      }
      const v = this.expandNoSplit(a.value, io);
      const nextVal = a.append ? (this.sh.vars[a.name] ?? '') + v : v;
      lastValue = nextVal;
      restore.push([a.name, this.sh.vars[a.name], this.sh.exported.includes(a.name)]);
      this.sh.vars[a.name] = nextVal;
      if (!this.sh.exported.includes(a.name)) this.sh.exported.push(a.name);
    }
    if (this.sh.opts.x) pushLine(io.err, line('+ ' + argv.map(quoteIfNeeded).join(' '), 'dim'));
    try {
      // \ls、'ls'、"ls"：開頭有跳脫或引號時不套用別名（和 Bash 一樣）
      const first = node.words[0]?.parts[0];
      const noAlias = !!first && first.q !== 0;
      const code = this.withRedirs(node.redirs, io, (io2) => this.invoke(argv, io2, noAlias ? { noAlias } : undefined));
      // ITEM=月光 藥水：少了引號，Bash 把「藥水」當成指令
      if (code === 127 && node.assigns.length && !this.resolvable(argv[0])) {
        const a = node.assigns[node.assigns.length - 1];
        this.fail(io, (isEngineEnglish() ? `Hint: Quote a value containing spaces, for example: ${a.name}="${lastValue} ${argv.join(' ')}"` : `提示：值裡面有空白時，要用引號把整個值包起來，例如：${a.name}="${lastValue} ${argv.join(' ')}"`), 'hint');
      }
      return code;
    } finally {
      for (let i = restore.length - 1; i >= 0; i--) {
        const [k, v, wasExported] = restore[i];
        if (v === undefined) delete this.sh.vars[k];
        else this.sh.vars[k] = v;
        if (!wasExported) this.sh.exported = this.sh.exported.filter((x) => x !== k);
      }
    }
  }

  private writeProblem(p: string, label: string): string | null {
    const { fs, git } = this.world;
    if (fs.isDir(p)) return (isEngineEnglish() ? `bash: ${label}: Is a directory` : `bash: ${label}：是資料夾，不能寫入`);
    if (!fs.isDir(dirname(p))) return (isEngineEnglish() ? `bash: ${label}: No such file or directory (the parent directory does not exist)` : `bash: ${label}：沒有這個檔案或資料夾（上層資料夾不存在）`);
    if (git && isInside(p, join(git.root, '.git'))) return (isEngineEnglish() ? `bash: ${label}: Git manages files inside .git. Direct edits are disabled in the simulator.` : `bash: ${label}：.git 裡的檔案由 Git 管理，這個遊戲不讓你直接改`);
    if (fs.isFile(p) && !fs.can(p, 'w', this.world.user)) return (isEngineEnglish() ? `bash: ${label}: Permission denied (read-only file)` : `bash: ${label}：Permission denied（權限不足，這個檔案現在是唯讀的）`);
    if (!fs.exists(p) && !fs.can(dirname(p), 'w', this.world.user)) return (isEngineEnglish() ? `bash: ${label}: Permission denied (cannot create a file in this directory)` : `bash: ${label}：Permission denied（權限不足，無法在這個資料夾建立檔案）`);
    return null;
  }

  private expandHeredoc(body: string, io: IO): string {
    if (!body.includes('$') && !body.includes('\\')) return body;
    let out = '';
    for (let i = 0; i < body.length; i++) {
      const ch = body[i];
      if (ch === '\\' && i + 1 < body.length) {
        const next = body[i + 1];
        if (next === '$' || next === '`' || next === '\\') {
          out += next;
          i++;
          continue;
        }
        if (next === '\n') {
          i++;
          continue;
        }
        out += ch;
        continue;
      }
      if (ch === '$') {
        if (body.startsWith('$((', i)) {
          let depth = 0;
          let j = i + 3;
          while (j < body.length) {
            if (body.startsWith('))', j) && depth === 0) break;
            if (body[j] === '(') depth++;
            else if (body[j] === ')') depth--;
            j++;
          }
          if (body.startsWith('))', j)) {
            out += String(this.arithText(body.slice(i + 3, j), io));
            i = j + 1;
            continue;
          }
        }
        if (body.startsWith('$(', i)) {
          let depth = 1;
          let j = i + 2;
          let q = '';
          while (j < body.length && depth > 0) {
            const c = body[j];
            if (q) {
              if (c === '\\' && q !== "'") j++;
              else if (c === q) q = '';
            } else if (c === "'" || c === '"') {
              q = c;
            } else if (c === '(') {
              depth++;
            } else if (c === ')') {
              depth--;
            }
            if (depth > 0) j++;
          }
          if (depth === 0) {
            out += this.substitute(body.slice(i + 2, j), io);
            i = j;
            continue;
          }
        }
        if (body[i + 1] === '{') {
          const end = body.indexOf('}', i + 2);
          if (end > i + 2) {
            out += this.expandNoSplit(Lexer.inlineWord(body.slice(i, end + 1)), io);
            i = end;
            continue;
          }
        }
        const m = /^\$([A-Za-z_][A-Za-z0-9_]*|[?#@*$0-9])/.exec(body.slice(i));
        if (m) {
          out += this.getVar(m[1]) ?? '';
          i += m[0].length - 1;
          continue;
        }
      }
      out += ch;
    }
    return out;
  }

  withRedirs(redirs: Redir[], io: IO, fn: (io: IO) => number): number {
    if (!redirs.length) return fn(io);
    const { fs } = this.world;
    const pending: Array<{ path: string; sink: OutLine[]; append: boolean }> = [];
    const cur: IO = { ...io };
    for (const r of redirs) {
      if (r.op === '2>&1') {
        cur.err = cur.out;
        continue;
      }
      if (r.op === '>&2') {
        cur.out = cur.err;
        continue;
      }
      if (r.op === '<<' || r.op === '<<-') {
        const raw = r.hd?.body ?? '';
        const text = r.hd?.expand ? this.expandHeredoc(raw, io) : raw;
        cur.stdin = { buf: text, pos: 0 };
        continue;
      }
      const targets = this.expand(r.target!, io);
      if (targets.length !== 1) {
        this.fail(io, (isEngineEnglish() ? `bash: ${r.target!.raw}: ambiguous redirect (the value may be empty or split into words; try double quotes)` : `bash: ${r.target!.raw}：重新導向的目標不明確（變數是空的，或展開成好幾個字？試試加上雙引號）`));
        return 1;
      }
      const target = targets[0];
      if (r.op === '<') {
        if (target === '/dev/null') {
          cur.stdin = { buf: '', pos: 0 };
          continue;
        }
        if (fs.notDirInPath(this.world.cwd, target)) {
          this.fail(io, (isEngineEnglish() ? `bash: ${target}: Not a directory` : `bash: ${target}：不是資料夾`));
          return 1;
        }
        const p = resolvePath(this.world.cwd, target);
        if (!fs.isFile(p)) {
          this.fail(io, `bash: ${target}：${fs.isDir(p) ? engineText('是資料夾', "Is a directory") : engineText('沒有這個檔案或資料夾', "No such file or directory")}`);
          return 1;
        }
        if (!fs.can(p, 'r', this.world.user)) {
          this.fail(io, (isEngineEnglish() ? `bash: ${target}: Permission denied (cannot read)` : `bash: ${target}：權限不足（不能讀取）`));
          return 1;
        }
        cur.stdin = { buf: fs.read(p)!, pos: 0 };
        this.emit({ type: 'read', path: p });
        continue;
      }
      const sink: OutLine[] = [];
      if (target !== '/dev/null') {
        const p = resolvePath(this.world.cwd, target);
        const problem = this.writeProblem(p, target);
        if (problem) {
          this.fail(io, problem);
          return 1;
        }
        if (fs.exists(p) && isProtectedFor(this.world, p, 'overwrite')) {
          this.fail(io, protectMessage('bash', target, false, 'overwrite'));
          return 1;
        }
        const append = r.op.endsWith('>>');
        if (!append) fs.write(p, '');
        pending.push({ path: p, sink, append });
      }
      if (r.op === '>' || r.op === '>>') cur.out = sink;
      else if (r.op === '2>' || r.op === '2>>') cur.err = sink;
      else {
        cur.out = sink;
        cur.err = sink;
      }
    }
    cur.tty = io.tty && cur.out === io.out;
    try {
      return fn(cur);
    } finally {
      for (const p of pending) {
        const text = toText(p.sink);
        const before = p.append ? (fs.read(p.path) ?? '') : '';
        if (fs.isDir(dirname(p.path))) {
          fs.write(p.path, before + text);
          this.emit({ type: 'write', path: p.path, append: p.append });
        }
      }
    }
  }

  resolveInPath(name: string): string | null {
    if (name.includes('/')) return null;
    const pathVar = this.sh.vars.PATH ?? '';
    for (const rawDir of pathVar.split(':')) {
      if (!rawDir) continue;
      const dir = rawDir.startsWith('~/') ? HOME + rawDir.slice(1) : rawDir === '~' ? HOME : rawDir;
      const candidate = join(dir, name);
      if (this.world.fs.isFile(candidate) && this.world.fs.can(candidate, 'x', this.world.user)) return candidate;
    }
    return null;
  }

  invoke(argv: string[], io: IO, opts?: { noAlias?: boolean; noFunc?: boolean }): number {
    const [name, ...args] = argv;
    // 若已透過互動式 ssh 連上遠端主機，由遠端模擬處理一般指令直到 exit
    if (this.world.sshHost && name !== 'exit') {
      const host = this.world.remotes?.[this.world.sshHost];
      if (host) {
        if (name === 'pwd') {
          pushLine(io.out, line('/srv/beacon'));
          return 0;
        }
        if (name === 'ls') {
          const dir = args[0] ? args[0].replace(/\/+$/, '') : '/srv/beacon';
          const prefix = dir === '/' ? '/' : dir + '/';
          const items = Object.keys(host.files)
            .filter((k) => k.startsWith(prefix))
            .map((k) => k.slice(prefix.length).split('/')[0]);
          const uniq = [...new Set(items)].sort();
          if (uniq.length) pushLine(io.out, line(uniq.join('  ')));
          return 0;
        }
        if (name === 'cat') {
          const t = args[0];
          const p = t ? (t.startsWith('/') ? t : `/srv/beacon/${t}`) : '';
          if (p && has(host.files, p)) {
            for (const l of host.files[p].replace(/\n$/, '').split('\n')) pushLine(io.out, line(l));
            this.emit({ type: 'read', path: `remote:${this.world.sshHost}:${p}` });
            return 0;
          }
          this.fail(io, (isEngineEnglish() ? `cat: ${t ?? ''}: No such file on the remote host` : `cat: ${t ?? ''}：沒有這個遠端檔案`));
          return 1;
        }
      }
    }
    const aliases = this.sh.aliases;
    if (!opts?.noAlias && aliases && has(aliases, name) && !this.aliasStack.has(name)) {
      this.aliasStack.add(name);
      try {
        const expanded = `${aliases[name]}${args.length ? ' ' + args.map(quoteIfNeeded).join(' ') : ''}`;
        const code = runSource(this, expanded, io);
        this.emit({ type: 'extra', name: 'alias-run', args: [name], ok: code === 0 });
        return code;
      } finally {
        this.aliasStack.delete(name);
      }
    }
    if (!opts?.noFunc && has(this.sh.funcs, name)) return this.callFunc(name, args, io);
    const helpTarget = wantsHelp(name, args);
    if (helpTarget) return this.done(name, this.external(COMMANDS.man, helpTarget, io));
    if (has(BUILTINS, name)) return this.done(name, BUILTINS[name](this, args, io));
    if (has(COMMANDS, name)) return this.done(name, this.external(COMMANDS[name], args, io));
    if (name.includes('/')) return this.runFile(name, args, io, 'exec');
    const inPath = this.resolveInPath(name);
    if (inPath) return this.done(name, this.runFile(inPath, args, io, 'exec'));
    return this.notFound(name, args, io);
  }

  /** 這個名字找得到可以執行的東西嗎（函式、別名、內建指令、UNIX 指令、PATH 腳本、路徑） */
  resolvable(name: string): boolean {
    const lower = name.toLowerCase();
    return (
      has(this.sh.funcs, name) ||
      !!(this.sh.aliases && has(this.sh.aliases, name)) ||
      has(BUILTINS, lower) ||
      has(COMMANDS, lower) ||
      name.includes('/') ||
      this.resolveInPath(name) !== null
    );
  }

  private done(name: string, code: number): number {
    this.emit({ type: 'cmd', name, code }, `cmd:${name}:${code}`);
    return code;
  }

  external(cmd: Cmd, args: string[], io: IO): number {
    const s = io.stdin;
    let cached: string | null | undefined;
    const ctx = { world: this.world, out: [] as OutLine[], err: [] as OutLine[], events: this.res.events, effects: this.res.effects, tty: io.tty } as unknown as Ctx & { tty: boolean };
    Object.defineProperty(ctx, 'stdin', {
      enumerable: true,
      get: () => {
        if (cached === undefined) {
          cached = s ? s.buf.slice(s.pos) : null;
          if (s) s.pos = s.buf.length;
        }
        return cached;
      },
    });
    const code = cmd(ctx, args);
    for (const l of ctx.err) pushLine(io.err, l);
    for (const l of ctx.out) pushLine(io.out, l);
    return code;
  }

  callFunc(name: string, args: string[], io: IO): number {
    const fn = this.sh.funcs[name];
    this.emit({ type: 'call', name, args }, `call:${name}`);
    if (this.frames.length > 60) throw new BashError((isEngineEnglish() ? `${name}: Too many nested function calls. Check for recursion without a stopping condition.` : `${name}：函式呼叫太多層了（是不是自己呼叫自己停不下來？）`));
    const frame: Frame = { kind: 'func', name, args, saved: new Map() };
    this.frames.push(frame);
    try {
      return this.runNode(fn.body, io);
    } catch (e) {
      if (e instanceof Signal && e.kind === 'return') return e.n;
      throw e;
    } finally {
      this.frames.pop();
      for (const [k, v] of frame.saved) {
        if (v === undefined) delete this.sh.vars[k];
        else this.sh.vars[k] = v;
      }
    }
  }

  /** 執行腳本檔：exec（./run.sh，要有執行權限）、bash（bash run.sh）、source（在目前的 shell 執行） */
  runFile(path: string, args: string[], io: IO, via: 'exec' | 'bash' | 'source', opts: ShellState['opts'] = {}, src?: string): number {
    const { fs } = this.world;
    const p = src === undefined ? resolvePath(this.world.cwd, path) : path;
    if (src === undefined) {
      if (!fs.exists(p)) {
        this.fail(io, (isEngineEnglish() ? `${this.where()}${path}: No such file or directory` : `${this.where()}${path}：沒有這個檔案或資料夾`));
        return 127;
      }
      if (fs.isDir(p)) {
        this.fail(io, (isEngineEnglish() ? `${this.where()}${path}: Is a directory` : `${this.where()}${path}：是資料夾`));
        return 126;
      }
      if (!fs.can(p, 'r', this.world.user)) {
        this.fail(io, (isEngineEnglish() ? `${this.where()}${path}: Permission denied (cannot read)` : `${this.where()}${path}：權限不足（不能讀取）`));
        return 126;
      }
      if (via === 'exec' && !fs.can(p, 'x', this.world.user)) {
        this.fail(io, (isEngineEnglish() ? `bash: ${path}: Permission denied` : `bash: ${path}：權限不足（Permission denied）`));
        this.fail(io, (isEngineEnglish() ? `Hint: This file is not executable. Use chmod +x ${basename(p)} or run it with bash ${path}.` : `提示：這個檔案還不能執行。先用 chmod +x ${basename(p)} 加上執行權限，或改用 bash ${path}`), 'hint');
        this.emit({ type: 'script', path: p, code: 126, via });
        return 126;
      }
    }
    let ast: List;
    try {
      ast = parse(src ?? fs.read(p)!);
    } catch (e) {
      if (e instanceof BashSyntaxError) {
        this.fail(io, (isEngineEnglish() ? `${path}: line ${e.line}: ${e.incomplete ? engineText('腳本還沒寫完：', "Incomplete script: ") : ''}${e.message}` : `${path}：第 ${e.line} 行：${e.incomplete ? engineText('腳本還沒寫完：', "Incomplete script: ") : ''}${e.message}`));
        if (src === undefined) this.emit({ type: 'script', path: p, code: 2, via });
        return 2;
      }
      throw e;
    }
    const frame: Frame = { kind: via === 'source' ? 'source' : 'script', name: path, args: via === 'source' && !args.length ? [...this.frame.args] : args, saved: new Map() };
    let code = 0;
    if (via === 'source') {
      this.frames.push(frame);
      try {
        code = this.runList(ast, io);
      } catch (e) {
        if (e instanceof Signal && e.kind === 'return') code = e.n;
        else throw e;
      } finally {
        this.frames.pop();
      }
    } else {
      const state = this.saveState();
      const env: Record<string, string> = {};
      for (const k of this.sh.exported) if (has(this.sh.vars, k)) env[k] = this.sh.vars[k];
      this.sh.vars = env;
      this.sh.funcs = {};
      this.sh.opts = { ...opts };
      this.frames.push(frame);
      const loops = this.loopDepth;
      this.loopDepth = 0;
      this.scriptDepth++;
      try {
        code = this.runList(ast, io);
      } catch (e) {
        if (e instanceof Signal && (e.kind === 'exit' || e.kind === 'return')) code = e.n;
        else throw e;
      } finally {
        this.scriptDepth--;
        this.frames.pop();
        this.loopDepth = loops;
        this.restoreState(state);
      }
    }
    if (src === undefined) this.emit({ type: 'script', path: p, code, via });
    return code;
  }

  private notFound(name: string, args: string[], io: IO): number {
    const lower = name.toLowerCase();
    if (lower !== name && (has(COMMANDS, lower) || has(BUILTINS, lower))) {
      this.fail(io, (isEngineEnglish() ? `(Command names use lowercase. Running ${lower}.)` : `（指令要用小寫，已經幫你改成 ${lower}）`), 'hint');
      return this.invoke([lower, ...args], io);
    }
    this.emit({ type: 'unknown', name });
    const where = this.where();
    const say = (msg: string) => this.fail(io, where + msg);
    if (NAME_RE.test(name) && args.length && args[0].startsWith('=')) {
      say((isEngineEnglish() ? `${name}: command not found. Remove spaces around = to assign a variable, as in ${name}=${args.join(' ').slice(1).trim() || engineText('值', "value")}.` : `${name}：找不到指令。設定變數時，= 的兩邊不能有空格，要寫成 ${name}=${args.join(' ').slice(1).trim() || engineText('值', "value")}`));
      return 127;
    }
    if (name.startsWith('[') && name !== '[' && name !== '[[') {
      say((isEngineEnglish() ? `${name}: command not found. Put a space after [, for example: [ $n -gt 3 ]` : `${name}：找不到指令。[ 的後面要空一格，例如：[ $n -gt 3 ]`));
      return 127;
    }
    if (this.world.fs.isFile(resolvePath(this.world.cwd, name))) {
      say((isEngineEnglish() ? `${name}: command not found. Use ./ to run a file in the current directory, for example: ./${name}` : `${name}：找不到指令。要執行目前資料夾裡的檔案，前面要加 ./，例如：./${name}`));
      return 127;
    }
    // 只看自己的鍵：不然 __proto__、constructor 會讀到 Object.prototype 上的東西
    const win = Object.prototype.hasOwnProperty.call(WINDOWS_ALIASES, lower) ? WINDOWS_ALIASES[lower] : undefined;
    if (win) {
      say((isEngineEnglish() ? `${name}: Windows command. On UNIX, use ${win}.` : `${name}：這是 Windows 的指令，UNIX 要用 ${win}`));
      return 127;
    }
    const guess = suggest(name, [...new Set([...UNIX_COMMANDS, ...Object.keys(BUILTINS), ...Object.keys(this.sh.funcs)])]);
    say((isEngineEnglish() ? `${name}: command not found.${guess ? (isEngineEnglish() ? ` Did you mean ${guess}?` : `　你是不是要輸入 ${guess}？`) : engineText('（輸入 help 看看有哪些指令）', " Run help to see available commands.")}` : `找不到指令：${name}${guess ? (isEngineEnglish() ? ` Did you mean ${guess}?` : `　你是不是要輸入 ${guess}？`) : engineText('（輸入 help 看看有哪些指令）', " Run help to see available commands.")}`));
    return 127;
  }

  /** [[ ]]：不分詞，== 右邊可以用萬用字元，=~ 用正規表示式；&&／|| 短路求值不展開未執行的分支 */
  evalCond(items: Array<Word | string>, io: IO): boolean {
    this.emit({ type: 'syntax', kind: 'test' }, 'syntax:test');
    const opOf = (k: number): string | null => {
      const it = items[k];
      if (it === undefined) return null;
      return typeof it === 'string' ? it : plainText(it);
    };
    const evalStr = (it: Word | string): string => (typeof it === 'string' ? it : this.expandNoSplit(it, io));
    const evalPat = (it: Word | string): string => (typeof it === 'string' ? it : this.expandPattern(it, io));
    let i = 0;
    const isOp = (k: number, v: string) => opOf(k) === v;
    const or = (ev: boolean): boolean => {
      let v = and(ev);
      while (isOp(i, '||')) {
        i++;
        const r = and(ev && !v);
        v = ev ? v || r : false;
      }
      return v;
    };
    const and = (ev: boolean): boolean => {
      let v = not(ev);
      while (isOp(i, '&&')) {
        i++;
        const r = not(ev && v);
        v = ev ? v && r : false;
      }
      return v;
    };
    const not = (ev: boolean): boolean => {
      if (isOp(i, '!')) {
        i++;
        const v = not(ev);
        return ev ? !v : false;
      }
      return primary(ev);
    };
    const primary = (ev: boolean): boolean => {
      if (isOp(i, '(')) {
        i++;
        const v = or(ev);
        if (!isOp(i, ')')) throw new BashError(engineText('[[ ]]：少了 )', "[[ ]]: missing )"));
        i++;
        return v;
      }
      const a = items[i];
      if (a === undefined) throw new BashError(engineText('[[ ]]：條件不完整', "[[ ]]: incomplete test"));
      const aOp = opOf(i);
      const nextOp = opOf(i + 2);
      if (aOp && UNARY_TESTS.has(aOp) && items[i + 1] !== undefined && !(nextOp && BINARY_TESTS.has(nextOp))) {
        const argItem = items[i + 1];
        i += 2;
        return ev ? unaryTest(this.world, aOp, evalStr(argItem)) : false;
      }
      const op = opOf(i + 1);
      if (op && (BINARY_TESTS.has(op) || op === '=~')) {
        const b = items[i + 2];
        if (b === undefined) throw new BashError((isEngineEnglish() ? `[[ ]]: missing operand after ${op}` : `[[ ]]：${op} 右邊少了東西`));
        i += 3;
        if (!ev) return false;
        const as = evalStr(a);
        if (op === '==' || op === '=') return globMatch(evalPat(b), as);
        if (op === '!=') return !globMatch(evalPat(b), as);
        const bs = evalStr(b);
        if (op === '=~') {
          try {
            return userRegExp(bs).test(as);
          } catch (e) {
            throw new BashError(e instanceof UnsafeRegex ? `[[ ]]：${e.message}` : (isEngineEnglish() ? `[[ ]]: invalid regular expression: ${bs}` : `[[ ]]：${bs} 不是正確的正規表示式`));
          }
        }
        if (op.startsWith('-')) {
          const x = new Arith(as, { get: (n) => this.getVar(n), set: (n, v) => this.setVar(n, v) }).run();
          const y = new Arith(bs, { get: (n) => this.getVar(n), set: (n, v) => this.setVar(n, v) }).run();
          return binaryTest(String(x), op, String(y));
        }
        return binaryTest(as, op, bs);
      }
      i++;
      return ev ? evalStr(a) !== '' : false;
    };
    const v = or(true);
    if (i < items.length) {
      const leftover = items.slice(i).map((t) => (typeof t === 'string' ? t : t.raw)).join(' ');
      throw new BashError((isEngineEnglish() ? `[[ ]]: unexpected "${leftover}"` : `[[ ]]：看不懂「${leftover}」`));
    }
    return v;
  }
}

// ───────────────────────── 內建指令 ─────────────────────────

const STATIC_COMMANDS = new Set(['seq', 'sleep', 'date', 'basename', 'dirname', 'env', 'printenv', 'which']);

/** 用 defineProperty 寫入，鍵是 __proto__ 之類也只是普通的鍵，不會動到原型 */
function defineOwn<T>(obj: Record<string, T>, key: string, value: T): void {
  Object.defineProperty(obj, key, { value, writable: true, enumerable: true, configurable: true });
}

function putItem(arr: ShellArray, key: string, value: string): void {
  defineOwn(arr.items, key, value);
}

function cloneArrays(all: Record<string, ShellArray> | undefined): Record<string, ShellArray> | undefined {
  if (!all) return undefined;
  const out = Object.create(null) as Record<string, ShellArray>;
  for (const k of Object.keys(all)) {
    const items = Object.create(null) as Record<string, string>;
    for (const ik of Object.keys(all[k].items)) defineOwn(items, ik, all[k].items[ik]);
    defineOwn(out, k, all[k].assoc ? { assoc: true, items } : { items });
  }
  return out;
}

function dq(v: string): string {
  return `"${v.replace(/(["\\$`])/g, '\\$1')}"`;
}

/** declare -p：照 Bash 的格式印出變數／陣列 */
function declarePrint(it: Interp, names: string[], io: IO): number {
  const list = names.length ? names : [...Object.keys(it.sh.vars), ...Object.keys(it.sh.arrays ?? {})].sort();
  let code = 0;
  for (const n of list) {
    const arr = it.getArray(n);
    if (arr) {
      const body = it.arrayKeys(n).map((k) => `[${arr.assoc ? dq(k).slice(1, -1) : k}]=${dq(arr.items[k])}`).join(' ');
      pushLine(io.out, line(`declare -${arr.assoc ? 'A' : 'a'} ${n}=(${body})`));
    } else if (has(it.sh.vars, n)) {
      pushLine(io.out, line(`declare -${it.sh.exported.includes(n) ? 'x' : '-'} ${n}=${dq(it.sh.vars[n])}`));
    } else {
      it.fail(io, (isEngineEnglish() ? `declare: ${n}: not found` : `declare: ${n}：找不到這個變數`));
      code = 1;
    }
  }
  return code;
}

function varArg(a: string): RegExpExecArray | null {
  return /^([A-Za-z_][A-Za-z0-9_]*)(?:=([\s\S]*))?$/.exec(a);
}

function nearest(it: Interp, kinds: Frame['kind'][]): Frame | undefined {
  for (let i = it.frames.length - 1; i >= 0; i--) if (kinds.includes(it.frames[i].kind)) return it.frames[i];
  return undefined;
}

function runSource(it: Interp, src: string, io: IO): number {
  let ast: List;
  try {
    ast = parse(src);
  } catch (e) {
    if (e instanceof BashSyntaxError) {
      it.fail(io, `${it.where()}${e.message}`);
      return 2;
    }
    throw e;
  }
  return it.runList(ast, io);
}

const BUILTINS: Record<string, Builtin> = {
  echo(_it, args, io) {
    let nl = true;
    let esc = false;
    let i = 0;
    while (i < args.length && /^-[neE]+$/.test(args[i])) {
      for (const f of args[i].slice(1)) {
        if (f === 'n') nl = false;
        else esc = f === 'e';
      }
      i++;
    }
    let text = args.slice(i).join(' ');
    if (esc) {
      const r = unescapeC(text);
      text = r.text;
      if (r.stop) nl = false;
    }
    writeText(io.out, text, nl);
    return 0;
  },

  printf(it, args, io) {
    if (!args.length) {
      it.fail(io, engineText('printf: 用法：printf "格式" 參數…，例如：printf "%s 一杯 %d 元\\n" 奶茶 55', "Usage: printf \"format\" arguments..., for example: printf \"%s costs %d\\n\" tea 55"));
      return 2;
    }
    let rest = args;
    let target: string | null = null;
    if (rest[0] === '-v' && rest[1]) {
      target = rest[1];
      rest = rest.slice(2);
    }
    const text = formatPrintf(rest[0] ?? '', rest.slice(1));
    if (target) it.setVar(target, text);
    else writeRaw(io.out, text);
    return 0;
  },

  cd(it, args, io) {
    let target = args;
    if (args[0] === '-') {
      const old = it.sh.vars.OLDPWD;
      if (!old) {
        it.fail(io, engineText('cd: 還沒有上一個資料夾可以回去', "cd: No previous working directory"));
        return 1;
      }
      target = [old];
    }
    const before = it.world.cwd;
    const code = it.external(COMMANDS.cd, target, io);
    if (code === 0) {
      it.sh.vars.OLDPWD = before;
      if (args[0] === '-') pushLine(io.out, line(it.world.cwd));
    }
    return code;
  },

  export(it, args, io) {
    let unexport = false;
    const list: string[] = [];
    let endOpts = false;
    for (const a of args) {
      if (!endOpts && a === '--') {
        endOpts = true;
        continue;
      }
      if (!endOpts && a === '-n') {
        unexport = true;
        continue;
      }
      if (!endOpts && a === '-p') continue;
      list.push(a);
    }
    if (!list.length) {
      for (const k of [...it.sh.exported].sort()) if (it.sh.vars[k] !== undefined) pushLine(io.out, line(`declare -x ${k}="${it.sh.vars[k]}"`));
      return 0;
    }
    let code = 0;
    for (const a of list) {
      const m = varArg(a);
      if (!m) {
        it.fail(io, (isEngineEnglish() ? `export: '${a}': invalid variable name (use letters, digits, and underscores with no spaces around =)` : `export: '${a}'：不是合法的變數名稱（只能用英文字母、數字、底線，而且 = 兩邊不能有空格）`));
        code = 1;
        continue;
      }
      if (m[2] !== undefined) it.setVar(m[1], m[2]);
      if (unexport) it.sh.exported = it.sh.exported.filter((x) => x !== m[1]);
      else if (!it.sh.exported.includes(m[1])) it.sh.exported.push(m[1]);
      it.emit({ type: 'syntax', kind: 'export' }, 'syntax:export');
    }
    return code;
  },

  unset(it, args, io) {
    const funcs = args.includes('-f');
    for (const a of args.filter((x) => !x.startsWith('-'))) {
      if (funcs) delete it.sh.funcs[a];
      else it.unsetVar(a, io);
    }
    return 0;
  },

  local(it, args, io) {
    const f = nearest(it, ['func']);
    if (!f) {
      it.fail(io, engineText('local: 只能在函式裡面用', "local: Can only be used inside a function"));
      return 1;
    }
    for (const a of args) {
      const m = varArg(a);
      if (!m) continue;
      if (!f.saved.has(m[1])) f.saved.set(m[1], has(it.sh.vars, m[1]) ? it.sh.vars[m[1]] : undefined);
      if (m[2] === undefined) delete it.sh.vars[m[1]];
      else it.sh.vars[m[1]] = m[2];
    }
    return 0;
  },

  declare(it, args, io) {
    const flags = args.filter((a) => a.startsWith('-')).join('');
    const names = args.filter((a) => !a.startsWith('-'));
    if (flags.includes('p')) return declarePrint(it, names, io);
    if (/[aA]/.test(flags)) {
      // declare -a 名稱／declare -A 名稱：建立空陣列（之後用 名稱=(…) 或 名稱[鍵]=值 放東西）
      for (const a of names) {
        const m = /^([A-Za-z_][A-Za-z0-9_]*)$/.exec(a);
        if (!m) {
          it.fail(io, (isEngineEnglish() ? `declare: '${a}': give only the name here, then assign: declare -A colors; colors=([apple]=red)` : `declare: '${a}'：這裡只寫名稱，再另外設定值，例如：declare -A colors; colors=([apple]=紅色)`));
          return 1;
        }
        const assoc = flags.includes('A');
        const cur = it.getArray(a);
        if (cur && !!cur.assoc !== assoc) {
          it.fail(io, (isEngineEnglish() ? `declare: ${a}: cannot convert between indexed and associative arrays` : `declare: ${a}：一般陣列和關聯陣列不能互換，先 unset ${a}`));
          return 1;
        }
        it.ensureArray(a, assoc);
      }
      return 0;
    }
    if (!names.length) {
      for (const k of Object.keys(it.sh.vars).sort()) pushLine(io.out, line(`declare -- ${k}="${it.sh.vars[k]}"`));
      return 0;
    }
    if (nearest(it, ['func']) && !flags.includes('g')) BUILTINS.local(it, names, io);
    else for (const a of names) {
      const m = varArg(a);
      if (m) it.setVar(m[1], m[2] ?? it.sh.vars[m[1]] ?? '');
    }
    if (flags.includes('x')) BUILTINS.export(it, names.map((a) => a.split('=')[0]), io);
    return 0;
  },

  read(it, args, io) {
    let i = 0;
    while (i < args.length && args[i].startsWith('-')) {
      if (args[i] === '-p') i++;
      i++;
    }
    const names = args.slice(i);
    const s = io.stdin;
    if (!s) {
      it.fail(io, engineText('read: 這個遊戲的終端機沒辦法停下來等你打字。read 要搭配管線或檔案，例如：echo 游標 | read name，或 while read line; do …; done < 檔案', "read: Interactive input is unavailable in this simulator. Use a pipe or file, for example: echo cursor | read name"));
      return 1;
    }
    if (s.pos >= s.buf.length) return 1;
    const nl = s.buf.indexOf('\n', s.pos);
    const text = nl < 0 ? s.buf.slice(s.pos) : s.buf.slice(s.pos, nl);
    s.pos = nl < 0 ? s.buf.length : nl + 1;
    if (!names.length) names.push('REPLY');
    let rest = text.replace(/^[ \t]+/, '');
    names.forEach((n, k) => {
      if (k === names.length - 1) {
        it.setVar(n, rest.replace(/[ \t]+$/, ''));
        return;
      }
      const m = /^(\S*)[ \t]*([\s\S]*)$/.exec(rest)!;
      it.setVar(n, m[1]);
      rest = m[2];
    });
    return 0;
  },

  test(it, args, io) {
    it.emit({ type: 'syntax', kind: 'test' }, 'syntax:test');
    try {
      return testArgs(args, it.world) ? 0 : 1;
    } catch (e) {
      if (e instanceof BashError) {
        it.fail(io, `${it.where()}test: ${e.message}`);
        return 2;
      }
      throw e;
    }
  },

  '['(it, args, io) {
    it.emit({ type: 'syntax', kind: 'test' }, 'syntax:test');
    if (args[args.length - 1] !== ']') {
      it.fail(io, (isEngineEnglish() ? `${it.where()}[: missing closing ] (leave a space before it)` : `${it.where()}[: 少了結尾的 ]（] 的前面也要空一格）`));
      return 2;
    }
    try {
      return testArgs(args.slice(0, -1), it.world) ? 0 : 1;
    } catch (e) {
      if (e instanceof BashError) {
        it.fail(io, `${it.where()}[: ${e.message}`);
        return 2;
      }
      throw e;
    }
  },

  true: () => 0,
  false: () => 1,
  ':': () => 0,

  exit(it, args, io) {
    const { code, bad } = parseStatusArg(args[0], it.sh.status);
    if (bad) it.fail(io, (isEngineEnglish() ? `${it.where()}exit: ${args[0]}: numeric argument required` : `${it.where()}exit: ${args[0]}：需要數字參數`));
    if (it.scriptDepth > 0 || it.subDepth > 0) throw new Signal('exit', code);
    if (it.world.sshHost) {
      const h = it.world.sshHost;
      it.world.sshHost = null;
      pushLine(io.out, line(`Connection to ${h} closed.`, 'dim'));
      it.emit({ type: 'extra', name: 'ssh-exit', args: [h], ok: true });
      return 0;
    }
    if (it.world.userStack && it.world.userStack.length > 0) {
      const prev = it.world.userStack.pop()!;
      it.world.user = prev;
      it.sh.vars.USER = prev;
      pushLine(io.out, line((isEngineEnglish() ? `exit (switched back to ${prev})` : `exit（已切回 ${prev}）`), 'dim'));
      it.emit({ type: 'extra', name: 'su-exit', args: [prev], ok: true });
      return 0;
    }
    if (!bad) pushLine(io.out, line(engineText('（這是遊戲裡的終端機，關不掉喔！想換關卡請按上方的關卡選單）', "(This terminal stays open. Use the level menu to switch levels.)"), 'dim'));
    return code;
  },

  return(it, args, io) {
    if (!nearest(it, ['func', 'source'])) {
      it.fail(io, (isEngineEnglish() ? `${it.where()}return: Can only be used inside a function or sourced script` : `${it.where()}return: 只能在函式或 source 執行的腳本裡用`));
      return 1;
    }
    const { code, bad } = parseStatusArg(args[0], it.sh.status);
    if (bad) it.fail(io, (isEngineEnglish() ? `${it.where()}return: ${args[0]}: numeric argument required` : `${it.where()}return: ${args[0]}：需要數字參數`));
    throw new Signal('return', code);
  },

  break(it, args, io) {
    if (!it.loopDepth) {
      it.fail(io, (isEngineEnglish() ? `${it.where()}break: Can only be used inside a loop` : `${it.where()}break: 只能在迴圈裡面用`));
      return 1;
    }
    throw new Signal('break', Math.max(1, Number(args[0] ?? 1) || 1));
  },

  continue(it, args, io) {
    if (!it.loopDepth) {
      it.fail(io, (isEngineEnglish() ? `${it.where()}continue: Can only be used inside a loop` : `${it.where()}continue: 只能在迴圈裡面用`));
      return 1;
    }
    throw new Signal('continue', Math.max(1, Number(args[0] ?? 1) || 1));
  },

  shift(it, args) {
    const n = Number(args[0] ?? 1);
    if (!Number.isFinite(n) || n > it.frame.args.length) return 1;
    it.frame.args = it.frame.args.slice(n);
    return 0;
  },

  set(it, args, io) {
    if (!args.length) {
      for (const k of Object.keys(it.sh.vars).sort()) pushLine(io.out, line(`${k}=${quoteIfNeeded(it.sh.vars[k])}`));
      return 0;
    }
    for (let i = 0; i < args.length; i++) {
      const a = args[i];
      if (a === '--') {
        it.frame.args = args.slice(i + 1);
        return 0;
      }
      if (/^[-+][a-zA-Z]+$/.test(a)) {
        const on = a[0] === '-';
        for (const f of a.slice(1)) {
          if (f === 'o') i++;
          else if (f === 'e' || f === 'x' || f === 'u') it.sh.opts[f] = on;
        }
        continue;
      }
      it.frame.args = args.slice(i);
      return 0;
    }
    return 0;
  },

  source(it, args, io) {
    if (!args[0]) {
      it.fail(io, engineText('source: 要給檔名，例如：source config.sh', "source: Specify a file, for example: source config.sh"));
      return 2;
    }
    return it.runFile(args[0], args.slice(1), io, 'source');
  },

  bash(it, args, io) {
    const opts: ShellState['opts'] = {};
    let i = 0;
    while (i < args.length && /^-[exu]+$/.test(args[i])) {
      for (const f of args[i].slice(1)) opts[f as 'e' | 'x' | 'u'] = true;
      i++;
    }
    if (args[i] === '-c') {
      // bash -c '指令' 名稱 參數…：第一個多出來的字是 $0，後面才是 $1、$2
      const src = args[i + 1] ?? '';
      return it.runFile(args[i + 2] ?? 'bash', args.slice(i + 3), io, 'bash', opts, src);
    }
    if (i >= args.length) {
      pushLine(io.out, line(engineText('你已經在 bash 裡面了！要執行腳本請打：bash 檔名.sh', "You are already in Bash. To run a script, use bash script.sh."), 'hint'));
      return 0;
    }
    return it.runFile(args[i], args.slice(i + 1), io, 'bash', opts);
  },

  eval(it, args, io) {
    return runSource(it, args.join(' '), io);
  },

  let(it, args, io) {
    let v = 0;
    for (const a of args) v = it.arithText(a, io);
    return v !== 0 ? 0 : 1;
  },

  type(it, args, io) {
    let code = 0;
    for (const a of args) {
      if (it.sh.aliases && has(it.sh.aliases, a)) pushLine(io.out, line((isEngineEnglish() ? `${a} is aliased to '${it.sh.aliases[a]}'` : `${a} 是別名，代表 '${it.sh.aliases[a]}'`)));
      else if (has(it.sh.funcs, a)) pushLine(io.out, line((isEngineEnglish() ? `${a} is a shell function` : `${a} 是你定義的函式`)));
      else if (KEYWORDS.has(a)) pushLine(io.out, line((isEngineEnglish() ? `${a} is a shell keyword` : `${a} 是 shell 的關鍵字`)));
      else if (has(BUILTINS, a) && !STATIC_COMMANDS.has(a)) pushLine(io.out, line((isEngineEnglish() ? `${a} is a shell builtin` : `${a} 是 shell 內建指令`)));
      else if (has(COMMANDS, a) || STATIC_COMMANDS.has(a)) pushLine(io.out, line((isEngineEnglish() ? `${a} is /usr/bin/${a}` : `${a} 是 /usr/bin/${a}`)));
      else {
        it.fail(io, (isEngineEnglish() ? `type: ${a}: not found` : `type: ${a}：找不到`));
        code = 1;
      }
    }
    return code;
  },

  /** command 指令：跳過別名和函式直接執行；command -v 名稱 顯示它會執行什麼 */
  command(it, args, io) {
    let i = 0;
    let mode = '';
    while (i < args.length && /^-[vVp]+$/.test(args[i])) {
      if (args[i].includes('V')) mode = 'V';
      else if (args[i].includes('v') && mode !== 'V') mode = 'v';
      i++;
    }
    if (args[i] === '--') i++;
    const rest = args.slice(i);
    if (!rest.length) return 0;
    if (!mode) return it.invoke(rest, io, { noAlias: true, noFunc: true });
    if (mode === 'V') return BUILTINS.type(it, rest, io);
    let code = 0;
    for (const a of rest) {
      if (it.sh.aliases && has(it.sh.aliases, a)) pushLine(io.out, line(`alias ${a}='${it.sh.aliases[a]}'`));
      else if (has(it.sh.funcs, a) || KEYWORDS.has(a) || (has(BUILTINS, a) && !STATIC_COMMANDS.has(a))) pushLine(io.out, line(a));
      else if (has(COMMANDS, a) || STATIC_COMMANDS.has(a)) pushLine(io.out, line(`/usr/bin/${a}`));
      else {
        const p = it.resolveInPath(a);
        if (p) pushLine(io.out, line(p));
        else code = 1;
      }
    }
    return code;
  },

  which(it, args, io) {
    let code = 0;
    for (const a of args) {
      if (has(COMMANDS, a) || STATIC_COMMANDS.has(a)) pushLine(io.out, line(`/usr/bin/${a}`));
      else if (a.includes('/') && it.world.fs.isFile(resolvePath(it.world.cwd, a))) pushLine(io.out, line(a));
      else code = 1;
    }
    return code;
  },

  env(it, _args, io) {
    const vars: Record<string, string> = { PWD: it.world.cwd };
    for (const k of it.sh.exported) if (it.sh.vars[k] !== undefined) vars[k] = it.sh.vars[k];
    for (const k of Object.keys(vars).sort()) pushLine(io.out, line(`${k}=${vars[k]}`));
    return 0;
  },

  printenv(it, args, io) {
    if (!args.length) return BUILTINS.env(it, args, io);
    let code = 0;
    for (const a of args) {
      const v = a === 'PWD' ? it.world.cwd : it.sh.exported.includes(a) ? it.sh.vars[a] : undefined;
      if (v === undefined) code = 1;
      else pushLine(io.out, line(v));
    }
    return code;
  },

  seq(it, args, io) {
    let sep = '\n';
    const nums: string[] = [];
    for (let i = 0; i < args.length; i++) {
      if (args[i] === '-s') sep = args[++i] ?? '';
      else if (args[i] !== '-w') nums.push(args[i]);
    }
    const v = nums.map(Number);
    if (!v.length || v.length > 3 || v.some((x) => !Number.isFinite(x))) {
      it.fail(io, engineText('seq: 用法：seq 結束、seq 開始 結束、seq 開始 間隔 結束，例如：seq 1 5', "Usage: seq LAST, seq FIRST LAST, or seq FIRST INCREMENT LAST, for example: seq 1 5"));
      return 1;
    }
    const [first, step, last] = v.length === 1 ? [1, 1, v[0]] : v.length === 2 ? [v[0], 1, v[1]] : [v[0], v[1], v[2]];
    if (step === 0) {
      it.fail(io, engineText('seq: 間隔不能是 0', "seq: Increment must not be zero"));
      return 1;
    }
    const out: string[] = [];
    for (let x = first; step > 0 ? x <= last : x >= last; x += step) {
      out.push(String(Math.round(x * 1e9) / 1e9));
      if (out.length > 10000) break;
    }
    if (sep === '\n') for (const o of out) pushLine(io.out, line(o));
    else if (out.length) pushLine(io.out, line(out.join(sep)));
    return 0;
  },

  sleep(it, args, io) {
    if (!args[0] || !/^\d+(\.\d+)?[smh]?$/.test(args[0])) {
      it.fail(io, engineText('sleep: 要給秒數，例如：sleep 1', "sleep: Specify seconds, for example: sleep 1"));
      return 1;
    }
    return 0;
  },

  date(_it, args, io) {
    const d = new Date();
    const p2 = (n: number) => String(n).padStart(2, '0');
    const week = '日一二三四五六'[d.getDay()];
    const longDay = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][d.getDay()];
    const shortDay = longDay.slice(0, 3);
    const date = `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
    const time = `${p2(d.getHours())}:${p2(d.getMinutes())}:${p2(d.getSeconds())}`;
    const fmt = args.find((a) => a.startsWith('+'));
    if (fmt) {
      const map: Record<string, string> = {
        Y: String(d.getFullYear()),
        m: p2(d.getMonth() + 1),
        d: p2(d.getDate()),
        H: p2(d.getHours()),
        M: p2(d.getMinutes()),
        S: p2(d.getSeconds()),
        F: date,
        T: time,
        s: String(Math.floor(d.getTime() / 1000)),
        A: engineText(`星期${week}`, longDay),
        a: engineText(week, shortDay),
        '%': '%',
      };
      pushLine(io.out, line(fmt.slice(1).replace(/%(.)/g, (m, c: string) => map[c] ?? m)));
      return 0;
    }
    pushLine(io.out, line(engineText(
      `${d.getFullYear()}年${p2(d.getMonth() + 1)}月${p2(d.getDate())}日 (${week}) ${time} CST`,
      `${date} (${shortDay}) ${time} CST`,
    )));
    return 0;
  },

  basename(it, args, io) {
    if (!args[0]) {
      it.fail(io, engineText('basename: 要給路徑，例如：basename /home/apprentice/edict.txt', "basename: Specify a path, for example: basename /home/apprentice/edict.txt"));
      return 1;
    }
    let b = args[0].replace(/\/+$/, '') || '/';
    b = b === '/' ? '/' : b.slice(b.lastIndexOf('/') + 1);
    if (args[1] && b.endsWith(args[1]) && b !== args[1]) b = b.slice(0, -args[1].length);
    pushLine(io.out, line(b));
    return 0;
  },

  dirname(it, args, io) {
    if (!args[0]) {
      it.fail(io, engineText('dirname: 要給路徑，例如：dirname /home/apprentice/edict.txt', "dirname: Specify a path, for example: dirname /home/apprentice/edict.txt"));
      return 1;
    }
    const s = args[0].replace(/\/+$/, '');
    const k = s.lastIndexOf('/');
    pushLine(io.out, line(k < 0 ? '.' : k === 0 ? '/' : s.slice(0, k)));
    return 0;
  },

  alias(it, args, io) {
    const aliases = (it.sh.aliases ??= {});
    if (!args.length) {
      for (const [k, v] of Object.entries(aliases).sort(([a], [b]) => (a < b ? -1 : 1))) {
        pushLine(io.out, line(`alias ${k}='${v}'`));
      }
      return 0;
    }
    for (const a of args) {
      const eq = a.indexOf('=');
      if (eq < 0) {
        if (has(aliases, a)) pushLine(io.out, line(`alias ${a}='${aliases[a]}'`));
        else {
          it.fail(io, (isEngineEnglish() ? `alias: ${a}: not found` : `alias: ${a}：找不到這個別名`));
          return 1;
        }
      } else {
        const k = a.slice(0, eq);
        const v = a.slice(eq + 1);
        aliases[k] = v;
        it.emit({ type: 'extra', name: 'alias', args: [k, v], ok: true });
      }
    }
    return 0;
  },

  unalias(it, args, io) {
    const aliases = (it.sh.aliases ??= {});
    if (args.includes('-a')) {
      it.sh.aliases = {};
      return 0;
    }
    for (const a of args) {
      if (!has(aliases, a)) {
        it.fail(io, (isEngineEnglish() ? `unalias: ${a}: not found` : `unalias: ${a}：找不到這個別名`));
        return 1;
      }
      delete aliases[a];
    }
    return 0;
  },

  sudo(it, args, io) {
    const clean = args[0] === '-u' ? args.slice(2) : args;
    const targetUser = args[0] === '-u' && args[1] ? args[1] : 'root';
    if (!clean.length) {
      it.fail(io, engineText('sudo: 要接要執行的指令，例如：sudo cat /root/royal_edict.txt', "sudo: Specify a command, for example: sudo cat /root/royal_edict.txt"));
      return 1;
    }
    const SHELL_ONLY_BUILTINS = new Set([
      'cd', 'export', 'unset', 'local', 'alias', 'unalias', 'source', '.',
      'read', 'shift', 'return', 'exit', 'set', 'break', 'continue', 'eval',
    ]);
    if (SHELL_ONLY_BUILTINS.has(clean[0])) {
      it.fail(io, (isEngineEnglish() ? `sudo: ${clean[0]}: command not found (${clean[0]} is a shell builtin and cannot be run by sudo)` : `sudo: ${clean[0]}: command not found（${clean[0]} 是 shell 內建指令，不能用 sudo 執行）`));
      return 1;
    }
    const prevUser = it.world.user;
    it.world.user = targetUser;
    try {
      const code = it.invoke(clean, io);
      it.emit({ type: 'extra', name: 'sudo', args: clean, ok: code === 0 });
      return code;
    } finally {
      it.world.user = prevUser;
    }
  },

  xargs(it, args, io) {
    const s = io.stdin;
    const raw = s ? s.buf.slice(s.pos) : '';
    if (s) s.pos = s.buf.length;
    const tokens = raw.trim() ? raw.trim().split(/\s+/) : [];
    const cmd = args.length ? args : ['echo'];
    if (!tokens.length) {
      it.emit({ type: 'extra', name: 'xargs', args: cmd, ok: true });
      return 0;
    }
    const code = it.invoke([...cmd, ...tokens], io);
    it.emit({ type: 'extra', name: 'xargs', args: [...cmd, ...tokens], ok: code === 0 });
    return code;
  },

  find(it, args, io) {
    const { fs, cwd } = it.world;
    const roots: string[] = [];
    let i = 0;
    while (i < args.length && !args[i].startsWith('-') && args[i] !== '!' && args[i] !== '(') {
      roots.push(args[i++]);
    }
    if (!roots.length) roots.push('.');
    let namePat: string | null = null;
    let iname = false;
    let typeFilter: 'f' | 'd' | null = null;
    let execCmd: string[] | null = null;
    let execBatch = false;
    let doDelete = false;
    while (i < args.length) {
      const a = args[i++];
      if (a === '-name' && i < args.length) {
        namePat = args[i++];
        iname = false;
      } else if (a === '-iname' && i < args.length) {
        namePat = args[i++];
        iname = true;
      } else if (a === '-type' && i < args.length) {
        const t = args[i++];
        if (t === 'f' || t === 'd') typeFilter = t;
      } else if (a === '-delete') {
        doDelete = true;
      } else if (a === '-exec') {
        execCmd = [];
        while (i < args.length && args[i] !== ';' && args[i] !== '+') execCmd.push(args[i++]);
        execBatch = args[i] === '+';
        i++;
      } else {
        it.fail(io, (isEngineEnglish() ? `find: Unsupported option '${a}'` : `find: 不支援的選項 '${a}'`));
        return 1;
      }
    }
    const hits: string[] = [];
    const matchName = (n: string): boolean => {
      if (!namePat) return true;
      const a = iname ? n.toLowerCase() : n;
      const b = iname ? namePat.toLowerCase() : namePat;
      return globMatch(b, a);
    };
    let walkCode = 0;
    const walk = (abs: string, disp: string) => {
      const isDir = fs.isDir(abs);
      const isFile = fs.isFile(abs);
      const bname = abs === '/' ? '/' : basename(abs);
      const typeOk = !typeFilter || (typeFilter === 'd' ? isDir : isFile);
      if (typeOk && matchName(bname)) hits.push(disp);
      if (isDir) {
        if (!fs.can(abs, 'r', it.world.user)) {
          it.fail(io, (isEngineEnglish() ? `find: '${disp}': Permission denied` : `find: '${disp}'：Permission denied（權限不足）`));
          walkCode = 1;
          return;
        }
        for (const e of fs.children(abs)) {
          if (e.name === '.git') continue;
          const nextDisp = disp === '.' ? `./${e.name}` : disp === '/' ? `/${e.name}` : `${disp}/${e.name}`;
          walk(e.path, nextDisp);
        }
      }
    };
    for (const r of roots) {
      const abs = resolvePath(cwd, r);
      if (!fs.exists(abs)) {
        it.fail(io, (isEngineEnglish() ? `find: '${r}': No such file or directory` : `find: '${r}'：沒有這個檔案或資料夾`));
        return 1;
      }
      walk(abs, r.replace(/\/+$/, '') || '/');
    }
    let code = walkCode;
    if (doDelete) {
      for (const h of [...hits].reverse()) {
        const abs = resolvePath(cwd, h);
        if (!fs.exists(abs)) continue;
        if (isInside(HOME, abs)) {
          it.fail(io, (isEngineEnglish() ? `find: Cannot remove '${h}': This is a protected artifact or location.` : `find: 為了安全，遊戲不讓你刪除 '${h}'`));
          code = 1;
          continue;
        }
        const isDir = fs.isDir(abs);
        if (isProtectedFor(it.world, abs, 'remove')) {
          it.fail(io, protectMessage('find', h, isDir, 'remove'));
          code = 1;
          continue;
        }
        if (isDir && fs.children(abs).length > 0) continue;
        fs.remove(abs);
        it.emit({ type: 'rm', path: abs });
      }
    } else if (execCmd) {
      if (execBatch) {
        if (hits.length) {
          const argv = execCmd.flatMap((t) => (t === '{}' ? hits : [t]));
          code = it.invoke(argv, io);
        }
      } else {
        for (const h of hits) {
          const argv = execCmd.map((t) => (t === '{}' ? h : t));
          const c = it.invoke(argv, io);
          if (c !== 0) code = c;
        }
      }
    } else {
      for (const h of hits) pushLine(io.out, line(h));
    }
    it.emit({ type: 'extra', name: 'find', args, ok: code === 0 });
    return code;
  },

  history(it, _args, io) {
    const hist = it.world.history ?? [];
    if (!hist.length) {
      pushLine(io.out, line('  1  history', 'dim'));
    } else {
      hist.forEach((h, idx) => pushLine(io.out, line(`${String(idx + 1).padStart(4)}  ${h}`)));
    }
    it.emit({ type: 'extra', name: 'history', args: [], ok: true });
    return 0;
  },
};

BUILTINS['.'] = BUILTINS.source;
BUILTINS.sh = BUILTINS.bash;
BUILTINS.typeset = BUILTINS.declare;

function parseStatusArg(arg: string | undefined, fallback: number): { code: number; bad: boolean } {
  if (arg === undefined) return { code: fallback, bad: false };
  const s = arg.trim();
  if (!/^[+-]?\d+$/.test(s)) return { code: 2, bad: true };
  return { code: ((Number(s) % 256) + 256) % 256, bad: false };
}

const NO_HELP = new Set(['echo', 'printf', 'test', '[', 'man', 'help', 'true', 'false', ':']);

function wantsHelp(name: string, args: string[]): string[] | null {
  if (NO_HELP.has(name) || (!has(BUILTINS, name) && !has(COMMANDS, name))) return null;
  const end = args.indexOf('--');
  const head = end >= 0 ? args.slice(0, end) : args;
  if (!head.includes('--help')) return null;
  if (name === 'git') {
    const sub = head.find((a) => !a.startsWith('-'));
    if (!sub) return null; // git --help 由 runGit 處理
    const full = `git ${sub}`;
    return COMMAND_DOCS.some((d) => d.name === full) ? ['git', sub] : null;
  }
  return COMMAND_DOCS.some((d) => d.name === name || d.aliases?.includes(name)) ? [name] : null;
}

/** 內建指令和 UNIX 指令的名稱（Tab 補完、打錯字建議用） */
export const KNOWN_COMMANDS = [...new Set([...Object.keys(COMMANDS), ...Object.keys(BUILTINS)])].filter((c) => c !== '[' && c !== '.' && c !== ':');

/** 執行使用者輸入的一行（或一整段腳本）。 */
/** 資源上限或瀏覽器極限造成的錯誤，換成玩家看得懂的說明 */
function limitMessage(e: Error): string {
  if (e instanceof ResourceLimit) return e.message;
  if (/call stack/i.test(e.message)) return engineText('巢狀太深或自己呼叫自己停不下來（例如 source 自己、eval 自己、括號包太多層）', "Too much nesting or recursion. Check for self-referencing source or eval and deeply nested parentheses.");
  return engineText('產生的資料太大，超過瀏覽器能處理的上限', "The data exceeds the browser simulator's capacity");
}

export function runLine(world: World, input: string): RunResult {
  const res: RunResult = { lines: [], events: [], effects: {}, ok: true };
  if (world.pendingRm?.queue.length) {
    const cur = world.pendingRm.queue.shift()!;
    const ans = input.trim().toLowerCase();
    if (ans === 'y' || ans === 'yes') {
      if (world.fs.exists(cur.path) && !isProtectedFor(world, cur.path, 'remove')) {
        if (isInside(world.cwd, cur.path)) {
          world.cwd = dirname(cur.path);
          res.lines.push(line((isEngineEnglish() ? `(The working directory was removed. Returned to ${displayPath(world.cwd)}.)` : `（你原本所在的資料夾被刪掉了，已經退回 ${displayPath(world.cwd)}）`), 'dim'));
        }
        world.fs.remove(cur.path);
        res.events.push({ type: 'rm', path: cur.path });
        res.lines.push(line((isEngineEnglish() ? `(Removed '${cur.label}')` : `（已刪除 '${cur.label}'）`), 'dim'));
      }
    } else {
      res.lines.push(line((isEngineEnglish() ? `(Kept '${cur.label}')` : `（已取消刪除 '${cur.label}'）`), 'dim'));
    }
    if (world.pendingRm.queue.length > 0) {
      res.lines.push(line(rmPromptText(world.pendingRm.queue[0], world.pendingRm.reason), 'warn'));
    } else {
      world.pendingRm = undefined;
    }
    world.sh ??= defaultShell();
    world.sh.status = 0;
    syncGitDir(world);
    return res;
  }
  if (!input.trim()) return res;
  if (input.length > MAX_INPUT_LEN) {
    res.lines.push(line((isEngineEnglish() ? `bash: input exceeds ${MAX_INPUT_LEN.toLocaleString()} characters. Split it into smaller commands.` : `bash: 一次輸入太長了（超過 ${MAX_INPUT_LEN.toLocaleString()} 個字），請分成幾段輸入`), 'err'));
    res.ok = false;
    return res;
  }
  let ast: List;
  try {
    ast = parse(input);
  } catch (e) {
    if (e instanceof BashSyntaxError) {
      if (e.incomplete) {
        res.incomplete = true;
        return res;
      }
      res.lines.push(line(`bash: ${e.message}`, 'err'));
      res.ok = false;
      return res;
    }
    if (e instanceof RangeError) {
      res.lines.push(line(`bash: ${limitMessage(e)}`, 'err'));
      res.ok = false;
      return res;
    }
    throw e;
  }
  world.sh ??= defaultShell();
  const it = new Interp(world, res);
  let code = 0;
  try {
    code = it.runList(ast, { stdin: null, out: res.lines, err: res.lines, tty: true });
  } catch (e) {
    if (e instanceof StepLimit) {
      res.lines.push(line((isEngineEnglish() ? `(Stopped after ${MAX_STEPS} steps. Check for a loop whose condition never becomes false or counter never advances.)` : `（停下來了：執行超過 ${MAX_STEPS} 步，可能是無窮迴圈。檢查迴圈的條件會不會變成假，或計數有沒有增加）`), 'err'));
      code = 1;
    } else if (e instanceof Signal) code = e.n;
    else if (e instanceof ResourceLimit || e instanceof RangeError) {
      // 例如字串長到超過瀏覽器上限：停下來並說明，不讓整個畫面沒反應
      res.lines.push(line((isEngineEnglish() ? `(Stopped: ${limitMessage(e)})` : `（停下來了：${limitMessage(e)}）`), 'err'));
      code = 1;
    } else throw e;
  }
  world.sh.status = code;
  syncGitDir(world);
  res.ok = code === 0;
  return res;
}

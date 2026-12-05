/**
 * 萬用字元（glob）比對，不經過 RegExp。
 *
 * 以前把 `*a*a*a*…b` 轉成 `^[\s\S]*a[\s\S]*a…b$` 交給 RegExp，碰到不符合的長字串會回溯到天荒地老，
 * 例如 `[[ aaaa…a == *a*a*a*a*a*a*a*a*a*a*b ]]` 28 個字就要好幾秒，再長一點分頁就卡死。
 * 這裡改成同時追蹤「樣式走到哪些位置」（NFA 模擬），時間是 字串長度 × 樣式長度，不會爆炸。
 */

export interface GlobMatcher {
  test(s: string): boolean;
  /**
   * 從 cps[start] 開始一次掃描，回傳所有「cps[start..start+L) 符合樣式」的長度 L（由小到大）。
   * 給 ${x#…}、${x//…} 用，避免對每個切片各比一次；樣式走不下去時會提早結束。
   */
  matchLengths(cps: string[], start?: number): number[];
  /** 把樣式前後顛倒（比對字串尾巴用：顛倒字串後找前綴） */
  reversed(): GlobMatcher;
  /** 樣式裡有沒有 * */
  hasStar: boolean;
}

type Tok =
  | { k: 'lit'; c: string }
  | { k: 'one'; slash: boolean }
  | { k: 'star'; slash: boolean }
  | { k: 'cls'; neg: boolean; has: (c: string) => boolean };

const POSIX_CLASSES: Record<string, (c: string) => boolean> = {
  alpha: (c) => /^\p{L}$/u.test(c),
  digit: (c) => c >= '0' && c <= '9',
  alnum: (c) => /^[\p{L}\p{N}]$/u.test(c),
  upper: (c) => /^\p{Lu}$/u.test(c),
  lower: (c) => /^\p{Ll}$/u.test(c),
  space: (c) => /^\s$/u.test(c),
  punct: (c) => /^[!-/:-@[-`{-~]$/.test(c),
  xdigit: (c) => /^[0-9A-Fa-f]$/.test(c),
};

/** 解析 `[...]`（i 指向 `[`）；不成對時回傳 null，`[` 當一般字元。 */
function parseClass(cps: string[], i: number): { tok: Tok; end: number } | null {
  let j = i + 1;
  let neg = false;
  if (cps[j] === '!' || cps[j] === '^') {
    neg = true;
    j++;
  }
  const singles = new Set<string>();
  const ranges: Array<[string, string]> = [];
  const named: Array<(c: string) => boolean> = [];
  let first = true;
  while (j < cps.length) {
    let c = cps[j];
    if (c === ']' && !first) {
      const has = (ch: string) => singles.has(ch) || ranges.some(([a, b]) => ch >= a && ch <= b) || named.some((f) => f(ch));
      return { tok: { k: 'cls', neg, has }, end: j };
    }
    first = false;
    if (c === '[' && cps[j + 1] === ':') {
      const close = cps.indexOf(':', j + 2);
      if (close > 0 && cps[close + 1] === ']') {
        const name = cps.slice(j + 2, close).join('');
        const f = Object.prototype.hasOwnProperty.call(POSIX_CLASSES, name) ? POSIX_CLASSES[name] : undefined;
        if (f) {
          named.push(f);
          j = close + 2;
          continue;
        }
      }
    }
    if (c === '\\' && j + 1 < cps.length) c = cps[++j];
    if (cps[j + 1] === '-' && cps[j + 2] !== undefined && cps[j + 2] !== ']') {
      let hi = cps[j + 2];
      let skip = 3;
      if (hi === '\\' && cps[j + 3] !== undefined) {
        hi = cps[j + 3];
        skip = 4;
      }
      ranges.push([c, hi]);
      j += skip;
      continue;
    }
    singles.add(c);
    j++;
  }
  return null;
}

/**
 * 從 cps[start] 開始餵字元，每讀完一個字（以及開始前）呼叫 onPos(已讀長度, 是否走到樣式結尾)。
 * onPos 回傳 false 可以提早停止；所有狀態都死掉時也會停止。
 */
function scan(toks: Tok[], cps: string[], start: number, onPos: (len: number, accept: boolean) => boolean): void {
  const m = toks.length;
  let cur = new Uint8Array(m + 1);
  let next = new Uint8Array(m + 1);
  // 星號可以比對空字串：狀態 i 是星號時，也同時在 i+1
  const close = (set: Uint8Array) => {
    for (let i = 0; i < m; i++) if (set[i] && toks[i].k === 'star') set[i + 1] = 1;
  };
  cur[0] = 1;
  close(cur);
  if (!onPos(0, cur[m] === 1)) return;
  for (let p = start; p < cps.length; p++) {
    const ch = cps[p];
    next.fill(0);
    let any = false;
    for (let i = 0; i < m; i++) {
      if (!cur[i]) continue;
      const t = toks[i];
      if (t.k === 'star') {
        if (t.slash || ch !== '/') {
          next[i] = 1;
          any = true;
        }
      } else if (
        (t.k === 'lit' && t.c === ch) ||
        (t.k === 'one' && (t.slash || ch !== '/')) ||
        (t.k === 'cls' && t.has(ch) !== t.neg)
      ) {
        next[i + 1] = 1;
        any = true;
      }
    }
    if (!any) return;
    close(next);
    [cur, next] = [next, cur];
    if (!onPos(p - start + 1, cur[m] === 1)) return;
  }
}

function makeMatcher(toks: Tok[]): GlobMatcher {
  return {
    hasStar: toks.some((t) => t.k === 'star'),
    test(s) {
      const cps = [...s];
      let ok = false;
      scan(toks, cps, 0, (len, accept) => {
        if (len === cps.length) ok = accept;
        return true;
      });
      return ok;
    },
    matchLengths(cps, start = 0) {
      const out: number[] = [];
      scan(toks, cps, start, (len, accept) => {
        if (accept) out.push(len);
        return true;
      });
      return out;
    },
    reversed() {
      return makeMatcher([...toks].reverse());
    },
  };
}

/**
 * Bash 的萬用字元：`*`、`?`、`[abc]`／`[!a-z]`／`[[:digit:]]`、`\` 跳脫。
 * anyChar 為 true 時 `*`、`?` 也比對 `/`（case、[[ ]]、${x%…} 用）；false 用在路徑展開。
 */
export function compileGlob(pat: string, anyChar: boolean): GlobMatcher {
  const cps = [...pat];
  const toks: Tok[] = [];
  for (let i = 0; i < cps.length; i++) {
    const c = cps[i];
    if (c === '\\' && i + 1 < cps.length) toks.push({ k: 'lit', c: cps[++i] });
    else if (c === '*') {
      // 連續的 * 等於一個
      if (toks[toks.length - 1]?.k !== 'star') toks.push({ k: 'star', slash: anyChar });
    } else if (c === '?') toks.push({ k: 'one', slash: anyChar });
    else if (c === '[') {
      const cls = parseClass(cps, i);
      if (cls) {
        toks.push(cls.tok);
        i = cls.end;
      } else toks.push({ k: 'lit', c });
    } else toks.push({ k: 'lit', c });
  }
  return makeMatcher(toks);
}

/** .gitignore 的樣式：`**` 比對任意層資料夾（`**／` 連同斜線），`*`、`?` 不跨 `/`，其他字元照字面。 */
export function compileIgnoreGlob(glob: string): GlobMatcher {
  const cps = [...glob];
  const toks: Tok[] = [];
  for (let i = 0; i < cps.length; i++) {
    const c = cps[i];
    if (c === '*') {
      const slash = cps[i + 1] === '*';
      if (slash) {
        i++;
        if (cps[i + 1] === '/') i++;
      }
      const last = toks[toks.length - 1];
      if (last?.k === 'star') last.slash ||= slash;
      else toks.push({ k: 'star', slash });
    } else if (c === '?') toks.push({ k: 'one', slash: false });
    else toks.push({ k: 'lit', c });
  }
  return makeMatcher(toks);
}

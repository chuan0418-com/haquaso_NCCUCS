/** 以「行」為單位的差異比對與三方合併（diff3），給 git diff、merge、rebase 使用。 */

export function toLines(text: string): string[] {
  if (text === '') return [];
  const body = text.endsWith('\n') ? text.slice(0, -1) : text;
  return body.split('\n');
}

export function fromLines(lines: string[]): string {
  return lines.length ? lines.join('\n') + '\n' : '';
}

/** 最長共同子序列，回傳成對的行號（兩邊都遞增）。 */
export function lcs(a: string[], b: string[]): Array<[number, number]> {
  const n = a.length;
  const m = b.length;
  const dp: number[][] = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }
  const pairs: Array<[number, number]> = [];
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (a[i] === b[j]) {
      pairs.push([i, j]);
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) i++;
    else j++;
  }
  return pairs;
}

export type DiffOp = { op: ' ' | '-' | '+'; text: string };

export function diffLines(before: string, after: string): DiffOp[] {
  const a = toLines(before);
  const b = toLines(after);
  const out: DiffOp[] = [];
  let i = 0;
  let j = 0;
  for (const [x, y] of lcs(a, b)) {
    while (i < x) out.push({ op: '-', text: a[i++] });
    while (j < y) out.push({ op: '+', text: b[j++] });
    out.push({ op: ' ', text: a[i] });
    i++;
    j++;
  }
  while (i < a.length) out.push({ op: '-', text: a[i++] });
  while (j < b.length) out.push({ op: '+', text: b[j++] });
  return out;
}

export function countChanges(before: string, after: string): { added: number; removed: number } {
  let added = 0;
  let removed = 0;
  for (const d of diffLines(before, after)) {
    if (d.op === '+') added++;
    else if (d.op === '-') removed++;
  }
  return { added, removed };
}

export interface Merge3Result {
  content: string;
  conflict: boolean;
}

/**
 * 三方合併：以 base 為共同祖先，把 ours 和 theirs 的修改合在一起。
 * 兩邊都改了同一段而且改得不一樣時，寫入衝突標記。
 */
export function merge3(base: string, ours: string, theirs: string, oursLabel: string, theirsLabel: string): Merge3Result {
  const o = toLines(base);
  const a = toLines(ours);
  const b = toLines(theirs);
  const ma = new Map<number, number>(lcs(o, a));
  const mb = new Map<number, number>(lcs(o, b));
  // 同步點：base 裡兩邊都保留下來的行
  const syncs: Array<[number, number, number]> = [];
  for (let k = 0; k < o.length; k++) {
    const x = ma.get(k);
    const y = mb.get(k);
    if (x !== undefined && y !== undefined) syncs.push([k, x, y]);
  }
  syncs.push([o.length, a.length, b.length]);

  const out: string[] = [];
  let conflict = false;
  let po = 0;
  let pa = 0;
  let pb = 0;
  for (const [ko, ka, kb] of syncs) {
    const co = o.slice(po, ko);
    const ca = a.slice(pa, ka);
    const cb = b.slice(pb, kb);
    if (co.length || ca.length || cb.length) {
      if (same(ca, co)) out.push(...cb);
      else if (same(cb, co)) out.push(...ca);
      else if (same(ca, cb)) out.push(...ca);
      else {
        conflict = true;
        out.push(`<<<<<<< ${oursLabel}`, ...ca, '=======', ...cb, `>>>>>>> ${theirsLabel}`);
      }
    }
    if (ko < o.length) out.push(a[ka]);
    po = ko + 1;
    pa = ka + 1;
    pb = kb + 1;
  }
  return { content: fromLines(out), conflict };
}

function same(x: string[], y: string[]): boolean {
  return x.length === y.length && x.every((v, i) => v === y[i]);
}

export function hasConflictMarkers(text: string): boolean {
  return /^(<<<<<<< |=======$|>>>>>>> )/m.test(text);
}

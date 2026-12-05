import { isEngineEnglish } from './language';

/** Bash 歷史展開（History Expansion）：`!!` 代表上一條指令、`!$` 代表上一條指令的最後一個參數。
 *  例如權限不足時打 `sudo !!`，就會變成 `sudo <上一條指令>`。
 *  單引號裡、反斜線跳脫（`\!`）的不展開；雙引號裡照真實 Bash 會展開。 */

export type HistExpandResult =
  | { kind: 'none' }
  | { kind: 'ok'; text: string }
  | { kind: 'error'; message: string };

/** 取出指令的最後一個「字」（粗略處理引號，足夠應付 `!$` 的常見用法）。 */
export function lastWord(cmd: string): string {
  const words: string[] = [];
  let cur = '';
  let quote: '"' | "'" | null = null;
  let started = false;
  for (const ch of cmd.trim()) {
    if (quote) {
      if (ch === quote) quote = null;
      else cur += ch;
    } else if (ch === '"' || ch === "'") {
      quote = ch;
      started = true;
    } else if (/\s/.test(ch)) {
      if (started) words.push(cur);
      cur = '';
      started = false;
    } else {
      cur += ch;
      started = true;
    }
  }
  if (started) words.push(cur);
  const w = words[words.length - 1] ?? '';
  // 有空白或特殊字元時加上引號，展開後才不會被拆成好幾個字
  return /^[\w./~@%+=:,-]*$/.test(w) ? w : `'${w.replace(/'/g, `'\\''`)}'`;
}

export function expandHistory(input: string, history: readonly string[]): HistExpandResult {
  if (!input.includes('!!') && !input.includes('!$')) return { kind: 'none' };
  const prev = history.length ? history[history.length - 1] : undefined;
  let out = '';
  let changed = false;
  let inSingle = false;
  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (ch === '\\' && !inSingle && i + 1 < input.length) {
      out += ch + input[i + 1];
      i++;
      continue;
    }
    if (ch === "'") inSingle = !inSingle;
    if (!inSingle && ch === '!' && (input[i + 1] === '!' || input[i + 1] === '$')) {
      const token = '!' + input[i + 1];
      if (prev === undefined) return { kind: 'error', message: (isEngineEnglish() ? `bash: ${token}: event not found (no previous command to recall)` : `bash: ${token}: event not found（還沒有上一條指令可以叫回來）`) };
      out += token === '!!' ? prev : lastWord(prev);
      changed = true;
      i++;
      continue;
    }
    out += ch;
  }
  return changed ? { kind: 'ok', text: out } : { kind: 'none' };
}

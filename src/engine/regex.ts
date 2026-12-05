import { engineText, isEngineEnglish } from './language';

/**
 * 玩家自己寫的正規表示式（grep／sed／awk／[[ =~ ]]）一律經過這裡建立。
 *
 * JavaScript 的正規表示式引擎會回溯，像 `(a+)+$` 這種「量詞套量詞」的寫法，
 * 碰到不符合的字串時會花上指數級的時間，整個瀏覽器分頁就卡死（ReDoS）。
 * 同步執行的 RegExp 沒辦法中途喊停，所以在建立前就先擋下這類寫法。
 */

export const MAX_USER_REGEX_LEN = 500;

export class UnsafeRegex extends Error {}

/** 判斷正規表示式原始碼有沒有「被重複的群組裡面又有重複」（巢狀量詞）。 */
export function hasNestedQuantifier(src: string): boolean {
  // 每一層群組：裡面有沒有出現過量詞
  const stack: boolean[] = [];
  let inClass = false;
  const isQuant = (i: number): boolean => {
    const c = src[i];
    if (c === '*' || c === '+') return true;
    if (c !== '{') return false;
    // {n,} 或 {n,m}（m > n）是可變次數；{n} 固定次數不會造成回溯爆炸
    const m = /^\{(\d+),(\d*)\}/.exec(src.slice(i));
    return !!m && (m[2] === '' || Number(m[2]) > Number(m[1]));
  };
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (c === '\\') {
      i++;
      continue;
    }
    if (inClass) {
      if (c === ']') inClass = false;
      continue;
    }
    if (c === '[') {
      inClass = true;
      // `[]...]` 與 `[^]...]` 開頭的 ] 是字元本身
      if (src[i + 1] === '^') i++;
      if (src[i + 1] === ']') i++;
      continue;
    }
    if (c === '(') {
      stack.push(false);
      continue;
    }
    if (c === ')') {
      const innerQuant = stack.pop() ?? false;
      if (innerQuant && isQuant(i + 1)) return true;
      // 這個群組本身被重複，外層群組也算「裡面有量詞」
      if (stack.length && (innerQuant || isQuant(i + 1))) stack[stack.length - 1] = true;
      continue;
    }
    if (isQuant(i) && stack.length) stack[stack.length - 1] = true;
  }
  return false;
}

/** 建立玩家提供的正規表示式；寫法有卡死風險或太長時丟出 UnsafeRegex。 */
export function userRegExp(src: string, flags = ''): RegExp {
  if (src.length > MAX_USER_REGEX_LEN) throw new UnsafeRegex((isEngineEnglish() ? `Regular expression exceeds ${MAX_USER_REGEX_LEN} characters` : `正規表示式太長了（超過 ${MAX_USER_REGEX_LEN} 個字）`));
  if (hasNestedQuantifier(src)) {
    throw new UnsafeRegex(engineText('這個寫法有「重複裡面又有重複」（例如 (a+)+），比對時可能讓瀏覽器卡死，請改寫，例如 (a+)+ 改成 a+', "Nested repetition, such as (a+)+, can freeze the browser. Rewrite the pattern, for example as a+."));
  }
  return new RegExp(src, flags);
}

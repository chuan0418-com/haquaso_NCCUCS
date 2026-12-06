/** 分層提示：第 1 層只給方向（目前子任務的劇情線索＋可以查哪一本 tldr 小抄，只有指令名、不帶參數），第 2 層才給關卡原本的完整提示。 */
import { COMMAND_DOCS } from '../engine/docs';
import { EN_FULL_HINTS_STORE, EN_RESCUE_HINTS_STORE } from '../lazy/en-pack';
import { tLevelClue } from '../i18n/levels-en';
import { getLocale } from '../i18n/locale';
import type { Level } from './levels';

const ENGLISH_TOPICS: Partial<Record<string, string>> = {
  變數: 'variable',
  腳本: 'script',
  函式: 'function',
  '$?': 'exit-status',
  '$( )': 'cmdsub',
  '$(( ))': 'arith',
  '&&': "'&&'",
  '|': "'|'",
};

const DOC_NAMES = new Set(COMMAND_DOCS.map((d) => d.name));
const UNIX_DOC_NAMES = new Set(COMMAND_DOCS.filter((d) => d.group === 'unix').map((d) => d.name));

/** 從一段指令文字找出可以查的 tldr 主題：只取指令名（Git 只到 `git`），Bash 語法對應到語法小抄。 */
export function topicOf(snippet: string): string | null {
  const s = snippet.trim();
  if (!s) return null;
  const first = s.split(/\s+/)[0];
  if (first === 'git') return 'git';
  if (UNIX_DOC_NAMES.has(first)) return first;
  if (/^[A-Za-z_][A-Za-z0-9_]*\+?=/.test(first)) return '變數';
  if (first === 'if' || first === 'for' || first === 'while' || first === 'case') return first;
  if (s.includes('$((')) return '$(( ))';
  if (s.includes('$(')) return '$( )';
  if (s.includes('$?')) return '$?';
  if (s.includes('&&') || s.includes('||')) return '&&';
  if (first.startsWith('./') || first === 'bash' || first === 'sh') return '腳本';
  if (/^[A-Za-z_][\w-]*\(\)/.test(first)) return '函式';
  if (DOC_NAMES.has(first)) return first;
  return null;
}

/** 第 index 個子任務可以翻哪一本 tldr：先看目標裡的指令，再看這一關的 learned／solution。 */
export function tldrTopicFor(level: Level, index: number): string | null {
  const o = level.objectives[index];
  if (o) {
    for (const m of o.text.matchAll(/`([^`]+)`/g)) {
      const t = topicOf(m[1]);
      if (t) return t;
    }
  }
  const near = (list: string[]) => (list.length ? list[Math.min(Math.max(index, 0), list.length - 1)] : undefined);
  for (const c of [near(level.learned), near(level.solution), ...level.learned, ...level.solution]) {
    if (!c) continue;
    const t = topicOf(c);
    if (t) return t;
  }
  return null;
}

export interface DirectionOptions {
  /** 這一關已經看過完整提示（不會再扣星） */
  usedFull: boolean;
  /** 澄澈思路藥水還有效：下一次完整提示不扣星 */
  free: boolean;
}

/** 第 1 層提示（不扣星）：目前線索＋可以翻的 tldr。 */
export function directionHint(level: Level, index: number, opts: DirectionOptions): string {
  const clue = tLevelClue(level, index);
  const topic = tldrTopicFor(level, index);
  if (getLocale() === 'en') {
    const head = clue ? `Current clue: "${clue}". ` : 'Re-read the story carefully to see where to go and what to do. ';
    const englishTopic = topic && (ENGLISH_TOPICS[topic] ?? topic);
    const look = englishTopic ? `Forgot how the spell works? Try \`tldr ${englishTopic}\`. ` : 'Forgot a spell? Type `tldr` to browse the spell index. ';
    const next = opts.usedFull
      ? 'Still stuck? Press Hint again for the full walkthrough.'
      : opts.free
        ? 'Still stuck? Press Hint again for the full walkthrough (Clarity Potion active: free!).'
        : 'Still stuck? Press Hint again for the full walkthrough (−1★ for this level).';
    return `${head}${look}${next}`;
  }
  const head = clue ? `目前的線索是「${clue}」。` : '先回頭讀一遍劇情，想想王國現在需要你去哪裡、做什麼。';
  const look = topic ? `想不起咒語怎麼唸？可以翻翻 \`tldr ${topic}\`。` : '想不起咒語怎麼唸？輸入 `tldr` 翻翻咒語索引。';
  const next = opts.usedFull
    ? '還是卡住的話，再按一次「提示」看完整做法。'
    : opts.free
      ? '還是卡住的話，再按一次「提示」看完整做法（藥水生效中，這次不扣星）。'
      : '還是卡住的話，再按一次「提示」看完整做法（看了這關會少 1 顆星）。';
  return `${head}${look}${next}`;
}

const ALL_CLUES_DONE = { 'zh-TW': '所有線索都達成了！', en: 'All clues completed!' };

export function fullHint(level: Level, index: number): string {
  const locale = getLocale();
  const english = locale === 'en' ? EN_FULL_HINTS_STORE[level.id]?.[index] : undefined;
  return english ?? level.hints[index] ?? ALL_CLUES_DONE[locale];
}

export function rescueHint(level: Level, original: string): string {
  return (getLocale() === 'en' ? EN_RESCUE_HINTS_STORE[level.id] : undefined) ?? original;
}

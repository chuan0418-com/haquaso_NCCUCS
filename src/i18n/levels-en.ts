/**
 * 英文版關卡內容（全 61 關名稱、章節名稱、角色名、稱號、劇情、冒險筆記線索與過關結語）。
 * 中文介面直接回傳原本的繁中欄位；切換為 en 時自動讀取對應英文譯文，缺漏時安全退回繁中。
 */
import type { DialogLine, Level, Speaker, Stage } from '../game/levels';
import { getLocale, type Locale } from './locale';
import { BASH_LEVELS_EN } from './levels-en-bash';
import { GIT_LEVELS_EN } from './levels-en-git';
import type { LevelEn } from './levels-en-types';
import { UNIX_LEVELS_EN } from './levels-en-unix';

export type { LevelEn };

export const LEVELS_EN: Record<string, LevelEn> = {
  ...UNIX_LEVELS_EN,
  ...BASH_LEVELS_EN,
  ...GIT_LEVELS_EN,
};

export const STAGES_EN: Record<string, { title: string; subtitle: string }> = {
  'unix-1': { title: 'First Spells of Mistwood', subtitle: 'pwd, ls, cd, cat, mkdir, cp, mv, rm' },
  'unix-2': { title: 'Watchtower Text Detective', subtitle: 'grep, head, tail, wc, sort, uniq, |' },
  'unix-3': { title: 'Kingdom Map: Linux Hierarchy', subtitle: '/, /etc, /bin, /var/log, /tmp, /home' },
  'unix-4': { title: 'Permissions, Royal Seal & Shell Env', subtitle: 'ls -l, chmod, sudo, su, chown, .bashrc, PATH, alias' },
  'unix-5': { title: 'Golem Taming: Process Control', subtitle: 'ps, top, kill, kill -9, &, jobs' },
  'unix-6': { title: 'Artificer Toolkit', subtitle: 'apt, tar, gzip, ln -s, df, du, uname, history, man, vim' },
  'unix-7': { title: 'Archmage Trials: UNIX Mastery', subtitle: 'find, xargs, sed, awk, curl | jq, ssh, scp' },

  'bash-1': { title: 'Rune Boxes & Arcane Quotes', subtitle: 'Variables, Quotes, $?, && ||, $(), $(())' },
  'bash-2': { title: 'Conditional Wards & Loop Chants', subtitle: 'if, test, [ ], for, while' },
  'bash-3': { title: 'Custom Spells & Sealed Scrolls', subtitle: 'Functions, $1, .sh, chmod +x, ./run.sh, exit' },
  'bash-4': { title: 'Automation Spire & Ritual Config', subtitle: 'set -e, YAML Debugging, Patrol Scripts, Dotfiles' },

  'git-1': { title: 'Opening the Book of Time', subtitle: 'init, status, add, commit, diff, .gitignore' },
  'git-2': { title: 'Parallel Timelines & Conflicts', subtitle: 'branch, switch, merge, Conflicts, stash' },
  'git-3': { title: 'Time Mending Arts', subtitle: 'restore, reset, revert, Secret Rescue' },
  'git-4': { title: 'Grand Chronicler Secrets', subtitle: 'rebase, cherry-pick, bisect, reflog' },
};

export const SPEAKER_EN: Record<Speaker, string> = {
  cursor: 'Cursor',
  king: 'King Arwen',
  bran: 'Captain Bran',
  elin: 'Archmage Elin',
  baldo: 'Chief Chronicler Baldo',
  mog: 'Old Mason Mog',
  note: 'Royal Scroll',
};

export const PLAYER_TITLES_EN: Record<string, string> = {
  // UNIX
  霧語旅人: 'Mistwood Traveler',
  巡林學徒: 'Forest Apprentice',
  文字偵探: 'Text Detective',
  疆域行者: 'Realm Walker',
  解封守護者: 'Seal Guardian',
  魔像鎮壓官: 'Golem Tamer',
  星銅大工匠: 'Starbrass Artificer',
  'UNIX 宗師': 'UNIX Grandmaster',
  // Bash
  卷軸旁聽生: 'Scroll Auditor',
  符文學徒: 'Rune Apprentice',
  結界詠唱師: 'Ward Chanter',
  卷軸工匠: 'Scroll Artisan',
  自動化大師: 'Automation Master',
  // Git
  史館見習生: 'Archive Novice',
  封存書記: 'Seal Scribe',
  平行旅者: 'Timeline Walker',
  救火隊長: 'Rescue Captain',
  'Git 宗師': 'Git Grandmaster',
};

export function tSpeaker(who: Speaker, fallbackZh: string, locale?: Locale): string {
  return (locale ?? getLocale()) === 'en' ? SPEAKER_EN[who] : fallbackZh;
}

export function tPlayerTitle(zhTitle: string, locale?: Locale): string {
  return (locale ?? getLocale()) === 'en' ? (PLAYER_TITLES_EN[zhTitle] ?? zhTitle) : zhTitle;
}

export function tStageTitle(stage: Stage, locale?: Locale): string {
  return (locale ?? getLocale()) === 'en' ? (STAGES_EN[stage.id]?.title ?? stage.title) : stage.title;
}

export function tStageSubtitle(stage: Stage, locale?: Locale): string {
  return (locale ?? getLocale()) === 'en' ? (STAGES_EN[stage.id]?.subtitle ?? stage.subtitle) : stage.subtitle;
}

export function tLevelTitle(level: Level, locale?: Locale): string {
  return (locale ?? getLocale()) === 'en' ? (LEVELS_EN[level.id]?.title ?? level.title) : level.title;
}

export function tLevelStory(level: Level, locale?: Locale): DialogLine[] {
  if ((locale ?? getLocale()) !== 'en') return level.story;
  const en = LEVELS_EN[level.id];
  if (!en || en.story.length !== level.story.length) return level.story;
  return level.story.map((d, i) => ({ who: d.who, text: en.story[i] ?? d.text }));
}

export function tLevelClue(level: Level, index: number, locale?: Locale): string {
  const zh = level.objectives[index]?.clue?.trim() ?? '';
  if ((locale ?? getLocale()) !== 'en') return zh;
  const en = LEVELS_EN[level.id]?.clues[index]?.trim();
  return en || zh;
}

export function tLevelOutro(level: Level, locale?: Locale): string {
  return (locale ?? getLocale()) === 'en' ? (LEVELS_EN[level.id]?.outro ?? level.outro) : level.outro;
}

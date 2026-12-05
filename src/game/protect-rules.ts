/**
 * 正式關卡的受保護路徑規則：
 * 預設保護每一關初始化時的所有王國地點（資料夾）與重要檔案，
 * 只對關卡劇情明確需要刪除／搬移／改寫的特定路徑放行；
 * 玩家在關卡中自己新建的檔案與資料夾不受限制，可自由刪除或搬移。
 */
import { HOME, isInside, join } from '../engine/path';
import type { ProtectRules, World } from '../engine/types';
import type { Level } from './levels';
import { STAR_ACADEMY, WHITE_TOWER } from './world';

const H = (rel: string) => join(HOME, rel);
const CHRONICLE = join(WHITE_TOWER, 'chronicle');

interface LevelAllow {
  /** 允許用 rm 刪除的初始檔案 */
  remove?: string[];
  /** 允許用 mv 搬走的初始檔案（預設包含 remove） */
  move?: string[];
  /** 允許用 > / >> / sed -i / cp / mv 覆寫內容的初始檔案（支援字串或 RegExp） */
  overwrite?: Array<string | RegExp>;
}

const LEVEL_ALLOW: Record<string, LevelAllow> = {
  'unix-1-4': {
    remove: [H('village/warehouse/rotten_wood.txt')],
    move: [H('village/warehouse/herb_draft.txt'), H('village/warehouse/rotten_wood.txt')],
  },
  'unix-3-3': {
    remove: ['/tmp/junk_note.tmp'],
    move: ['/tmp/mine_blueprint.txt', '/tmp/junk_note.tmp'],
  },
  'unix-4-4': {
    overwrite: [H('.bashrc')],
  },
  'unix-6-5': {
    overwrite: [H('workshop/seal.txt')],
  },
  'unix-6-6': {
    overwrite: [H('workshop/draft_spell.txt')],
  },
  'unix-6-7': {
    overwrite: [H('workshop/beacon.conf')],
  },
  'bash-2-3': {
    overwrite: [/\.scroll$/],
  },
  'bash-3-2': {
    overwrite: [join(STAR_ACADEMY, 'scrollroom/summon.sh')],
  },
  'bash-3-3': {
    overwrite: [join(STAR_ACADEMY, 'scrollroom/safe_summon.sh')],
  },
  'bash-4-1': {
    overwrite: [join(STAR_ACADEMY, 'spire/backup_scrolls.sh')],
  },
  'bash-4-2': {
    overwrite: [join(STAR_ACADEMY, 'spire/ritual.yml')],
  },
  'bash-4-3': {
    overwrite: [join(STAR_ACADEMY, 'spire/logs/patrol_check.sh')],
  },
  'git-1-2': {
    overwrite: [join(CHRONICLE, 'edict.txt')],
  },
  'git-2-1': {
    overwrite: [join(CHRONICLE, 'lantern_rule.txt')],
  },
  'git-2-3': {
    overwrite: [join(CHRONICLE, 'banner.txt')],
  },
  'git-2-4': {
    overwrite: [join(CHRONICLE, 'gate_notice.txt')],
  },
  'git-3-1': {
    overwrite: [join(CHRONICLE, 'edict.txt'), join(CHRONICLE, 'draft_bad.txt')],
  },
  'git-3-2': {
    overwrite: [join(CHRONICLE, 'herbs.txt')],
  },
  'git-3-3': {
    overwrite: [join(CHRONICLE, 'tax.txt')],
  },
  'git-4-3': {
    overwrite: [join(CHRONICLE, 'shield.txt')],
  },
};

function matchesAny(path: string, patterns: Array<string | RegExp> | undefined): boolean {
  if (!patterns?.length) return false;
  return patterns.some((pat) => (typeof pat === 'string' ? pat === path : pat.test(path)));
}

function isInternalPath(path: string): boolean {
  return path === '/dev' || isInside(path, '/dev') || path.endsWith('/.git') || path.includes('/.git/');
}

/** 依關卡設定與初始世界建構保護清單。 */
export function buildLevelProtect(level: Level, initialWorld: World): ProtectRules {
  const allow = LEVEL_ALLOW[level.id] ?? {};
  const allowRemove = new Set(allow.remove ?? []);
  const allowMove = new Set([...(allow.move ?? []), ...allowRemove]);

  if (level.protected) {
    const base = [...new Set(level.protected)];
    return {
      remove: base.filter((p) => !allowRemove.has(p)),
      move: base.filter((p) => !allowMove.has(p)),
      overwrite: base.filter((p) => !matchesAny(p, allow.overwrite)),
    };
  }

  const files = [...initialWorld.fs.files.keys()].filter((p) => !isInternalPath(p));
  const dirs = [...initialWorld.fs.dirs].filter((d) => d !== '/' && !isInternalPath(d));

  return {
    remove: [...dirs, ...files.filter((f) => !allowRemove.has(f))],
    move: [...dirs, ...files.filter((f) => !allowMove.has(f))],
    overwrite: files.filter((f) => !allowRemove.has(f) && !matchesAny(f, allow.overwrite)),
  };
}

/** 通用卡關保底檢查：若關卡允許搬移或改寫的關鍵初始檔案意外遺失，引導玩家按「重新開始」。 */
export function defaultStuckHint(level: Level, world: World): string | null {
  if (level.id === 'unix-3-3') {
    const hasBlueprint = world.fs.isFile('/tmp/mine_blueprint.txt') || world.fs.isFile(H('satchel/mine_blueprint.txt'));
    if (!hasBlueprint) {
      return '礦坑藍圖 mine_blueprint.txt 似乎不見了！請按左下角「重新開始」完整還原關卡世界再試一次。';
    }
  }
  return null;
}

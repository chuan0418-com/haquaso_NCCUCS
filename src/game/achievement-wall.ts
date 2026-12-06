/**
 * 可依進度動態更新的成就牆資料模型：
 * 沿用既有 BADGES／RewardState／LevelProgressMap，不新增任何個人資料欄位，
 * 自動整理「近期達成」、「接近解鎖」與每枚未解鎖勳章的「下一步」建議動作。
 */
import {
  BADGES,
  STAGE_BADGE_MAP,
  badgeProgress,
  badgeSummary,
  type BadgeDef,
  type BadgeProgress,
  type LevelProgressMap,
  type RewardState,
} from './badges';
import { LEVELS, levelsOfStage } from './levels';
import { bilingual } from '../i18n/copy';

export type AchievementFilter = 'all' | 'near' | 'unlocked' | 'locked';

export type AchievementAction =
  | { kind: 'level'; levelId: string; code: string; label: string }
  | { kind: 'terminal'; command: 'tldr'; label: string };

export interface AchievementEntry {
  badge: BadgeDef;
  unlocked: boolean;
  /** 在 state.unlocked 中的順序（-1 表示未解鎖，數字越大代表越近期達成） */
  unlockOrder: number;
  progress: BadgeProgress | null;
  /** 0..100 完成百分比（已解鎖為 100） */
  pct: number;
  /** 距離解鎖尚餘步數（已解鎖為 0） */
  remaining: number;
  /** 是否已有進度或只需一步即可解鎖 */
  hasProgress: boolean;
  /** 給玩家選下一步的具體動作（已解鎖為 null） */
  nextStep: AchievementAction | null;
  /** 簡短狀態說明（例：「還差 1 關」／「已解鎖」） */
  statusText: string;
}

export interface AchievementWallModel {
  summary: ReturnType<typeof badgeSummary>;
  /** 近期達成（最新在前，最多 4 枚） */
  recent: AchievementEntry[];
  /** 接近解鎖／推薦下一步（依完成度與新手友善度排序，最多 3 枚） */
  nearUnlock: AchievementEntry[];
  /** 全部 24 枚勳章（維持原始順序） */
  all: AchievementEntry[];
  counts: {
    all: number;
    near: number;
    unlocked: number;
    locked: number;
  };
}

const BADGE_STAGE_REVERSE: Record<string, string> = Object.fromEntries(
  Object.entries(STAGE_BADGE_MAP).map(([stageId, badgeId]) => [badgeId, stageId]),
);

const SINGLE_LEVEL_BADGE: Record<string, string> = {
  badge_secret_guard: 'git-1-4',
  badge_yaml_perfection: 'bash-4-2',
  badge_dotfiles_nomad: 'bash-4-4',
  badge_star_bridge: 'unix-7-5',
  badge_reflog_hero: 'git-4-4',
};

const FOUR_RELICS_LEVELS = ['unix-2-1', 'unix-7-2', 'unix-7-3', 'unix-7-4'] as const;

/** 全新進度（0%）時優先推薦給新手的起手勳章順序，避免一開始就把第 7 章專家關推到最前面。 */
const STARTER_ORDER: Record<string, number> = {
  badge_tldr_fan: 0,
  badge_unix_1: 1,
  badge_bash_1: 2,
  badge_git_1: 3,
  badge_unix_2: 4,
  badge_bash_2: 5,
  badge_git_2: 6,
};

const TRACK_PREFIX: Record<string, string> = {
  unix: 'UNIX',
  bash: 'Bash',
  git: 'Git',
};

/** 將關卡 ID（如 unix-1-4）轉成雙語皆可直讀的簡短代碼（如 UNIX 1-4）。 */
export function formatLevelCode(levelId: string): string {
  const m = /^(unix|bash|git)-(\d+)-(\d+)$/.exec(levelId);
  if (!m) return levelId;
  return `${TRACK_PREFIX[m[1]]} ${m[2]}-${m[3]}`;
}

function makeLevelAction(levelId: string): AchievementAction {
  const code = formatLevelCode(levelId);
  return {
    kind: 'level',
    levelId,
    code,
    label: bilingual(`前往 ${code}`, `Go to ${code}`),
  };
}

/** 依目前通關進度與獎勵狀態，計算指定未解鎖勳章最直接的下一步。 */
export function badgeNextStep(
  badgeId: string,
  completed: LevelProgressMap,
  state: RewardState,
): AchievementAction | null {
  if (state.unlocked.includes(badgeId)) return null;

  if (badgeId === 'badge_tldr_fan') {
    return {
      kind: 'terminal',
      command: 'tldr',
      label: bilingual('在終端機試試 tldr', 'Try tldr in terminal'),
    };
  }

  const stageId = BADGE_STAGE_REVERSE[badgeId];
  if (stageId) {
    const list = levelsOfStage(stageId);
    const next = list.find((l) => !completed[l.id]) ?? list[0];
    return next ? makeLevelAction(next.id) : null;
  }

  if (badgeId === 'badge_four_relics') {
    const nextId = FOUR_RELICS_LEVELS.find((id) => !completed[id]) ?? FOUR_RELICS_LEVELS[0];
    return makeLevelAction(nextId);
  }

  const singleLv = SINGLE_LEVEL_BADGE[badgeId];
  if (singleLv) return makeLevelAction(singleLv);

  if (badgeId === 'badge_clean_hands') {
    let bestStage = 'unix-1';
    let bestRatio = -1;
    let bestDone = -1;
    for (const sId of Object.keys(STAGE_BADGE_MAP)) {
      const list = levelsOfStage(sId);
      if (!list.length) continue;
      const done = list.filter((l) => state.noHintLevels.includes(l.id)).length;
      const ratio = done / list.length;
      if (ratio > bestRatio || (ratio === bestRatio && done > bestDone)) {
        bestRatio = ratio;
        bestDone = done;
        bestStage = sId;
      }
    }
    const list = levelsOfStage(bestStage);
    const next = list.find((l) => !state.noHintLevels.includes(l.id)) ?? list[0];
    return next ? makeLevelAction(next.id) : null;
  }

  if (badgeId === 'badge_grand_sage') {
    const next = LEVELS.find((l) => !completed[l.id]) ?? LEVELS[0];
    return next ? makeLevelAction(next.id) : null;
  }

  return null;
}

function formatRemainingStatus(badgeId: string, remaining: number): string {
  if (badgeId === 'badge_tldr_fan') {
    return bilingual('查一次 tldr 即可解鎖', 'Use tldr once to unlock');
  }
  if (remaining <= 0) {
    return bilingual('即將解鎖', 'Ready to unlock');
  }
  return bilingual(
    `還差 ${remaining} 關`,
    `${remaining} ${remaining === 1 ? 'level' : 'levels'} left`,
  );
}

/** 排序接近解鎖的未解鎖勳章：已有進度者優先（百分比高、剩餘關數少）；0% 時優先新手起手勳章。 */
function compareNearUnlock(a: AchievementEntry, b: AchievementEntry, indexMap: Map<string, number>): number {
  const aStarted = a.hasProgress ? 1 : 0;
  const bStarted = b.hasProgress ? 1 : 0;
  if (aStarted !== bStarted) return bStarted - aStarted;

  if (aStarted === 1) {
    if (a.pct !== b.pct) return b.pct - a.pct;
    if (a.remaining !== b.remaining) return a.remaining - b.remaining;
    return (indexMap.get(a.badge.id) ?? 0) - (indexMap.get(b.badge.id) ?? 0);
  }

  const aStart = STARTER_ORDER[a.badge.id] ?? 99;
  const bStart = STARTER_ORDER[b.badge.id] ?? 99;
  if (aStart !== bStart) return aStart - bStart;

  if (a.remaining !== b.remaining) return a.remaining - b.remaining;
  return (indexMap.get(a.badge.id) ?? 0) - (indexMap.get(b.badge.id) ?? 0);
}

/** 建立可依目前進度即時更新的成就牆完整模型。 */
export function buildAchievementWall(
  completed: LevelProgressMap,
  state: RewardState,
): AchievementWallModel {
  const unlockIndex = new Map<string, number>();
  state.unlocked.forEach((id, idx) => {
    if (!unlockIndex.has(id)) unlockIndex.set(id, idx);
  });
  const canonicalIndex = new Map<string, number>();
  BADGES.forEach((b, idx) => canonicalIndex.set(b.id, idx));

  const all: AchievementEntry[] = BADGES.map((badge) => {
    const order = unlockIndex.get(badge.id) ?? -1;
    const unlocked = order >= 0;
    const progress = unlocked ? null : badgeProgress(badge.id, completed, state);
    const pct = unlocked
      ? 100
      : progress && progress.target > 0
        ? Math.min(100, Math.round((progress.current / progress.target) * 100))
        : 0;
    const remaining = unlocked
      ? 0
      : progress
        ? Math.max(0, progress.target - progress.current)
        : 1;
    const hasProgress = !unlocked && !!progress && progress.current > 0;
    const nextStep = unlocked ? null : badgeNextStep(badge.id, completed, state);
    const statusText = unlocked
      ? bilingual('已解鎖', 'Unlocked')
      : formatRemainingStatus(badge.id, remaining);

    return {
      badge,
      unlocked,
      unlockOrder: order,
      progress,
      pct,
      remaining,
      hasProgress,
      nextStep,
      statusText,
    };
  });

  const unlockedList = all
    .filter((e) => e.unlocked)
    .sort((a, b) => b.unlockOrder - a.unlockOrder);

  const lockedSorted = all
    .filter((e) => !e.unlocked)
    .sort((a, b) => compareNearUnlock(a, b, canonicalIndex));

  const startedLocked = lockedSorted.filter((e) => e.hasProgress);
  const nearCount = startedLocked.length > 0 ? startedLocked.length : Math.min(3, lockedSorted.length);

  return {
    summary: badgeSummary(state.unlocked),
    recent: unlockedList.slice(0, 4),
    nearUnlock: lockedSorted.slice(0, 3),
    all,
    counts: {
      all: all.length,
      near: nearCount,
      unlocked: unlockedList.length,
      locked: lockedSorted.length,
    },
  };
}

/** 依篩選條件回傳成就牆清單。 */
export function filterAchievementEntries(
  wall: AchievementWallModel,
  filter: AchievementFilter,
): AchievementEntry[] {
  if (filter === 'all') return wall.all;
  if (filter === 'unlocked') {
    return wall.all
      .filter((e) => e.unlocked)
      .sort((a, b) => b.unlockOrder - a.unlockOrder);
  }
  if (filter === 'locked') {
    return wall.all.filter((e) => !e.unlocked);
  }
  // 'near': 優先顯示已有進度者；若全為 0% 則顯示推薦起手的前幾枚
  const canonicalIndex = new Map<string, number>();
  BADGES.forEach((b, idx) => canonicalIndex.set(b.id, idx));
  const locked = wall.all
    .filter((e) => !e.unlocked)
    .sort((a, b) => compareNearUnlock(a, b, canonicalIndex));
  const started = locked.filter((e) => e.hasProgress);
  return started.length > 0 ? started : locked.slice(0, 6);
}

/** 24 枚勳章殿堂與「星露藥舖」獎勵兌換系統（純前端，進度存於 localStorage，無儲存空間時自動退回記憶體）。 */
import { LEVELS, levelsOfStage, type Level } from './levels';
import { load, save } from './storage';
import { bilingual } from '../i18n/copy';

export interface BadgeDef {
  id: string;
  name: string;
  group: 'chapter' | 'special';
  desc: string;
  img: string;
}

export type ShopKind = 'potion' | 'flame' | 'theme';

export interface ShopItem {
  id: string;
  kind: ShopKind;
  name: string;
  price: number;
  desc: string;
  img: string;
}

export interface RewardState {
  coins: number;
  unlocked: string[];
  owned: string[];
  potions: Record<string, number>;
  flame: string | null;
  theme: string | null;
  tldrUsed: boolean;
  rewardedClear: string[];
  rewardedThreeStar: string[];
  noHintLevels: string[];
}

export interface LevelProgressMap {
  [levelId: string]: { stars: number; commands: number };
}

const badge = (id: string, name: string, group: 'chapter' | 'special', desc: string): BadgeDef => ({
  id,
  name,
  group,
  desc,
  img: `./assets/images/badges/${id}.webp`,
});

export const BADGES: BadgeDef[] = [
  // A. 章節通關勳章（15 枚）
  badge('badge_unix_1', '霧語啟程章', 'chapter', '完成 UNIX 第 1 章（霧語村新手村）'),
  badge('badge_unix_2', '獵犬尋跡章', 'chapter', '完成 UNIX 第 2 章（守望塔文字偵探）'),
  badge('badge_unix_3', '世界樹羅盤', 'chapter', '完成 UNIX 第 3 章（Linux 目錄結構）'),
  badge('badge_unix_4', '王璽解封章', 'chapter', '完成 UNIX 第 4 章（權限與 Dotfiles）'),
  badge('badge_unix_5', '鎮魔停機印', 'chapter', '完成 UNIX 第 5 章（程序管理）'),
  badge('badge_unix_6', '工匠百寶囊', 'chapter', '完成 UNIX 第 6 章（工匠工具箱）'),
  badge('badge_unix_7', '大咒術師星徽', 'chapter', '完成 UNIX 第 7 章（專家試煉）'),
  badge('badge_bash_1', '符文匣銅徽', 'chapter', '完成 Bash 第 1 章（符文匣與引號）'),
  badge('badge_bash_2', '循環星輪章', 'chapter', '完成 Bash 第 2 章（條件結界與迴圈）'),
  badge('badge_bash_3', '封蠟卷軸章', 'chapter', '完成 Bash 第 3 章（函式與 .sh 卷軸）'),
  badge('badge_bash_4', '自動化高塔徽', 'chapter', '完成 Bash 第 4 章（專家自動化）'),
  badge('badge_git_1', '時之書初頁', 'chapter', '完成 Git 第 1 章（開啟時之書）'),
  badge('badge_git_2', '雙線交匯章', 'chapter', '完成 Git 第 2 章（平行時間線與衝突）'),
  badge('badge_git_3', '逆時砂漏章', 'chapter', '完成 Git 第 3 章（時光修補術）'),
  badge('badge_git_4', '大史官金印', 'chapter', '完成 Git 第 4 章（專家時空操控）'),
  // B. 特殊與彩蛋勳章（9 枚）
  badge('badge_tldr_fan', '隨身小抄達人', 'special', '首次在終端機輸入 tldr 查詢咒語小抄'),
  badge('badge_secret_guard', '密鑰守護者', 'special', '完成 git-1-4 全程不讓 .env 進任何存檔'),
  badge('badge_four_relics', '文本四神器', 'special', '通關 grep、sed、awk 與 curl | jq 關卡'),
  badge('badge_yaml_perfection', '兩格空白潔癖', 'special', '通過 YAML 法陣設定檔格式驗證'),
  badge('badge_dotfiles_nomad', '法袍帶著走', 'special', '完成個人 Dotfiles 備份與一鍵還原'),
  badge('badge_star_bridge', '星橋築夢師', 'special', '以 SSH 公私鑰免密碼連上遠端城堡'),
  badge('badge_clean_hands', '無傷三星手', 'special', '任一章節所有關卡皆不使用提示並拿下三星'),
  badge('badge_reflog_hero', '時空撈月人', 'special', '透過 git reflog 成功從時空裂縫救回遺失的提交'),
  badge('badge_grand_sage', '雪蘭迪亞大賢者', 'special', '三條路線全部 61 關 100% 通關'),
];

const item = (id: string, kind: ShopKind, name: string, price: number, desc: string): ShopItem => ({
  id,
  kind,
  name,
  price,
  desc,
  img: `./assets/images/items/${id}.webp`,
});

export const SHOP_ITEMS: ShopItem[] = [
  // 1. 魔法藥水（消耗品）
  item('potion_clarity', 'potion', '澄澈思路藥水', 30, '喝下後，本關下一次查看完整提示不扣星。'),
  item('potion_grace', 'potion', '微風寬限藥水', 45, '本關三星步數門檻寬限 +3 步，多試幾次照樣拿三星。'),
  item('potion_hourglass', 'potion', '時光重整露', 35, '立刻將本關檔案場景還原回開場狀態，重新來過。'),
  item('potion_cheat_sheet', 'potion', '游標特調筆記茶', 60, '在終端機印出目前路線的完整咒語速查小抄。'),
  // 2. 小火精「游標」火焰外觀（永久解鎖）
  item('flame_emerald', 'flame', '霧語翡翠焰', 80, '柔和的螢光森林綠火焰，頭頂長出一片小葉子。'),
  item('flame_astral', 'flame', '星符紫羅蘭焰', 120, '星符學院限定星夜紫焰，閃耀神秘星芒。'),
  item('flame_royal', 'flame', '白塔聖金焰', 180, '阿爾文國王御賜聖金火焰，頭上戴著迷你小王冠！'),
  item('flame_aurora', 'flame', '極光雙色焰', 250, '藍紫漸層極光火焰，隨鍵盤節奏閃耀律動。'),
  // 3. 符文石板終端機配色主題（永久解鎖）
  item('theme_mistwood', 'theme', '霧語森林石板', 100, '深苔綠底色配薄荷螢光字體，久看護眼。'),
  item('theme_academy', 'theme', '星符夜空石板', 140, '深邃午夜藍配星光金與薰衣草高光。'),
  item('theme_parchment', 'theme', '白塔羊皮紙卷', 180, '淺色暖羊皮紙風格，搭配墨黑與火漆紅字。'),
  item('theme_echomine', 'theme', '迴聲黑曜礦坑', 220, '純黑曜石配琥珀金與星銅橘，復古硬派終端手感。'),
];

export const BADGE_COIN_BONUS = 50;
export const CLEAR_COIN_BONUS = 30;
export const THREE_STAR_COIN_BONUS = 20;

function defaultState(): RewardState {
  return {
    coins: 0,
    unlocked: [],
    owned: [],
    potions: {},
    flame: null,
    theme: null,
    tldrUsed: false,
    rewardedClear: [],
    rewardedThreeStar: [],
    noHintLevels: [],
  };
}

export function badgeById(id: string): BadgeDef | undefined {
  return BADGES.find((b) => b.id === id);
}

export function shopItemById(id: string): ShopItem | undefined {
  return SHOP_ITEMS.find((i) => i.id === id);
}

/**
 * 檢查存檔型別再使用：localStorage 可能被手動改過，
 * 數字欄位一律轉成非負整數、清單只留字串、勳章／商品只留真的存在的 id，
 * 避免奇怪的值被放進畫面（例如 coins 被改成 HTML）或讓遊戲當掉。
 */
export function sanitizeRewards(raw: unknown): RewardState {
  const s = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const count = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.floor(v)) : 0);
  const strings = (v: unknown) => (Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === 'string'))] : []);
  const owned = strings(s.owned).filter((id) => {
    const kind = shopItemById(id)?.kind;
    return kind === 'flame' || kind === 'theme';
  });
  const potions: Record<string, number> = {};
  if (s.potions && typeof s.potions === 'object') {
    for (const [id, n] of Object.entries(s.potions as Record<string, unknown>)) {
      if (shopItemById(id)?.kind === 'potion' && count(n) > 0) potions[id] = count(n);
    }
  }
  const equipped = (v: unknown, kind: ShopKind) => (typeof v === 'string' && owned.includes(v) && shopItemById(v)?.kind === kind ? v : null);
  return {
    ...defaultState(),
    coins: count(s.coins),
    unlocked: strings(s.unlocked).filter((id) => !!badgeById(id)),
    owned,
    potions,
    flame: equipped(s.flame, 'flame'),
    theme: equipped(s.theme, 'theme'),
    tldrUsed: s.tldrUsed === true,
    rewardedClear: strings(s.rewardedClear),
    rewardedThreeStar: strings(s.rewardedThreeStar),
    noHintLevels: strings(s.noHintLevels),
  };
}

export class RewardStore {
  state: RewardState;

  constructor(private persistKey = 'rewards') {
    this.state = sanitizeRewards(load<unknown>(this.persistKey, {}));
  }

  /** 雲端把別台裝置的勳章與星塵幣帶下來後，重新讀本機存檔。 */
  reload(): void {
    this.state = sanitizeRewards(load<unknown>(this.persistKey, {}));
  }

  private persist(): void {
    save(this.persistKey, this.state);
  }

  private unlock(id: string, newly: BadgeDef[]): void {
    if (this.state.unlocked.includes(id)) return;
    const def = badgeById(id);
    if (!def) return;
    this.state.unlocked.push(id);
    this.state.coins += BADGE_COIN_BONUS;
    newly.push(def);
  }

  onTldrUsed(): { newBadges: BadgeDef[]; coinsEarned: number } {
    const before = this.state.coins;
    this.state.tldrUsed = true;
    const newBadges: BadgeDef[] = [];
    this.unlock('badge_tldr_fan', newBadges);
    this.persist();
    return { newBadges, coinsEarned: this.state.coins - before };
  }

  onLevelClear(
    level: Level,
    stars: number,
    usedHint: boolean,
    completed: LevelProgressMap,
  ): { coinsEarned: number; newBadges: BadgeDef[] } {
    const before = this.state.coins;
    if (!this.state.rewardedClear.includes(level.id)) {
      this.state.rewardedClear.push(level.id);
      this.state.coins += CLEAR_COIN_BONUS;
    }
    if (stars >= 3 && !this.state.rewardedThreeStar.includes(level.id)) {
      this.state.rewardedThreeStar.push(level.id);
      this.state.coins += THREE_STAR_COIN_BONUS;
    }
    if (!usedHint && stars >= 3 && !this.state.noHintLevels.includes(level.id)) {
      this.state.noHintLevels.push(level.id);
    }

    const newBadges: BadgeDef[] = [];
    // 檢查章節通關勳章
    const stageBadges: Record<string, string> = {
      'unix-1': 'badge_unix_1',
      'unix-2': 'badge_unix_2',
      'unix-3': 'badge_unix_3',
      'unix-4': 'badge_unix_4',
      'unix-5': 'badge_unix_5',
      'unix-6': 'badge_unix_6',
      'unix-7': 'badge_unix_7',
      'bash-1': 'badge_bash_1',
      'bash-2': 'badge_bash_2',
      'bash-3': 'badge_bash_3',
      'bash-4': 'badge_bash_4',
      'git-1': 'badge_git_1',
      'git-2': 'badge_git_2',
      'git-3': 'badge_git_3',
      'git-4': 'badge_git_4',
    };
    for (const [stageId, badgeId] of Object.entries(stageBadges)) {
      const list = levelsOfStage(stageId);
      if (list.length > 0 && list.every((l) => completed[l.id])) {
        this.unlock(badgeId, newBadges);
        // 無傷三星手：任一章節全關不用提示且皆三星
        if (list.every((l) => this.state.noHintLevels.includes(l.id))) {
          this.unlock('badge_clean_hands', newBadges);
        }
      }
    }

    // 特殊勳章
    if (completed['git-1-4']) this.unlock('badge_secret_guard', newBadges);
    if (completed['unix-2-1'] && completed['unix-7-2'] && completed['unix-7-3'] && completed['unix-7-4']) {
      this.unlock('badge_four_relics', newBadges);
    }
    if (completed['bash-4-2']) this.unlock('badge_yaml_perfection', newBadges);
    if (completed['bash-4-4']) this.unlock('badge_dotfiles_nomad', newBadges);
    if (completed['unix-7-5']) this.unlock('badge_star_bridge', newBadges);
    if (completed['git-4-4']) this.unlock('badge_reflog_hero', newBadges);
    if (LEVELS.length > 0 && LEVELS.every((l) => completed[l.id])) {
      this.unlock('badge_grand_sage', newBadges);
    }

    this.persist();
    return { coinsEarned: this.state.coins - before, newBadges };
  }

  buy(itemId: string): { ok: boolean; reason?: string; item?: ShopItem } {
    const it = shopItemById(itemId);
    if (!it) return { ok: false, reason: bilingual('找不到這個商品', 'Item not found.') };
    if (it.kind !== 'potion' && this.state.owned.includes(it.id)) {
      return { ok: false, reason: bilingual('你已經擁有這項永久外觀了', 'You already own this style.') };
    }
    if (this.state.coins < it.price) {
      const short = it.price - this.state.coins;
      return { ok: false, reason: bilingual(`星塵幣不足（還差 ${short} 枚）`, `You need ${short} more Stardust.`) };
    }
    this.state.coins -= it.price;
    if (it.kind === 'potion') {
      this.state.potions[it.id] = (this.state.potions[it.id] ?? 0) + 1;
    } else {
      this.state.owned.push(it.id);
      if (it.kind === 'flame') this.state.flame = it.id;
      if (it.kind === 'theme') this.state.theme = it.id;
    }
    this.persist();
    return { ok: true, item: it };
  }

  equipFlame(id: string | null): boolean {
    if (id !== null && !this.state.owned.includes(id)) return false;
    this.state.flame = id;
    this.persist();
    return true;
  }

  equipTheme(id: string | null): boolean {
    if (id !== null && !this.state.owned.includes(id)) return false;
    this.state.theme = id;
    this.persist();
    return true;
  }

  usePotion(id: string): boolean {
    const count = this.state.potions[id] ?? 0;
    if (count <= 0) return false;
    this.state.potions[id] = count - 1;
    this.persist();
    return true;
  }
}

export interface BadgeProgress {
  current: number;
  target: number;
  label: string;
}

export const STAGE_BADGE_MAP: Record<string, string> = {
  'unix-1': 'badge_unix_1',
  'unix-2': 'badge_unix_2',
  'unix-3': 'badge_unix_3',
  'unix-4': 'badge_unix_4',
  'unix-5': 'badge_unix_5',
  'unix-6': 'badge_unix_6',
  'unix-7': 'badge_unix_7',
  'bash-1': 'badge_bash_1',
  'bash-2': 'badge_bash_2',
  'bash-3': 'badge_bash_3',
  'bash-4': 'badge_bash_4',
  'git-1': 'badge_git_1',
  'git-2': 'badge_git_2',
  'git-3': 'badge_git_3',
  'git-4': 'badge_git_4',
};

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

/** 計算單枚勳章的可量化進度（未解鎖卡片下方顯示進度條用）。 */
export function badgeProgress(badgeId: string, completed: LevelProgressMap, state: RewardState): BadgeProgress | null {
  const stageId = BADGE_STAGE_REVERSE[badgeId];
  if (stageId) {
    const list = levelsOfStage(stageId);
    const done = list.filter((l) => !!completed[l.id]).length;
    return levelBadgeProgress(done, list.length);
  }
  if (badgeId === 'badge_four_relics') {
    const req = ['unix-2-1', 'unix-7-2', 'unix-7-3', 'unix-7-4'];
    const done = req.filter((id) => !!completed[id]).length;
    return levelBadgeProgress(done, req.length);
  }
  if (badgeId === 'badge_grand_sage') {
    const done = LEVELS.filter((l) => !!completed[l.id]).length;
    return levelBadgeProgress(done, LEVELS.length);
  }
  if (badgeId === 'badge_clean_hands') {
    let bestDone = 0;
    let bestTarget = 4;
    let bestRatio = -1;
    for (const sId of Object.keys(STAGE_BADGE_MAP)) {
      const list = levelsOfStage(sId);
      if (!list.length) continue;
      const done = list.filter((l) => state.noHintLevels.includes(l.id)).length;
      const ratio = done / list.length;
      if (ratio > bestRatio || (ratio === bestRatio && done > bestDone)) {
        bestRatio = ratio;
        bestDone = done;
        bestTarget = list.length;
      }
    }
    const progress = levelBadgeProgress(bestDone, bestTarget);
    return { ...progress, label: bilingual('最佳章節 ', 'Best chapter: ') + progress.label };
  }
  if (badgeId === 'badge_tldr_fan') {
    const done = state.tldrUsed ? 1 : 0;
    return { current: done, target: 1, label: bilingual(`${done}/1 次`, `${done}/1 use`) };
  }
  const singleLv = SINGLE_LEVEL_BADGE[badgeId];
  if (singleLv) {
    const done = completed[singleLv] ? 1 : 0;
    return levelBadgeProgress(done, 1);
  }
  return null;
}

function levelBadgeProgress(current: number, target: number): BadgeProgress {
  return { current, target, label: bilingual(`${current}/${target} 關`, `${current}/${target} ${target === 1 ? 'level' : 'levels'}`) };
}

/** 計算勳章殿堂總達成、章節與特殊分類進度。 */
export function badgeSummary(unlocked: string[]) {
  const set = new Set(unlocked);
  const chapterAll = BADGES.filter((b) => b.group === 'chapter');
  const specialAll = BADGES.filter((b) => b.group === 'special');
  const chapterGot = chapterAll.filter((b) => set.has(b.id)).length;
  const specialGot = specialAll.filter((b) => set.has(b.id)).length;
  const totalGot = chapterGot + specialGot;
  return {
    total: { current: totalGot, target: BADGES.length, pct: BADGES.length ? Math.round((totalGot / BADGES.length) * 100) : 0 },
    chapter: { current: chapterGot, target: chapterAll.length, pct: chapterAll.length ? Math.round((chapterGot / chapterAll.length) * 100) : 0 },
    special: { current: specialGot, target: specialAll.length, pct: specialAll.length ? Math.round((specialGot / specialAll.length) * 100) : 0 },
  };
}

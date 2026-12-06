/**
 * RPG 天賦樹（符文星盤）純資料拓撲與狀態計算模組（無 DOM 依賴）。
 * 完整涵蓋 UNIX（30 關＋0-0 行前介紹）、Bash（15 關＋3 題腳本工坊）、Git（16 關），
 * 計算節點狀態（cleared / available / unexplored）、各專精分枝已點天賦數、
 * 前置能量路徑追蹤（hover／選取高光）與方向鍵空間導覽。
 */
import type { BashLabId } from './bash-labs';
import type { LevelProgressMap } from './badges';
import type { TrackId } from './levels';

export type TalentViewMode = 'tree' | 'list';
export type TalentNodeKind = 'level' | 'intro' | 'bash-lab';
export type TalentNodeShape = 'rune' | 'keystone' | 'apex';
export type TalentNodeState = 'cleared' | 'available' | 'unexplored';

export interface TalentBi {
  zh: string;
  en: string;
}

export interface TalentBranchSpec {
  id: string;
  title: TalentBi;
  subtitle: TalentBi;
  accent: 'teal' | 'cyan' | 'violet' | 'amber' | 'rose' | 'gold';
  /** 畫布上顯示分枝專精浮標的錨點（相對於畫布像素座標） */
  badgeX: number;
  badgeY: number;
  /** 所屬的節點 ID（用於計算已點天賦數與快捷跳轉） */
  nodeIds: string[];
  /** 若為選讀／外掛試煉分枝（例如 0-0 獨立或 Bash 腳本工坊）則標記 */
  optional?: boolean;
}

export interface TalentNodeSpec {
  id: string;
  kind: TalentNodeKind;
  /** 對應關卡 ID（kind === 'level' 時必填） */
  levelId?: string;
  /** 對應 Bash 腳本工坊 ID（kind === 'bash-lab' 時必填） */
  labId?: BashLabId;
  /** 所屬章節 ID（例如 'unix-1'，特殊節點可為 'prep' 或 'labs'） */
  stageId: string;
  /** 所屬專精分枝 ID */
  branchId: string;
  /** 符文內顯示的精簡代碼（如 0-0、1-1、LAB 1） */
  code: string;
  shape: TalentNodeShape;
  x: number;
  y: number;
  /** 前置節點 ID（決定能量連線與亮燈條件；不鎖死點擊） */
  prereqs: string[];
  /** 多前置時的亮燈模式：'any' 表示任一前置通關即亮起可挑戰，預設 'all' */
  prereqMode?: 'all' | 'any';
  /** 是否為選讀前置（不阻擋下一節點進入 available） */
  optionalPrereq?: boolean;
}

export interface TalentEdgeSpec {
  id: string;
  from: string;
  to: string;
  branchId: string;
}

export interface TalentTreeSpec {
  track: TrackId;
  width: number;
  height: number;
  branches: TalentBranchSpec[];
  nodes: TalentNodeSpec[];
  edges: TalentEdgeSpec[];
}

export interface TalentEvalContext {
  completed: LevelProgressMap;
  currentLevelId?: string;
  introSeen?: boolean;
  bashLabSolved?: Record<string, unknown>;
}

export interface TalentNodeEval {
  spec: TalentNodeSpec;
  state: TalentNodeState;
  isCurrent: boolean;
  stars: number;
}

export interface TalentBranchEval {
  spec: TalentBranchSpec;
  done: number;
  total: number;
}

export interface TalentEdgeEval {
  spec: TalentEdgeSpec;
  /** 兩端皆已點亮（或起點點亮且終點點亮） */
  lit: boolean;
  /** 起點已點亮、終點已進入可挑戰狀態 */
  ready: boolean;
}

export interface TalentTreeEval {
  spec: TalentTreeSpec;
  nodes: TalentNodeEval[];
  nodeMap: Map<string, TalentNodeEval>;
  branches: TalentBranchEval[];
  edges: TalentEdgeEval[];
}

const VIEW_MODE_KEY = 'sq_level_view_mode';
let memoryViewMode: TalentViewMode = 'tree';

export function loadLevelViewMode(): TalentViewMode {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = window.localStorage.getItem(VIEW_MODE_KEY);
      if (raw === 'tree' || raw === 'list') return raw;
    }
  } catch {
    /* 無法讀取 localStorage 時退回記憶體 */
  }
  return memoryViewMode;
}

export function saveLevelViewMode(mode: TalentViewMode): void {
  memoryViewMode = mode;
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(VIEW_MODE_KEY, mode);
    }
  } catch {
    /* 忽略儲存錯誤 */
  }
}

function buildEdges(nodes: TalentNodeSpec[]): TalentEdgeSpec[] {
  const edges: TalentEdgeSpec[] = [];
  for (const n of nodes) {
    for (const p of n.prereqs) {
      edges.push({
        id: `${p}->${n.id}`,
        from: p,
        to: n.id,
        branchId: n.branchId,
      });
    }
  }
  return edges;
}

function lvNode(
  levelId: string,
  stageId: string,
  branchId: string,
  x: number,
  y: number,
  prereqs: string[],
  opts?: { shape?: TalentNodeShape; prereqMode?: 'all' | 'any' },
): TalentNodeSpec {
  const code = levelId.replace(/^(unix|bash|git)-/, '');
  return {
    id: levelId,
    kind: 'level',
    levelId,
    stageId,
    branchId,
    code,
    shape: opts?.shape ?? 'rune',
    x,
    y,
    prereqs,
    prereqMode: opts?.prereqMode,
  };
}

// ───────────────────── UNIX 天賦樹（30 關＋0-0 行前介紹） ─────────────────────

const UNIX_NODES: TalentNodeSpec[] = [
  // 起點與霧語初階幹
  {
    id: 'unix-0-0',
    kind: 'intro',
    stageId: 'prep',
    branchId: 'unix-trunk',
    code: '0-0',
    shape: 'keystone',
    x: 530,
    y: 78,
    prereqs: [],
    optionalPrereq: true,
  },
  lvNode('unix-1-1', 'unix-1', 'unix-trunk', 300, 188, ['unix-0-0']),
  lvNode('unix-1-2', 'unix-1', 'unix-trunk', 530, 188, ['unix-1-1']),
  lvNode('unix-1-3', 'unix-1', 'unix-trunk', 760, 188, ['unix-1-2']),
  lvNode('unix-1-4', 'unix-1', 'unix-trunk', 530, 302, ['unix-1-3'], { shape: 'keystone' }),

  // 專精枝 1：文字偵探枝（Ch2，4 關）
  lvNode('unix-2-1', 'unix-2', 'unix-detective', 140, 470, ['unix-1-4']),
  lvNode('unix-2-2', 'unix-2', 'unix-detective', 140, 610, ['unix-2-1']),
  lvNode('unix-2-3', 'unix-2', 'unix-detective', 140, 750, ['unix-2-2']),
  lvNode('unix-2-4', 'unix-2', 'unix-detective', 140, 890, ['unix-2-3'], { shape: 'keystone' }),

  // 專精枝 2：王國探索枝（Ch3，3 關）
  lvNode('unix-3-1', 'unix-3', 'unix-realm', 400, 495, ['unix-1-4']),
  lvNode('unix-3-2', 'unix-3', 'unix-realm', 400, 675, ['unix-3-1']),
  lvNode('unix-3-3', 'unix-3', 'unix-realm', 400, 855, ['unix-3-2'], { shape: 'keystone' }),

  // 專精枝 3：權限與程序枝（Ch4 4 關 → Ch5 3 關）
  lvNode('unix-4-1', 'unix-4', 'unix-ward', 660, 470, ['unix-1-4']),
  lvNode('unix-4-2', 'unix-4', 'unix-ward', 660, 586, ['unix-4-1']),
  lvNode('unix-4-3', 'unix-4', 'unix-ward', 660, 702, ['unix-4-2']),
  lvNode('unix-4-4', 'unix-4', 'unix-ward', 660, 818, ['unix-4-3'], { shape: 'keystone' }),
  lvNode('unix-5-1', 'unix-5', 'unix-ward', 660, 938, ['unix-4-4']),
  lvNode('unix-5-2', 'unix-5', 'unix-ward', 660, 1054, ['unix-5-1']),
  lvNode('unix-5-3', 'unix-5', 'unix-ward', 660, 1170, ['unix-5-2'], { shape: 'keystone' }),

  // 專精枝 4：工匠工具枝（Ch6 含 Vim，7 關）
  lvNode('unix-6-1', 'unix-6', 'unix-craft', 920, 470, ['unix-1-4']),
  lvNode('unix-6-2', 'unix-6', 'unix-craft', 920, 586, ['unix-6-1']),
  lvNode('unix-6-3', 'unix-6', 'unix-craft', 920, 702, ['unix-6-2']),
  lvNode('unix-6-4', 'unix-6', 'unix-craft', 920, 818, ['unix-6-3'], { shape: 'keystone' }),
  lvNode('unix-6-5', 'unix-6', 'unix-craft', 920, 938, ['unix-6-4']),
  lvNode('unix-6-6', 'unix-6', 'unix-craft', 920, 1054, ['unix-6-5']),
  lvNode('unix-6-7', 'unix-6', 'unix-craft', 920, 1170, ['unix-6-6'], { shape: 'keystone' }),

  // 終極匯聚：大咒術師終極試煉（Ch7，5 關）
  lvNode('unix-7-1', 'unix-7', 'unix-apex', 530, 1340, ['unix-2-4', 'unix-3-3', 'unix-5-3', 'unix-6-7'], {
    shape: 'keystone',
    prereqMode: 'any',
  }),
  lvNode('unix-7-2', 'unix-7', 'unix-apex', 290, 1465, ['unix-7-1']),
  lvNode('unix-7-3', 'unix-7', 'unix-apex', 530, 1465, ['unix-7-1']),
  lvNode('unix-7-4', 'unix-7', 'unix-apex', 770, 1465, ['unix-7-1']),
  lvNode('unix-7-5', 'unix-7', 'unix-apex', 530, 1595, ['unix-7-2', 'unix-7-3', 'unix-7-4'], {
    shape: 'apex',
    prereqMode: 'all',
  }),
];

const UNIX_BRANCHES: TalentBranchSpec[] = [
  {
    id: 'unix-trunk',
    title: { zh: '霧語初階幹', en: 'Mistwood Trunk' },
    subtitle: { zh: 'Ch1 基礎起手式・點亮後解鎖四系專精', en: 'Ch1 Core Spells · Branches into 4 Specs' },
    accent: 'teal',
    badgeX: 195,
    badgeY: 78,
    nodeIds: ['unix-1-1', 'unix-1-2', 'unix-1-3', 'unix-1-4'],
  },
  {
    id: 'unix-detective',
    title: { zh: '文字偵探枝', en: 'Text Detective' },
    subtitle: { zh: 'Ch2 grep・管線・排序篩選', en: 'Ch2 grep · Pipes · Sorting' },
    accent: 'cyan',
    badgeX: 140,
    badgeY: 392,
    nodeIds: ['unix-2-1', 'unix-2-2', 'unix-2-3', 'unix-2-4'],
  },
  {
    id: 'unix-realm',
    title: { zh: '王國探索枝', en: 'Realm Explorer' },
    subtitle: { zh: 'Ch3 Linux 目錄結構地圖', en: 'Ch3 Linux Directory Map' },
    accent: 'teal',
    badgeX: 400,
    badgeY: 392,
    nodeIds: ['unix-3-1', 'unix-3-2', 'unix-3-3'],
  },
  {
    id: 'unix-ward',
    title: { zh: '權限與程序枝', en: 'Wards & Processes' },
    subtitle: { zh: 'Ch4 權限環境 → Ch5 魔像鎮壓', en: 'Ch4 Permissions → Ch5 Processes' },
    accent: 'violet',
    badgeX: 660,
    badgeY: 392,
    nodeIds: ['unix-4-1', 'unix-4-2', 'unix-4-3', 'unix-4-4', 'unix-5-1', 'unix-5-2', 'unix-5-3'],
  },
  {
    id: 'unix-craft',
    title: { zh: '工匠工具枝', en: 'Artificer Craft' },
    subtitle: { zh: 'Ch6 壓縮連結・Vim 編輯', en: 'Ch6 Archives · Links · Vim' },
    accent: 'amber',
    badgeX: 920,
    badgeY: 392,
    nodeIds: ['unix-6-1', 'unix-6-2', 'unix-6-3', 'unix-6-4', 'unix-6-5', 'unix-6-6', 'unix-6-7'],
  },
  {
    id: 'unix-apex',
    title: { zh: '大咒術師終極試煉', en: 'Archmage Apex' },
    subtitle: { zh: 'Ch7 find・sed・awk・jq・SSH', en: 'Ch7 find · sed · awk · jq · SSH' },
    accent: 'gold',
    badgeX: 530,
    badgeY: 1264,
    nodeIds: ['unix-7-1', 'unix-7-2', 'unix-7-3', 'unix-7-4', 'unix-7-5'],
  },
];

// ───────────────────── Bash 天賦樹（15 關＋3 題腳本工坊） ─────────────────────

function labNode(
  labId: BashLabId,
  code: string,
  x: number,
  y: number,
  prereqs: string[],
): TalentNodeSpec {
  return {
    id: `lab:${labId}`,
    kind: 'bash-lab',
    labId,
    stageId: 'labs',
    branchId: 'bash-forge',
    code,
    shape: 'keystone',
    x,
    y,
    prereqs,
  };
}

const BASH_NODES: TalentNodeSpec[] = [
  // 基礎幹：符文卷軸幹（Ch1，4 關）
  lvNode('bash-1-1', 'bash-1', 'bash-trunk', 270, 126, []),
  lvNode('bash-1-2', 'bash-1', 'bash-trunk', 510, 126, ['bash-1-1']),
  lvNode('bash-1-3', 'bash-1', 'bash-trunk', 750, 126, ['bash-1-2']),
  lvNode('bash-1-4', 'bash-1', 'bash-trunk', 510, 244, ['bash-1-3'], { shape: 'keystone' }),

  // 專精枝 1：結界迴圈枝（Ch2，4 關）
  lvNode('bash-2-1', 'bash-2', 'bash-loops', 185, 420, ['bash-1-4']),
  lvNode('bash-2-2', 'bash-2', 'bash-loops', 185, 536, ['bash-2-1']),
  lvNode('bash-2-3', 'bash-2', 'bash-loops', 185, 652, ['bash-2-2']),
  lvNode('bash-2-4', 'bash-2', 'bash-loops', 185, 768, ['bash-2-3'], { shape: 'keystone' }),

  // 專精枝 2：自創函式枝（Ch3，3 關）
  lvNode('bash-3-1', 'bash-3', 'bash-funcs', 510, 442, ['bash-1-4']),
  lvNode('bash-3-2', 'bash-3', 'bash-funcs', 510, 588, ['bash-3-1']),
  lvNode('bash-3-3', 'bash-3', 'bash-funcs', 510, 734, ['bash-3-2'], { shape: 'keystone' }),

  // 實戰試煉枝：Bash 腳本工坊（3 題）
  labNode('mana-grade', 'LAB 1', 835, 442, ['bash-1-4']),
  labNode('log-summary', 'LAB 2', 835, 588, ['lab:mana-grade']),
  labNode('supply-total', 'LAB 3', 835, 734, ['lab:log-summary']),

  // 終極匯聚：自動化高塔終極試煉（Ch4，4 關）
  lvNode('bash-4-1', 'bash-4', 'bash-apex', 510, 928, ['bash-2-4', 'bash-3-3'], {
    shape: 'keystone',
    prereqMode: 'any',
  }),
  lvNode('bash-4-2', 'bash-4', 'bash-apex', 330, 1052, ['bash-4-1']),
  lvNode('bash-4-3', 'bash-4', 'bash-apex', 690, 1052, ['bash-4-1']),
  lvNode('bash-4-4', 'bash-4', 'bash-apex', 510, 1178, ['bash-4-2', 'bash-4-3'], {
    shape: 'apex',
    prereqMode: 'all',
  }),
];

const BASH_BRANCHES: TalentBranchSpec[] = [
  {
    id: 'bash-trunk',
    title: { zh: '符文卷軸幹', en: 'Rune Scroll Trunk' },
    subtitle: { zh: 'Ch1 變數・引號・展開基礎', en: 'Ch1 Variables · Quoting · Expansion' },
    accent: 'violet',
    badgeX: 510,
    badgeY: 42,
    nodeIds: ['bash-1-1', 'bash-1-2', 'bash-1-3', 'bash-1-4'],
  },
  {
    id: 'bash-loops',
    title: { zh: '結界迴圈枝', en: 'Wards & Loops' },
    subtitle: { zh: 'Ch2 if 判斷・for / while 迴圈', en: 'Ch2 Conditionals · for / while' },
    accent: 'cyan',
    badgeX: 185,
    badgeY: 342,
    nodeIds: ['bash-2-1', 'bash-2-2', 'bash-2-3', 'bash-2-4'],
  },
  {
    id: 'bash-funcs',
    title: { zh: '自創函式枝', en: 'Custom Spells' },
    subtitle: { zh: 'Ch3 函式・參數・.sh 卷軸', en: 'Ch3 Functions · Args · .sh Scripts' },
    accent: 'teal',
    badgeX: 510,
    badgeY: 342,
    nodeIds: ['bash-3-1', 'bash-3-2', 'bash-3-3'],
  },
  {
    id: 'bash-forge',
    title: { zh: '實戰試煉枝', en: 'Script Forge Labs' },
    subtitle: { zh: '腳本工坊・多組測資實作', en: 'Hands-on Multi-Case Script Labs' },
    accent: 'amber',
    badgeX: 835,
    badgeY: 342,
    nodeIds: ['lab:mana-grade', 'lab:log-summary', 'lab:supply-total'],
    optional: true,
  },
  {
    id: 'bash-apex',
    title: { zh: '自動化高塔終極試煉', en: 'Automation Spire Apex' },
    subtitle: { zh: 'Ch4 set -e・YAML・Dotfiles', en: 'Ch4 set -e · YAML · Dotfiles' },
    accent: 'gold',
    badgeX: 510,
    badgeY: 852,
    nodeIds: ['bash-4-1', 'bash-4-2', 'bash-4-3', 'bash-4-4'],
  },
];

// ───────────────────── Git 天賦樹（16 關） ─────────────────────

const GIT_NODES: TalentNodeSpec[] = [
  // 基礎幹：時之書初頁幹（Ch1，4 關）
  lvNode('git-1-1', 'git-1', 'git-trunk', 240, 126, []),
  lvNode('git-1-2', 'git-1', 'git-trunk', 480, 126, ['git-1-1']),
  lvNode('git-1-3', 'git-1', 'git-trunk', 720, 126, ['git-1-2']),
  lvNode('git-1-4', 'git-1', 'git-trunk', 480, 244, ['git-1-3'], { shape: 'keystone' }),

  // 專精枝 1：平行時間線枝（Ch2，4 關）
  lvNode('git-2-1', 'git-2', 'git-timelines', 260, 420, ['git-1-4']),
  lvNode('git-2-2', 'git-2', 'git-timelines', 260, 536, ['git-2-1']),
  lvNode('git-2-3', 'git-2', 'git-timelines', 260, 652, ['git-2-2']),
  lvNode('git-2-4', 'git-2', 'git-timelines', 260, 768, ['git-2-3'], { shape: 'keystone' }),

  // 專精枝 2：逆時修補枝（Ch3，4 關）
  lvNode('git-3-1', 'git-3', 'git-mending', 700, 420, ['git-1-4']),
  lvNode('git-3-2', 'git-3', 'git-mending', 700, 536, ['git-3-1']),
  lvNode('git-3-3', 'git-3', 'git-mending', 700, 652, ['git-3-2']),
  lvNode('git-3-4', 'git-3', 'git-mending', 700, 768, ['git-3-3'], { shape: 'keystone' }),

  // 終極匯聚：大史官時空秘技（Ch4，4 關）
  lvNode('git-4-1', 'git-4', 'git-apex', 480, 928, ['git-2-4', 'git-3-4'], {
    shape: 'keystone',
    prereqMode: 'any',
  }),
  lvNode('git-4-2', 'git-4', 'git-apex', 300, 1052, ['git-4-1']),
  lvNode('git-4-3', 'git-4', 'git-apex', 660, 1052, ['git-4-1']),
  lvNode('git-4-4', 'git-4', 'git-apex', 480, 1178, ['git-4-2', 'git-4-3'], {
    shape: 'apex',
    prereqMode: 'all',
  }),
];

const GIT_BRANCHES: TalentBranchSpec[] = [
  {
    id: 'git-trunk',
    title: { zh: '時之書初頁幹', en: 'Book of Time Trunk' },
    subtitle: { zh: 'Ch1 init・add・commit・.gitignore', en: 'Ch1 init · add · commit · .gitignore' },
    accent: 'amber',
    badgeX: 480,
    badgeY: 42,
    nodeIds: ['git-1-1', 'git-1-2', 'git-1-3', 'git-1-4'],
  },
  {
    id: 'git-timelines',
    title: { zh: '平行時間線枝', en: 'Parallel Timelines' },
    subtitle: { zh: 'Ch2 branch・merge・衝突・stash', en: 'Ch2 branch · merge · Conflicts · stash' },
    accent: 'cyan',
    badgeX: 260,
    badgeY: 342,
    nodeIds: ['git-2-1', 'git-2-2', 'git-2-3', 'git-2-4'],
  },
  {
    id: 'git-mending',
    title: { zh: '逆時修補枝', en: 'Time Mending' },
    subtitle: { zh: 'Ch3 restore・reset・revert・密鑰搶救', en: 'Ch3 restore · reset · revert · Rescue' },
    accent: 'rose',
    badgeX: 700,
    badgeY: 342,
    nodeIds: ['git-3-1', 'git-3-2', 'git-3-3', 'git-3-4'],
  },
  {
    id: 'git-apex',
    title: { zh: '大史官時空秘技', en: 'Grand Chronicler Apex' },
    subtitle: { zh: 'Ch4 rebase・cherry-pick・bisect・reflog', en: 'Ch4 rebase · cherry-pick · bisect · reflog' },
    accent: 'gold',
    badgeX: 480,
    badgeY: 852,
    nodeIds: ['git-4-1', 'git-4-2', 'git-4-3', 'git-4-4'],
  },
];

export const TALENT_TREES: Record<TrackId, TalentTreeSpec> = {
  unix: {
    track: 'unix',
    width: 1060,
    height: 1690,
    branches: UNIX_BRANCHES,
    nodes: UNIX_NODES,
    edges: buildEdges(UNIX_NODES),
  },
  bash: {
    track: 'bash',
    width: 1020,
    height: 1270,
    branches: BASH_BRANCHES,
    nodes: BASH_NODES,
    edges: buildEdges(BASH_NODES),
  },
  git: {
    track: 'git',
    width: 960,
    height: 1270,
    branches: GIT_BRANCHES,
    nodes: GIT_NODES,
    edges: buildEdges(GIT_NODES),
  },
};

export function getTalentTreeSpec(track: TrackId): TalentTreeSpec {
  return TALENT_TREES[track];
}

/** 計算整棵天賦樹的即時點亮狀態、星數與專精分枝進度。 */
export function evaluateTalentTree(track: TrackId, ctx: TalentEvalContext): TalentTreeEval {
  const spec = TALENT_TREES[track];
  const specMap = new Map(spec.nodes.map((n) => [n.id, n]));
  const clearedSet = new Set<string>();

  for (const n of spec.nodes) {
    if (n.kind === 'level' && n.levelId && ctx.completed[n.levelId]) {
      clearedSet.add(n.id);
    } else if (n.kind === 'intro' && (ctx.introSeen || Boolean(ctx.completed['unix-1-1']))) {
      clearedSet.add(n.id);
    } else if (n.kind === 'bash-lab' && n.labId && Boolean(ctx.bashLabSolved?.[n.labId])) {
      clearedSet.add(n.id);
    }
  }

  const nodeMap = new Map<string, TalentNodeEval>();
  const nodes: TalentNodeEval[] = spec.nodes.map((n) => {
    const isCurrent = n.kind === 'level' && n.levelId === ctx.currentLevelId;
    const stars = n.kind === 'level' && n.levelId ? (ctx.completed[n.levelId]?.stars ?? 0) : 0;

    let state: TalentNodeState;
    if (clearedSet.has(n.id)) {
      state = 'cleared';
    } else if (n.kind === 'intro' || isCurrent || n.prereqs.length === 0) {
      state = 'available';
    } else {
      const requiredPrereqs = n.prereqs.filter((pid) => !specMap.get(pid)?.optionalPrereq);
      if (requiredPrereqs.length === 0) {
        state = 'available';
      } else if (n.prereqMode === 'any') {
        state = requiredPrereqs.some((pid) => clearedSet.has(pid)) ? 'available' : 'unexplored';
      } else {
        state = requiredPrereqs.every((pid) => clearedSet.has(pid)) ? 'available' : 'unexplored';
      }
    }

    const ev: TalentNodeEval = { spec: n, state, isCurrent, stars };
    nodeMap.set(n.id, ev);
    return ev;
  });

  const branches: TalentBranchEval[] = spec.branches.map((b) => {
    const done = b.nodeIds.filter((id) => clearedSet.has(id)).length;
    return { spec: b, done, total: b.nodeIds.length };
  });

  const edges: TalentEdgeEval[] = spec.edges.map((e) => {
    const fromState = nodeMap.get(e.from)?.state;
    const toState = nodeMap.get(e.to)?.state;
    const lit = fromState === 'cleared' && toState === 'cleared';
    const ready = fromState === 'cleared' && toState === 'available';
    return { spec: e, lit, ready };
  });

  return { spec, nodes, nodeMap, branches, edges };
}

/** 向上回溯指定節點到起點的所有前置節點與能量邊（hover／選取路徑預覽高光用）。 */
export function traceAncestorPath(
  spec: TalentTreeSpec,
  nodeId: string,
): { nodes: Set<string>; edges: Set<string> } {
  const specMap = new Map(spec.nodes.map((n) => [n.id, n]));
  const nodes = new Set<string>();
  const edges = new Set<string>();
  const stack = [nodeId];

  while (stack.length > 0) {
    const cur = stack.pop()!;
    if (nodes.has(cur)) continue;
    nodes.add(cur);
    const n = specMap.get(cur);
    if (!n) continue;
    for (const p of n.prereqs) {
      edges.add(`${p}->${cur}`);
      if (!nodes.has(p)) stack.push(p);
    }
  }

  return { nodes, edges };
}

/** 方向鍵空間導覽：找出目前節點在指定方向最順手的下一個節點。 */
export function findNearestNodeInDirection(
  spec: TalentTreeSpec,
  fromId: string,
  dir: 'up' | 'down' | 'left' | 'right',
): string | null {
  const from = spec.nodes.find((n) => n.id === fromId);
  if (!from) return null;

  let bestId: string | null = null;
  let bestScore = Infinity;

  for (const cand of spec.nodes) {
    if (cand.id === fromId) continue;
    const dx = cand.x - from.x;
    const dy = cand.y - from.y;
    let primary = 0;
    let secondary = 0;

    if (dir === 'up') {
      if (dy >= -16) continue;
      primary = -dy;
      secondary = Math.abs(dx);
    } else if (dir === 'down') {
      if (dy <= 16) continue;
      primary = dy;
      secondary = Math.abs(dx);
    } else if (dir === 'left') {
      if (dx >= -16) continue;
      primary = -dx;
      secondary = Math.abs(dy);
    } else {
      if (dx <= 16) continue;
      primary = dx;
      secondary = Math.abs(dy);
    }

    // 同軸優先，避免跨太多排跳走
    const score = primary + secondary * 2.2;
    if (score < bestScore) {
      bestScore = score;
      bestId = cand.id;
    }
  }

  return bestId;
}

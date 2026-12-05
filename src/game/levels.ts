/** 路線、章節與關卡資料（指令王國 Shellandia）。三條路線各自從新手練到專家，玩家可自由選擇。 */
import type { GameEvent, World } from '../engine/types';
import { BASH_LEVELS } from './levels-bash';
import { GIT_LEVELS } from './levels-git';
import { UNIX_LEVELS } from './levels-unix';

export type Speaker = 'cursor' | 'king' | 'bran' | 'elin' | 'baldo' | 'mog' | 'note';

export interface DialogLine {
  who: Speaker;
  text: string;
}

export interface CheckState {
  world: World;
  events: GameEvent[];
  history: string[];
}

export interface Objective {
  text: string;
  check: (s: CheckState) => boolean;
  /** 狀態型目標：過關時必須仍然成立（預設是一旦完成就算數） */
  live?: boolean;
}

export type TrackId = 'unix' | 'bash' | 'git';

export interface Level {
  /** 例如 unix-1-1 */
  id: string;
  /** 例如 unix-1 */
  stage: string;
  title: string;
  /** 對應 public/assets/images/scenes/scene_<key>.webp 的場景鍵值 */
  scene?: string;
  story: DialogLine[];
  objectives: Objective[];
  hints: string[];
  /** 玩家走進無法挽回的狀態時，優先給出的重來或補救提示 */
  stuckHint?: (s: CheckState) => string | null;
  setup: () => World;
  /** 資料夾樹要不要用「迷霧」：沒看過的資料夾先不顯示內容 */
  fog: boolean;
  /** 一開始就攤開的資料夾（絕對路徑） */
  reveal?: string[];
  /** 顯示「變數盒子」面板（Bash 路線預設就有） */
  vars?: boolean;
  par: number;
  learned: string[];
  outro: string;
  solution: string[];
  quick: string[];
}

export interface Stage {
  id: string;
  track: TrackId;
  no: number;
  title: string;
  subtitle: string;
  rank: string;
}

export interface Track {
  id: TrackId;
  name: string;
  tagline: string;
  desc: string;
  /** 依完成的章節數給稱號：titles[0] 是還沒完成任何章節 */
  titles: string[];
}

export const TRACKS: Track[] = [
  {
    id: 'unix',
    name: 'UNIX',
    tagline: '探索霧語森林與王國地圖',
    desc: '路徑、檔案、尋跡、權限、程序管理，到 find、sed、awk、jq。',
    titles: ['見習學徒', '霧語巡林手', '守望文字偵探', '王國法典守衛', '指令大法師'],
  },
  {
    id: 'bash',
    name: 'Bash',
    tagline: '星符學院・自動化卷軸課',
    desc: '符文變數、引號、條件結界、迴圈詠唱、函式與 .sh 封印卷軸。',
    titles: ['卷軸新生', '符文見習生', '結界編織者', '星符導師', '大魔導師'],
  },
  {
    id: 'git',
    name: 'Git',
    tagline: '白塔城堡・守護時之書',
    desc: '封存時刻、平行時間線、融合衝突、密鑰搶救，到 rebase 與 reflog。',
    titles: ['史館學徒', '見習抄寫官', '時間線守護者', '時光回溯者', '首席大史官'],
  },
];

export const STAGES: Stage[] = [
  { id: 'unix-1', track: 'unix', no: 1, title: '霧語村的第一道咒語', subtitle: 'pwd、ls、cd、cat、mkdir、cp、mv、rm', rank: '新手' },
  { id: 'unix-2', track: 'unix', no: 2, title: '守望塔文字偵探', subtitle: 'grep、head、tail、wc、sort、uniq、|', rank: '入門' },
  { id: 'unix-3', track: 'unix', no: 3, title: '法典迴廊與權限', subtitle: 'Linux 目錄、chmod、sudo、.bashrc', rank: '進階' },
  { id: 'unix-4', track: 'unix', no: 4, title: '迴聲礦坑專家咒術', subtitle: 'find、sed、awk、curl | jq、ssh', rank: '專家' },

  { id: 'bash-1', track: 'bash', no: 1, title: '符文匣與魔法引號', subtitle: '變數、單雙引號、$?、&& ||、$()、$(())', rank: '新手' },
  { id: 'bash-2', track: 'bash', no: 2, title: '條件結界與迴圈詠唱', subtitle: 'if、test、[ ]、for、while', rank: '入門' },
  { id: 'bash-3', track: 'bash', no: 3, title: '自創咒語與封印卷軸', subtitle: '函式、$1、.sh、chmod +x、./run.sh', rank: '進階' },
  { id: 'bash-4', track: 'bash', no: 4, title: '自動化塔與法陣設定', subtitle: 'set -e、YAML、Dotfiles 備份', rank: '專家' },

  { id: 'git-1', track: 'git', no: 1, title: '開啟時之書', subtitle: 'init、status、add、commit、diff、.gitignore', rank: '新手' },
  { id: 'git-2', track: 'git', no: 2, title: '平行時間線與衝突', subtitle: 'branch、switch、merge、解衝突、stash', rank: '入門' },
  { id: 'git-3', track: 'git', no: 3, title: '時光補救術', subtitle: 'restore、reset、revert、密鑰搶救', rank: '進階' },
  { id: 'git-4', track: 'git', no: 4, title: '時光編織大師', subtitle: 'rebase、cherry-pick、bisect、reflog', rank: '專家' },
];

export const LEVELS: Level[] = [...UNIX_LEVELS, ...BASH_LEVELS, ...GIT_LEVELS];

export const levelById = (id: string): Level | undefined => LEVELS.find((l) => l.id === id);
export const stageOf = (level: Level): Stage => STAGES.find((s) => s.id === level.stage)!;
export const trackOf = (level: Level): Track => TRACKS.find((t) => t.id === stageOf(level).track)!;
export const levelsOfStage = (stageId: string): Level[] => LEVELS.filter((l) => l.stage === stageId);
export const levelsOfTrack = (trackId: TrackId): Level[] => LEVELS.filter((l) => stageOf(l).track === trackId);

/** 同一條路線的下一關（不跨路線）。 */
export function nextLevel(id: string): Level | undefined {
  const cur = levelById(id);
  if (!cur) return undefined;
  const list = levelsOfTrack(trackOf(cur).id);
  const i = list.findIndex((l) => l.id === id);
  return i >= 0 ? list[i + 1] : undefined;
}

/** 給畫面顯示的關卡編號，例如 unix-1-1 → 1-1。 */
export function levelLabel(level: Level): string {
  return level.id.replace(/^[a-z]+-/, '');
}

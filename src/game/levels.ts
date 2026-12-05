/** 路線、章節與關卡資料。三條路線（UNIX、Bash、Git）各自從新手練到專家，玩家可以自由選。 */
import type { GameEvent, World } from '../engine/types';
import { BASH_LEVELS } from './levels-bash';
import { GIT_LEVELS } from './levels-git';
import { UNIX_LEVELS } from './levels-unix';

export type Speaker = 'pearl' | 'grandma' | 'note';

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
  story: DialogLine[];
  objectives: Objective[];
  hints: string[];
  /** 玩家走進無法挽回的狀態時，優先給出的重來或補救提示 */
  stuckHint?: (s: CheckState) => string | null;
  setup: () => World;
  /** 資料夾樹要不要用「迷霧」：沒看過的資料夾先不顯示內容 */
  fog: boolean;
  /** 一開始就攤開的資料夾（絕對路徑），例如 Git 關卡的專案資料夾 */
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
    tagline: '在檔案之間穿梭',
    desc: '路徑、檔案、搜尋、管線、權限，到 sed、awk、find。',
    titles: ['終端機路人', '終端機新手', '文字偵探', '系統管理員', 'UNIX 宗師'],
  },
  {
    id: 'bash',
    name: 'Bash',
    tagline: '讓電腦替你做事',
    desc: '變數、引號、條件、迴圈、函式，寫出自動化腳本。',
    titles: ['腳本見習生', '變數學徒', '流程控制師', '函式工匠', '自動化大師'],
  },
  {
    id: 'git',
    name: 'Git',
    tagline: '穿越時間的存檔術',
    desc: 'commit、分支、合併、衝突、補救，到 rebase 與 bisect。',
    titles: ['版本小白', '提交新手', '分支達人', '救火隊長', 'Git 宗師'],
  },
];

export const STAGES: Stage[] = [
  { id: 'unix-1', track: 'unix', no: 1, title: '新手村', subtitle: '終端機、路徑與檔案', rank: '新手' },
  { id: 'unix-2', track: 'unix', no: 2, title: '文字偵探', subtitle: 'grep、sort、uniq、管線與重新導向', rank: '入門' },
  { id: 'unix-3', track: 'unix', no: 3, title: '權限與環境', subtitle: 'ls -l、chmod、環境變數與 .env', rank: '進階' },
  { id: 'unix-4', track: 'unix', no: 4, title: '專家', subtitle: 'sed、awk、正規表示式、find -exec、xargs', rank: '專家' },
  { id: 'bash-1', track: 'bash', no: 1, title: '變數與引號', subtitle: '變數、$VAR、單雙引號、$?', rank: '新手' },
  { id: 'bash-2', track: 'bash', no: 2, title: '條件與迴圈', subtitle: 'if、test、for、while', rank: '入門' },
  { id: 'bash-3', track: 'bash', no: 3, title: '函式與參數', subtitle: '函式、$1、.sh 檔、chmod +x', rank: '進階' },
  { id: 'bash-4', track: 'bash', no: 4, title: '專家', subtitle: '自動化腳本', rank: '專家' },
  { id: 'git-1', track: 'git', no: 1, title: '基礎', subtitle: 'init、add、commit、status、log、diff', rank: '新手' },
  { id: 'git-2', track: 'git', no: 2, title: '分支與衝突', subtitle: 'branch、switch、merge、解衝突', rank: '入門' },
  { id: 'git-3', track: 'git', no: 3, title: '補救', subtitle: 'stash、reset、revert、金鑰誤 commit', rank: '進階' },
  { id: 'git-4', track: 'git', no: 4, title: '專家', subtitle: 'rebase、cherry-pick、bisect、reflog', rank: '專家' },
];

export const LEVELS: Level[] = [...UNIX_LEVELS, ...BASH_LEVELS, ...GIT_LEVELS];

export function levelById(id: string): Level | undefined {
  return LEVELS.find((l) => l.id === id);
}

export function stageOf(level: Level): Stage {
  return STAGES.find((s) => s.id === level.stage)!;
}

export function trackOf(level: Level): Track {
  return TRACKS.find((t) => t.id === stageOf(level).track)!;
}

export function levelsOfStage(stageId: string): Level[] {
  return LEVELS.filter((l) => l.stage === stageId);
}

export function levelsOfTrack(track: TrackId): Level[] {
  const stages = STAGES.filter((s) => s.track === track).map((s) => s.id);
  return LEVELS.filter((l) => stages.includes(l.stage));
}

/** 同一條路線的下一關。 */
export function nextLevel(id: string): Level | undefined {
  const level = levelById(id);
  if (!level) return undefined;
  const list = levelsOfTrack(stageOf(level).track);
  const i = list.findIndex((l) => l.id === id);
  return list[i + 1];
}

/** 顯示用的關卡編號，例如 UNIX 1-2。 */
export function levelLabel(level: Level): string {
  const parts = level.id.split('-');
  return `${parts[1]}-${parts[2]}`;
}

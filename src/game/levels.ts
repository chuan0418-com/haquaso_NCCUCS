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
  /** 只收錄真正執行成功（exit code === 0）的指令，供 typed() 家族判斷，避免錯誤指令誤判過關。 */
  okHistory?: string[];
}

export interface Objective {
  text: string;
  /** 給玩家看的劇情式子任務（不含指令，例如「找到王國的入學通知」）；沒有時畫面上只顯示進度點 */
  clue?: string;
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
  /** 可選：明確指定受保護的絕對路徑清單；未設定時由關卡保護系統自動保護所有初始檔案與資料夾 */
  protected?: string[];
  setup: () => World;
  /** 資料夾樹要不要用「迷霧」：沒看過的資料夾先不顯示內容 */
  fog: boolean;
  /** 一開始就攤開的資料夾（絕對路徑，裡面的子檔會直接顯示） */
  reveal?: string[];
  /** 一開始看得到資料夾本身、但裡面的檔案仍受迷霧遮蔽（需用 ls 才揭露）的絕對路徑 */
  known?: string[];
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
    desc: '路徑、檔案、尋跡、Linux 目錄、權限、程序管理，到 find、sed、awk、jq、SSH。',
    titles: ['霧語旅人', '巡林學徒', '文字偵探', '疆域行者', '解封守護者', '魔像鎮壓官', '星銅大工匠', 'UNIX 宗師'],
  },
  {
    id: 'bash',
    name: 'Bash',
    tagline: '星符學院・自動化卷軸課',
    desc: '符文變數、引號、條件結界、迴圈詠唱、函式與 .sh 封印卷軸、YAML 與 Dotfiles。',
    titles: ['卷軸旁聽生', '符文學徒', '結界詠唱師', '卷軸工匠', '自動化大師'],
  },
  {
    id: 'git',
    name: 'Git',
    tagline: '白塔城堡・守護時之書',
    desc: '封存時刻、平行時間線、融合衝突、密鑰搶救，到 rebase、bisect 與 reflog。',
    titles: ['史館見習生', '封存書記', '平行旅者', '救火隊長', 'Git 宗師'],
  },
];

export const STAGES: Stage[] = [
  { id: 'unix-1', track: 'unix', no: 1, title: '霧語村的第一道咒語', subtitle: 'pwd、ls、cd、cat、mkdir、cp、mv、rm', rank: '新手' },
  { id: 'unix-2', track: 'unix', no: 2, title: '守望塔文字偵探', subtitle: 'grep、head、tail、wc、sort、uniq、|', rank: '入門' },
  { id: 'unix-3', track: 'unix', no: 3, title: '王國地圖：Linux 目錄結構', subtitle: '/、/etc、/bin、/var/log、/tmp、/home', rank: '入門' },
  { id: 'unix-4', track: 'unix', no: 4, title: '權限、王璽與法師環境', subtitle: 'ls -l、chmod、sudo、su、chown、.bashrc、PATH、alias', rank: '進階' },
  { id: 'unix-5', track: 'unix', no: 5, title: '魔像鎮壓：程序管理', subtitle: 'ps、top、kill、kill -9、&、jobs', rank: '進階' },
  { id: 'unix-6', track: 'unix', no: 6, title: '工匠工具箱', subtitle: 'apt、tar、gzip、ln -s、df、du、uname、history、man、vim', rank: '進階' },
  { id: 'unix-7', track: 'unix', no: 7, title: '大咒術師試煉：UNIX 專家', subtitle: 'find、xargs、sed、awk、curl | jq、ssh、scp', rank: '專家' },

  { id: 'bash-1', track: 'bash', no: 1, title: '符文匣與魔法引號', subtitle: '變數、單雙引號、$?、&& ||、$()、$(())', rank: '新手' },
  { id: 'bash-2', track: 'bash', no: 2, title: '條件結界與迴圈詠唱', subtitle: 'if、test、[ ]、for、while', rank: '入門' },
  { id: 'bash-3', track: 'bash', no: 3, title: '自創咒語與封印卷軸', subtitle: '函式、$1、.sh、chmod +x、./run.sh、exit', rank: '進階' },
  { id: 'bash-4', track: 'bash', no: 4, title: '自動化塔與法陣設定', subtitle: 'set -e、YAML 除錯、巡檢卷軸、Dotfiles 一鍵還原', rank: '專家' },

  { id: 'git-1', track: 'git', no: 1, title: '開啟時之書', subtitle: 'init、status、add、commit、diff、.gitignore', rank: '新手' },
  { id: 'git-2', track: 'git', no: 2, title: '平行時間線與衝突', subtitle: 'branch、switch、merge、解衝突、stash', rank: '入門' },
  { id: 'git-3', track: 'git', no: 3, title: '時光修補術', subtitle: 'restore、reset、revert、密鑰搶救', rank: '進階' },
  { id: 'git-4', track: 'git', no: 4, title: '大史官秘技', subtitle: 'rebase、cherry-pick、bisect、reflog', rank: '專家' },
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

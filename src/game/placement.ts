/**
 * 程度測驗：給新玩家的 12 題選擇題（UNIX／Bash／Git 各 4 題，由淺到深），
 * 依各路線答對題數建議從哪一章開始。純資料與計分，畫面在 src/ui/placement-view.ts。
 */
import { load, save } from './storage';
import type { TrackId } from './levels';

export interface Bi {
  zh: string;
  en: string;
}

export interface PlacementQuestion {
  id: string;
  track: TrackId;
  /** 題目（支援 `指令` 標記） */
  q: Bi;
  /** 選項；最後一個固定是「不確定」，永遠算錯 */
  options: Bi[];
  answer: number;
  /** 答完後顯示的說明 */
  explain: Bi;
}

const UNSURE: Bi = { zh: '不確定／還沒學過', en: "Not sure / haven't learned it" };

export const PLACEMENT_QUESTIONS: PlacementQuestion[] = [
  // ── UNIX ──
  {
    id: 'unix-pwd',
    track: 'unix',
    q: { zh: '想知道自己現在在哪個資料夾，要用哪個指令？', en: 'Which command shows the folder you are currently in?' },
    options: [
      { zh: '`ls`', en: '`ls`' },
      { zh: '`pwd`', en: '`pwd`' },
      { zh: '`cd`', en: '`cd`' },
      UNSURE,
    ],
    answer: 1,
    explain: {
      zh: '`pwd`（print working directory）印出目前所在的完整路徑；`ls` 是列出內容，`cd` 是切換資料夾。',
      en: '`pwd` (print working directory) prints your current full path; `ls` lists contents and `cd` changes folders.',
    },
  },
  {
    id: 'unix-pipe',
    track: 'unix',
    q: { zh: '`cat app.log | grep ERROR | wc -l` 會輸出什麼？', en: 'What does `cat app.log | grep ERROR | wc -l` print?' },
    options: [
      { zh: '含有 ERROR 的行數', en: 'The number of lines containing ERROR' },
      { zh: 'app.log 的總行數', en: 'The total number of lines in app.log' },
      { zh: '第一行含有 ERROR 的內容', en: 'The first line containing ERROR' },
      UNSURE,
    ],
    answer: 0,
    explain: {
      zh: '`|` 把前一個指令的輸出交給下一個：`grep` 只留下含 ERROR 的行，`wc -l` 再數有幾行。',
      en: '`|` feeds output to the next command: `grep` keeps only lines with ERROR, then `wc -l` counts them.',
    },
  },
  {
    id: 'unix-chmod',
    track: 'unix',
    q: { zh: '執行 `chmod 754 run.sh` 之後，「其他人」（others）有什麼權限？', en: 'After `chmod 754 run.sh`, what can "others" do with the file?' },
    options: [
      { zh: '讀和執行', en: 'Read and execute' },
      { zh: '讀、寫、執行都可以', en: 'Read, write and execute' },
      { zh: '只能讀', en: 'Read only' },
      UNSURE,
    ],
    answer: 2,
    explain: {
      zh: '三個數字依序是擁有者／群組／其他人；r=4、w=2、x=1。最後一位 4 只有讀（r--）。',
      en: 'The digits are owner / group / others, with r=4, w=2, x=1. The last digit 4 means read only (r--).',
    },
  },
  {
    id: 'unix-find-sed',
    track: 'unix',
    q: {
      zh: '要把目前資料夾（含子資料夾）裡所有 `.log` 檔中的 foo 全部換成 bar，哪一個最正確？',
      en: 'Which command replaces every foo with bar in all `.log` files under the current folder (including subfolders)?',
    },
    options: [
      { zh: '`grep foo *.log > bar`', en: '`grep foo *.log > bar`' },
      { zh: "`find . -name '*.log' -exec sed -i 's/foo/bar/g' {} +`", en: "`find . -name '*.log' -exec sed -i 's/foo/bar/g' {} +`" },
      { zh: '`mv *.log bar`', en: '`mv *.log bar`' },
      UNSURE,
    ],
    answer: 1,
    explain: {
      zh: '`find` 遞迴找出檔案，`-exec` 把它們交給 `sed -i` 就地取代；`g` 代表一行裡全部取代。',
      en: '`find` locates files recursively and `-exec` hands them to `sed -i` for in-place replacement; `g` replaces every match on a line.',
    },
  },
  // ── Bash ──
  {
    id: 'bash-quote',
    track: 'bash',
    q: { zh: "`name=Ann; echo '$name'` 會印出什麼？", en: "What does `name=Ann; echo '$name'` print?" },
    options: [
      { zh: '`Ann`', en: '`Ann`' },
      { zh: '空白一行', en: 'An empty line' },
      { zh: '`$name`', en: '`$name`' },
      UNSURE,
    ],
    answer: 2,
    explain: {
      zh: "單引號裡的內容原封不動，不展開變數；要印出 Ann 得用雙引號 `\"$name\"`。",
      en: 'Single quotes keep text literal and do not expand variables; use double quotes `"$name"` to print Ann.',
    },
  },
  {
    id: 'bash-loop',
    track: 'bash',
    q: { zh: '`for i in 1 2 3; do echo $i; done` 會印出什麼？', en: 'What does `for i in 1 2 3; do echo $i; done` print?' },
    options: [
      { zh: '1、2、3 各一行', en: '1, 2 and 3, each on its own line' },
      { zh: '只印出 3', en: 'Only 3' },
      { zh: '`$i` 印三次', en: '`$i` three times' },
      UNSURE,
    ],
    answer: 0,
    explain: {
      zh: '`for` 依序把 1、2、3 放進變數 i，每一圈執行一次 `echo $i`。',
      en: '`for` puts 1, 2 and 3 into i in turn and runs `echo $i` once per pass.',
    },
  },
  {
    id: 'bash-args',
    track: 'bash',
    q: { zh: '執行 `./greet.sh Mia 3` 時，腳本裡的 `$1` 是什麼？', en: 'When you run `./greet.sh Mia 3`, what is `$1` inside the script?' },
    options: [
      { zh: '`./greet.sh`', en: '`./greet.sh`' },
      { zh: '`2`（參數個數）', en: '`2` (the argument count)' },
      { zh: '`Mia`', en: '`Mia`' },
      UNSURE,
    ],
    answer: 2,
    explain: {
      zh: '`$1` 是第一個參數；`$0` 才是腳本名稱，`$#` 是參數個數。',
      en: '`$1` is the first argument; `$0` is the script name and `$#` is the argument count.',
    },
  },
  {
    id: 'bash-set-e',
    track: 'bash',
    q: { zh: '腳本開頭寫 `set -e` 的作用是？', en: 'What does `set -e` at the top of a script do?' },
    options: [
      { zh: '任何指令失敗（結束碼非 0）就立刻停止腳本', en: 'Stops the script as soon as any command fails (non-zero exit code)' },
      { zh: '執行前先印出每一行指令', en: 'Prints each command before running it' },
      { zh: '把所有變數匯出成環境變數', en: 'Exports every variable to the environment' },
      UNSURE,
    ],
    answer: 0,
    explain: {
      zh: '`set -e` 讓腳本遇到錯誤就停，避免帶著錯誤繼續做下去；印出每行指令的是 `set -x`。',
      en: '`set -e` makes the script stop on errors instead of carrying on; printing each command is `set -x`.',
    },
  },
  // ── Git ──
  {
    id: 'git-add',
    track: 'git',
    q: { zh: '改好檔案後，要建立 commit 之前通常要先做什麼？', en: 'After editing a file, what do you usually do before making a commit?' },
    options: [
      { zh: '`git push`', en: '`git push`' },
      { zh: '`git add` 把修改放進暫存區', en: '`git add` to stage the change' },
      { zh: '再跑一次 `git init`', en: 'Run `git init` again' },
      UNSURE,
    ],
    answer: 1,
    explain: {
      zh: '`git add` 挑出要放進下一個 commit 的修改，接著 `git commit` 才把它們存成一個版本。',
      en: '`git add` picks the changes for the next commit; `git commit` then saves them as a version.',
    },
  },
  {
    id: 'git-branch',
    track: 'git',
    q: { zh: '要建立新分支 feature 並馬上切換過去，用哪個指令？', en: 'Which command creates a new branch called feature and switches to it?' },
    options: [
      { zh: '`git merge feature`', en: '`git merge feature`' },
      { zh: '`git branch -d feature`', en: '`git branch -d feature`' },
      { zh: '`git switch -c feature`', en: '`git switch -c feature`' },
      UNSURE,
    ],
    answer: 2,
    explain: {
      zh: '`git switch -c`（或舊寫法 `git checkout -b`）建立並切換分支；`branch -d` 是刪除分支。',
      en: '`git switch -c` (or the older `git checkout -b`) creates and switches; `branch -d` deletes a branch.',
    },
  },
  {
    id: 'git-revert',
    track: 'git',
    q: {
      zh: '一個錯誤的 commit 已經推到大家共用的分支，最安全的撤銷方式是？',
      en: 'A bad commit is already pushed to a shared branch. What is the safest way to undo it?',
    },
    options: [
      { zh: '`git revert` 產生一個反向的新 commit', en: '`git revert` to add a new commit that undoes it' },
      { zh: '`git reset --hard` 後強制推送', en: '`git reset --hard`, then force push' },
      { zh: '刪掉 `.git` 資料夾重來', en: 'Delete the `.git` folder and start over' },
      UNSURE,
    ],
    answer: 0,
    explain: {
      zh: '`git revert` 不改寫歷史，隊友不會被打亂；`reset` 加強制推送會改寫別人已拿到的歷史。',
      en: '`git revert` keeps history intact for teammates; `reset` plus a force push rewrites history others already have.',
    },
  },
  {
    id: 'git-reflog',
    track: 'git',
    q: {
      zh: '不小心 `git reset --hard` 弄丟了 commit，要用什麼找回它的編號？',
      en: 'You lost a commit with `git reset --hard`. What helps you find its id again?',
    },
    options: [
      { zh: '`git status`', en: '`git status`' },
      { zh: '`git diff`', en: '`git diff`' },
      { zh: '`git reflog`', en: '`git reflog`' },
      UNSURE,
    ],
    answer: 2,
    explain: {
      zh: '`git reflog` 記錄 HEAD 去過的每個位置，找到編號後再 `git reset --hard <編號>` 就能救回。',
      en: '`git reflog` records every place HEAD has been; find the id, then `git reset --hard <id>` restores it.',
    },
  },
];

export const PLACEMENT_TRACKS: TrackId[] = ['unix', 'bash', 'git'];

/** 依答對題數（0～4）建議的起點章節 */
const RECOMMEND: Record<TrackId, string[]> = {
  unix: ['unix-1', 'unix-2', 'unix-3', 'unix-5', 'unix-7'],
  bash: ['bash-1', 'bash-2', 'bash-3', 'bash-4', 'bash-4'],
  git: ['git-1', 'git-2', 'git-3', 'git-4', 'git-4'],
};

/** 與 Stage.rank 同一組字（tRank 可翻譯） */
export type PlacementRank = '新手' | '入門' | '進階' | '專家';

export interface TrackPlacement {
  track: TrackId;
  correct: number;
  total: number;
  rank: PlacementRank;
  /** 建議從這一章開始 */
  stage: string;
}

export interface PlacementResult {
  tracks: TrackPlacement[];
  correct: number;
  total: number;
  rank: PlacementRank;
}

function rankFor(correct: number, total: number): PlacementRank {
  const r = total ? correct / total : 0;
  if (r >= 1) return '專家';
  if (r >= 0.5) return '進階';
  if (r > 0) return '入門';
  return '新手';
}

/** answers[i] 是第 i 題選的選項（null 表示沒答），長度不足的視為沒答 */
export function scorePlacement(answers: (number | null)[]): PlacementResult {
  const tracks = PLACEMENT_TRACKS.map((track): TrackPlacement => {
    const qs = PLACEMENT_QUESTIONS.map((q, i) => ({ q, i })).filter((x) => x.q.track === track);
    const correct = qs.filter(({ q, i }) => answers[i] === q.answer).length;
    const recs = RECOMMEND[track];
    return { track, correct, total: qs.length, rank: rankFor(correct, qs.length), stage: recs[Math.min(correct, recs.length - 1)] };
  });
  const correct = tracks.reduce((n, x) => n + x.correct, 0);
  const total = tracks.reduce((n, x) => n + x.total, 0);
  return { tracks, correct, total, rank: rankFor(correct, total) };
}

export interface SavedPlacement {
  at: string;
  correct: Record<TrackId, number>;
}

const KEY = 'placement';

export function savePlacement(r: PlacementResult): void {
  const correct = Object.fromEntries(r.tracks.map((x) => [x.track, x.correct])) as Record<TrackId, number>;
  save(KEY, { at: new Date().toISOString(), correct } satisfies SavedPlacement);
}

export function loadPlacement(): SavedPlacement | null {
  const s = load<SavedPlacement | null>(KEY, null);
  return s && typeof s === 'object' && s.correct ? s : null;
}

/** 指令說明，給 help、man 和介面上的指令小抄使用。 */

export interface CommandDoc {
  name: string;
  usage: string;
  desc: string;
  example?: string;
  group: 'unix' | 'git' | 'game';
}

export const COMMAND_DOCS: CommandDoc[] = [
  { group: 'unix', name: 'pwd', usage: 'pwd', desc: '顯示你現在在哪個資料夾（完整路徑）', example: 'pwd' },
  { group: 'unix', name: 'ls', usage: 'ls [-a] [-l] [資料夾]', desc: '列出資料夾裡的東西；-a 連隱藏檔（. 開頭）也列出，-l 顯示詳細資料', example: 'ls -a' },
  { group: 'unix', name: 'cd', usage: 'cd [資料夾]', desc: '移動到別的資料夾；cd .. 回上一層，cd ~ 回家目錄', example: 'cd stall' },
  { group: 'unix', name: 'cat', usage: 'cat 檔案…', desc: '印出檔案內容', example: 'cat note.txt' },
  { group: 'unix', name: 'mkdir', usage: 'mkdir [-p] 資料夾…', desc: '建立資料夾；-p 會連上層一起建立', example: 'mkdir recipes' },
  { group: 'unix', name: 'touch', usage: 'touch 檔案…', desc: '建立空白檔案', example: 'touch menu.txt' },
  { group: 'unix', name: 'echo', usage: 'echo 文字 [> 檔案]', desc: '印出文字；> 覆寫到檔案，>> 加到檔案最後面', example: 'echo "珍珠奶茶 55 元" >> menu.txt' },
  { group: 'unix', name: 'rm', usage: 'rm [-r] 路徑…', desc: '刪除檔案；刪資料夾要加 -r（沒有資源回收筒，刪了就沒了）', example: 'rm old.txt' },
  { group: 'unix', name: 'mv', usage: 'mv 來源… 目的地', desc: '搬移或改名', example: 'mv tea.txt recipes/' },
  { group: 'unix', name: 'cp', usage: 'cp [-r] 來源… 目的地', desc: '複製檔案；複製資料夾要加 -r', example: 'cp tea.txt tea-backup.txt' },
  { group: 'unix', name: 'grep', usage: 'grep [-i] [-n] [-r] 關鍵字 [檔案…]', desc: '找出含有關鍵字的行；-r 搜尋整個資料夾，-i 不分大小寫，-n 顯示行號', example: 'grep -r 祕方 .' },
  { group: 'unix', name: '|', usage: '指令A | 指令B', desc: '管線：把 A 的輸出交給 B 處理', example: 'cat orders.txt | grep 珍珠' },
  { group: 'unix', name: 'head', usage: 'head [-n 行數] [檔案]', desc: '只看前面幾行', example: 'head -n 3 orders.txt' },
  { group: 'unix', name: 'wc', usage: 'wc [-l] [檔案]', desc: '計算行數、字數；-l 只算行數', example: 'cat orders.txt | wc -l' },
  { group: 'unix', name: 'tree', usage: 'tree [資料夾]', desc: '用樹狀圖印出資料夾結構', example: 'tree' },
  { group: 'git', name: 'git init', usage: 'git init', desc: '把目前的資料夾變成 Git 儲存庫（會多一個隱藏的 .git 資料夾）', example: 'git init' },
  { group: 'git', name: 'git status', usage: 'git status', desc: '看看哪些檔案改了、哪些已經暫存', example: 'git status' },
  { group: 'git', name: 'git add', usage: 'git add 檔案… | git add .', desc: '把修改放進暫存區，準備提交', example: 'git add menu.txt' },
  { group: 'git', name: 'git commit', usage: 'git commit -m "說明"', desc: '把暫存區存成一個版本（提交）', example: 'git commit -m "加入菜單"' },
  { group: 'git', name: 'git log', usage: 'git log [--oneline] [--all]', desc: '查看提交紀錄', example: 'git log --oneline' },
  { group: 'git', name: 'git diff', usage: 'git diff [--staged]', desc: '看檔案改了哪些行', example: 'git diff' },
  { group: 'git', name: 'git branch', usage: 'git branch [名稱] | git branch -d 名稱', desc: '列出、建立或刪除分支', example: 'git branch spicy' },
  { group: 'git', name: 'git switch', usage: 'git switch 分支 | git switch -c 新分支', desc: '切換分支；-c 建立並切換', example: 'git switch -c spicy' },
  { group: 'git', name: 'git checkout', usage: 'git checkout 分支或提交 | git checkout -b 新分支', desc: '切換到分支或某個提交（舊版本）', example: 'git checkout main' },
  { group: 'git', name: 'git merge', usage: 'git merge 分支 | git merge --abort', desc: '把別的分支合併到目前分支', example: 'git merge spicy' },
  { group: 'git', name: 'git rebase', usage: 'git rebase 分支 | --continue | --abort', desc: '把目前分支的提交搬到另一個分支最新的提交後面', example: 'git rebase main' },
  { group: 'git', name: 'git restore', usage: 'git restore [--staged] 檔案', desc: '放棄工作目錄的修改，或取消暫存', example: 'git restore menu.txt' },
  { group: 'game', name: 'edit', usage: 'edit 檔案', desc: '用編輯視窗修改檔案（遊戲專用，方便在手機上改內容）', example: 'edit menu.txt' },
  { group: 'game', name: 'hint', usage: 'hint', desc: '給你下一個提示', example: 'hint' },
  { group: 'game', name: 'man', usage: 'man 指令', desc: '查看指令說明', example: 'man ls' },
  { group: 'game', name: 'clear', usage: 'clear', desc: '清除畫面', example: 'clear' },
];

export const UNIX_COMMANDS = ['pwd', 'ls', 'cd', 'cat', 'mkdir', 'touch', 'echo', 'rm', 'mv', 'cp', 'grep', 'head', 'tail', 'wc', 'tree', 'clear', 'help', 'man', 'hint', 'edit', 'whoami', 'git'];

export const GIT_SUBCOMMANDS = ['init', 'status', 'add', 'commit', 'log', 'diff', 'branch', 'switch', 'checkout', 'merge', 'rebase', 'restore', 'help'];

/** Windows 指令對照，打錯時提醒。 */
export const WINDOWS_ALIASES: Record<string, string> = {
  dir: 'ls',
  cls: 'clear',
  type: 'cat',
  del: 'rm',
  erase: 'rm',
  copy: 'cp',
  move: 'mv',
  md: 'mkdir',
  ren: 'mv',
  rename: 'mv',
  findstr: 'grep',
};

export function levenshtein(a: string, b: string): number {
  const dp = Array.from({ length: a.length + 1 }, (_, i) => [i, ...new Array<number>(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      // 相鄰兩個字母打反（sl → ls、gti → git）只算一次錯
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) dp[i][j] = Math.min(dp[i][j], dp[i - 2][j - 2] + 1);
    }
  }
  return dp[a.length][b.length];
}

export function suggest(word: string, options: string[]): string | null {
  let best: string | null = null;
  let bestD = Infinity;
  for (const o of options) {
    const d = levenshtein(word.toLowerCase(), o);
    if (d < bestD) {
      bestD = d;
      best = o;
    }
  }
  return best && bestD <= Math.max(1, Math.floor(word.length / 3)) ? best : null;
}

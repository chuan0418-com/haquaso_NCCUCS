/** 指令說明，給 help、man 和介面上的指令小抄使用。 */

export interface CommandDoc {
  name: string;
  usage: string;
  desc: string;
  example?: string;
  group: 'unix' | 'bash' | 'git' | 'game';
  /** man 也認得的其他名稱 */
  aliases?: string[];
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
  { group: 'unix', name: 'chmod', usage: 'chmod 權限 檔案', desc: '改權限：+x 加上執行權限，-w 拿掉寫入權限，也可以寫數字（755、644、600）', example: 'chmod +x run.sh' },
  { group: 'bash', name: '變數', aliases: ['=', 'variable', 'var'], usage: '名稱=值　echo $名稱', desc: '把值存進變數，用 $名稱 拿出來；= 的兩邊不能有空格', example: 'SHOP=阿嬤珍奶; echo $SHOP' },
  { group: 'bash', name: '引號', aliases: ['quote', '"', "'"], usage: '"雙引號"　\'單引號\'', desc: '雙引號裡的 $變數 會換成值；單引號裡的字原封不動', example: 'echo "店名：$SHOP" \'$SHOP\'' },
  { group: 'bash', name: '$?', aliases: ['?', 'exit-status'], usage: 'echo $?', desc: '上一個指令的結束狀態：0 是成功，其他數字是失敗', example: 'ls nope; echo $?' },
  { group: 'bash', name: '&&', aliases: ['||', 'and', 'or'], usage: 'A && B　A || B', desc: '&&：A 成功才做 B；||：A 失敗才做 B', example: 'mkdir shop && cd shop' },
  { group: 'bash', name: '$( )', aliases: ['$(', 'subst'], usage: '$(指令)', desc: '把指令的輸出放進來', example: 'echo "今天是 $(date +%A)"' },
  { group: 'bash', name: '$(( ))', aliases: ['$((', 'arith', '(('], usage: '$((算式))', desc: '整數計算，可以用 + - * / %', example: 'echo $((55 * 3))' },
  { group: 'bash', name: 'test', aliases: ['[', '[['], usage: '[ 條件 ]', desc: '判斷條件：-f 檔案存在、-d 資料夾存在、-z 空字串、數字比較 -eq -lt -gt、文字比較 = !=（括號內外都要空格）', example: '[ -f menu.txt ] && echo 有菜單' },
  { group: 'bash', name: 'if', aliases: ['then', 'else', 'elif', 'fi'], usage: 'if 條件; then 指令; else 指令; fi', desc: '條件成立就做 then 後面的事，不然做 else 後面的事', example: 'if [ $n -gt 50 ]; then echo 太多; fi' },
  { group: 'bash', name: 'for', aliases: ['do', 'done'], usage: 'for 變數 in 清單; do 指令; done', desc: '對清單裡的每一項做一次', example: 'for t in 紅茶 綠茶; do echo $t; done' },
  { group: 'bash', name: 'while', aliases: ['until'], usage: 'while 條件; do 指令; done', desc: '條件成立就一直重複做', example: 'n=1; while [ $n -le 3 ]; do echo $n; n=$((n+1)); done' },
  { group: 'bash', name: 'case', aliases: ['esac'], usage: 'case 值 in 模式) 指令 ;; esac', desc: '依照值選一條路走，* 代表其他情況', example: 'case $1 in start) echo 開店 ;; *) echo 不懂 ;; esac' },
  { group: 'bash', name: '函式', aliases: ['function', '()'], usage: '名稱() { 指令; }', desc: '把一串指令取個名字，之後打名字就能執行；參數是 $1 $2…', example: 'hi() { echo "你好 $1"; }; hi 阿嬤' },
  { group: 'bash', name: '腳本', aliases: ['script', '.sh', './', 'shebang', '#!'], usage: './檔名.sh　bash 檔名.sh', desc: '把指令寫進 .sh 檔就是腳本；要先 chmod +x 才能用 ./ 執行', example: 'chmod +x open.sh && ./open.sh' },
  { group: 'bash', name: 'export', usage: 'export 名稱=值', desc: '讓變數也傳給腳本（環境變數）', example: 'export SHOP=阿嬤珍奶' },
  { group: 'bash', name: 'read', usage: '… | while read 變數; do …; done', desc: '一次讀一行到變數裡（要搭配管線或 < 檔案）', example: 'while read line; do echo "* $line"; done < menu.txt' },
  { group: 'bash', name: 'printf', usage: 'printf "格式" 參數…', desc: '照格式印出：%s 文字、%d 整數、\\n 換行', example: 'printf "%s 一杯 %d 元\\n" 奶茶 55' },
  { group: 'bash', name: 'source', aliases: ['.'], usage: 'source 檔案', desc: '在目前的 shell 執行檔案（裡面設定的變數會留下來）', example: 'source config.sh' },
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

export const UNIX_COMMANDS = ['pwd', 'ls', 'cd', 'cat', 'mkdir', 'touch', 'echo', 'rm', 'mv', 'cp', 'grep', 'head', 'tail', 'wc', 'tree', 'chmod', 'clear', 'help', 'man', 'hint', 'edit', 'whoami', 'git'];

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

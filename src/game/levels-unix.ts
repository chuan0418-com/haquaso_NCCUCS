/** UNIX 路線：新手村 → 文字偵探 → 權限與環境 → 專家。 */
import { HOME } from '../engine/path';
import { H, ev } from './checks';
import type { Level } from './levels';
import { grandmaComputer } from './world';

export const UNIX_LEVELS: Level[] = [
  {
    id: 'unix-1-1',
    stage: 'unix-1',
    title: '歡迎來到終端機',
    story: [
      { who: 'pearl', text: '嗨！我是珍珠，住在阿嬤電腦裡的小幫手。阿嬤把整個珍奶攤都交給你了，可是這台電腦……沒有滑鼠。' },
      { who: 'pearl', text: '黑黑的視窗叫做「終端機」。你打一行指令、按 Enter，電腦就會照做，再把結果印出來。' },
      { who: 'pearl', text: '輸入框前面的 `you@ama-pc:~$` 叫「提示字元」：你是 you，在 ama-pc 這台電腦，`~` 是你的家目錄。看到 `$` 就可以打字了。' },
      { who: 'note', text: '阿嬤在攤位資料夾留了一張紙條。先弄清楚自己在哪裡，再去把它找出來！' },
    ],
    objectives: [
      { text: '輸入 `pwd`，看看自己在哪個資料夾', check: (s) => ev(s, 'pwd') },
      { text: '輸入 `ls`，看看家目錄裡有什麼', check: (s) => ev(s, 'ls', (e) => e.path === HOME) },
      { text: '用 `cd stall` 走進攤位資料夾', check: (s) => ev(s, 'cd', (e) => e.path === H('stall')) },
      { text: '用 `cat note.txt` 讀阿嬤的紙條', check: (s) => ev(s, 'read', (e) => e.path === H('stall/note.txt')) },
    ],
    hints: [
      '直接輸入 pwd 再按 Enter。pwd 是 print working directory 的縮寫，會印出你現在所在的資料夾。',
      '輸入 ls 會列出資料夾裡的東西，後面有 / 的是資料夾，其他的是檔案。',
      'cd 是 change directory，後面接資料夾名稱就能走進去：cd stall',
      '進到 stall 之後，輸入 cat note.txt 就能看到紙條內容。打到一半可以按 Tab 自動補完檔名。',
    ],
    setup: () => grandmaComputer(),
    fog: true,
    par: 4,
    learned: ['pwd', 'ls', 'cd', 'cat'],
    outro: '你學會了四個最常用的指令：`pwd` 我在哪、`ls` 這裡有什麼、`cd` 走過去、`cat` 打開來看。',
    solution: ['pwd', 'ls', 'cd stall', 'cat note.txt'],
    quick: ['pwd', 'ls', 'cd stall', 'cat note.txt', 'help'],
  },
];

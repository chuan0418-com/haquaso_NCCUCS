/** Git 路線：基礎 → 分支與衝突 → 補救 → 專家。專案在 ~/recipes（阿嬤的食譜）。 */
import { isIgnored, parseIgnore } from '../engine/ignore';
import { runLine } from '../engine/shell';
import type { World } from '../engine/types';
import { H, anyCommitHas, ev, evSeq, fileHas, gitOk, headFile, indexFile, wrote } from './checks';
import type { Level } from './levels';
import { grandmaComputer } from './world';

export const RECIPES: Record<string, string> = {
  'recipes/milk-tea.txt': '【珍珠奶茶】\n阿薩姆紅茶 300ml\n鮮奶 150ml\n黑糖珍珠 一大匙\n',
  'recipes/winter-melon.txt': '【冬瓜檸檬】\n冬瓜茶 350ml\n檸檬 半顆\n冰塊 少許\n',
  'recipes/menu.txt': '珍珠奶茶 55\n紅茶拿鐵 50\n冬瓜檸檬 45\n',
};

type Step = string | ((w: World) => void);

/** 用真的指令把關卡前情（提交、分支）先跑一遍，保證和玩家看到的行為一致。 */
export function scripted(steps: Step[], extra: Record<string, string | null> = {}, cwd = H('recipes')): World {
  const w = grandmaComputer({ ...RECIPES, ...extra }, H('recipes'));
  for (const step of steps) {
    if (typeof step === 'function') {
      step(w);
      continue;
    }
    const r = runLine(w, step);
    if (!r.ok) throw new Error(`關卡設定失敗：${step}\n${r.lines.map((l) => l.text).join('\n')}`);
  }
  w.cwd = cwd;
  return w;
}

const put = (rel: string, text: string) => (w: World) => w.fs.write(H(rel), text);

const FIRST = ['git init', 'git add .', 'git commit -m "阿嬤的食譜"'];
const MILK_200 = '【珍珠奶茶】\n阿薩姆紅茶 300ml\n鮮奶 200ml\n黑糖珍珠 一大匙\n';
const MINT = '【冬瓜檸檬】\n冬瓜茶 350ml\n檸檬 半顆\n冰塊 少許\n薄荷 三片（試做中）\n';
const SECOND = [...FIRST, put('recipes/milk-tea.txt', MILK_200), 'git commit -am "奶茶加鮮奶"'];

export const GIT_LEVELS: Level[] = [
  // ───── 第 1 章：基礎 ─────
  {
    id: 'git-1-1',
    stage: 'git-1',
    title: '第一個存檔點',
    story: [
      { who: 'pearl', text: '歡迎來到 Git 路線！先教你用終端機：在下面的輸入框打一行指令，按 Enter，電腦就會照做。' },
      { who: 'grandma', text: '乖孫，阿嬤的食譜都放在 `recipes` 資料夾。我常常改一改又後悔，想找回上一版卻找不到……' },
      { who: 'pearl', text: 'Git 就像遊戲的存檔系統：每 `commit` 一次就多一個存檔點，之後隨時可以回去看。' },
      { who: 'pearl', text: '存檔分兩步：先用 `git add` 把要存的檔案放進「暫存區」（像把東西放進紙箱），再用 `git commit` 封箱、貼上說明。' },
    ],
    objectives: [
      { text: '用 `cd recipes` 走進食譜資料夾', check: (s) => ev(s, 'cd', (e) => e.path === H('recipes')) || s.world.cwd === H('recipes') },
      { text: '輸入 `git init`，在這裡啟用 Git', check: (s) => s.world.git !== null },
      { text: '用 `git add milk-tea.txt` 把奶茶配方放進暫存區', check: (s) => indexFile(s, 'milk-tea.txt') !== undefined },
      { text: '用 `git commit -m "第一版奶茶配方"` 建立第一個存檔點', check: (s) => headFile(s, 'milk-tea.txt') !== undefined },
    ],
    hints: [
      '輸入 cd recipes 再按 Enter。cd 是 change directory（換資料夾）。成功後，提示字元會變成 ~/recipes。',
      '輸入 git init。Git 會在這裡建立一個隱藏的 .git 資料夾，所有存檔都放在裡面。',
      '輸入 git add milk-tea.txt。檔名打到一半可以按 Tab 自動補完。',
      '輸入 git commit -m "第一版奶茶配方"。-m 後面是這個存檔點的說明，有空白時要用引號包起來。',
    ],
    setup: () => grandmaComputer(RECIPES),
    fog: true,
    reveal: [H('recipes')],
    par: 4,
    learned: ['git init', 'git add', 'git commit -m'],
    outro: '你建立了第一個存檔點！右邊的分支圖長出一顆珍珠，標籤 `main` 是分支名稱，標籤上的小珍珠就是 HEAD，代表「你現在在這裡」。口訣：改檔案 → `git add` → `git commit`。',
    solution: ['cd recipes', 'git init', 'git add milk-tea.txt', 'git commit -m "第一版奶茶配方"'],
    quick: ['cd recipes', 'git init', 'git add milk-tea.txt', 'git commit -m "第一版奶茶配方"', 'git status'],
  },
  {
    id: 'git-1-2',
    stage: 'git-1',
    title: '暫存區：只存準備好的',
    story: [
      { who: 'grandma', text: '我昨天改了兩份食譜：奶茶多加了鮮奶，客人都說讚；冬瓜檸檬加了薄荷，還在試做，不知道好不好喝。' },
      { who: 'pearl', text: '那就只存奶茶！`git status` 會列出哪些檔案改過；`git add` 只會把你指定的檔案放進暫存區，沒放進去的就不會被存檔。' },
      { who: 'pearl', text: '資料夾樹上的 `M` 代表「改過了、還沒 add」，加進暫存區之後會變成青色。' },
    ],
    objectives: [
      { text: '輸入 `git status`，看看哪些檔案改過了', check: (s) => ev(s, 'git', (e) => e.sub === 'status' && e.ok) },
      { text: '只把 `milk-tea.txt` 加入暫存區（冬瓜檸檬還在試做，先不要）', check: (s) => !!indexFile(s, 'milk-tea.txt')?.includes('200ml') },
      {
        text: '用 `git commit -m "奶茶加鮮奶"` 提交（薄荷不能一起存進去）',
        check: (s) => !!headFile(s, 'milk-tea.txt')?.includes('200ml') && !headFile(s, 'winter-melon.txt')?.includes('薄荷'),
      },
      { text: '用 `git log` 看看存檔紀錄', check: (s) => evSeq(s, gitOk('commit'), gitOk('log')) },
    ],
    hints: [
      '輸入 git status。紅色的是改過但還沒放進暫存區的檔案。',
      '輸入 git add milk-tea.txt。如果不小心把冬瓜檸檬也加進去了，用 git restore --staged winter-melon.txt 把它拿出來。',
      '輸入 git commit -m "奶茶加鮮奶"。不小心把薄荷也提交了？按「重新開始」再來一次就好。',
      '輸入 git log。最上面是最新的存檔點，每個存檔點都有一串編號（提交編號）。',
    ],
    setup: () => scripted([...FIRST, put('recipes/milk-tea.txt', MILK_200), put('recipes/winter-melon.txt', MINT)]),
    fog: true,
    reveal: [H('recipes')],
    par: 4,
    learned: ['git status', 'git add 檔名', 'git log'],
    outro: '暫存區讓你挑選「這次要存哪些改動」。還沒準備好的（冬瓜檸檬）留在工作目錄，下次再存。`git log` 則能看到所有存檔點和說明。',
    solution: ['git status', 'git add milk-tea.txt', 'git commit -m "奶茶加鮮奶"', 'git log'],
    quick: ['git status', 'git add milk-tea.txt', 'git commit -m "奶茶加鮮奶"', 'git log'],
  },
  {
    id: 'git-1-3',
    stage: 'git-1',
    title: '改了什麼？',
    story: [
      { who: 'grandma', text: '冬天到了，攤位要推新品「芋頭鮮奶」，一杯 60 元。幫我加到菜單 `menu.txt` 的最後一行。' },
      { who: 'pearl', text: '`echo "文字" >> 檔案` 會把文字接在檔案最後面。注意是兩個 `>`！只打一個 `>` 會把整個檔案蓋掉。' },
      { who: 'pearl', text: '改完先別急著存，用 `git diff` 看看改了哪裡：綠色的 `+` 是新增的行，紅色的 `-` 是刪掉的行。' },
    ],
    objectives: [
      { text: '用 `echo "芋頭鮮奶 60" >> menu.txt` 把新品加到菜單最後', check: (s) => fileHas(s, 'recipes/menu.txt', '芋頭鮮奶') && fileHas(s, 'recipes/menu.txt', '珍珠奶茶') },
      { text: '用 `git diff` 看看改了什麼', check: (s) => evSeq(s, wrote('recipes/menu.txt'), gitOk('diff')) },
      { text: '用 `git add` 和 `git commit` 把新菜單存檔', check: (s) => !!headFile(s, 'menu.txt')?.includes('芋頭鮮奶') && !!headFile(s, 'menu.txt')?.includes('珍珠奶茶') },
      { text: '用 `git log --oneline` 看看所有存檔點（一行一個）', check: (s) => evSeq(s, gitOk('commit'), gitOk('log', (a) => a.includes('--oneline'))) },
    ],
    hints: [
      '輸入 echo "芋頭鮮奶 60" >> menu.txt，再用 cat menu.txt 檢查。不小心用了一個 > 把菜單蓋掉了？用 git restore menu.txt 可以把檔案救回上一個存檔點的樣子。',
      '輸入 git diff。最後一行前面有綠色的 +，代表新增了這一行。',
      '先 git add menu.txt，再 git commit -m "新增芋頭鮮奶"。',
      '輸入 git log --oneline。每個存檔點縮成一行：前面是提交編號，後面是說明。',
    ],
    setup: () => scripted(SECOND),
    fog: true,
    reveal: [H('recipes')],
    par: 5,
    learned: ['echo >>', 'git diff', 'git log --oneline'],
    outro: '`git diff` 讓你在存檔前確認改了什麼，不會把打錯的東西存進去。`git log --oneline` 一行一個存檔點，看起來清爽多了。',
    solution: ['echo "芋頭鮮奶 60" >> menu.txt', 'git diff', 'git add menu.txt', 'git commit -m "新增芋頭鮮奶"', 'git log --oneline'],
    quick: ['echo "芋頭鮮奶 60" >> menu.txt', 'git diff', 'git add menu.txt', 'git commit -m "新增芋頭鮮奶"', 'git log --oneline'],
  },
  {
    id: 'git-1-4',
    stage: 'git-1',
    title: '秘密不能存進去',
    story: [
      { who: 'grandma', text: '收銀機廠商給了我一把「金鑰」，我放在 `.env` 裡了。這個絕對不能外流！還有一份進貨筆記 `notes.txt` 要存檔。' },
      { who: 'pearl', text: '如果把 `.env` 存進 Git、又上傳到網路，全世界都看得到你的金鑰。要用 `.gitignore` 告訴 Git：「這些檔案不要管」。' },
      { who: 'pearl', text: '`.env` 是點開頭的隱藏檔，`ls` 看不到，要用 `ls -a` 才看得到。' },
    ],
    objectives: [
      { text: '用 `ls -a` 找出隱藏的 `.env`', check: (s) => ev(s, 'ls', (e) => e.all && e.path === H('recipes')) },
      { text: '用 `echo ".env" > .gitignore` 建立忽略清單', check: (s) => isIgnored(parseIgnore(s.world.fs.read(H('recipes/.gitignore')) ?? ''), '.env') },
      { text: '再用 `git status` 確認 `.env` 不見了', check: (s) => evSeq(s, wrote('recipes/.gitignore'), gitOk('status')) },
      {
        text: '把 `.gitignore` 和 `notes.txt` 提交（`.env` 不能進任何存檔）',
        check: (s) => headFile(s, '.gitignore') !== undefined && headFile(s, 'notes.txt') !== undefined && !anyCommitHas(s, '.env'),
        live: true,
      },
    ],
    hints: [
      '輸入 ls -a。-a 是 all，連點開頭的隱藏檔也列出來。',
      '輸入 echo ".env" > .gitignore。.gitignore 裡每一行是一個要忽略的檔名或規則。',
      '輸入 git status。.env 不在「未追蹤的檔案」裡了，表示 Git 已經忽略它。',
      '輸入 git add .gitignore notes.txt，再 git commit -m "加入忽略清單和進貨筆記"。就算用 git add .，被忽略的 .env 也不會被加進去。',
    ],
    stuckHint: (s) =>
      anyCommitHas(s, '.env')
        ? '你已經不小心把 .env 存進 Git 的存檔裡了！金鑰一旦提交就會留在歷史紀錄裡，請按「重新開始」，先建立 .gitignore 再 git add 和 git commit。'
        : null,
    setup: () =>
      scripted([
        ...SECOND,
        'echo "芋頭鮮奶 60" >> menu.txt',
        'git commit -am "新增芋頭鮮奶"',
        put('recipes/.env', '# 收銀機金鑰（遊戲裡的假資料）\nPOS_API_KEY=demo-0000-ama-stall\n'),
        put('recipes/notes.txt', '週一：進紅茶葉 2 包\n週四：進黑糖 3 包\n'),
      ]),
    fog: true,
    reveal: [H('recipes')],
    par: 5,
    learned: ['ls -a', '.gitignore', 'git add .'],
    outro: '`.gitignore` 是專案的「不要管清單」：金鑰、密碼、`node_modules` 這類東西都該放進去。記住：金鑰一旦被提交，就算之後刪掉，舊的存檔裡還是看得到——第 3 章會教你怎麼補救。',
    solution: ['ls -a', 'echo ".env" > .gitignore', 'git status', 'git add .gitignore notes.txt', 'git commit -m "加入忽略清單和進貨筆記"'],
    quick: ['ls -a', 'echo ".env" > .gitignore', 'git status', 'git add .', 'git commit -m "加入忽略清單"'],
  },
];

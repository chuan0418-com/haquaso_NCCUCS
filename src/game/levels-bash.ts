/** Bash 路線：變數與引號 → 條件與迴圈 → 函式與參數 → 專家（自動化腳本）。 */
import { HOME } from '../engine/path';
import { H, ev, evSeq, fileNamed, readNamed, shVar, typed, typedAll, varSet, wroteNamed } from './checks';
import type { Level } from './levels';
import { grandmaComputer } from './world';

/** 今天的點單：一行一杯，珍珠奶茶 7 杯 */
export const ORDERS = [
  '珍珠奶茶 大杯 半糖',
  '紅茶拿鐵 中杯 無糖',
  '珍珠奶茶 中杯 全糖',
  '冬瓜檸檬 大杯 少冰',
  '珍珠奶茶 大杯 微糖',
  '珍珠奶茶 中杯 半糖',
  '紅茶拿鐵 大杯 半糖',
  '珍珠奶茶 大杯 無糖',
  '冬瓜檸檬 中杯 去冰',
  '珍珠奶茶 中杯 少糖',
  '紅茶拿鐵 中杯 微糖',
  '珍珠奶茶 大杯 全糖',
].join('\n') + '\n';

const BASH_REVEAL = [HOME, H('stall')];

export const BASH_LEVELS: Level[] = [
  // ───── 第 1 章：變數與引號 ─────
  {
    id: 'bash-1-1',
    stage: 'bash-1',
    title: '會記住東西的盒子',
    story: [
      { who: 'pearl', text: '歡迎來到 Bash 路線！下面黑色的視窗是「終端機」：在輸入框打一行指令，按 Enter，電腦就會照做。' },
      { who: 'pearl', text: '你打的字是交給一個叫 Bash 的程式去讀的。它除了執行指令，還會記東西、做判斷、重複做事——其實就是一個小小的程式語言。' },
      { who: 'grandma', text: '乖孫，攤位招牌每天都要寫上店名和價錢，我老是寫錯字……' },
      { who: 'pearl', text: '那就交給「變數」！變數像貼了名字的盒子：`SHOP=阿嬤珍奶` 會把「阿嬤珍奶」放進叫 `SHOP` 的盒子。要拿出來時，在名字前面加 `$`。' },
    ],
    objectives: [
      { text: '先輸入 `echo 你好`：echo 會把後面的字印出來', check: (s) => ev(s, 'cmd', (e) => e.name === 'echo' && e.code === 0) },
      { text: '用 `SHOP=阿嬤珍奶` 把店名放進變數（等號兩邊不能有空格）', check: (s) => varSet(s, 'SHOP') },
      { text: '用 `echo $SHOP` 把盒子裡的店名拿出來', check: (s) => ev(s, 'expand', (e) => e.name === 'SHOP' && e.value !== '') },
      {
        text: '再存 `PRICE=55`，用 `echo "$SHOP 的珍奶一杯 $PRICE 元"` 印出招牌',
        check: (s) => varSet(s, 'SHOP') && varSet(s, 'PRICE') && typedAll(s, /\$\{?SHOP\b/, /\$\{?PRICE\b/),
      },
    ],
    hints: [
      '輸入 echo 你好 再按 Enter。echo 是「回聲」：你給它什麼字，它就印出什麼。',
      '輸入 SHOP=阿嬤珍奶。等號兩邊不能有空格：寫成 SHOP = 阿嬤珍奶 的話，Bash 會以為 SHOP 是一個指令。變數名稱習慣用大寫英文。',
      '輸入 echo $SHOP。$ 的意思是「打開這個盒子」：Bash 會先把 $SHOP 換成「阿嬤珍奶」，再交給 echo 印出來。',
      '先輸入 PRICE=55，再輸入 echo "$SHOP 的珍奶一杯 $PRICE 元"。整句用雙引號包起來，裡面的 $SHOP 和 $PRICE 都會換成盒子裡的值。',
    ],
    setup: () => grandmaComputer(),
    fog: true,
    reveal: BASH_REVEAL,
    par: 5,
    learned: ['echo', '名稱=值', '$名稱'],
    outro: '變數就是有名字的盒子：`名稱=值` 放進去，`$名稱` 拿出來。Bash 會在執行指令「之前」先把 `$名稱` 換成值，這叫做「變數展開」。右邊的「變數盒子」隨時看得到你存了什麼。',
    solution: ['echo 你好', 'SHOP=阿嬤珍奶', 'echo $SHOP', 'PRICE=55', 'echo "$SHOP 的珍奶一杯 $PRICE 元"'],
    quick: ['echo 你好', 'SHOP=阿嬤珍奶', 'echo $SHOP', 'PRICE=55', 'echo "$SHOP 的珍奶一杯 $PRICE 元"'],
  },
  {
    id: 'bash-1-2',
    stage: 'bash-1',
    title: '單引號和雙引號',
    story: [
      { who: 'grandma', text: '今天的推薦飲料是「珍珠 奶茶」，中間要空一格，招牌上看起來比較大氣。' },
      { who: 'pearl', text: '值裡面有空白，就要用引號包起來：`DRINK="珍珠 奶茶"`。沒有引號的話，Bash 一看到空白，就以為後面的「奶茶」是另一個指令。' },
      { who: 'pearl', text: '引號有兩種：雙引號 `"…"` 裡的 `$變數` 會換成值；單引號 `\'…\'` 裡的字原封不動，連 `$` 也照樣印出來。' },
    ],
    objectives: [
      { text: '用 `DRINK="珍珠 奶茶"` 把有空白的飲料名稱存進變數', check: (s) => /\S\s+\S/.test(shVar(s, 'DRINK') ?? '') },
      { text: "用 `echo '$DRINK'` 看看單引號會印出什麼", check: (s) => typed(s, /echo\s+(-\w+\s+)?'[^']*\$\{?DRINK/) },
      { text: '再用 `echo "$DRINK"` 看看雙引號有什麼不同', check: (s) => typed(s, /echo\s+(-\w+\s+)?"[^"]*\$\{?DRINK/) && ev(s, 'expand', (e) => e.name === 'DRINK' && e.value !== '') },
      {
        text: '用 `echo "今日推薦：$DRINK" > sign.txt` 寫好招牌，再用 `cat sign.txt` 檢查',
        check: (s) => {
          const drink = shVar(s, 'DRINK') ?? '';
          return drink.trim() !== '' && fileNamed(s, 'sign.txt', (t) => t.includes(drink)) !== undefined && evSeq(s, wroteNamed('sign.txt'), readNamed('sign.txt'));
        },
      },
    ],
    hints: [
      '輸入 DRINK="珍珠 奶茶"。如果打成 DRINK=珍珠 奶茶（沒有引號），Bash 會去找一個叫「奶茶」的指令，當然找不到。',
      "輸入 echo '$DRINK'。單引號裡的字一個都不會變，所以印出來就是 $DRINK 這幾個字。",
      '輸入 echo "$DRINK"。雙引號裡的 $DRINK 會換成「珍珠 奶茶」。記法：雙引號比較寬鬆，讓變數進來；單引號比較嚴格，什麼都不換。',
      '輸入 echo "今日推薦：$DRINK" > sign.txt，> 會把 echo 印出來的字寫進 sign.txt（畫面上就不會出現）。再輸入 cat sign.txt 看看檔案內容。',
    ],
    setup: () => grandmaComputer(),
    fog: true,
    reveal: BASH_REVEAL,
    par: 5,
    learned: ['"雙引號"', "'單引號'", '> 檔案'],
    outro: '引號告訴 Bash「這是同一串字」。雙引號：變數會展開、空白會保留；單引號：完全照字面。好習慣：用到變數的地方都加上雙引號，像 `"$DRINK"`，可以避開很多奇怪的錯誤。',
    solution: ['DRINK="珍珠 奶茶"', "echo '$DRINK'", 'echo "$DRINK"', 'echo "今日推薦：$DRINK" > sign.txt', 'cat sign.txt'],
    quick: ['DRINK="珍珠 奶茶"', "echo '$DRINK'", 'echo "$DRINK"', 'echo "今日推薦：$DRINK" > sign.txt', 'cat sign.txt'],
  },
  {
    id: 'bash-1-3',
    stage: 'bash-1',
    title: '成功了嗎？',
    story: [
      { who: 'grandma', text: '開店前要確認材料夠不夠。上次黑糖用完了都不知道，客人等了好久……' },
      { who: 'pearl', text: '每個指令做完，都會偷偷留下一個數字叫「結束狀態」：`0` 代表成功，其他數字代表失敗。`echo $?` 可以看上一個指令的結束狀態。' },
      { who: 'pearl', text: '有了它就能讓指令互相配合：`A && B` 是「A 成功才做 B」，`A || B` 是「A 失敗才做 B」。' },
    ],
    objectives: [
      { text: '用 `cat stall/storage/cups.txt` 看杯子庫存，馬上用 `echo $?` 看結束狀態', check: (s) => ev(s, 'expand', (e) => e.name === '?' && e.value === '0') },
      { text: '用 `cat stall/storage/sugar.txt` 找黑糖（找不到！），再用 `echo $?` 看看失敗的結束狀態', check: (s) => ev(s, 'expand', (e) => e.name === '?' && e.value !== '0') },
      { text: '用 `cd stall && echo 開店囉`：成功走進攤位才喊開店', check: (s) => typed(s, /&&/) && ev(s, 'cd', (e) => e.path === H('stall')) },
      {
        text: '用 `cat storage/sugar.txt || echo 黑糖 >> shopping.txt`：找不到黑糖，就記到購物清單',
        check: (s) => typed(s, /\|\|/) && fileNamed(s, 'shopping.txt', (t) => t.includes('黑糖')) !== undefined,
      },
    ],
    hints: [
      '輸入 cat stall/storage/cups.txt，看到杯子數量後，馬上輸入 echo $?。印出 0 代表上一個指令成功。',
      '輸入 cat stall/storage/sugar.txt，會說「沒有這個檔案」。接著輸入 echo $?，這次是 1：不是 0 就是失敗。$? 只記得「上一個」指令，所以要馬上看。',
      '輸入 cd stall && echo 開店囉。&& 的意思是「而且」：前面成功，才做後面。可以試試 cd nowhere && echo 開店囉，什麼都不會印。',
      '輸入 cat storage/sugar.txt || echo 黑糖 >> shopping.txt。|| 的意思是「不然就」：前面失敗，才做後面。最後用 cat shopping.txt 看看清單。',
    ],
    setup: () => grandmaComputer({ 'stall/storage/tea.txt': '阿薩姆紅茶 2 包\n' }),
    fog: true,
    reveal: BASH_REVEAL,
    par: 6,
    learned: ['$?', '&&', '||'],
    outro: '結束狀態是指令之間的暗號：0 成功、不是 0 就是失敗。`&&` 和 `||` 靠它決定要不要繼續，下一章的 `if` 也是。寫腳本時常見的寫法：`cd 資料夾 || exit`（進不去就停下來，免得在錯的地方亂刪檔案）。',
    solution: ['cat stall/storage/cups.txt', 'echo $?', 'cat stall/storage/sugar.txt', 'echo $?', 'cd stall && echo 開店囉', 'cat storage/sugar.txt || echo 黑糖 >> shopping.txt'],
    quick: ['cat stall/storage/cups.txt', 'echo $?', 'cat stall/storage/sugar.txt', 'cd stall && echo 開店囉', 'cat storage/sugar.txt || echo 黑糖 >> shopping.txt'],
  },
  {
    id: 'bash-1-4',
    stage: 'bash-1',
    title: '讓電腦幫你算帳',
    story: [
      { who: 'grandma', text: '今天賣了幾杯珍珠奶茶？我每天晚上都數到眼花。點單記在 `orders.txt`，一行就是一杯。' },
      { who: 'pearl', text: '`$(指令)` 會把指令印出來的結果「放進來」，例如 `CUPS=$(grep 珍珠奶茶 orders.txt | wc -l)`，杯數就存進 `CUPS` 了。' },
      { who: 'pearl', text: '`$((算式))` 可以算整數，例如 `$((CUPS * 55))`。在兩層括號裡，變數前面的 `$` 可以省略。' },
    ],
    objectives: [
      { text: '用 `cat orders.txt` 看看今天的點單', check: (s) => ev(s, 'read', (e) => e.path === H('stall/orders.txt')) },
      { text: '用 `CUPS=$(grep 珍珠奶茶 orders.txt | wc -l)` 把珍珠奶茶的杯數存進變數', check: (s) => (shVar(s, 'CUPS') ?? '').trim() === '7' },
      {
        text: '用 `echo $((CUPS * 55))` 算出珍珠奶茶的營業額',
        check: (s) => (shVar(s, 'CUPS') ?? '').trim() === '7' && ev(s, 'syntax', (e) => e.kind === 'arith') && typedAll(s, /\(\(/, /CUPS/),
      },
      {
        text: '把結果寫進日報：`echo "今天賣了 $CUPS 杯珍奶，共 $((CUPS * 55)) 元" > report.txt`',
        check: (s) => fileNamed(s, 'report.txt', (t) => t.includes('385')) !== undefined,
      },
    ],
    hints: [
      '輸入 cat orders.txt。每一行是一杯飲料，用眼睛數很累吧？',
      '輸入 CUPS=$(grep 珍珠奶茶 orders.txt | wc -l)。grep 找出含有珍珠奶茶的行，wc -l 數有幾行，$( ) 把結果放進 CUPS。不放心的話用 echo $CUPS 看看，應該是 7。',
      '輸入 echo $((CUPS * 55))。* 是乘號，一杯 55 元。',
      '輸入 echo "今天賣了 $CUPS 杯珍奶，共 $((CUPS * 55)) 元" > report.txt，再用 cat report.txt 檢查。',
    ],
    setup: () => grandmaComputer({ 'stall/orders.txt': ORDERS }, H('stall')),
    fog: true,
    reveal: BASH_REVEAL,
    par: 4,
    learned: ['$(指令)', '$((算式))', '| wc -l'],
    outro: '`$( )` 把指令的輸出變成文字，`$(( ))` 做整數計算。它們和變數一樣，都會在指令執行前先被「展開」。把它們組合起來，電腦就能替你數數、算錢、寫日報——這就是自動化的第一步！',
    solution: ['cat orders.txt', 'CUPS=$(grep 珍珠奶茶 orders.txt | wc -l)', 'echo $((CUPS * 55))', 'echo "今天賣了 $CUPS 杯珍奶，共 $((CUPS * 55)) 元" > report.txt'],
    quick: ['cat orders.txt', 'CUPS=$(grep 珍珠奶茶 orders.txt | wc -l)', 'echo $CUPS', 'echo $((CUPS * 55))', 'echo "今天賣了 $CUPS 杯珍奶，共 $((CUPS * 55)) 元" > report.txt'],
  },
];

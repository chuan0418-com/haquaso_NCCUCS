/** Bash 路線：星符學院・卷軸課（符文匣與引號 → 條件與迴圈 → 函式與腳本 → 自動化塔）。 */
import { join } from '../engine/path';
import { ev, evSeq, fileNamed, readNamed, shVar, typed, typedAll, varSet, wroteNamed } from './checks';
import type { Level } from './levels';
import { STAR_ACADEMY, shellandiaWorld } from './world';

const WORKSHOP = join(STAR_ACADEMY, 'workshop');
const PANTRY = join(WORKSHOP, 'pantry');

/** 星光祭預訂單：共 10 行，月光藥水 6 瓶 */
export const STAR_ORDERS = [
  '月光藥水',
  '星露草茶',
  '月光藥水',
  '月光藥水',
  '微風糖漿',
  '月光藥水',
  '星露草茶',
  '月光藥水',
  '微風糖漿',
  '月光藥水',
].join('\n') + '\n';

function academyWorld(extra: Record<string, string | null> = {}, cwd = WORKSHOP) {
  return shellandiaWorld(
    {
      'workshop/syllabus.txt': '星符學院第一課：變數賦值不要留空白，例如 ITEM=星塵。\n',
      ...extra,
    },
    cwd,
    STAR_ACADEMY,
  );
}

export const BASH_LEVELS: Level[] = [
  {
    id: 'bash-1-1',
    stage: 'bash-1',
    title: '第一個符文匣',
    scene: 'staracademy',
    story: [
      { who: 'elin', text: '歡迎來到星符學院！我是院長艾琳。每次開門都要把一樣的咒語材料重打一遍，不覺得手很酸嗎？' },
      { who: 'cursor', text: '這就是**變數（符文匣）**派上用場的時候！打 `POTION=星露水`，石板就會變出一個貼著 `POTION` 標籤的魔法盒子，把「星露水」裝進去。' },
      { who: 'elin', text: '想拿出來用時，在標籤前面加上魔力記號 `$`，寫成 `$POTION` 就行。切記：**等號兩邊絕對不能加空白**，否則石板會以為你在唸別的咒語！' },
    ],
    objectives: [
      { text: '建立變數 `HERO`，填入你的學徒稱號（例如 `HERO=見習法師`，等號兩邊不能有空格）', check: (s) => varSet(s, 'HERO') },
      { text: '建立變數 `SPELL=火球術`', check: (s) => shVar(s, 'SPELL') === '火球術' },
      {
        text: '用 `echo "$HERO 施放了 $SPELL"` 喚出兩個符文匣裡的內容',
        check: (s) => varSet(s, 'HERO') && shVar(s, 'SPELL') === '火球術' && typedAll(s, /\$\{?HERO\b/, /\$\{?SPELL\b/) && ev(s, 'cmd', (e) => e.name === 'echo' && e.code === 0),
      },
    ],
    hints: [
      '輸入 HERO=見習法師。等號兩邊不能有空格：寫成 HERO = 見習法師 的話，Bash 會以為 HERO 是一個指令。',
      '輸入 SPELL=火球術。看看右邊的「變數盒子」，兩個符文匣都亮起來囉！',
      '輸入 echo "$HERO 施放了 $SPELL"。雙引號裡的 $HERO 和 $SPELL 會在執行前自動換成盒子裡的值。',
    ],
    setup: () => academyWorld(),
    fog: true,
    reveal: [STAR_ACADEMY, WORKSHOP],
    vars: true,
    par: 3,
    learned: ['變數', 'echo'],
    outro: '很好！看右邊的符文匣亮起來了嗎？裝進去的材料可以重複用一百次，想換材料也只要改盒子裡的值，不用把整張卷軸重寫！',
    solution: ['HERO=見習法師', 'SPELL=火球術', 'echo "$HERO 施放了 $SPELL"'],
    quick: ['HERO=見習法師', 'SPELL=火球術', 'echo "$HERO 施放了 $SPELL"'],
  },
  {
    id: 'bash-1-2',
    stage: 'bash-1',
    title: '凍結引號與活字引號',
    scene: 'staracademy',
    story: [
      { who: 'elin', text: '剛剛有位新生想把 `星露草 3 束` 裝進盒子，結果忘了加引號，石板把後面的「3」當成了未知咒語直接卡住。' },
      { who: 'cursor', text: '只要文字裡面有空白，就要用引號把它包成一體！但**單引號 `\'...\'`** 和**雙引號 `"..."`** 個性完全不同喔。' },
      { who: 'elin', text: '單引號是**凍結引號**，裡面的 `$` 會被凍住、照字面印出來；雙引號是**活字引號**，裡面的 `$符文` 照樣能展開！試著做兩張不同效果的標籤吧。' },
    ],
    objectives: [
      { text: '設定 `ITEM="月光藥水"` 與 `PRICE=50`', check: (s) => shVar(s, 'ITEM') === '月光藥水' && shVar(s, 'PRICE') === '50' },
      {
        text: '用雙引號寫進招牌：`echo "$ITEM 每瓶 $PRICE 枚星塵幣" > shop_sign.txt`',
        check: (s) => !!fileNamed(s, 'shop_sign.txt', (c) => c.includes('月光藥水') && c.includes('50') && !c.includes('$PRICE')),
      },
      {
        text: "用單引號保留字面寫進筆記：`echo '價格變數寫法是 $PRICE' > note.txt`",
        check: (s) => !!fileNamed(s, 'note.txt', (c) => c.includes('$PRICE')),
      },
      {
        text: '用 `cat shop_sign.txt` 與 `cat note.txt` 比較兩者差異',
        check: (s) => evSeq(s, wroteNamed('shop_sign.txt'), readNamed('shop_sign.txt')) && evSeq(s, wroteNamed('note.txt'), readNamed('note.txt')),
      },
    ],
    hints: [
      '依序輸入 ITEM="月光藥水" 與 PRICE=50。',
      '想讓變數展開用雙引號：echo "$ITEM 每瓶 $PRICE 枚星塵幣" > shop_sign.txt。',
      "想讓 $PRICE 原封不動保留字面用單引號：echo '價格變數寫法是 $PRICE' > note.txt。",
      '分別輸入 cat shop_sign.txt 和 cat note.txt 看看差別！',
    ],
    setup: () =>
      academyWorld({
        'workshop/label_sample.txt': '活字標籤要印出真實價格；教學招牌要印出字面上的 $PRICE 給新生看。\n',
      }),
    fog: true,
    reveal: [STAR_ACADEMY, WORKSHOP],
    vars: true,
    par: 6,
    learned: ['引號', 'echo', '>'],
    outro: '差別一眼就看懂對吧？記住口訣：**雙引號會展開 `$`，單引號全部凍成純文字**。以後寫卷軸遇到怪結果，九成都是引號選錯了！',
    solution: [
      'ITEM="月光藥水"',
      'PRICE=50',
      'echo "$ITEM 每瓶 $PRICE 枚星塵幣" > shop_sign.txt',
      "echo '價格變數寫法是 $PRICE' > note.txt",
      'cat shop_sign.txt',
      'cat note.txt',
    ],
    quick: [
      'ITEM="月光藥水"',
      'PRICE=50',
      'echo "$ITEM 每瓶 $PRICE 枚星塵幣" > shop_sign.txt',
      "echo '價格變數寫法是 $PRICE' > note.txt",
      'cat shop_sign.txt',
      'cat note.txt',
    ],
  },
  {
    id: 'bash-1-3',
    stage: 'bash-1',
    title: '施法成敗的暗號',
    scene: 'staracademy',
    story: [
      { who: 'elin', text: '學院的自動配藥機昨天炸了——因為上一步找藥材明明失敗了，它還傻傻接著點火！' },
      { who: 'cursor', text: '每唸完一道咒語，石板都會記下結束狀態暗號 **`$?`**：`0` 代表成功，**不是 `0`** 就代表失敗！' },
      { who: 'elin', text: '把暗號串起來就有兩條魔鍊：**順承鍊 `&&`**（前面成功才做後面）與**備援鍊 `||`**（前面失敗才補救）。來修復配藥流程吧！' },
    ],
    objectives: [
      {
        text: '先 `cat pantry/crystal.txt` 再立刻 `echo $?` 看看成功的暗號（0）',
        check: (s) => ev(s, 'expand', (e) => e.name === '?' && e.value === '0'),
      },
      {
        text: '試著 `cat pantry/phoenix_ash.txt` 再立刻 `echo $?` 看看失敗的暗號（非 0）',
        check: (s) => ev(s, 'expand', (e) => e.name === '?' && e.value !== '0' && e.value !== ''),
      },
      {
        text: '用順承鍊 `cd pantry && echo "材料庫開門成功"`：確定進得了倉庫才回報',
        check: (s) => typed(s, /&&/) && ev(s, 'cd', (e) => e.path === PANTRY),
      },
      {
        text: '用備援鍊 `cat phoenix_ash.txt || echo "鳳凰灰" >> missing.txt`：找不到就自動補記缺料',
        check: (s) => typed(s, /\|\|/) && !!fileNamed(s, 'missing.txt', (c) => c.includes('鳳凰灰')),
      },
    ],
    hints: [
      '輸入 cat pantry/crystal.txt，接著立刻輸入 echo $?（右邊變數盒子下方也會亮出 0 成功）。',
      '輸入 cat pantry/phoenix_ash.txt（找不到檔案是正常的），接著立刻輸入 echo $?，應該看到非 0 數字。',
      '輸入 cd pantry && echo "材料庫開門成功"。&& 表示前面成功才執行後面。',
      '輸入 cat phoenix_ash.txt || echo "鳳凰灰" >> missing.txt。|| 表示前面失敗才執行補救。',
    ],
    setup: () =>
      academyWorld({
        'workshop/pantry/crystal.txt': '魔力水晶 4 顆\n',
      }),
    fog: true,
    reveal: [STAR_ACADEMY, WORKSHOP, PANTRY],
    vars: true,
    par: 6,
    learned: ['$?', '&&'],
    outro: '太俐落了！`0` 成功、非 `0` 失敗，這是整個 UNIX 與 Bash 世界共通的暗號。下一章學 `if` 條件結界時，背後靠的也是這個機制！',
    solution: [
      'cat pantry/crystal.txt',
      'echo $?',
      'cat pantry/phoenix_ash.txt',
      'echo $?',
      'cd pantry && echo "材料庫開門成功"',
      'cat phoenix_ash.txt || echo "鳳凰灰" >> missing.txt',
    ],
    quick: [
      'cat pantry/crystal.txt',
      'echo $?',
      'cat pantry/phoenix_ash.txt',
      'cd pantry && echo "材料庫開門成功"',
      'cat phoenix_ash.txt || echo "鳳凰灰" >> missing.txt',
    ],
  },
  {
    id: 'bash-1-4',
    stage: 'bash-1',
    title: '星算術：自動清點藥劑庫存',
    scene: 'staracademy',
    story: [
      { who: 'elin', text: '今晚學院要舉辦星光祭，倉庫的訂單卷軸 `orders.txt` 一行記著一瓶預訂藥水。用眼睛一筆一筆數，數到天亮都算不完！' },
      { who: 'cursor', text: '快祭出**擷果術 `$(指令)`**！它會先把括號裡的咒語跑完，再把結果直接塞進變數裡，例如 `COUNT=$(grep 月光藥水 orders.txt | wc -l)`。' },
      { who: 'cursor', text: '再搭配**星算術 `$((算式))`** 就能直接算整數，像是 `$((COUNT * 50))`——在兩層括號裡，變數前的 `$` 還能省掉呢！' },
    ],
    objectives: [
      { text: '用 `cat orders.txt` 看看星光祭的預訂單', check: (s) => ev(s, 'read', (e) => e.path.endsWith('/orders.txt')) },
      {
        text: '用 `COUNT=$(grep 月光藥水 orders.txt | wc -l)` 把月光藥水的瓶數存進 `COUNT`',
        check: (s) => (shVar(s, 'COUNT') ?? '').trim() === '6' && ev(s, 'syntax', (e) => e.kind === 'subst'),
      },
      {
        text: '用 `echo $((COUNT * 50))` 算出總共需要多少枚星塵幣（每瓶 50 枚）',
        check: (s) => (shVar(s, 'COUNT') ?? '').trim() === '6' && ev(s, 'syntax', (e) => e.kind === 'arith'),
      },
      {
        text: '把結果寫進日報：`echo "今日預訂 $COUNT 瓶月光藥水，共 $((COUNT * 50)) 枚星塵幣" > daily_report.txt`',
        check: (s) => !!fileNamed(s, 'daily_report.txt', (c) => c.includes('6') && c.includes('300')),
      },
    ],
    hints: [
      '輸入 cat orders.txt 看看總共有幾瓶月光藥水。',
      '輸入 COUNT=$(grep 月光藥水 orders.txt | wc -l)。grep 篩出月光藥水，wc -l 數行數，$( ) 把結果存進 COUNT（應為 6）。',
      '輸入 echo $((COUNT * 50))，兩層括號會算出 300。',
      '輸入 echo "今日預訂 $COUNT 瓶月光藥水，共 $((COUNT * 50)) 枚星塵幣" > daily_report.txt，寫完可用 cat daily_report.txt 確認。',
    ],
    setup: () =>
      academyWorld({
        'workshop/orders.txt': STAR_ORDERS,
      }),
    fog: true,
    reveal: [STAR_ACADEMY, WORKSHOP],
    vars: true,
    par: 4,
    learned: ['$( )', '$(( ))', '|'],
    outro: '三百枚星塵幣，分毫不差！把指令結果存進變數、再自己算完寫成報告——恭喜你跨出「自動化」的第一步！',
    solution: [
      'cat orders.txt',
      'COUNT=$(grep 月光藥水 orders.txt | wc -l)',
      'echo $((COUNT * 50))',
      'echo "今日預訂 $COUNT 瓶月光藥水，共 $((COUNT * 50)) 枚星塵幣" > daily_report.txt',
    ],
    quick: [
      'cat orders.txt',
      'COUNT=$(grep 月光藥水 orders.txt | wc -l)',
      'echo $((COUNT * 50))',
      'echo "今日預訂 $COUNT 瓶月光藥水，共 $((COUNT * 50)) 枚星塵幣" > daily_report.txt',
    ],
  },
];

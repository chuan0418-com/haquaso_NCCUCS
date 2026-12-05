/** Bash 路線：星符學院・卷軸課（符文匣與引號 → 條件與迴圈 → 函式與腳本 → 自動化塔）。 */
import { validateYaml } from '../engine/extra-commands';
import { HOME, join } from '../engine/path';
import { ev, evSeq, fileNamed, headFile, readNamed, repo, shVar, typed, typedAll, typedWithText, varSet, wroteNamed } from './checks';
import type { Level } from './levels';
import { STAR_ACADEMY, bilingualDocument, shellandiaWorld } from './world';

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
      'workshop/syllabus.txt': bilingualDocument('星符學院第一課：變數賦值不要留空白，例如 ITEM=星塵。\n', "Star Sigil Academy, lesson one: Leave no spaces around the assignment sign, as in ITEM=Stardust."),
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
      { who: 'elin', text: '第一份作業：做兩個符文匣——`HERO` 裝你的學徒稱號、`SPELL` 裝今天要練的「火球術」，再用回聲術把兩個盒子一起喚出來，唸成一句話！' },
    ],
    objectives: [
      { text: '建立變數 `HERO`，填入你的學徒稱號（例如 `HERO=見習法師`，等號兩邊不能有空格）', clue: '把學徒稱號裝進符文匣', check: (s) => varSet(s, 'HERO') },
      { text: '建立變數 `SPELL=火球術`', clue: '把火球術裝進另一個符文匣', check: (s) => /^(火球術|fireball)$/i.test((shVar(s, 'SPELL') ?? '').trim()) },
      {
        text: '用 `echo "$HERO 施放了 $SPELL"` 喚出兩個符文匣裡的內容',
        clue: '喚出兩個符文匣唸成一句話',
        check: (s) => varSet(s, 'HERO') && /^(火球術|fireball)$/i.test((shVar(s, 'SPELL') ?? '').trim()) && typedAll(s, /\$\{?HERO\b/, /\$\{?SPELL\b/) && ev(s, 'cmd', (e) => e.name === 'echo' && e.code === 0),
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
      { who: 'elin', text: '單引號是**凍結引號**，裡面的 `$` 會被凍住、照字面印出來；雙引號是**活字引號**，裡面的 `$符文` 照樣能展開！' },
      { who: 'elin', text: '藥舖要上架「月光藥水」，一瓶 50 枚星塵幣：先把品名裝進 `ITEM`、價格裝進 `PRICE`。再做兩張標籤——給客人看的招牌 `shop_sign.txt` 要印出真正的品名和價格；給新生的教學筆記 `note.txt` 要原封不動寫出 `$PRICE` 這幾個字。寫好後兩張都讀一遍比比看！' },
    ],
    objectives: [
      { text: '設定 `ITEM="月光藥水"` 與 `PRICE=50`', clue: '把藥水品名和價格裝進符文匣', check: (s) => /^(月光藥水|moonlight\s*potion)$/i.test((shVar(s, 'ITEM') ?? '').trim()) && shVar(s, 'PRICE') === '50' },
      {
        text: '用雙引號寫進招牌：`echo "$ITEM 每瓶 $PRICE 枚星塵幣" > shop_sign.txt`',
        clue: '做好印出真實價格的招牌',
        check: (s) => !!fileNamed(s, 'shop_sign.txt', (c) => /月光藥水|moonlight\s*potion/i.test(c) && c.includes('50') && !c.includes('$PRICE')),
      },
      {
        text: "用單引號保留字面寫進筆記：`echo '價格變數寫法是 $PRICE' > note.txt`",
        clue: '寫好保留符文原樣的筆記',
        check: (s) => !!fileNamed(s, 'note.txt', (c) => c.includes('$PRICE')),
      },
      {
        text: '用 `cat shop_sign.txt` 與 `cat note.txt` 比較兩者差異',
        clue: '讀一讀兩張標籤比較差異',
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
      { who: 'cursor', text: '每唸完一道咒語，石板都會記下結束狀態暗號 **`$?`**：`0` 代表成功，**不是 `0`** 就代表失敗！用回聲術把它唸出來就看得到。' },
      { who: 'elin', text: '先做實驗：讀一份材料倉庫裡真的有的魔力水晶紀錄，立刻查暗號；再故意讀一份根本不存在的鳳凰灰紀錄，也立刻查暗號。' },
      { who: 'elin', text: '把暗號串起來就有兩條魔鍊：**順承鍊 `&&`**（前面成功才做後面）與**備援鍊 `||`**（前面失敗才補救）。用順承鍊確認走得進材料倉庫才回報開門成功；再用備援鍊，讀不到鳳凰灰時自動把「鳳凰灰」補記進缺料單 `missing.txt`！' },
    ],
    objectives: [
      {
        text: '先 `cat pantry/crystal.txt` 再立刻 `echo $?` 看看成功的暗號（0）',
        clue: '查看施法成功時的暗號',
        check: (s) => ev(s, 'expand', (e) => e.name === '?' && e.value === '0'),
      },
      {
        text: '試著 `cat pantry/phoenix_ash.txt` 再立刻 `echo $?` 看看失敗的暗號（非 0）',
        clue: '查看施法失敗時的暗號',
        check: (s) => ev(s, 'expand', (e) => e.name === '?' && e.value !== '0' && e.value !== ''),
      },
      {
        text: '用順承鍊 `cd pantry && echo "材料庫開門成功"`：確定進得了倉庫才回報',
        clue: '確定進得了倉庫才回報',
        check: (s) => typed(s, /&&/) && ev(s, 'cd', (e) => e.path === PANTRY),
      },
      {
        text: '用備援鍊 `cat phoenix_ash.txt || echo "鳳凰灰" >> missing.txt`：找不到就自動補記缺料',
        clue: '找不到鳳凰灰就自動補記',
        check: (s) => typed(s, /\|\|/) && !!fileNamed(s, 'missing.txt', (c) => /鳳凰灰|phoenix[\s_]*ash/i.test(c)),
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
        'workshop/pantry/crystal.txt': bilingualDocument('魔力水晶 4 顆\n', "Mana crystals: 4."),
      }),
    fog: true,
    reveal: [STAR_ACADEMY, WORKSHOP, PANTRY],
    vars: true,
    par: 8, // && 和 || 串起來的每一段各算一個指令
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
      { who: 'elin', text: '今晚學院要舉辦星光祭，倉庫的訂單卷軸一行記著一瓶預訂藥水。用眼睛一筆一筆數，數到天亮都算不完！' },
      { who: 'cursor', text: '快祭出**擷果術 `$(指令)`**！它會先把括號裡的咒語跑完，再把結果直接裝進變數，例如 `FILES=$(ls)`。想數「有幾行含某個字」，可以用尋跡術接點數術：`grep 關鍵字 檔名 | wc -l`。' },
      { who: 'cursor', text: '再搭配**星算術 `$((算式))`** 就能直接算整數，像 `$((3 + 4))`；在兩層括號裡，變數前的 `$` 還能省掉呢！' },
      { who: 'elin', text: '先看看訂單，把「月光藥水」的瓶數存進符文匣 `COUNT`，算出總共要多少星塵幣（每瓶 50 枚），最後把瓶數和總金額都寫進日報 `daily_report.txt`！' },
    ],
    objectives: [
      { text: '用 `cat orders.txt` 看看星光祭的預訂單', clue: '看看星光祭的預訂單', check: (s) => ev(s, 'read', (e) => e.path.endsWith('/orders.txt')) },
      {
        text: '用 `COUNT=$(grep 月光藥水 orders.txt | wc -l)` 把月光藥水的瓶數存進 `COUNT`',
        clue: '把月光藥水瓶數存進符文匣',
        check: (s) => (shVar(s, 'COUNT') ?? '').trim() === '6' && ev(s, 'syntax', (e) => e.kind === 'subst'),
      },
      {
        text: '用 `echo $((COUNT * 50))` 算出總共需要多少枚星塵幣（每瓶 50 枚）',
        clue: '算出總共要多少星塵幣',
        check: (s) => (shVar(s, 'COUNT') ?? '').trim() === '6' && ev(s, 'syntax', (e) => e.kind === 'arith'),
      },
      {
        text: '把結果寫進日報：`echo "今日預訂 $COUNT 瓶月光藥水，共 $((COUNT * 50)) 枚星塵幣" > daily_report.txt`',
        clue: '把瓶數和總金額寫進日報',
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
  {
    id: 'bash-2-1',
    stage: 'bash-2',
    title: '第一道條件結界',
    scene: 'staracademy',
    story: [
      { who: 'elin', text: '學徒，光用 `&&` 和 `||` 只能串簡短動作；碰到比較長的判斷邏輯，就要築起真正的**條件結界**：`if 條件; then 咒語; else 咒語; fi`！' },
      { who: 'cursor', text: '中括號 `[ -f 檔名 ]`（其實就是 `test` 指令的簡寫）可以檢查某份卷軸存不存在！中括號**裡面左右兩側都要留一個空白**，收尾記號則是把 `if` 倒過來寫的 **`fi`**。' },
      { who: 'elin', text: '操場門口要驗通行證：先用中括號單獨測一次通行證在不在（在的話接著報一聲），再築一道完整結界——通行證在就印「歡迎入場」，不在就印「請先補辦」。' },
      { who: 'elin', text: '還有貴賓區！貴賓證叫 `vip_pass.txt`，也用結界判斷一次：有證就把「貴賓入場」寫進 `check_result.txt`，沒有就寫「無貴賓證」。' },
    ],
    objectives: [
      { text: '用 `[ -f pass.txt ] && echo "找到通行證"` 單獨測試檔案存在檢查', clue: '單獨測試通行證在不在', check: (s) => typed(s, /\[[^\]]*-f\s+pass\.txt\s*\]/) },
      { text: '寫一道完整的 `if ... else ... fi` 判斷 `pass.txt`，存在印「歡迎入場」、否則印「請先補辦」', clue: '築起判斷通行證的完整結界', check: (s) => typedWithText(s, [/\bif\b/], [/歡迎入場|welcome/i, /請先補辦|renew|apply|denied|pass/i]) },
      { text: '再用 `if` 判斷不存在的 `vip_pass.txt`，讓 `else` 分支把「無貴賓證」寫進 `check_result.txt`', clue: '查驗貴賓證並寫下結果', check: (s) => typed(s, /vip_pass\.txt/) && !!fileNamed(s, 'check_result.txt', (c) => /無貴賓證|no\s*vip|denied|invalid/i.test(c)) },
    ],
    hints: [
      '輸入 [ -f pass.txt ] && echo "找到通行證"。中括號裡面左右都要留空白。',
      '輸入 if [ -f pass.txt ]; then echo "歡迎入場"; else echo "請先補辦"; fi。',
      '輸入 if [ -f vip_pass.txt ]; then echo "貴賓入場" > check_result.txt; else echo "無貴賓證" > check_result.txt; fi。',
    ],
    setup: () => academyWorld({ 'courtyard/pass.txt': bilingualDocument('星符學院操場通行證 #108\n', "Star Sigil Academy courtyard pass #108.") }, join(STAR_ACADEMY, 'courtyard')),
    fog: true,
    reveal: [STAR_ACADEMY, join(STAR_ACADEMY, 'courtyard')],
    vars: true,
    par: 4, // && 串起來的每一段各算一個指令
    learned: ['if', 'else', 'fi', '[ -f ]'],
    outro: '穩穩當當！記住兩件新手最常忘的事：`[ ]` 裡面兩側留空白、結尾用 `fi` 關門，條件結界永遠不會漏氣！',
    solution: [
      '[ -f pass.txt ] && echo "找到通行證"',
      'if [ -f pass.txt ]; then echo "歡迎入場"; else echo "請先補辦"; fi',
      'if [ -f vip_pass.txt ]; then echo "貴賓入場" > check_result.txt; else echo "無貴賓證" > check_result.txt; fi',
    ],
    quick: [
      '[ -f pass.txt ] && echo "找到通行證"',
      'if [ -f pass.txt ]; then echo "歡迎入場"; else echo "請先補辦"; fi',
      'if [ -f vip_pass.txt ]; then echo "貴賓入場" > check_result.txt; else echo "無貴賓證" > check_result.txt; fi',
    ],
  },
  {
    id: 'bash-2-2',
    stage: 'bash-2',
    title: '多重結界與魔力分級',
    scene: 'staracademy',
    story: [
      { who: 'elin', text: '操場上的魔力水晶有三種狀態：魔力大於等於 80 是「充沛」、50 到 79 是「普通」、低於 50 就要喊「警報」！' },
      { who: 'cursor', text: '超過兩種情況時，在 `if` 和 `else` 中間加上 **`elif`**（else if 的縮寫）就能一路分流下去！' },
      { who: 'cursor', text: '小心小陷阱：在 `[ ]` 裡比較數字大小**不能用 `>` 或 `<`**（那會變成導向寫檔！），要用英文縮寫：`-ge` 大於等於、`-gt` 大於、`-lt` 小於、`-eq` 等於。' },
      { who: 'elin', text: '水晶現在只剩 35 點魔力：先把它裝進符文匣 `MANA`，用多重結界判斷後把等級寫進 `mana_status.txt`。接著把水晶充到 90 點再判斷一次，狀態卷軸最後應該顯示「充沛」！' },
    ],
    objectives: [
      { text: '設定變數 `MANA=35`', clue: '記下水晶目前的魔力值', check: (s) => typed(s, /MANA=35\b/) },
      { text: '寫一道 `if`／`elif`／`else` 多重結界，用 `-ge 80` 與 `-ge 50` 分級，把結果寫進 `mana_status.txt`', clue: '築起分級的多重結界', check: (s) => typedAll(s, /\bif\b/, /\belif\b/, /-ge\s+80/, /-ge\s+50/) },
      { text: '把 `MANA` 改設為 `90`，再跑一次同樣的多重結界', clue: '把水晶魔力充到九十點', check: (s) => typed(s, /MANA=90\b/) },
      { text: '最終 `mana_status.txt` 的內容是「充沛」', clue: '讓狀態卷軸顯示充沛', check: (s) => !!fileNamed(s, 'mana_status.txt', (c) => /充沛|abundant|full|high/i.test(c)), live: true },
    ],
    hints: [
      '輸入 MANA=35。',
      '輸入 if [ $MANA -ge 80 ]; then echo "充沛" > mana_status.txt; elif [ $MANA -ge 50 ]; then echo "普通" > mana_status.txt; else echo "警報" > mana_status.txt; fi。',
      '輸入 MANA=90，把魔力改高。',
      '再跑一次同一道多重結界，mana_status.txt 就會變成「充沛」。',
    ],
    setup: () => academyWorld({ 'courtyard/mana_rules.txt': '>=80: 充沛 | >=50: 普通 | <50: 警報\n' }, join(STAR_ACADEMY, 'courtyard')),
    fog: true,
    reveal: [STAR_ACADEMY, join(STAR_ACADEMY, 'courtyard')],
    vars: true,
    par: 4,
    learned: ['elif', '-ge', '-lt', '-eq'],
    outro: '完美分級！以後只要看到 `-gt`（greater than）、`-ge`（greater or equal）、`-lt`（less than），馬上就知道是在比數字啦！',
    solution: [
      'MANA=35',
      'if [ $MANA -ge 80 ]; then echo "充沛" > mana_status.txt; elif [ $MANA -ge 50 ]; then echo "普通" > mana_status.txt; else echo "警報" > mana_status.txt; fi',
      'MANA=90',
      'if [ $MANA -ge 80 ]; then echo "充沛" > mana_status.txt; elif [ $MANA -ge 50 ]; then echo "普通" > mana_status.txt; else echo "警報" > mana_status.txt; fi',
    ],
    quick: [
      'MANA=35',
      'if [ $MANA -ge 80 ]; then echo "充沛" > mana_status.txt; elif [ $MANA -ge 50 ]; then echo "普通" > mana_status.txt; else echo "警報" > mana_status.txt; fi',
      'MANA=90',
      'if [ $MANA -ge 80 ]; then echo "充沛" > mana_status.txt; elif [ $MANA -ge 50 ]; then echo "普通" > mana_status.txt; else echo "警報" > mana_status.txt; fi',
    ],
  },
  {
    id: 'bash-2-3',
    stage: 'bash-2',
    title: '批次蓋印的迴圈詠唱',
    scene: 'staracademy',
    story: [
      { who: 'elin', text: '操場桌上堆了五份待審核的魔導論文（副檔名都是 `.scroll`），每一份尾巴都要補蓋一行「已通過星符檢核」——別告訴我你想手動續寫五次！' },
      { who: 'cursor', text: '這時候就唸**迴圈詠唱 `for`**！格式是 `for 變數 in 清單; do 咒語; done`，清單裡的每一項會輪流裝進變數，對每一份各施法一次；清單可以用萬用符文 `*` 一次抓出同類檔名。' },
      { who: 'elin', text: '先清點桌上的論文確認五份都在，再用迴圈一口氣蓋完章（記得是接在尾巴的續寫，別把論文蓋掉！），最後抽查看看每份都蓋到了沒。' },
    ],
    objectives: [
      { text: '用 `ls` 確認五份 `.scroll` 論文都在桌上', clue: '清點桌上的五份論文', check: (s) => ev(s, 'cmd', (e) => e.name === 'ls' && e.code === 0) },
      { text: '用 `for f in *.scroll; do echo "【已通過星符檢核】" >> "$f"; done` 一口氣替全部五份論文蓋章', clue: '用迴圈替五份論文蓋章', check: (s) => typed(s, /for\s+\w+\s+in\s+\*\.scroll/) && ['fire', 'wind', 'water', 'earth', 'star'].every((n) => !!fileNamed(s, `${n}.scroll`, (c) => /已通過星符檢核|passed|verified|approved/i.test(c))) },
      {
        text: '用 `grep 已通過 *.scroll`（或 `cat star.scroll`）驗證每一份尾巴都蓋上印章',
        clue: '抽查論文尾巴的印章',
        check: (s) =>
          typed(s, /grep[^\n]*(已通過|passed|verified|approved)/i) ||
          typed(s, /\b(cat|tail)\b[^\n]*\.scroll/) ||
          ev(s, 'read', (e) => e.path.endsWith('.scroll')),
      },
    ],
    hints: [
      '輸入 ls，確認 fire、wind、water、earth、star 五份 .scroll 都在。',
      '輸入 for f in *.scroll; do echo "【已通過星符檢核】" >> "$f"; done。注意是兩個 >>，用一個 > 會把論文原文蓋掉！',
      '輸入 grep 已通過 *.scroll，看看每一份是否都出現核可文字。',
    ],
    setup: () =>
      academyWorld(
        {
          'courtyard/essays/fire.scroll': bilingualDocument('火焰咒語基礎筆記\n', "Notes on basic flame spells."),
          'courtyard/essays/wind.scroll': bilingualDocument('微風漂浮術研究\n', "A study of levitation on a breeze."),
          'courtyard/essays/water.scroll': bilingualDocument('清泉淨化法陣\n', "A ward for purifying spring water."),
          'courtyard/essays/earth.scroll': bilingualDocument('岩石護盾初探\n', "An introduction to stone shields."),
          'courtyard/essays/star.scroll': bilingualDocument('星光定位原理\n', "Finding your bearings by starlight."),
        },
        join(join(STAR_ACADEMY, 'courtyard'), 'essays'),
      ),
    fog: true,
    reveal: [STAR_ACADEMY, join(STAR_ACADEMY, 'courtyard'), join(join(STAR_ACADEMY, 'courtyard'), 'essays')],
    vars: true,
    par: 3,
    learned: ['for', 'do', 'done', '*.scroll'],
    outro: '唰唰唰五份一次蓋完！這就是為什麼大魔導師從來不加班——重複的事全交給 `for` 迴圈！',
    solution: ['ls', 'for f in *.scroll; do echo "【已通過星符檢核】" >> "$f"; done', 'grep 已通過 *.scroll'],
    quick: ['ls', 'for f in *.scroll; do echo "【已通過星符檢核】" >> "$f"; done', 'grep 已通過 *.scroll'],
  },
  {
    id: 'bash-2-4',
    stage: 'bash-2',
    title: '倒數點火與逐行檢視',
    scene: 'staracademy',
    story: [
      { who: 'elin', text: '`for` 適合「已知清單有幾個」；但如果只知道「某個條件還成立時就繼續跑」，就要用**守望詠唱 `while`**：`while [ 條件 ]; do 咒語; done`！' },
      { who: 'cursor', text: '點亮星光塔要從 3 倒數到 1：先把計數器 `N` 設成 3，條件寫「`$N` 大於 0」（`-gt`），每圈把數字續寫進倒數卷軸 `countdown.txt`，再用 `N=$((N - 1))` 減一——忘了減一就會變成停不下來的無窮迴圈喔！' },
      { who: 'elin', text: '倒數完在卷軸最後補一行「點火成功！」。接著用 `while read 變數; do 咒語; done < 檔名` 逐行讀完操場上的法師點名冊，替每位法師喊一聲報到吧！' },
    ],
    objectives: [
      { text: '設定 `N=3`，用 `while [ $N -gt 0 ]` 把 `3`、`2`、`1` 依序寫入 `countdown.txt`，每次減 1', clue: '從三倒數到一寫進卷軸', check: (s) => typedAll(s, /\bwhile\b/, /-gt\s+0/) && !!fileNamed(s, 'countdown.txt', (c) => /3\n2\n1/.test(c)) },
      { text: '用 `echo "點火成功！" >> countdown.txt` 標記完成倒數', clue: '在倒數卷軸補上點火成功', check: (s) => !!fileNamed(s, 'countdown.txt', (c) => /點火成功|ignition|ignited|launch/i.test(c)) },
      { text: '用 `while read name; do echo "報到：$name"; done < mancers.txt` 逐行點名所有法師', clue: '逐行點名所有法師', check: (s) => typed(s, /while\s+read\s+\w+[\s\S]*mancers\.txt/) },
    ],
    hints: [
      '輸入 N=3，再用 while [ $N -gt 0 ]; do echo $N >> countdown.txt; N=$((N - 1)); done。',
      '輸入 echo "點火成功！" >> countdown.txt。',
      '輸入 while read name; do echo "報到：$name"; done < mancers.txt。',
    ],
    setup: () =>
      academyWorld(
        {
          'courtyard/mancers.txt': '學徒小澄\n學徒小楓\n學徒小嵐\n',
        },
        join(STAR_ACADEMY, 'courtyard'),
      ),
    fog: true,
    reveal: [STAR_ACADEMY, join(STAR_ACADEMY, 'courtyard')],
    vars: true,
    par: 4,
    learned: ['while', 'while read', '<'],
    outro: '3、2、1、點火成功！你已經完整掌握流程控制的四大法寶：`if`、`elif`、`for`、`while`。下一章，我們要把零散的咒語正式封裝成你自己的「魔法卷軸（`.sh`）」！',
    solution: [
      'N=3',
      'while [ $N -gt 0 ]; do echo $N >> countdown.txt; N=$((N - 1)); done',
      'echo "點火成功！" >> countdown.txt',
      'while read name; do echo "報到：$name"; done < mancers.txt',
    ],
    quick: [
      'N=3',
      'while [ $N -gt 0 ]; do echo $N >> countdown.txt; N=$((N - 1)); done',
      'echo "點火成功！" >> countdown.txt',
      'while read name; do echo "報到：$name"; done < mancers.txt',
    ],
  },
  // ───── 第 3 章：自創咒語與封印卷軸 ─────
  {
    id: 'bash-3-1',
    stage: 'bash-3',
    title: '發明你的第一道自創咒語',
    scene: 'staracademy',
    story: [
      { who: 'elin', text: '如果同一段咒語要在不同地方反覆呼叫，只是每次換不同藥草名稱，那就把它打包成一道**自創咒語（函式 Function）**！' },
      { who: 'cursor', text: '寫法是 `名字() { 咒語; }`，花括號內側要留空白、最後一道咒語後面要加分號。裡面的 **`$1`** 是傳進來的第一個材料、**`$2`** 是第二個，**`$#`** 則告訴你一共傳了幾個！房間裡也有一份函式範例可以參考。' },
      { who: 'elin', text: '替學院設計一道叫 `brew` 的配藥咒語：第一個材料是藥水名稱、第二個是數量，唸出「正在調配 數量 瓶 藥水名稱」。先隨便配一次試試，再配 5 瓶「星露草茶」，把結果存進配藥紀錄 `brew_log.txt`！' },
    ],
    objectives: [
      { text: '定義函式 `brew`，印出 `正在調配 $2 瓶 $1`', clue: '創造配藥用的自創咒語', check: (s) => !!s.world.sh?.funcs.brew },
      { text: '以兩個參數呼叫 `brew`（例如 `brew 月光藥水 3`）', clue: '帶著兩樣材料試唸一次', check: (s) => ev(s, 'call', (e) => e.name === 'brew' && e.args.length >= 2) },
      { text: '呼叫 `brew 星露草茶 5 > brew_log.txt`，把結果存進紀錄檔', clue: '把星露草茶的配方存進紀錄', check: (s) => !!fileNamed(s, 'brew_log.txt', (c) => c.includes('5') && /星露草茶|stardew|star\s*dew|tea/i.test(c)) },
    ],
    hints: [
      '注意花括號內側要留空白、結尾指令要加分號：brew() { echo "正在調配 $2 瓶 $1"; }',
      '定義好後直接輸入 brew 月光藥水 3 試跑看看！',
      '再輸入 brew 星露草茶 5 > brew_log.txt 把輸出寫進紀錄檔。',
    ],
    setup: () =>
      academyWorld(
        {
          'scrollroom/func_guide.txt': '函式範例：greet() { echo "早安，$1！"; }\n',
        },
        join(STAR_ACADEMY, 'scrollroom'),
      ),
    fog: true,
    reveal: [STAR_ACADEMY, join(STAR_ACADEMY, 'scrollroom')],
    vars: true,
    par: 3,
    learned: ['func() { ... }', '$1', '$2'],
    outro: '太俐落了！以後長長的腳本只要拆成幾個語意清楚的函式，讀起來就像看食譜一樣輕鬆！',
    solution: ['brew() { echo "正在調配 $2 瓶 $1"; }', 'brew 月光藥水 3', 'brew 星露草茶 5 > brew_log.txt'],
    quick: ['brew() { echo "正在調配 $2 瓶 $1"; }', 'brew 月光藥水 3', 'brew 星露草茶 5 > brew_log.txt'],
  },
  {
    id: 'bash-3-2',
    stage: 'bash-3',
    title: '封裝第一份 .sh 卷軸',
    scene: 'staracademy',
    story: [
      { who: 'elin', text: '在終端機直接打的函式，一關掉視窗就散了。想讓咒語永久保存、還能隨時一鍵施放，就要寫進 **`.sh` 魔法卷軸**！' },
      { who: 'cursor', text: '每份正規卷軸的第一行都要刻上啟動印 **`#!/bin/bash`**（叫 Shebang），告訴王國「請用 Bash 來詠讀我」！多行內容可以用 `edit 檔名` 打開內建編輯器，或用 `cat << \'EOF\' > 檔名` 一次寫好多行（最後一行打 `EOF` 結束）。' },
      { who: 'cursor', text: '卷軸寫好還不能直接用：先用解封術 `chmod` 替它加上執行權限 `x`，再用「`./卷軸名`」啟動；後面空一格就能傳材料進去，卷軸裡用 `$1` 接住。' },
      { who: 'elin', text: '作業：寫一份召喚卷軸 `summon.sh`，唸出「歡迎 名字 踏入星符學院！」（名字用 `$1` 接）。解封後先試召喚一次，再召喚「冒險者」，把歡迎詞存成歡迎卷 `welcome.txt`！' },
    ],
    objectives: [
      {
        text: '建立 `summon.sh`，首行為 `#!/bin/bash` 並使用 `$1` 印出 `歡迎 $1 踏入星符學院！`',
        clue: '寫好刻有啟動印的召喚卷軸',
        check: (s) => !!fileNamed(s, 'summon.sh', (c) => c.trimStart().startsWith('#!/bin/bash') && c.includes('$1')),
        live: true,
      },
      { text: '用 `chmod +x summon.sh` 解開執行封印', clue: '解開召喚卷軸的執行封印', check: (s) => s.world.fs.can(join(STAR_ACADEMY, 'scrollroom/summon.sh'), 'x') },
      { text: '用 `./summon.sh` 執行卷軸，並把 `./summon.sh 冒險者 > welcome.txt` 存成歡迎卷', clue: '召喚冒險者並存下歡迎卷', check: (s) => ev(s, 'script', (e) => e.via === 'exec' && e.code === 0 && e.path.endsWith('/summon.sh')) && !!fileNamed(s, 'welcome.txt', (c) => c.includes('歡迎 冒險者 踏入星符學院') || (/welcome/i.test(c) && /adventurer/i.test(c))) },
    ],
    hints: [
      "用單引號 'EOF' 才不會讓 $1 在寫檔時提前被展開：cat << 'EOF' > summon.sh，接著輸入 #!/bin/bash 與 echo \"歡迎 $1 踏入星符學院！\"，最後一行打 EOF。",
      '輸入 chmod +x summon.sh 加上執行權限。',
      '輸入 ./summon.sh 游標 測試，再輸入 ./summon.sh 冒險者 > welcome.txt！',
    ],
    setup: () => academyWorld({ 'scrollroom/': null }, join(STAR_ACADEMY, 'scrollroom')),
    fog: true,
    reveal: [STAR_ACADEMY, join(STAR_ACADEMY, 'scrollroom')],
    vars: true,
    par: 4,
    learned: ['#!/bin/bash', 'chmod +x', './script.sh'],
    outro: '恭喜誕生你的第一支可執行 Bash 腳本！從此刻起，你不再只是打指令的使用者，而是會打造工具的「卷軸工匠」！',
    solution: [
      "cat << 'EOF' > summon.sh\n#!/bin/bash\necho \"歡迎 $1 踏入星符學院！\"\nEOF",
      'chmod +x summon.sh',
      './summon.sh 游標',
      './summon.sh 冒險者 > welcome.txt',
    ],
    quick: ['chmod +x summon.sh', './summon.sh 游標', './summon.sh 冒險者 > welcome.txt', 'edit summon.sh'],
  },
  {
    id: 'bash-3-3',
    stage: 'bash-3',
    title: '有禮貌的錯誤回報：防呆與 exit',
    scene: 'staracademy',
    story: [
      { who: 'elin', text: '剛剛有位新生呼叫召喚卷軸卻忘記填名字，結果卷軸傻傻印出「歡迎  踏入星符學院！」，看起來超尷尬！' },
      { who: 'cursor', text: '成熟的卷軸都會在開頭做防呆：用 `[ -z "$1" ]`（`-z` 代表字串是空的）檢查有沒有漏填，漏填就印出用法提示，並用 **`exit 1`** 帶著失敗暗號提前退場！' },
      { who: 'elin', text: '正常跑完則是 **`exit 0`**。這樣別的卷軸用 `&&` 或 `||` 呼叫你時，才能準確知道它有沒有成功！' },
      { who: 'elin', text: '寫一份有防呆的召喚卷軸 `safe_summon.sh`：漏填名字就提醒用法並以失敗退場，有填就唸「召喚成功：名字」並以成功退場。記得解封，然後分別試試「不填名字」和「填上艾琳」，每次跑完都立刻查一下暗號 `$?`！' },
    ],
    objectives: [
      {
        text: '撰寫 `safe_summon.sh`（檢查 `[ -z "$1" ]`，漏填回傳 `exit 1`，有填印出 `召喚成功：$1` 並 `exit 0`）並 `chmod +x`',
        clue: '寫好會防呆的召喚卷軸',
        check: (s) => {
          const p = join(STAR_ACADEMY, 'scrollroom/safe_summon.sh');
          const c = s.world.fs.read(p) ?? '';
          return s.world.fs.can(p, 'x') && c.includes('-z') && c.includes('exit 1');
        },
        live: true,
      },
      { text: '不帶參數執行 `./safe_summon.sh`（取得非 0 狀態碼）並用 `echo $?` 檢查', clue: '不填名字試召喚並查暗號', check: (s) => evSeq(s, (e) => e.type === 'script' && e.path.endsWith('/safe_summon.sh') && e.code !== 0, (e) => e.type === 'expand' && e.name === '?') },
      { text: '帶參數執行 `./safe_summon.sh 艾琳`（回傳 0）並用 `echo $?` 檢查', clue: '填上名字召喚並查暗號', check: (s) => evSeq(s, (e) => e.type === 'script' && e.path.endsWith('/safe_summon.sh') && e.code === 0, (e) => e.type === 'expand' && e.name === '?') },
    ],
    hints: [
      "用 cat << 'EOF' > safe_summon.sh 寫入：開頭 #!/bin/bash，接 if [ -z \"$1\" ]; then echo \"用法：./safe_summon.sh <名字>\"; exit 1; fi，再 echo \"召喚成功：$1\" 與 exit 0，最後別忘了 chmod +x safe_summon.sh。",
      '先不帶參數打 ./safe_summon.sh，再打 echo $? 會看到 1。',
      '接著打 ./safe_summon.sh 艾琳，再打 echo $? 會看到 0！',
    ],
    setup: () => academyWorld({ 'scrollroom/': null }, join(STAR_ACADEMY, 'scrollroom')),
    fog: true,
    reveal: [STAR_ACADEMY, join(STAR_ACADEMY, 'scrollroom')],
    vars: true,
    par: 6,
    learned: ['[ -z "$1" ]', 'exit 0', 'exit 1'],
    outro: '漏填立刻友善提醒加 `exit 1`，填對順順跑完回傳 `0`——你的卷軸已經很有專業工具的架式囉！',
    solution: [
      "cat << 'EOF' > safe_summon.sh\n#!/bin/bash\nif [ -z \"$1\" ]; then\n  echo \"用法：./safe_summon.sh <名字>\"\n  exit 1\nfi\necho \"召喚成功：$1\"\nexit 0\nEOF",
      'chmod +x safe_summon.sh',
      './safe_summon.sh',
      'echo $?',
      './safe_summon.sh 艾琳',
      'echo $?',
    ],
    quick: ['chmod +x safe_summon.sh', './safe_summon.sh', 'echo $?', './safe_summon.sh 艾琳', 'edit safe_summon.sh'],
  },
  // ───── 第 4 章：自動化塔與法陣設定 ─────
  {
    id: 'bash-4-1',
    stage: 'bash-4',
    title: '安全護盾與一鍵備份卷軸',
    scene: 'staracademy',
    story: [
      { who: 'elin', text: '真實的自動化卷軸最怕「中間某一步壞掉，後面還硬著頭皮繼續跑，最後把資料夾搞砸」！' },
      { who: 'cursor', text: '所以正式卷軸開頭常加上護盾 **`set -e`**（只要有任何一行失敗，整張卷軸立刻停住！），再搭配預設值寫法 **`${1:-backup}`**（沒傳材料進來，就自動用 `backup`）！' },
      { who: 'elin', text: '替自動化高塔寫一支備份卷軸 `backup_scrolls.sh`：備份資料夾的名字由第一個材料決定（沒給就用 `backup`），用連築術 `mkdir -p` 建好它，再用 `for` 把高塔裡所有 `.conf` 設定檔通通拓印進去。' },
      { who: 'elin', text: '解封後先不帶材料跑一次，確認備份進了 `backup`；再帶上 `safe_copy` 跑一次，確認另一份備份也到位！' },
    ],
    objectives: [
      {
        text: '建立可執行的 `backup_scrolls.sh`，包含 `set -e` 與預設值 `${1:-backup}`',
        clue: '寫好裝上護盾的備份卷軸',
        check: (s) => {
          const p = join(STAR_ACADEMY, 'spire/backup_scrolls.sh');
          const c = s.world.fs.read(p) ?? '';
          return s.world.fs.can(p, 'x') && c.includes('set -e') && c.includes(':-backup');
        },
        live: true,
      },
      {
        text: '不傳參數執行 `./backup_scrolls.sh`，將三份 `.conf` 備份至預設的 `backup/`',
        clue: '不帶材料完成預設備份',
        check: (s) => ['tower.conf', 'gate.conf', 'bell.conf'].every((f) => s.world.fs.isFile(join(STAR_ACADEMY, 'spire/backup', f))),
        live: true,
      },
      {
        text: '傳入參數執行 `./backup_scrolls.sh safe_copy`，將三份 `.conf` 備份至 `safe_copy/`',
        clue: '指定新資料夾再備份一次',
        check: (s) => ['tower.conf', 'gate.conf', 'bell.conf'].every((f) => s.world.fs.isFile(join(STAR_ACADEMY, 'spire/safe_copy', f))),
        live: true,
      },
    ],
    hints: [
      '寫腳本時開頭加 #!/bin/bash 與 set -e，設定 DEST=${1:-backup}，接著 mkdir -p "$DEST" 與 for f in *.conf; do cp "$f" "$DEST/"; done。',
      '別忘了 chmod +x backup_scrolls.sh，然後先不傳參數執行 ./backup_scrolls.sh。',
      '最後再執行 ./backup_scrolls.sh safe_copy 驗證自訂目錄參數！',
    ],
    setup: () =>
      academyWorld(
        {
          'spire/tower.conf': 'LIGHT=ON\n',
          'spire/gate.conf': 'SHIELD=HIGH\n',
          'spire/bell.conf': 'CHIME=HOURLY\n',
        },
        join(STAR_ACADEMY, 'spire'),
      ),
    fog: true,
    reveal: [STAR_ACADEMY, join(STAR_ACADEMY, 'spire')],
    vars: true,
    par: 4,
    learned: ['set -e', '${1:-default}', 'mkdir -p'],
    outro: '`set -e` 加上 `${1:-backup}`，這是工程師寫日常維護腳本的起手式。安全、簡潔、絕不胡來！',
    solution: [
      "cat << 'EOF' > backup_scrolls.sh\n#!/bin/bash\nset -e\nDEST=${1:-backup}\nmkdir -p \"$DEST\"\nfor f in *.conf; do\n  cp \"$f\" \"$DEST/\"\ndone\necho \"備份完成至 $DEST\"\nEOF",
      'chmod +x backup_scrolls.sh',
      './backup_scrolls.sh',
      './backup_scrolls.sh safe_copy',
    ],
    quick: ['chmod +x backup_scrolls.sh', './backup_scrolls.sh', './backup_scrolls.sh safe_copy', 'edit backup_scrolls.sh'],
  },
  {
    id: 'bash-4-2',
    stage: 'bash-4',
    title: '修復歪掉的法陣配置：YAML 縮排除錯',
    scene: 'staracademy',
    story: [
      { who: 'elin', text: '自動化高塔的定時儀式啟動失敗了！原因是描述整個法陣流程的 **YAML 設定卷軸**寫歪了——這種 `.yml` 檔跟 GitHub Actions、Docker Compose 的設定檔格式一模一樣！' },
      { who: 'cursor', text: 'YAML 最講究三條鐵律：**① 只能用空白縮排（每層 2 格），絕對不能用 Tab！② 冒號後面一定要空一格（`key: value`）！③ 清單項目 `- ` 要對齊同一層！**' },
      { who: 'elin', text: '先把法陣卷軸讀一遍，再請**法陣校驗器 `check_yaml`** 幫忙指出哪幾行有錯。修好後（可以用 `edit` 打開內建編輯器）再校驗一次，通過才能啟動儀式！' },
    ],
    objectives: [
      { text: '用 `cat ritual.yml` 檢視歪掉的法陣設定檔', clue: '讀一遍歪掉的法陣卷軸', check: (s) => ev(s, 'read', (e) => e.path.endsWith('/ritual.yml')) },
      {
        text: '修正 `ritual.yml`：統一 2 格空白縮排、`enabled: true` 補空白、對齊 `steps` 兩個清單項目',
        clue: '把法陣卷軸的格式修正',
        check: (s) => {
          const c = s.world.fs.read(join(STAR_ACADEMY, 'spire/ritual.yml')) ?? '';
          return validateYaml(c).ok && c.includes('dawn_patrol') && c.includes('enabled: true') && c.includes('check_gates') && c.includes('send_report');
        },
        live: true,
      },
      { text: '執行 `check_yaml ritual.yml` 通過驗證並啟動儀式', clue: '讓法陣校驗器驗收通過', check: (s) => ev(s, 'extra', (e) => e.name === 'check_yaml' && e.ok) },
    ],
    hints: [
      '先輸入 cat ritual.yml 與 check_yaml ritual.yml，看校驗器標出哪幾行有錯。',
      '三個錯誤：enabled:true 缺空白、schedule 底下縮排不齊、第二個 - name: send_report 與 run: 縮排跑掉。可用 edit ritual.yml 或 cat << \'EOF\' > ritual.yml 整份覆寫乾淨的 2 格縮排版本！',
      '修完後再執行一次 check_yaml ritual.yml 通過驗證！',
    ],
    setup: () =>
      academyWorld(
        {
          'spire/ritual.yml':
            'name: dawn_patrol\nschedule:\n  cron: "0 6 * * *"\n    enabled:true\nsteps:\n- name: check_gates\n  run: ./check_gates.sh\n - name: send_report\n    run: echo "All clear"\n',
        },
        join(STAR_ACADEMY, 'spire'),
      ),
    fog: true,
    reveal: [STAR_ACADEMY, join(STAR_ACADEMY, 'spire')],
    vars: true,
    par: 4,
    learned: ['YAML 縮排', 'check_yaml'],
    outro: '法陣一次點亮！以後寫 CI/CD、Docker Compose 或任何 `.yml` 設定檔時，遇到報錯先檢查：有沒有混到 Tab、冒號後有沒有空白、縮排格數有沒有對齊——九成問題秒解！',
    solution: [
      'cat ritual.yml',
      'check_yaml ritual.yml',
      "cat << 'EOF' > ritual.yml\nname: dawn_patrol\nschedule:\n  cron: \"0 6 * * *\"\n  enabled: true\nsteps:\n  - name: check_gates\n    run: ./check_gates.sh\n  - name: send_report\n    run: echo \"All clear\"\nEOF",
      'check_yaml ritual.yml',
    ],
    quick: ['cat ritual.yml', 'check_yaml ritual.yml', 'edit ritual.yml'],
  },
  {
    id: 'bash-4-3',
    stage: 'bash-4',
    title: '全自動哨站巡檢卷軸',
    scene: 'staracademy',
    story: [
      { who: 'bran', text: '每天早上要檢查北門、霧林、礦坑三份哨站日誌，看看哪邊出現 `FAIL`，一個一個看太花時間啦！' },
      { who: 'elin', text: '這正是檢驗你星符學院全部功力的畢業考！把**變數、`for` 迴圈、`if` 判斷、`grep -c`（數出符合的行數）**通通融進一支巡檢卷軸 `patrol_check.sh`！' },
      { who: 'cursor', text: '規格是：逐一算出每份 `.log` 裡 `FAIL` 出現幾次，大於 0 就寫「`[警報] 檔名：N 筆異常`」進 `alert_summary.txt`，等於 0 就寫「`[正常] 檔名`」。小撇步：`grep -c` 找到 0 筆時會回傳失敗暗號，搭配 `set -e` 記得在後面加 `|| true`！' },
      { who: 'bran', text: '卷軸跑完，把巡檢戰報唸給我聽，我要親眼確認是哪幾座哨站出事了！' },
    ],
    objectives: [
      {
        text: '建立具執行權限的 `patrol_check.sh`（使用 `for` 迴圈與 `if` 判斷巡檢 `*.log`）',
        clue: '寫好會自動巡檢的卷軸',
        check: (s) => {
          const p = join(STAR_ACADEMY, 'spire/logs/patrol_check.sh');
          const c = s.world.fs.read(p) ?? '';
          return s.world.fs.can(p, 'x') && /\bfor\b/.test(c) && /\bif\b/.test(c);
        },
        live: true,
      },
      {
        text: '執行 `./patrol_check.sh`，在 `alert_summary.txt` 正確標記 `north.log` 正常、`mist.log` 2 筆異常、`mine.log` 1 筆異常',
        clue: '跑完巡檢並產出正確戰報',
        check: (s) => {
          const c = s.world.fs.read(join(STAR_ACADEMY, 'spire/logs/alert_summary.txt')) ?? '';
          const lines = c.split('\n');
          return (
            ev(s, 'script', (e) => e.path.endsWith('/patrol_check.sh') && e.code === 0) &&
            lines.some((l) => l.includes('north.log') && (l.includes('正常') || /\b(ok|normal|clear)\b/i.test(l))) &&
            lines.some((l) => l.includes('mist.log') && l.includes('2') && (l.includes('警報') || /\balert\b/i.test(l))) &&
            lines.some((l) => l.includes('mine.log') && l.includes('1') && (l.includes('警報') || /\balert\b/i.test(l)))
          );
        },
        live: true,
      },
      { text: '用 `cat alert_summary.txt` 驗收巡檢戰報', clue: '唸出巡檢戰報給布蘭聽', check: (s) => evSeq(s, (e) => e.type === 'script' && e.path.endsWith('/patrol_check.sh'), readNamed('alert_summary.txt')) },
    ],
    hints: [
      '在腳本中先用 > alert_summary.txt 清空舊報表，再用 for f in *.log; do ... done 逐檔統計 ERR=$(grep -c FAIL "$f" || true)。',
      '用 if [ "$ERR" -gt 0 ]; then echo "[警報] $f：$ERR 筆異常" >> alert_summary.txt; else echo "[正常] $f" >> alert_summary.txt; fi。',
      '記得 chmod +x patrol_check.sh、執行 ./patrol_check.sh，最後 cat alert_summary.txt 驗收！',
    ],
    setup: () =>
      academyWorld(
        {
          'spire/logs/north.log': 'OK gate\nOK wall\nOK lamp\n',
          'spire/logs/mist.log': 'OK path\nFAIL fog_sensor\nFAIL lantern_02\n',
          'spire/logs/mine.log': 'OK lift\nFAIL echo_pillar\n',
        },
        join(STAR_ACADEMY, 'spire/logs'),
      ),
    fog: true,
    reveal: [STAR_ACADEMY, join(STAR_ACADEMY, 'spire/logs')],
    vars: true,
    par: 4,
    learned: ['for + if + grep -c', '|| true', '自動化巡檢'],
    outro: '一秒掃完三座哨站，異常次數清清楚楚！以後就算王國蓋到一百座塔，也只要點一下 `./patrol_check.sh`！',
    solution: [
      "cat << 'EOF' > patrol_check.sh\n#!/bin/bash\nset -e\n> alert_summary.txt\nfor f in *.log; do\n  ERR=$(grep -c FAIL \"$f\" || true)\n  if [ \"$ERR\" -gt 0 ]; then\n    echo \"[警報] $f：$ERR 筆異常\" >> alert_summary.txt\n  else\n    echo \"[正常] $f\" >> alert_summary.txt\n  fi\ndone\nEOF",
      'chmod +x patrol_check.sh',
      './patrol_check.sh',
      'cat alert_summary.txt',
    ],
    quick: ['chmod +x patrol_check.sh', './patrol_check.sh', 'cat alert_summary.txt', 'edit patrol_check.sh'],
  },
  {
    id: 'bash-4-4',
    stage: 'bash-4',
    title: '法袍隨身帶：Git 備份 Dotfiles 一鍵還原',
    scene: 'home_mistwood',
    story: [
      { who: 'elin', text: '畢業前最後一課，也是資深工程師最愛的壓箱絕活：**Dotfiles（個人設定檔）管理**！辛苦調校好的 `.bashrc`、`.gitconfig`，換一台全新符文石板難道要重寫嗎？' },
      { who: 'cursor', text: '才不用！在家目錄建一個 `dotfiles` 資料夾，把兩份設定檔拓印進去，再用 **Git 時之書**封存：`git init` 開書、`git add` 擺上封存台、`git commit -m "說明"` 封存。' },
      { who: 'cursor', text: '再寫一支還原卷軸 `install.sh` 也一起封存：用 `ln -sf 本尊 傳送門` 把 `dotfiles` 裡的設定檔一一連結到目標家目錄，目標由第一個材料決定（沒給就用 `$HOME`）。' },
      { who: 'elin', text: '今天模擬你拿到全新空白石板 `/home/new_tablet`：用還原卷軸一鍵把環境搬過去，最後用真視加詳查看一眼新石板，確認兩道傳送門都指回 `dotfiles`！' },
    ],
    objectives: [
      {
        text: '建立 `~/dotfiles` 並初始化 Git，將 `.bashrc` 與 `.gitconfig` 複製進去並封存（commit）',
        clue: '把設定檔收進時之書封存',
        check: (s) => !!repo(s) && repo(s)!.root === join(HOME, 'dotfiles') && (headFile(s, '.bashrc') !== undefined || headFile(s, 'bashrc') !== undefined) && (headFile(s, '.gitconfig') !== undefined || headFile(s, 'gitconfig') !== undefined),
        live: true,
      },
      {
        text: '撰寫具執行權限的 `~/dotfiles/install.sh`（用 `ln -sf` 連結至 `TARGET=${1:-$HOME}`）並一起封存進 Git',
        clue: '寫好還原卷軸並一起封存',
        check: (s) => {
          const p = join(HOME, 'dotfiles/install.sh');
          return s.world.fs.can(p, 'x') && headFile(s, 'install.sh') !== undefined && (s.world.fs.read(p) ?? '').includes('ln -sf');
        },
        live: true,
      },
      {
        text: '執行 `./install.sh /home/new_tablet`，成功在新石板建立指向 `~/dotfiles` 的符號連結',
        clue: '在新石板一鍵還原設定',
        check: (s) => {
          const b = '/home/new_tablet/.bashrc';
          const g = '/home/new_tablet/.gitconfig';
          return (
            s.world.fs.isSymlink(b) &&
            s.world.fs.isSymlink(g) &&
            (s.world.fs.read(b) ?? '').includes('alias ll') &&
            (s.world.fs.read(g) ?? '').includes('Apprentice')
          );
        },
        live: true,
      },
      { text: '用 `ls -la /home/new_tablet` 確認兩個傳送門皆正確指向 `~/dotfiles`', clue: '詳查新石板上的兩道傳送門', check: (s) => ev(s, 'ls', (e) => e.path === '/home/new_tablet' && e.all && e.long) },
    ],
    hints: [
      '先執行 mkdir -p ~/dotfiles、cp ~/.bashrc ~/.gitconfig ~/dotfiles/、cd ~/dotfiles，接著 git init、git add .bashrc .gitconfig、git commit -m "備份個人 dotfiles"。',
      "在 ~/dotfiles 撰寫 install.sh：TARGET=${1:-$HOME}，接著 ln -sf \"$HOME/dotfiles/.bashrc\" \"$TARGET/.bashrc\" 與 ln -sf \"$HOME/dotfiles/.gitconfig\" \"$TARGET/.gitconfig\"。",
      '記得 chmod +x install.sh、git add install.sh、git commit -m "新增一鍵還原腳本"，再執行 ./install.sh /home/new_tablet！',
      '最後輸入 ls -la /home/new_tablet 確認出現 -> 傳送門符號連結！',
    ],
    setup: () => {
      const w = shellandiaWorld(
        {
          '.bashrc': 'export PATH="$HOME/my_tools:$PATH"\nalias ll=\'ls -la\'\nalias gs=\'git status\'\n',
          '.gitconfig': '[user]\n  name = Apprentice\n  email = apprentice@shellandia.dev\n',
        },
        HOME,
      );
      w.fs.mkdirp('/home/new_tablet');
      return w;
    },
    fog: true,
    reveal: [HOME, '/home/new_tablet'],
    vars: true,
    par: 12,
    learned: ['~/dotfiles + Git', 'ln -sf', './install.sh'],
    outro: '一秒把整套個人環境搬進全新石板！恭喜你從星符學院滿分畢業，獲頒「**自動化大師**」稱號——以後無論換幾台電腦，一個 `git clone` 配 `./install.sh`，你的魔法工作台永遠立刻就位！',
    solution: [
      'mkdir -p ~/dotfiles',
      'cp ~/.bashrc ~/.gitconfig ~/dotfiles/',
      'cd ~/dotfiles',
      'git init',
      'git add .bashrc .gitconfig',
      'git commit -m "備份個人 dotfiles"',
      "cat << 'EOF' > install.sh\n#!/bin/bash\nset -e\nTARGET=${1:-$HOME}\nln -sf \"$HOME/dotfiles/.bashrc\" \"$TARGET/.bashrc\"\nln -sf \"$HOME/dotfiles/.gitconfig\" \"$TARGET/.gitconfig\"\necho \"已將法袍設定一鍵還原至 $TARGET！\"\nEOF",
      'chmod +x install.sh',
      'git add install.sh',
      'git commit -m "新增一鍵還原腳本 install.sh"',
      './install.sh /home/new_tablet',
      'ls -la /home/new_tablet',
    ],
    quick: ['mkdir -p ~/dotfiles', 'cp ~/.bashrc ~/.gitconfig ~/dotfiles/', 'cd ~/dotfiles', 'git init', 'chmod +x install.sh', './install.sh /home/new_tablet', 'ls -la /home/new_tablet'],
  },
];

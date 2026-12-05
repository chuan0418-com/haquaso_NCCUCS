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
  {
    id: 'bash-2-1',
    stage: 'bash-2',
    title: '第一道條件結界',
    scene: 'staracademy',
    story: [
      { who: 'elin', text: '學徒，光用 `&&` 和 `||` 只能串簡短動作；碰到比較長的判斷邏輯，就要築起真正的**條件結界 `if ... then ... else ... fi`**！' },
      { who: 'cursor', text: '中括號 `[ -f 檔名 ]`（其實就是 `test` 指令的簡寫）可以檢查某份卷軸存不存在！記得中括號的**裡面左右兩側都要留一個空白**喔。' },
      { who: 'elin', text: '收尾記號也很可愛——把 `if` 倒過來寫成 **`fi`**！先來判斷門票 `pass.txt` 在不在，決定要放行還是補發吧。' },
    ],
    objectives: [
      { text: '用 `[ -f pass.txt ] && echo "找到通行證"` 單獨測試檔案存在檢查', check: (s) => typed(s, /\[[^\]]*-f\s+pass\.txt\s*\]/) },
      { text: '寫一道完整的 `if ... else ... fi` 判斷 `pass.txt`，存在印「歡迎入場」、否則印「請先補辦」', check: (s) => typedAll(s, /\bif\b/, /歡迎入場/, /請先補辦/) },
      { text: '再用 `if` 判斷不存在的 `vip_pass.txt`，讓 `else` 分支把「無貴賓證」寫進 `check_result.txt`', check: (s) => typed(s, /vip_pass\.txt/) && !!fileNamed(s, 'check_result.txt', (c) => c.includes('無貴賓證')) },
    ],
    hints: [
      '輸入 [ -f pass.txt ] && echo "找到通行證"。中括號裡面左右都要留空白。',
      '輸入 if [ -f pass.txt ]; then echo "歡迎入場"; else echo "請先補辦"; fi。',
      '輸入 if [ -f vip_pass.txt ]; then echo "貴賓入場" > check_result.txt; else echo "無貴賓證" > check_result.txt; fi。',
    ],
    setup: () => academyWorld({ 'courtyard/pass.txt': '星符學院操場通行證 #108\n' }, join(STAR_ACADEMY, 'courtyard')),
    fog: true,
    reveal: [STAR_ACADEMY, join(STAR_ACADEMY, 'courtyard')],
    vars: true,
    par: 3,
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
      { who: 'cursor', text: '小心小陷阱：在 `[ ]` 裡比較數字大小**不能用 `>` 或 `<`**（那會變成導向寫檔！），要用 **`-ge`、`-gt`、`-lt`、`-eq`** 這些英文縮寫。' },
    ],
    objectives: [
      { text: '設定變數 `MANA=35`', check: (s) => typed(s, /MANA=35\b/) },
      { text: '寫一道 `if`／`elif`／`else` 多重結界，用 `-ge 80` 與 `-ge 50` 分級，把結果寫進 `mana_status.txt`', check: (s) => typedAll(s, /\bif\b/, /\belif\b/, /-ge\s+80/, /-ge\s+50/) },
      { text: '把 `MANA` 改設為 `90`，再跑一次同樣的多重結界', check: (s) => typed(s, /MANA=90\b/) },
      { text: '最終 `mana_status.txt` 的內容是「充沛」', check: (s) => !!fileNamed(s, 'mana_status.txt', (c) => c.includes('充沛')), live: true },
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
      { who: 'elin', text: '操場桌上堆了五份待審核的魔導論文 `.scroll`，每一份尾巴都要補蓋一行「已通過星符檢核」——別告訴我你想手動 `echo >>` 五次！' },
      { who: 'cursor', text: '這時候就唸**迴圈詠唱 `for`**！`for f in *.scroll; do ... done` 會自動把每份 `.scroll` 檔名輪流裝進變數 `f` 裡，對全部檔案各施法一次！' },
      { who: 'elin', text: '就算桌上明天變成五百份卷軸，這一行 `for` 迴圈也能一秒蓋完所有印章！' },
    ],
    objectives: [
      { text: '用 `ls` 確認五份 `.scroll` 論文都在桌上', check: (s) => ev(s, 'cmd', (e) => e.name === 'ls' && e.code === 0) },
      { text: '用 `for f in *.scroll; do echo "【已通過星符檢核】" >> "$f"; done` 一口氣替全部五份論文蓋章', check: (s) => typed(s, /for\s+\w+\s+in\s+\*\.scroll/) && ['fire', 'wind', 'water', 'earth', 'star'].every((n) => !!fileNamed(s, `${n}.scroll`, (c) => c.includes('已通過星符檢核'))) },
      { text: '用 `grep 已通過 *.scroll`（或 `cat star.scroll`）驗證每一份尾巴都蓋上印章', check: (s) => typed(s, /grep[^\n]*已通過/) || typed(s, /cat\s+star\.scroll/) },
    ],
    hints: [
      '輸入 ls，確認 fire、wind、water、earth、star 五份 .scroll 都在。',
      '輸入 for f in *.scroll; do echo "【已通過星符檢核】" >> "$f"; done。注意是兩個 >>，用一個 > 會把論文原文蓋掉！',
      '輸入 grep 已通過 *.scroll，看看每一份是否都出現核可文字。',
    ],
    setup: () =>
      academyWorld(
        {
          'courtyard/essays/fire.scroll': '火焰咒語基礎筆記\n',
          'courtyard/essays/wind.scroll': '微風漂浮術研究\n',
          'courtyard/essays/water.scroll': '清泉淨化法陣\n',
          'courtyard/essays/earth.scroll': '岩石護盾初探\n',
          'courtyard/essays/star.scroll': '星光定位原理\n',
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
      { who: 'elin', text: '`for` 適合「已知清單有幾個」；但如果只知道「某個條件還成立時就繼續跑」，就要用**守望詠唱 `while`**！' },
      { who: 'cursor', text: '比如點亮星光塔需要從 3 倒數到 1：`while [ $N -gt 0 ]; do ... N=$((N - 1)); done`——千萬記得在迴圈裡把 `N` 減一，不然就會變成永遠停不下來的無窮迴圈喔！' },
      { who: 'elin', text: '倒數完點火後，也順便試試 `while read` 逐行讀完點名清單吧！' },
    ],
    objectives: [
      { text: '設定 `N=3`，用 `while [ $N -gt 0 ]` 把 `3`、`2`、`1` 依序寫入 `countdown.txt`，每次減 1', check: (s) => typedAll(s, /\bwhile\b/, /-gt\s+0/) && !!fileNamed(s, 'countdown.txt', (c) => /3\n2\n1/.test(c)) },
      { text: '用 `echo "點火成功！" >> countdown.txt` 標記完成倒數', check: (s) => !!fileNamed(s, 'countdown.txt', (c) => c.includes('點火成功')) },
      { text: '用 `while read name; do echo "報到：$name"; done < mancers.txt` 逐行點名所有法師', check: (s) => typed(s, /while\s+read\s+\w+[\s\S]*mancers\.txt/) },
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
];

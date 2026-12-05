/** UNIX／Linux 路線：探索指令王國 Shellandia（霧語村 → 守望塔 → 法典迴廊 → 迴聲礦坑）。 */
import { HOME } from '../engine/path';
import { H, ev, exists, fileHas, isDir, isFile, typed } from './checks';
import type { Level } from './levels';
import { UNIX_ADV_LEVELS } from './levels-unix-adv';
import { bilingualDocument, shellandiaWorld } from './world';

const WAREHOUSE_MAP = '霧語村 → 守望塔 → 法典迴廊 → 白塔城堡\n';
const HERB_DRAFT = '藍螢花 5 朵、月光露 2 瓶\n';

const PATROL_LOG = [
  '[00:10] 守望塔換班，霧氣正常',
  '[00:40] 北門巡邏回報：無異常',
  '[01:05] ALERT redmist spotted at north_gate',
  '[01:20] 南門燈火檢查完成',
  '[01:45] 巡邏犬小黑補水',
  '[02:14] ALERT REDMIST drifting near east_wall',
  '[02:30] 東牆守衛加強警戒',
  '[03:02] 霧氣濃度上升，能見度下降',
  '[03:18] ALERT RedMist retreated into mistwood',
  '[03:40] 西門哨兵回報：無異常',
  '[04:05] 塔頂風向儀校正',
  '[04:22] 補給車抵達南門',
  '[04:50] 巡邏犬小黑休息',
  '[05:10] 晨霧開始散去',
  '[05:30] 換班完成',
  '[05:55] 廚房爐火點燃',
  '[06:20] 王國通知送達',
  '[06:45] 日誌整理完畢',
].join('\n') + '\n';

const VISITORS_LOG = [
  '黎明 藥師艾草',
  '黎明 農夫小麥',
  '黎明 送信員阿飛',
  '清晨 鐵匠鋪學徒',
  '清晨 巡林員小葉',
  '上午 王國信差',
  '上午 星符學院講師',
  '上午 藥草商人',
  '中午 城門守衛換班',
  '中午 麵包店老闆',
  '下午 白塔抄寫官',
  '下午 礦坑工頭',
  '下午 馬廄管理員',
  '傍晚 酒館吟遊詩人',
  '傍晚 巡夜人',
  '傍晚 燈籠維修匠',
  '夜間 守望塔哨兵',
  '夜間 夜巡隊長',
  '深夜 神秘披風旅人',
  '深夜 城門關閉前最後一人',
].join('\n') + '\n';

const GATE_SCANS = [
  'guard_lin',
  'shadow_cloak',
  'guard_kai',
  'guard_lin',
  'shadow_cloak',
  'guard_mei',
  'shadow_cloak',
  'guard_kai',
  'guard_lin',
  'shadow_cloak',
  'guard_mei',
  'shadow_cloak',
].join('\n') + '\n';


export const UNIX_LEVELS: Level[] = [
  {
    id: 'unix-1-1',
    stage: 'unix-1',
    title: '點亮符文石板',
    scene: 'home_mistwood',
    story: [
      { who: 'cursor', text: '嗨，新來的學徒！我是住在你石板角落的小火精**游標**。歡迎來到指令王國 Shellandia！' },
      { who: 'cursor', text: '這塊黑黑的符文石板叫做「終端機」，這裡沒有滑鼠可以點——只要打下指令咒語、按 Enter，王國就會照你的話動作。' },
      { who: 'cursor', text: '輸入列前面的 `apprentice@shellandia:~$`，代表你是學徒，正站在自己的小屋 `~` 裡。隨時忘記咒語怎麼用，打 `tldr 指令名` 就能翻開隨身咒語小抄！' },
      { who: 'cursor', text: '先送你四道入門咒語：**定位術 `pwd`** 問石板「我在哪裡」、**洞察術 `ls`** 看看四周有什麼、**踏步術 `cd`** 走進別的地點、**詠讀術 `cat`** 打開卷軸讀出內容。' },
      { who: 'note', text: '守望隊長布蘭把第一封王國通知貼在霧語村廣場上。先確認自己身在何處，再看看小屋外有哪些路，走進村子把通知讀出來吧！' },
    ],
    objectives: [
      { text: '施放定位術 `pwd`，確認自己現在的完整位置', clue: '問問石板自己身在何處', check: (s) => ev(s, 'pwd') },
      { text: '施放洞察術 `ls`，看看小屋周圍有哪些地點和物品', clue: '看看小屋四周有哪些地點', check: (s) => ev(s, 'ls', (e) => e.path === HOME) },
      { text: '施放踏步術 `cd village`，走進霧語村廣場', clue: '動身走進霧語村廣場', check: (s) => ev(s, 'cd', (e) => e.path === H('village')) },
      { text: '施放詠讀術 `cat royal_notice.txt`，讀出王國的入學通知', clue: '讀出廣場上的王國通知', check: (s) => ev(s, 'read', (e) => e.path === H('village/royal_notice.txt')) },
    ],
    hints: [
      '輸入 pwd 再按 Enter。pwd 是定位術（Print Working Directory），會告訴你現在站在哪個資料夾。',
      '輸入 ls 看看小屋裡有哪些資料夾和檔案；打檔名打到一半可以按 Tab 自動補完。',
      '輸入 cd village 走進霧語村廣場（cd 是踏步術）。',
      '走進 village 後，輸入 cat royal_notice.txt 讀出王國通知！',
    ],
    setup: () => shellandiaWorld(),
    fog: true,
    par: 4,
    learned: ['pwd', 'ls', 'cd', 'cat'],
    outro: '太棒了！你一口氣點亮了四道最實用的基本咒語：`pwd`（定位術）、`ls`（洞察術）、`cd`（踏步術）、`cat`（詠讀術）。以後忘記用法，隨時喊一聲 `tldr ls` 就能看小抄！',
    solution: ['pwd', 'ls', 'cd village', 'cat royal_notice.txt'],
    quick: ['pwd', 'ls', 'cd village', 'cat royal_notice.txt'],
  },
  {
    id: 'unix-1-2',
    stage: 'unix-1',
    title: '穿過霧語森林的暗門',
    scene: 'home_mistwood',
    story: [
      { who: 'bran', text: '你就是新來的學徒？正好！巡林用的**月光通行章**被我不小心掉在霧語森林深處了——就在提燈小徑盡頭的耳語樹洞裡。' },
      { who: 'cursor', text: '森林裡一層包著一層！踏步術可以一層一層走，也能用 `/` 把好幾層串成一條路徑一次走到；`..` 代表上一層、`~` 代表你的小屋，配上踏步術就能往回退或瞬間回家。' },
      { who: 'cursor', text: '有些藏起來的秘寶，名字前面會多一個小點 `.`，普通的洞察術看不到，要施放**真視術 `ls -a`** 才會現形！' },
      { who: 'bran', text: '找到通行章後，把上面的序號讀出來確認一下，然後回到你自己的小屋，別在森林裡迷路啦！' },
    ],
    objectives: [
      { text: '走進耳語樹洞 `cd mistwood/lantern_path/hollow`（可一次走進去或一層一層走）', clue: '深入森林找到耳語樹洞', check: (s) => ev(s, 'cd', (e) => e.path === H('mistwood/lantern_path/hollow')) },
      { text: '施放真視術 `ls -a`，找出藏起來的隱藏檔 `.moon_seal.txt`', clue: '在樹洞裡看穿隱藏的秘寶', check: (s) => ev(s, 'ls', (e) => e.all && e.path === H('mistwood/lantern_path/hollow')) },
      { text: '用 `cat .moon_seal.txt` 確認月光通行章上的序號', clue: '讀出月光通行章的序號', check: (s) => ev(s, 'read', (e) => e.path === H('mistwood/lantern_path/hollow/.moon_seal.txt')) },
      { text: '回到自己的見習小屋 `~`（例如 `cd ~` 或 `cd ../../..`）', clue: '平安回到自己的小屋', check: (s) => s.world.cwd === HOME, live: true },
    ],
    hints: [
      '輸入 cd mistwood/lantern_path/hollow，用斜線 / 一次走進三層深處的樹洞。',
      '到了樹洞後輸入 ls -a（-a 代表 all），點開頭的隱藏檔就會現形！',
      '輸入 cat .moon_seal.txt 讀出隱藏的月光通行章。',
      '最後輸入 cd ~（或直接打 cd）瞬間回到自己的見習小屋。',
    ],
    setup: () => shellandiaWorld(),
    fog: true,
    reveal: [HOME],
    par: 4,
    learned: ['cd', 'ls -a', 'cat'],
    outro: '動作真快！用 `/` 把層層地點串起來就能直達目標，加上真視術 `ls -a`，以後王國裡任何隱藏檔（像 `.env`、`.gitignore`）都逃不過你的眼睛。',
    solution: ['cd mistwood/lantern_path/hollow', 'ls -a', 'cat .moon_seal.txt', 'cd ~'],
    quick: ['cd mistwood/lantern_path/hollow', 'ls -a', 'cat .moon_seal.txt', 'cd ~'],
  },
  {
    id: 'unix-1-3',
    stage: 'unix-1',
    title: '搭建見習藥棚',
    scene: 'home_mistwood',
    story: [
      { who: 'cursor', text: '拿到通行章後，霧語村撥了一塊空地給你！我們來親手蓋一座見習藥棚，名字就叫 `potion_shed`。' },
      { who: 'cursor', text: '想蓋新房間用**造屋術 `mkdir`**，變出空白羊皮紙用**喚紙術 `touch`**；要把文字寫進檔案，就用**回聲術 `echo`** 配上**封寫術 `>`**，格式是 `echo "內容" > 檔名`。' },
      { who: 'note', text: '藥棚蓋好後，在棚子裡準備一本空白帳本 `ledger.txt`，再把第一筆藥材「星露草 3 束」寫進藥材清單 `supply.txt`，最後讀一遍確認有沒有寫對。' },
    ],
    objectives: [
      { text: '在空地 `empty_lot` 裡用 `mkdir potion_shed` 蓋好見習藥棚', clue: '在空地上蓋好見習藥棚', check: (s) => isDir(s, 'village/empty_lot/potion_shed') },
      { text: '在 `potion_shed` 裡用 `touch ledger.txt` 建立一張空白帳本', clue: '在藥棚裡放一本空白帳本', check: (s) => isFile(s, 'village/empty_lot/potion_shed/ledger.txt') },
      {
        text: '用 `echo "星露草 3 束" > supply.txt` 記錄第一筆藥材清單',
        clue: '把星露草記進藥材清單',
        check: (s) => /星露草|stardew|star\s*dew/i.test(s.world.fs.read(H('village/empty_lot/potion_shed/supply.txt')) ?? ''),
      },
      { text: '用 `cat supply.txt` 檢查剛寫好的藥材清單', clue: '讀一遍藥材清單確認無誤', check: (s) => ev(s, 'read', (e) => e.path === H('village/empty_lot/potion_shed/supply.txt')) },
    ],
    hints: [
      '先輸入 cd empty_lot 走進空地，再輸入 mkdir potion_shed 蓋出藥棚。',
      '輸入 cd potion_shed 走進剛蓋好的藥棚，再輸入 touch ledger.txt 變出空白帳本。',
      '輸入 echo "星露草 3 束" > supply.txt 把藥材清單寫進檔案。',
      '輸入 cat supply.txt 讀出剛剛寫好的內容就過關！',
    ],
    setup: () => shellandiaWorld({}, H('village')),
    fog: true,
    reveal: [HOME, H('village')],
    par: 6,
    learned: ['mkdir', 'touch', 'echo', '>'],
    outro: '漂亮！從無到有變出房間和羊皮紙的感覺很過癮吧？以後不管建專案資料夾還是寫設定檔，`mkdir`（造屋術）、`touch`（喚紙術）、`echo >`（封寫術）都是你的好幫手！',
    solution: ['cd empty_lot', 'mkdir potion_shed', 'cd potion_shed', 'touch ledger.txt', 'echo "星露草 3 束" > supply.txt', 'cat supply.txt'],
    quick: ['cd empty_lot', 'mkdir potion_shed', 'cd potion_shed', 'touch ledger.txt', 'echo "星露草 3 束" > supply.txt', 'cat supply.txt'],
  },
  {
    id: 'unix-1-4',
    stage: 'unix-1',
    title: '整理失控的倉房',
    scene: 'home_mistwood',
    story: [
      { who: 'bran', text: '糟了！剛剛一陣霧風吹進補給倉房，王國地圖差點被吹走，門口還堆了一塊發霉的枯木擋路！' },
      { who: 'cursor', text: '這正好練習三招整理魔法：**拓印術 `cp`** 複製一份、**移物術 `mv`** 搬家兼改名、**消散術 `rm`** 讓東西消失。`cp` 和 `mv` 的格式都是「咒語 來源 目的地」。' },
      { who: 'bran', text: '地圖要留著原本那張，再拓印一份收進備份櫃；藥草草稿搬上藥架，順便改成正式名稱 `herb_list.txt`；那塊枯木就直接清掉吧。' },
      { who: 'cursor', text: '提醒一下：`rm` 消散掉的東西不會進資源回收桶，施法前一定要看清楚檔名喔！' },
    ],
    objectives: [
      {
        text: '用 `cp kingdom_map.txt backup/kingdom_map.txt` 把王國地圖拓印一份放進 `backup`',
        clue: '替王國地圖拓印一份備份',
        check: (s) => fileHas(s, 'village/warehouse/kingdom_map.txt', '白塔城堡') && fileHas(s, 'village/warehouse/backup/kingdom_map.txt', '白塔城堡'),
        live: true,
      },
      {
        text: '用 `mv herb_draft.txt shelf/herb_list.txt` 把藥草草稿搬進 `shelf` 並改名為 `herb_list.txt`',
        clue: '把藥草草稿搬上藥架並改名',
        check: (s) => !exists(s, 'village/warehouse/herb_draft.txt') && fileHas(s, 'village/warehouse/shelf/herb_list.txt', '藍螢花'),
        live: true,
      },
      {
        text: '用 `rm rotten_wood.txt` 把擋路的發霉枯木消散掉',
        clue: '清掉擋路的發霉枯木',
        check: (s) => !exists(s, 'village/warehouse/rotten_wood.txt'),
        live: true,
      },
    ],
    hints: [
      '輸入 cp kingdom_map.txt backup/kingdom_map.txt（或 cp kingdom_map.txt backup/）保留原檔並複製一份到 backup。',
      '輸入 mv herb_draft.txt shelf/herb_list.txt 搬進 shelf 資料夾同時改名。',
      '輸入 rm rotten_wood.txt 把發霉枯木消散掉。不小心刪錯重要檔案的話，可以按「重新開始」。',
    ],
    stuckHint: (s) =>
      !exists(s, 'village/warehouse/kingdom_map.txt') || (!exists(s, 'village/warehouse/herb_draft.txt') && !exists(s, 'village/warehouse/shelf/herb_list.txt'))
        ? '哎呀，好像不小心把地圖或藥草草稿刪掉了！請按「重新開始」復原倉房再試一次。'
        : null,
    setup: () =>
      shellandiaWorld(
        {
          'village/warehouse/kingdom_map.txt': bilingualDocument(WAREHOUSE_MAP, "Kingdom map: Mistwood Village → Watchtower → Codex Hall → White Tower Castle."),
          'village/warehouse/herb_draft.txt': bilingualDocument(HERB_DRAFT, "Draft herb list: 5 blue glowflowers and 2 bottles of Moon Dew."),
          'village/warehouse/rotten_wood.txt': bilingualDocument('（一塊擋在門口的發霉枯木）\n', "A moldy block of wood is blocking the door."),
          'village/warehouse/backup/': null,
          'village/warehouse/shelf/': null,
        },
        H('village/warehouse'),
      ),
    fog: true,
    reveal: [HOME, H('village'), H('village/warehouse')],
    par: 3,
    learned: ['cp', 'mv', 'rm'],
    outro: '倉房瞬間亮堂起來了！你已經完整掌握新手村的所有基礎咒語：`cp`（拓印術）、`mv`（移物術／更名術）、`rm`（消散術）。接下來準備往守望塔邁進吧！',
    solution: ['cp kingdom_map.txt backup/kingdom_map.txt', 'mv herb_draft.txt shelf/herb_list.txt', 'rm rotten_wood.txt'],
    quick: ['cp kingdom_map.txt backup/', 'mv herb_draft.txt shelf/herb_list.txt', 'rm rotten_wood.txt'],
  },
  {
    id: 'unix-2-1',
    stage: 'unix-2',
    title: '在百行日誌裡抓出紅霧',
    scene: 'var_log',
    story: [
      { who: 'bran', text: '學徒，來得正好！昨天半夜有股怪異的「紅霧」溜過城牆，但守望塔的巡邏日誌寫了幾十行，我盯到眼睛快脫窗還沒找齊！' },
      { who: 'note', text: '衛兵們在日誌裡把紅霧記成英文 `redmist`，可是大小寫寫得亂七八糟。' },
      { who: 'cursor', text: '別用肉眼一行一行找啦！快施放**尋跡術 `grep`**，格式是「`grep 關鍵字 檔名`」，它會像獵犬一樣把含有關鍵字的那幾行通通叼出來！' },
      { who: 'cursor', text: '先用最原始的尋跡術搜一次，看看會漏掉幾筆；再加上 `-i`（忽略大小寫）把紅霧全部找齊；最後把 `-i` 和 `-n`（標出行號）合寫在同一個 `-` 後面，讓布蘭知道每筆在第幾行！' },
    ],
    objectives: [
      {
        text: '用 `grep redmist patrol.log` 先試試預設區分大小寫的搜尋結果',
        clue: '照原樣搜一次紅霧紀錄',
        check: (s) =>
          typed(s, /\bgrep\b(?![^\n]*\s-[a-zA-Z]*i)[^\n]*['"]?redmist['"]?[^\n]*patrol\.log/) ||
          typed(s, /\bcat\b[^\n]*patrol\.log[^\n]*\|\s*grep\b(?![^\n]*\s-[a-zA-Z]*i)[^\n]*['"]?redmist['"]?/),
      },
      {
        text: '用 `grep -i redmist patrol.log` 忽略大小寫，把全部 3 筆紅霧紀錄都找出來',
        clue: '無視大小寫找齊三筆紅霧',
        check: (s) =>
          typed(s, /\bgrep\b(?=[^\n]*\s-[a-zA-Z]*i)[^\n]*['"]?redmist['"]?[^\n]*patrol\.log/) ||
          typed(s, /\bcat\b[^\n]*patrol\.log[^\n]*\|\s*grep\b(?=[^\n]*\s-[a-zA-Z]*i)[^\n]*['"]?redmist['"]?/),
      },
      {
        text: '用 `grep -in redmist patrol.log` 印出每一筆紅霧紀錄的行號',
        clue: '標出每筆紅霧所在的行號',
        check: (s) =>
          typed(s, /\bgrep\b(?=[^\n]*\s-[a-zA-Z]*i)(?=[^\n]*\s-[a-zA-Z]*n)[^\n]*['"]?redmist['"]?[^\n]*patrol\.log/) ||
          typed(s, /\bcat\b[^\n]*patrol\.log[^\n]*\|\s*grep\b(?=[^\n]*\s-[a-zA-Z]*i)(?=[^\n]*\s-[a-zA-Z]*n)[^\n]*['"]?redmist['"]?/),
      },
    ],
    hints: [
      '輸入 grep redmist patrol.log，先看看預設（區分大小寫）抓到幾筆。',
      '輸入 grep -i redmist patrol.log，-i 會忽略大小寫，三筆紅霧紀錄都會出現。',
      '輸入 grep -in redmist patrol.log，把 -i 和 -n 合在一起，就會多印出行號。',
    ],
    setup: () => shellandiaWorld({ 'watchtower/patrol.log': PATROL_LOG }, H('watchtower')),
    fog: true,
    reveal: [HOME, H('watchtower')],
    par: 3,
    learned: ['grep', 'grep -i', 'grep -n'],
    outro: '三筆紅霧的行號清清楚楚！以後面對幾萬行的系統紀錄，有 `grep -in` 就再也不用拿放大鏡看了！',
    solution: ['grep redmist patrol.log', 'grep -i redmist patrol.log', 'grep -in redmist patrol.log'],
    quick: ['grep redmist patrol.log', 'grep -i redmist patrol.log', 'grep -in redmist patrol.log'],
  },
  {
    id: 'unix-2-2',
    stage: 'unix-2',
    title: '只看卷軸的頭與尾',
    scene: 'var_log',
    story: [
      { who: 'bran', text: '守望塔每天都會收到厚得像磚頭的進出名冊。國王只想知道三件事：最早來的 3 位、最新進城的 3 位，還有今天總共來了幾個人。' },
      { who: 'cursor', text: '這三題用三道超輕巧的咒語一秒解決：**窺首術 `head`** 看最前面幾行、**窺尾術 `tail`** 看最後面幾行、**點數術 `wc`** 加上 `-l` 只數總共有幾行！' },
      { who: 'note', text: '窺首術和窺尾術預設各看 10 行，在咒語後面加上 `-n 數字` 就能指定要看幾行。' },
    ],
    objectives: [
      {
        text: '用 `head -n 3 visitors.log` 查看今天最早進城的 3 筆紀錄',
        clue: '查出最早進城的三位訪客',
        check: (s) =>
          ev(s, 'cmd', (e) => e.name === 'head' && e.code === 0) &&
          (typed(s, /\bhead\b[^\n]*(-n\s*3|-3)\b[^\n]*visitors\.log/) ||
            typed(s, /\bhead\b[^\n]*visitors\.log[^\n]*(-n\s*3|-3)\b/) ||
            typed(s, /\bcat\b[^\n]*visitors\.log[^\n]*\|\s*head\b[^\n]*(-n\s*3|-3)\b/)),
      },
      {
        text: '用 `tail -n 3 visitors.log` 查看最近進城的 3 筆紀錄',
        clue: '查出最晚進城的三位訪客',
        check: (s) =>
          ev(s, 'cmd', (e) => e.name === 'tail' && e.code === 0) &&
          (typed(s, /\btail\b[^\n]*(-n\s*3|-3)\b[^\n]*visitors\.log/) ||
            typed(s, /\btail\b[^\n]*visitors\.log[^\n]*(-n\s*3|-3)\b/) ||
            typed(s, /\bcat\b[^\n]*visitors\.log[^\n]*\|\s*tail\b[^\n]*(-n\s*3|-3)\b/)),
      },
      {
        text: '用 `wc -l visitors.log` 數出名冊總共有幾行',
        clue: '數出名冊上總共幾位訪客',
        check: (s) =>
          ev(s, 'cmd', (e) => e.name === 'wc' && e.code === 0) &&
          (typed(s, /\bwc\b[^\n]*-[a-zA-Z]*l[^\n]*visitors\.log/) ||
            typed(s, /\bcat\b[^\n]*visitors\.log[^\n]*\|\s*wc\b[^\n]*-[a-zA-Z]*l/)),
      },
    ],
    hints: [
      '輸入 head -n 3 visitors.log，看最前面三行。',
      '輸入 tail -n 3 visitors.log，看最後面三行。',
      '輸入 wc -l visitors.log，-l 代表只數行數。',
    ],
    setup: () => shellandiaWorld({ 'watchtower/visitors.log': VISITORS_LOG }, H('watchtower')),
    fog: true,
    reveal: [HOME, H('watchtower')],
    par: 3,
    learned: ['head -n', 'tail -n', 'wc -l'],
    outro: '看最後三行——那位戴兜帽的陌生旅人竟然混在關門前溜進城了！平常追系統最新錯誤時，`tail` 就是偵探最好的朋友。',
    solution: ['head -n 3 visitors.log', 'tail -n 3 visitors.log', 'wc -l visitors.log'],
    quick: ['head -n 3 visitors.log', 'tail -n 3 visitors.log', 'wc -l visitors.log'],
  },
  {
    id: 'unix-2-3',
    stage: 'unix-2',
    title: '咒語連鎖抓出偽裝者',
    scene: 'var_log',
    story: [
      { who: 'bran', text: '那名陌生旅人竟然冒充衛兵刷了好幾次城門通行石！城門刷卡紀錄裡記滿了每次刷卡的名字，雜亂無章又重複一大堆。' },
      { who: 'bran', text: '幫我分三步查清楚：先把名單排整齊給我看，再列出到底有哪幾個人刷過卡（每人只列一次），最後算出每個人各刷了幾次。' },
      { who: 'cursor', text: '單一咒語搞不定時，就用**咒語連鎖 `|`（管線）**把咒語接在一起！前一道咒語的輸出，會順著魔力導管直接流進下一道咒語。' },
      { who: 'cursor', text: '小秘訣：**去重術 `uniq`** 只會合併「相鄰」的重複行，所以要先施放**列陣術 `sort`** 把同樣的名字排在一起再交給它；想順便計次，就幫去重術加上 `-c`！' },
    ],
    objectives: [
      {
        text: '用 `sort gate_scans.txt` 先看看把名單排整齊的樣子',
        clue: '把刷卡名單排列整齊',
        check: (s) =>
          ev(s, 'cmd', (e) => e.name === 'sort' && e.code === 0) &&
          (typed(s, /\bsort\b[^\n]*gate_scans\.txt/) ||
            typed(s, /\bcat\b[^\n]*gate_scans\.txt[^\n]*\|\s*sort\b/)),
      },
      {
        text: '用管線 `sort gate_scans.txt | uniq` 列出所有不重複的刷卡者名單',
        clue: '列出每位刷卡者各一次',
        check: (s) =>
          typed(s, /\bsort\b[^\n]*gate_scans\.txt[^\n]*\|\s*uniq(?!\s*-[a-zA-Z]*c)/) ||
          typed(s, /\bcat\b[^\n]*gate_scans\.txt[^\n]*\|\s*sort\b[^\n]*\|\s*uniq(?!\s*-[a-zA-Z]*c)/) ||
          typed(s, /\bsort\b[^\n]*-[a-zA-Z]*u[^\n]*gate_scans\.txt/),
      },
      {
        text: '用管線 `sort gate_scans.txt | uniq -c` 統計每個人各自刷了幾次城門',
        clue: '算出每個人刷了幾次門',
        check: (s) =>
          ev(s, 'cmd', (e) => e.name === 'uniq' && e.code === 0) &&
          (typed(s, /\bsort\b[^\n]*gate_scans\.txt[^\n]*\|\s*uniq\s+-[a-zA-Z]*c/) ||
            typed(s, /\bcat\b[^\n]*gate_scans\.txt[^\n]*\|\s*sort\b[^\n]*\|\s*uniq\s+-[a-zA-Z]*c/)),
      },
    ],
    hints: [
      '輸入 sort gate_scans.txt，先把名字排在一起。',
      '輸入 sort gate_scans.txt | uniq，管線左邊的結果會流進右邊的 uniq。',
      '輸入 sort gate_scans.txt | uniq -c，-c 會在每一行前面加上出現次數。',
    ],
    setup: () => shellandiaWorld({ 'watchtower/gate_scans.txt': GATE_SCANS }, H('watchtower')),
    fog: true,
    reveal: [HOME, H('watchtower')],
    par: 3,
    learned: ['sort', 'uniq', 'uniq -c', '|'],
    outro: '抓到了！`shadow_cloak` 一個人竟然刷了 5 次門！你看，`sort | uniq -c` 只要短短十幾個字，就把整份名單的秘密榨得乾乾淨淨。',
    solution: ['sort gate_scans.txt', 'sort gate_scans.txt | uniq', 'sort gate_scans.txt | uniq -c'],
    quick: ['sort gate_scans.txt', 'sort gate_scans.txt | uniq', 'sort gate_scans.txt | uniq -c'],
  },
  {
    id: 'unix-2-4',
    stage: 'unix-2',
    title: '產出偵探戰報',
    scene: 'var_log',
    story: [
      { who: 'bran', text: '快把剛才查到的線索整理成一份正式戰報 `report.txt`，送到白塔給國王過目！' },
      { who: 'bran', text: '戰報開頭放巡邏日誌裡所有標著 `ALERT` 的警報行，最後再補一行結論，寫明異常刷卡的嫌疑人就是 `shadow_cloak`。寫完唸一遍給我聽，確認兩樣都在！' },
      { who: 'cursor', text: '把咒語的結果直接存進檔案，要用**封寫術 `>`**；想在檔案尾巴接著補寫而不蓋掉原本內容，就一定要用**續寫術 `>>`**！' },
      { who: 'cursor', text: '千萬記住：單箭頭 `>` 會把舊內容整個清空重寫，雙箭頭 `>>` 才會乖乖排隊接在後面喔。' },
    ],
    objectives: [
      {
        text: '用 `grep ALERT patrol.log > report.txt` 把所有警報行寫進新戰報',
        clue: '把所有警報行寫進新戰報',
        check: (s) =>
          (typed(s, /\bgrep\b[^\n]*ALERT[^\n]*>/) || typed(s, /\bcat\b[^\n]*patrol\.log[^\n]*\|\s*grep\b[^\n]*ALERT[^\n]*>/)) &&
          fileHas(s, 'watchtower/report.txt', 'ALERT'),
      },
      {
        text: '用 `echo "--- 異常刷卡嫌疑人：shadow_cloak ---" >> report.txt` 在戰報尾巴補上結論（不能蓋掉警報行）',
        clue: '在戰報尾巴補上嫌疑人結論',
        check: (s) =>
          typed(s, />>\s*(\.\/)?report\.txt/) &&
          fileHas(s, 'watchtower/report.txt', 'shadow_cloak') &&
          fileHas(s, 'watchtower/report.txt', 'ALERT'),
      },
      {
        text: '用 `cat report.txt` 檢查戰報是否同時保留警報紀錄與嫌疑人結論',
        clue: '讀一遍戰報確認內容齊全',
        check: (s) =>
          ev(s, 'read', (e) => e.path === H('watchtower/report.txt')) &&
          fileHas(s, 'watchtower/report.txt', 'ALERT') &&
          fileHas(s, 'watchtower/report.txt', 'shadow_cloak'),
      },
    ],
    hints: [
      '輸入 grep ALERT patrol.log > report.txt，單箭頭會建立新檔並寫入搜尋結果。',
      '輸入 echo "--- 異常刷卡嫌疑人：shadow_cloak ---" >> report.txt，雙箭頭才是接在檔案尾巴。',
      '輸入 cat report.txt，確認警報行和嫌疑人結論都在裡面。',
    ],
    setup: () => shellandiaWorld({ 'watchtower/patrol.log': PATROL_LOG, 'watchtower/gate_scans.txt': GATE_SCANS }, H('watchtower')),
    fog: true,
    reveal: [HOME, H('watchtower')],
    par: 3,
    learned: ['>', '>>', 'cat'],
    outro: '這份戰報滴水不漏！你已經正式晉升為王國的「文字偵探」。接下來，該走出霧語村，認識整座指令王國的真實疆域地圖了！',
    solution: ['grep ALERT patrol.log > report.txt', 'echo "--- 異常刷卡嫌疑人：shadow_cloak ---" >> report.txt', 'cat report.txt'],
    quick: ['grep ALERT patrol.log > report.txt', 'echo "--- 異常刷卡嫌疑人：shadow_cloak ---" >> report.txt', 'cat report.txt'],
  },
  ...UNIX_ADV_LEVELS,
];

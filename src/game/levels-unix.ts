/** UNIX／Linux 路線：探索指令王國 Shellandia（霧語村 → 守望塔 → 法典迴廊 → 迴聲礦坑）。 */
import { HOME } from '../engine/path';
import { H, ev, exists, fileHas, isDir, isFile } from './checks';
import type { Level } from './levels';
import { shellandiaWorld } from './world';

const WAREHOUSE_MAP = '霧語村 → 守望塔 → 法典迴廊 → 白塔城堡\n';
const HERB_DRAFT = '藍螢花 5 朵、月光露 2 瓶\n';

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
      { who: 'note', text: '剛獲得符文石板的你，先搞清楚自己身在何處，再走到霧語村廣場讀出第一封王國通知吧。' },
    ],
    objectives: [
      { text: '施放定位術 `pwd`，確認自己現在的完整位置', check: (s) => ev(s, 'pwd') },
      { text: '施放洞察術 `ls`，看看小屋周圍有哪些地點和物品', check: (s) => ev(s, 'ls', (e) => e.path === HOME) },
      { text: '施放踏步術 `cd village`，走進霧語村廣場', check: (s) => ev(s, 'cd', (e) => e.path === H('village')) },
      { text: '施放詠讀術 `cat royal_notice.txt`，讀出王國的入學通知', check: (s) => ev(s, 'read', (e) => e.path === H('village/royal_notice.txt')) },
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
      { who: 'bran', text: '你就是新來的學徒？正好！巡林用的**月光通行章**被我不小心掉在霧語森林深處的樹洞裡了。' },
      { who: 'cursor', text: '森林裡一層包著一層，可以用 `/` 串接路徑走進去；`cd ..` 退回上一層，直接打 `cd ~` 就能瞬間飛回小屋。' },
      { who: 'cursor', text: '有些藏起來的秘寶名字前面會多一個小點 `.`，普通的 `ls` 看不到，要施放真視術 `ls -a` 才會現形！' },
    ],
    objectives: [
      { text: '走進耳語樹洞 `cd mistwood/lantern_path/hollow`（可一次走進去或一層一層走）', check: (s) => ev(s, 'cd', (e) => e.path === H('mistwood/lantern_path/hollow')) },
      { text: '施放真視術 `ls -a`，找出藏起來的隱藏檔 `.moon_seal.txt`', check: (s) => ev(s, 'ls', (e) => e.all && e.path === H('mistwood/lantern_path/hollow')) },
      { text: '用 `cat .moon_seal.txt` 確認月光通行章上的序號', check: (s) => ev(s, 'read', (e) => e.path === H('mistwood/lantern_path/hollow/.moon_seal.txt')) },
      { text: '回到自己的見習小屋 `~`（例如 `cd ~` 或 `cd ../../..`）', check: (s) => s.world.cwd === HOME, live: true },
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
      { who: 'cursor', text: '拿到通行章後，霧語村撥了一塊空地 `empty_lot` 給你！我們來親手蓋一座小藥棚，順便留一張藥材清單吧。' },
      { who: 'cursor', text: '想蓋新房間用造屋術 `mkdir`，變出空白羊皮紙用喚紙術 `touch`；要把文字寫進檔案，就用回聲術 `echo` 配上封寫術 `>`！' },
      { who: 'note', text: '注意：`echo "內容" > 檔名` 會把文字送進檔案裡，寫完再用 `cat` 檢查一下有沒有寫對。' },
    ],
    objectives: [
      { text: '在空地 `empty_lot` 裡用 `mkdir potion_shed` 蓋好見習藥棚', check: (s) => isDir(s, 'village/empty_lot/potion_shed') },
      { text: '在 `potion_shed` 裡用 `touch ledger.txt` 建立一張空白帳本', check: (s) => isFile(s, 'village/empty_lot/potion_shed/ledger.txt') },
      { text: '用 `echo "星露草 3 束" > supply.txt` 記錄第一筆藥材清單', check: (s) => fileHas(s, 'village/empty_lot/potion_shed/supply.txt', '星露草') },
      { text: '用 `cat supply.txt` 檢查剛寫好的藥材清單', check: (s) => ev(s, 'read', (e) => e.path === H('village/empty_lot/potion_shed/supply.txt')) },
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
      { who: 'bran', text: '糟了！剛剛一陣霧風吹進補給倉房，重要的地圖差點被吹走，門口還堆了一塊發霉的枯木擋路！' },
      { who: 'cursor', text: '這正好練習三招整理魔法：拓印術 `cp` 幫地圖留備份、移物術 `mv` 把草稿搬進架子順便改名、消散術 `rm` 清掉發霉枯木。' },
      { who: 'cursor', text: '提醒一下：`rm` 消散掉的東西不會進資源回收桶，施法前一定要看清楚檔名喔！' },
    ],
    objectives: [
      {
        text: '用 `cp kingdom_map.txt backup/kingdom_map.txt` 把王國地圖拓印一份放進 `backup`',
        check: (s) => fileHas(s, 'village/warehouse/kingdom_map.txt', '白塔城堡') && fileHas(s, 'village/warehouse/backup/kingdom_map.txt', '白塔城堡'),
        live: true,
      },
      {
        text: '用 `mv herb_draft.txt shelf/herb_list.txt` 把藥草草稿搬進 `shelf` 並改名為 `herb_list.txt`',
        check: (s) => !exists(s, 'village/warehouse/herb_draft.txt') && fileHas(s, 'village/warehouse/shelf/herb_list.txt', '藍螢花'),
        live: true,
      },
      {
        text: '用 `rm rotten_wood.txt` 把擋路的發霉枯木消散掉',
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
          'village/warehouse/kingdom_map.txt': WAREHOUSE_MAP,
          'village/warehouse/herb_draft.txt': HERB_DRAFT,
          'village/warehouse/rotten_wood.txt': '（一塊擋在門口的發霉枯木）\n',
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
];

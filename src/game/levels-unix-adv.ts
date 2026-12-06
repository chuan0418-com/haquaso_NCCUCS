/** UNIX／Linux 路線中後段與專家章節：第 3～7 章（共 22 關）。 */
import { HOME } from '../engine/path';
import type { World } from '../engine/types';
import { buildVfs } from '../engine/vfs';
import { H, ev, evSeq, fileHas, readNamed, typed } from './checks';
import type { Level } from './levels';
import { bilingualDocument, shellandiaWorld } from './world';

const GATE_LOG = [
  '[12:01] INFO north_gate patrol ok',
  '[12:08] INFO east_gate lantern refilled',
  '[12:15] INFO west_gate shift change',
  '[12:22] INFO south_gate visitor pass #112',
  '[12:30] INFO north_gate fog level normal',
  '[12:38] INFO east_gate supply wagon entered',
  '[12:45] INFO south_gate barrier check ok',
  '[12:51] WARN south_gate mana fluctuation detected',
  '[12:58] INFO west_gate patrol ok',
  '[13:02] INFO north_gate bell chimed',
  '[13:05] WARN south_gate rune temperature rising',
  '[13:08] INFO east_gate patrol ok',
  '[13:10] WARN south_gate golem_04 approaching gate',
  '[13:12] ERROR south_gate rune overload by golem_04',
  '[13:14] INFO south_gate emergency shield engaged',
].join('\n') + '\n';

const ANCIENT_SPELLS = [
  'SPELL-104 cast shade barrier',
  'NOTE: draft only',
  'SPELL-208 dispel shade mist',
  'FAKE-99 not a spell',
  'SPELL-315 bind shade core',
].join('\n') + '\n';

const ORE_LEDGER = [
  'star_copper shaft_a 120',
  'moon_silver shaft_b 85',
  'rune_quartz shaft_a 195',
  'deep_iron shaft_c 100',
].join('\n') + '\n';

const BEACONS_JSON =
  JSON.stringify({
    kingdom: 'Shellandia',
    beacons: [
      { name: 'north_spire', status: 'ok', mana: 92 },
      { name: 'mist_beacon', status: 'warning', mana: 28 },
      { name: 'echo_tower', status: 'warning', mana: 15 },
      { name: 'white_keep', status: 'ok', mana: 99 },
    ],
  }) + '\n';

function kingdomFs(extra: Record<string, string | null> = {}, cwd = '/'): World {
  const fs = buildVfs('/', {
    'etc/motd': bilingualDocument('歡迎蒞臨指令王國 Shellandia！所有設定檔皆妥善歸檔於 /etc。\n', "Welcome to Shellandia! Find the kingdom’s system configuration under /etc."),
    'etc/kingdom.conf': 'KINGDOM_NAME=Shellandia\nTIMEZONE=Asia/Taipei\nMAGIC_MODE=strict\n',
    'bin/ls': '# 內建咒語：洞察術\n',
    'bin/cat': '# 內建咒語：詠讀術\n',
    'bin/grep': '# 內建咒語：尋跡術\n',
    'bin/mkdir': '# 內建咒語：造屋術\n',
    'var/log/gate.log': GATE_LOG,
    'var/log/guard.log': '[08:00] INFO 晨間換班完畢\n[12:00] INFO 午間巡邏正常\n',
    'tmp/': null,
    'home/apprentice/satchel/': null,
    'root/royal_edict.txt': bilingualDocument('【國王密令】授予見習學徒王國系統維護權限！\n', "Royal decree: The apprentice is authorized to maintain the kingdom’s systems."),
    ...extra,
  });
  fs.setMode('/root', 0o700);
  fs.setOwner('/root', 'root');
  fs.setMode('/root/royal_edict.txt', 0o600);
  fs.setOwner('/root/royal_edict.txt', 'root');
  fs.setOwner('/etc/kingdom.conf', 'root');
  return { fs, cwd, git: null };
}

export const UNIX_ADV_LEVELS: Level[] = [
  // ───── 第 3 章：王國地圖——Linux 目錄結構 ─────
  {
    id: 'unix-3-1',
    stage: 'unix-3',
    title: '根源聖域、法典迴廊與咒語庫',
    scene: 'root_sanctum',
    story: [
      { who: 'king', text: '歡迎來到世界樹的根部 `/`——**根源聖域**！整座指令王國的每個地點，都是從這條斜線 `/` 往下長出來的。先環顧四周，看看聖域底下長出了哪些區域吧。' },
      { who: 'cursor', text: '在真實 Linux 裡，每個頂層資料夾都有固定分工：`/etc` 放王國法典與系統設定、`/bin` 放基礎咒語工具、`/home` 才是大家住的地方。以 `/` 開頭的路徑叫「絕對路徑」，站在哪裡都能直接用！' },
      { who: 'king', text: '接著到法典迴廊 `/etc`，把裡面的兩份文件——王國每日公告和王國核心設定——都讀一遍，最後再順路看看 `/bin` 咒語藏書閣收了哪些咒語。' },
    ],
    objectives: [
      { text: '用 `ls /` 一覽根源聖域下的王國全貌', clue: '環顧根源聖域的王國全貌', check: (s) => ev(s, 'ls', (e) => e.path === '/') },
      { text: '用 `cat /etc/motd` 閱讀王國今日公告', clue: '讀出法典迴廊的每日公告', check: (s) => ev(s, 'read', (e) => e.path === '/etc/motd') },
      { text: '用 `cat /etc/kingdom.conf` 閱讀王國核心設定檔', clue: '讀出王國的核心設定檔', check: (s) => ev(s, 'read', (e) => e.path === '/etc/kingdom.conf') },
      { text: '用 `ls /bin` 看看王國咒語藏書閣裡收錄了哪些基礎指令', clue: '看看咒語藏書閣的收藏', check: (s) => ev(s, 'ls', (e) => e.path === '/bin') },
    ],
    hints: [
      '輸入 ls / 就能看到根目錄底下的 etc、bin、home、var、tmp、root。',
      '以 / 開頭是絕對路徑，直接輸入 cat /etc/motd 就能讀取。',
      '再輸入 cat /etc/kingdom.conf 讀取王國設定檔。',
      '最後輸入 ls /bin 看看內建指令藏書閣！',
    ],
    setup: () => kingdomFs({}, '/'),
    fog: true,
    reveal: ['/'],
    par: 4,
    learned: ['/', '/etc', '/bin'],
    outro: '看懂了吧？以後進到任何一台 Linux 伺服器，只要看到 `/etc` 就知道去那裡找設定檔，看到 `/bin` 就知道裡面是基本工具！',
    solution: ['ls /', 'cat /etc/motd', 'cat /etc/kingdom.conf', 'ls /bin'],
    quick: ['ls /', 'cat /etc/motd', 'cat /etc/kingdom.conf', 'ls /bin'],
  },
  {
    id: 'unix-3-2',
    stage: 'unix-3',
    title: '直搗守望塔日誌庫 /var/log',
    scene: 'var_log',
    story: [
      { who: 'bran', text: '王國所有會持續變動的紀錄，統一存放在 `/var/log`——這就是**守望塔日誌庫**！' },
      { who: 'cursor', text: '`var` 是 variable（會變動的資料）的縮寫。每次城門開關、魔像報錯、或是有外人敲門，系統都會自動寫進 `/var/log` 底下的 `.log` 檔。' },
      { who: 'bran', text: '剛才南門的結界閃了一下！你親自走進日誌庫，先看看裡面有哪些日誌，再翻開城門日誌的最後 5 行看最新動靜，最後把所有標著 `ERROR` 的報錯行揪出來！' },
    ],
    objectives: [
      { text: '用 `cd /var/log` 走到守望塔日誌庫並用 `ls` 查看日誌清單', clue: '走進日誌庫查看日誌清單', check: (s) => ev(s, 'cd', (e) => e.path === '/var/log') && ev(s, 'ls', (e) => e.path === '/var/log') },
      {
        text: '用 `tail -n 5 gate.log` 查看南門最近發生的 5 筆事件',
        clue: '查看城門日誌最新的動靜',
        check: (s) =>
          ev(s, 'cmd', (e) => e.name === 'tail' && e.code === 0) &&
          (typed(s, /\btail\b.*gate\.log/) || typed(s, /\bcat\b.*gate\.log.*\|\s*tail\b/)) &&
          ev(s, 'read', (e) => e.path === '/var/log/gate.log'),
      },
      { text: '用 `grep ERROR gate.log` 精準列出報錯紀錄', clue: '揪出城門日誌裡的報錯紀錄', check: (s) => ev(s, 'grep', (e) => e.pattern.includes('ERROR') && e.hits >= 1) },
    ],
    hints: [
      '先輸入 cd /var/log 移動到日誌庫，再輸入 ls 看看有哪些檔案。',
      '輸入 tail -n 5 gate.log 查看最新 5 筆事件。',
      '輸入 grep ERROR gate.log 抓出南門過載的報錯行！',
    ],
    setup: () => kingdomFs({}, HOME),
    fog: true,
    reveal: [HOME],
    known: ['/var/log'],
    par: 4,
    learned: ['/var/log', 'tail', 'grep'],
    outro: '抓到兇手了，是 4 號魔像讓南門過載！記住：在 Linux 世界裡，服務出狀況第一時間就往 `/var/log` 跑準沒錯。',
    solution: ['cd /var/log', 'ls', 'tail -n 5 gate.log', 'grep ERROR gate.log'],
    quick: ['cd /var/log', 'ls', 'tail -n 5 gate.log', 'grep ERROR gate.log'],
  },
  {
    id: 'unix-3-3',
    stage: 'unix-3',
    title: '搶救晨露營地 /tmp 的重要卷軸',
    scene: 'tmp_camp',
    story: [
      { who: 'mog', text: '喂，學徒！你是不是把新畫好的礦坑藍圖忘在**晨露營地 `/tmp`** 裡了？' },
      { who: 'cursor', text: '糟糕！`/tmp`（temporary）是暫存目錄，只要王國一到黎明重新開機，清風就會把 `/tmp` 裡的東西全部掃光光！' },
      { who: 'mog', text: '天快亮了！先看看營地裡還留著哪些東西，把藍圖搬回你家目錄的冒險行囊裡，再把那張被露水淋濕的廢紙清掉。' },
      { who: 'cursor', text: '搬完別忘了讀一下行囊裡的藍圖內容，確認文字沒有被露水暈開！' },
    ],
    objectives: [
      { text: '用 `ls /tmp` 確認晨露營地裡有哪些暫存檔', clue: '看看晨露營地留了什麼', check: (s) => ev(s, 'ls', (e) => e.path === '/tmp') },
      {
        text: '用 `mv /tmp/mine_blueprint.txt ~/satchel/` 把藍圖搶救回行囊',
        clue: '把礦坑藍圖搶救回行囊',
        check: (s) => !s.world.fs.exists('/tmp/mine_blueprint.txt') && (s.world.fs.read(H('satchel/mine_blueprint.txt')) ?? '').includes('星銅支架'),
        live: true,
      },
      { text: '用 `rm /tmp/junk_note.tmp` 清理掉營地裡的廢紙', clue: '清掉營地裡的濕廢紙', check: (s) => !s.world.fs.exists('/tmp/junk_note.tmp'), live: true },
      { text: '用 `cat ~/satchel/mine_blueprint.txt` 讀出藍圖內容，確認字跡完好', clue: '讀出收進囊中的藍圖確認完好', check: (s) => evSeq(s, (e) => e.type === 'mv', (e) => e.type === 'read' && e.path === H('satchel/mine_blueprint.txt')) },
    ],
    hints: [
      '先輸入 ls /tmp 查看暫存區裡有什麼。',
      '輸入 mv /tmp/mine_blueprint.txt ~/satchel/ 把重要藍圖搬回家目錄。',
      '輸入 rm /tmp/junk_note.tmp 清掉廢紙。',
      '最後輸入 cat ~/satchel/mine_blueprint.txt 讀出藍圖內容確認完好！',
    ],
    setup: () =>
      kingdomFs(
        {
          'tmp/mine_blueprint.txt': bilingualDocument('【迴聲礦坑防塌藍圖】第三坑道需加裝星銅支架。\n', "Echo Mine stabilization plan: Install star-copper supports in the third shaft."),
          'tmp/junk_note.tmp': '（被露水淋濕的廢紙）\n',
        },
        HOME,
      ),
    fog: true,
    reveal: [HOME, H('satchel')],
    known: ['/tmp'],
    par: 4,
    learned: ['/tmp', '/home', 'mv', 'rm'],
    outro: '呼，千鈞一髮！以後記住：暫時要丟的檔案才放 `/tmp`，重要的作品永遠存在 `/home` 底下的家目錄裡！',
    solution: ['ls /tmp', 'mv /tmp/mine_blueprint.txt ~/satchel/', 'rm /tmp/junk_note.tmp', 'cat ~/satchel/mine_blueprint.txt'],
    quick: ['ls /tmp', 'mv /tmp/mine_blueprint.txt ~/satchel/', 'rm /tmp/junk_note.tmp', 'cat ~/satchel/mine_blueprint.txt'],
  },
  // ───── 第 4 章：權限、王璽與法師環境 ─────
  {
    id: 'unix-4-1',
    stage: 'unix-4',
    title: '解開 Permission denied 封印',
    scene: 'king_vault',
    story: [
      { who: 'bran', text: '這份封印地圖怎麼打不開？一唸詠讀術就被石板彈回紅字 `Permission denied`！' },
      { who: 'cursor', text: '快用**詳查術 `ls -l`** 看左邊那串像密碼的符號：`r` 讀、`w` 寫、`x` 執行！三組分別管**擁有者（u）、公會群組（g）、其他路人（o）**。' },
      { who: 'cursor', text: '看出來了嗎？地圖的三組權限全被鎖死，旁邊那顆開門法珠（一份 `.sh` 卷軸）也少了執行權限 `x`。**解封術 `chmod`** 用 `+` 加上權限、`-` 拿掉權限，後面再接檔名就行！' },
      { who: 'bran', text: '先替地圖解開讀取封印，把密道線索讀給我聽；再替開門法珠加上執行權限，寶庫外門就靠它了！' },
    ],
    objectives: [
      { text: '先試著 `cat sealed_map.txt` 體驗 `Permission denied`，並用 `ls -l` 查看權限', clue: '查看封印卷軸的權限狀態', check: (s) => ev(s, 'ls', (e) => e.long) },
      { text: '用 `chmod +r sealed_map.txt`（或 `chmod 644`）解封，再 `cat sealed_map.txt` 讀出密道線索', clue: '解開地圖封印並讀出線索', check: (s) => s.world.fs.can(H('vault_gate/sealed_map.txt'), 'r') && ev(s, 'read', (e) => e.path === H('vault_gate/sealed_map.txt')) },
      { text: '用 `chmod +x open_gate.sh` 替開門法珠加上執行權限', clue: '替開門法珠解開執行封印', check: (s) => s.world.fs.can(H('vault_gate/open_gate.sh'), 'x'), live: true },
    ],
    hints: [
      '先輸入 cat sealed_map.txt 看看權限不足錯誤，再輸入 ls -l 觀察權限欄。',
      '輸入 chmod +r sealed_map.txt 加上讀取權限，接著輸入 cat sealed_map.txt 讀出內容。',
      '最後輸入 chmod +x open_gate.sh 解開執行封印！',
    ],
    setup: () => {
      const w = shellandiaWorld(
        {
          'vault_gate/sealed_map.txt': bilingualDocument('密道入口在北塔第三根石柱後方。\n', "The passage entrance is behind the third pillar of the north tower."),
          'vault_gate/open_gate.sh': '#!/bin/bash\necho "寶庫外門已轟隆開啟！"\n',
        },
        H('vault_gate'),
      );
      w.fs.setMode(H('vault_gate/sealed_map.txt'), 0o000);
      w.fs.setMode(H('vault_gate/open_gate.sh'), 0o644);
      return w;
    },
    fog: true,
    reveal: [HOME, H('vault_gate')],
    par: 5,
    learned: ['ls -l', 'chmod +r', 'chmod +x'],
    outro: '搞定！以後看到 `Permission denied` 別再慌張：先 `ls -l` 看缺了 `r`、`w` 還是 `x`，再用 `chmod` 精準解封就對了！',
    solution: ['cat sealed_map.txt', 'ls -l', 'chmod +r sealed_map.txt', 'cat sealed_map.txt', 'chmod +x open_gate.sh'],
    quick: ['cat sealed_map.txt', 'ls -l', 'chmod +r sealed_map.txt', 'cat sealed_map.txt', 'chmod +x open_gate.sh'],
  },
  {
    id: 'unix-4-2',
    stage: 'unix-4',
    title: '向阿爾文國王借王璽：sudo 與 su',
    scene: 'king_vault',
    story: [
      { who: 'king', text: '學徒，朕的密令卷軸收在國王寶庫 `/root` 裡，只有最高管理者 **`root`** 才能碰，普通學徒硬闖只會吃閉門羹。' },
      { who: 'cursor', text: '先用**顯名術 `whoami`** 和**驗印術 `id`** 確認自己現在的身分。想臨時執行一次國王等級的咒語，就在整句咒語最前面加上**借璽術 `sudo`**！' },
      { who: 'king', text: '讀完密令，再試試**化身術 `su`**：後面接上成員名稱，就能化身成那個人。去當一下守望衛兵 `guard`，確認身分真的變了，再用 `exit` 安全變回學徒——平常別一直頂著別人的身分到處亂晃喔！' },
    ],
    objectives: [
      { text: '用 `whoami` 與 `id` 確認目前登入身分為 `apprentice`', clue: '確認自己目前的身分', check: (s) => ev(s, 'cmd', (e) => e.name === 'whoami' && e.code === 0) && ev(s, 'extra', (e) => e.name === 'id' && e.ok) },
      { text: '用 `sudo cat /root/royal_edict.txt` 借用王璽成功讀出國王密令', clue: '借用王璽讀出國王密令', check: (s) => ev(s, 'extra', (e) => e.name === 'sudo' && e.ok) && ev(s, 'read', (e) => e.path === '/root/royal_edict.txt') },
      {
        text: '用 `su guard` 切換身分體驗（可打 `whoami` 確認），再用 `exit` 安全切回 `apprentice`',
        clue: '化身衛兵後安全變回學徒',
        check: (s) => ev(s, 'extra', (e) => e.name === 'su' && e.ok) && ev(s, 'extra', (e) => e.name === 'su-exit' && e.ok) && (s.world.user ?? 'apprentice') === 'apprentice',
        live: true,
      },
    ],
    hints: [
      '先輸入 whoami 與 id 查看自己的使用者與群組編號。',
      '試著 cat /root/royal_edict.txt（會被拒絕），接著輸入 sudo cat /root/royal_edict.txt 借王璽讀取。',
      '輸入 su guard 切換成衛兵身分，再打 whoami 看看提示字元變化，最後打 exit 返回 apprentice！',
    ],
    setup: () => kingdomFs({}, HOME),
    fog: true,
    reveal: [HOME, '/root'],
    par: 7,
    learned: ['whoami', 'id', 'sudo', 'su'],
    outro: '能力越大，責任越大！記住 Linux 黃金法則：平常當普通人，真的需要改系統時才用 `sudo` 借一下王璽，用完立刻歸還！',
    solution: ['whoami', 'id', 'cat /root/royal_edict.txt', 'sudo cat /root/royal_edict.txt', 'su guard', 'whoami', 'exit'],
    quick: ['whoami', 'id', 'sudo cat /root/royal_edict.txt', 'su guard', 'exit'],
  },
  {
    id: 'unix-4-3',
    stage: 'unix-4',
    title: '移交鑰匙與封緊密函袋：chown 與 .env',
    scene: 'king_vault',
    story: [
      { who: 'bran', text: '兩件大事！第一，守望塔鑰匙的擁有者被登記成 `root`，請把它交回給你自己（`apprentice`）。' },
      { who: 'cursor', text: '這要用**易主術 `chown`**，格式是「`chown 新主人 檔名`」；不過更改所有權是國王等級的事，記得先借王璽！' },
      { who: 'bran', text: '第二，這裡藏著一個機密密函袋 `.env`，現在誰都能偷看。請把它鎖成「只有擁有者能讀寫、其他人什麼都不能做」，再把袋子裡記載的王國執行環境 `KINGDOM_ENV` 用 `export` 銘刻成環境變數，最後喚出來給我看看有沒有生效！' },
      { who: 'cursor', text: '數字權限口訣：讀 `4`、寫 `2`、執行 `1`，加起來就是一組權限，三個數字依序管擁有者、群組、其他人。變數前面加 `$` 就能喚出它的值，配上回聲術就唸得出來！' },
    ],
    objectives: [
      { text: '用 `sudo chown apprentice tower_key.txt` 把鑰匙所有權改回 `apprentice`', clue: '把守望塔鑰匙交回自己', check: (s) => s.world.fs.owner(H('vault_gate/tower_key.txt')) === 'apprentice', live: true },
      { text: '用 `chmod 600 .env` 把密函袋權限鎖成 `600`（`-rw-------`）', clue: '把密函袋鎖成只有自己能讀', check: (s) => s.world.fs.mode(H('vault_gate/.env')) === 0o600, live: true },
      {
        text: '用 `export KINGDOM_ENV=production` 匯出環境變數，並用 `echo $KINGDOM_ENV` 驗證',
        clue: '銘刻環境氣場並確認生效',
        check: (s) => s.world.sh?.vars.KINGDOM_ENV === 'production' && !!s.world.sh?.exported.includes('KINGDOM_ENV') && ev(s, 'expand', (e) => e.name === 'KINGDOM_ENV'),
      },
    ],
    hints: [
      '輸入 sudo chown apprentice tower_key.txt 移交所有權。',
      '輸入 chmod 600 .env 把機密檔鎖緊成只有自己能讀寫。',
      '輸入 export KINGDOM_ENV=production，再輸入 echo $KINGDOM_ENV 驗證！',
    ],
    setup: () => {
      const w = shellandiaWorld(
        {
          'vault_gate/tower_key.txt': bilingualDocument('北塔主門鑰匙編號 #07\n', "North tower main gate key #07."),
          'vault_gate/.env': '# 遊戲模擬環境設定\nKINGDOM_ENV=production\nGUILD_TOKEN=demo-token-999\n',
        },
        H('vault_gate'),
      );
      w.fs.setOwner(H('vault_gate/tower_key.txt'), 'root');
      w.fs.setMode(H('vault_gate/.env'), 0o644);
      return w;
    },
    fog: true,
    reveal: [HOME, H('vault_gate')],
    par: 4,
    learned: ['chown', 'chmod 600', 'export'],
    outro: '漂亮！檔案所有權、私密權限 `600`、環境變數 `export` 三招一氣呵成——這可是部署伺服器時最常遇到的實戰組合！',
    solution: ['sudo chown apprentice tower_key.txt', 'chmod 600 .env', 'export KINGDOM_ENV=production', 'echo $KINGDOM_ENV'],
    quick: ['sudo chown apprentice tower_key.txt', 'chmod 600 .env', 'export KINGDOM_ENV=production', 'echo $KINGDOM_ENV'],
  },
  {
    id: 'unix-4-4',
    stage: 'unix-4',
    title: '訂製法袍內襯：.bashrc、PATH 與 alias',
    scene: 'etc_codex',
    story: [
      { who: 'elin', text: '每次重開符文石板，設好的快捷咒語就忘光了好煩對吧？所以每個資深法師都會把個人習慣縫進家目錄的隱藏檔 **`~/.bashrc`**（法袍內襯）裡！' },
      { who: 'cursor', text: '**咒徑 `PATH`** 是石板找咒語時會翻的資料夾清單，用冒號 `:` 隔開；想多加一個資料夾，就寫成 `export PATH="新資料夾:$PATH"`，把它排在最前面。' },
      { who: 'cursor', text: '**咒語捷徑 `alias`** 能幫落落長的咒語取個超短綽號，格式是 `alias 綽號=\'原本的咒語\'`。' },
      { who: 'elin', text: '你的自訂法器放在家目錄的工具箱資料夾裡。請在法袍內襯尾巴補上兩項設定：把那個工具箱（用 `$HOME` 開頭寫）加進咒徑、替 `ls -la` 取個綽號叫 `ll`。可以用續寫術 `>>` 追加，也可以用 `edit` 打開內建編輯器直接寫。' },
      { who: 'elin', text: '寫好後用 `source` 把法袍內襯重新載入，設定才會立刻生效；最後直接喊出 `ll` 和法器的名字，兩個都要能動喔！' },
    ],
    objectives: [
      {
        text: '把 `export PATH="$HOME/my_tools:$PATH"` 與 `alias ll=\'ls -la\'` 追加進 `~/.bashrc`',
        clue: '把咒徑和咒語捷徑縫進內襯',
        check: (s) => {
          const c = s.world.fs.read(H('.bashrc')) ?? '';
          return c.includes('my_tools') && c.includes('PATH') && c.includes('alias ll=');
        },
        live: true,
      },
      { text: '用 `source ~/.bashrc` 重新載入個人設定', clue: '讓法袍內襯的新設定生效', check: (s) => ev(s, 'script', (e) => e.via === 'source' && e.path === H('.bashrc')) },
      { text: '直接輸入 `ll` 測試別名，並直接輸入 `greet` 呼叫 `~/my_tools` 裡的自訂工具', clue: '試用新捷徑和自訂法器', check: (s) => ev(s, 'extra', (e) => e.name === 'alias-run' && e.args[0] === 'll' && e.ok) && ev(s, 'script', (e) => e.path === H('my_tools/greet') && e.code === 0) },
    ],
    hints: [
      '先 cat ~/.bashrc 看原檔，再用 >> 追加兩行：echo \'export PATH="$HOME/my_tools:$PATH"\' >> ~/.bashrc 與 echo "alias ll=\'ls -la\'" >> ~/.bashrc。',
      '輸入 source ~/.bashrc 讓新設定立刻生效。',
      '直接輸入 ll 與 greet（不用打 ./my_tools/greet）測試兩者都成功！',
    ],
    setup: () => {
      const w = shellandiaWorld(
        {
          '.bashrc': '# 學徒的個人法袍內襯設定檔\nexport KINGDOM_LANG=zh_TW\n',
          'my_tools/greet': '#!/bin/bash\necho "★ 星符工坊自訂法器運作正常！"\n',
        },
        HOME,
      );
      w.fs.setMode(H('my_tools/greet'), 0o755);
      return w;
    },
    fog: true,
    reveal: [HOME, H('my_tools')],
    par: 6,
    learned: ['.bashrc', 'PATH', 'alias', 'source'],
    outro: '一聲 `greet` 直接發動自訂工具、一聲 `ll` 瞬間展開所有隱藏檔與權限——現在這塊符文石板真正變成你的專屬法器了！',
    solution: [
      'cat ~/.bashrc',
      'echo \'export PATH="$HOME/my_tools:$PATH"\' >> ~/.bashrc',
      'echo "alias ll=\'ls -la\'" >> ~/.bashrc',
      'source ~/.bashrc',
      'll',
      'greet',
    ],
    quick: ['cat ~/.bashrc', 'echo \'export PATH="$HOME/my_tools:$PATH"\' >> ~/.bashrc', 'echo "alias ll=\'ls -la\'" >> ~/.bashrc', 'source ~/.bashrc', 'll', 'greet'],
  },
  // ───── 第 5 章：魔像鎮壓——程序管理 ─────
  {
    id: 'unix-5-1',
    stage: 'unix-5',
    title: '靈視找出暴走魔像：ps 與 top',
    scene: 'echomine',
    story: [
      { who: 'bran', text: '警報！鑄造場裡的魔像集體冒煙了，王國魔力負載飆到 99%，石板都快卡頓啦！' },
      { who: 'cursor', text: '正在執行的每個程式都叫「程序（Process）」，每一隻都有獨一無二的編號 **`PID`**！' },
      { who: 'cursor', text: '快施放**靈視術 `ps`**（加上 `aux` 連別人的魔像也一併列出），再用**全景靈視 `top`** 看看是誰在狂吃魔力（CPU）。' },
      { who: 'bran', text: '找到 CPU 飆破 90% 的暴走魔像後，把牠的 PID 數字寫進通報單 `target_pid.txt`，我好派人去處理！' },
    ],
    objectives: [
      { text: '用 `ps aux` 列出所有正在運作的程序與它們的 PID', clue: '列出所有運作中的魔像', check: (s) => ev(s, 'extra', (e) => e.name === 'ps' && e.ok) },
      { text: '用 `top` 觀察魔力消耗排行，找出暴走魔像的 PID', clue: '觀察魔力消耗排行榜', check: (s) => ev(s, 'extra', (e) => e.name === 'top' && e.ok) },
      { text: '把暴走魔像 PID（`418`）記進通報單：`echo "418" > target_pid.txt`', clue: '把暴走魔像編號寫進通報單', check: (s) => fileHas(s, 'foundry/target_pid.txt', '418'), live: true },
    ],
    hints: [
      '輸入 ps aux 列出所有正在運作的魔像程序。',
      '輸入 top 看看最上方吃掉 94.6% CPU 的 runaway_golem，它的 PID 是 418。',
      '輸入 echo "418" > target_pid.txt 完成通報！',
    ],
    setup: () => {
      const w = shellandiaWorld({ 'foundry/README.txt': bilingualDocument('魔像鑄造場：發現過載程序請立刻記錄 PID 通報。\n', 'Golem Foundry: Record the PID of any overloaded process.') }, H('foundry'));
      w.procs = [
        { pid: 101, user: 'root', cpu: 0.2, mem: 0.8, cmd: 'kernel_heart', state: 'running' },
        { pid: 204, user: 'guard', cpu: 1.1, mem: 1.4, cmd: 'lantern_daemon', state: 'running' },
        { pid: 418, user: 'apprentice', cpu: 94.6, mem: 38.2, cmd: 'runaway_golem', state: 'running' },
        { pid: 502, user: 'guard', cpu: 2.0, mem: 2.1, cmd: 'mist_scanner', state: 'running' },
      ];
      return w;
    },
    fog: true,
    reveal: [HOME, H('foundry')],
    par: 3,
    learned: ['ps aux', 'top', 'PID'],
    outro: '鎖定 418 號暴走魔像了！知道敵人的 PID，下一關就輪到我們施放停機印！',
    solution: ['ps aux', 'top', 'echo "418" > target_pid.txt'],
    quick: ['ps aux', 'top', 'echo "418" > target_pid.txt'],
  },
  {
    id: 'unix-5-2',
    stage: 'unix-5',
    title: '停機印與強制封印：kill 與 kill -9',
    scene: 'echomine',
    story: [
      { who: 'bran', text: '鑄造場裡同時有兩隻失控魔像：輕度當機的 `runaway_golem`，和完全卡死、誰都不理的 `stubborn_golem`！牠們的 PID 都抄在警報單上，用靈視術也查得到。' },
      { who: 'cursor', text: '一般情況先有禮貌地施放**停機印 `kill`**，後面接 PID，送出 `SIGTERM` 請魔像收好資料自己關機。' },
      { who: 'cursor', text: '如果魔像卡死到完全聽不見，才在停機印後面加上 `-9`，使出終極的**強制封印**（`SIGKILL`），直接拔掉牠的魔力核心！' },
      { who: 'bran', text: '兩隻都停下來之後，再用靈視術複查一次，確認現場真的清淨了！' },
    ],
    objectives: [
      { text: '用 `kill 418` 溫和停止 `runaway_golem`', clue: '讓輕度當機的魔像安全停機', check: (s) => s.world.procs?.find((p) => p.pid === 418)?.state === 'stopped', live: true },
      { text: '用 `kill -9 666` 強制封印卡死的 `stubborn_golem`', clue: '強制封印卡死的頑固魔像', check: (s) => s.world.procs?.find((p) => p.pid === 666)?.state === 'stopped' && ev(s, 'extra', (e) => e.name === 'kill' && e.args.some((a) => a.includes('9'))), live: true },
      { text: '兩隻魔像都停止後，再用 `ps aux` 複查現場已恢復清淨', clue: '複查現場是否恢復清淨', check: (s) => evSeq(s, (e) => e.type === 'extra' && e.name === 'kill' && e.args.includes('666'), (e) => e.type === 'extra' && e.name === 'ps') },
    ],
    hints: [
      '輸入 kill 418 讓輕度當機的 418 號魔像安全停機。',
      '輸入 kill -9 666 強制封印拒絕停機的 666 號頑固魔像。',
      '最後輸入 ps aux 確認兩隻暴走魔像都已經從名單消失！',
    ],
    setup: () => {
      const w = shellandiaWorld({ 'foundry/alert.txt': bilingualDocument('暴走名單：PID 418 (runaway_golem)、PID 666 (stubborn_golem)\n', "Runaway processes: PID 418 (runaway_golem) and PID 666 (stubborn_golem).") }, H('foundry'));
      w.procs = [
        { pid: 101, user: 'root', cpu: 0.2, mem: 0.8, cmd: 'kernel_heart', state: 'running' },
        { pid: 418, user: 'apprentice', cpu: 82.0, mem: 22.0, cmd: 'runaway_golem', state: 'running' },
        { pid: 666, user: 'apprentice', cpu: 99.1, mem: 45.0, cmd: 'stubborn_golem', state: 'stubborn' },
      ];
      return w;
    },
    fog: true,
    reveal: [HOME, H('foundry')],
    par: 3,
    learned: ['kill', 'kill -9'],
    outro: '魔力負載瞬間降回 3%！記住口訣：先禮後兵——先用 `kill` 給程式體面退場的機會，真的救不回來才動用 `kill -9`！',
    solution: ['kill 418', 'kill -9 666', 'ps aux'],
    quick: ['kill 418', 'kill -9 666', 'ps aux'],
  },
  {
    id: 'unix-5-3',
    stage: 'unix-5',
    title: '分身施法：背景工作 & 與 jobs',
    scene: 'echomine',
    story: [
      { who: 'elin', text: '有時候某道咒語要跑好幾十秒（像掃描整片霧語森林的 `mist_scan`），如果傻傻等它跑完，你就什麼別的事都不能做了！' },
      { who: 'cursor', text: '只要在指令最後面多加一個 **`&`**（**分身施法**），石板就會派分身去背景慢慢跑，立刻把輸入列還給你！' },
      { who: 'elin', text: '把霧氣掃描交給分身去背景跑，再唸**分身名冊 `jobs`** 偷看分身們的工作狀況。' },
      { who: 'elin', text: '趁分身在背景忙，你在前景寫一張巡檢備忘 `memo.txt`，隨手記一句「背景掃描進行中」之類的進度就好。' },
    ],
    objectives: [
      { text: '用 `mist_scan &` 把霧氣掃描丟到背景執行', clue: '派分身到背景掃描霧氣', check: (s) => ev(s, 'extra', (e) => e.name === 'bg' && e.args[0] === 'mist_scan') },
      { text: '用 `jobs` 查看正在背景工作的分身清單', clue: '查看分身名冊的工作狀況', check: (s) => ev(s, 'extra', (e) => e.name === 'jobs' && e.ok) },
      { text: '同時在前景建立一張巡檢備忘：`echo "背景掃描進行中" > memo.txt`', clue: '在前景寫好巡檢備忘', check: (s) => (s.world.fs.read(H('foundry/memo.txt')) ?? '').trim().length > 0, live: true },
    ],
    hints: [
      '輸入 mist_scan &（結尾加 &）把掃描派去背景執行。',
      '輸入 jobs 查看分身名冊裡的背景工作。',
      '最後輸入 echo "背景掃描進行中" > memo.txt 建立前景備忘！',
    ],
    setup: () => shellandiaWorld({ 'foundry/README.txt': bilingualDocument('可使用 mist_scan & 在背景掃描霧氣。\n', 'Run mist_scan & to scan the fog in the background.') }, H('foundry')),
    fog: true,
    reveal: [HOME, H('foundry')],
    par: 3,
    learned: ['&', 'jobs'],
    outro: '一邊讓分身掃描森林、一邊寫筆記，效率直接翻倍！這就是多工處理的魅力！',
    solution: ['mist_scan &', 'jobs', 'echo "背景掃描進行中" > memo.txt'],
    quick: ['mist_scan &', 'jobs', 'echo "背景掃描進行中" > memo.txt'],
  },
  // ───── 第 6 章：工匠工具箱 ─────
  {
    id: 'unix-6-1',
    stage: 'unix-6',
    title: '工坊召喚：用 apt 安裝新法器',
    scene: 'bin_library',
    story: [
      { who: 'mog', text: '學徒，想進迴聲礦坑修符文石碑，光靠內建咒語可不夠，還少了一套地脈掃描儀 `rune-radar`！' },
      { who: 'cursor', text: '在 Ubuntu／Debian 系的 Linux 王國裡，裝新工具不用到處找網頁下載，只要向官方工坊唸出**工坊召喚 `apt`**：`update` 更新工坊型錄、`install 套件名` 把法器召喚到位。' },
      { who: 'mog', text: '動到工坊是國王等級的事，記得借王璽！先更新型錄再召喚，裝好後直接喊法器的名字試跑一次，看看靈不靈！' },
    ],
    objectives: [
      { text: '用 `sudo apt update` 更新王國官方工坊清單', clue: '更新王國工坊的型錄', check: (s) => !!s.world.aptUpdated },
      { text: '用 `sudo apt install rune-radar` 安裝地脈掃描儀', clue: '召喚地脈掃描儀到位', check: (s) => !!s.world.pkgs?.includes('rune-radar') },
      { text: '執行剛裝好的 `rune-radar` 測試法器', clue: '試跑新法器看看靈不靈', check: (s) => ev(s, 'extra', (e) => e.name === 'rune-radar' && e.ok) },
    ],
    hints: [
      '輸入 sudo apt update 更新套件型錄。',
      '輸入 sudo apt install rune-radar 安裝地脈掃描儀。',
      '直接輸入 rune-radar 測試剛剛召喚好的新工具！',
    ],
    setup: () => shellandiaWorld({ 'workshop/catalog.txt': bilingualDocument('推薦工具：rune-radar（地脈掃描儀）\n', "Recommended package: rune-radar, the ley-line scanner.") }, H('workshop')),
    fog: true,
    reveal: [HOME, H('workshop')],
    par: 3,
    learned: ['sudo apt update', 'sudo apt install'],
    outro: '痛快！兩行咒語就召喚好新工具——以後你在真實 Linux 裝 Python、Git、Node 或任何開發工具，都是用這套套件管理邏輯！',
    solution: ['sudo apt update', 'sudo apt install rune-radar', 'rune-radar'],
    quick: ['sudo apt update', 'sudo apt install rune-radar', 'rune-radar'],
  },
  {
    id: 'unix-6-2',
    stage: 'unix-6',
    title: '行囊封箱術：tar 與 gzip',
    scene: 'bin_library',
    story: [
      { who: 'mog', text: '礦坑補給隊急著要補給箱裡的三份卷軸，零散帶著太容易掉，請用**行囊封箱術 `tar`** 把整個補給箱資料夾壓成一顆 `.tar.gz` 魔法膠囊，名字隨你取！' },
      { who: 'cursor', text: '`tar` 參數口訣超好背：`-c` 打包、`-x` 解包、`-z` 用 gzip 壓縮、`-f` 指定檔名。打包是「`tar -czf 膠囊名 要打包的資料夾`」，解包是「`tar -xzf 膠囊名`」！' },
      { who: 'mog', text: '打好包後把膠囊搬進出貨區拆開驗證，再清點一次，確認三份補給卷軸一份都沒少！' },
    ],
    objectives: [
      { text: '用 `tar -czf supply.tar.gz supply_pack` 打包壓縮補給箱', clue: '把補給卷軸封箱壓縮', check: (s) => ev(s, 'extra', (e) => e.name === 'tar' && e.ok && e.args.some((a) => a.includes('c'))) },
      { text: '把 `supply.tar.gz` 搬進 `deliver/` 並用 `tar -xzf supply.tar.gz` 解包', clue: '在出貨區拆箱還原補給', check: (s) => ['torch.txt', 'rope.txt', 'ration.txt'].every((f) => s.world.fs.isFile(H(`workshop/deliver/supply_pack/${f}`))), live: true },
      { text: '用 `ls supply_pack` 確認解包後的三份卷軸完好無缺', clue: '清點拆箱後的三份卷軸', check: (s) => ev(s, 'ls', (e) => e.path === H('workshop/deliver/supply_pack')) },
    ],
    hints: [
      '輸入 tar -czf supply.tar.gz supply_pack 打包壓縮。',
      '輸入 mv supply.tar.gz deliver/，再 cd deliver 與 tar -xzf supply.tar.gz 解包。',
      '最後輸入 ls supply_pack 確認 torch.txt、rope.txt、ration.txt 三份都在！',
    ],
    setup: () =>
      shellandiaWorld(
        {
          'workshop/supply_pack/torch.txt': '火把 10 支\n',
          'workshop/supply_pack/rope.txt': '星絲繩 30 公尺\n',
          'workshop/supply_pack/ration.txt': '蜂蜜乾糧 5 袋\n',
          'workshop/deliver/': null,
        },
        H('workshop'),
      ),
    fog: true,
    reveal: [HOME, H('workshop'), H('workshop/supply_pack'), H('workshop/deliver')],
    par: 5,
    learned: ['tar -czf', 'tar -xzf'],
    outro: '輕巧又整齊！在 Linux 世界裡，備份網站、傳送大量檔案，最常見的格式就是 `.tar.gz`！',
    solution: ['tar -czf supply.tar.gz supply_pack', 'mv supply.tar.gz deliver/', 'cd deliver', 'tar -xzf supply.tar.gz', 'ls supply_pack'],
    quick: ['tar -czf supply.tar.gz supply_pack', 'mv supply.tar.gz deliver/', 'cd deliver', 'tar -xzf supply.tar.gz', 'ls supply_pack'],
  },
  {
    id: 'unix-6-3',
    stage: 'unix-6',
    title: '在迴聲礦坑架設傳送門：ln -s',
    scene: 'echomine',
    story: [
      { who: 'mog', text: '每次要看礦坑深處的設定檔，都得打一長串路徑，手指快抽筋啦！完整地址我抄在工坊的說明牌上了。' },
      { who: 'cursor', text: '不需要把檔案複製兩份（會不同步），只要施放**傳送門咒 `ln -s`**（符號連結 Symbolic Link）！格式是「`ln -s 本尊的完整路徑 傳送門名稱`」。' },
      { who: 'cursor', text: '在工坊門口架一道叫 `quick_ore.txt` 的傳送門指向深處本尊，再用詳查術單獨看看這道傳送門（開頭會多一個 `l`，還有箭頭 `->`），最後穿過它讀出設定內容！' },
    ],
    objectives: [
      {
        text: '用 `ln -s /mnt/echomine/level3/deep_shaft/ore_config.txt quick_ore.txt` 建立符號連結',
        clue: '在工坊架好通往礦坑的傳送門',
        check: (s) => s.world.fs.readlink(H('workshop/quick_ore.txt')) === '/mnt/echomine/level3/deep_shaft/ore_config.txt',
        live: true,
      },
      {
        text: '用 `ls -l quick_ore.txt` 觀察開頭的 `l` 與箭頭 `->` 指向',
        clue: '詳查傳送門指向哪裡',
        check: (s) =>
          evSeq(
            s,
            (e) => e.type === 'extra' && e.name === 'ln' && e.ok,
            (e) => e.type === 'ls' && e.long && (e.path === H('workshop/quick_ore.txt') || e.path === H('workshop')),
          ),
      },
      { text: '透過 `cat quick_ore.txt` 直接讀出礦坑深處的設定內容', clue: '穿過傳送門讀出礦坑設定', check: (s) => ev(s, 'read', (e) => e.path === H('workshop/quick_ore.txt')) },
    ],
    hints: [
      '輸入 ln -s /mnt/echomine/level3/deep_shaft/ore_config.txt quick_ore.txt。',
      '輸入 ls -l quick_ore.txt 看看 lrwxrwxrwx 與 -> 箭頭。',
      '輸入 cat quick_ore.txt 穿透傳送門讀取設定檔！',
    ],
    setup: () => {
      const w = shellandiaWorld({ 'workshop/README.txt': bilingualDocument('礦坑深處設定檔位於 /mnt/echomine/level3/deep_shaft/ore_config.txt\n', "The deep mine configuration is at /mnt/echomine/level3/deep_shaft/ore_config.txt.") }, H('workshop'));
      w.fs.write('/mnt/echomine/level3/deep_shaft/ore_config.txt', 'MINE_DEPTH=300m\nLIFT_SPEED=normal\n');
      return w;
    },
    fog: true,
    reveal: [HOME, H('workshop'), '/mnt/echomine/level3/deep_shaft'],
    par: 3,
    learned: ['ln -s', 'ls -l'],
    outro: '呼呼，一步直達地下三百公尺！這招在管理個人設定檔（Dotfiles）跟切換版本時也超級常用喔！',
    solution: ['ln -s /mnt/echomine/level3/deep_shaft/ore_config.txt quick_ore.txt', 'ls -l quick_ore.txt', 'cat quick_ore.txt'],
    quick: ['ln -s /mnt/echomine/level3/deep_shaft/ore_config.txt quick_ore.txt', 'ls -l quick_ore.txt', 'cat quick_ore.txt'],
  },
  {
    id: 'unix-6-4',
    stage: 'unix-6',
    title: '王國大體檢與大百科：df、du、uname、history、man',
    scene: 'etc_codex',
    story: [
      { who: 'king', text: '學徒，王國倉庫最近好像快塞滿了！替朕做一次全面體檢：整座王國還剩多少空間、這間工坊哪個房間最胖、王國核心是什麼版本，都要查清楚。' },
      { who: 'cursor', text: '三道日常神咒：**倉儲量測 `df`**（加 `-h` 換成好讀的 MB／GB）、**重量秤 `du`**（加 `-sh` 把每個房間秤成一個總數，配上 `*` 一次秤全部）、**王國銘牌 `uname`**（加 `-a` 印出完整資訊）！' },
      { who: 'cursor', text: '最後兩件事：用**記憶回放 `history`** 回顧你唸過的咒語，再翻開**大百科 `man`** 查一道你常用的咒語（想三秒看範例則是 `tldr`）——學會自己查，游標不在身邊也不怕！' },
    ],
    objectives: [
      { text: '用 `df -h` 檢查王國磁碟剩餘空間', clue: '量測王國倉儲剩餘空間', check: (s) => ev(s, 'extra', (e) => e.name === 'df' && e.ok) },
      { text: '用 `du -sh *` 秤出目前目錄下哪個資料夾最占空間', clue: '秤出最占空間的房間', check: (s) => ev(s, 'extra', (e) => e.name === 'du' && e.ok) },
      { text: '用 `uname -a` 查看王國核心系統版本', clue: '查看王國核心的銘牌', check: (s) => ev(s, 'extra', (e) => e.name === 'uname' && e.ok) },
      { text: '用 `history` 回放咒語紀錄，並用 `man grep` 翻開大百科', clue: '回顧咒語紀錄並翻開大百科', check: (s) => ev(s, 'extra', (e) => e.name === 'history' && e.ok) && ev(s, 'extra', (e) => e.name === 'man' && e.ok) },
    ],
    hints: [
      '輸入 df -h 查看整體磁碟剩餘空間。',
      '輸入 du -sh * 看看哪個資料夾最胖（會發現 logs_archive 高達 420M）。',
      '輸入 uname -a 查看作業系統核心資訊。',
      '依序輸入 history 與 man grep 完成體檢！',
    ],
    setup: () =>
      shellandiaWorld(
        {
          'workshop/logs_archive/old.log': '歷年日誌封存\n',
          'workshop/blueprints/bridge.txt': '星橋草圖\n',
          'workshop/notes/memo.txt': '工匠備忘\n',
        },
        H('workshop'),
      ),
    fog: true,
    reveal: [HOME, H('workshop')],
    par: 5,
    learned: ['df -h', 'du -sh', 'uname -a', 'history', 'man'],
    outro: '原來是 `logs_archive` 吃掉最多空間！學會自己看 `man`、`tldr` 跟 `history`，就算游標不在身邊也能獨當一面。準備好迎接最終「大咒術師專家試煉」了嗎？',
    solution: ['df -h', 'du -sh *', 'uname -a', 'history', 'man grep'],
    quick: ['df -h', 'du -sh *', 'uname -a', 'history', 'man grep'],
  },
  {
    id: 'unix-6-5',
    stage: 'unix-6',
    title: '符文刻台初體驗：vim 模式與存檔離開',
    scene: 'bin_library',
    story: [
      { who: 'mog', text: '學徒，光會看檔和搬檔還不夠——在沒有視窗的伺服器裡修改檔案，工匠都用**符文刻台 `vim`**！工坊裡這塊封印碑文 `seal.txt` 還少刻了一句「`第二句：迷霧退散`」。' },
      { who: 'cursor', text: '新手最常「被困在 Vim 裡出不來」，其實只要記住三種模式！打開檔案預設在 **NORMAL（一般模式）**，不能直接打字；按 `i`（或 `o` 換新行）進 **INSERT（插入模式）** 才能寫字，寫完按 `Esc` 退回一般模式，再輸入 `:wq` 按 Enter 就能存檔離開！' },
      { who: 'mog', text: '請用 `vim seal.txt` 打開碑文補上缺少的封印句並存檔離開，出來後再用 `cat` 檢查一次碑文是否完整！' },
    ],
    objectives: [
      {
        text: '用 `vim seal.txt` 補上「第二句：迷霧退散」並以 `:wq` 存檔離開',
        clue: '在符文刻台補齊缺少的封印碑文並存檔離開',
        check: (s) =>
          ev(s, 'vim', (e) => e.saved && e.path === H('workshop/seal.txt')) &&
          /迷霧退散|mist.*clear|clear.*mist|begone|disperse/i.test(s.world.fs.read(H('workshop/seal.txt')) ?? ''),
      },
      {
        text: '用 `cat seal.txt` 確認碑文已成功寫入',
        clue: '重新詠讀碑文確認刻字完整',
        check: (s) =>
          ev(s, 'read', (e) => e.path === H('workshop/seal.txt')) &&
          /迷霧退散|mist.*clear|clear.*mist|begone|disperse/i.test(s.world.fs.read(H('workshop/seal.txt')) ?? ''),
      },
    ],
    hints: [
      '輸入 vim seal.txt 打開符文刻台，按 j 移到最後一行再按 o 開新行（或按 i 進插入模式），輸入「第二句：迷霧退散」，按 Esc 回到一般模式，最後輸入 :wq 按 Enter 存檔離開。',
      '回到終端機後輸入 cat seal.txt，確認新刻的封印句已經存進檔案裡。',
    ],
    setup: () =>
      shellandiaWorld(
        { 'workshop/seal.txt': "星符工坊封印碑文 / Star Sigil Workshop inscription\n第一句：星火不滅 / First line: Keep the starlight burning\n" },
        H('workshop'),
      ),
    fog: true,
    reveal: [HOME, H('workshop')],
    par: 2,
    learned: ['vim', 'vim i / Esc', 'vim :wq'],
    outro: '太棒了！你成功打破「進了 Vim 就出不來」的新手魔咒——記住口訣：**`i` 打字、`Esc` 返回、`:wq` 存檔離開**，以後遠端連進任何 Linux 伺服器都能從容改設定！',
    solution: ["vim -c 'a:第二句：迷霧退散' -c 'wq' seal.txt", 'cat seal.txt'],
    quick: ['vim seal.txt', 'cat seal.txt'],
  },
  {
    id: 'unix-6-6',
    stage: 'unix-6',
    title: '無痕撤退與刪錯行：dd、u 與 :q!',
    scene: 'bin_library',
    story: [
      { who: 'mog', text: '刻字難免手滑！如果不小心動到不該改的王國誓約 `royal_oath.txt`，千萬別慌——按 `Esc` 退回一般模式，輸入 **`:q!`** 就能放棄所有修改、無痕撤退！' },
      { who: 'cursor', text: '如果改過內容卻只輸入 `:q`，Vim 會跳出 `E37` 提醒你還沒存檔喔！另外在一般模式下，用 `h`/`j`/`k`/`l`（或方向鍵）移動游標，連按兩下 **`dd`** 就能整行刪掉，刪錯立刻按 **`u`** 復原！' },
      { who: 'mog', text: '兩項工匠演練：第一，打開 `royal_oath.txt` 練習用 `:q!` 不存檔撤退（原卷分毫不差）；第二，打開草稿 `draft_spell.txt`，把多餘的「雜訊」那一行整行刪掉再 `:wq` 存檔！' },
    ],
    objectives: [
      {
        text: '用 `vim royal_oath.txt` 打開誓約並以 `:q!` 無痕撤退（保持原貌）',
        clue: '從珍貴誓約卷軸無痕撤退並保持原貌',
        check: (s) =>
          ev(s, 'vim', (e) => e.forcedQuit && e.path === H('workshop/royal_oath.txt')) &&
          (s.world.fs.read(H('workshop/royal_oath.txt')) ?? '').includes('謹慎施法'),
        live: true,
      },
      {
        text: '用 `vim draft_spell.txt` 移到雜訊行按 `dd` 刪除並以 `:wq` 存檔',
        clue: '清除草稿裡多餘的雜訊行並存檔',
        check: (s) => {
          const txt = s.world.fs.read(H('workshop/draft_spell.txt')) ?? '';
          return (
            ev(s, 'vim', (e) => e.saved && e.path === H('workshop/draft_spell.txt')) &&
            !txt.includes('雜訊') &&
            txt.includes('藍焰爐火') &&
            txt.includes('冷卻並封裝')
          );
        },
        live: true,
      },
    ],
    hints: [
      '輸入 vim royal_oath.txt 打開卷軸，確認在一般模式（或先按 Esc）後直接輸入 :q! 按 Enter，不存檔強制離開。',
      '輸入 vim draft_spell.txt，按 j（或向下鍵）移到第 2 行雜訊行，連按兩下 dd 整行刪除（刪錯按 u 復原），最後輸入 :wq 按 Enter 存檔離開。',
    ],
    setup: () =>
      shellandiaWorld(
        {
          'workshop/royal_oath.txt': "王國誓約第一條：守護星火 / Royal oath, Article One: Guard the starlight.\n王國誓約第二條：謹慎施法 / Royal oath, Article Two: Cast with care.\n",
          'workshop/draft_spell.txt': "星銅鍛造步驟： / Star-copper forging steps\n【雜訊：這行寫錯了請刪掉】 / NOISE: Delete this line.\n點燃藍焰爐火 / Light the blue-flame furnace.\n冷卻並封裝 / Cool and package the finished piece.\n",
        },
        H('workshop'),
      ),
    fog: true,
    reveal: [HOME, H('workshop')],
    par: 3,
    learned: ['vim dd', 'vim u', 'vim :q!'],
    outro: '穩如泰山！學會 `:q!` 就不怕改壞重要設定檔，搭配 `dd` 快速刪整行與 `u` 多步復原，編輯草稿比拿滑鼠圈選還快！',
    solution: ["vim -c 'q!' royal_oath.txt", "vim -c '2d' -c 'wq' draft_spell.txt"],
    quick: ['vim royal_oath.txt', 'vim draft_spell.txt'],
  },
  {
    id: 'unix-6-7',
    stage: 'unix-6',
    title: '長卷搜尋與修補：/搜尋、o 與 yy/p',
    scene: 'bin_library',
    story: [
      { who: 'mog', text: '最後一課！長長的烽火台設定卷軸 `beacon.conf` 裡藏了一條故障設定 `BEACON_POWER=broken`，一行一行捲著找太慢了！' },
      { who: 'cursor', text: '在一般模式輸入 **`/關鍵字`** 再按 Enter，游標會立刻跳到符合的位置（按 `n` 跳下一個）！另外按 **`o`** 可直接在下方開新行進入插入模式，按 **`yy`** 複製整行、按 **`p`** 貼到下一行！' },
      { who: 'mog', text: '請用 `vim beacon.conf` 搜尋並把 `BEACON_POWER=broken` 修成 `BEACON_POWER=active`，再補上一行 `SHIELD_STATUS=enabled`，存檔離開就正式出師！' },
    ],
    objectives: [
      {
        text: '用 `vim beacon.conf` 的 `/BEACON_POWER` 找到故障行並改為 `BEACON_POWER=active`',
        clue: '在長卷中搜尋並修復故障的烽火台動力設定',
        check: (s) => {
          const txt = s.world.fs.read(H('workshop/beacon.conf')) ?? '';
          return (
            ev(s, 'vim', (e) => e.saved && e.path === H('workshop/beacon.conf')) &&
            txt.includes('BEACON_POWER=active') &&
            !txt.includes('BEACON_POWER=broken')
          );
        },
      },
      {
        text: '在 `beacon.conf` 新增一行 `SHIELD_STATUS=enabled` 並存檔離開',
        clue: '在設定卷軸補上一行護盾啟用項目並存檔',
        check: (s) => {
          const txt = s.world.fs.read(H('workshop/beacon.conf')) ?? '';
          return (
            ev(s, 'vim', (e) => e.saved && e.path === H('workshop/beacon.conf')) &&
            txt.includes('SHIELD_STATUS=enabled')
          );
        },
      },
    ],
    hints: [
      '輸入 vim beacon.conf，在一般模式輸入 /BEACON_POWER 按 Enter 跳到該行，把 broken 改成 active（可按 dd 刪掉該行再按 O 或 i 輸入 BEACON_POWER=active）。',
      '按 Esc 回一般模式後按 o 在下方開新行，輸入 SHIELD_STATUS=enabled，最後按 Esc 並輸入 :wq 按 Enter 存檔離開。',
    ],
    setup: () =>
      shellandiaWorld(
        {
          'workshop/beacon.conf': [
            '# Shellandia 烽火台設定卷軸',
            'KINGDOM=Shellandia',
            'REGION=mistwood',
            'TOWER_ALPHA=online',
            'TOWER_BETA=online',
            'TOWER_GAMMA=online',
            'MANA_SUPPLY=steady',
            'GUARD_SHIFT=day_night',
            'ALERT_CHANNEL=bell',
            'BEACON_POWER=broken',
            'BACKUP_MODE=ready',
            'LOG_LEVEL=info',
            'SEAL_VERSION=2',
            '# 檔案結尾',
          ].join('\n') + '\n',
        },
        H('workshop'),
      ),
    fog: true,
    reveal: [HOME, H('workshop')],
    par: 2,
    learned: ['vim /搜尋', 'vim o', 'vim yy / p'],
    outro: '完美收工！從開檔寫字、`:q!` 撤退、`dd`/`u` 刪行復原，到 `/搜尋` 與 `o`/`yy`/`p` 修補長設定檔，你已經掌握真實工程師每天都在用的 Vim 核心心法。準備好迎接第 7 章大咒術師專家試煉了嗎？',
    solution: ["vim -c '/BEACON_POWER' -c 's/broken/active/' -c 'o:SHIELD_STATUS=enabled' -c 'wq' beacon.conf"],
    quick: ['vim beacon.conf'],
  },
  // ───── 第 7 章：大咒術師試煉——UNIX 專家 ─────
  {
    id: 'unix-7-1',
    stage: 'unix-7',
    title: '千里尋蹤與連鎖投遞：find 與 xargs',
    scene: 'echomine',
    story: [
      { who: 'mog', text: '礦坑塌方後，三顆珍貴的星晶卷軸（檔名結尾都是 `.rune`）掉進錯綜複雜的分支坑道裡了！每一顆都寫著一片啟動密碼。' },
      { who: 'cursor', text: '一層一層 `cd` 下去找到明年都找不完！快施放**千里尋蹤 `find`**，格式是「`find 從哪裡找 -name "檔名樣式"`」，樣式裡的 `*` 代表任意文字，記得用引號包好；`.` 代表「就從這裡」。' },
      { who: 'cursor', text: '找到名單後，用咒語連鎖接上**連鎖投遞術 `xargs`**，它會把名單上的每個檔案交給下一道咒語，例如交給詠讀術一次讀完（`find` 自己的 `-exec` 也做得到）。' },
      { who: 'mog', text: '三片密碼集齊後，全部存進礦坑入口的 `all_keys.txt`，我好拼出完整的啟動密碼！' },
    ],
    objectives: [
      { text: '用 `find . -name "*.rune"` 找出迴聲礦坑底下所有的 `.rune` 檔案', clue: '找出散落坑道的星晶卷軸', check: (s) => ev(s, 'extra', (e) => e.name === 'find' && e.ok && e.args.some((a) => a.includes('.rune'))) },
      { text: '用 `xargs` 或 `find ... -exec` 批次讀出三片密碼', clue: '一口氣讀出三片密碼碎片', check: (s) => ev(s, 'extra', (e) => e.name === 'xargs' && e.ok) || ev(s, 'extra', (e) => e.name === 'find' && e.args.includes('-exec') && e.ok) },
      {
        text: '把三片密碼導向存進 `all_keys.txt`（同時包含 `STAR`、`FORGE`、`2026`）',
        clue: '把三片密碼集中存檔',
        check: (s) => {
          const c = s.world.fs.read('/mnt/echomine/all_keys.txt') ?? '';
          return c.includes('STAR') && c.includes('FORGE') && c.includes('2026');
        },
        live: true,
      },
    ],
    hints: [
      '先輸入 find . -name "*.rune"（記得用引號包住 *.rune）找出三顆卷軸的路徑。',
      '輸入 find . -name "*.rune" | xargs cat（或 find . -name "*.rune" -exec cat {} +）批次讀出內容。',
      '輸入 find . -name "*.rune" | xargs cat > all_keys.txt 把三片密碼彙整存檔！',
    ],
    setup: () =>
      shellandiaWorld(
        {
          'shaft_a/dust.txt': '普通碎石\n',
          'shaft_a/deep/part1.rune': 'KEY_PART_1=STAR\n',
          'shaft_b/caved/part2.rune': 'KEY_PART_2=FORGE\n',
          'shaft_c/hidden/part3.rune': 'KEY_PART_3=2026\n',
        },
        '/mnt/echomine',
        '/mnt/echomine',
      ),
    fog: true,
    reveal: ['/mnt/echomine'],
    par: 3,
    learned: ['find -name', 'xargs', 'find -exec'],
    outro: '三片密碼一次集齊：`STAR-FORGE-2026`！`find` 加 `xargs` 是整理幾千個檔案時的終極神器！',
    solution: ['find . -name "*.rune"', 'find . -name "*.rune" | xargs cat', 'find . -name "*.rune" | xargs cat > all_keys.txt'],
    quick: ['find . -name "*.rune"', 'find . -name "*.rune" | xargs cat', 'find . -name "*.rune" | xargs cat > all_keys.txt'],
  },
  {
    id: 'unix-7-2',
    stage: 'unix-7',
    title: '流光改字術與星紋匹配：sed 與 Regex',
    scene: 'echomine',
    story: [
      { who: 'elin', text: '古代符文石板上把「暗影（shadow）」錯刻成「陰影（shade）」，還混雜了雜訊行！我們需要用**星紋匹配（Regex）**挑出以 `SPELL-` 接三位數字開頭的真咒語！' },
      { who: 'cursor', text: '不想手動改幾十處，交給**流光改字術 `sed`**！`sed \'s/舊字/新字/g\'` 會把所有舊字瞬間換成新字。' },
      { who: 'cursor', text: '正規表示式裡，`^` 代表「行首」、`[0-9]{3}` 代表「剛好三位數字」，配上 `grep -E` 就能用星紋過濾，再用咒語連鎖交給 `sed` 校正！' },
      { who: 'elin', text: '先確認星紋只挑得出 3 行真咒語，再試試改字的效果，最後把「過濾＋校正」後的乾淨咒語存進新石板 `clean_spells.txt`。' },
    ],
    objectives: [
      { text: '用 `grep -E \'^SPELL-[0-9]{3}\' ancient_spells.txt` 挑出正規咒語行', clue: '用星紋挑出三行真咒語', check: (s) => typed(s, /grep\s+-[a-zA-Z]*E/) && ev(s, 'grep', (e) => e.hits === 3) },
      { text: '用 `sed \'s/shade/shadow/g\'` 把 `shade` 全部修正為 `shadow`', clue: '用流光改字術把陰影改回暗影', check: (s) => ev(s, 'extra', (e) => e.name === 'sed' && e.ok) },
      {
        text: '將過濾並修正後的 3 行咒語存進 `clean_spells.txt`（全為 `shadow`，不含 `shade`、`NOTE`、`FAKE`）',
        clue: '把乾淨的咒語存成新石板',
        check: (s) => {
          const c = s.world.fs.read('/mnt/echomine/archive/clean_spells.txt') ?? '';
          const lines = c.trim().split('\n').filter(Boolean);
          return lines.length === 3 && lines.every((l) => l.startsWith('SPELL-') && l.includes('shadow')) && !c.includes('shade') && !c.includes('NOTE') && !c.includes('FAKE');
        },
        live: true,
      },
    ],
    hints: [
      "先輸入 grep -E '^SPELL-[0-9]{3}' ancient_spells.txt 驗證只留下 3 行真咒語。",
      "再試試 sed 's/shade/shadow/g' ancient_spells.txt 預覽替換效果。",
      "用管線串起來並輸出：grep -E '^SPELL-[0-9]{3}' ancient_spells.txt | sed 's/shade/shadow/g' > clean_spells.txt！",
    ],
    setup: () =>
      shellandiaWorld(
        {
          'archive/ancient_spells.txt': ANCIENT_SPELLS,
        },
        '/mnt/echomine/archive',
        '/mnt/echomine',
      ),
    fog: true,
    reveal: ['/mnt/echomine', '/mnt/echomine/archive'],
    par: 3,
    learned: ['grep -E', 'Regex', "sed 's/.../.../g'"],
    outro: '一秒過濾雜訊兼全篇校正！以後看到別人寫出神祕的 `^...$` 與 `sed \'s/.../.../g\'`，你也能自信笑著看懂啦！',
    solution: [
      "grep -E '^SPELL-[0-9]{3}' ancient_spells.txt",
      "sed 's/shade/shadow/g' ancient_spells.txt",
      "grep -E '^SPELL-[0-9]{3}' ancient_spells.txt | sed 's/shade/shadow/g' > clean_spells.txt",
    ],
    quick: [
      "grep -E '^SPELL-[0-9]{3}' ancient_spells.txt",
      "sed 's/shade/shadow/g' ancient_spells.txt",
      "grep -E '^SPELL-[0-9]{3}' ancient_spells.txt | sed 's/shade/shadow/g' > clean_spells.txt",
    ],
  },
  {
    id: 'unix-7-3',
    stage: 'unix-7',
    title: '分欄煉金術：用 awk 結算礦石帳本',
    scene: 'echomine',
    story: [
      { who: 'mog', text: '礦坑出產帳本是一欄一欄排好的：第 1 欄礦石名、第 2 欄產區、第 3 欄重量（公斤）。' },
      { who: 'mog', text: '我要三樣東西：只看礦石名和重量兩欄的清單、重量至少 100 公斤的大礦石名單，還有全部礦石的總重量——總重量請寫進 `total_ore.txt`，我要拿去報帳！' },
      { who: 'cursor', text: '面對像試算表一樣的文字，就請出**分欄煉金術 `awk`**！`$1` 是第 1 欄、`$2` 是第 2 欄，規則要用單引號包起來，例如 `awk \'{print $2}\' 檔名` 會印出第 2 欄。' },
      { who: 'cursor', text: '規則前面還能加條件，例如 `$2 == "shaft_a"` 只處理 A 坑道；想邊讀邊累加就寫 `{sum += $欄位}`，再用 `END {print sum}` 在全部讀完後吐出總和！' },
    ],
    objectives: [
      { text: '用 `awk \'{print $1, $3}\' ore_ledger.txt` 只印出礦石名稱與重量兩欄', clue: '只列出礦石名和重量', check: (s) => ev(s, 'extra', (e) => e.name === 'awk' && e.ok && e.args.some((a) => a.includes('$1') && a.includes('$3'))) },
      { text: '用 `awk \'$3 >= 100 {print $1}\' ore_ledger.txt` 篩選重量 ≥ 100 公斤的礦石', clue: '挑出百公斤以上的大礦石', check: (s) => ev(s, 'extra', (e) => e.name === 'awk' && e.ok && e.args.some((a) => a.includes('100'))) },
      {
        text: '用 `awk \'{sum += $3} END {print sum}\' ore_ledger.txt > total_ore.txt` 結算總重量（`500`）',
        clue: '結算礦石總重量並存檔',
        check: (s) => (s.world.fs.read('/mnt/echomine/archive/total_ore.txt') ?? '').trim() === '500',
        live: true,
      },
    ],
    hints: [
      "輸入 awk '{print $1, $3}' ore_ledger.txt 挑出礦石名與重量。",
      "輸入 awk '$3 >= 100 {print $1}' ore_ledger.txt 篩出 100 公斤以上的礦石。",
      "輸入 awk '{sum += $3} END {print sum}' ore_ledger.txt > total_ore.txt 算出總重 500！",
    ],
    setup: () =>
      shellandiaWorld(
        {
          'archive/ore_ledger.txt': ORE_LEDGER,
        },
        '/mnt/echomine/archive',
        '/mnt/echomine',
      ),
    fog: true,
    reveal: ['/mnt/echomine', '/mnt/echomine/archive'],
    par: 3,
    learned: ['awk {print $1, $3}', 'awk 條件篩選', 'awk END 加總'],
    outro: '五百公斤整，一秒算完！不用開試算表軟體，一行 `awk` 就能把報表切欄、篩選、加總通通搞定！',
    solution: [
      "awk '{print $1, $3}' ore_ledger.txt",
      "awk '$3 >= 100 {print $1}' ore_ledger.txt",
      "awk '{sum += $3} END {print sum}' ore_ledger.txt > total_ore.txt",
    ],
    quick: [
      "awk '{print $1, $3}' ore_ledger.txt",
      "awk '$3 >= 100 {print $1}' ore_ledger.txt",
      "awk '{sum += $3} END {print sum}' ore_ledger.txt > total_ore.txt",
    ],
  },
  {
    id: 'unix-7-4',
    stage: 'unix-7',
    title: '信鴿傳訊與晶石解析：curl ＋ jq',
    scene: 'echomine',
    story: [
      { who: 'elin', text: '遠方哨站的觀測資料不會自己飛到你桌前——用**信鴿傳訊術 `curl`**（加 `-s` 關掉進度雜訊）向王國的離線觀測法塔 `http://beacon.shellandia/api/status` 要回最新的 **JSON** 回報！' },
      { who: 'cursor', text: '拿到 JSON 千萬別硬用 `grep` 亂切，直接用咒語連鎖接給文本四神器的第四位王者——**晶石解析術 `jq`**！`jq \'.\'` 會把 JSON 排得整整齊齊，先看清楚結構。' },
      { who: 'cursor', text: '`jq` 小技巧：`.欄位` 取出欄位、`.陣列[]` 把陣列逐一展開、`select(.欄位 == "值")` 只留下符合的項目，中間用 `|` 串起來；再加 `-r` 就會拿掉字串外面的引號。' },
      { who: 'elin', text: '請把所有狀態是 `warning` 的燈塔名稱挑出來，一行一個存進維修清單 `alert_beacons.txt`，不要帶引號！' },
    ],
    objectives: [
      { text: '用 `curl -s http://beacon.shellandia/api/status` 取得虛擬法塔 JSON 回報', clue: '向觀測法塔要回最新回報', check: (s) => ev(s, 'extra', (e) => e.name === 'curl' && e.ok) },
      { text: '用管線 `curl -s http://beacon.shellandia/api/status | jq \'.\'` 美化 JSON 結構', clue: '把回報整理成好讀的結構', check: (s) => ev(s, 'pipe', (e) => e.commands.includes('curl') && e.commands.includes('jq')) && ev(s, 'extra', (e) => e.name === 'jq' && e.ok) },
      {
        text: '用 `jq -r` 篩出 `warning` 燈塔名稱寫入 `alert_beacons.txt`（僅含 `mist_beacon` 與 `echo_tower`，不含引號）',
        clue: '列出亮警告燈的燈塔名單',
        check: (s) => {
          const c = s.world.fs.read('/mnt/echomine/archive/alert_beacons.txt') ?? '';
          const lines = c.trim().split('\n').filter(Boolean);
          return lines.length === 2 && lines.includes('mist_beacon') && lines.includes('echo_tower') && !c.includes('"');
        },
        live: true,
      },
    ],
    hints: [
      '先輸入 curl -s http://beacon.shellandia/api/status 看看原始 JSON 回傳。',
      "輸入 curl -s http://beacon.shellandia/api/status | jq '.' 把 JSON 漂亮縮排印出來。",
      "輸入 curl -s http://beacon.shellandia/api/status | jq -r '.beacons[] | select(.status == \"warning\") | .name' > alert_beacons.txt！",
    ],
    setup: () =>
      shellandiaWorld(
        {
          'archive/beacons.json': BEACONS_JSON,
        },
        '/mnt/echomine/archive',
        '/mnt/echomine',
      ),
    fog: true,
    reveal: ['/mnt/echomine', '/mnt/echomine/archive'],
    par: 3,
    learned: ['curl -s', 'jq', 'select(...)'],
    outro: '`curl` 抓回即時資料，接上 `grep`／`sed`／`awk`／`jq` 文本四神器——這就是現代工程師測試 API 與除錯的王道連招！兩座異常燈塔鎖定完畢，下一關架星橋去修它們！',
    solution: [
      'curl -s http://beacon.shellandia/api/status',
      "curl -s http://beacon.shellandia/api/status | jq '.'",
      "curl -s http://beacon.shellandia/api/status | jq -r '.beacons[] | select(.status == \"warning\") | .name' > alert_beacons.txt",
    ],
    quick: [
      'curl -s http://beacon.shellandia/api/status',
      "curl -s http://beacon.shellandia/api/status | jq '.'",
      "curl -s http://beacon.shellandia/api/status | jq -r '.beacons[] | select(.status == \"warning\") | .name' > alert_beacons.txt",
    ],
  },
  {
    id: 'unix-7-5',
    stage: 'unix-7',
    title: '星橋遠聯：SSH 雙鑰與跨城傳卷',
    scene: 'king_vault',
    story: [
      { who: 'king', text: '最後一道試煉！剛才 `jq` 揪出遠方的**星界觀星台**魔力偏低，你得跨過加密星橋，把小屋裡的修復卷軸送進觀星台的 `/srv/beacon/` 資料夾。觀星台位址是 `10.0.7.42`，帳號跟你一樣是 `apprentice`。' },
      { who: 'cursor', text: '先施放**雙鑰鍛造 `ssh-keygen`**，用 `-t ed25519` 指定現代鍛造法，鑄出一對鑰匙：公鑰（`.pub`，可以掛在遠端城堡或貼到 GitHub）和私鑰（絕不外流）。鑄好後讀讀看公鑰長什麼樣子！' },
      { who: 'cursor', text: '接著把觀星台登記進**星橋名冊 `~/.ssh/config`**，取個別名 `star`：每項一行，依序寫 `Host 別名`、`HostName 位址`、`User 帳號`、`IdentityFile 私鑰路徑`。用 `edit` 打開內建編輯器來寫最方便。' },
      { who: 'king', text: '名冊寫好後，就能用**星橋傳卷 `scp`**（或增量同步 `rsync`）把卷軸送過去，格式是「`scp 檔案 別名:遠端路徑`」；最後用**星橋遠聯 `ssh`** 連上觀星台，親眼確認卷軸已經送達！' },
    ],
    objectives: [
      {
        text: '用 `ssh-keygen -t ed25519` 鍛造公私鑰對，並用 `cat ~/.ssh/id_ed25519.pub` 查看公鑰',
        clue: '鍛造星橋雙鑰並查看公鑰',
        check: (s) => s.world.fs.isFile(H('.ssh/id_ed25519')) && s.world.fs.isFile(H('.ssh/id_ed25519.pub')) && ev(s, 'read', (e) => e.path === H('.ssh/id_ed25519.pub')),
      },
      {
        text: '在 `~/.ssh/config` 建立星橋別名 `Host star`（含 `HostName 10.0.7.42` 與 `IdentityFile`）',
        clue: '把觀星台登記進星橋名冊',
        check: (s) => {
          const c = s.world.fs.read(H('.ssh/config')) ?? '';
          return /Host\s+star\b/.test(c) && c.includes('10.0.7.42') && c.includes('IdentityFile');
        },
        live: true,
      },
      {
        text: '用 `scp`（或 `rsync`）把 `repair_patch.txt` 傳送到 `star:/srv/beacon/`',
        clue: '把修復卷軸送到觀星台',
        check: (s) => !!s.world.remotes?.star?.files['/srv/beacon/repair_patch.txt']?.includes('MANA_BOOST'),
        live: true,
      },
      {
        text: '透過 `ssh star` 免密碼連線驗證遠端檔案已送達',
        clue: '連上觀星台確認卷軸送達',
        check: (s) => ev(s, 'extra', (e) => e.name === 'ssh' && e.ok && e.args[0] === 'star') && (ev(s, 'read', (e) => e.path.includes('repair_patch.txt')) || evSeq(s, (e) => e.type === 'extra' && e.name === 'ssh', readNamed('repair_patch.txt'))),
      },
    ],
    hints: [
      '輸入 ssh-keygen -t ed25519 生成雙鑰，再輸入 cat ~/.ssh/id_ed25519.pub 查看公鑰。',
      "寫入 ~/.ssh/config（用 cat << 'EOF' > ~/.ssh/config 或 edit ~/.ssh/config）：Host star / HostName 10.0.7.42 / User apprentice / IdentityFile ~/.ssh/id_ed25519。",
      '輸入 scp repair_patch.txt star:/srv/beacon/（或 rsync -av repair_patch.txt star:/srv/beacon/）傳送修復卷軸。',
      '最後輸入 ssh star "cat /srv/beacon/repair_patch.txt"（或 ssh star 連進去檢查後 exit）完成免密碼驗證！',
    ],
    setup: () => {
      const w = shellandiaWorld(
        {
          'repair_patch.txt': 'BEACON_CALIBRATION=OK\nMANA_BOOST=+50\n',
          '.ssh/': null,
        },
        HOME,
      );
      w.fs.setMode(H('.ssh'), 0o700);
      w.remotes = {
        star: {
          host: '10.0.7.42',
          user: 'apprentice',
          files: {
            '/srv/beacon/README.txt': bilingualDocument('星界觀星台遠端維護目錄\n', "Remote maintenance directory for the Astral Observatory."),
          },
        },
      };
      return w;
    },
    fog: true,
    reveal: [HOME, H('.ssh')],
    par: 5,
    learned: ['ssh-keygen', '~/.ssh/config', 'scp / rsync', 'ssh'],
    outro: '觀星台燈火重新亮起！你已走遍整個指令王國、征服文本四神器，還能跨越星橋安全管理遠端城堡——朕正式冊封你為「**UNIX 宗師**」！',
    solution: [
      'ssh-keygen -t ed25519',
      'cat ~/.ssh/id_ed25519.pub',
      "cat << 'EOF' > ~/.ssh/config\nHost star\n  HostName 10.0.7.42\n  User apprentice\n  IdentityFile ~/.ssh/id_ed25519\nEOF",
      'scp repair_patch.txt star:/srv/beacon/',
      'ssh star "cat /srv/beacon/repair_patch.txt"',
    ],
    quick: ['ssh-keygen -t ed25519', 'cat ~/.ssh/id_ed25519.pub', 'edit ~/.ssh/config', 'scp repair_patch.txt star:/srv/beacon/', 'ssh star "cat /srv/beacon/repair_patch.txt"'],
  },
];

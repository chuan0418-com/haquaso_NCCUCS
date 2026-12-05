/** UNIX／Linux 路線中後段與專家章節：第 3～7 章（共 19 關）。 */
import { HOME } from '../engine/path';
import type { World } from '../engine/types';
import { buildVfs } from '../engine/vfs';
import { H, ev, evSeq, fileHas, readNamed, typed } from './checks';
import type { Level } from './levels';
import { shellandiaWorld } from './world';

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
    'etc/motd': '歡迎蒞臨指令王國 Shellandia！所有設定檔皆妥善歸檔於 /etc。\n',
    'etc/kingdom.conf': 'KINGDOM_NAME=Shellandia\nTIMEZONE=Asia/Taipei\nMAGIC_MODE=strict\n',
    'bin/ls': '# 內建咒語：洞察術\n',
    'bin/cat': '# 內建咒語：詠讀術\n',
    'bin/grep': '# 內建咒語：尋跡術\n',
    'bin/mkdir': '# 內建咒語：造屋術\n',
    'var/log/gate.log': GATE_LOG,
    'var/log/guard.log': '[08:00] INFO 晨間換班完畢\n[12:00] INFO 午間巡邏正常\n',
    'tmp/': null,
    'home/apprentice/satchel/': null,
    'root/royal_edict.txt': '【國王密令】授予見習學徒王國系統維護權限！\n',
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
      { who: 'king', text: '歡迎來到世界樹的根部 `/`——**根源聖域**！整座指令王國的每個地點，都是從這條斜線 `/` 往下長出來的。' },
      { who: 'cursor', text: '在真實 Linux 裡，每個頂層資料夾都有固定分工：`/etc` 放王國法典與系統設定、`/bin` 放基礎咒語工具、`/home` 才是大家住的地方。' },
      { who: 'king', text: '先去 `/etc` 讀一下王國公告 `motd` 與設定 `kingdom.conf`，再順路看一眼 `/bin` 咒語藏書閣吧！' },
    ],
    objectives: [
      { text: '用 `ls /` 一覽根源聖域下的王國全貌', check: (s) => ev(s, 'ls', (e) => e.path === '/') },
      { text: '用 `cat /etc/motd` 閱讀王國今日公告', check: (s) => ev(s, 'read', (e) => e.path === '/etc/motd') },
      { text: '用 `cat /etc/kingdom.conf` 閱讀王國核心設定檔', check: (s) => ev(s, 'read', (e) => e.path === '/etc/kingdom.conf') },
      { text: '用 `ls /bin` 看看王國咒語藏書閣裡收錄了哪些基礎指令', check: (s) => ev(s, 'ls', (e) => e.path === '/bin') },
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
      { who: 'bran', text: '剛才南門的結界閃了一下，快去 `/var/log` 查查 `gate.log` 的最新 5 行，再把裡面的 `ERROR` 揪出來！' },
    ],
    objectives: [
      { text: '用 `cd /var/log` 走到守望塔日誌庫並用 `ls` 查看日誌清單', check: (s) => ev(s, 'cd', (e) => e.path === '/var/log') && ev(s, 'ls', (e) => e.path === '/var/log') },
      { text: '用 `tail -n 5 gate.log` 查看南門最近發生的 5 筆事件', check: (s) => typed(s, /\btail\b.*gate\.log/) && ev(s, 'read', (e) => e.path === '/var/log/gate.log') },
      { text: '用 `grep ERROR gate.log` 精準列出報錯紀錄', check: (s) => ev(s, 'grep', (e) => e.pattern.includes('ERROR') && e.hits >= 1) },
    ],
    hints: [
      '先輸入 cd /var/log 移動到日誌庫，再輸入 ls 看看有哪些檔案。',
      '輸入 tail -n 5 gate.log 查看最新 5 筆事件。',
      '輸入 grep ERROR gate.log 抓出南門過載的報錯行！',
    ],
    setup: () => kingdomFs({}, HOME),
    fog: true,
    reveal: [HOME, '/var/log'],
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
      { who: 'mog', text: '喂，學徒！你是不是把新畫好的礦坑藍圖 `mine_blueprint.txt` 忘在**晨露營地 `/tmp`** 裡了？' },
      { who: 'cursor', text: '糟糕！`/tmp`（temporary）是暫存目錄，只要王國一到黎明重新開機，清風就會把 `/tmp` 裡的東西全部掃光光！' },
      { who: 'mog', text: '天快亮了！快把藍圖從 `/tmp` 搬回你安全的家目錄 `~/satchel/`，順手把 `/tmp/junk_note.tmp` 清掉！' },
    ],
    objectives: [
      { text: '用 `ls /tmp` 確認晨露營地裡有哪些暫存檔', check: (s) => ev(s, 'ls', (e) => e.path === '/tmp') },
      {
        text: '用 `mv /tmp/mine_blueprint.txt ~/satchel/` 把藍圖搶救回行囊',
        check: (s) => !s.world.fs.exists('/tmp/mine_blueprint.txt') && (s.world.fs.read(H('satchel/mine_blueprint.txt')) ?? '').includes('星銅支架'),
        live: true,
      },
      { text: '用 `rm /tmp/junk_note.tmp` 清理掉營地裡的廢紙', check: (s) => !s.world.fs.exists('/tmp/junk_note.tmp'), live: true },
      { text: '用 `ls ~/satchel` 確認藍圖已經平安到家', check: (s) => evSeq(s, (e) => e.type === 'mv', (e) => e.type === 'ls' && e.path === H('satchel')) },
    ],
    hints: [
      '先輸入 ls /tmp 查看暫存區裡有什麼。',
      '輸入 mv /tmp/mine_blueprint.txt ~/satchel/ 把重要藍圖搬回家目錄。',
      '輸入 rm /tmp/junk_note.tmp 清掉廢紙。',
      '最後輸入 ls ~/satchel 確認藍圖平安到位！',
    ],
    setup: () =>
      kingdomFs(
        {
          'tmp/mine_blueprint.txt': '【迴聲礦坑防塌藍圖】第三坑道需加裝星銅支架。\n',
          'tmp/junk_note.tmp': '（被露水淋濕的廢紙）\n',
        },
        HOME,
      ),
    fog: true,
    reveal: [HOME, '/tmp', H('satchel')],
    par: 4,
    learned: ['/tmp', '/home', 'mv', 'rm'],
    outro: '呼，千鈞一髮！以後記住：暫時要丟的檔案才放 `/tmp`，重要的作品永遠存在 `/home` 底下的家目錄裡！',
    solution: ['ls /tmp', 'mv /tmp/mine_blueprint.txt ~/satchel/', 'rm /tmp/junk_note.tmp', 'ls ~/satchel'],
    quick: ['ls /tmp', 'mv /tmp/mine_blueprint.txt ~/satchel/', 'rm /tmp/junk_note.tmp', 'ls ~/satchel'],
  },
  // ───── 第 4 章：權限、王璽與法師環境 ─────
  {
    id: 'unix-4-1',
    stage: 'unix-4',
    title: '解開 Permission denied 封印',
    scene: 'king_vault',
    story: [
      { who: 'bran', text: '這份封印卷軸 `sealed_map.txt` 怎麼打不開？一唸 `cat` 就被石板彈回紅字 `Permission denied`！' },
      { who: 'cursor', text: '快用**詳查術 `ls -l`** 看左邊那串像密碼的符號：`r` 讀、`w` 寫、`x` 執行！三組分別管**擁有者（u）、公會群組（g）、其他路人（o）**。' },
      { who: 'cursor', text: '這張地圖現在權限是全鎖死的 `000`，旁邊還有一顆開門法珠 `open_gate.sh` 少了執行權限 `x`。快用**解封術 `chmod`** 解開它們吧！' },
    ],
    objectives: [
      { text: '先試著 `cat sealed_map.txt` 體驗 `Permission denied`，並用 `ls -l` 查看權限', check: (s) => ev(s, 'ls', (e) => e.long) },
      { text: '用 `chmod +r sealed_map.txt`（或 `chmod 644`）解封，再 `cat sealed_map.txt` 讀出密道線索', check: (s) => s.world.fs.can(H('vault_gate/sealed_map.txt'), 'r') && ev(s, 'read', (e) => e.path === H('vault_gate/sealed_map.txt')) },
      { text: '用 `chmod +x open_gate.sh` 替開門法珠加上執行權限', check: (s) => s.world.fs.can(H('vault_gate/open_gate.sh'), 'x'), live: true },
    ],
    hints: [
      '先輸入 cat sealed_map.txt 看看權限不足錯誤，再輸入 ls -l 觀察權限欄。',
      '輸入 chmod +r sealed_map.txt 加上讀取權限，接著輸入 cat sealed_map.txt 讀出內容。',
      '最後輸入 chmod +x open_gate.sh 解開執行封印！',
    ],
    setup: () => {
      const w = shellandiaWorld(
        {
          'vault_gate/sealed_map.txt': '密道入口在北塔第三根石柱後方。\n',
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
      { who: 'king', text: '學徒，朕的 `/root/royal_edict.txt` 只有最高管理者 **`root`** 才能碰，普通學徒硬闖只會吃閉門羹。' },
      { who: 'cursor', text: '先用**顯名術 `whoami`** 和**驗印術 `id`** 確認身分。想臨時執行一次國王等級的咒語，在指令最前面加上**借璽術 `sudo`**！' },
      { who: 'king', text: '也可以用**化身術 `su guard`** 體驗切換身分，再用 `exit` 安全切回 `apprentice`——平常別一直頂著 `root` 到處亂晃喔！' },
    ],
    objectives: [
      { text: '用 `whoami` 與 `id` 確認目前登入身分為 `apprentice`', check: (s) => ev(s, 'cmd', (e) => e.name === 'whoami' && e.code === 0) && ev(s, 'extra', (e) => e.name === 'id' && e.ok) },
      { text: '用 `sudo cat /root/royal_edict.txt` 借用王璽成功讀出國王密令', check: (s) => ev(s, 'extra', (e) => e.name === 'sudo' && e.ok) && ev(s, 'read', (e) => e.path === '/root/royal_edict.txt') },
      {
        text: '用 `su guard` 切換身分體驗（可打 `whoami` 確認），再用 `exit` 安全切回 `apprentice`',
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
      { who: 'bran', text: '兩件大事：第一，守望塔鑰匙 `tower_key.txt` 目前擁有者寫錯成 `root`，請用**易主術 `sudo chown apprentice tower_key.txt`** 交回給自己。' },
      { who: 'bran', text: '第二，機密設定檔 `.env` 現在大家都能偷看（`644`），請立刻用 `chmod 600 .env` 鎖成只有擁有者能讀寫，再把 `KINGDOM_ENV=production` 用 `export` 銘刻起來！' },
      { who: 'cursor', text: '加上 `export` 變成**環境變數**後，之後啟動的子卷軸跟工具通通都能讀得到它喔！' },
    ],
    objectives: [
      { text: '用 `sudo chown apprentice tower_key.txt` 把鑰匙所有權改回 `apprentice`', check: (s) => s.world.fs.owner(H('vault_gate/tower_key.txt')) === 'apprentice', live: true },
      { text: '用 `chmod 600 .env` 把密函袋權限鎖成 `600`（`-rw-------`）', check: (s) => s.world.fs.mode(H('vault_gate/.env')) === 0o600, live: true },
      {
        text: '用 `export KINGDOM_ENV=production` 匯出環境變數，並用 `echo $KINGDOM_ENV` 驗證',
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
          'vault_gate/tower_key.txt': '北塔主門鑰匙編號 #07\n',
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
      { who: 'cursor', text: '這關學兩招超爽的個人化設定：**咒徑 `PATH`** 告訴石板去哪裡找你的自訂工具（`~/my_tools/greet`）；**咒語捷徑 `alias`** 幫落落長的指令取超短綽號，像是 `alias ll=\'ls -la\'`！' },
      { who: 'elin', text: '改完 `~/.bashrc` 後記得施放 **`source ~/.bashrc`** 讓設定立刻生效喔！' },
    ],
    objectives: [
      {
        text: '把 `export PATH="$HOME/my_tools:$PATH"` 與 `alias ll=\'ls -la\'` 追加進 `~/.bashrc`',
        check: (s) => {
          const c = s.world.fs.read(H('.bashrc')) ?? '';
          return c.includes('my_tools') && c.includes('PATH') && c.includes('alias ll=');
        },
        live: true,
      },
      { text: '用 `source ~/.bashrc` 重新載入個人設定', check: (s) => ev(s, 'script', (e) => e.via === 'source' && e.path === H('.bashrc')) },
      { text: '直接輸入 `ll` 測試別名，並直接輸入 `greet` 呼叫 `~/my_tools` 裡的自訂工具', check: (s) => ev(s, 'extra', (e) => e.name === 'alias-run' && e.args[0] === 'll' && e.ok) && ev(s, 'script', (e) => e.path === H('my_tools/greet') && e.code === 0) },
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
      { who: 'cursor', text: '快施放**靈視術 `ps aux`** 列出所有程序，再用**全景靈視 `top`** 揪出 CPU 飆破 90% 的暴走魔像 PID，寫進通報單 `target_pid.txt`！' },
    ],
    objectives: [
      { text: '用 `ps aux` 列出所有正在運作的程序與它們的 PID', check: (s) => ev(s, 'extra', (e) => e.name === 'ps' && e.ok) },
      { text: '用 `top` 觀察魔力消耗排行，找出暴走魔像的 PID', check: (s) => ev(s, 'extra', (e) => e.name === 'top' && e.ok) },
      { text: '把暴走魔像 PID（`418`）記進通報單：`echo "418" > target_pid.txt`', check: (s) => fileHas(s, 'foundry/target_pid.txt', '418'), live: true },
    ],
    hints: [
      '輸入 ps aux 列出所有正在運作的魔像程序。',
      '輸入 top 看看最上方吃掉 94.6% CPU 的 runaway_golem，它的 PID 是 418。',
      '輸入 echo "418" > target_pid.txt 完成通報！',
    ],
    setup: () => {
      const w = shellandiaWorld({ 'foundry/README.txt': '魔像鑄造場：發現過載程序請立刻記錄 PID 通報。\n' }, H('foundry'));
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
      { who: 'bran', text: '鑄造場裡同時有兩隻失控魔像：`PID 418`（輕度當機的 `runaway_golem`）和 `PID 666`（完全卡死的 `stubborn_golem`）！' },
      { who: 'cursor', text: '一般情況先有禮貌地施放**停機印 `kill 418`**（`SIGTERM`），讓魔像收好資料自己關機。' },
      { who: 'cursor', text: '如果魔像卡死完全聽不見，才使出終極的**強制封印 `kill -9 666`**（`SIGKILL`），直接拔掉它的魔力核心！' },
    ],
    objectives: [
      { text: '用 `kill 418` 溫和停止 `runaway_golem`', check: (s) => s.world.procs?.find((p) => p.pid === 418)?.state === 'stopped', live: true },
      { text: '用 `kill -9 666` 強制封印卡死的 `stubborn_golem`', check: (s) => s.world.procs?.find((p) => p.pid === 666)?.state === 'stopped' && ev(s, 'extra', (e) => e.name === 'kill' && e.args.some((a) => a.includes('9'))), live: true },
      { text: '兩隻魔像都停止後，再用 `ps aux` 複查現場已恢復清淨', check: (s) => evSeq(s, (e) => e.type === 'extra' && e.name === 'kill' && e.args.includes('666'), (e) => e.type === 'extra' && e.name === 'ps') },
    ],
    hints: [
      '輸入 kill 418 讓輕度當機的 418 號魔像安全停機。',
      '輸入 kill -9 666 強制封印拒絕停機的 666 號頑固魔像。',
      '最後輸入 ps aux 確認兩隻暴走魔像都已經從名單消失！',
    ],
    setup: () => {
      const w = shellandiaWorld({ 'foundry/alert.txt': '暴走名單：PID 418 (runaway_golem)、PID 666 (stubborn_golem)\n' }, H('foundry'));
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
      { who: 'elin', text: '有時候某道咒語要跑好幾十秒（像掃描整片霧語森林 `mist_scan`），如果傻傻等它跑完，你就什麼別的事都不能做了！' },
      { who: 'cursor', text: '只要在指令最後面多加一個 **`&`**（**分身施法**），石板就會派分身去背景慢慢跑，立刻把輸入列還給你！' },
      { who: 'elin', text: '想偷看分身們跑得怎麼樣，隨時唸**分身名冊 `jobs`** 就能一目了然！' },
    ],
    objectives: [
      { text: '用 `mist_scan &` 把霧氣掃描丟到背景執行', check: (s) => ev(s, 'extra', (e) => e.name === 'bg' && e.args[0] === 'mist_scan') },
      { text: '用 `jobs` 查看正在背景工作的分身清單', check: (s) => ev(s, 'extra', (e) => e.name === 'jobs' && e.ok) },
      { text: '同時在前景建立一張巡檢備忘：`echo "背景掃描進行中" > memo.txt`', check: (s) => (s.world.fs.read(H('foundry/memo.txt')) ?? '').trim().length > 0, live: true },
    ],
    hints: [
      '輸入 mist_scan &（結尾加 &）把掃描派去背景執行。',
      '輸入 jobs 查看分身名冊裡的背景工作。',
      '最後輸入 echo "背景掃描進行中" > memo.txt 建立前景備忘！',
    ],
    setup: () => shellandiaWorld({ 'foundry/README.txt': '可使用 mist_scan & 在背景掃描霧氣。\n' }, H('foundry')),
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
      { who: 'mog', text: '學徒，想進迴聲礦坑修符文石碑，光靠內建咒語可不夠，還少了一套「地脈掃描儀（`rune-radar`）」！' },
      { who: 'cursor', text: '在 Ubuntu／Debian 系的 Linux 王國裡，裝新工具不用到處找網頁下載，只要向官方工坊唸出**工坊召喚 `apt`**！' },
      { who: 'mog', text: '先用 `sudo apt update` 更新最新型錄，再用 `sudo apt install rune-radar` 一鍵召喚到位，最後跑一下 `rune-radar` 測試！' },
    ],
    objectives: [
      { text: '用 `sudo apt update` 更新王國官方工坊清單', check: (s) => !!s.world.aptUpdated },
      { text: '用 `sudo apt install rune-radar` 安裝地脈掃描儀', check: (s) => !!s.world.pkgs?.includes('rune-radar') },
      { text: '執行剛裝好的 `rune-radar` 測試法器', check: (s) => ev(s, 'extra', (e) => e.name === 'rune-radar' && e.ok) },
    ],
    hints: [
      '輸入 sudo apt update 更新套件型錄。',
      '輸入 sudo apt install rune-radar 安裝地脈掃描儀。',
      '直接輸入 rune-radar 測試剛剛召喚好的新工具！',
    ],
    setup: () => shellandiaWorld({ 'workshop/catalog.txt': '推薦工具：rune-radar（地脈掃描儀）\n' }, H('workshop')),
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
      { who: 'mog', text: '礦坑補給隊急著要三份卷軸，零散帶著太容易掉，請用**行囊封箱術 `tar`** 配壓縮把整個 `supply_pack/` 壓成 `.tar.gz` 魔法膠囊！' },
      { who: 'cursor', text: '`tar` 參數口訣超好背：`-c` 打包、`-x` 解包、`-z` 用 gzip 壓縮、`-f` 指定檔名。所以打包就是 **`-czf`**，解包就是 **`-xzf`**！' },
      { who: 'mog', text: '打完包後搬到 `deliver/` 裡解壓驗證，確認三份補給卷軸一份都沒少！' },
    ],
    objectives: [
      { text: '用 `tar -czf supply.tar.gz supply_pack` 打包壓縮補給箱', check: (s) => ev(s, 'extra', (e) => e.name === 'tar' && e.ok && e.args.some((a) => a.includes('c'))) },
      { text: '把 `supply.tar.gz` 搬進 `deliver/` 並用 `tar -xzf supply.tar.gz` 解包', check: (s) => ['torch.txt', 'rope.txt', 'ration.txt'].every((f) => s.world.fs.isFile(H(`workshop/deliver/supply_pack/${f}`))), live: true },
      { text: '用 `ls supply_pack` 確認解包後的三份卷軸完好無缺', check: (s) => ev(s, 'ls', (e) => e.path === H('workshop/deliver/supply_pack')) },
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
      { who: 'mog', text: '每次要看礦坑深處的 `/mnt/echomine/level3/deep_shaft/ore_config.txt` 都要打一長串路徑，手指快抽筋啦！' },
      { who: 'cursor', text: '不需要把檔案複製兩份（會不同步），只要施放**傳送門咒 `ln -s`**（符號連結 Symbolic Link）！' },
      { who: 'cursor', text: '在工坊門口架一道叫 `quick_ore.txt` 的傳送門指向深處本尊——以後讀寫 `quick_ore.txt` 魔力會直接穿透到礦坑深處！' },
    ],
    objectives: [
      {
        text: '用 `ln -s /mnt/echomine/level3/deep_shaft/ore_config.txt quick_ore.txt` 建立符號連結',
        check: (s) => s.world.fs.readlink(H('workshop/quick_ore.txt')) === '/mnt/echomine/level3/deep_shaft/ore_config.txt',
        live: true,
      },
      { text: '用 `ls -l quick_ore.txt` 觀察開頭的 `l` 與箭頭 `->` 指向', check: (s) => ev(s, 'ls', (e) => e.long && e.path === H('workshop/quick_ore.txt')) },
      { text: '透過 `cat quick_ore.txt` 直接讀出礦坑深處的設定內容', check: (s) => ev(s, 'read', (e) => e.path === H('workshop/quick_ore.txt')) },
    ],
    hints: [
      '輸入 ln -s /mnt/echomine/level3/deep_shaft/ore_config.txt quick_ore.txt。',
      '輸入 ls -l quick_ore.txt 看看 lrwxrwxrwx 與 -> 箭頭。',
      '輸入 cat quick_ore.txt 穿透傳送門讀取設定檔！',
    ],
    setup: () => {
      const w = shellandiaWorld({ 'workshop/README.txt': '礦坑深處設定檔位於 /mnt/echomine/level3/deep_shaft/ore_config.txt\n' }, H('workshop'));
      w.fs.write('/mnt/echomine/level3/deep_shaft/ore_config.txt', 'MINE_DEPTH=300m\nLIFT_SPEED=normal\n');
      return w;
    },
    fog: true,
    reveal: [HOME, H('workshop')],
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
      { who: 'king', text: '學徒，王國倉庫最近好像快塞滿了！替朕做一次全面體檢，順便學會自己查百科全書。' },
      { who: 'cursor', text: '五道日常神咒一次收進口袋：**倉儲量測 `df -h`** 看整顆硬碟剩餘空間、**重量秤 `du -sh *`** 看哪個資料夾最胖、**王國銘牌 `uname -a`** 查核心版本！' },
      { who: 'cursor', text: '忘記打過什麼咒語唸**記憶回放 `history`**，查完整手冊翻**大百科 `man <指令>`**（想三秒看範例則是 `tldr <指令>`）！' },
    ],
    objectives: [
      { text: '用 `df -h` 檢查王國磁碟剩餘空間', check: (s) => ev(s, 'extra', (e) => e.name === 'df' && e.ok) },
      { text: '用 `du -sh *` 秤出目前目錄下哪個資料夾最占空間', check: (s) => ev(s, 'extra', (e) => e.name === 'du' && e.ok) },
      { text: '用 `uname -a` 查看王國核心系統版本', check: (s) => ev(s, 'extra', (e) => e.name === 'uname' && e.ok) },
      { text: '用 `history` 回放咒語紀錄，並用 `man grep` 翻開大百科', check: (s) => ev(s, 'extra', (e) => e.name === 'history' && e.ok) && ev(s, 'extra', (e) => e.name === 'man' && e.ok) },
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
  // ───── 第 7 章：大咒術師試煉——UNIX 專家 ─────
  {
    id: 'unix-7-1',
    stage: 'unix-7',
    title: '千里尋蹤與連鎖投遞：find 與 xargs',
    scene: 'echomine',
    story: [
      { who: 'mog', text: '礦坑塌方後，三顆珍貴的星晶卷軸（結尾都是 `.rune`）掉進錯綜複雜的分支坑道裡了！每一顆都寫著啟動密碼碎片！' },
      { who: 'cursor', text: '一層一層 `cd` 下去找到明年都找不完！快施放**千里尋蹤 `find . -name "*.rune"`**，它會鑽遍所有子目錄一口氣揪出來！' },
      { who: 'cursor', text: '找到名單後接上**連鎖投遞術 `xargs`**（或 `find ... -exec cat {} +`），直接把找出的每顆卷軸送去 `cat`，一行集齊密碼！' },
    ],
    objectives: [
      { text: '用 `find . -name "*.rune"` 找出迴聲礦坑底下所有的 `.rune` 檔案', check: (s) => ev(s, 'extra', (e) => e.name === 'find' && e.ok && e.args.some((a) => a.includes('.rune'))) },
      { text: '用 `xargs` 或 `find ... -exec` 批次讀出三片密碼', check: (s) => ev(s, 'extra', (e) => e.name === 'xargs' && e.ok) || ev(s, 'extra', (e) => e.name === 'find' && e.args.includes('-exec') && e.ok) },
      {
        text: '把三片密碼導向存進 `all_keys.txt`（同時包含 `STAR`、`FORGE`、`2026`）',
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
      { who: 'elin', text: '古代符文石板 `ancient_spells.txt` 上面把「暗影（shadow）」錯刻成「陰影（shade）」，還混雜了雜訊行！我們需要用**星紋匹配（Regex）**挑出以 `SPELL-` 接三位數字開頭的真咒語！' },
      { who: 'cursor', text: '不想手動改幾十處，交給**流光改字術 `sed`**！`sed \'s/舊字/新字/g\'` 會把所有舊字瞬間換成新字。' },
      { who: 'cursor', text: '而正規表示式裡，`^` 代表「行首」、`[0-9]{3}` 代表「剛好三位數字」，配 `grep -E` 再用管線接 `sed`，一行過濾兼校正！' },
    ],
    objectives: [
      { text: '用 `grep -E \'^SPELL-[0-9]{3}\' ancient_spells.txt` 挑出正規咒語行', check: (s) => typed(s, /grep\s+-[a-zA-Z]*E/) && ev(s, 'grep', (e) => e.hits === 3) },
      { text: '用 `sed \'s/shade/shadow/g\'` 把 `shade` 全部修正為 `shadow`', check: (s) => ev(s, 'extra', (e) => e.name === 'sed' && e.ok) },
      {
        text: '將過濾並修正後的 3 行咒語存進 `clean_spells.txt`（全為 `shadow`，不含 `shade`、`NOTE`、`FAKE`）',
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
      { who: 'mog', text: '礦坑出產表 `ore_ledger.txt` 是一欄一欄排好的：第 1 欄礦石名、第 2 欄產區、第 3 欄重量（公斤）。我想只挑第 1 與第 3 欄，還要一口氣算出總重量！' },
      { who: 'cursor', text: '面對像試算表一樣的文字，就請出**分欄煉金術 `awk`**！`$1` 是第 1 欄、`$2` 是第 2 欄、`$3` 是第 3 欄（記得用單引號包起來避免被 Shell 展開）。' },
      { who: 'cursor', text: '更猛的是它還能邊讀邊累加：`awk \'{sum += $3} END {print sum}\'`——全部讀完後，`END` 區塊直接吐出總和！' },
    ],
    objectives: [
      { text: '用 `awk \'{print $1, $3}\' ore_ledger.txt` 只印出礦石名稱與重量兩欄', check: (s) => ev(s, 'extra', (e) => e.name === 'awk' && e.ok && e.args.some((a) => a.includes('$1') && a.includes('$3'))) },
      { text: '用 `awk \'$3 >= 100 {print $1}\' ore_ledger.txt` 篩選重量 ≥ 100 公斤的礦石', check: (s) => ev(s, 'extra', (e) => e.name === 'awk' && e.ok && e.args.some((a) => a.includes('100'))) },
      {
        text: '用 `awk \'{sum += $3} END {print sum}\' ore_ledger.txt > total_ore.txt` 結算總重量（`500`）',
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
      { who: 'elin', text: '遠方哨站的觀測資料不會自己飛到你桌前——用**信鴿傳訊術 `curl -s`** 向王國離線虛擬觀測法塔 `http://beacon.shellandia/api/status` 拿回即時 **JSON**！' },
      { who: 'cursor', text: '拿到 JSON 千萬別硬用 `grep` 亂切，直接用管線接給文本四神器的第四位王者——**晶石解析術 `jq`**！' },
      { who: 'elin', text: '先用 `jq \'.\'` 美化看結構，再用 `jq -r \'.beacons[] | select(.status == "warning") | .name\'` 揪出所有亮警告燈的魔法燈塔存進 `alert_beacons.txt`！' },
    ],
    objectives: [
      { text: '用 `curl -s http://beacon.shellandia/api/status` 取得虛擬法塔 JSON 回報', check: (s) => ev(s, 'extra', (e) => e.name === 'curl' && e.ok) },
      { text: '用管線 `curl -s http://beacon.shellandia/api/status | jq \'.\'` 美化 JSON 結構', check: (s) => ev(s, 'pipe', (e) => e.commands.includes('curl') && e.commands.includes('jq')) && ev(s, 'extra', (e) => e.name === 'jq' && e.ok) },
      {
        text: '用 `jq -r` 篩出 `warning` 燈塔名稱寫入 `alert_beacons.txt`（僅含 `mist_beacon` 與 `echo_tower`，不含引號）',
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
      { who: 'king', text: '最後一道試煉！剛才 `jq` 揪出遠方的**星界觀星台（`10.0.7.42`）**魔力偏低，你得跨過加密星橋把修復卷軸 `repair_patch.txt` 送過去！' },
      { who: 'cursor', text: '遠端連線用 **`ssh`**、跨城傳檔用 **`scp`**（或增量同步 **`rsync`**）！先用**雙鑰鍛造 `ssh-keygen -t ed25519`** 鑄出公鑰（`.pub`，可貼到遠端或 GitHub）與私鑰（絕不外流）！' },
      { who: 'king', text: '再把別名 `star` 寫進 **`~/.ssh/config`**，就能用 `scp repair_patch.txt star:/srv/beacon/` 傳卷，並以 `ssh star` 免密碼直達觀星台！' },
    ],
    objectives: [
      {
        text: '用 `ssh-keygen -t ed25519` 鍛造公私鑰對，並用 `cat ~/.ssh/id_ed25519.pub` 查看公鑰',
        check: (s) => s.world.fs.isFile(H('.ssh/id_ed25519')) && s.world.fs.isFile(H('.ssh/id_ed25519.pub')) && ev(s, 'read', (e) => e.path === H('.ssh/id_ed25519.pub')),
      },
      {
        text: '在 `~/.ssh/config` 建立星橋別名 `Host star`（含 `HostName 10.0.7.42` 與 `IdentityFile`）',
        check: (s) => {
          const c = s.world.fs.read(H('.ssh/config')) ?? '';
          return /Host\s+star\b/.test(c) && c.includes('10.0.7.42') && c.includes('IdentityFile');
        },
        live: true,
      },
      {
        text: '用 `scp`（或 `rsync`）把 `repair_patch.txt` 傳送到 `star:/srv/beacon/`',
        check: (s) => !!s.world.remotes?.star?.files['/srv/beacon/repair_patch.txt']?.includes('MANA_BOOST'),
        live: true,
      },
      {
        text: '透過 `ssh star` 免密碼連線驗證遠端檔案已送達',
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
            '/srv/beacon/README.txt': '星界觀星台遠端維護目錄\n',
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

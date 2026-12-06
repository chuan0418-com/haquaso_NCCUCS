/** 所有支援的指令說明（help、man、tldr、錯誤提示、拼字建議共用）。畫面上同時顯示真實指令與奇幻咒語名。 */
export interface TldrExample {
  desc: string;
  cmd: string;
}

export interface CommandDoc {
  name: string;
  /** 奇幻王國咒語名（與真實指令並排顯示） */
  spell?: string;
  aliases?: string[];
  usage: string;
  desc: string;
  example?: string;
  tldr?: TldrExample[];
  group: 'unix' | 'bash' | 'git' | 'game';
}

export const COMMAND_DOCS: CommandDoc[] = [
  // ── UNIX／Linux ──
  {
    group: 'unix', name: 'pwd', spell: '定位術', usage: 'pwd',
    desc: '顯示你現在站在王國的哪個位置（完整路徑）', example: 'pwd',
    tldr: [
      { desc: '印出目前所在資料夾的完整路徑', cmd: 'pwd' },
    ],
  },
  {
    group: 'unix', name: 'ls', spell: '洞察術', usage: 'ls [-a] [-l] [資料夾]',
    desc: '列出資料夾裡的地點與物品；-a 連點開頭隱藏檔也看得到，-l 顯示權限與大小', example: 'ls -a',
    tldr: [
      { desc: '列出目前資料夾裡的檔案與子資料夾', cmd: 'ls' },
      { desc: '連隱藏檔（.env、.gitignore 等）一起列出', cmd: 'ls -a' },
      { desc: '以詳細清單顯示權限、大小與檔名', cmd: 'ls -la' },
    ],
  },
  {
    group: 'unix', name: 'cd', spell: '踏步術', usage: 'cd [資料夾]',
    desc: '移動到別的資料夾；cd .. 回上一層，cd ~ 瞬回見習小屋', example: 'cd village',
    tldr: [
      { desc: '走進子資料夾（可一次串接多層路徑）', cmd: 'cd mistwood/lantern_path/hollow' },
      { desc: '退回上一層資料夾', cmd: 'cd ..' },
      { desc: '瞬間回到自己的家目錄（~）', cmd: 'cd ~' },
    ],
  },
  {
    group: 'unix', name: 'cat', spell: '詠讀術', usage: 'cat 檔案…',
    desc: '打開並印出卷軸或檔案的完整內容', example: 'cat royal_notice.txt',
    tldr: [
      { desc: '印出單一檔案內容', cmd: 'cat royal_notice.txt' },
      { desc: '依序印出多個檔案內容', cmd: 'cat part1.txt part2.txt' },
      { desc: '將內容透過管線交給 grep 篩選', cmd: 'cat orders.txt | grep 月光藥水' },
    ],
  },
  {
    group: 'unix', name: 'mkdir', spell: '造屋術', usage: 'mkdir [-p] 資料夾…',
    desc: '建立新資料夾；加 -p 會連上層缺少的資料夾一起建立', example: 'mkdir potion_shed',
    tldr: [
      { desc: '建立一個新資料夾', cmd: 'mkdir potion_shed' },
      { desc: '一次建立多層嵌套資料夾（已存在不報錯）', cmd: 'mkdir -p camp/north/tent' },
    ],
  },
  {
    group: 'unix', name: 'touch', spell: '喚紙術', usage: 'touch 檔案…',
    desc: '建立空白檔案（羊皮紙）', example: 'touch ledger.txt',
    tldr: [
      { desc: '建立一個空白檔案', cmd: 'touch ledger.txt' },
      { desc: '一次建立多個空白檔案', cmd: 'touch a.txt b.txt' },
    ],
  },
  {
    group: 'unix', name: 'echo', spell: '回聲術', usage: 'echo [-n] 文字 [> 檔案]',
    desc: '印出文字；> 覆寫到檔案，>> 接在檔案最後面', example: 'echo "星露草 3 束" > supply.txt',
    tldr: [
      { desc: '在終端機印出一段文字或變數', cmd: 'echo "歡迎來到 Shellandia"' },
      { desc: '覆寫建立檔案（原本內容會被蓋掉）', cmd: 'echo "星露草 3 束" > supply.txt' },
      { desc: '把一行文字追加到檔案末尾（保留舊內容）', cmd: 'echo "第二條：清晨清掃" >> edict.txt' },
    ],
  },
  {
    group: 'unix', name: 'cp', spell: '拓印術', usage: 'cp [-r] 來源… 目的地',
    desc: '複製檔案；複製整個資料夾要加 -r', example: 'cp kingdom_map.txt backup/',
    tldr: [
      { desc: '複製檔案並指定新檔名', cmd: 'cp kingdom_map.txt backup/kingdom_map.txt' },
      { desc: '把檔案複製進既有資料夾（維持原名）', cmd: 'cp kingdom_map.txt backup/' },
      { desc: '遞迴複製整個資料夾', cmd: 'cp -r old_camp new_camp' },
    ],
  },
  {
    group: 'unix', name: 'mv', spell: '移物術／更名術', usage: 'mv 來源… 目的地',
    desc: '搬移檔案或原地改名', example: 'mv herb_draft.txt shelf/herb_list.txt',
    tldr: [
      { desc: '幫檔案改名', cmd: 'mv draft.txt final.txt' },
      { desc: '搬進另一個資料夾並同時改名', cmd: 'mv herb_draft.txt shelf/herb_list.txt' },
      { desc: '把檔案搬進既有資料夾（維持原名）', cmd: 'mv scroll.txt shelf/' },
    ],
  },
  {
    group: 'unix', name: 'rm', spell: '消散術', usage: 'rm [-r] [-f] 路徑…',
    desc: '刪除檔案；刪資料夾要加 -r（沒有資源回收桶，施放前要看清楚）', example: 'rm rotten_wood.txt',
    tldr: [
      { desc: '刪除單一檔案', cmd: 'rm rotten_wood.txt' },
      { desc: '遞迴刪除整個資料夾與裡面所有檔案', cmd: 'rm -r old_logs' },
    ],
  },
  {
    group: 'unix', name: 'grep', spell: '尋跡術', usage: 'grep [-i] [-n] [-r] [-v] [-c] 關鍵字 [檔案…]',
    desc: '找出含有關鍵字的行；-i 不分大小寫，-n 顯示行號，-r 遞迴搜尋整個資料夾', example: 'grep -n 月光藥水 orders.txt',
    tldr: [
      { desc: '在檔案裡找出包含關鍵字的行', cmd: 'grep 月光藥水 orders.txt' },
      { desc: '不分大小寫並顯示行號', cmd: 'grep -in error guard.log' },
      { desc: '搜尋整個資料夾裡所有檔案', cmd: 'grep -r 密鑰 .' },
      { desc: '只計算符合的行數', cmd: 'grep -c 月光藥水 orders.txt' },
    ],
  },
  {
    group: 'unix', name: '|', spell: '咒語連鎖', usage: '指令A | 指令B',
    desc: '管線：把前一道指令的輸出直接接給下一道指令當輸入', example: 'grep 月光藥水 orders.txt | wc -l',
    tldr: [
      { desc: '先篩出特定行，再數有幾行', cmd: 'grep 月光藥水 orders.txt | wc -l' },
      { desc: '篩選後只看前 5 筆結果', cmd: 'grep ERROR guard.log | head -n 5' },
    ],
  },
  {
    group: 'unix', name: 'head', spell: '窺首術', usage: 'head [-n 行數] [檔案]',
    desc: '只看檔案最前面幾行（預設 10 行）', example: 'head -n 3 orders.txt',
    tldr: [
      { desc: '看前 10 行', cmd: 'head guard.log' },
      { desc: '只看最前面 3 行', cmd: 'head -n 3 orders.txt' },
    ],
  },
  {
    group: 'unix', name: 'tail', spell: '窺尾術', usage: 'tail [-n 行數] [檔案]',
    desc: '只看檔案最後面幾行（預設 10 行）', example: 'tail -n 5 guard.log',
    tldr: [
      { desc: '看最後 10 行', cmd: 'tail guard.log' },
      { desc: '只看最後 5 行', cmd: 'tail -n 5 guard.log' },
    ],
  },
  {
    group: 'unix', name: 'wc', spell: '點數術', usage: 'wc [-l] [-w] [-c] [檔案]',
    desc: '計算行數（-l）、字數（-w）、位元組數（-c）', example: 'wc -l orders.txt',
    tldr: [
      { desc: '只算檔案有幾行', cmd: 'wc -l orders.txt' },
      { desc: '接在管線後面數搜尋結果有幾筆', cmd: 'grep 月光藥水 orders.txt | wc -l' },
    ],
  },
  {
    group: 'unix', name: 'sort', spell: '列陣術', usage: 'sort [-n] [-r] [-u] [檔案]',
    desc: '把每一行依字母順序排好；-n 依數字大小、-r 反序、-u 順便去重', example: 'sort gate_scans.txt',
    tldr: [
      { desc: '把名單依字母排序', cmd: 'sort gate_scans.txt' },
      { desc: '排序後去除重複行', cmd: 'sort gate_scans.txt | uniq' },
      { desc: '依數字大小由大到小排序', cmd: 'sort -nr scores.txt' },
    ],
  },
  {
    group: 'unix', name: 'uniq', spell: '去重術', usage: 'uniq [-c] [-d] [-u] [檔案]',
    desc: '合併相鄰的重複行；-c 顯示出現次數（通常先 sort 再 uniq）', example: 'sort gate_scans.txt | uniq -c',
    tldr: [
      { desc: '去除相鄰的重複行', cmd: 'sort gate_scans.txt | uniq' },
      { desc: '統計每一行出現幾次', cmd: 'sort gate_scans.txt | uniq -c' },
      { desc: '只列出重複出現的行', cmd: 'sort names.txt | uniq -d' },
    ],
  },
  {
    group: 'unix', name: 'tree', spell: '全景枝圖', usage: 'tree [-a] [資料夾]',
    desc: '用樹狀圖印出資料夾結構', example: 'tree',
    tldr: [
      { desc: '印出目前資料夾的樹狀結構', cmd: 'tree' },
      { desc: '連隱藏檔一起印出', cmd: 'tree -a' },
    ],
  },
  {
    group: 'unix', name: 'chmod', spell: '解封術／封印術', usage: 'chmod [-R] 權限 檔案',
    desc: '修改讀（r）、寫（w）、執行（x）權限，如 +x、-w、755、600', example: 'chmod +x run.sh',
    tldr: [
      { desc: '加上執行權限，讓 .sh 卷軸能用 ./ 執行', cmd: 'chmod +x run.sh' },
      { desc: '把密鑰檔鎖成只有自己能讀寫', cmd: 'chmod 600 .env' },
      { desc: '遞迴套用到整個資料夾', cmd: 'chmod -R +r scrolls/' },
    ],
  },
  {
    group: 'unix', name: 'whoami', spell: '顯名術', usage: 'whoami',
    desc: '顯示目前登入的使用者名稱', example: 'whoami',
    tldr: [{ desc: '查看目前身分', cmd: 'whoami' }],
  },
  {
    group: 'unix', name: 'id', spell: '驗印術', usage: 'id',
    desc: '顯示目前使用者編號（UID）與所屬公會群組（GID）', example: 'id',
    tldr: [{ desc: '查看使用者與群組編號', cmd: 'id' }],
  },
  {
    group: 'unix', name: 'sudo', spell: '借璽術', usage: 'sudo 指令…',
    desc: '以最高管理者 root 權限暫時執行一道指令', example: 'sudo cat /root/royal_edict.txt',
    tldr: [
      { desc: '讀取國王寶庫裡的機密檔案', cmd: 'sudo cat /root/royal_edict.txt' },
      { desc: '變更檔案擁有者', cmd: 'sudo chown apprentice tower_key.txt' },
      { desc: '更新並安裝系統套件', cmd: 'sudo apt update && sudo apt install rune-radar' },
      { desc: '上一條指令權限不足？用 !! 叫回它，借 root 權限重唸一次', cmd: 'sudo !!' },
    ],
  },
  {
    group: 'unix', name: 'su', spell: '化身術', usage: 'su [-] [使用者]',
    desc: '切換目前終端機的操作使用者身分（用 exit 切回）', example: 'su guard',
    tldr: [
      { desc: '切換為守望衛兵身分', cmd: 'su guard' },
      { desc: '離開目前身分回到原本帳號', cmd: 'exit' },
    ],
  },
  {
    group: 'unix', name: 'chown', spell: '易主術', usage: 'chown [-R] 擁有者 檔案…',
    desc: '變更檔案或資料夾的擁有者（通常需搭配 sudo）', example: 'sudo chown apprentice tower_key.txt',
    tldr: [{ desc: '把檔案所有權交給 apprentice', cmd: 'sudo chown apprentice tower_key.txt' }],
  },
  {
    group: 'unix', name: 'alias', spell: '咒語捷徑', usage: "alias 名稱='指令'",
    desc: '替常用長指令建立簡短別名，常寫在 ~/.bashrc 裡', example: "alias ll='ls -la'",
    tldr: [
      { desc: '建立簡短別名 ll', cmd: "alias ll='ls -la'" },
      { desc: '列出目前所有別名', cmd: 'alias' },
      { desc: '查某個名字是不是別名', cmd: 'type ll' },
      { desc: '暫時不用別名，執行原本的指令', cmd: '\\ls' },
    ],
  },
  {
    group: 'unix', name: 'command', spell: '本尊召喚', usage: 'command [-v] 指令',
    desc: '跳過別名和同名函式，直接執行真正的指令；command -v 顯示這個名字實際會執行什麼', example: 'command -v ll',
    tldr: [
      { desc: '看 ll 實際是什麼', cmd: 'command -v ll' },
      { desc: '跳過別名執行原本的 ls', cmd: 'command ls' },
    ],
  },
  {
    group: 'unix', name: 'ps', spell: '靈視術', usage: 'ps [aux]',
    desc: '列出系統中正在執行的程序（Process）與 PID', example: 'ps aux',
    tldr: [{ desc: '列出所有運作中的程序與 CPU／記憶體占用', cmd: 'ps aux' }],
  },
  {
    group: 'unix', name: 'top', spell: '全景靈視', usage: 'top',
    desc: '依魔力（CPU）消耗由高到低即時檢視程序負載', example: 'top',
    tldr: [{ desc: '檢視吃掉最多 CPU 的暴走程序', cmd: 'top' }],
  },
  {
    group: 'unix', name: 'kill', spell: '停機印／強制封印', usage: 'kill [-9] PID…',
    desc: '終止指定 PID 的程序；-9 為強制封印（SIGKILL）', example: 'kill -9 666',
    tldr: [
      { desc: '溫和送出停機訊號（SIGTERM）', cmd: 'kill 418' },
      { desc: '強制終止卡死的程序（SIGKILL）', cmd: 'kill -9 666' },
    ],
  },
  {
    group: 'unix', name: 'jobs', spell: '分身名冊', usage: 'jobs',
    desc: '列出目前在背景（&）執行的分身工作', example: 'jobs',
    tldr: [
      { desc: '在背景執行工作並查看清單', cmd: 'mist_scan & ; jobs' },
    ],
  },
  {
    group: 'unix', name: 'apt', spell: '工坊召喚', usage: 'sudo apt update | install 套件',
    desc: 'Debian／Ubuntu 系統套件管理工具（更新目錄與安裝軟體）', example: 'sudo apt install rune-radar',
    tldr: [
      { desc: '更新套件型錄清單', cmd: 'sudo apt update' },
      { desc: '安裝指定套件', cmd: 'sudo apt install rune-radar' },
    ],
  },
  {
    group: 'unix', name: 'tar', spell: '行囊封箱術', usage: 'tar -czf|-xzf 檔名.tar.gz [目標]',
    desc: '把檔案與資料夾打包壓縮成 .tar.gz（-czf）或解包還原（-xzf）', example: 'tar -czf supply.tar.gz supply_pack',
    tldr: [
      { desc: '打包並壓縮整個資料夾', cmd: 'tar -czf supply.tar.gz supply_pack' },
      { desc: '解壓縮 .tar.gz 檔案', cmd: 'tar -xzf supply.tar.gz' },
    ],
  },
  {
    group: 'unix', name: 'ln', spell: '傳送門咒', usage: 'ln -s [-f] 真實目標 連結名',
    desc: '建立符號連結（Symbolic Link），讓新路徑直接指向原本檔案', example: 'ln -s /mnt/echomine/level3/deep_shaft/ore_config.txt quick_ore.txt',
    tldr: [
      { desc: '建立符號連結', cmd: 'ln -s /path/to/target quick_link.txt' },
      { desc: '強制覆蓋建立符號連結（常用於 Dotfiles）', cmd: 'ln -sf "$HOME/dotfiles/.bashrc" "$TARGET/.bashrc"' },
    ],
  },
  {
    group: 'unix', name: 'df', spell: '倉儲量測', usage: 'df [-h]',
    desc: '查看系統各磁碟分區總容量與剩餘空間（-h 易讀單位）', example: 'df -h',
    tldr: [{ desc: '以 GB／MB 易讀格式看磁碟空間', cmd: 'df -h' }],
  },
  {
    group: 'unix', name: 'du', spell: '重量秤', usage: 'du [-sh] [路徑…]',
    desc: '估算資料夾或檔案占用的磁碟空間大小', example: 'du -sh *',
    tldr: [{ desc: '查看目前目錄下每個子項各自多大', cmd: 'du -sh *' }],
  },
  {
    group: 'unix', name: 'uname', spell: '王國銘牌', usage: 'uname [-a]',
    desc: '查看作業系統名稱、核心版本與硬體架構', example: 'uname -a',
    tldr: [{ desc: '印出完整系統核心資訊', cmd: 'uname -a' }],
  },
  {
    group: 'unix', name: 'history', spell: '記憶回放', usage: 'history',
    desc: '列出你在終端機輸入過的歷史指令', example: 'history',
    tldr: [
      { desc: '查看最近輸入過的指令清單', cmd: 'history' },
      { desc: '!! 代表上一條指令，原封不動再執行一次', cmd: '!!' },
      { desc: '!$ 代表上一條指令的最後一個參數（例如剛建好的資料夾）', cmd: 'cd !$' },
    ],
  },
  {
    group: 'unix', name: 'find', spell: '千里尋蹤', usage: 'find 路徑 -name "樣式" [-exec …]',
    desc: '遞迴搜尋目錄底下符合檔名或型別條件的所有檔案', example: 'find . -name "*.rune"',
    tldr: [
      { desc: '找出所有副檔名為 .rune 的檔案', cmd: 'find . -name "*.rune"' },
      { desc: '找到後直接交給 cat 批次讀取', cmd: 'find . -name "*.rune" -exec cat {} +' },
    ],
  },
  {
    group: 'unix', name: 'xargs', spell: '連鎖投遞術', usage: '指令 | xargs 目標指令',
    desc: '把管線傳來的清單拆成參數，批次送給下一個指令執行', example: 'find . -name "*.rune" | xargs cat',
    tldr: [
      { desc: '把 find 找到的檔案全部交給 cat 印出', cmd: 'find . -name "*.rune" | xargs cat' },
    ],
  },
  {
    group: 'unix', name: 'sed', spell: '流光改字術', usage: "sed 's/舊字/新字/g' [檔案]",
    desc: '串流文字編輯器，可批次替換或刪除符合規則的文字', example: "sed 's/shade/shadow/g' ancient_spells.txt",
    tldr: [
      { desc: '把整份檔案的舊字全部替換成新字', cmd: "sed 's/shade/shadow/g' ancient_spells.txt" },
      { desc: '直接覆寫修改原檔案（-i）', cmd: "sed -i 's/shade/shadow/g' ancient_spells.txt" },
    ],
  },
  {
    group: 'unix', name: 'awk', spell: '分欄煉金術', usage: "awk '{動作}' [檔案]",
    desc: '按欄位切割文字並進行篩選、格式輸出與數值統計', example: "awk '{print $1, $3}' ore_ledger.txt",
    tldr: [
      { desc: '印出第 1 欄與第 3 欄', cmd: "awk '{print $1, $3}' ore_ledger.txt" },
      { desc: '篩選第 3 欄大於等於 100 的行', cmd: "awk '$3 >= 100 {print $1}' ore_ledger.txt" },
      { desc: '加總第 3 欄並在最後印出總和', cmd: "awk '{sum += $3} END {print sum}' ore_ledger.txt" },
    ],
  },
  {
    group: 'unix', name: 'curl', spell: '信鴿傳訊術', usage: 'curl [-s] [-v] [-m 秒] [--retry 次] 網址',
    desc: '向伺服器端點發送請求並取得回應（純離線教學模擬，支援 -v 延遲拆解、-m 逾時、--retry 重試；請勿輸入真實 API 金鑰或明文密碼）', example: 'curl -s http://beacon.shellandia/api/status',
    tldr: [
      { desc: '靜音模式取得 JSON 回報', cmd: 'curl -s http://beacon.shellandia/api/status' },
      { desc: '檢視請求／回應標頭與模擬延遲拆解', cmd: 'curl -v http://beacon.shellandia/health' },
      { desc: '設定逾時上限（秒），超過即回傳退出碼 28', cmd: 'curl -m 1 http://beacon.shellandia/slow' },
      { desc: '遇到 503 暫時故障時自動重試', cmd: 'curl --retry 2 http://beacon.shellandia/unstable' },
      { desc: '搭配 jq 管線美化 JSON', cmd: "curl -s http://beacon.shellandia/api/status | jq '.'" },
    ],
  },
  {
    group: 'unix', name: 'jq', spell: '晶石解析術', usage: "jq [-r] '篩選式' [檔案]",
    desc: '專門美化、查詢與過濾 JSON 資料的神器（-r 去除字串雙引號）', example: "jq -r '.beacons[] | select(.status == \"warning\") | .name' beacons.json",
    tldr: [
      { desc: '美化縮排顯示整個 JSON', cmd: "jq '.' beacons.json" },
      { desc: '展開陣列並篩選出警告燈塔名稱', cmd: "jq -r '.beacons[] | select(.status == \"warning\") | .name' beacons.json" },
    ],
  },
  {
    group: 'unix', name: 'ssh-keygen', spell: '雙鑰鍛造', usage: 'ssh-keygen -t ed25519',
    desc: '產生 SSH 公私鑰對（純離線模擬，請勿貼入真實私鑰；實務上 .pub 公鑰交給遠端、私鑰妥善自留）', example: 'ssh-keygen -t ed25519',
    tldr: [{ desc: '生成現代 ed25519 公私鑰對', cmd: 'ssh-keygen -t ed25519' }],
  },
  {
    group: 'unix', name: 'ssh', spell: '星橋遠聯', usage: 'ssh 別名或主機 [指令]',
    desc: '透過加密通道免密碼登入遠端主機或執行指令（純離線模擬，僅限教學主機，請勿輸入真實伺服器 IP 或密碼）', example: 'ssh star',
    tldr: [
      { desc: '使用 ~/.ssh/config 別名連入遠端終端機', cmd: 'ssh star' },
      { desc: '直接在遠端執行單一指令', cmd: 'ssh star "cat /srv/beacon/repair_patch.txt"' },
    ],
  },
  {
    group: 'unix', name: 'scp', spell: '星橋傳卷', usage: 'scp 本地檔案 別名:遠端路徑',
    desc: '透過 SSH 加密通道在本地與遠端主機之間複製檔案（純離線教學模擬，請勿輸入真實憑證或公網主機）', example: 'scp repair_patch.txt star:/srv/beacon/',
    tldr: [{ desc: '把本地卷軸傳送到遠端城堡', cmd: 'scp repair_patch.txt star:/srv/beacon/' }],
  },
  {
    group: 'unix', name: 'rsync', spell: '增量同步術', usage: 'rsync -av 來源 目的地',
    desc: '只傳輸變動差異的高效檔案同步工具', example: 'rsync -av repair_patch.txt star:/srv/beacon/',
    tldr: [{ desc: '同步檔案至遠端主機', cmd: 'rsync -av repair_patch.txt star:/srv/beacon/' }],
  },
  {
    group: 'bash', name: 'check_yaml', spell: '法陣格式校驗', usage: 'check_yaml 檔案.yml',
    desc: '檢查 YAML 設定檔是否混用 Tab、冒號漏空白或縮排不對齊', example: 'check_yaml ritual.yml',
    tldr: [{ desc: '驗證 YAML 法陣配置檔格式', cmd: 'check_yaml ritual.yml' }],
  },
  {
    group: 'unix', name: 'yamllint', spell: '設定檔語法診斷', usage: 'yamllint [-s|--strict] 檔案.yml [更多檔案...]',
    desc: '離線檢查 YAML 設定檔的 Tab 縮排、冒號空白、未閉合引號、奇數／錯亂縮排、同層重複鍵與空檔案警告',
    example: 'yamllint .github/workflows/ci.yml',
    tldr: [
      { desc: '檢查單一 YAML 檔案的語法與縮排錯誤', cmd: 'yamllint config.yml' },
      { desc: '一次檢查多個 YAML 設定檔', cmd: 'yamllint docker-compose.yml .github/workflows/ci.yml' },
      { desc: '嚴格模式：連空檔案警告也視為失敗（退出碼 1）', cmd: 'yamllint --strict empty.yml' },
    ],
  },
  // ── Bash 星符學院 ──
  {
    group: 'bash', name: '變數', spell: '符文匣', aliases: ['=', 'variable', 'var'],
    usage: '名稱=值　echo $名稱',
    desc: '把值存進變數，用 $名稱 拿出來；等號兩邊不能有空格', example: 'HERO=見習法師; echo $HERO',
    tldr: [
      { desc: '存入變數（= 兩邊不可留空白）', cmd: 'HERO=見習法師' },
      { desc: '含有空白時用引號包起來', cmd: 'ITEM="月光藥水"' },
      { desc: '在句子中展開變數', cmd: 'echo "$HERO 拿著 $ITEM"' },
    ],
  },
  {
    group: 'bash', name: '陣列', spell: '符文列', aliases: ['array', 'arr', '${arr[@]}'],
    usage: '名稱=(值1 值2)　${名稱[索引]}　"${名稱[@]}"',
    desc: '一個變數裝好幾個值；索引從 0 開始，"${名稱[@]}" 取出全部、${#名稱[@]} 是個數；declare -A 建立用文字當鍵的關聯陣列',
    example: 'bag=(火把 "月光 藥水"); echo ${bag[1]}',
    tldr: [
      { desc: '建立陣列（有空白的值用引號包起來）', cmd: 'bag=(火把 "月光 藥水" 地圖)' },
      { desc: '取第 2 個（索引從 0 開始）', cmd: 'echo ${bag[1]}' },
      { desc: '逐一處理每個元素', cmd: 'for item in "${bag[@]}"; do echo "$item"; done' },
      { desc: '加一個元素、看有幾個', cmd: 'bag+=(鑰匙); echo ${#bag[@]}' },
      { desc: '關聯陣列：用名字查值', cmd: 'declare -A hp; hp[史萊姆]=5; echo ${hp[史萊姆]}' },
    ],
  },
  {
    group: 'bash', name: '引號', spell: '凍結／活字引號', aliases: ['quote', '"', "'"],
    usage: '"雙引號"　\'單引號\'',
    desc: '雙引號裡的 $變數 會展開成值；單引號裡的字全部凍結原封不動', example: 'echo "$ITEM" \'$ITEM\'',
    tldr: [
      { desc: '雙引號（活字）：展開裡面的 $PRICE', cmd: 'echo "每瓶 $PRICE 枚星塵幣"' },
      { desc: '單引號（凍結）：照字面印出 $PRICE', cmd: "echo '變數寫法是 $PRICE'" },
    ],
  },
  {
    group: 'bash', name: '$?', spell: '施法回報', aliases: ['?', 'exit-status'],
    usage: 'echo $?',
    desc: '上一個指令的結束狀態：0 代表成功，非 0 代表失敗', example: 'cat nope.txt; echo $?',
    tldr: [
      { desc: '立刻檢查剛才那一行指令成不成功', cmd: 'echo $?' },
    ],
  },
  {
    group: 'bash', name: '&&', spell: '順承鍊／備援鍊', aliases: ['||'],
    usage: '指令A && 指令B　指令A || 指令B',
    desc: '&& 前面成功才做後面；|| 前面失敗才做後面', example: 'cd pantry && echo 成功',
    tldr: [
      { desc: '確定進得了資料夾才印出成功', cmd: 'cd pantry && echo "材料庫開門成功"' },
      { desc: '找不到檔案時自動寫入缺料清單', cmd: 'cat phoenix_ash.txt || echo "鳳凰灰" >> missing.txt' },
    ],
  },
  {
    group: 'bash', name: '$( )', spell: '擷果術', aliases: ['subshell', '$()', 'cmdsub'],
    usage: '變數=$(指令)',
    desc: '把括號裡指令印出的結果存進變數或塞進文字裡', example: 'COUNT=$(grep 月光藥水 orders.txt | wc -l)',
    tldr: [
      { desc: '把篩選後的筆數存進變數', cmd: 'COUNT=$(grep 月光藥水 orders.txt | wc -l)' },
      { desc: '把指令輸出直接嵌進句子', cmd: 'echo "目前在 $(pwd)"' },
    ],
  },
  {
    group: 'bash', name: '$(( ))', spell: '星算術', aliases: ['arith', '$(())', '(())'],
    usage: 'echo $((算式))',
    desc: '整數四則運算，支援 + - * / % ** 與比較；括號裡變數可省去 $', example: 'echo $((COUNT * 50))',
    tldr: [
      { desc: '計算變數乘以單價', cmd: 'echo $((COUNT * 50))' },
      { desc: '把算式結果寫進報告', cmd: 'echo "共 $((COUNT * 50)) 枚星塵幣" > daily_report.txt' },
    ],
  },
  {
    group: 'bash', name: 'if', spell: '條件結界', aliases: ['elif', 'else', 'fi', 'test', '[', '[['],
    usage: 'if [ 條件 ]; then 指令; fi',
    desc: '條件成立才執行；常用 -f 檔案、-d 資料夾、-eq 等於、-gt 大於', example: 'if [ -f edict.txt ]; then echo 存在; fi',
    tldr: [
      { desc: '檢查檔案是否存在', cmd: 'if [ -f orders.txt ]; then echo "找到訂單"; fi' },
      { desc: '比對數字大小', cmd: 'if [ "$COUNT" -gt 5 ]; then echo "數量充足"; else echo "快補貨"; fi' },
    ],
  },
  {
    group: 'bash', name: 'for', spell: '迴圈詠唱', aliases: ['do', 'done'],
    usage: 'for 變數 in 清單; do 指令; done',
    desc: '對清單裡的每一項重複執行一次', example: 'for f in *.txt; do echo "$f"; done',
    tldr: [
      { desc: '對多個名字依序執行', cmd: 'for herb in 星露草 藍螢花; do echo "採集 $herb"; done' },
      { desc: '巡覽目前資料夾所有 .txt 檔案', cmd: 'for f in *.txt; do wc -l "$f"; done' },
    ],
  },
  {
    group: 'bash', name: 'while', spell: '守望詠唱', aliases: ['until'],
    usage: 'while 條件; do 指令; done',
    desc: '條件成立就一直重複執行', example: 'n=1; while [ $n -le 3 ]; do echo $n; n=$((n+1)); done',
    tldr: [
      { desc: '逐行讀取檔案內容', cmd: 'while read line; do echo "* $line"; done < orders.txt' },
      { desc: '計數迴圈從 1 數到 3', cmd: 'n=1; while [ $n -le 3 ]; do echo $n; n=$((n+1)); done' },
    ],
  },
  {
    group: 'bash', name: 'case', spell: '分流結界', aliases: ['esac'],
    usage: 'case 值 in 模式) 指令 ;; esac',
    desc: '依比對模式選一條路執行，* 代表其他所有情況', example: 'case $1 in start) echo 開啟 ;; *) echo 未知 ;; esac',
    tldr: [
      { desc: '依參數分流執行', cmd: 'case $1 in open) echo 開門 ;; close) echo 關門 ;; *) echo 用法錯誤 ;; esac' },
    ],
  },
  {
    group: 'bash', name: '函式', spell: '自創咒語', aliases: ['function', '()'],
    usage: '名稱() { 指令; }',
    desc: '把一串指令封裝成新名字，用 $1 $2 接收參數', example: 'greet() { echo "你好，$1"; }; greet 游標',
    tldr: [
      { desc: '定義函式並帶參數呼叫', cmd: 'greet() { echo "你好，$1"; }; greet 游標' },
    ],
  },
  {
    group: 'bash', name: '腳本', spell: '封印卷軸', aliases: ['script', '.sh', './', 'shebang', '#!'],
    usage: './檔名.sh　bash 檔名.sh',
    desc: '把多行指令寫進 .sh 檔；加上 chmod +x 後就能用 ./ 執行', example: 'chmod +x patrol.sh && ./patrol.sh',
    tldr: [
      { desc: '直接用 bash 執行卷軸', cmd: 'bash patrol.sh' },
      { desc: '解封執行權限後用 ./ 執行', cmd: 'chmod +x patrol.sh && ./patrol.sh' },
    ],
  },
  {
    group: 'bash', name: 'export', spell: '氣場銘刻', usage: 'export [-n] 名稱=值',
    desc: '將變數標記為環境變數傳給子腳本；-n 取消匯出', example: 'export REALM=Shellandia',
    tldr: [
      { desc: '設定並匯出環境變數', cmd: 'export REALM=Shellandia' },
      { desc: '取消匯出狀態', cmd: 'export -n REALM' },
    ],
  },
  {
    group: 'bash', name: 'read', spell: '逐行擷取', usage: '… | while read 變數; do …; done',
    desc: '從管線或 < 檔案一次讀進一行存入變數', example: 'while read line; do echo "* $line"; done < orders.txt',
    tldr: [
      { desc: '搭配 while 逐行處理檔案', cmd: 'while read line; do echo "- $line"; done < orders.txt' },
    ],
  },
  {
    group: 'bash', name: 'printf', spell: '定格書寫', usage: 'printf "格式" 參數…',
    desc: '依格式印出文字：%s 字串、%d 整數、\\n 換行', example: 'printf "%s：%d 枚\n" 月光藥水 50',
    tldr: [
      { desc: '對齊格式印出文字與數字', cmd: 'printf "%s：%d 枚星塵幣\n" 月光藥水 50' },
    ],
  },
  {
    group: 'bash', name: 'source', spell: '共鳴載入', aliases: ['.'],
    usage: 'source 檔案',
    desc: '在目前 shell 直接執行檔案，裡面的變數會留存下來', example: 'source config.sh',
    tldr: [
      { desc: '載入設定檔讓裡面的變數立刻生效', cmd: 'source config.sh' },
    ],
  },
  // ── Git 白塔時之書 ──
  {
    group: 'git', name: 'git init', spell: '開啟時之書', usage: 'git init',
    desc: '把目前資料夾初始化為 Git 儲存庫（建立隱藏 .git 目錄）', example: 'git init',
    tldr: [
      { desc: '在目前資料夾開啟新的 Git 倉庫', cmd: 'git init' },
    ],
  },
  {
    group: 'git', name: 'git status', spell: '翻閱現況', usage: 'git status',
    desc: '檢視哪些檔案未追蹤、已修改、或已放上封存台（暫存區）', example: 'git status',
    tldr: [
      { desc: '查看工作區與暫存區的完整狀態', cmd: 'git status' },
    ],
  },
  {
    group: 'git', name: 'git add', spell: '擺上封存台', usage: 'git add 檔案… | git add .',
    desc: '把指定檔案或改動放進暫存區，準備封存成下一個時刻', example: 'git add edict.txt',
    tldr: [
      { desc: '只將單一檔案放上暫存區', cmd: 'git add edict.txt' },
      { desc: '一次加入多個指定檔案', cmd: 'git add .gitignore guild_log.txt' },
      { desc: '加入所有未忽略的變動', cmd: 'git add .' },
    ],
  },
  {
    group: 'git', name: 'git commit', spell: '封存時刻', usage: 'git commit -m "說明"',
    desc: '將暫存區內容封存成一個永久歷史版本（commit）', example: 'git commit -m "封存第一條法典"',
    tldr: [
      { desc: '封存已暫存的修改並附上說明', cmd: 'git commit -m "封存第一條法典"' },
      { desc: '快速暫存已追蹤檔的修改並提交', cmd: 'git commit -am "更新法典條文"' },
    ],
  },
  {
    group: 'git', name: 'git log', spell: '翻閱史冊', usage: 'git log [--oneline] [--all]',
    desc: '查看所有歷史封存紀錄', example: 'git log --oneline',
    tldr: [
      { desc: '查看完整歷史紀錄', cmd: 'git log' },
      { desc: '每個版本濃縮成一行顯示', cmd: 'git log --oneline' },
      { desc: '連其他分支的紀錄一起列出', cmd: 'git log --oneline --all' },
    ],
  },
  {
    group: 'git', name: 'git diff', spell: '比對差異', usage: 'git diff [--staged]',
    desc: '逐行比對檔案新增或刪除了哪些內容', example: 'git diff',
    tldr: [
      { desc: '查看還沒 git add 的修改內容', cmd: 'git diff' },
      { desc: '查看已經 git add、準備提交的修改', cmd: 'git diff --staged' },
    ],
  },
  {
    group: 'git', name: 'git branch', spell: '平行時間線', usage: 'git branch [名稱] | git branch -d 名稱',
    desc: '列出、建立或刪除分支', example: 'git branch festival',
    tldr: [
      { desc: '列出所有分支（* 代表目前所在）', cmd: 'git branch' },
      { desc: '建立新分支', cmd: 'git branch festival' },
      { desc: '刪除已合併的分支（強制刪除用 -D）', cmd: 'git branch -d festival' },
    ],
  },
  {
    group: 'git', name: 'git switch', spell: '跨線行走', usage: 'git switch 分支 | git switch -c 新分支',
    desc: '切換分支；加 -c 會同時建立並切換過去', example: 'git switch -c festival',
    tldr: [
      { desc: '切換到既有分支', cmd: 'git switch main' },
      { desc: '建立新分支並立刻切換過去', cmd: 'git switch -c festival' },
    ],
  },
  {
    group: 'git', name: 'git checkout', spell: '時光跳躍', usage: 'git checkout 分支或提交 | git checkout -b 新分支',
    desc: '切換到分支或舊版本提交', example: 'git checkout main',
    tldr: [
      { desc: '切換到指定分支', cmd: 'git checkout main' },
      { desc: '建立並切換到新分支', cmd: 'git checkout -b hotfix' },
    ],
  },
  {
    group: 'git', name: 'git merge', spell: '時間線融合', usage: 'git merge 分支 | git merge --abort',
    desc: '把別的分支的歷史合併回目前分支', example: 'git merge festival',
    tldr: [
      { desc: '把指定分支合併到目前分支', cmd: 'git merge festival' },
      { desc: '遇衝突想先退回合併前狀態', cmd: 'git merge --abort' },
    ],
  },
  {
    group: 'git', name: 'git rebase', spell: '重寫時間線', usage: 'git rebase 分支 | --continue | --abort',
    desc: '把目前分支的提交整齊接到另一個分支最新提交後面', example: 'git rebase main',
    tldr: [
      { desc: '把目前分支接到 main 最新處', cmd: 'git rebase main' },
      { desc: '解完衝突後繼續／放棄重定基底', cmd: 'git rebase --continue' },
    ],
  },
  {
    group: 'git', name: 'git restore', spell: '復原卷軸', usage: 'git restore [--staged] 檔案',
    desc: '放棄工作區修改，或加 --staged 將檔案移出暫存區', example: 'git restore edict.txt',
    tldr: [
      { desc: '放棄工作目錄中未暫存的修改', cmd: 'git restore edict.txt' },
      { desc: '把不小心 add 進去的檔案移出暫存區', cmd: 'git restore --staged rough_doodle.txt' },
    ],
  },
  // ── 遊戲輔助 ──
  {
    group: 'game', name: 'tldr', spell: '隨身咒語小抄', usage: 'tldr [指令]',
    desc: '顯示任何指令的白話說明與 2～4 個最常用實戰範例', example: 'tldr grep',
    tldr: [
      { desc: '列出最常查詢的咒語索引', cmd: 'tldr' },
      { desc: '查詢單一指令的精簡範例', cmd: 'tldr grep' },
      { desc: '查詢 Git 子指令範例', cmd: 'tldr git commit' },
    ],
  },
  {
    group: 'unix', name: 'vim', spell: '符文刻台', aliases: ['vi'], usage: 'vim 檔案',
    desc: '在終端機內開啟互動式文字編輯器。支援一般（NORMAL）、插入（INSERT）、視覺選取（VISUAL／V-LINE）、指令與搜尋模式，含跳字、次數前綴、重做、搜尋高亮與相對行號',
    example: 'vim seal.txt',
    tldr: [
      { desc: '開啟檔案進入一般模式（NORMAL）', cmd: 'vim seal.txt' },
      { desc: '按 i／I（行首）／A（行尾）／o（新行）進插入模式，按 Esc 或 Ctrl+c 返回', cmd: 'i / I / A / o → Esc' },
      { desc: '存檔離開或放棄離開（也可用快捷鍵 ZZ 存檔離開、ZQ 放棄離開）', cmd: ':wq / :q! / ZZ / ZQ' },
      { desc: '單字跳轉與次數前綴：w/b/e 跳字、^ 行首非空白、數字配動作（如 3j、2dd、4w）', cmd: 'w / b / e / ^ / 3j / 2dd' },
      { desc: '視覺選取模式：v 選字元、V 選整行，拉出反白後按 y 複製、d 刪除、c 改寫', cmd: 'v / V → y / d / c' },
      { desc: '常用編輯與重做：dd 刪行、dw/cw 刪改字、cc/D/C 改行、r 換字、J 併行、p/P 貼上、u 復原、Ctrl+r 重做', cmd: 'dd / dw / cw / r / J / p / u / Ctrl+r' },
      { desc: '搜尋高亮與相對行號：/關鍵字 搜尋（n 下一個、N 上一個）、:noh 關高亮、:set rnu 切相對行號', cmd: '/word → n / N → :noh / :set rnu' },
    ],
  },
  {
    group: 'unix', name: 'docker', spell: '容器方舟', aliases: ['docker-compose'], usage: 'docker <images|build|run|ps|logs|exec|stop|rm|compose> …',
    desc: '純離線容器化模擬工具：從 Dockerfile 建置映像檔、啟動並映射本機埠號（可用 curl localhost:<port> 驗證）、檢視日誌、進入容器執行指令，以及用 docker compose 一次啟動多服務',
    example: 'docker run -d -p 8080:80 --name web nginx:alpine',
    tldr: [
      { desc: '列出目前可用的映像檔', cmd: 'docker images' },
      { desc: '依目前目錄的 Dockerfile 建置映像檔', cmd: 'docker build -t myapp:1.0 .' },
      { desc: '在背景啟動容器並將主機 8080 埠映射到容器 80 埠', cmd: 'docker run -d -p 8080:80 --name web nginx:alpine' },
      { desc: '查看執行中容器與輸出日誌', cmd: 'docker ps && docker logs web' },
      { desc: '在執行中容器內執行指令（如查環境變數）', cmd: 'docker exec web env' },
      { desc: '停止並移除容器', cmd: 'docker stop web && docker rm web' },
      { desc: '依 docker-compose.yml 啟動或關閉多服務容器', cmd: 'docker compose up -d && docker compose down' },
    ],
  },
  { group: 'game', name: 'edit', spell: '展開卷軸', usage: 'edit 檔案', desc: '開啟簡易編輯視窗修改檔案（手機也方便）', example: 'edit edict.txt' },
  { group: 'game', name: 'hint', spell: '詢問游標', usage: 'hint', desc: '向小火精「游標」取得下一步提示', example: 'hint' },
  { group: 'game', name: 'man', spell: '咒語大百科', usage: 'man 指令', desc: '查看指令完整用法說明', example: 'man ls' },
  { group: 'game', name: 'clear', spell: '淨化石板', usage: 'clear', desc: '清除終端機畫面', example: 'clear' },
];

export const GIT_SUBCOMMANDS = [
  'init', 'status', 'add', 'commit', 'log', 'diff', 'branch', 'switch', 'checkout',
  'merge', 'rebase', 'restore', 'reset', 'revert', 'stash', 'cherry-pick', 'reflog',
  'bisect', 'rm', 'mv', 'tag', 'show', 'config', 'help',
];

export const UNIX_COMMANDS = [
  'pwd', 'ls', 'cd', 'cat', 'mkdir', 'touch', 'echo', 'rm', 'mv', 'cp',
  'grep', 'head', 'tail', 'wc', 'sort', 'uniq', 'tree', 'chmod', 'whoami',
  'id', 'sudo', 'su', 'chown', 'alias', 'unalias', 'source',
  'ps', 'top', 'kill', 'jobs', 'apt', 'tar', 'gzip', 'ln', 'df', 'du', 'uname', 'history',
  'find', 'xargs', 'sed', 'awk', 'curl', 'jq', 'check_yaml', 'yamllint',
  'ssh-keygen', 'ssh', 'scp', 'rsync', 'docker', 'docker-compose',
  'git', 'tldr', 'edit', 'help', 'man', 'hint', 'clear',
];

/** 常見 Windows 指令對照，新手打錯時友善提醒。 */
export const WINDOWS_ALIASES: Record<string, string> = {
  dir: 'ls',
  cls: 'clear',
  type: 'cat',
  del: 'rm',
  erase: 'rm',
  copy: 'cp',
  move: 'mv',
  rename: 'mv',
  ren: 'mv',
  md: 'mkdir',
  rd: 'rm -r',
};

/** 依編輯距離猜玩家是不是打錯字。 */
export function suggest(input: string, candidates: string[]): string | null {
  if (!input || input.length > 20) return null;
  const a = input.toLowerCase();
  let best: string | null = null;
  let bestD = Infinity;
  for (const c of candidates) {
    const b = c.toLowerCase();
    if (b === a) return c;
    const d = levenshtein(a, b);
    const max = a.length <= 3 ? 1 : 2;
    if (d <= max && d < bestD) {
      bestD = d;
      best = c;
    }
  }
  return best;
}

function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  const dp = Array.from({ length: m + 1 }, () => new Array<number>(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let v = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        v = Math.min(v, dp[i - 2][j - 2] + 1);
      }
      dp[i][j] = v;
    }
  }
  return dp[m][n];
}

/** 找出指令的奇幻咒語名（找不到回傳 null）。 */
export function spellName(cmd: string): string | null {
  const key = cmd.trim();
  const doc = COMMAND_DOCS.find((d) => d.name === key || d.aliases?.includes(key));
  return doc?.spell ?? null;
}

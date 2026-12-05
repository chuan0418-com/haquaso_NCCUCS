# UNIX／Linux 路線劇本：探索指令王國

> 路線特色：從霧語村出發，一步步走遍整座 Shellandia 的真實 Linux 目錄地圖，從最基礎的移動讀檔，一路練到文字偵探、權限與個人法袍環境、魔像程序鎮壓、工匠工具箱、專家級文本四神器（`grep`/`sed`/`awk`/`jq`）與星橋遠端連線（`ssh`/`scp`/`rsync`）。
> 全路線規劃：共 7 章 27 關（完整版）。

---

## 第 1 章：新手村——霧語村的第一道咒語（`unix-1`｜新手）

> **本章核心指令**：`pwd`、`ls`、`ls -a`、`cd`、`cat`、`mkdir`、`touch`、`echo`、`>`、`cp`、`mv`、`rm`、相對路徑與絕對路徑。
> **起點目錄**：`/home/apprentice`（見習小屋 `~`）。

---

### 關卡 `unix-1-1`：點亮符文石板

- **劇情開場**：
  1. `cursor`：「嗨，新來的學徒！我是住在你石板角落的小火精**游標**。歡迎來到指令王國 Shellandia！」
  2. `cursor`：「這塊黑黑的符文石板叫做『終端機』，這裡沒有滑鼠可以點——只要打下指令咒語、按 Enter，王國就會照你的話動作。」
  3. `cursor`：「你看輸入列前面的 `apprentice@shellandia:~$`，代表你是學徒，正站在自己的小屋 `~` 裡。隨時忘記某道咒語怎麼用，打 **`tldr 指令名`**（隨身咒語小抄）就能秒看精簡範例！」
  4. `note`：剛獲得符文石板的你，先搞清楚自己身在何處，再走到霧語村廣場讀出第一封王國通知吧。

- **初始場景檔案建議**：
  - `/home/apprentice/satchel/guide.txt`：`歡迎來到 Shellandia！忘記咒語時隨時輸入 tldr <指令名> 看隨身小抄，或輸入 hint 取得關卡提示。`
  - `/home/apprentice/village/royal_notice.txt`：`致新任咒語學徒：\n霧語森林近日出現異常迷霧，請至霧語村完成基礎試煉，取得巡林許可。\n—— 守望隊長布蘭`
  - `/home/apprentice/village/fountain.txt`：`村口噴泉正冒著微光，水面上映出「~ 代表家目錄」幾個字。`

- **任務目標清單**：
  1. 施放定位術 `pwd`，確認自己現在的完整位置。
  2. 施放洞察術 `ls`，看看小屋周圍有哪些地點和物品。
  3. 施放踏步術 `cd village`，走進霧語村廣場。
  4. 施放詠讀術 `cat royal_notice.txt`，讀出王國的入學通知。

- **要用的指令（含咒語名）**：
  - `pwd`｜定位術
  - `ls`｜洞察術
  - `cd`｜踏步術
  - `cat`｜詠讀術

- **過關條件**：
  1. 觸發 `pwd` 事件。
  2. 在 `/home/apprentice` 觸發 `ls` 事件。
  3. 成功 `cd` 進入 `/home/apprentice/village`。
  4. 成功 `cat` 讀取 `/home/apprentice/village/royal_notice.txt`。

- **3 層提示**：
  - **第 1 層（方向）**：先問石板「我在哪裡」，再看看眼前有哪些資料夾，走進村莊後打開那封王國通知。
  - **第 2 層（指令）**：依序會用到 `pwd`、`ls`、`cd 資料夾名` 和 `cat 檔名`。打檔名打到一半可以按 `Tab` 自動補完喔！
  - **第 3 層（完整解答）**：
    ```bash
    pwd
    ls
    cd village
    cat royal_notice.txt
    ```

- **過關台詞**：
  - `cursor`：「太棒了！你一口氣點亮了四道最實用的基本咒語：`pwd` 我在哪、`ls` 這裡有什麼、`cd` 走過去、`cat` 讀內容。以後不管在哪一關忘記用法，隨時喊一聲 `tldr ls` 或 `tldr grep` 就能翻開我的隨身咒語小抄喔！」

---

### 關卡 `unix-1-2`：穿過霧語森林的暗門

- **劇情開場**：
  1. `bran`：「你就是新來的學徒？正好！巡林用的**月光通行章**被我不小心掉在霧語森林深處的樹洞裡了。」
  2. `cursor`：「森林裡一層包著一層，走進去要記得怎麼走出來！`cd ..` 可以退回上一層，直接打 `cd ~` 或 `cd` 就能瞬間飛回自己的小屋。」
  3. `cursor`：「還有喔，有些藏起來的秘寶名字前面會多一個小點 `.`，普通的 `ls` 看不到，要施放真視術 `ls -a` 才會現形！」

- **初始場景檔案建議**（起點 `/home/apprentice`）：
  - `/home/apprentice/mistwood/lantern_path/signpost.txt`：`往內走是耳語樹洞（hollow），小心別迷路！`
  - `/home/apprentice/mistwood/lantern_path/hollow/moss.txt`：`這是一團軟綿綿的螢光青苔，下面好像壓著什麼……試試 ls -a？`
  - `/home/apprentice/mistwood/lantern_path/hollow/.moon_seal.txt`：`【月光通行章】序號：SH-019\n持有者可自由進出霧語村與守望塔外圍。`

- **任務目標清單**：
  1. 一路走進樹洞 `/home/apprentice/mistwood/lantern_path/hollow`（可用連續路徑一次走進去，或一層一層走）。
  2. 施放真視術 `ls -a`，找出藏起來的隱藏檔案 `.moon_seal.txt`。
  3. 用 `cat .moon_seal.txt` 確認通行章上的序號。
  4. 用相對或絕對路徑回到家目錄 `/home/apprentice`（例如 `cd ~` 或 `cd ../../..`）。

- **要用的指令（含咒語名）**：
  - `cd 路徑`／`cd ..`／`cd ~`｜踏步術（相對與絕對路徑）
  - `ls -a`｜真視術
  - `cat`｜詠讀術

- **過關條件**：
  1. 曾經進入 `/home/apprentice/mistwood/lantern_path/hollow`。
  2. 在 `hollow` 目錄執行過 `ls -a`。
  3. 讀取過 `/home/apprentice/mistwood/lantern_path/hollow/.moon_seal.txt`。
  4. 最後所在目錄回到 `/home/apprentice`（狀態型條件 `live: true`）。

- **3 層提示**：
  - **第 1 層（方向）**：往 `mistwood` 裡頭一路走到最深的 `hollow` 樹洞，打開隱藏視角讀出通行章，最後瞬移回自己的小屋。
  - **第 2 層（指令）**：用 `cd mistwood/lantern_path/hollow` 可以一次跨多層；到了之後用 `ls -a` 找點開頭的檔案，再用 `cat` 讀它；回家用 `cd ~`。
  - **第 3 層（完整解答）**：
    ```bash
    cd mistwood/lantern_path/hollow
    ls -a
    cat .moon_seal.txt
    cd ~
    ```

- **過關台詞**：
  - `bran`：「動作真快！這就是路徑的力量——用 `/` 把層層地點串起來就能直達目標，加上 `ls -a`，以後王國裡任何隱藏檔（像 `.env`、`.gitignore`）都逃不過你的眼睛。」

---

### 關卡 `unix-1-3`：搭建見習藥棚

- **劇情開場**：
  1. `cursor`：「拿到通行章後，霧語村撥了一塊空地給你！我們來親手蓋一座小藥棚，順便留一張開張紙條吧。」
  2. `cursor`：「想蓋新房間用造屋術 `mkdir`，想變出空白羊皮紙用喚紙術 `touch`；如果要把一句話直接寫進羊皮紙，就用回聲術 `echo` 配上封寫術 `>`！」
  3. `note`：注意喔，`echo "內容" > 檔名` 會在畫面上把文字送進檔案裡，再配一次 `cat` 就能確認有沒有寫成功。

- **初始場景檔案建議**（起點 `/home/apprentice/village`）：
  - `/home/apprentice/village/royal_notice.txt`：同前
  - `/home/apprentice/village/empty_lot/`（空目錄，作為你的建地）

- **任務目標清單**：
  1. 走進空地 `empty_lot`，用 `mkdir potion_shed` 蓋好見習藥棚。
  2. 在 `potion_shed` 裡，用 `touch ledger.txt` 建立一張空白帳本。
  3. 用 `echo "星露草 3 束" > potion_shed/supply.txt`（或先 `cd potion_shed` 後寫入）記錄第一筆藥材清單。
  4. 用 `cat` 檢查剛寫好的 `supply.txt`。

- **要用的指令（含咒語名）**：
  - `mkdir`｜造屋術
  - `touch`｜喚紙術
  - `echo`｜回聲術
  - `>`｜封寫術

- **過關條件**：
  1. 目錄 `/home/apprentice/village/empty_lot/potion_shed` 存在。
  2. 檔案 `/home/apprentice/village/empty_lot/potion_shed/ledger.txt` 存在。
  3. 檔案 `/home/apprentice/village/empty_lot/potion_shed/supply.txt` 存在且內容包含 `星露草`。
  4. 讀取過 `supply.txt`。

- **3 層提示**：
  - **第 1 層（方向）**：先進到 `empty_lot`，蓋出 `potion_shed` 資料夾，在裡面生出空白的 `ledger.txt`，再把藥材文字寫進 `supply.txt` 並打開檢查。
  - **第 2 層（指令）**：依序用 `cd empty_lot`、`mkdir potion_shed`、`cd potion_shed`、`touch ledger.txt`，寫字用 `echo "星露草 3 束" > supply.txt`，最後 `cat supply.txt`。
  - **第 3 層（完整解答）**：
    ```bash
    cd empty_lot
    mkdir potion_shed
    cd potion_shed
    touch ledger.txt
    echo "星露草 3 束" > supply.txt
    cat supply.txt
    ```

- **過關台詞**：
  - `cursor`：「漂亮！從無到有變出房間和羊皮紙的感覺很過癮吧？以後不管建專案資料夾還是寫設定檔，`mkdir`、`touch`、`echo >` 都是你的左手和右手！」

---

### 關卡 `unix-1-4`：整理失控的倉房

- **劇情開場**：
  1. `bran`：「糟了！剛剛一陣霧風吹進補給倉房，重要的地圖差點被吹走，門口還堆了兩塊發霉的枯木擋路！」
  2. `cursor`：「這正好練習三招整理魔法：**拓印術 `cp`** 幫重要地圖留備份、**移物術 `mv`** 把補品搬進藥棚（或原地改名）、**消散術 `rm`** 讓發霉的廢木消失。」
  3. `cursor`：「提醒一下：`rm` 消散掉的東西不會進資源回收桶，施法前一定要看清楚檔名喔！」

- **初始場景檔案建議**（起點 `/home/apprentice/village/warehouse`）：
  - `/home/apprentice/village/warehouse/kingdom_map.txt`：`霧語村 → 守望塔 → 法典迴廊 → 白塔城堡`
  - `/home/apprentice/village/warehouse/herb_draft.txt`：`藍螢花 5 朵、月光露 2 瓶`
  - `/home/apprentice/village/warehouse/rotten_wood.txt`：`（一塊擋在門口的發霉枯木）`
  - `/home/apprentice/village/warehouse/backup/`（空目錄）
  - `/home/apprentice/village/warehouse/shelf/`（空目錄）

- **任務目標清單**：
  1. 用 `cp kingdom_map.txt backup/kingdom_map.txt`（或 `cp kingdom_map.txt backup/`）把王國地圖拓印一份放進 `backup` 資料夾。
  2. 用 `mv herb_draft.txt shelf/herb_list.txt` 把藥草草稿搬進 `shelf` 並同時改名為 `herb_list.txt`。
  3. 用 `rm rotten_wood.txt` 把擋路的發霉枯木消散掉。

- **要用的指令（含咒語名）**：
  - `cp`｜拓印術
  - `mv`｜移物術／更名術
  - `rm`｜消散術

- **過關條件**：
  1. `/home/apprentice/village/warehouse/kingdom_map.txt` 與 `backup/kingdom_map.txt` 皆存在且內容一致。
  2. `/home/apprentice/village/warehouse/herb_draft.txt` 不存在，且 `shelf/herb_list.txt` 存在且保留原內容。
  3. `/home/apprentice/village/warehouse/rotten_wood.txt` 已不存在。

- **3 層提示**：
  - **第 1 層（方向）**：地圖要「保留原本的、多放一份到 `backup`」；藥草草稿要「搬進 `shelf` 順便改名」；枯木則是直接刪掉。
  - **第 2 層（指令）**：複製是 `cp 來源 目的`，搬移兼改名是 `mv 舊位置 新位置`，刪除是 `rm 檔名`。
  - **第 3 層（完整解答）**：
    ```bash
    cp kingdom_map.txt backup/kingdom_map.txt
    mv herb_draft.txt shelf/herb_list.txt
    rm rotten_wood.txt
    ```

- **過關台詞**：
  - `bran`：「倉房瞬間亮堂起來了！你已經完整掌握新手村的所有基礎咒語。接下來，守望塔那邊有滿滿的異常日誌等著你去當『文字偵探』！」

---

---

## 第 2 章：文字偵探——守望塔的迷霧線索（`unix-2`｜入門）

> **本章核心指令**：`grep`（`-i` `-n`）、`head`、`tail`、`wc -l`、`sort`、`uniq`（`-c`）、`|`（咒語連鎖）、`>`、`>>`。
> **起點目錄**：`/home/apprentice/watchtower`（守望塔前哨站）。

---

### 關卡 `unix-2-1`：在百行日誌裡抓出紅霧

- **劇情開場**：
  1. `bran`：「學徒，來得正好！昨天半夜有股怪異的『紅霧』溜過城牆，但巡邏日誌 `patrol.log` 寫了幾十行，我盯到眼睛快脫窗還沒找齊！」
  2. `cursor`：「別用肉眼一行一行找啦！快施放**尋跡術 `grep`**——只要給它關鍵字和檔名，它會像獵犬一樣把符合的那幾行通通叼出來！」
  3. `cursor`：「如果怕大小寫不同漏抓，加上 `-i`（忽略大小寫）；想順便知道在第幾行，就加 `-n`！」

- **初始場景檔案建議**（起點 `/home/apprentice/watchtower`）：
  - `/home/apprentice/watchtower/patrol.log`（約 18 行混合紀錄，其中 3 行分別出現 `REDMIST`、`redmist`、`RedMist`，附帶時間與座標，例如 `[02:14] ALERT redmist spotted at north_gate`）

- **任務目標清單**：
  1. 用 `grep redmist patrol.log` 先試試預設區分大小寫的搜尋結果。
  2. 用 `grep -i redmist patrol.log` 忽略大小寫，把全部 3 筆紅霧紀錄都找出來。
  3. 用 `grep -in redmist patrol.log`（或 `grep -i -n redmist patrol.log`）印出每一筆紅霧紀錄的行號。

- **要用的指令（含咒語名）**：
  - `grep`｜尋跡術
  - `grep -i` / `grep -n`｜無視大小寫尋跡／標示行號

- **過關條件**：
  1. 曾執行 `grep` 搜尋 `patrol.log` 中的 `redmist`。
  2. 曾使用 `-i` 旗標搜尋 `redmist` 並命中全部 3 筆。
  3. 曾同時使用 `-i` 與 `-n` 印出行號。

- **3 層提示**：
  - **第 1 層（方向）**：先對 `patrol.log` 用關鍵字 `redmist` 搜尋一次，再透過選項忽略大小寫，最後加上顯示行號的選項。
  - **第 2 層（指令）**：格式是 `grep [選項] 關鍵字 檔名`。忽略大小寫是 `-i`，顯示行號是 `-n`，兩個可以合寫成 `-in`。
  - **第 3 層（完整解答）**：
    ```bash
    grep redmist patrol.log
    grep -i redmist patrol.log
    grep -in redmist patrol.log
    ```

- **過關台詞**：
  - `bran`：「三筆紅霧的行號清清楚楚！以後面對幾萬行的系統紀錄，有 `grep -in` 就再也不用拿放大鏡看了！」

---

### 關卡 `unix-2-2`：只看卷軸的頭與尾

- **劇情開場**：
  1. `bran`：「守望塔每天都會收到厚得像磚頭的進出名冊 `visitors.log`。國王只想知道三件事：最早來的 3 位、最新進城的 3 位，還有今天總共來了幾個人。」
  2. `cursor`：「這三題用三道超輕巧的咒語一秒解決：**窺首術 `head`** 看最前面幾行、**窺尾術 `tail`** 看最後面幾行、**點數術 `wc -l`** 數總共有幾行！」
  3. `note`：提示：`head -n 3` 與 `tail -n 3` 中的 `-n 3` 代表「剛好 3 行」（預設是 10 行）。

- **初始場景檔案建議**（起點 `/home/apprentice/watchtower`）：
  - `/home/apprentice/watchtower/visitors.log`（20 行訪客進出紀錄，每行一位，開頭為黎明進城的藥師與農夫，結尾包含神秘披風旅人）

- **任務目標清單**：
  1. 用 `head -n 3 visitors.log` 查看今天最早進城的 3 筆紀錄。
  2. 用 `tail -n 3 visitors.log` 查看最近進城的 3 筆紀錄。
  3. 用 `wc -l visitors.log` 數出名冊總共有幾行。

- **要用的指令（含咒語名）**：
  - `head -n`｜窺首術
  - `tail -n`｜窺尾術
  - `wc -l`｜點數術

- **過關條件**：
  1. 曾對 `visitors.log` 執行 `head` 且指定 3 行。
  2. 曾對 `visitors.log` 執行 `tail` 且指定 3 行。
  3. 曾對 `visitors.log` 執行 `wc -l`。

- **3 層提示**：
  - **第 1 層（方向）**：分別偷看 `visitors.log` 的前 3 行、後 3 行，再統計整份檔案的行數。
  - **第 2 層（指令）**：前 3 行用 `head -n 3 visitors.log`，後 3 行用 `tail -n 3 visitors.log`，算行數用 `wc -l visitors.log`。
  - **第 3 層（完整解答）**：
    ```bash
    head -n 3 visitors.log
    tail -n 3 visitors.log
    wc -l visitors.log
    ```

- **過關台詞**：
  - `cursor`：「看最後三行——那位戴兜帽的陌生旅人竟然混在收門前溜進城了！平常追系統最新錯誤時，`tail` 就是偵探最好的朋友。」

---

### 關卡 `unix-2-3`：咒語連鎖——排序去重抓出偽裝者

- **劇情開場**：
  1. `bran`：「那名陌生旅人竟然冒充衛兵刷了好幾次城門通行石！`gate_scans.txt` 裡記滿了每次刷卡的名字，雜亂無章又重複一大堆。」
  2. `cursor`：「單一咒語搞不定時，就用**咒語連鎖 `|`（管線）**把咒語接在一起！前一道咒語的輸出，會順著魔力導管直接流進下一道咒語。」
  3. `cursor`：「小秘訣：**去重術 `uniq`** 只會合併『相鄰』的重複行，所以一定要先施放**列陣術 `sort`** 把同樣的名字排在一起，再接 `uniq -c` 統計每人刷了幾次！」

- **初始場景檔案建議**（起點 `/home/apprentice/watchtower`）：
  - `/home/apprentice/watchtower/gate_scans.txt`（打散順序的 12 行名單，例如 `guard_lin` 出現 3 次、`guard_kai` 出現 2 次、`shadow_cloak` 出現 5 次、`guard_mei` 出現 2 次）

- **任務目標清單**：
  1. 用 `sort gate_scans.txt` 先看看把名單排整齊的樣子。
  2. 用管線 `sort gate_scans.txt | uniq` 列出所有不重複的刷卡者名單。
  3. 用管線 `sort gate_scans.txt | uniq -c` 統計每個人各自刷了幾次城門。

- **要用的指令（含咒語名）**：
  - `sort`｜列陣術
  - `uniq` / `uniq -c`｜去重術（計次）
  - `|`｜咒語連鎖

- **過關條件**：
  1. 曾對 `gate_scans.txt` 執行 `sort`。
  2. 曾執行包含 `sort` 與 `uniq` 的管線指令。
  3. 曾執行包含 `sort` 與 `uniq -c` 的管線指令。

- **3 層提示**：
  - **第 1 層（方向）**：先排序名單，再用管線 `|` 把排好的名單交給 `uniq` 去除重複，最後加上 `-c` 計算出現次數。
  - **第 2 層（指令）**：管線符號是 `|`（Enter 上方或 Backspace 旁邊那顆鍵），串法為 `sort 檔名 | uniq` 與 `sort 檔名 | uniq -c`。
  - **第 3 層（完整解答）**：
    ```bash
    sort gate_scans.txt
    sort gate_scans.txt | uniq
    sort gate_scans.txt | uniq -c
    ```

- **過關台詞**：
  - `bran`：「抓到了！`shadow_cloak` 一個人竟然刷了 5 次門！你看，`sort | uniq -c` 只要短短十幾個字，就把整份名單的秘密榨得乾乾淨淨。」

---

### 關卡 `unix-2-4`：產出偵探戰報（`>` 與 `>>`）

- **劇情開場**：
  1. `bran`：「快把剛才查到的線索整理成一份正式戰報 `report.txt`，送到白塔給國王過目！」
  2. `cursor`：「把咒語連鎖的結果直接存進檔案，要用**封寫術 `>`**；想在檔案尾巴接著補寫而不蓋掉原本內容，就一定要用**續寫術 `>>`**！」
  3. `cursor`：「千萬記住：單箭頭 `>` 會把舊內容整個清空重寫，雙箭頭 `>>` 才會乖乖排隊接在後面喔。」

- **初始場景檔案建議**（起點 `/home/apprentice/watchtower`）：
  - `/home/apprentice/watchtower/patrol.log`（含 3 筆 `ALERT` 警報紀錄）
  - `/home/apprentice/watchtower/gate_scans.txt`（含 `shadow_cloak`）

- **任務目標清單**：
  1. 用 `grep ALERT patrol.log > report.txt` 把所有警報行寫進新戰報 `report.txt`。
  2. 用 `echo "--- 異常刷卡嫌疑人：shadow_cloak ---" >> report.txt` 在戰報尾巴補上結論（不能把原本的警報行蓋掉）。
  3. 用 `cat report.txt` 檢查戰報是否同時保留了警報紀錄與嫌疑人結論。

- **要用的指令（含咒語名）**：
  - `grep ... >`｜尋跡封寫
  - `echo ... >>`｜回聲續寫
  - `cat`｜詠讀術

- **過關條件**：
  1. `report.txt` 存在，且同時包含 `ALERT` 與 `shadow_cloak`。
  2. 指令紀錄中包含 `>` 與 `>>`。
  3. 曾用 `cat` 檢查 `report.txt`。

- **3 層提示**：
  - **第 1 層（方向）**：先用 `grep` 找出 `ALERT` 並用 `>` 存成 `report.txt`，接著用 `echo` 配 `>>` 把嫌疑人結語追加到檔案最後，再讀出來確認。
  - **第 2 層（指令）**：第一行 `grep ALERT patrol.log > report.txt`，第二行 `echo "嫌疑人：shadow_cloak" >> report.txt`，第三行 `cat report.txt`。
  - **第 3 層（完整解答）**：
    ```bash
    grep ALERT patrol.log > report.txt
    echo "--- 異常刷卡嫌疑人：shadow_cloak ---" >> report.txt
    cat report.txt
    ```

- **過關台詞**：
  - `bran`：「這份戰報滴水不漏！你已經正式晉升為王國的『文字偵探』。接下來，該走出霧語村，認識整座指令王國的真實疆域地圖了！」

---

## 第 3 章：王國地圖——Linux 目錄結構（`unix-3`｜入門）

> **本章核心概念**：從根目錄 `/` 出發，親身走訪 `/etc`（王國法典）、`/bin`（咒語庫）、`/var/log`（衛兵日誌）、`/tmp`（臨時營地）、`/home`（居民住所）與 `/root`（國王寶庫）。
> **起點目錄**：`/`（根源聖域）。

---

### 關卡 `unix-3-1`：根源聖域、法典迴廊與咒語庫

- **劇情開場**：
  1. `king`：「歡迎來到世界樹的根部 `/`——**根源聖域**！整座指令王國的每個地點，都是從這條斜線 `/` 往下長出來的。」
  2. `cursor`：「在真實 Linux 裡，每個頂層資料夾都有固定分工：`/etc` 放王國法典與系統設定、`/bin` 放基礎咒語工具、`/home` 才是大家住的地方。」
  3. `king`：「先去 `/etc` 讀一下王國今日公告 `motd` 和王國設定 `kingdom.conf`，再順路看一眼 `/bin` 咒語藏書閣裡擺了哪些法器吧！」

- **初始場景檔案建議**（起點 `/`）：
  - `/etc/motd`：`歡迎蒞臨指令王國 Shellandia！所有設定檔皆妥善歸檔於 /etc。`
  - `/etc/kingdom.conf`：`KINGDOM_NAME=Shellandia\nTIMEZONE=Asia/Taipei\nMAGIC_MODE=strict`
  - `/bin/ls`、`/bin/cat`、`/bin/grep`、`/bin/mkdir`（模擬說明檔，標記系統內建指令位置）
  - `/home/apprentice/`、`/var/log/`、`/tmp/`、`/root/`（`/root` 權限 `700`，屬於 `root`）

- **任務目標清單**：
  1. 用 `ls /` 一覽根源聖域下的王國全貌。
  2. 用 `cat /etc/motd` 與 `cat /etc/kingdom.conf` 閱讀法典迴廊裡的設定檔（不必 `cd` 進去，用絕對路徑就能直接讀！）。
  3. 用 `ls /bin` 看看王國咒語庫裡收錄了哪些基礎指令。

- **要用的指令（含咒語名）**：
  - `/` 絕對路徑｜根源直達
  - `/etc`、`/bin`｜法典迴廊、咒語藏書閣

- **過關條件**：
  1. 在 `/` 或對 `/` 執行過 `ls`。
  2. 讀取過 `/etc/motd` 與 `/etc/kingdom.conf`。
  3. 對 `/bin` 執行過 `ls`。

- **3 層提示**：
  - **第 1 層（方向）**：先看看根目錄 `/` 底下有哪些主要區塊，接著直接讀取 `/etc` 裡的兩份設定檔，再列出 `/bin` 裡的清單。
  - **第 2 層（指令）**：以 `/` 開頭的是絕對路徑，不管你在哪裡都能直接用：`ls /`、`cat /etc/motd`、`cat /etc/kingdom.conf`、`ls /bin`。
  - **第 3 層（完整解答）**：
    ```bash
    ls /
    cat /etc/motd
    cat /etc/kingdom.conf
    ls /bin
    ```

- **過關台詞**：
  - `cursor`：「看懂了吧？以後進到任何一台 Linux 伺服器，只要看到 `/etc` 就知道去那裡找設定檔，看到 `/bin` 就知道裡面是基本工具！」

---

### 關卡 `unix-3-2`：直搗守望塔日誌庫 `/var/log`

- **劇情開場**：
  1. `bran`：「王國所有會持續變動的紀錄，統一存放在 `/var/log`——這就是**守望塔日誌庫**！」
  2. `cursor`：「`var` 是 variable（會變動的資料）的縮寫。每次城門開關、魔像報錯、或是有外人敲門，系統都會自動把紀錄寫進 `/var/log` 底下的 `.log` 檔。」
  3. `bran`：「剛才南門的結界閃了一下，快去 `/var/log` 查查 `gate.log` 的最新幾行，再把裡面的 `ERROR` 揪出來！」

- **初始場景檔案建議**（起點 `/home/apprentice`）：
  - `/var/log/gate.log`（15 行，最後幾行包含 `[13:12] ERROR south_gate rune overload by golem_04`）
  - `/var/log/guard.log`（例行換班紀錄）

- **任務目標清單**：
  1. 用 `cd /var/log` 走到守望塔日誌庫，並用 `ls` 看看有哪些日誌檔。
  2. 用 `tail -n 5 gate.log` 看看南門最近發生的 5 筆事件。
  3. 用 `grep ERROR gate.log` 精準列出報錯紀錄。

- **要用的指令（含咒語名）**：
  - `/var/log`｜守望塔日誌庫
  - `cd`、`ls`、`tail`、`grep`

- **過關條件**：
  1. 進入 `/var/log` 並執行過 `ls`。
  2. 對 `/var/log/gate.log` 執行過 `tail`。
  3. 對 `/var/log/gate.log` 執行過 `grep ERROR`。

- **3 層提示**：
  - **第 1 層（方向）**：先用絕對路徑移動到 `/var/log`，列出日誌清單，偷看 `gate.log` 最後幾行，再搜尋 `ERROR`。
  - **第 2 層（指令）**：依序用 `cd /var/log`、`ls`、`tail -n 5 gate.log`、`grep ERROR gate.log`。
  - **第 3 層（完整解答）**：
    ```bash
    cd /var/log
    ls
    tail -n 5 gate.log
    grep ERROR gate.log
    ```

- **過關台詞**：
  - `bran`：「抓到兇手了，是 4 號魔像讓南門過載！記住：在 Linux 世界裡，服務出狀況第一時間就往 `/var/log` 跑準沒錯。」

---

### 關卡 `unix-3-3`：搶救晨露營地 `/tmp` 的重要卷軸

- **劇情開場**：
  1. `mog`：「喂，學徒！你是不是把新畫好的礦坑藍圖 `mine_blueprint.txt` 忘在**晨露營地 `/tmp`** 裡了？」
  2. `cursor`：「糟糕！`/tmp`（temporary）是給大家暫放草稿的臨時營地，只要王國一到黎明重新開機，清風就會把 `/tmp` 裡的東西全部掃光光！」
  3. `mog`：「天快亮了！快把藍圖從 `/tmp` 搬回你安全的居民小屋 `/home/apprentice/satchel/`，順手把 `/tmp` 裡的垃圾草稿 `junk_note.tmp` 清掉！」

- **初始場景檔案建議**（起點 `/home/apprentice`）：
  - `/tmp/mine_blueprint.txt`：`【迴聲礦坑防塌藍圖】第三坑道需加裝星銅支架。`
  - `/tmp/junk_note.tmp`：`（被露水淋濕的廢紙）`
  - `/home/apprentice/satchel/`（你的安全行囊目錄）

- **任務目標清單**：
  1. 用 `ls /tmp` 確認晨露營地裡有哪些暫存檔。
  2. 用 `mv /tmp/mine_blueprint.txt /home/apprentice/satchel/`（或 `~/satchel/`）把藍圖搶救回自己的行囊。
  3. 用 `rm /tmp/junk_note.tmp` 清理掉營地裡的廢紙。
  4. 用 `ls ~/satchel` 確認藍圖已經平安到家。

- **要用的指令（含咒語名）**：
  - `/tmp`｜晨露營地（臨時目錄）
  - `/home/apprentice`（`~`）｜居民小屋（永久家目錄）
  - `mv` / `rm` / `ls`

- **過關條件**：
  1. `/tmp/mine_blueprint.txt` 已不存在，且 `/home/apprentice/satchel/mine_blueprint.txt` 存在並保有原內容。
  2. `/tmp/junk_note.tmp` 已刪除。
  3. 曾查看 `~/satchel`。

- **3 層提示**：
  - **第 1 層（方向）**：先檢查 `/tmp` 裡有什麼，把 `mine_blueprint.txt` 搬到自己的 `satchel` 資料夾，刪掉 `junk_note.tmp`，最後檢查行囊。
  - **第 2 層（指令）**：`ls /tmp`、`mv /tmp/mine_blueprint.txt ~/satchel/`、`rm /tmp/junk_note.tmp`、`ls ~/satchel`。
  - **第 3 層（完整解答）**：
    ```bash
    ls /tmp
    mv /tmp/mine_blueprint.txt ~/satchel/
    rm /tmp/junk_note.tmp
    ls ~/satchel
    ```

- **過關台詞**：
  - `mog`：「呼，千鈞一髮！以後記住：暫時要丟的檔案才放 `/tmp`，重要的作品永遠存在 `/home` 底下的家目錄裡！」

---

## 第 4 章：王冠、封印與法師環境——使用者、權限與 Dotfiles（`unix-4`｜進階）

> **本章核心指令**：`ls -l`、`rwx`、`chmod`、`whoami`、`id`、`sudo`、`su`、`root`、`chown`、`export`、`$VAR`、`.env`、`.bashrc`、`PATH`、`alias`、`source`。
> **起點目錄**：`/home/apprentice/vault_gate`（寶庫外廊）。

---

### 關卡 `unix-4-1`：解開 `Permission denied` 封印

- **劇情開場**：
  1. `bran`：「這份封印卷軸 `sealed_map.txt` 怎麼打不開？一唸 `cat` 就被石板彈回紅字 `Permission denied`！」
  2. `cursor`：「快用**詳查術 `ls -l`** 看左邊那串像密碼的符號，像是 `-rwxr-xr--`！它分成三組：**擁有者（u）、公會群組（g）、其他路人（o）**，每組各管三把鎖：`r` 讀、`w` 寫、`x` 執行。」
  3. `cursor`：「這張地圖的權限現在是 `----------`（全鎖死），旁邊還有一顆開門法珠 `open_gate.sh` 少了執行權限 `x`。快用**解封術 `chmod`** 解開它們吧！」

- **初始場景檔案建議**（起點 `/home/apprentice/vault_gate`）：
  - `/home/apprentice/vault_gate/sealed_map.txt`（權限 `000`，擁有者 `apprentice`）：`密道入口在北塔第三根石柱後方。`
  - `/home/apprentice/vault_gate/open_gate.sh`（權限 `644`，擁有者 `apprentice`）：`#!/bin/bash\necho "寶庫外門已轟隆開啟！"`

- **任務目標清單**：
  1. 試著執行 `cat sealed_map.txt`，親眼見識一次 `Permission denied`。
  2. 用 `ls -l` 觀察兩個檔案目前的 `rwx` 權限狀態。
  3. 用 `chmod +r sealed_map.txt`（或 `chmod 644 sealed_map.txt`）解開閱讀封印，再用 `cat sealed_map.txt` 讀出密道線索。
  4. 用 `chmod +x open_gate.sh` 替開門法珠加上執行權限。

- **要用的指令（含咒語名）**：
  - `ls -l`｜詳查術
  - `chmod`｜解封術（`rwx` 與數字權限 `644`/`755`）

- **過關條件**：
  1. 曾對 `sealed_map.txt` 觸發權限拒絕或執行過 `ls -l`。
  2. `sealed_map.txt` 具備擁有者可讀權限（`r`），且已被成功 `cat` 讀取。
  3. `open_gate.sh` 具備擁有者可執行權限（`x`）。

- **3 層提示**：
  - **第 1 層（方向）**：先看清楚目前權限，再替 `sealed_map.txt` 加上讀取權限並讀出來，最後替 `open_gate.sh` 加上執行權限。
  - **第 2 層（指令）**：加讀取權限是 `chmod +r 檔名`（或 `chmod u+r`），加執行權限是 `chmod +x 檔名`。
  - **第 3 層（完整解答）**：
    ```bash
    cat sealed_map.txt
    ls -l
    chmod +r sealed_map.txt
    cat sealed_map.txt
    chmod +x open_gate.sh
    ```

- **過關台詞**：
  - `cursor`：「搞定！以後看到 `Permission denied` 別再慌張：先 `ls -l` 看缺了 `r`、`w` 還是 `x`，再用 `chmod` 精準解封就對了！」

---

### 關卡 `unix-4-2`：向阿爾文國王借王璽（`root`、`sudo`、`su`）

- **劇情開場**：
  1. `king`：「學徒，法典迴廊的 `/etc/kingdom.conf` 和朕的 `/root/royal_edict.txt` 都只有最高管理者 **`root`** 才能碰，普通學徒硬闖只會吃閉門羹。」
  2. `cursor`：「先用**顯名術 `whoami`** 和**驗印術 `id`** 確認自己的身分。想臨時執行一次國王等級的咒語，只要在指令最前面加上**借璽術 `sudo`**！」
  3. `king`：「如果要連續辦好幾件王室要務，也可以用**化身術 `su`** 切換身分——但記住，平常不要一直頂著 `root` 到處亂晃，免得一個手滑把整個王國都消散掉！」

- **初始場景檔案建議**（起點 `/home/apprentice`）：
  - `/root/royal_edict.txt`（權限 `600`，擁有者 `root`）：`【國王密令】授予見習學徒王國系統維護權限！`
  - `/etc/kingdom.conf`（權限 `644`，擁有者 `root`）：`KINGDOM_NAME=Shellandia\nGATE_STATUS=alert`

- **任務目標清單**：
  1. 用 `whoami` 與 `id` 確認目前登入身分為 `apprentice`。
  2. 試著直接 `cat /root/royal_edict.txt`（確認無權限被擋下）。
  3. 用 `sudo cat /root/royal_edict.txt` 借用國王王璽，成功讀出國王密令。
  4. 用 `su - guard`（或模擬 `su` 切換為守望衛兵後 `whoami` 再 `exit` 切回）體驗切換身分的差別。

- **要用的指令（含咒語名）**：
  - `whoami` / `id`｜顯名術／驗印術
  - `sudo`｜借璽術
  - `su`｜化身術

- **過關條件**：
  1. 執行過 `whoami` 與 `id`。
  2. 成功以 `sudo` 讀取 `/root/royal_edict.txt`。
  3. 執行過 `su` 切換身分（並安全切回 `apprentice`）。

- **3 層提示**：
  - **第 1 層（方向）**：先查自己是誰，試著直接讀國王密令看看被拒絕，接著在 `cat` 前面加 `sudo` 再試一次，最後練習 `su` 切換身分再離開。
  - **第 2 層（指令）**：`whoami`、`id`、`sudo cat /root/royal_edict.txt`、`su guard`（接著 `whoami` 與 `exit`）。
  - **第 3 層（完整解答）**：
    ```bash
    whoami
    id
    cat /root/royal_edict.txt
    sudo cat /root/royal_edict.txt
    su guard
    whoami
    exit
    ```

- **過關台詞**：
  - `king`：「能力越大，責任越大！記住 Linux 黃金法則：平常當普通人，真的需要改系統時才用 `sudo` 借一下王璽，用完立刻歸還！」

---

### 關卡 `unix-4-3`：移交鑰匙與封緊密函袋（`chown`、`export`、`.env`）

- **劇情開場**：
  1. `bran`：「兩件大事：第一，這把守望塔鑰匙 `tower_key.txt` 目前擁有者寫錯成 `root`，普通衛兵無法管理，請用**易主術 `chown`** 交回給 `apprentice`。」
  2. `bran`：「第二，機密設定檔 `.env` 現在大家都能偷看（`644`），請立刻用 `chmod 600 .env` 改成『只有擁有者能讀寫』，再把裡面的環境氣場 `KINGDOM_ENV=production` 用 `export` 銘刻起來！」
  3. `cursor`：「一般變數只活在目前石板裡，加上 `export` 變成**環境變數**後，之後啟動的子卷軸跟工具通通都能讀得到它喔！」

- **初始場景檔案建議**（起點 `/home/apprentice/vault_gate`）：
  - `/home/apprentice/vault_gate/tower_key.txt`（擁有者 `root:root`，權限 `644`）：`北塔主門鑰匙編號 #07`
  - `/home/apprentice/vault_gate/.env`（擁有者 `apprentice`，權限 `644`）：`# 遊戲模擬環境設定\nKINGDOM_ENV=production\nGUILD_TOKEN=demo-token-999`

- **任務目標清單**：
  1. 用 `sudo chown apprentice tower_key.txt` 把鑰匙的所有權交給 `apprentice`。
  2. 用 `chmod 600 .env` 把密函袋鎖成只有自己可讀寫（`-rw-------`）。
  3. 用 `export KINGDOM_ENV=production` 設定環境變數，再用 `echo $KINGDOM_ENV` 驗證它生效。

- **要用的指令（含咒語名）**：
  - `chown`｜易主術
  - `chmod 600`｜私密封印
  - `export` / `$VAR`｜氣場銘刻

- **過關條件**：
  1. `tower_key.txt` 的擁有者改為 `apprentice`。
  2. `.env` 的權限為 `600`（`rw-------`）。
  3. 環境變數 `KINGDOM_ENV` 已 `export` 為 `production` 且被展開印出。

- **3 層提示**：
  - **第 1 層（方向）**：改變系統擁有權需要借用 `sudo` 配 `chown`；鎖緊 `.env` 用數字權限 `600`；環境變數用 `export 名稱=值`。
  - **第 2 層（指令）**：`sudo chown apprentice tower_key.txt`、`chmod 600 .env`、`export KINGDOM_ENV=production`、`echo $KINGDOM_ENV`。
  - **第 3 層（完整解答）**：
    ```bash
    sudo chown apprentice tower_key.txt
    chmod 600 .env
    export KINGDOM_ENV=production
    echo $KINGDOM_ENV
    ```

- **過關台詞**：
  - `bran`：「漂亮！檔案所有權、私密權限 `600`、環境變數 `export` 三招一氣呵成——這可是部署伺服器時最常遇到的實戰組合！」

---

### 關卡 `unix-4-4`：訂製法袍內襯——`.bashrc`、`PATH` 與 `alias`

- **劇情開場**：
  1. `elin`：「每次重開符文石板，剛剛設好的快捷咒語就忘光了，好煩對吧？所以每個資深法師都會把個人習慣縫進家目錄的隱藏檔 **`~/.bashrc`**（法袍內襯）裡！」
  2. `cursor`：「這關學兩招超爽的個人化設定：**咒徑 `PATH`** 告訴石板『去哪幾個資料夾找我的自訂工具』；**咒語捷徑 `alias`** 讓你幫落落長的指令取超短綽號，例如 `alias ll='ls -la'`！」
  3. `elin`：「改完 `~/.bashrc` 之後，記得施放 `source ~/.bashrc` 讓新設定立刻生效喔！（小提示：這些開頭帶點的個人設定檔，就叫 **Dotfiles**，後面還教你用 Git 備份它們！）」

- **初始場景檔案建議**（起點 `/home/apprentice`）：
  - `/home/apprentice/.bashrc`：`# 學徒的個人法袍內襯設定檔\nexport KINGDOM_LANG=zh_TW\n`
  - `/home/apprentice/my_tools/greet`（權限 `755` 的自訂小工具）：`#!/bin/bash\necho "★ 星符工坊自訂法器運作正常！"`

- **任務目標清單**：
  1. 用 `cat ~/.bashrc` 先看看原本的啟動設定檔內容。
  2. 把自訂工具資料夾加入 `PATH`：`echo 'export PATH="$HOME/my_tools:$PATH"' >> ~/.bashrc`。
  3. 新增一個常用別名：`echo "alias ll='ls -la'" >> ~/.bashrc`。
  4. 用 `source ~/.bashrc` 重新載入設定，然後直接輸入 `ll` 與 `greet` 測試兩者都成功運作！

- **要用的指令（含咒語名）**：
  - `.bashrc`｜法袍內襯（啟動設定檔）
  - `PATH`｜咒徑（指令搜尋路徑）
  - `alias`｜咒語捷徑
  - `source`｜立即生效

- **過關條件**：
  1. `/home/apprentice/.bashrc` 包含 `my_tools` 寫入 `PATH` 的設定，且包含 `alias ll=`。
  2. 執行過 `source ~/.bashrc`（或 `. ~/.bashrc`）。
  3. 成功直接執行 `ll` 與 `greet`（不需要打 `./my_tools/greet`）。

- **3 層提示**：
  - **第 1 層（方向）**：把新增 `PATH` 和 `alias ll='ls -la'` 兩行附加到 `~/.bashrc`，用 `source` 載入，再分別測試 `ll` 和 `greet`。
  - **第 2 層（指令）**：注意用 `>>` 續寫不要覆蓋原檔：`echo 'export PATH="$HOME/my_tools:$PATH"' >> ~/.bashrc`、`echo "alias ll='ls -la'" >> ~/.bashrc`、`source ~/.bashrc`。
  - **第 3 層（完整解答）**：
    ```bash
    cat ~/.bashrc
    echo 'export PATH="$HOME/my_tools:$PATH"' >> ~/.bashrc
    echo "alias ll='ls -la'" >> ~/.bashrc
    source ~/.bashrc
    ll
    greet
    ```

- **過關台詞**：
  - `elin`：「一聲 `greet` 直接發動自訂工具、一聲 `ll` 瞬間展開所有隱藏檔與權限——現在這塊符文石板真正變成你的專屬法器了！」

---

## 第 5 章：魔像鎮壓——程序管理（`unix-5`｜進階）

> **本章核心指令**：`ps`（`ps aux`）、`top`、`kill`、`kill -9`、`&`（背景執行）、`jobs`。
> **起點目錄**：`/home/apprentice/foundry`（魔像鑄造場）。

---

### 關卡 `unix-5-1`：靈視找出暴走魔像（`ps`、`top`）

- **劇情開場**：
  1. `bran`：「警報！警報！鑄造場裡的魔像集體冒煙了，整座王國的魔力負載飆到 99%，石板都快卡頓啦！」
  2. `cursor`：「正在電腦裡執行的每一個程式都叫做『程序（Process）』，就像王國裡正在走路的魔像，每一隻都有獨一無二的編號 **`PID`**！」
  3. `cursor`：「快施放**靈視術 `ps aux`** 列出所有正在運作的魔像，再用**全景靈視 `top`** 揪出到底是哪一隻狂吃魔力（CPU）！」

- **初始場景模擬程序清單**：
  - `PID 101`｜`kernel_heart`｜CPU `0.2%`｜狀態 `正常`
  - `PID 204`｜`lantern_daemon`｜CPU `1.1%`｜狀態 `正常`
  - `PID 418`｜`runaway_golem`｜CPU `94.6%`｜狀態 `暴走！`
  - `PID 502`｜`mist_scanner`｜CPU `2.0%`｜狀態 `正常`

- **任務目標清單**：
  1. 用 `ps aux` 列出所有正在運作的程序與它們的 PID。
  2. 用 `top` 觀察魔力消耗排行，找出 CPU 飆到 90% 以上的暴走魔像名稱與 PID。
  3. 把暴走魔像的 PID 記進通報單：`echo "418" > target_pid.txt`。

- **要用的指令（含咒語名）**：
  - `ps` / `ps aux`｜靈視術
  - `top`｜全景靈視

- **過關條件**：
  1. 執行過 `ps`（含 `ps aux`）與 `top`。
  2. `target_pid.txt` 內容包含 `418`。

- **3 層提示**：
  - **第 1 層（方向）**：先看所有運作中的程序，再用即時監控確認哪個 PID 吃掉最多資源，把那個數字寫進 `target_pid.txt`。
  - **第 2 層（指令）**：依序輸入 `ps aux`、`top`（看清楚 `runaway_golem` 的 PID 是 418），再用 `echo "418" > target_pid.txt`。
  - **第 3 層（完整解答）**：
    ```bash
    ps aux
    top
    echo "418" > target_pid.txt
    ```

- **過關台詞**：
  - `bran`：「鎖定 418 號暴走魔像了！知道敵人的 PID，下一關就輪到我們施放停機印！」

---

### 關卡 `unix-5-2`：停機印與強制封印（`kill`、`kill -9`）

- **劇情開場**：
  1. `bran`：「鑄造場裡同時有兩隻失控魔像：`PID 418`（輕度當機的 `runaway_golem`）和 `PID 666`（完全卡死、不理人的 `stubborn_golem`）！」
  2. `cursor`：「一般情況下先有禮貌地施放**停機印 `kill 418`**（送出停止訊號 `SIGTERM`），讓魔像收好資料自己關機。」
  3. `cursor`：「如果魔像卡死到完全聽不見，才使出終極的**強制封印 `kill -9 666`**（`SIGKILL`），直接拔掉它的魔力核心！」

- **初始場景模擬程序清單**：
  - `PID 418`｜`runaway_golem`（收到一般 `kill 418` 即停止）
  - `PID 666`｜`stubborn_golem`（收到一般 `kill 666` 仍屹立不搖，提示「魔像拒絕停機，需使用 `kill -9`」）

- **任務目標清單**：
  1. 用 `kill 418` 讓 `runaway_golem` 停止運作。
  2. 用 `kill -9 666` 強制封印卡死的 `stubborn_golem`。
  3. 再用 `ps aux` 確認兩隻暴走魔像都已經從名單消失。

- **要用的指令（含咒語名）**：
  - `kill <PID>`｜停機印（溫和停止）
  - `kill -9 <PID>`｜強制封印（立即拔電）
  - `ps aux`｜靈視術複查

- **過關條件**：
  1. 程序 `418` 與 `666` 皆已終止（狀態型條件 `live: true`）。
  2. 對 `666` 施放了 `kill -9`。
  3. 在兩者都終止後執行過 `ps`。

- **3 層提示**：
  - **第 1 層（方向）**：分別對 418 與 666 施放停止指令（666 需要強制等級 `-9`），最後再查一次程序清單確認現場清淨。
  - **第 2 層（指令）**：`kill 418`，接著 `kill -9 666`，最後 `ps aux`。
  - **第 3 層（完整解答）**：
    ```bash
    kill 418
    kill -9 666
    ps aux
    ```

- **過關台詞**：
  - `bran`：「魔力負載瞬間降回 3%！記住口訣：先禮後兵——先用 `kill` 給程式體面退場的機會，真的救不回來才動用 `kill -9`！」

---

### 關卡 `unix-5-3`：分身施法——背景工作與分身名冊（`&`、`jobs`）

- **劇情開場**：
  1. `elin`：「有時候某道咒語要跑好幾十秒（像掃描整片霧語森林 `mist_scan`），如果傻傻站在原地等它跑完，你就什麼別的事都不能做了！」
  2. `cursor`：「只要在指令最後面多加一個 **`&`**（**分身施法**），石板就會派一個分身去背景慢慢跑，立刻把輸入列還給你！」
  3. `elin`：「想偷看分身們跑得怎麼樣，隨時唸**分身名冊 `jobs`** 就能一目了然！」

- **初始場景檔案建議**（起點 `/home/apprentice/foundry`）：
  - 內建模擬長任務指令：`mist_scan`（模擬背景掃描，加 `&` 會顯示 `[1] 705` 並在背景執行，完成後產出 `scan_done.txt`）

- **任務目標清單**：
  1. 用 `mist_scan &` 把霧氣掃描丟到背景執行。
  2. 趁它還在跑，用 `jobs` 查看正在背景工作的分身清單。
  3. 同時在前景建立一張巡檢備忘：`echo "背景掃描進行中" > memo.txt`。

- **要用的指令（含咒語名）**：
  - `&`｜分身施法（背景執行）
  - `jobs`｜分身名冊

- **過關條件**：
  1. 以 `&` 背景執行過 `mist_scan`。
  2. 執行過 `jobs`。
  3. 前景建立 `memo.txt` 且內容非空。

- **3 層提示**：
  - **第 1 層（方向）**：在 `mist_scan` 後面加上 `&` 放進背景，用 `jobs` 查看它，再順手寫一份 `memo.txt`。
  - **第 2 層（指令）**：依序輸入 `mist_scan &`、`jobs`、`echo "背景掃描進行中" > memo.txt`。
  - **第 3 層（完整解答）**：
    ```bash
    mist_scan &
    jobs
    echo "背景掃描進行中" > memo.txt
    ```

- **過關台詞**：
  - `cursor`：「一邊讓分身掃描森林、一邊寫筆記，效率直接翻倍！這就是多工處理的魅力！」

---

## 第 6 章：工匠工具箱——套件、封箱、傳送門與系統檢視（`unix-6`｜進階）

> **本章核心指令**：`apt update`、`apt install`、`tar`、`gzip`、`ln -s`、`df`、`du`、`uname`、`history`、`man`。
> **起點目錄**：`/home/apprentice/workshop`（莫格的工匠坊）。

---

### 關卡 `unix-6-1`：工坊召喚——用 `apt` 安裝新法器

- **劇情開場**：
  1. `mog`：「學徒，想進迴聲礦坑修符文石碑，光靠內建咒語可不夠，還少了一套好用的『地脈掃描儀（`rune-radar`）』！」
  2. `cursor`：「在 Ubuntu／Debian 系的 Linux 王國裡，裝新工具不用到處找網頁下載，只要向官方工坊唸出**工坊召喚 `apt`**！」
  3. `mog`：「先用 `sudo apt update` 更新最新的工坊型錄，再用 `sudo apt install rune-radar` 一鍵召喚到位，最後試跑一下 `rune-radar` 看看靈不靈！」

- **初始場景模擬設定**（全離線前端模擬套件庫）：
  - 套件型錄包含 `rune-radar`（版本 `1.2.0`，安裝後解鎖指令 `rune-radar` 印出 `地脈掃描完成：第三礦道發現古老晶石！`）

- **任務目標清單**：
  1. 用 `sudo apt update` 更新王國官方工坊清單。
  2. 用 `sudo apt install rune-radar` 安裝地脈掃描儀。
  3. 執行剛裝好的 `rune-radar` 測試法器。

- **要用的指令（含咒語名）**：
  - `apt update`｜更新工坊型錄
  - `apt install`｜工坊召喚

- **過關條件**：
  1. 執行過 `sudo apt update`（或 `apt update`）。
  2. 成功安裝 `rune-radar`。
  3. 執行過 `rune-radar` 並成功輸出。

- **3 層提示**：
  - **第 1 層（方向）**：先更新套件目錄，再安裝 `rune-radar`，最後直接輸入工具名稱測試。
  - **第 2 層（指令）**：依序輸入 `sudo apt update`、`sudo apt install rune-radar`、`rune-radar`。
  - **第 3 層（完整解答）**：
    ```bash
    sudo apt update
    sudo apt install rune-radar
    rune-radar
    ```

- **過關台詞**：
  - `mog`：「痛快！兩行咒語就召喚好新工具——以後你在真實 Linux 裝 Python、Git、Node 或任何開發工具，都是用這套套件管理邏輯！」

---

### 關卡 `unix-6-2`：行囊封箱術（`tar` 與 `gzip`）

- **劇情開場**：
  1. `mog`：「礦坑裡的補給隊急著要三份卷軸，但零散帶著太容易掉，請用**行囊封箱術 `tar`** 配**壓縮術 `gzip`** 把整個 `supply_pack/` 壓成一顆輕巧的 `.tar.gz` 魔法膠囊！」
  2. `cursor`：`tar` 的參數口訣超好背——`-c`（Create 打包）、`-x`（Extract 解包）、`-z`（用 gzip 壓縮）、`-f`（指定檔名）。打包就是 `-czf`，解包就是 `-xzf`！
  3. `mog`：「打完包之後，記得放到 `deliver/` 裡試解壓一次，確認裡面一份卷軸都沒少！」

- **初始場景檔案建議**（起點 `/home/apprentice/workshop`）：
  - `/home/apprentice/workshop/supply_pack/torch.txt`：`火把 10 支`
  - `/home/apprentice/workshop/supply_pack/rope.txt`：`星絲繩 30 公尺`
  - `/home/apprentice/workshop/supply_pack/ration.txt`：`蜂蜜乾糧 5 袋`
  - `/home/apprentice/workshop/deliver/`（空目錄）

- **任務目標清單**：
  1. 用 `tar -czf supply.tar.gz supply_pack` 把整個資料夾打包壓縮成 `supply.tar.gz`。
  2. 用 `mv supply.tar.gz deliver/` 把壓縮包搬到出貨區 `deliver/`。
  3. 走進 `deliver/`，用 `tar -xzf supply.tar.gz` 解包驗證，並用 `ls supply_pack` 確認三份卷軸完好無缺。

- **要用的指令（含咒語名）**：
  - `tar -czf`｜行囊封箱壓縮
  - `tar -xzf`｜解箱還原

- **過關條件**：
  1. 曾以 `tar -czf` 建立 `supply.tar.gz`。
  2. `deliver/supply_pack/torch.txt`、`rope.txt`、`ration.txt` 三份檔案皆已成功解壓存在。

- **3 層提示**：
  - **第 1 層（方向）**：先把 `supply_pack` 壓縮成 `supply.tar.gz`，搬進 `deliver` 資料夾後再解壓出來確認內容。
  - **第 2 層（指令）**：打包用 `tar -czf 新檔名 來源資料夾`；解包用 `tar -xzf 壓縮檔名`。
  - **第 3 層（完整解答）**：
    ```bash
    tar -czf supply.tar.gz supply_pack
    mv supply.tar.gz deliver/
    cd deliver
    tar -xzf supply.tar.gz
    ls supply_pack
    ```

- **過關台詞**：
  - `cursor`：「輕巧又整齊！在 Linux 世界裡，備份網站、傳送大量檔案，最常見的格式就是 `.tar.gz`！」

---

### 關卡 `unix-6-3`：在迴聲礦坑架設傳送門（`ln -s`）

- **劇情開場**：
  1. `mog`：「每次要改迴聲礦坑深處的設定 `/mnt/echomine/level3/deep_shaft/ore_config.txt`，都要打一長串路徑，手指快抽筋啦！」
  2. `cursor`：「這時候不需要把檔案複製兩份（複製會導致兩邊內容不同步），只要施放**傳送門咒 `ln -s`**（符號連結 Symbolic Link）！」
  3. `cursor`：「在工坊門口架一道叫 `quick_ore.txt` 的傳送門指向深處那份檔案——以後讀寫 `quick_ore.txt`，魔力會直接穿透到礦坑深處的本尊！」

- **初始場景檔案建議**（起點 `/home/apprentice/workshop`）：
  - `/mnt/echomine/level3/deep_shaft/ore_config.txt`：`MINE_DEPTH=300m\nLIFT_SPEED=normal`

- **任務目標清單**：
  1. 用 `ln -s /mnt/echomine/level3/deep_shaft/ore_config.txt quick_ore.txt` 建立指向礦坑設定檔的傳送門。
  2. 用 `ls -l quick_ore.txt` 觀察權限最前面變成 `l`，而且後面帶著箭頭 `->` 指向本尊！
  3. 直接用 `cat quick_ore.txt` 透過傳送門讀出礦坑深處的設定內容。

- **要用的指令（含咒語名）**：
  - `ln -s <目標> <連結名>`｜傳送門咒（符號連結）
  - `ls -l`｜確認傳送門指向

- **過關條件**：
  1. `/home/apprentice/workshop/quick_ore.txt` 是指向 `/mnt/echomine/level3/deep_shaft/ore_config.txt` 的符號連結。
  2. 執行過 `ls -l` 檢視連結。
  3. 透過 `cat quick_ore.txt` 成功讀出 `MINE_DEPTH=300m`。

- **3 層提示**：
  - **第 1 層（方向）**：用 `ln -s` 先寫「真實目標的完整路徑」，再寫「你要取的傳送門名稱」，建好後用 `ls -l` 和 `cat` 測試。
  - **第 2 層（指令）**：格式為 `ln -s /mnt/echomine/level3/deep_shaft/ore_config.txt quick_ore.txt`，再打 `ls -l quick_ore.txt` 與 `cat quick_ore.txt`。
  - **第 3 層（完整解答）**：
    ```bash
    ln -s /mnt/echomine/level3/deep_shaft/ore_config.txt quick_ore.txt
    ls -l quick_ore.txt
    cat quick_ore.txt
    ```

- **過關台詞**：
  - `mog`：「呼呼，一步直達地下三百公尺！這招之後在管理個人設定檔（dotfiles）跟切換版本時也超級常用喔！」

---

### 關卡 `unix-6-4`：王國大體檢與大百科（`df`、`du`、`uname`、`history`、`man`）

- **劇情開場**：
  1. `king`：「學徒，王國倉庫最近好像快塞滿了！替朕做一次全面體檢，順便學會遇到不認識的咒語怎麼自己查百科全書。」
  2. `cursor`：「這五道日常神咒一定要收進口袋：**倉儲量測 `df -h`** 看整顆硬碟剩多少空間、**重量秤 `du -sh *`** 看哪個資料夾最胖、**王國銘牌 `uname -a`** 查系統核心版本！」
  3. `cursor`：「忘記剛才打過什麼咒語就唸**記憶回放 `history`**，想查官方完整字典翻**大百科 `man <指令>`**，想三秒看最常用範例就用我平常推薦的**隨身小抄 `tldr <指令>`**！」

- **初始場景檔案建議**（起點 `/home/apprentice/workshop`）：
  - `logs_archive/`（模擬體積 `420M`，最占空間）
  - `blueprints/`（模擬體積 `12K`）
  - `notes/`（模擬體積 `4K`）
  - `uname -a` 模擬回傳：`ShellandiaLinux shellandia 6.8.0-rune #1 SMP x86_64 GNU/Linux`

- **任務目標清單**：
  1. 用 `df -h` 檢查王國整體磁碟剩餘空間（`-h` 是讓人類好讀的 MB／GB）。
  2. 用 `du -sh *` 秤一秤目前目錄下哪個資料夾最占空間。
  3. 用 `uname -a` 查看王國核心系統版本。
  4. 用 `history` 回放你唸過的咒語紀錄，並用 `man grep` 翻開大百科查看 `grep` 的說明。

- **要用的指令（含咒語名）**：
  - `df -h`｜倉儲量測
  - `du -sh`｜重量秤
  - `uname -a`｜王國銘牌
  - `history`｜記憶回放
  - `man`｜大百科

- **過關條件**：
  1. 依序執行過 `df`、`du`、`uname`、`history` 與 `man`。

- **3 層提示**：
  - **第 1 層（方向）**：分別檢查整體硬碟空間、各資料夾大小、系統版本、指令歷史紀錄，以及查詢一份咒語說明書。
  - **第 2 層（指令）**：依序輸入 `df -h`、`du -sh *`、`uname -a`、`history`、`man grep`。
  - **第 3 層（完整解答）**：
    ```bash
    df -h
    du -sh *
    uname -a
    history
    man grep
    ```

- **過關台詞**：
  - `king`：「原來是 `logs_archive` 吃掉最多空間！學會自己看 `man` 大百科跟 `history`，就算游標不在身邊，你也能獨當一面解決問題囉。準備好迎接最終的『大咒術師專家試煉』了嗎？」

---

## 第 7 章：大咒術師試煉——UNIX 專家（`unix-7`｜專家）

> **本章核心指令**：`find`（`-name` `-exec`）、`xargs`、`sed`、正規表示式（Regex、`grep -E`）、`awk`、`jq`（JSON 卷軸解析）、以及 `ssh`／`scp`／`rsync`／`ssh-keygen`／`~/.ssh/config`（遠端城堡連線與免密碼金鑰）。
> **起點目錄**：`/mnt/echomine`（迴聲礦坑深層遺跡）。

---

### 關卡 `unix-7-1`：千里尋蹤與連鎖投遞（`find`、`xargs`）

- **劇情開場**：
  1. `mog`：「礦坑塌方之後，三顆珍貴的星晶卷軸（結尾都是 `.rune`）掉進錯綜複雜的十幾個分支坑道裡了！而且每一顆裡面都寫著不同的啟動密碼碎片！」
  2. `cursor`：「一層一層 `cd` 下去找到明年都找不完！快施放**千里尋蹤 `find`**，它會幫你鑽遍底下所有子目錄，一口氣把全部 `.rune` 檔揪出來！」
  3. `cursor`：「找到名單之後，再接上**連鎖投遞術 `xargs`**（或 `find ... -exec`），直接把找出的每顆卷軸送去 `cat` 或 `grep`，一行解決！」

- **初始場景檔案建議**（起點 `/mnt/echomine`）：
  - `/mnt/echomine/shaft_a/dust.txt`：`普通碎石`
  - `/mnt/echomine/shaft_a/deep/part1.rune`：`KEY_PART_1=STAR`
  - `/mnt/echomine/shaft_b/caved/part2.rune`：`KEY_PART_2=FORGE`
  - `/mnt/echomine/shaft_c/hidden/part3.rune`：`KEY_PART_3=2026`

- **任務目標清單**：
  1. 用 `find . -name "*.rune"` 找出迴聲礦坑底下所有的 `.rune` 檔案。
  2. 用 `find . -name "*.rune" | xargs cat`（或 `find . -name "*.rune" -exec cat {} +`）一口氣讀出全部三片啟動密碼。
  3. 把結果導向存進 `all_keys.txt`：`find . -name "*.rune" | xargs cat > all_keys.txt`。

- **要用的指令（含咒語名）**：
  - `find . -name "*.rune"`｜千里尋蹤
  - `xargs`（或 `-exec`）｜連鎖投遞術

- **過關條件**：
  1. 執行過 `find` 並搭配 `-name "*.rune"`。
  2. 使用 `xargs` 或 `-exec` 批次讀取 `.rune` 檔。
  3. `all_keys.txt` 同時包含 `STAR`、`FORGE`、`2026`。

- **3 層提示**：
  - **第 1 層（方向）**：先用 `find` 在目前目錄 `.` 底下搜尋所有檔名符合 `*.rune` 的檔案，再透過管線接給 `xargs cat` 並把結果存成 `all_keys.txt`。
  - **第 2 層（指令）**：注意 `*.rune` 要用引號包起來，避免提前被展開：`find . -name "*.rune" | xargs cat > all_keys.txt`。
  - **第 3 層（完整解答）**：
    ```bash
    find . -name "*.rune"
    find . -name "*.rune" | xargs cat
    find . -name "*.rune" | xargs cat > all_keys.txt
    ```

- **過關台詞**：
  - `mog`：「三片密碼一次集齊：`STAR-FORGE-2026`！`find` 加 `xargs` 是整理幾千個檔案時的終極神器，學會這招工作效率直接起飛！」

---

### 關卡 `unix-7-2`：流光改字術與星紋匹配（`sed` 與正規表示式）

- **劇情開場**：
  1. `elin`：「糟了！古代符文石板 `ancient_spells.txt` 上面把『暗影（shadow）』錯刻成『陰影（shade）』好幾十次，而且我們還得用**星紋匹配（正規表示式 Regex）**把開頭是 `SPELL-` 後面接三位數字的真咒語過濾出來！」
  2. `cursor`：「不想手動改幾十處，就交給**流光改字術 `sed`**！`sed 's/舊字/新字/g'` 會把整份檔案裡所有舊字瞬間換成新字（結尾的 `g` 代表每行全部替換）。」
  3. `cursor`：「而正規表示式裡，`^` 代表『行首』、`[0-9]{3}` 代表『剛好三位數字』，配 `grep -E` 就能精準抓出符合格式的咒語編號！」

- **初始場景檔案建議**（起點 `/mnt/echomine/archive`）：
  - `/mnt/echomine/archive/ancient_spells.txt`：
    ```text
    SPELL-104 cast shade barrier
    NOTE: draft only
    SPELL-208 dispel shade mist
    FAKE-99 not a spell
    SPELL-315 bind shade core
    ```

- **任務目標清單**：
  1. 用 `grep -E '^SPELL-[0-9]{3}' ancient_spells.txt` 挑出所有正規編號的咒語行（排除 `NOTE` 與 `FAKE-99`）。
  2. 用 `sed 's/shade/shadow/g' ancient_spells.txt` 預覽把 `shade` 全部修正成 `shadow` 的樣子。
  3. 把兩道咒語用管線接起來並輸出：`grep -E '^SPELL-[0-9]{3}' ancient_spells.txt | sed 's/shade/shadow/g' > clean_spells.txt`。

- **要用的指令（含咒語名）**：
  - `grep -E` + Regex｜星紋匹配
  - `sed 's/舊/新/g'`｜流光改字術

- **過關條件**：
  1. 執行過含正規表示式的 `grep -E`。
  2. 執行過 `sed` 取代 `shade` 為 `shadow`。
  3. `clean_spells.txt` 恰含 3 行 `SPELL-` 紀錄、全部為 `shadow`、且不含 `shade`、`NOTE`、`FAKE`。

- **3 層提示**：
  - **第 1 層（方向）**：先用擴充正規表示式篩選以 `SPELL-` 加 3 位數字開頭的行，再用 `sed` 把裡面的 `shade` 全部替換成 `shadow`，存進 `clean_spells.txt`。
  - **第 2 層（指令）**：篩選用 `grep -E '^SPELL-[0-9]{3}'`，替換用 `sed 's/shade/shadow/g'`，兩者用 `|` 串接再 `> clean_spells.txt`。
  - **第 3 層（完整解答）**：
    ```bash
    grep -E '^SPELL-[0-9]{3}' ancient_spells.txt
    sed 's/shade/shadow/g' ancient_spells.txt
    grep -E '^SPELL-[0-9]{3}' ancient_spells.txt | sed 's/shade/shadow/g' > clean_spells.txt
    ```

- **過關台詞**：
  - `elin`：「一秒過濾雜訊兼全篇校正！以後看到別人寫出神祕的 `^...$` 與 `sed 's/.../.../g'`，你也能自信笑著看懂啦！」

---

### 關卡 `unix-7-3`：分欄煉金術——用 `awk` 結算礦石帳本

- **劇情開場**：
  1. `mog`：「礦坑出產表 `ore_ledger.txt` 是一欄一欄排好的：第 1 欄是礦石名稱、第 2 欄是產區、第 3 欄是重量（公斤）。我想只挑出第 1 欄和第 3 欄，還要一口氣算出總重量！」
  2. `cursor`：「面對這種像試算表一樣的文字，就請出**分欄煉金術 `awk`**！`awk` 會自動把每一行切開，`$1` 是第 1 欄、`$2` 是第 2 欄、`$3` 是第 3 欄。」
  3. `cursor`：「更猛的是它還能邊讀邊累加：`awk '{sum += $3} END {print sum}'`——所有行讀完後，`END` 區塊就會直接吐出總和！」

- **初始場景檔案建議**（起點 `/mnt/echomine/archive`）：
  - `/mnt/echomine/archive/ore_ledger.txt`：
    ```text
    star_copper shaft_a 120
    moon_silver shaft_b 85
    rune_quartz shaft_a 195
    deep_iron shaft_c 100
    ```

- **任務目標清單**：
  1. 用 `awk '{print $1, $3}' ore_ledger.txt` 只印出礦石名稱與重量兩欄。
  2. 用 `awk '$3 >= 100 {print $1}' ore_ledger.txt` 找出重量大於等於 100 公斤的礦石。
  3. 用 `awk '{sum += $3} END {print sum}' ore_ledger.txt > total_ore.txt` 算出總重量（應為 `500`）並寫入 `total_ore.txt`。

- **要用的指令（含咒語名）**：
  - `awk`｜分欄煉金術

- **過關條件**：
  1. 執行過 `awk` 挑選欄位與條件篩選。
  2. `total_ore.txt` 存在且去除空白後等於 `500`。

- **3 層提示**：
  - **第 1 層（方向）**：用 `awk` 的 `$1`、`$3` 印出指定欄位，再在花括號前面加條件 `$3 >= 100` 過濾，最後用 `sum += $3` 與 `END` 印出總和。
  - **第 2 層（指令）**：記得整個 `awk` 規則要用單引號包起來，避免 `$1` 被 Shell 誤認成變數！
  - **第 3 層（完整解答）**：
    ```bash
    awk '{print $1, $3}' ore_ledger.txt
    awk '$3 >= 100 {print $1}' ore_ledger.txt
    awk '{sum += $3} END {print sum}' ore_ledger.txt > total_ore.txt
    ```

- **過關台詞**：
  - `mog`：「五百公斤整，一秒算完！不用開試算表軟體，一行 `awk` 就能把報表切欄、篩選、加總通通搞定！」

---

### 關卡 `unix-7-4`：信鴿傳訊與晶石解析（`curl` ＋ `jq`）

- **劇情開場**：
  1. `elin`：「遠方哨站的觀測資料不會自己飛到你桌前——你需要用**信鴿傳訊術 `curl`** 向王國的虛擬觀測法塔發送請求，它會立刻傳回一份 **JSON** 格式的即時回報！」
  2. `cursor`：「別擔心，這是全離線模擬的王國內網法塔 `http://beacon.shellandia/api/status`。加上 `-s`（靜音模式）可以濾掉進度雜訊，拿到乾乾淨淨的 JSON 資料！」
  3. `elin`：「拿到 JSON 後千萬別硬用 `grep` 亂切，直接用管線接給文本四神器的第四位王者——**晶石解析術 `jq`**（與 `grep`、`sed`、`awk` 並列），一秒抓出亮警告燈的魔法燈塔！」

- **初始場景模擬設定**（全瀏覽器離線模擬虛擬法塔端點，起點 `/mnt/echomine/archive`）：
  - 虛擬端點 `http://beacon.shellandia/api/status` 回傳 JSON：
    ```json
    {"kingdom":"Shellandia","beacons":[{"name":"north_spire","status":"ok","mana":92},{"name":"mist_beacon","status":"warning","mana":28},{"name":"echo_tower","status":"warning","mana":15},{"name":"white_keep","status":"ok","mana":99}]}
    ```
  - 同時在目錄下備有一份快取樣本 `beacons.json`（內容同上，供單獨練習 `jq` 對照）。

- **任務目標清單**：
  1. 用 `curl -s http://beacon.shellandia/api/status` 向虛擬法塔發出請求，看看傳回的原始 JSON 字串。
  2. 用管線 `curl -s http://beacon.shellandia/api/status | jq '.'` 把回傳的 JSON 美化縮排，看清欄位結構。
  3. 用 `curl -s http://beacon.shellandia/api/status | jq -r '.beacons[] | select(.status == "warning") | .name' > alert_beacons.txt` 篩出狀態為 `warning` 的燈塔名稱，並用 `-r` 去掉引號寫進維修清單 `alert_beacons.txt`。

- **要用的指令（含咒語名）**：
  - `curl -s <URL>`｜信鴿傳訊術
  - `jq`｜晶石解析術（`.` 美化、`.[]` 展開陣列、`select(...)` 篩選、`-r` 純文字輸出）

- **過關條件**：
  1. 曾對 `http://beacon.shellandia/api/status` 執行 `curl`。
  2. 曾透過管線將 `curl` 結果送入 `jq`。
  3. `alert_beacons.txt` 精準包含 `mist_beacon` 與 `echo_tower`（且不含 `north_spire`、`white_keep` 或多餘雙引號）。

- **3 層提示**：
  - **第 1 層（方向）**：先用 `curl -s` 向法塔網址拿到資料，再接 `| jq '.'` 看結構，最後在 `jq` 裡展開 `.beacons[]` 並用 `select(.status == "warning")` 挑出 `.name`，搭配 `-r` 存進 `alert_beacons.txt`。
  - **第 2 層（指令）**：格式為 `curl -s http://beacon.shellandia/api/status | jq -r '.beacons[] | select(.status == "warning") | .name' > alert_beacons.txt`（`-r` 代表 raw output，去掉字串外的雙引號）。
  - **第 3 層（完整解答）**：
    ```bash
    curl -s http://beacon.shellandia/api/status
    curl -s http://beacon.shellandia/api/status | jq '.'
    curl -s http://beacon.shellandia/api/status | jq -r '.beacons[] | select(.status == "warning") | .name' > alert_beacons.txt
    ```

- **過關台詞**：
  - `elin`：「`curl` 抓回即時資料，接上 `grep`/`sed`/`awk`/`jq` 文本四神器——這就是現代工程師測試 API 與除錯的王道連招！兩座異常燈塔鎖定完畢，接下來準備架星橋去修它們吧！」

---

### 關卡 `unix-7-5`：星橋遠聯——SSH 免密碼雙鑰與跨城傳卷

- **劇情開場**：
  1. `king`：「最後一道試煉！剛才 `jq` 揪出遠方的**星界觀星台（`star-observatory`）**魔力偏低，你得跨過加密的星光之橋連上那座遠端城堡，把修復卷軸送過去！」
  2. `cursor`：「遠端連線的咒語是**星橋遠聯 `ssh`**，跨城傳檔則是**星橋傳卷 `scp`** 或只傳變動處的**增量同步術 `rsync`**！但每次連線都要打一長串地址和密碼太麻煩又不安全——」
  3. `king`：「所以資深法師都會先用**雙鑰鍛造 `ssh-keygen`** 鑄出一對**公鑰（`.pub`，可以掛在遠端城堡門上，或貼到 GitHub／GitLab）**與**私鑰（絕對不能外流！）**，再把城堡地址寫進**星橋名冊 `~/.ssh/config`**，從此一行 `ssh star` 免密碼直達！」

- **初始場景檔案建議**（全瀏覽器離線模擬遠端主機 `star-observatory`，起點 `/home/apprentice`）：
  - `/home/apprentice/repair_patch.txt`：`BEACON_CALIBRATION=OK\nMANA_BOOST=+50`
  - `/home/apprentice/.ssh/`（空目錄，權限 `700`）
  - 模擬遠端主機 `10.0.7.42`（使用者 `apprentice`，模擬遠端目錄 `/srv/beacon/`，一旦公鑰寫入模擬授權或透過 `ssh-copy-id`／已註冊即可免密碼登入）

- **任務目標清單**：
  1. 用 `ssh-keygen -t ed25519` 鍛造一對現代星橋雙鑰（產出 `~/.ssh/id_ed25519` 私鑰與 `~/.ssh/id_ed25519.pub` 公鑰）。
  2. 用 `cat ~/.ssh/id_ed25519.pub` 查看自己的公鑰（記住：平常設定 GitHub／GitLab 免密碼推送，貼上去的就是這份 `.pub` 公鑰，私鑰永遠留在自己電腦裡！）。
  3. 在 `~/.ssh/config` 建立星橋別名 `star`（包含 `Host star`、`HostName 10.0.7.42`、`User apprentice`、`IdentityFile ~/.ssh/id_ed25519`）。
  4. 用 `scp repair_patch.txt star:/srv/beacon/`（或 `rsync -av repair_patch.txt star:/srv/beacon/`）把修復卷軸安全傳到觀星台。
  5. 用 `ssh star` 免密碼連進觀星台遠端終端機，確認 `/srv/beacon/repair_patch.txt` 已送達並 `exit` 返回。

- **要用的指令（含咒語名）**：
  - `ssh-keygen -t ed25519`｜雙鑰鍛造
  - `~/.ssh/config`｜星橋名冊
  - `scp` / `rsync`｜星橋傳卷／增量同步術
  - `ssh`｜星橋遠聯

- **過關條件**：
  1. `~/.ssh/id_ed25519` 與 `~/.ssh/id_ed25519.pub` 皆已生成，且曾讀取 `.pub` 公鑰。
  2. `~/.ssh/config` 包含 `Host star` 與 `IdentityFile`。
  3. 模擬遠端主機 `star` 的 `/srv/beacon/repair_patch.txt` 已存在（透過 `scp` 或 `rsync` 送達）。
  4. 成功透過 `ssh star` 連線驗證。

- **3 層提示**：
  - **第 1 層（方向）**：先用 `ssh-keygen` 生成 `ed25519` 金鑰對並看看 `.pub` 公鑰，接著在 `~/.ssh/config` 寫好 `Host star` 的連線資料，再用 `scp`（或 `rsync`）把檔案送過去，最後 `ssh star` 登進去確認。
  - **第 2 層（指令）**：可用 `echo` 或多行寫入 `~/.ssh/config`；傳檔格式為 `scp 檔案 別名:遠端路徑`（或 `rsync -av 檔案 別名:遠端路徑`）；連線直接打 `ssh star`。
  - **第 3 層（完整解答）**：
    ```bash
    ssh-keygen -t ed25519
    cat ~/.ssh/id_ed25519.pub
    cat << 'EOF' > ~/.ssh/config
    Host star
      HostName 10.0.7.42
      User apprentice
      IdentityFile ~/.ssh/id_ed25519
    EOF
    scp repair_patch.txt star:/srv/beacon/
    ssh star "cat /srv/beacon/repair_patch.txt"
    ```

- **過關台詞**：
  - `king`：「觀星台燈火重新亮起！你已走遍整個指令王國、征服文本四神器，還能跨越星橋安全管理遠端城堡——朕正式冊封你為『**UNIX 宗師**』！（順帶一提，你剛鍛造的這套 SSH 雙鑰觀念，在 Git 路線推送遠端白塔倉庫時也一模一樣喔！）」


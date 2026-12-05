# UNIX／Linux 路線劇本：探索指令王國

> 路線特色：從霧語村出發，一步步走遍整座 Shellandia 的真實 Linux 目錄地圖，從最基礎的移動讀檔，一路練到文字偵探、權限封印、魔像程序鎮壓、工匠工具箱與專家級文本煉金。
> 全路線規劃：共 7 章（第 1 章新手村已完成；第 2～7 章即將接續補齊）。

---

## 第 1 章：新手村——霧語村的第一道咒語（`unix-1`｜新手）

> **本章核心指令**：`pwd`、`ls`、`ls -a`、`cd`、`cat`、`mkdir`、`touch`、`echo`、`>`、`cp`、`mv`、`rm`、相對路徑與絕對路徑。
> **起點目錄**：`/home/apprentice`（見習小屋 `~`）。

---

### 關卡 `unix-1-1`：點亮符文石板

- **劇情開場**：
  1. `cursor`：「嗨，新來的學徒！我是住在你石板角落的小火精**游標**。歡迎來到指令王國 Shellandia！」
  2. `cursor`：「這塊黑黑的符文石板叫做『終端機』，這裡沒有滑鼠可以點——只要打下指令咒語、按 Enter，王國就會照你的話動作。」
  3. `cursor`：「你看輸入列前面的 `apprentice@shellandia:~$`，代表你是學徒，正站在自己的小屋 `~` 裡。聽到敲門聲了嗎？門口佈告欄貼著王國寄來的入學通知！」
  4. `note`：剛獲得符文石板的你，先搞清楚自己身在何處，再走到霧語村廣場讀出第一封信吧。

- **初始場景檔案建議**：
  - `/home/apprentice/satchel/guide.txt`：`歡迎來到 Shellandia！忘記咒語時隨時輸入 help，卡關時輸入 hint。`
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
  - `cursor`：「太棒了！你一口氣點亮了四道最實用的基本咒語：`pwd` 我在哪、`ls` 這裡有什麼、`cd` 走過去、`cat` 讀內容。霧語村的大門正式為你敞開！」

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

> **後續章節預告**（將於下一批次補完）：
> - 第 2 章：文字偵探（`grep`、`head`、`tail`、`wc`、`sort`、`uniq`、`|`、`>`、`>>`）
> - 第 3 章：王國地圖——Linux 目錄結構（`/home`、`/etc`、`/var/log`、`/tmp`、`/bin`、`/root`）
> - 第 4 章：王冠與封印——使用者與權限（`root`、`sudo`、`su`、`chown`、`chmod`、`rwx`、環境變數）
> - 第 5 章：魔像鎮壓——程序管理（`ps`、`kill`、`&`、`jobs`、`top`）
> - 第 6 章：工匠工具箱（`apt install`、`tar`/`gzip`、`ln -s`、`df`/`du`/`uname`/`history`/`man`）
> - 第 7 章：大咒術師試煉——UNIX 專家（`find`、`sed`、`awk`、正規表示式、`xargs`）

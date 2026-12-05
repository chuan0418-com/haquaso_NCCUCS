# Git 路線劇本：白塔城堡・時之書

> 路線特色：在**白塔城堡（`/srv/whitetower`）**協助首席史官巴爾多維護記錄王國一切演變的魔法典籍——**時之書（Chronicle）**。
> 在這裡，`commit` 是**封存時刻**，`branch` 是**平行時間線**，`merge` 是**時間線融合**，`revert`／`reflog` 是**時光回溯**。搭配右側即時分支圖，讓抽象的版本控制一看就懂！
> 全路線規劃：共 4 章（第 1 章已完成；第 2～4 章將於後續批次補齊）。

---

## 第 1 章：開啟時之書（`git-1`｜新手）

> **本章核心指令**：`git init`、`git status`、`git add`、`git commit -m`、`git diff`、`git log --oneline`、`ls -a`、`.gitignore`。
> **起點目錄**：`/srv/whitetower/chronicle`（白塔史料桌）。

---

### 關卡 `git-1-1`：封存第一個時刻

- **劇情開場**：
  1. `baldo`：「歡迎來到白塔城堡！我是首席史官巴爾多。看看桌上這些草稿——`spellbook_v1.txt`、`spellbook_final.txt`、`spellbook_final_really.txt`……改壞了根本找不到哪一份才對！」
  2. `cursor`：「這就是為什麼白塔要用**時之書（Git）**！只要用 `git init` 開啟時之書，以後同一個檔案每次改完，蓋上火漆印就能存成一個『時刻』，永遠不怕改壞！」
  3. `baldo`：「封存分成兩步：先把要保存的卷軸擺上封存台（`git add`），再正式封存並寫下紀錄（`git commit -m "說明"`）。開始你的第一頁歷史吧！」

- **初始場景檔案建議**（起點 `/srv/whitetower/chronicle`）：
  - `/srv/whitetower/chronicle/edict.txt`：`雪蘭迪亞法典第一條：凡施放消散術者，須先確認目標名稱。`
  - `/srv/whitetower/chronicle/roster.txt`：`值班名單：布蘭、艾琳、巴爾多`

- **任務目標清單**：
  1. 用 `git init` 在史料桌開啟一本新的時之書。
  2. 用 `git status` 翻閱現況，看看哪些卷軸還沒被時之書追蹤。
  3. 用 `git add edict.txt` 把王國法典擺上封存台。
  4. 用 `git commit -m "封存第一條法典"` 蓋下第一個時間火漆印。

- **要用的指令（含咒語名）**：
  - `git init`｜開啟時之書
  - `git status`｜翻閱現況
  - `git add`｜擺上封存台
  - `git commit -m`｜封存時刻

- **過關條件**：
  1. `/srv/whitetower/chronicle` 已初始化 Git 倉庫。
  2. 曾執行 `git status`。
  3. 至少有 1 筆 commit，且最新 commit（`HEAD`）包含 `edict.txt`。

- **3 層提示**：
  - **第 1 層（方向）**：先初始化時之書，查看狀態，把 `edict.txt` 放上暫存區，最後執行 commit 並附上說明文字。
  - **第 2 層（指令）**：依序輸入 `git init` → `git status` → `git add edict.txt` → `git commit -m "你的說明"`。
  - **第 3 層（完整解答）**：
    ```bash
    git init
    git status
    git add edict.txt
    git commit -m "封存第一條法典"
    ```

- **過關台詞**：
  - `baldo`：「看右邊的時光圖！第一個光點亮起來了——這就是你的第一次 `commit`。以後再也不用存一堆 `final_v2_final` 檔名啦！」

---

### 關卡 `git-1-2`：改寫法典與比對差異

- **劇情開場**：
  1. `king`：「巴爾多、見習生，替朕在法典裡加一條新規定：『每日黎明清掃晨露營地』。」
  2. `cursor`：「改完檔案後，先別急著封存！用**比對差異 `git diff`** 看一眼紅紅綠綠的變動，就像寄信前先檢查有沒有寫錯字。」
  3. `baldo`：「封存完成後，再用**翻閱史冊 `git log --oneline`** 欣賞一下你親手寫下的兩頁歷史吧！」

- **初始場景檔案建議**（起點 `/srv/whitetower/chronicle`，已預設完成 `git-1-1` 的第 1 筆 commit）：
  - `edict.txt`（已封存）：`雪蘭迪亞法典第一條：凡施放消散術者，須先確認目標名稱。`

- **任務目標清單**：
  1. 用 `echo "第二條：每日黎明清掃晨露營地。" >> edict.txt` 在法典末尾續寫新條文（注意是兩個 `>>`，不要把第一條蓋掉喔！）。
  2. 用 `git diff` 比對剛剛到底新增了哪一行。
  3. 用 `git add edict.txt` 和 `git commit -m "新增晨露營地清掃條文"` 封存第二個時刻。
  4. 用 `git log --oneline` 翻閱簡潔版史冊。

- **要用的指令（含咒語名）**：
  - `>>`｜續寫術
  - `git diff`｜比對差異
  - `git add` / `git commit -m`｜擺上封存台／封存時刻
  - `git log --oneline`｜翻閱史冊

- **過關條件**：
  1. `edict.txt` 同時包含「第一條」與「晨露營地」。
  2. 曾執行 `git diff`（且在修改 `edict.txt` 之後）。
  3. commit 總數 ≥ 2，且最新 commit 中的 `edict.txt` 包含 `晨露營地`。
  4. 在第 2 筆 commit 完成後執行過 `git log`（可帶 `--oneline`）。

- **3 層提示**：
  - **第 1 層（方向）**：把新條文附加到 `edict.txt` 尾巴，先用 `git diff` 檢查改動，接著 `add` 與 `commit`，最後用 `git log --oneline` 檢視歷史。
  - **第 2 層（指令）**：追加文字用 `echo "第二條：每日黎明清掃晨露營地。" >> edict.txt`，接著 `git diff`、`git add edict.txt`、`git commit -m "說明"`、`git log --oneline`。
  - **第 3 層（完整解答）**：
    ```bash
    echo "第二條：每日黎明清掃晨露營地。" >> edict.txt
    git diff
    git add edict.txt
    git commit -m "新增晨露營地清掃條文"
    git log --oneline
    ```

- **過關台詞**：
  - `cursor`：「這就是最經典的日常節奏：**改檔 → `git diff` 檢查 → `git add` 挑進來 → `git commit` 封存**！右邊的分支圖也長出第二顆時間節點囉。」

---

### 關卡 `git-1-3`：挑選要封存的卷軸（暫存區的祕密）

- **劇情開場**：
  1. `baldo`：「見習生，桌上同時多了兩份新文件：`festival_plan.txt`（星光祭計畫，已經定案）和 `rough_doodle.txt`（我隨手塗鴉的下午茶清單，還沒寫好）。」
  2. `cursor`：「很多人剛學 Git 時會好奇：為什麼一定要先 `git add` 再 `git commit`，不能合在一起嗎？」
  3. `baldo`：「因為**封存台（暫存區）**讓你能精準挑選！這回我們只把定案的 `festival_plan.txt` 封存起來，把還沒寫完的塗鴉留在工作桌上，等改天再說。」

- **初始場景檔案建議**（起點 `/srv/whitetower/chronicle`，承接前兩筆 commit）：
  - `edict.txt`（已封存）
  - `festival_plan.txt`（未追蹤）：`星光祭典流程：19:00 點燈、20:00 煙火咒語表演`
  - `rough_doodle.txt`（未追蹤）：`下午茶點心草稿：蜂蜜鬆餅？還是蘋果派？`

- **任務目標清單**：
  1. 用 `git status` 確認桌上有哪兩份未追蹤的卷軸。
  2. 只把 `festival_plan.txt` 放上封存台（`git add festival_plan.txt`）。
  3. 用 `git commit -m "封存星光祭典流程"` 只封存這一份。
  4. 再用 `git status` 確認 `rough_doodle.txt` 依然乖乖留在桌上、沒有被誤封存。

- **要用的指令（含咒語名）**：
  - `git status`｜翻閱現況
  - `git add <檔名>`｜精準擺上封存台
  - `git commit -m`｜封存時刻

- **過關條件**：
  1. 最新 commit 中包含 `festival_plan.txt`。
  2. 任何 commit 中都**不包含** `rough_doodle.txt`（狀態型條件 `live: true`）。
  3. `rough_doodle.txt` 仍存在於工作目錄中。
  4. 在該筆 commit 後執行過 `git status`。

- **3 層提示**：
  - **第 1 層（方向）**：不要用 `git add .` 把全部東西一股腦加進去！只針對 `festival_plan.txt` 執行 `git add` 與 `git commit`，留住 `rough_doodle.txt`。
  - **第 2 層（指令）**：先 `git status`，再 `git add festival_plan.txt`、`git commit -m "封存星光祭典流程"`，最後再看一次 `git status`。
  - **第 3 層（完整解答）**：
    ```bash
    git status
    git add festival_plan.txt
    git commit -m "封存星光祭典流程"
    git status
    ```

- **過關台詞**：
  - `baldo`：「這就是暫存區的優雅之處！一次只封存『同一件相關的改動』，史冊才會乾淨好讀——以後要找問題或回溯時，你會感謝現在細心的自己！」

---

### 關卡 `git-1-4`：王室密鑰絕不能寫進時之書

- **劇情開場**：
  1. `king`：「差點忘了提醒！朕把國王寶庫的通關密鑰放在隱藏袋 `.env` 裡，就在史料桌上——那個**絕對不能**封存進時之書，不然王國公開史冊一印出來，全大陸都看光光了！」
  2. `cursor`：「這招超重要！我們先用真視術 `ls -a` 確認隱藏的 `.env` 在哪，再寫一張**隱匿清單 `.gitignore`**，把 `.env` 填進去，時之書就會自動對它視而不見！」
  3. `baldo`：「設好隱匿清單後，請把 `.gitignore` 和今天的新公告 `guild_log.txt` 一起安全封存吧！」

- **初始場景檔案建議**（起點 `/srv/whitetower/chronicle`，承接既有 commit）：
  - `.env`（未追蹤，隱藏檔）：`# 遊戲模擬用假密鑰，切勿提交真實金鑰\nROYAL_VAULT_KEY=demo-shellandia-0000`
  - `guild_log.txt`（未追蹤）：`今日王國和平無事，霧語森林通行正常。`

- **任務目標清單**：
  1. 用 `ls -a` 找出藏在桌上的隱藏檔 `.env`。
  2. 用 `echo ".env" > .gitignore` 建立隱匿清單。
  3. 用 `git status` 確認 `.env` 已經從未追蹤清單消失。
  4. 把 `.gitignore` 與 `guild_log.txt` 封存進時之書（確保 `.env` 沒有出現在任何 commit 裡）。

- **要用的指令（含咒語名）**：
  - `ls -a`｜真視術
  - `.gitignore`｜隱匿清單
  - `git status` / `git add` / `git commit -m`

- **過關條件**：
  1. 在史料桌執行過 `ls -a`。
  2. `.gitignore` 存在且規則會忽略 `.env`。
  3. 建立 `.gitignore` 之後執行過 `git status`。
  4. 最新 commit 含有 `.gitignore` 與 `guild_log.txt`，且**所有歷史 commit 都不含 `.env`**（若不慎把 `.env` 提交，提醒玩家可重試本關或於第 3 章學習補救）。

- **3 層提示**：
  - **第 1 層（方向）**：先看隱藏檔，再把 `.env` 寫進 `.gitignore`，確認 `git status` 看不到 `.env` 了，才安心 `add` 與 `commit` 其餘檔案。
  - **第 2 層（指令）**：輸入 `ls -a`，接著 `echo ".env" > .gitignore`，用 `git status` 檢查，最後 `git add .gitignore guild_log.txt` 與 `git commit -m "加入隱匿清單與公會紀錄"`。
  - **第 3 層（完整解答）**：
    ```bash
    ls -a
    echo ".env" > .gitignore
    git status
    git add .gitignore guild_log.txt
    git commit -m "加入隱匿清單與公會紀錄"
    ```

- **過關台詞**：
  - `king`：「好險好險，朕的寶庫差點全城大放送！記住：`.gitignore` 就是專案的守門員，金鑰、密碼、暫存檔都要放進去。萬一真的不小心把密鑰封存進歷史了怎麼辦？別怕，第 3 章會教你補救大法！」

---

> **後續章節預告**（將於後續批次補完）：
> - 第 2 章：平行時間線——分支、合併、解衝突與時光行囊（`branch`、`switch`、`merge`、衝突標記、`stash`）
> - 第 3 章：時光修補術——回溯與密鑰誤封存救援（`restore`、`reset`、`revert`、金鑰誤 commit 補救）
> - 第 4 章：大史官秘技——專家時空操控（`rebase`、`cherry-pick`、`bisect`、`reflog`）

# Git 路線劇本：白塔城堡・時之書

> 路線特色：在**白塔城堡（`/srv/whitetower`）**協助首席史官巴爾多維護記錄王國一切演變的魔法典籍——**時之書（Chronicle）**。
> 在這裡，`commit` 是**封存時刻**，`branch` 是**平行時間線**，`merge` 是**時間線融合**，`revert`／`reflog` 是**時光回溯**。搭配右側即時分支圖，讓抽象的版本控制一看就懂！
> 全路線規劃：共 4 章 16 關（完整版，含分支衝突、密鑰誤封存搶救、`rebase`/`cherry-pick`/`bisect`/`reflog` 與 SSH 免密碼推送呼應）。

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

---

## 第 2 章：平行時間線——分支、融合與衝突（`git-2`｜入門）

> **本章核心指令**：`git branch`、`git switch`（或 `git checkout -b`）、`git merge`、解決衝突標記（`<<<<<<<`／`=======`／`>>>>>>>`）、`git branch -d`、`git stash`、`git stash pop`。
> **起點目錄**：`/srv/whitetower/chronicle`（時間線殿堂）。

---

### 關卡 `git-2-1`：開啟平行時間線（`git branch`、`git switch`）

- **劇情開場**：
  1. `baldo`：「學院想在王國法典裡測試一條『夜間燈火減半』的實驗條文，但還沒確定會不會讓霧氣變濃——絕對不能直接改在正式主線 `main` 上！」
  2. `cursor`：「這正是時之書最強大的能力：**開啟平行時間線（Branch 分支）**！用 `git switch -c feat-lantern`（或是傳統寫法 `git checkout -b feat-lantern`），就能從現在這刻分出一條全新時間線！」
  3. `baldo`：「在平行時間線裡怎麼實驗、怎麼封存，都不會弄亂 `main` 主史冊。去試試看，順便盯著右邊的分支圖變化喔！」

- **初始場景檔案建議**（起點 `/srv/whitetower/chronicle`，已有 2 筆 `main` 歷史）：
  - `lantern_rule.txt`（已封存）：`城牆燈火：夜間全亮`

- **任務目標清單**：
  1. 用 `git branch` 確認目前只有一條 `main` 時間線。
  2. 用 `git switch -c feat-lantern` 開啟並躍遷到平行時間線 `feat-lantern`。
  3. 修改 `lantern_rule.txt` 寫入 `城牆燈火：午夜後改為節能微光`，並 `git add lantern_rule.txt`、`git commit -m "測試夜間節能燈火"`。
  4. 用 `git switch main` 跳回主線，並用 `cat lantern_rule.txt` 親眼見證主線內容完好如初！

- **要用的指令（含咒語名）**：
  - `git branch`｜檢視時間線
  - `git switch -c <名稱>`｜開啟並躍遷平行時間線
  - `git switch main`｜返回主時間線

- **過關條件**：
  1. 存在分支 `feat-lantern`，且其最新 commit 的 `lantern_rule.txt` 包含 `節能微光`。
  2. `main` 分支的 `lantern_rule.txt` 仍維持原本的 `夜間全亮`（未被汙染）。
  3. 玩家已切換回 `main` 並讀取過 `lantern_rule.txt`。

- **3 層提示**：
  - **第 1 層（方向）**：先看分支清單，建立並切換到 `feat-lantern`，在那條線上改檔並 commit，最後切回 `main` 用 `cat` 檢查。
  - **第 2 層（指令）**：開新分支並切換是 `git switch -c feat-lantern`（或 `git checkout -b feat-lantern`）；切回主線是 `git switch main`。
  - **第 3 層（完整解答）**：
    ```bash
    git branch
    git switch -c feat-lantern
    echo "城牆燈火：午夜後改為節能微光" > lantern_rule.txt
    git add lantern_rule.txt
    git commit -m "測試夜間節能燈火"
    git switch main
    cat lantern_rule.txt
    ```

- **過關台詞**：
  - `cursor`：「超神奇對吧？在 `feat-lantern` 改好的新點子，切回 `main` 竟然瞬間恢復原狀——以後做新功能或實驗，一律先開一條分支就對了！」

---

### 關卡 `git-2-2`：時間線融合（`git merge` 與清理舊支線）

- **劇情開場**：
  1. `bran`：「回報史官！衛兵們昨晚試用 `feat-lantern` 的節能燈火法典，霧氣沒變濃還省了一半星油，國王批准正式併回 `main` 主線！」
  2. `cursor`：「把別條時間線的成果拉回現在站著的線，就要施放**時間線融合 `git merge`**！記得口訣：**先站到要『接收』的那條線（`main`），再唸 `git merge 來源分支`**！」
  3. `baldo`：「融合完成後，順手用 `git branch -d feat-lantern` 把功成身退的支線收好，史料桌才會保持清爽！」

- **初始場景檔案建議**（起點 `/srv/whitetower/chronicle`，`main` 與 `feat-lantern` 如上一關結尾，目前位於 `main`）：
  - `main`：停在舊版本 `夜間全亮`
  - `feat-lantern`：領先 `main` 1 筆 commit（可快轉合併 Fast-Forward）

- **任務目標清單**：
  1. 用 `git branch` 確認自己正站在 `main` 主線上（前面有 `*` 號）。
  2. 用 `git merge feat-lantern` 將節能燈火時間線融合進 `main`。
  3. 用 `cat lantern_rule.txt` 確認主線已經更新成節能微光。
  4. 用 `git branch -d feat-lantern` 刪除已融合完畢的舊分支。

- **要用的指令（含咒語名）**：
  - `git merge <分支>`｜時間線融合
  - `git branch -d <分支>`｜收束已完成支線

- **過關條件**：
  1. `main` 最新 commit 的 `lantern_rule.txt` 包含 `節能微光`。
  2. `feat-lantern` 分支已被刪除。

- **3 層提示**：
  - **第 1 層（方向）**：確認自己站在 `main`，把 `feat-lantern` 合併進來，確認檔案內容更新，再把舊分支刪掉。
  - **第 2 層（指令）**：依序輸入 `git branch`、`git merge feat-lantern`、`cat lantern_rule.txt`、`git branch -d feat-lantern`。
  - **第 3 層（完整解答）**：
    ```bash
    git branch
    git merge feat-lantern
    cat lantern_rule.txt
    git branch -d feat-lantern
    ```

- **過關台詞**：
  - `baldo`：「你看右邊的分支圖，`main` 指標順滑地往前一跳就接上去了（這叫 Fast-Forward 快轉合併）。那萬一兩條時間線『同時改了同一行』怎麼辦？下一關馬上遇得到！」

---

### 關卡 `git-2-3`：親手化解時間線衝突（Merge Conflict）

- **劇情開場**：
  1. `baldo`：「大事不好！主線 `main` 和支線 `feat-festival` 竟然**同時修改了 `banner.txt` 的同一行**——一邊寫『星光祭 19:00 開場』，一邊寫『星光祭 20:00 開場（附煙火）』！」
  2. `cursor`：「這時候執行 `git merge` 會跳出 **`CONFLICT`（時間線衝突）**！別怕，衝突不是壞掉了，只是時之書很有禮貌地問你：『這兩句打架了，請你決定最後要留哪一句？』」
  3. `cursor`：「用 `cat banner.txt` 會看到 `<<<<<<< HEAD`、`=======`、`>>>>>>> feat-festival` 三條標記線。只要把標記線清掉、寫入最終定案（`星光祭 19:30 開場（附煙火）`），再 `git add` 跟 `git commit` 就化解囉！」

- **初始場景檔案建議**（起點 `/srv/whitetower/chronicle`，位於 `main`）：
  - `main` 的 `banner.txt`：`星光祭 19:00 開場`
  - `feat-festival` 的 `banner.txt`：`星光祭 20:00 開場（附煙火）`

- **任務目標清單**：
  1. 用 `git merge feat-festival` 嘗試融合，觸發時間線衝突。
  2. 用 `cat banner.txt` 觀察時之書插進去的衝突標記符號。
  3. 把最終協調版寫回 `banner.txt`：`echo "星光祭 19:30 開場（附煙火）" > banner.txt`（確保裡面不再殘留 `<<<<<<<`、`=======`、`>>>>>>>`）。
  4. 用 `git add banner.txt` 與 `git commit -m "解決星光祭開場時間衝突"` 完成三方合併！

- **要用的指令（含咒語名）**：
  - `git merge`｜觸發並解決衝突
  - `<<<<<<<` / `=======` / `>>>>>>>`｜衝突標記
  - `git add` + `git commit`｜完成融合封存

- **過關條件**：
  1. 成功完成 `feat-festival` 併入 `main` 的合併 commit（具兩個 parent）。
  2. `banner.txt` 含有 `19:30` 與 `煙火`，且不含任何 `<<<<<<<`、`=======`、`>>>>>>>` 衝突標記（狀態型條件 `live: true`）。

- **3 層提示**：
  - **第 1 層（方向）**：先執行 `git merge feat-festival` 觸發衝突並用 `cat` 看看標記，再把乾淨的定案覆寫回 `banner.txt`，最後 `git add` 並 `git commit` 收尾。
  - **第 2 層（指令）**：合併衝突解決後的步驟跟平常封存一樣：`echo "星光祭 19:30 開場（附煙火）" > banner.txt`、`git add banner.txt`、`git commit -m "解決衝突"`。
  - **第 3 層（完整解答）**：
    ```bash
    git merge feat-festival
    cat banner.txt
    echo "星光祭 19:30 開場（附煙火）" > banner.txt
    git add banner.txt
    git commit -m "解決星光祭開場時間衝突"
    ```

- **過關台詞**：
  - `baldo`：「太穩健了！新手最怕的 Merge Conflict 被你輕鬆拆解——記住：衝突只是請你當裁判，把標記線清乾淨、`add`、`commit`，時間線就重歸平靜！」

---

### 關卡 `git-2-4`：緊急插播！把半成品收進時光行囊（`git stash`）

- **劇情開場**：
  1. `bran`：「緊急通報！你正在 `feat-new-map` 畫新地圖畫到一半（還沒寫完、不想隨便封存半成品），但 `main` 主線的城門通告寫錯字，必須立刻切回去改！」
  2. `cursor`：「工作桌上還有沒封存的半成品，硬切時間線很容易撞車！快唸**時光行囊 `git stash`**——它會把你改到一半的草稿咻一聲收進魔法行囊，讓桌面瞬間變乾淨！」
  3. `cursor`：「等你切回 `main` 修完通告並封存好，再跳回 `feat-new-map` 唸一聲 **`git stash pop`**，剛才寫到一半的草稿就原封不動拿出來繼續寫啦！」

- **初始場景檔案建議**（起點 `/srv/whitetower/chronicle`，位於 `feat-new-map` 分支）：
  - `map_draft.txt`（已有未封存修改）：`新礦坑草稿：第三層入口（寫到一半……）`
  - `main` 分支的 `gate_notice.txt`：`城門開放時間：06:00 - 22:00（誤植：請改為 23:00）`

- **任務目標清單**：
  1. 用 `git stash` 把 `feat-new-map` 上改到一半的 `map_draft.txt` 收進時光行囊。
  2. 用 `git switch main` 切回主線，修正 `gate_notice.txt` 為 `城門開放時間：06:00 - 23:00` 並 `git add`、`git commit -m "修正城門關閉時間"`。
  3. 用 `git switch feat-new-map` 回到原本的開發時間線，並用 `git stash pop` 把半成品草稿取回來！

- **要用的指令（含咒語名）**：
  - `git stash`｜收入時光行囊
  - `git stash pop`｜從時光行囊取出

- **過關條件**：
  1. `main` 最新 commit 的 `gate_notice.txt` 包含 `23:00`。
  2. 目前位於 `feat-new-map`，`stash` 佇列已彈出清空，且 `map_draft.txt` 恢復包含未封存草稿 `寫到一半`。

- **3 層提示**：
  - **第 1 層（方向）**：先用 `git stash` 收好草稿，切到 `main` 修好 `gate_notice.txt` 並 commit，再切回 `feat-new-map` 用 `git stash pop` 拿回草稿。
  - **第 2 層（指令）**：依序為 `git stash` → `git switch main` → 改檔並 `add`/`commit` → `git switch feat-new-map` → `git stash pop`。
  - **第 3 層（完整解答）**：
    ```bash
    git stash
    git switch main
    echo "城門開放時間：06:00 - 23:00" > gate_notice.txt
    git add gate_notice.txt
    git commit -m "修正城門關閉時間"
    git switch feat-new-map
    git stash pop
    ```

- **過關台詞**：
  - `cursor`：「收起草稿 → 救火 → 取回草稿無縫續寫！你已經完全駕馭平行時間線，榮登白塔『分支達人』！」

---

## 第 3 章：時光修補術——補救與密鑰危機救援（`git-3`｜進階）

> **本章核心指令**：`git restore`（含 `--staged`）、`git reset --soft` / `--hard`、`git revert`、金鑰誤封存（`.env`）的補救與密鑰輪換觀念。
> **起點目錄**：`/srv/whitetower/chronicle`（時光修補室）。

---

### 關卡 `git-3-1`：手滑改壞？抹去草稿與撤下封存台（`git restore`）

- **劇情開場**：
  1. `baldo`：「哎呀，貓咪剛剛踩過鍵盤！`edict.txt` 被亂打了一堆火星文，而且你不小心還把寫錯的 `draft_bad.txt` 擺上了封存台（還沒 commit）！」
  2. `cursor`：「還沒蓋火漆印（commit）的錯誤都超好救！想把工作桌上改壞的檔案還原成上次封存的模樣，唸**抹去草稿 `git restore <檔名>`**！」
  3. `cursor`：「如果想把不小心 `git add` 上封存台的檔案先『撤下來』但不刪掉檔案本身，就加上 `--staged`：`git restore --staged <檔名>`！」

- **初始場景檔案建議**（起點 `/srv/whitetower/chronicle`，位於 `main`）：
  - `edict.txt`（已追蹤，工作區被亂改為 `asdfghjkl 貓咪踩過`；上次封存版為 `雪蘭迪亞法典第一條：保持冷靜。`）
  - `draft_bad.txt`（已被 `git add` 放進暫存區）：`不小心加錯的測試筆記`

- **任務目標清單**：
  1. 用 `git status` 看清楚目前哪份改壞在工作區、哪份卡在封存台。
  2. 用 `git restore edict.txt` 把法典還原成貓咪還沒踩過的版本。
  3. 用 `git restore --staged draft_bad.txt` 把誤加的筆記從封存台撤回工作區。
  4. 用 `cat edict.txt` 與 `git status` 確認一切恢復整齊！

- **要用的指令（含咒語名）**：
  - `git restore <檔名>`｜抹去草稿（還原工作區）
  - `git restore --staged <檔名>`｜撤下封存台（取消暫存）

- **過關條件**：
  1. `edict.txt` 內容已還原為 `雪蘭迪亞法典第一條：保持冷靜。`。
  2. `draft_bad.txt` 不在暫存區（Index）中，但檔案仍存在於工作區。

- **3 層提示**：
  - **第 1 層（方向）**：先看狀態，把工作區改壞的 `edict.txt` 還原，再把暫存區的 `draft_bad.txt` 撤下來。
  - **第 2 層（指令）**：還原工作區用 `git restore edict.txt`；取消暫存用 `git restore --staged draft_bad.txt`。
  - **第 3 層（完整解答）**：
    ```bash
    git status
    git restore edict.txt
    git restore --staged draft_bad.txt
    cat edict.txt
    git status
    ```

- **過關台詞**：
  - `baldo`：「呼，一秒把貓掌印擦得乾乾淨淨！記住：`git restore` 救的是『還沒封存』的失誤——接下來我們來學已經封存下去怎麼倒帶！」

---

### 關卡 `git-3-2`：指針倒帶——`reset --soft` 與 `--hard`

- **劇情開場**：
  1. `baldo`：「這回你剛封存完一頁 commit（還沒推給任何人），才發現封存訊息寫錯了、而且少改了一行！這時候可以用**指針倒帶 `git reset`** 退回上一刻 `HEAD~1`。」
  2. `cursor`：`reset` 有兩種常用力道一定要分清楚：**`--soft`** 是溫柔倒帶，只把時間指針退回一格，**你寫好的檔案全都好好留在封存台**等你補改再封存！
  3. `cursor`：「**`--hard`** 則是強力抹除，不只指針退回去，**連工作區和封存台的改動都會一起清空**！這關我們先用安全的 `--soft` 重新整理剛剛那筆本機 commit！」

- **初始場景檔案建議**（起點 `/srv/whitetower/chronicle`，位於 `main`，有 2 筆 commit）：
  - 第 1 筆 commit：`建立王國藥典`（`herbs.txt` 含 `星露草`）
  - 第 2 筆 commit（最新 `HEAD`）：訊息打錯成 `asdf 亂寫`（`herbs.txt` 新增了 `藍螢花`，但漏掉 `月光露`）

- **任務目標清單**：
  1. 用 `git log --oneline` 觀察剛剛那筆訊息寫歪的 commit。
  2. 用 `git reset --soft HEAD~1` 溫柔倒帶回上一刻，同時保留 `herbs.txt` 的修改。
  3. 補上漏掉的藥草：`echo "月光露" >> herbs.txt`，再 `git add herbs.txt` 並用清楚的訊息 `git commit -m "新增藍螢花與月光露"` 重新封存！
  4. 用 `git log --oneline` 確認史冊變得乾淨俐落。

- **要用的指令（含咒語名）**：
  - `git reset --soft HEAD~1`｜溫柔指針倒帶
  - `HEAD~1`｜上一個時刻

- **過關條件**：
  1. 曾執行 `git reset --soft`。
  2. 最新 commit 訊息不再包含 `asdf`，且 `herbs.txt` 同時包含 `星露草`、`藍螢花`、`月光露`。
  3. 總 commit 數維持 2 筆（代表成功重寫該筆尚未推送的本機 commit）。

- **3 層提示**：
  - **第 1 層（方向）**：先看紀錄，用 `git reset --soft HEAD~1` 退回一格但不丟改動，把 `月光露` 補進 `herbs.txt`，再 `add` 並以正式訊息 `commit`。
  - **第 2 層（指令）**：`git reset --soft HEAD~1` → `echo "月光露" >> herbs.txt` → `git add herbs.txt` → `git commit -m "新增藍螢花與月光露"`。
  - **第 3 層（完整解答）**：
    ```bash
    git log --oneline
    git reset --soft HEAD~1
    echo "月光露" >> herbs.txt
    git add herbs.txt
    git commit -m "新增藍螢花與月光露"
    git log --oneline
    ```

- **過關台詞**：
  - `baldo`：「溫柔倒帶成功！切記一條鐵律：`git reset` 只適合用在**還沒推送給隊友的本機歷史**；要是歷史已經推上公用主線，就要用下一關的 `git revert`！」

---

### 關卡 `git-3-3`：團隊協作的安全倒轉——`git revert`

- **劇情開場**：
  1. `king`：「糟糕！昨天已經公布給全王國隊友的史冊裡，有一筆『把城門稅率改成 999%』的昏庸法條（最新這筆 `HEAD`），市民都在抗議啦！」
  2. `cursor`：「這筆紀錄已經推上公用主線，如果硬用 `reset` 偷改過去，其他隊友的時間線會全部撞爛！這時候一定要用**逆轉新頁 `git revert`**！」
  3. `baldo`：「`git revert HEAD` 不會撕掉舊史頁，而是會自動寫下**全新的一頁 commit**，專門把那一頁的改動精準抵銷回來——光明磊落又絕不害到隊友！」

- **初始場景檔案建議**（起點 `/srv/whitetower/chronicle`，模擬已推送的 `main`）：
  - 第 1 筆 commit：`正常稅率 5%`（`tax.txt`：`王國城門稅率：5%`）
  - 第 2 筆 commit（`HEAD`）：`誤改稅率為 999%`（`tax.txt`：`王國城門稅率：999%`）

- **任務目標清單**：
  1. 用 `git log --oneline` 與 `cat tax.txt` 確認錯誤稅率已經寫進公開歷史。
  2. 用 `git revert HEAD` 產生一筆新的「逆轉時刻」，把稅率安全恢復回 `5%`。
  3. 用 `cat tax.txt` 與 `git log --oneline` 確認稅率回到 `5%`，而且總共有 3 筆清楚留痕的歷史！

- **要用的指令（含咒語名）**：
  - `git revert HEAD`｜逆轉新頁（安全公開回溯）

- **過關條件**：
  1. 曾執行 `git revert`。
  2. 總 commit 數 ≥ 3（保留原歷史並新增逆轉 commit）。
  3. 最新 `tax.txt` 內容恢復包含 `5%`（且不含 `999%`）。

- **3 層提示**：
  - **第 1 層（方向）**：不要用 `reset`！直接對最新的錯誤 commit（`HEAD`）執行 `git revert`，再用 `cat` 和 `git log --oneline` 驗收。
  - **第 2 層（指令）**：輸入 `git revert HEAD`（或指定該筆 commit 的短雜湊值），再查看 `cat tax.txt` 與 `git log --oneline`。
  - **第 3 層（完整解答）**：
    ```bash
    git log --oneline
    cat tax.txt
    git revert HEAD
    cat tax.txt
    git log --oneline
    ```

- **過關台詞**：
  - `king`：「市民終於息怒了！記住這個黃金口訣：**本機私房草稿還沒推，可用 `reset`；推上公開分支大家共享，一律用 `revert`！**」

---

### 關卡 `git-3-4`：火燒白塔！搶救誤封存進時之書的王室密鑰

- **劇情開場**：
  1. `baldo`：「大、大、大事不妙！！剛才有位實習生忘了建 `.gitignore`，一招 `git add .` 把國王的機密袋 **`.env`** 給封存進最新一筆本機 commit 裡了——還好還沒 `git push` 上公開白塔！」
  2. `cursor`：「千萬記住：**單純用 `rm .env` 再多 commit 一次是沒用的！**因為舊的那一頁歷史裡，密鑰依然原封不動躺在那裡，誰翻 `git log` 都看得到！」
  3. `king`：「趁還沒推送前，立刻用 `git reset --soft HEAD~1` 退回那一刻、把 `.env` 撤下封存台、補寫 `.gitignore`，再重新封存！而且學徒要刻進腦海裡：**現實中如果密鑰已經推上公開 GitHub／GitLab，第一秒就必須直接去後台吊銷並更換新金鑰！**」

- **初始場景檔案建議**（起點 `/srv/whitetower/chronicle`，位於 `main`，尚未 push）：
  - 第 1 筆 commit：`初始化法典`（含 `edict.txt`）
  - 第 2 筆 commit（`HEAD`，犯錯時刻！）：不小心同時提交了 `guild_note.txt` 與 `.env`（`ROYAL_SECRET=demo-leaked-key-777`）

- **任務目標清單**：
  1. 用 `git log --oneline` 與 `git show --stat HEAD`（或 `git status`）確認 `.env` 確實誤進了最新 commit。
  2. 用 `git reset --soft HEAD~1` 退回這筆還沒推送的錯誤 commit。
  3. 用 `git restore --staged .env` 把 `.env` 從封存台撤下來（保留本機 `.env` 檔案不誤刪）。
  4. 建立隱匿清單 `echo ".env" > .gitignore`，把 `.gitignore` 與 `guild_note.txt` 重新 `git add` 並 `git commit -m "補上隱匿清單並安全封存公會筆記"`，確保所有歷史 commit 都不含 `.env`！

- **要用的指令（含咒語名）**：
  - `git reset --soft HEAD~1`｜退回未推的錯誤封存
  - `git restore --staged .env`｜將密鑰撤下封存台
  - `.gitignore`｜補上隱匿清單

- **過關條件**：
  1. 最新 commit 包含 `.gitignore` 與 `guild_note.txt`。
  2. **整個 Git 歷史中沒有任何一筆 commit 包含 `.env`**（狀態型條件 `live: true`）。
  3. 本機工作區仍保留 `.env`（代表正確撤出追蹤而非粗暴刪光本機設定）。

- **3 層提示**：
  - **第 1 層（方向）**：把還沒推送的錯誤 commit 溫柔倒帶回 `HEAD~1`，將 `.env` 撤出暫存區，寫好 `.gitignore` 忽略 `.env`，最後只把 `.gitignore` 和 `guild_note.txt` 重新 commit。
  - **第 2 層（指令）**：依序執行 `git reset --soft HEAD~1`、`git restore --staged .env`、`echo ".env" > .gitignore`、`git add .gitignore guild_note.txt`、`git commit -m "安全封存"`。
  - **第 3 層（完整解答）**：
    ```bash
    git log --oneline
    git reset --soft HEAD~1
    git restore --staged .env
    echo ".env" > .gitignore
    git add .gitignore guild_note.txt
    git commit -m "補上隱匿清單並安全封存公會筆記"
    ```

- **過關台詞**：
  - `king`：「干預及時，密鑰一滴都沒外流！你正式獲頒『救火隊長』稱號！（提醒：以後配合你在 UNIX 學過的 `ssh-keygen` 免密碼星橋推送到 GitHub／GitLab 前，永遠先打一次 `git status` 檢查有沒有密鑰混進去喔！）」

---

## 第 4 章：大史官秘技——專家時空操控（`git-4`｜專家）

> **本章核心指令**：`git rebase`、`git cherry-pick`、`git bisect`、`git reflog`。
> **起點目錄**：`/srv/whitetower/chronicle`（白塔頂層・秘史密室）。

---

### 關卡 `git-4-1`：讓時間線筆直如星軌——`git rebase`

- **劇情開場**：
  1. `baldo`：「你正在 `feat-star-clock` 分支寫星象鐘，但這段期間 `main` 又往前推了兩頁新歷史。如果直接 merge，史冊會多出一顆分岔菱形節點；想讓時間線整齊排成一條直線，就用**時間線重編 `git rebase`**！」
  2. `cursor`：「`git rebase main` 會把你這條分支的起點『整根搬家』，重新接到 `main` 最新那一頁的尾巴後面！注意右邊分支圖——原本歪歪的分岔瞬間拉成一條超美的直線！」
  3. `baldo`：「一樣記住安全守則：只對自己還沒推給隊友的私有分支施放 `rebase` 喔！」

- **初始場景檔案建議**（起點 `/srv/whitetower/chronicle`，目前位於 `feat-star-clock`）：
  - 共同祖先 `C1` → `main` 往前走了 `C2`（更新 `bell.txt`）與 `C3`（更新 `gate.txt`）
  - `feat-star-clock` 從 `C1` 分出走了 `F1`（新增 `star_clock.txt`，與 `main` 無衝突）

- **任務目標清單**：
  1. 用 `git log --oneline --all`（或觀察右側分支圖）確認 `feat-star-clock` 與 `main` 目前處於分岔狀態。
  2. 在 `feat-star-clock` 分支執行 `git rebase main`，把自己的進度整齊接到最新 `main` 之後。
  3. 用 `git log --oneline` 確認 `C2`、`C3` 都已經排在 `star_clock` 之前，整條時間線筆直無分岔！

- **要用的指令（含咒語名）**：
  - `git rebase main`｜時間線重編

- **過關條件**：
  1. 曾執行 `git rebase main`。
  2. `feat-star-clock` 目前直接以 `main` 的最新 commit 為祖先，且沒有產生 merge commit，並保有 `star_clock.txt`。

- **3 層提示**：
  - **第 1 層（方向）**：確認自己站在 `feat-star-clock` 分支，執行 `git rebase main` 把基底重接到最新主線，再看 `git log --oneline` 驗證。
  - **第 2 層（指令）**：依序輸入 `git log --oneline`、`git rebase main`、`git log --oneline`。
  - **第 3 層（完整解答）**：
    ```bash
    git log --oneline
    git rebase main
    git log --oneline
    ```

- **過關台詞**：
  - `baldo`：「簡直像尺畫出來一樣筆直！強迫症史官看了身心舒暢——以後提交 PR 前用 `rebase` 整理自己這條分支，團隊審查起來最舒服！」

---

### 關卡 `git-4-2`：星辰擷取——只摘取單一時刻（`git cherry-pick`）

- **劇情開場**：
  1. `bran`：「救命！另一條還沒寫完的實驗分支 `exp-magic` 上面有 3 筆 commit，其中只有中間那一筆 **`fix: 修復護城河漏水`** 急著立刻搬回 `main`，另外兩筆實驗咒語絕對不能帶過來！」
  2. `cursor`：「這時候不能 `merge` 整條線，要使出像摘星星一樣精準的**星辰擷取 `git cherry-pick <commit雜湊>`**！」
  3. `cursor`：「先用 `git log --oneline exp-magic` 查出那筆修漏水 commit 的短代碼，站在 `main` 上直接 `git cherry-pick <代碼>`，就能只把那一顆星辰摘進主線！」

- **初始場景檔案建議**（起點 `/srv/whitetower/chronicle`，目前位於 `main`）：
  - `exp-magic` 分支上有 3 筆新 commit：
    1. `實驗：把護城河染成紫色`（修改 `color.txt`，不該合併）
    2. `fix: 修復護城河漏水`（修改 `moat.txt` 為 `MOAT_STATUS=SEALED`，目標！）
    3. `實驗：在河裡放彩虹魚`（新增 `fish.txt`，不該合併）

- **任務目標清單**：
  1. 用 `git log --oneline exp-magic` 找出 `fix: 修復護城河漏水` 的 commit 短雜湊碼。
  2. 確認自己站在 `main` 分支，施放 `git cherry-pick <該筆雜湊碼>`。
  3. 用 `cat moat.txt` 與 `ls` 驗證：`moat.txt` 已變成 `SEALED`，而且 `fish.txt` 沒有被夾帶進來！

- **要用的指令（含咒語名）**：
  - `git log --oneline <分支>`｜查詢遠端支線時刻碼
  - `git cherry-pick <雜湊>`｜星辰擷取

- **過關條件**：
  1. 曾執行 `git cherry-pick`。
  2. `main` 分支的 `moat.txt` 包含 `SEALED`，且 `main` 不含 `fish.txt` 也未把 `color.txt` 改成紫色。

- **3 層提示**：
  - **第 1 層（方向）**：先看 `exp-magic` 的簡短紀錄找到修漏水那筆的雜湊碼，接著留在 `main` 執行 `git cherry-pick <雜湊碼>`。
  - **第 2 層（指令）**：先打 `git log --oneline exp-magic`，複製 `fix: 修復護城河漏水` 左邊那串短英數字（例如 `a1b2c3d`），再打 `git cherry-pick a1b2c3d`。
  - **第 3 層（完整解答）**：
    ```bash
    git log --oneline exp-magic
    # 假設該筆雜湊為 <HASH>，依畫面實際顯示代入
    git cherry-pick <HASH>
    cat moat.txt
    ```

- **過關台詞**：
  - `bran`：「精準摘下修漏水那一頁，完全沒把紫色河水跟彩虹魚帶進主線！`cherry-pick` 在線上緊急修補（Hotfix）時超級救命！」

---

### 關卡 `git-4-3`：二分追兇——三步揪出弄壞法陣的歷史頁（`git bisect`）

- **劇情開場**：
  1. `elin`：「慘了！白塔守護法陣 `shield.txt` 在第 1 頁歷史時還是正常的（`POWER=100`），但到了最新第 8 頁竟然壞掉了（`POWER=0`），中間足足 8 筆 commit，一頁一頁翻太慢了！」
  2. `cursor`：「資工系最強搜尋心法登場——**二分追兇 `git bisect`**！只要告訴時之書『最新這頁是壞的（`bad`）』、『最早那頁是好的（`good`）』，時之書就會直接跳到正中間那一頁給你驗貨！」
  3. `cursor`：「你只要看 `cat shield.txt` 回答 `git bisect good` 或 `git bisect bad`，每次砍掉一半候選人——就算有 1,000 筆歷史也只要 10 步就抓到真兇！抓完記得打 `git bisect reset` 回到原本位置喔！」

- **初始場景檔案建議**（起點 `/srv/whitetower/chronicle`，8 筆線性 commit `C1`～`C8`）：
  - `C1`～`C4`：`shield.txt` 為 `POWER=100`（正常）
  - `C5`（真兇 commit，訊息為 `調整法陣迴路參數`）：把 `shield.txt` 改壞成 `POWER=0`
  - `C6`～`C8`：延續 `POWER=0`（故障）

- **任務目標清單**：
  1. 用 `git log --oneline` 找到最早正常的那筆 commit（`C1` 的雜湊碼）。
  2. 啟動二分追兇：`git bisect start` → 標記目前壞掉 `git bisect bad` → 標記最早正常 `git bisect good <C1雜湊>`。
  3. 每次時之書自動跳到中間頁時，用 `cat shield.txt` 檢查是否為 `POWER=100`，依結果回報 `git bisect good` 或 `git bisect bad`，直到時之書宣布抓到第一個壞掉的 commit（`C5`）！
  4. 用 `git bisect reset` 結束追兇並回到 `main` 最新時刻。

- **要用的指令（含咒語名）**：
  - `git bisect start` / `bad` / `good`｜二分追兇
  - `git bisect reset`｜結束追兇歸位

- **過關條件**：
  1. 完成 `git bisect` 流程並成功定位出第一個壞掉的 commit（`C5`）。
  2. 執行過 `git bisect reset` 回到 `main`。

- **3 層提示**：
  - **第 1 層（方向）**：啟動 `bisect` 並標記頭尾好壞後，每次檢查 `cat shield.txt`：`POWER=100` 就打 `git bisect good`，`POWER=0` 就打 `git bisect bad`，直到系統報出真兇，最後 `git bisect reset`。
  - **第 2 層（指令）**：流程：`git bisect start` → `git bisect bad` → `git bisect good <最早commit>` → 反覆檢查 `cat shield.txt` 並輸入 `git bisect good/bad` → `git bisect reset`。
  - **第 3 層（完整解答）**：
    ```bash
    git log --oneline
    git bisect start
    git bisect bad
    git bisect good <C1_HASH>
    # 重複 2～3 次：看 cat shield.txt，100 輸 git bisect good，0 輸 git bisect bad
    cat shield.txt
    git bisect reset
    ```

- **過關台詞**：
  - `elin`：「三步就鎖定第 5 頁真兇！這就是二分搜尋演算法跟版本控制的夢幻聯動，以後大專案抓陳年 Bug 就靠它！」

---

### 關卡 `git-4-4`：時光殘影——用 `git reflog` 救回消失的時刻

- **劇情開場**：
  1. `baldo`：「天、天塌下來了！！剛剛大掃除時我不小心對 `main` 施放了 `git reset --hard HEAD~1`，結果把剛簽好的『王國和平條約（`peace_treaty.txt`）』整個從 `git log` 裡抹掉了！！」
  2. `cursor`：「史官先別哭！在時之書裡，只要曾經封存（commit）過的時刻，就算從主史冊消失，都還會留在隱藏的**時光殘影 `git reflog`** 裡！」
  3. `cursor`：「`git reflog` 忠實記下了 `HEAD` 每一次跳躍的足跡！快翻出被抹掉前那一刻的殘影代碼（例如 `HEAD@{1}` 或短雜湊），再用 `git reset --hard <殘影代碼>` 把和平條約從時空裂縫裡撈回來！」

- **初始場景檔案建議**（起點 `/srv/whitetower/chronicle`，已模擬剛被 `git reset --hard HEAD~1` 抹掉一筆 commit 的現場）：
  - `git log --oneline` 只看得到第 1 筆 `建立白塔史冊`（找不到 `peace_treaty.txt`）
  - `git reflog` 紀錄中保留著上一動之前的 commit：`封存王國和平條約`（內含 `peace_treaty.txt`：`雪蘭迪亞與霧語森林締結永久和平！`）

- **任務目標清單**：
  1. 先用 `git log --oneline` 與 `ls` 確認和平條約真的從表面史冊消失了。
  2. 施放時光殘影 `git reflog`，找出『封存王國和平條約』那一刻的殘影雜湊碼（或 `HEAD@{1}`）。
  3. 用 `git reset --hard <殘影代碼>` 把時間線撈回那一刻！
  4. 用 `cat peace_treaty.txt` 親眼見證失而復得的和平條約！

- **要用的指令（含咒語名）**：
  - `git reflog`｜時光殘影
  - `git reset --hard <殘影代碼>`｜撈回遺失時刻

- **過關條件**：
  1. 執行過 `git reflog`。
  2. `main` 的最新 commit 恢復包含 `peace_treaty.txt` 且內容含 `永久和平`。
  3. 讀取過 `peace_treaty.txt`。

- **3 層提示**：
  - **第 1 層（方向）**：用 `git reflog` 翻出 `reset` 之前的那筆 commit 代碼，再對那個代碼執行 `git reset --hard`，最後用 `cat` 確認條約回來了。
  - **第 2 層（指令）**：先打 `git reflog`，找到旁邊寫著 `封存王國和平條約` 的那一行代碼（像是 `HEAD@{1}` 或它的 7 碼雜湊），輸入 `git reset --hard <代碼>`，接著 `cat peace_treaty.txt`。
  - **第 3 層（完整解答）**：
    ```bash
    git log --oneline
    git reflog
    git reset --hard HEAD@{1}
    cat peace_treaty.txt
    ```

- **過關台詞**：
  - `baldo`：「和平條約失而復得！記住這句讓全天下開發者安心的話：**只要 commit 過，在 `reflog` 面前幾乎沒有真正救不回來的歷史！**恭喜你通關白塔城堡全部試煉，榮獲『**Git 宗師**』稱號！」


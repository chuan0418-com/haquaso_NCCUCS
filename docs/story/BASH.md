# Bash 路線劇本：星符學院・卷軸課

> 路線特色：在**星符學院（`/opt/staracademy`）**向大魔導師艾琳學習「卷軸魔法」。單行指令就像唸一次就散的咒語，而 Bash 讓你把符文變數、條件結界、迴圈詠唱和自創咒語寫進卷軸，讓符文石板替你自動跑完枯燥工作。
> 全路線規劃：共 4 章 15 關（完整版，含 YAML 法陣設定檔與 Git 備份 Dotfiles 一鍵還原綜合關）。

---

## 第 1 章：符文匣與魔法引號（`bash-1`｜新手）

> **本章核心指令與語法**：變數賦值（`NAME=val`）、展開（`$NAME`）、單引號 `'...'` 與雙引號 `"..."`、結束狀態 `$?`、條件連鎖 `&&` 與 `||`、指令替換 `$(...)`、整數算術 `$((...))`。
> **建議介面設定**：開啟右側「變數盒子」面板（`vars: true`），讓玩家即時看見自己存入的符文變數。

---

### 關卡 `bash-1-1`：第一個符文匣

- **劇情開場**：
  1. `elin`：「歡迎來到星符學院！我是院長艾琳。每次開門都要把一樣的咒語材料重打一遍，不覺得手很酸嗎？」
  2. `cursor`：「這就是**變數（符文匣）**派上用場的時候！打 `POTION=星露水`，石板就會變出一個貼著 `POTION` 標籤的魔法盒子，把『星露水』裝進去。」
  3. `elin`：「想拿出來用時，在標籤前面加上魔力記號 `$`，寫成 `$POTION` 就行。切記：**等號兩邊絕對不能加空白**，否則石板會以為你在唸別的咒語！」

- **初始場景檔案建議**（起點 `/opt/staracademy/workshop`）：
  - `/opt/staracademy/workshop/syllabus.txt`：`星符學院第一課：變數賦值不要留空白，例如 ITEM=星塵。`

- **任務目標清單**：
  1. 建立變數 `HERO`，填入你的學徒稱號（不含空白，例如 `HERO=見習法師`）。
  2. 建立變數 `SPELL=火球術`。
  3. 用 `echo "$HERO 施放了 $SPELL"` 喚出兩個符文匣裡的內容。

- **要用的指令（含咒語名）**：
  - `NAME=value`｜符文匣
  - `$NAME`｜喚符
  - `echo`｜回聲術

- **過關條件**：
  1. Shell 變數 `HERO` 已設定且非空。
  2. Shell 變數 `SPELL` 的值為 `火球術`。
  3. 執行過 `echo` 且同時展開 `HERO` 與 `SPELL`。

- **3 層提示**：
  - **第 1 層（方向）**：先分別替 `HERO` 和 `SPELL` 裝入文字（等號旁不要空一格），再用 `echo` 配 `$` 把它們唸出來。
  - **第 2 層（指令）**：寫法是 `HERO=名字`、`SPELL=火球術`，然後用 `echo "$HERO 施放了 $SPELL"`。
  - **第 3 層（完整解答）**：
    ```bash
    HERO=見習法師
    SPELL=火球術
    echo "$HERO 施放了 $SPELL"
    ```

- **過關台詞**：
  - `elin`：「很好！看右邊的符文匣亮起來了嗎？裝進去的材料可以重複用一百次，想換材料也只要改盒子裡的值，不用把整張卷軸重寫！」

---

### 關卡 `bash-1-2`：凍結引號與活字引號

- **劇情開場**：
  1. `elin`：「剛剛有位新生想把 `星露草 3 束` 裝進盒子，結果忘了加引號，石板把後面的『3』當成了未知咒語直接當機。」
  2. `cursor`：「只要文字裡面有空白，就要用引號把它包成一體！但**單引號 `'...'`** 和**雙引號 `"..."`** 個性完全不同喔。」
  3. `elin`：「單引號是**凍結引號**，裡面的 `$` 會被凍住、照字面印出來；雙引號是**活字引號**，裡面的 `$符文` 照樣能變身展開！試著做兩張不同效果的標籤吧。」

- **初始場景檔案建議**（起點 `/opt/staracademy/workshop`）：
  - `/opt/staracademy/workshop/label_sample.txt`：`活字標籤要印出真實價格；教學招牌要印出字面上的 $PRICE 給新生看。`

- **任務目標清單**：
  1. 設好含有空白的變數：`ITEM="月光藥水"` 與 `PRICE=50`。
  2. 用**雙引號**將活字結果寫進招牌：`echo "$ITEM 每瓶 $PRICE 枚星塵幣" > shop_sign.txt`。
  3. 用**單引號**保留字面符號寫進教學筆記：`echo '價格變數寫法是 $PRICE' > note.txt`。
  4. 用 `cat shop_sign.txt` 與 `cat note.txt` 比較兩者差異。

- **要用的指令（含咒語名）**：
  - `"..."`｜活字引號
  - `'...'`｜凍結引號
  - `echo` / `>`｜回聲術／封寫術

- **過關條件**：
  1. 變數 `ITEM` 為 `月光藥水`、`PRICE` 為 `50`。
  2. `shop_sign.txt` 內容包含 `月光藥水` 與 `50`（且不含字面 `$PRICE`）。
  3. `note.txt` 內容包含字面的 `$PRICE`。
  4. 讀過 `shop_sign.txt` 與 `note.txt`。

- **3 層提示**：
  - **第 1 層（方向）**：先設定 `ITEM` 和 `PRICE`；想讓變數展開就用雙引號，想把 `$PRICE` 原封不動印出來就用單引號。
  - **第 2 層（指令）**：`ITEM="月光藥水"`、`PRICE=50`，接著分別用 `echo "..." > shop_sign.txt` 和 `echo '...' > note.txt`，再用 `cat` 檢查。
  - **第 3 層（完整解答）**：
    ```bash
    ITEM="月光藥水"
    PRICE=50
    echo "$ITEM 每瓶 $PRICE 枚星塵幣" > shop_sign.txt
    echo '價格變數寫法是 $PRICE' > note.txt
    cat shop_sign.txt
    cat note.txt
    ```

- **過關台詞**：
  - `cursor`：「差別一眼就看懂對吧？記住口訣：**雙引號會展開 `$`，單引號全部凍成純文字**。以後寫卷軸遇到怪結果，九成都是引號選錯了！」

---

### 關卡 `bash-1-3`：施法成敗的暗號（`$?`、`&&`、`||`）

- **劇情開場**：
  1. `elin`：「學院的自動配藥機昨天炸了——因為上一步找藥材明明失敗了，它還傻傻接著點火！」
  2. `cursor`：「每唸完一道咒語，石板都會偷偷記下一個結束狀態暗號 **`$?`**：`0` 代表完美成功，**不是 `0`** 就代表失敗！」
  3. `elin`：「把這個暗號串起來就有兩條神奇魔鍊：**順承鍊 `&&`**（前面成功，才做後面）與**備援鍊 `||`**（前面失敗，才啟動補救）。來修復配藥流程吧！」

- **初始場景檔案建議**（起點 `/opt/staracademy/workshop`）：
  - `/opt/staracademy/workshop/pantry/crystal.txt`：`魔力水晶 4 顆`
  - （故意**沒有** `pantry/phoenix_ash.txt`，用來測試失敗備援）

- **任務目標清單**：
  1. 用 `cat pantry/crystal.txt` 讀取存在的材料，接著立刻輸入 `echo $?` 看看成功的暗號（應為 `0`）。
  2. 用 `cat pantry/phoenix_ash.txt` 試著找缺少的鳳凰灰，再立刻輸入 `echo $?` 看看失敗的暗號（非 `0`）。
  3. 用順承鍊 `cd pantry && echo "材料庫開門成功"`：確定進得了倉庫才回報。
  4. 用備援鍊 `cat phoenix_ash.txt || echo "鳳凰灰" >> missing.txt`：找不到鳳凰灰，就自動記進缺料清單。

- **要用的指令（含咒語名）**：
  - `$?`｜施法回報
  - `&&`｜順承鍊
  - `||`｜備援鍊

- **過關條件**：
  1. 曾展開 `$?` 並得到 `'0'`。
  2. 曾展開 `$?` 並得到非 `'0'` 值。
  3. 指令包含 `&&` 且成功進入 `/opt/staracademy/workshop/pantry`。
  4. 指令包含 `||` 且檔案 `missing.txt` 內容包含 `鳳凰灰`。

- **3 層提示**：
  - **第 1 層（方向）**：先讀一個存在的檔案看 `$?`，再讀一個不存在的檔案看 `$?`；接著分別練習「成功才做 `&&`」與「失敗才補救 `||`」。
  - **第 2 層（指令）**：`$?` 只記得剛剛那一行，所以每次 `cat` 後要立刻打 `echo $?`。後面兩題把兩個指令分別用 `&&` 和 `||` 接起來。
  - **第 3 層（完整解答）**：
    ```bash
    cat pantry/crystal.txt
    echo $?
    cat pantry/phoenix_ash.txt
    echo $?
    cd pantry && echo "材料庫開門成功"
    cat phoenix_ash.txt || echo "鳳凰灰" >> missing.txt
    ```

- **過關台詞**：
  - `elin`：「太俐落了！`0` 成功、非 `0` 失敗，這是整個 UNIX 與 Bash 世界共通的暗號。下一章學 `if` 條件結界時，背後靠的也是這個機制！」

---

### 關卡 `bash-1-4`：星算術——自動清點藥劑庫存

- **劇情開場**：
  1. `elin`：「今晚學院要舉辦星光祭，倉庫的訂單卷軸 `orders.txt` 一行記著一瓶預訂藥水。用眼睛一筆一筆數，數到天亮都算不完！」
  2. `cursor`：「快祭出**擷果術 `$(指令)`**！它會先把括號裡的咒語跑完，再把結果直接塞進變數裡，比如 `COUNT=$(grep 月光藥水 orders.txt | wc -l)`。」
  3. `cursor`：「再搭配**星算術 `$((算式))`** 就能直接算整數，像是 `$((COUNT * 50))`——在兩層括號裡面，變數前面的 `$` 還能省掉呢！」

- **初始場景檔案建議**（起點 `/opt/staracademy/workshop`）：
  - `/opt/staracademy/workshop/orders.txt`（共 10 行，其中 6 行是 `月光藥水`，4 行是其他藥水）：
    ```text
    月光藥水
    星露草茶
    月光藥水
    月光藥水
    微風糖漿
    月光藥水
    星露草茶
    月光藥水
    微風糖漿
    月光藥水
    ```

- **任務目標清單**：
  1. 用 `cat orders.txt` 看看星光祭的預訂單。
  2. 用 `COUNT=$(grep 月光藥水 orders.txt | wc -l)` 把月光藥水的瓶數存進 `COUNT`。
  3. 用 `echo $((COUNT * 50))` 算出這批月光藥水總共需要多少枚星塵幣（每瓶 50 枚）。
  4. 把結果寫進日報：`echo "今日預訂 $COUNT 瓶月光藥水，共 $((COUNT * 50)) 枚星塵幣" > daily_report.txt`。

- **要用的指令（含咒語名）**：
  - `$(指令)`｜擷果術
  - `$((算式))`｜星算術
  - `grep ... | wc -l`｜尋跡＋點數連鎖

- **過關條件**：
  1. 讀取過 `orders.txt`。
  2. 變數 `COUNT` 去除空白後等於 `'6'`。
  3. 曾執行整數算術展開計算 `COUNT * 50`。
  4. `daily_report.txt` 存在且內容包含 `6` 與 `300`。

- **3 層提示**：
  - **第 1 層（方向）**：先看訂單，再用 `grep` 搭配 `wc -l` 算出有幾瓶月光藥水並用 `$(...)` 裝進 `COUNT`，最後用 `$((...))` 乘上單價 50 寫入日報。
  - **第 2 層（指令）**：設變數用 `COUNT=$(grep 月光藥水 orders.txt | wc -l)`；算總價用 `echo $((COUNT * 50))`；寫報告記得用雙引號包住整句話再 `> daily_report.txt`。
  - **第 3 層（完整解答）**：
    ```bash
    cat orders.txt
    COUNT=$(grep 月光藥水 orders.txt | wc -l)
    echo $((COUNT * 50))
    echo "今日預訂 $COUNT 瓶月光藥水，共 $((COUNT * 50)) 枚星塵幣" > daily_report.txt
    ```

- **過關台詞**：
  - `elin`：「三百枚星塵幣，分毫不差！把指令結果存進變數、再自己算完寫成報告——恭喜你跨出『自動化』的第一步。下一章，我們來學習讓卷軸自己做判斷與重複詠唱！」

---

---

## 第 2 章：條件結界與迴圈詠唱（`bash-2`｜入門）

> **本章核心語法**：`if` / `elif` / `else` / `fi`、`test` / `[ ... ]`（`-f`、`-d`、`-gt`、`-eq`）、`for ... in ...; do ... done`、`while ...; do ... done`。
> **起點目錄**：`/opt/staracademy/courtyard`（星符學院・結界操場）。

---

### 關卡 `bash-2-1`：第一道條件結界（`if` 與檔案檢查）

- **劇情開場**：
  1. `elin`：「學徒，光用 `&&` 和 `||` 只能串簡短動作；碰到比較長的判斷邏輯，就要築起真正的**條件結界 `if ... then ... else ... fi`**！」
  2. `cursor`：「中括號 `[ -f 檔名 ]`（其實就是 `test` 指令的簡寫）可以檢查某份卷軸存不存在！記得中括號的**裡面左右兩側都要留一個空白**喔，沒留空白石板會唸不出來。」
  3. `elin`：「收尾記號也很可愛——把 `if` 倒過來寫成 **`fi`**！先來判斷門票 `pass.txt` 在不在，決定要放行還是補發吧。」

- **初始場景檔案建議**（起點 `/opt/staracademy/courtyard`）：
  - `/opt/staracademy/courtyard/pass.txt`：`星符學院操場通行證 #108`
  - （沒有 `vip_pass.txt`）

- **任務目標清單**：
  1. 用 `[ -f pass.txt ] && echo "找到通行證"` 先單獨測試檔案存在檢查。
  2. 寫一道完整的 `if` 結界判斷 `pass.txt` 是否存在，存在就印出 `歡迎入場`，否則印出 `請先補辦`。
  3. 再用 `if` 判斷不存在的 `vip_pass.txt`，讓結界走進 `else` 分支並把 `無貴賓證` 寫進 `check_result.txt`。

- **要用的指令（含咒語名）**：
  - `if ... then ... else ... fi`｜條件結界
  - `[ -f 檔名 ]` / `test -f`｜檔案存在檢測

- **過關條件**：
  1. 曾使用 `if` 與 `[ -f ... ]` 檢查 `pass.txt`。
  2. 曾使用 `if ... else ... fi` 檢查 `vip_pass.txt`，且 `check_result.txt` 內容包含 `無貴賓證`。

- **3 層提示**：
  - **第 1 層（方向）**：用 `[ -f 檔名 ]` 測試檔案存在，寫在 `if` 與 `then` 之間，兩種結果分別放 `then` 和 `else`，最後以 `fi` 結尾。
  - **第 2 層（指令）**：單行寫法可以用分號隔開：`if [ -f 檔名 ]; then 指令1; else 指令2; fi`。別忘了 `[` 後面和 `]` 前面都要空一格！
  - **第 3 層（完整解答）**：
    ```bash
    [ -f pass.txt ] && echo "找到通行證"
    if [ -f pass.txt ]; then echo "歡迎入場"; else echo "請先補辦"; fi
    if [ -f vip_pass.txt ]; then echo "貴賓入場" > check_result.txt; else echo "無貴賓證" > check_result.txt; fi
    ```

- **過關台詞**：
  - `elin`：「穩穩當當！記住兩件新手最常忘的事：`[ ]` 裡面兩側留空白、結尾用 `fi` 關門，條件結界永遠不會漏氣！」

---

### 關卡 `bash-2-2`：多重結界與魔力分級（`elif` 與數值比較）

- **劇情開場**：
  1. `elin`：「操場上的魔力水晶有三種狀態：魔力大於等於 80 是『充沛』、50 到 79 是『普通』、低於 50 就要喊『警報』！」
  2. `cursor`：「超過兩種情況時，在 `if` 和 `else` 中間加上 **`elif`**（else if 的縮寫）就能一路分流下去！」
  3. `cursor`：「小心小陷阱：在 `[ ]` 裡比較數字大小**不能用 `>` 或 `<`**（那會變成導向寫檔！），要用英文縮寫：**`-ge`（大於等於）、`-gt`（大於）、`-lt`（小於）、`-eq`（等於）**！」

- **初始場景檔案建議**（起點 `/opt/staracademy/courtyard`）：
  - `/opt/staracademy/courtyard/mana_rules.txt`：`>=80: 充沛 | >=50: 普通 | <50: 警報`

- **任務目標清單**：
  1. 設定變數 `MANA=35`。
  2. 寫一道包含 `if`、`elif`、`else` 的多重結界，依 `MANA` 數值把對應等級寫進 `mana_status.txt`（當 `MANA=35` 時應寫入 `警報`）。
  3. 把 `MANA` 改設為 `90`，再跑一次同樣的多重結界，讓 `mana_status.txt` 更新成 `充沛`。

- **要用的指令（含咒語名）**：
  - `if` / `elif` / `else` / `fi`｜多重條件結界
  - `-ge` / `-lt` / `-eq`｜數值比較符

- **過關條件**：
  1. 曾以 `MANA=35` 觸發 `else` 分支（寫出 `警報`）。
  2. 曾以 `MANA=90` 觸發 `if` 分支（寫出 `充沛`），且最終 `mana_status.txt` 包含 `充沛`。

- **3 層提示**：
  - **第 1 層（方向）**：先設 `MANA=35`，用 `-ge 80` 和 `-ge 50` 搭配 `if / elif / else` 把狀態寫進 `mana_status.txt`，再把 `MANA` 改成 `90` 重跑一次。
  - **第 2 層（指令）**：格式：`if [ $MANA -ge 80 ]; then echo "充沛" > mana_status.txt; elif [ $MANA -ge 50 ]; then echo "普通" > mana_status.txt; else echo "警報" > mana_status.txt; fi`。
  - **第 3 層（完整解答）**：
    ```bash
    MANA=35
    if [ $MANA -ge 80 ]; then echo "充沛" > mana_status.txt; elif [ $MANA -ge 50 ]; then echo "普通" > mana_status.txt; else echo "警報" > mana_status.txt; fi
    MANA=90
    if [ $MANA -ge 80 ]; then echo "充沛" > mana_status.txt; elif [ $MANA -ge 50 ]; then echo "普通" > mana_status.txt; else echo "警報" > mana_status.txt; fi
    ```

- **過關台詞**：
  - `cursor`：「完美分級！以後只要看到 `-gt`（greater than）、`-ge`（greater or equal）、`-lt`（less than），馬上就知道是在比數字啦！」

---

### 關卡 `bash-2-3`：批次蓋印——`for` 迴圈詠唱

- **劇情開場**：
  1. `elin`：「操場桌上堆了五份待審核的魔導論文 `.scroll`，每一份尾巴都要補蓋一行『已通過星符檢核』——別告訴我你想手動 `echo >>` 五次！」
  2. `cursor`：「這時候就唸**迴圈詠唱 `for`**！`for f in *.scroll; do ... done` 會自動把每份 `.scroll` 檔名輪流裝進變數 `f` 裡，對全部檔案各施法一次！」
  3. `elin`：「就算桌上明天變成五百份卷軸，這一行 `for` 迴圈也能一秒蓋完所有印章！」

- **初始場景檔案建議**（起點 `/opt/staracademy/courtyard/essays`）：
  - `fire.scroll`：`火焰咒語基礎筆記`
  - `wind.scroll`：`微風漂浮術研究`
  - `water.scroll`：`清泉淨化法陣`
  - `earth.scroll`：`岩石護盾初探`
  - `star.scroll`：`星光定位原理`

- **任務目標清單**：
  1. 用 `ls` 確認五份 `.scroll` 論文都在桌上。
  2. 用 `for f in *.scroll; do echo "【已通過星符檢核】" >> "$f"; done` 一口氣替全部五份論文蓋章。
  3. 用 `cat star.scroll`（或 `grep 已通過 *.scroll`）驗證每一份尾巴都蓋上印章了。

- **要用的指令（含咒語名）**：
  - `for ... in ...; do ... done`｜迴圈詠唱
  - `*.scroll`｜萬用字元批次匹配

- **過關條件**：
  1. 曾執行 `for` 迴圈語法。
  2. 五份 `.scroll` 檔案的內容皆保留原本首行，且末尾都新增了 `已通過星符檢核`。

- **3 層提示**：
  - **第 1 層（方向）**：用 `for` 搭配 `*.scroll` 走過每個檔案，在 `do ... done` 裡面用 `echo ... >> "$f"` 把核可文字續寫進去。
  - **第 2 層（指令）**：別用單箭頭 `>` 不然會把論文原文蓋掉喔！要寫 `for f in *.scroll; do echo "【已通過星符檢核】" >> "$f"; done`。
  - **第 3 層（完整解答）**：
    ```bash
    ls
    for f in *.scroll; do echo "【已通過星符檢核】" >> "$f"; done
    grep 已通過 *.scroll
    ```

- **過關台詞**：
  - `elin`：「唰唰唰五份一次蓋完！這就是為什麼大魔導師從來不加班——重複的事全交給 `for` 迴圈！」

---

### 關卡 `bash-2-4`：倒數點火與逐行檢視——`while` 守望詠唱

- **劇情開場**：
  1. `elin`：「`for` 適合『已知清單有幾個』；但如果只知道『某個條件還成立時就繼續跑』，就要用**守望詠唱 `while`**！」
  2. `cursor`：「比如點亮星光塔需要從 3 倒數到 1：`while [ $N -gt 0 ]; do ... N=$((N - 1)); done`——千萬記得在迴圈裡把 `N` 減一，不然就會變成永遠停不下來的無窮迴圈喔！」
  3. `elin`：「倒數完點火後，也順便試試 `while read` 逐行讀完點名清單吧！」

- **初始場景檔案建議**（起點 `/opt/staracademy/courtyard`）：
  - `/opt/staracademy/courtyard/mancers.txt`：
    ```text
    學徒小澄
    學徒小楓
    學徒小嵐
    ```

- **任務目標清單**：
  1. 設定 `N=3`，寫一段 `while [ $N -gt 0 ]` 迴圈把 `3`、`2`、`1` 依序寫入 `countdown.txt`，每次減 1。
  2. 用 `echo "點火成功！" >> countdown.txt` 標記完成倒數。
  3. 用 `while read name; do echo "報到：$name"; done < mancers.txt` 逐行點名所有法師。

- **要用的指令（含咒語名）**：
  - `while ...; do ... done`｜守望詠唱
  - `while read`｜逐行詠讀迴圈

- **過關條件**：
  1. 曾使用 `while` 迴圈並遞減變數 `N` 至 `0`。
  2. `countdown.txt` 依序包含 `3`、`2`、`1` 與 `點火成功`。
  3. 曾執行 `while read` 讀取 `mancers.txt`。

- **3 層提示**：
  - **第 1 層（方向）**：先設 `N=3`，在 `while [ $N -gt 0 ]` 裡印出 `$N` 並續寫進 `countdown.txt`，同時把 `N` 設成 `$((N - 1))`；接著用 `while read name` 從 `< mancers.txt` 逐行讀出。
  - **第 2 層（指令）**：倒數迴圈：`N=3; while [ $N -gt 0 ]; do echo $N >> countdown.txt; N=$((N - 1)); done`；逐行讀取：`while read name; do echo "報到：$name"; done < mancers.txt`。
  - **第 3 層（完整解答）**：
    ```bash
    N=3
    while [ $N -gt 0 ]; do echo $N >> countdown.txt; N=$((N - 1)); done
    echo "點火成功！" >> countdown.txt
    while read name; do echo "報到：$name"; done < mancers.txt
    ```

- **過關台詞**：
  - `cursor`：「3、2、1、點火成功！你已經完整掌握流程控制的四大法寶：`if`、`elif`、`for`、`while`。下一章，我們要把零散的咒語正式封裝成你自己的『魔法卷軸（`.sh`）』！」

---

## 第 3 章：自創咒語與封印卷軸（`bash-3`｜進階）

> **本章核心語法**：函式定義 `name() { ... }`、位置參數 `$1` `$2` `$#`、`.sh` 腳本檔案、`#!/bin/bash`（Shebang）、`chmod +x`、`./script.sh`、`exit`。
> **起點目錄**：`/opt/staracademy/scrollroom`（卷軸銘刻室）。

---

### 關卡 `bash-3-1`：發明你的第一道自創咒語（函式與 `$1`）

- **劇情開場**：
  1. `elin`：「如果同一段檢查咒語要在不同地方反覆呼叫，只是每次換不同藥草名稱，那我們就把它打包成一道**自創咒語（函式 Function）**！」
  2. `cursor`：「寫法超直覺：`bless() { echo "✨ 賜福給 $1（等級 $2）"; }`！裡面那個 **`$1`** 就是你傳進來的第一個材料、**`$2`** 是第二個材料，而 **`$#`** 會告訴你一共傳了幾個材料！」
  3. `elin`：「來替學院設計一道 `brew` 配藥函式，傳進『藥水名稱』跟『數量』就能自動產出配方標語！」

- **初始場景檔案建議**（起點 `/opt/staracademy/scrollroom`）：
  - `/opt/staracademy/scrollroom/func_guide.txt`：`函式範例：greet() { echo "早安，$1！"; }`

- **任務目標清單**：
  1. 定義函式 `brew`，印出 `正在調配 $2 瓶 $1`（例如 `brew() { echo "正在調配 $2 瓶 $1"; }`）。
  2. 呼叫 `brew 月光藥水 3`，驗證它會自動把參數帶進正確位置。
  3. 再呼叫 `brew 星露草茶 5 > brew_log.txt`，把結果存進紀錄檔。

- **要用的指令（含咒語名）**：
  - `func() { ... }`｜自創咒語（函式）
  - `$1` / `$2`｜傳入材料（位置參數）

- **過關條件**：
  1. 已定義函式 `brew`。
  2. 曾以兩個參數呼叫 `brew`。
  3. `brew_log.txt` 內容包含 `5` 與 `星露草茶`。

- **3 層提示**：
  - **第 1 層（方向）**：先定義名叫 `brew` 的函式，裡面用 `$1` 表示藥水名稱、`$2` 表示數量，接著分別用兩組不同參數呼叫它，第二次導向寫入 `brew_log.txt`。
  - **第 2 層（指令）**：注意花括號內側要留空白、最後一行要加分號：`brew() { echo "正在調配 $2 瓶 $1"; }`。
  - **第 3 層（完整解答）**：
    ```bash
    brew() { echo "正在調配 $2 瓶 $1"; }
    brew 月光藥水 3
    brew 星露草茶 5 > brew_log.txt
    ```

- **過關台詞**：
  - `elin`：「太俐落了！以後長長的腳本只要拆成幾個語意清楚的函式，讀起來就像看食譜一樣輕鬆！」

---

### 關卡 `bash-3-2`：封裝你的第一份 `.sh` 卷軸（`#!/bin/bash`、`chmod +x`、`./`）

- **劇情開場**：
  1. `elin`：「在終端機直接打的函式，一關掉視窗就散了。想讓咒語永久保存、還能隨時一鍵施放，就要寫進 **`.sh` 魔法卷軸**！」
  2. `cursor`：「每份正規卷軸的第一行都要刻上啟動印 **`#!/bin/bash`**（叫 Shebang），告訴王國『請用 Bash 來詠讀我』！」
  3. `cursor`：「寫好卷軸後別忘了兩步：先用解封術 **`chmod +x`** 賦予它執行權限，再用 **`./卷軸名.sh`** 正式啟動它！（前面加 `./` 是告訴石板：執行『現在這個資料夾』裡的卷軸。）」

- **初始場景檔案建議**（起點 `/opt/staracademy/scrollroom`）：
  - `/opt/staracademy/scrollroom/`（空白工作台）

- **任務目標清單**：
  1. 建立卷軸 `summon.sh`，內容如下（用 `cat << 'EOF' > summon.sh` 或 `echo` 寫入）：
     - 第一行：`#!/bin/bash`
     - 第二行：`echo "歡迎 $1 踏入星符學院！"`
  2. 用 `chmod +x summon.sh` 解開執行封印。
  3. 用 `./summon.sh 游標` 執行這份卷軸，並把 `./summon.sh 冒險者 > welcome.txt` 存起來。

- **要用的指令（含咒語名）**：
  - `#!/bin/bash`｜卷軸啟動印（Shebang）
  - `chmod +x`｜啟用印（賦予執行權限）
  - `./script.sh <參數>`｜啟動卷軸

- **過關條件**：
  1. `summon.sh` 存在、第一行為 `#!/bin/bash`、使用到 `$1` 且擁有執行權限（`x`）。
  2. 曾以 `./summon.sh` 執行。
  3. `welcome.txt` 內容包含 `歡迎 冒險者 踏入星符學院`。

- **3 層提示**：
  - **第 1 層（方向）**：把 `#!/bin/bash` 和 `echo "歡迎 $1 踏入星符學院！"` 寫進 `summon.sh`，加上執行權限 `chmod +x`，再用 `./summon.sh` 帶入名字執行。
  - **第 2 層（指令）**：寫檔案時記得用單引號包住 `echo` 或 `'EOF'`，以免 `$1` 在寫檔當下就先被展開變成空的！
  - **第 3 層（完整解答）**：
    ```bash
    cat << 'EOF' > summon.sh
    #!/bin/bash
    echo "歡迎 $1 踏入星符學院！"
    EOF
    chmod +x summon.sh
    ./summon.sh 游標
    ./summon.sh 冒險者 > welcome.txt
    ```

- **過關台詞**：
  - `elin`：「恭喜誕生你的第一支可執行 Bash 腳本！從此刻起，你不再只是打指令的使用者，而是會打造工具的『卷軸工匠』！」

---

### 關卡 `bash-3-3`：有禮貌的錯誤回報（防呆檢查與 `exit` 狀態碼）

- **劇情開場**：
  1. `elin`：「剛剛有位新生呼叫 `./summon.sh` 卻忘記填名字，結果卷軸傻傻印出『歡迎  踏入星符學院！』，看起來超尷尬！」
  2. `cursor`：「成熟的卷軸都會在開頭做防呆檢查：`if [ -z "$1" ]`（`-z` 代表字串是空的），一旦發現使用者漏填參數，就印出用法提示並用 **`exit 1`** 提前帶著失敗暗號退場！」
  3. `elin`：「正常跑完則是 **`exit 0`**。這樣別的卷軸用 `&&` 或 `||` 呼叫你的卷軸時，才能準確知道它有沒有成功喔！」

- **初始場景檔案建議**（起點 `/opt/staracademy/scrollroom`）：
  - 可直接建立新的 `safe_summon.sh`。

- **任務目標清單**：
  1. 撰寫 `safe_summon.sh`：若 `[ -z "$1" ]`，印出 `用法：./safe_summon.sh <名字>` 並 `exit 1`；否則印出 `召喚成功：$1` 並 `exit 0`。
  2. 用 `chmod +x safe_summon.sh` 解封執行權限。
  3. 先不帶參數跑 `./safe_summon.sh` 再看 `echo $?`（應為 `1`）；接著帶參數跑 `./safe_summon.sh 艾琳` 再看 `echo $?`（應為 `0`）。

- **要用的指令（含咒語名）**：
  - `[ -z "$1" ]`｜空值檢測
  - `exit 0` / `exit 1`｜回報成功／失敗退場

- **過關條件**：
  1. `safe_summon.sh` 可執行，不帶參數時回傳非 0 狀態碼，帶參數時回傳 0 並輸出包含該參數。
  2. 玩家分別驗證過不帶參數與帶參數的 `$?`。

- **3 層提示**：
  - **第 1 層（方向）**：在卷軸開頭加一段 `if [ -z "$1" ]; then ... exit 1; fi`，後面寫正常輸出與 `exit 0`，加權限後分別測試漏填與有填兩種情況的 `$?`。
  - **第 2 層（指令）**：寫好後 `chmod +x safe_summon.sh`，執行 `./safe_summon.sh`、`echo $?`、`./safe_summon.sh 艾琳`、`echo $?`。
  - **第 3 層（完整解答）**：
    ```bash
    cat << 'EOF' > safe_summon.sh
    #!/bin/bash
    if [ -z "$1" ]; then
      echo "用法：./safe_summon.sh <名字>"
      exit 1
    fi
    echo "召喚成功：$1"
    exit 0
    EOF
    chmod +x safe_summon.sh
    ./safe_summon.sh
    echo $?
    ./safe_summon.sh 艾琳
    echo $?
    ```

- **過關台詞**：
  - `cursor`：「漏填立刻友善提醒加 `exit 1`，填對順順跑完回傳 `0`——你的卷軸已經很有專業工具的架式囉！」

---

## 第 4 章：學院畢業試煉——自動化與設定檔專家（`bash-4`｜專家）

> **本章核心能力**：`set -e` 安全腳本與批次備份、**YAML 法陣配置卷軸縮排除錯**、綜合自動化巡檢腳本（`for`＋`if`＋`grep`＋函式）、以及**用 Git 備份 Dotfiles 並在換新石板時一鍵還原**的實戰收尾！
> **起點目錄**：`/opt/staracademy/spire`（自動化高塔）。

---

### 關卡 `bash-4-1`：安全護盾與一鍵備份卷軸（`set -e`、預設值與迴圈）

- **劇情開場**：
  1. `elin`：「真實的自動化卷軸最怕『中間某一步壞掉，後面還硬著頭皮繼續跑，最後把資料夾搞砸』！」
  2. `cursor`：「所以在正式腳本開頭常加上護盾 **`set -e`**（只要有任何一行失敗，整張卷軸立刻停住！），再搭配預設值寫法 **`${1:-backup}`**（沒傳備份目錄名，就自動用 `backup`）！」
  3. `elin`：「替高塔寫一支 `backup_scrolls.sh`：建立目標資料夾（`mkdir -p`），再把目前目錄下所有 `.conf` 設定檔通通拓印進去並印出備份完成總數！」

- **初始場景檔案建議**（起點 `/opt/staracademy/spire`）：
  - `/opt/staracademy/spire/tower.conf`：`LIGHT=ON`
  - `/opt/staracademy/spire/gate.conf`：`SHIELD=HIGH`
  - `/opt/staracademy/spire/bell.conf`：`CHIME=HOURLY`

- **任務目標清單**：
  1. 建立 `backup_scrolls.sh`，開頭寫 `#!/bin/bash` 與 `set -e`，設定 `DEST=${1:-backup}`，用 `mkdir -p "$DEST"` 建目錄，並用 `for` 迴圈把所有 `*.conf` 複製到 `"$DEST/"`。
  2. 賦予執行權限 `chmod +x backup_scrolls.sh`。
  3. 不傳參數跑 `./backup_scrolls.sh`（測試預設進 `backup/`），再傳參數跑 `./backup_scrolls.sh safe_copy`（測試自訂目錄）。

- **要用的指令（含咒語名）**：
  - `set -e`｜遇錯急停護盾
  - `${1:-預設值}`｜預設符文展開
  - `mkdir -p`｜安全連築術

- **過關條件**：
  1. `backup_scrolls.sh` 含 `set -e` 且可執行。
  2. `backup/` 與 `safe_copy/` 兩個目錄下皆完整包含 `tower.conf`、`gate.conf`、`bell.conf`。

- **3 層提示**：
  - **第 1 層（方向）**：寫腳本時加上 `set -e` 和 `DEST=${1:-backup}`，建好 `$DEST` 後用 `for f in *.conf` 逐一 `cp "$f" "$DEST/"`，接著加權限並分別用預設與自訂參數各跑一次。
  - **第 2 層（指令）**：`${1:-backup}` 的意思是「如果有傳 `$1` 就用 `$1`，沒傳就用 `backup`」。
  - **第 3 層（完整解答）**：
    ```bash
    cat << 'EOF' > backup_scrolls.sh
    #!/bin/bash
    set -e
    DEST=${1:-backup}
    mkdir -p "$DEST"
    for f in *.conf; do
      cp "$f" "$DEST/"
    done
    echo "備份完成至 $DEST"
    EOF
    chmod +x backup_scrolls.sh
    ./backup_scrolls.sh
    ./backup_scrolls.sh safe_copy
    ```

- **過關台詞**：
  - `elin`：「`set -e` 加上 `${1:-backup}`，這是工程師寫日常維護腳本的起手式。安全、簡潔、絕不胡來！」

---

### 關卡 `bash-4-2`：修復歪掉的法陣配置——YAML 縮排除錯

- **劇情開場**：
  1. `elin`：「自動化高塔的定時儀式啟動失敗了！原因是負責描述整個法陣流程的 **YAML 設定卷軸 `ritual.yml`** 寫歪了——這跟現代專案裡的 GitHub Actions、Docker 設定檔格式一模一樣！」
  2. `cursor`：「YAML 最講究三條鐵律：**① 只能用空白縮排（通常每層 2 格），絕對不能用 Tab！② 冒號後面一定要空一格（`key: value`）！③ 清單項目用 `- ` 開頭且對齊同一層！**」
  3. `elin`：「快用 `cat ritual.yml` 揪出裡面的縮排與格式錯誤，修好之後用模擬檢核器 `check_yaml ritual.yml` 驗證並啟動自動儀式！」

- **初始場景檔案建議**（起點 `/opt/staracademy/spire`）：
  - `/opt/staracademy/spire/ritual.yml`（故意埋有 3 個經典新手 YAML 錯誤：① `schedule` 子項縮排不一致、② `enabled:true` 冒號後漏空格、③ `steps` 清單項目縮排跑掉或混用 Tab）：
    ```yaml
    name: dawn_patrol
    schedule:
      cron: "0 6 * * *"
        enabled:true
    steps:
    - name: check_gates
      run: ./check_gates.sh
     - name: send_report
        run: echo "All clear"
    ```
  - 內建離線模擬指令：`check_yaml <檔案>`（檢查縮排、無 Tab、冒號後空白與層級合法性；通過則輸出 `YAML 驗證通過！dawn_patrol 自動儀式已啟動。`）。

- **任務目標清單**：
  1. 用 `cat ritual.yml` 檢查目前錯誤的法陣設定檔，並先跑一次 `check_yaml ritual.yml` 看錯誤行號提示。
  2. 修正 `ritual.yml` 裡的三個問題：統一使用 **2 格空白縮排**、`enabled: true` 補上空格、把兩個 `- name:` 清單項目與底下的 `run:` 整齊對齊。
  3. 再跑一次 `check_yaml ritual.yml`，確認通過驗證並啟動儀式！

- **要用的指令（含咒語名）**：
  - `YAML`（`.yml`）｜法陣配置卷軸
  - `check_yaml`｜法陣格式校驗

- **過關條件**：
  1. 曾閱讀 `ritual.yml`。
  2. `ritual.yml` 通過合法 YAML 解析（無 Tab、冒號後有空格、`name`/`schedule.cron`/`schedule.enabled`/`steps` 兩步驟結構完整正確）。
  3. 執行 `check_yaml ritual.yml` 回傳成功（exit 0）。

- **3 層提示**：
  - **第 1 層（方向）**：先用 `check_yaml ritual.yml` 看哪幾行報錯，重點修正三處：`enabled: true` 補空白、同層欄位對齊 2 格空白、`steps:` 底下的兩個 `- name:` 與 `run:` 對齊同縮排。
  - **第 2 層（指令）**：可以用 `cat << 'EOF' > ritual.yml` 重新寫入對齊乾淨的 2 格空白版本，再執行 `check_yaml ritual.yml`。
  - **第 3 層（完整解答）**：
    ```bash
    cat ritual.yml
    check_yaml ritual.yml
    cat << 'EOF' > ritual.yml
    name: dawn_patrol
    schedule:
      cron: "0 6 * * *"
      enabled: true
    steps:
      - name: check_gates
        run: ./check_gates.sh
      - name: send_report
        run: echo "All clear"
    EOF
    check_yaml ritual.yml
    ```

- **過關台詞**：
  - `cursor`：「法陣一次點亮！以後寫 CI/CD、Docker Compose 或任何 `.yml` 設定檔時，遇到報錯先檢查：有沒有混到 Tab、冒號後有沒有空白、縮排格數有沒有對齊——九成問題秒解！」

---

### 關卡 `bash-4-3`：全自動哨站巡檢卷軸（綜合實戰）

- **劇情開場**：
  1. `bran`：「每天早上要檢查北門、霧林、礦坑三份日誌 `north.log`、`mist.log`、`mine.log`，看看哪邊出現 `FAIL`，一個一個看太花時間啦！」
  2. `elin`：「這正是檢驗你星符學院全部功力的畢業考！把**變數、`for` 迴圈、`if` 判斷、`grep -c`、函式**通通融進一支 `patrol_check.sh`！」
  3. `cursor`：「只要把每份 `.log` 裡出現 `FAIL` 的次數算出來：大於 0 就把『`[警報] 檔名：N 筆異常`』寫進 `alert_summary.txt`，等於 0 就寫『`[正常] 檔名`』！」

- **初始場景檔案建議**（起點 `/opt/staracademy/spire/logs`）：
  - `north.log`：`OK gate\nOK wall\nOK lamp`（0 筆 FAIL）
  - `mist.log`：`OK path\nFAIL fog_sensor\nFAIL lantern_02`（2 筆 FAIL）
  - `mine.log`：`OK lift\nFAIL echo_pillar`（1 筆 FAIL）

- **任務目標清單**：
  1. 撰寫可執行卷軸 `patrol_check.sh`，逐一巡檢所有 `*.log` 檔並統計各檔 `FAIL` 筆數。
  2. 依筆數是否大於 0，將 `[警報]` 或 `[正常]` 結果輸出到 `alert_summary.txt`。
  3. 執行 `./patrol_check.sh`，並用 `cat alert_summary.txt` 確認三座哨站狀態全部正確歸檔。

- **要用的指令（含咒語名）**：
  - `for` + `if` + `$(grep -c ...)` + `.sh`｜全自動巡檢卷軸

- **過關條件**：
  1. `patrol_check.sh` 具執行權限且包含 `for` 與 `if`。
  2. 執行後 `alert_summary.txt` 標記 `north.log` 為正常、`mist.log` 有 `2` 筆異常、`mine.log` 有 `1` 筆異常。

- **3 層提示**：
  - **第 1 層（方向）**：先清空 `alert_summary.txt`，用 `for f in *.log` 掃過每份日誌，用 `ERR=$(grep -c FAIL "$f" || true)` 取得次數，再用 `if [ "$ERR" -gt 0 ]` 決定寫入警報或正常。
  - **第 2 層（指令）**：小技巧：`grep -c` 在找到 0 筆時會回傳狀態碼 1，若開了 `set -e` 記得加 `|| true` 才不會中斷！
  - **第 3 層（完整解答）**：
    ```bash
    cat << 'EOF' > patrol_check.sh
    #!/bin/bash
    set -e
    > alert_summary.txt
    for f in *.log; do
      ERR=$(grep -c FAIL "$f" || true)
      if [ "$ERR" -gt 0 ]; then
        echo "[警報] $f：$ERR 筆異常" >> alert_summary.txt
      else
        echo "[正常] $f" >> alert_summary.txt
      fi
    done
    EOF
    chmod +x patrol_check.sh
    ./patrol_check.sh
    cat alert_summary.txt
    ```

- **過關台詞**：
  - `bran`：「一秒掃完三座哨站，異常次數清清楚楚！以後就算王國蓋到一百座塔，也只要點一下 `./patrol_check.sh`！」

---

### 關卡 `bash-4-4`：法袍隨身帶——用 Git 備份 Dotfiles 與換新石板一鍵還原

- **劇情開場**：
  1. `elin`：「畢業前最後一課，也是所有資深工程師最愛的壓箱絕活：**Dotfiles（個人設定檔）管理**！你在 UNIX 辛苦調校好的 `.bashrc`（含 `PATH` 與 `alias`）、`.gitconfig`、`.ssh/config`，萬一換了一塊全新符文石板，難道要全部重寫嗎？」
  2. `cursor`：「才不用呢！我們把個人設定檔集中收進 `~/dotfiles` 資料夾，用 **Git 時之書**封存起來，再寫一支小小的 **`install.sh`**，用傳送門咒 **`ln -sf`** 把設定檔一鍵連結回新家目錄！」
  3. `elin`：「今天模擬你拿到一塊全新空白石板 `/home/new_tablet`——先用 Git 備份好你的 `~/dotfiles`，再用你親手寫的 `install.sh` 一鍵還原全部個人環境！」

- **初始場景檔案建議**（起點 `/home/apprentice`）：
  - `/home/apprentice/.bashrc`：`export PATH="$HOME/my_tools:$PATH"\nalias ll='ls -la'\nalias gs='git status'\n`
  - `/home/apprentice/.gitconfig`：`[user]\n  name = Apprentice\n  email = apprentice@shellandia.dev\n`
  - `/home/new_tablet/`（模擬剛拆封的全新空白家目錄，裡面什麼個人設定都沒有）

- **任務目標清單**：
  1. 建立 `~/dotfiles` 資料夾，將 `.bashrc` 與 `.gitconfig` 複製進去（命名為 `bashrc` 與 `gitconfig` 或保留點檔名皆可），並在 `~/dotfiles` 裡執行 `git init`、`git add .`、`git commit -m "備份個人 dotfiles"`。
  2. 在 `~/dotfiles` 撰寫一鍵還原卷軸 `install.sh`（支援傳入目標家目錄 `TARGET=${1:-$HOME}`），使用 `ln -sf` 把 `dotfiles` 裡的 `.bashrc` 與 `.gitconfig` 連結到 `"$TARGET/.bashrc"` 與 `"$TARGET/.gitconfig"`。
  3. 把 `install.sh` 也 `chmod +x` 並封存進 `~/dotfiles` 的 Git 歷史。
  4. 執行 `./install.sh /home/new_tablet` 模擬換新裝置一鍵還原，並用 `ls -la /home/new_tablet` 確認兩個傳送門皆指向 `~/dotfiles`！

- **要用的指令（含咒語名）**：
  - `~/dotfiles` + `git init`/`add`/`commit`｜法袍設定檔入時之書
  - `ln -sf`｜強制傳送門連結
  - `./install.sh`｜新裝置一鍵還原卷軸

- **過關條件**：
  1. `/home/apprentice/dotfiles` 是已初始化的 Git 倉庫，且歷史中含有 `.bashrc`（或 `bashrc`）、`.gitconfig`（或 `gitconfig`）與 `install.sh`。
  2. `install.sh` 具執行權限。
  3. `/home/new_tablet/.bashrc` 與 `/home/new_tablet/.gitconfig` 皆存在且為指向 `~/dotfiles` 內對應設定檔的符號連結（內容可正常讀出 `alias ll`）。

- **3 層提示**：
  - **第 1 層（方向）**：把 `.bashrc`、`.gitconfig` 收進 `~/dotfiles` 做一次 Git commit；寫一支用 `ln -sf` 建立符號連結的 `install.sh` 也 commit 起來；最後傳入 `/home/new_tablet` 跑一次 `install.sh` 並用 `ls -la` 檢查。
  - **第 2 層（指令）**：`ln -sf` 的 `-f` 代表若目標已有舊檔就強制覆蓋連結；在 `install.sh` 裡記得用絕對路徑指向 `$HOME/dotfiles/...`，符號連結才不會斷掉！
  - **第 3 層（完整解答）**：
    ```bash
    mkdir -p ~/dotfiles
    cp ~/.bashrc ~/.gitconfig ~/dotfiles/
    cd ~/dotfiles
    git init
    git add .bashrc .gitconfig
    git commit -m "備份個人 dotfiles"
    cat << 'EOF' > install.sh
    #!/bin/bash
    set -e
    TARGET=${1:-$HOME}
    ln -sf "$HOME/dotfiles/.bashrc" "$TARGET/.bashrc"
    ln -sf "$HOME/dotfiles/.gitconfig" "$TARGET/.gitconfig"
    echo "已將法袍設定一鍵還原至 $TARGET！"
    EOF
    chmod +x install.sh
    git add install.sh
    git commit -m "新增一鍵還原腳本 install.sh"
    ./install.sh /home/new_tablet
    ls -la /home/new_tablet
    ```

- **過關台詞**：
  - `elin`：「一秒把整套個人環境搬進全新石板！恭喜你從星符學院滿分畢業，獲頒『**自動化大師**』稱號——以後無論換幾台電腦，一個 `git clone` 配 `./install.sh`，你的魔法工作台永遠立刻就位！」


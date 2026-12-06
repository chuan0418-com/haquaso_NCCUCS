# WORKLOG — 交接工作紀錄

> 給接手的人（換模型的 AI、或隊友和隊友的 AI）：先讀 [PROJECT.md](PROJECT.md)，再讀本檔最新一段，就能接著做。
> 規則：**每完成一段就在「工作紀錄」最上面加一筆**（時間、誰、做了什麼、commit、下一步）。新的寫在上面。
> **即時進度（12/05 16:50 起）**：每個角色在 [logs/](logs/README.md) 有自己的檔案，**邊做邊寫、寫完就推**，額度突然用完也看得到停在哪一步、半成品在哪個 `wip/<角色>` 分支。接手時先看本檔「目前狀態」，再看 `logs/` 各檔最上面一筆。

## 目前狀態（每次更新時一併改這段）
- 更新時間：12/06 12:41｜已合併四項改進與遠端 Bash 解析器更新，完整整合版 1,261 項通過、16 項略過，建置成功。
- **接手先看**：本段「目前狀態」＋ `logs/` 各角色檔最上面一筆；目前無任何 `wip/*` 未合併半成品分支，全部成果都在 `main`。
- **已完成（`main @ 5b35c1a`，910 passed / 16 skipped，`tsc` 與 `build` 全過）**：
  - **15 章 61 關全部可玩**（UNIX 30 關含第 6 章 `6-5`～`6-7` 三關 Vim 教學＋Bash 15 關＋Git 16 關）、全 61 關劇情改寫與劇情式「冒險筆記」線索（0 洩題）、兩層提示（第 1 層不扣星／第 2 層 −1★）。
  - **終端機與互動體驗**：行內終端機（手機 16px 防放大＋輔助鍵）、終端機內嵌互動式 **Mini-Vim**（`vim`/`vi`，含 Windows 注音組字預覽、焦點修復與手機 `Esc` 鍵）、終端機行內過關卡片（純按鈕，已移除多餘 `next` 提示）、純新手第 1 關 4 步非阻擋導覽、完全靜音（0 音訊檔）。
  - **錯誤分析與保護機制**：深度「為什麼錯？」小卡（含「技術原理」與未定義變數檢查）、全 61 關防亂刪保護與互動式 `rm -i`/`rm -r` 確認、`/root` 權限阻擋、等價寫法放寬（WORKLOG 0.5＋0.6）、12 項高優先引擎差異已修。
  - **成就與沙盒**：24 枚勳章殿堂＋星露藥舖＋不搶焦點成就解鎖橫幅＋總／分類／單枚動態進度條；3 條基礎沙盒＋5 個離線實戰場景（複雜 Web 反向代理部署、Docker 容器化部署＋離線 `docker`/`docker compose`/`curl localhost` 引擎、Shell Script 24 檔自動化挑戰、線上事故排障、Git 衝突演練）；資料夾樹快照簽章快取（唯讀 0 重繪）＋折疊＋超過 24 項分批展開。
- **已驗收保底繳交包**：`Shared\haquaso-qa\builds\ShellQuest_3635144_20261205_1912.zip`（61 關全三星、桌機／手機 0 溢位、0 金鑰／0 簡體字／0 禁詞；**尚未包含 19:20 後的 Docker 沙盒／資料夾樹優化／Vim 注音修復**）。
- **還剩下什麼待做（12/06 15:30 交件前，依優先順序）**：
  1. **【必做】真人試玩與手機真機實測**：實測 `unix-6-5`～`6-7` 真實 Windows 注音打字手感、Docker／Web／Shell 自動化沙盒流程，以及真機（iOS／Android）版面與鍵盤。
  2. **【必做】最新 `main` 最終 61 關驗收＋打包最終繳交 zip**：對最新進度重跑完整驗收、金鑰掃描並打包最終版 zip 上傳確認。
  3. **【必做】Demo 簡報、評審 QA 與 README 終檢**（建議 12/06 12:00–14:30）：確認 `README.md` AI 使用說明與 Repo Public 設定。
  4. **【選做加分】剩餘 16 項中／低優先指令差異**：都在 `tests/qa-text-tools.test.ts`、`tests/qa-system.test.ts`、`tests/qa-git-advanced.test.ts` 標為 `it.skip`（含完整重現註解），可挑感興趣的逐項轉正。
  5. **【選做加分】其他打磨**：`app.js` 541 kB code-splitting 瘦身（純警告不影響執行）、或在首頁／選單加明顯 Vim 入口標籤。
- Higgsfield Plus 尚餘 **439.0 點**。本機預覽：`npx vite --port 5180` → http://127.0.0.1:5180/

## 已定案的決定（不要再改）
- 作品名：**Shell Quest：指令冒險**；比賽 Track 01 Build for Builders；共同主題「網頁遊戲」。
- 內容：**UNIX＋Bash＋Git，從 0 到專家**。首頁三條路線讓玩家**自由選擇**，每條都從新手到專家。
- 世界觀：**原創奇幻王國**（城堡、森林、魔法學院），**指令就是咒語**。玩法參考「世界是檔案系統」的文字冒險，但**不能沿用 MIT Terminus 的任何名稱、文字、關卡**；讀檔用 `cat`，不用 `less`。
  - 建議命名：指令王國 Shellandia、霧語森林、星符學院、白塔城堡、迴聲礦坑；小幫手是小火精「游標」。
  - 咒語：mkdir 造屋術、rm 消散術、chmod 解封術、grep 尋跡術、`|` 咒語連鎖（畫面同時顯示真實指令）。
  - Bash＝學院的「卷軸」（腳本）；Git＝城堡的「時之書」（commit 封存時刻、branch 平行時間線、revert／reflog 時光回溯）。
- UNIX 路線加入 Linux 內容：① 檔案系統階層（/etc、/home、/var/log、/tmp、/bin 做成王國地圖）② 使用者與權限（root、sudo、chown、rwx）③ 程序管理（ps、kill、&、jobs、top）④ apt install 模擬 ⑤ tar／gzip ⑥ ln -s 傳送門 ⑦ df、du、uname、history、man。①～③ 優先。
- 另外要做：find／sed／awk 基礎、關卡資料抽成 JSON（build 時 import，不能執行期 fetch）、勳章與稱號、獎勵兌換（配合世界觀）。
- 不加後端、不用 SQLite：進度存 localStorage（沒有也不能壞）。
- 作品必須註明 AI 協助：README 的「AI 使用說明」。

## 交接給下一位開發者／AI 的具體清單（12/05 15:52）

### 已全部就位、可直接使用的資源（不需重做）
- **全套 67 件 16-bit 像素美術**：`public/assets/images/`（`banners/`、`tracks/`、`characters/`、`scenes/`、`badges/`、`items/`）。
- **全套 13 檔 16-bit 配樂與音效**：`public/assets/audio/`，由 `src/ui/audio.ts` 管理。
- **完整 15 章 58 關劇本與程式關卡全部實作完成**：
  - UNIX 7 章 27 關（`src/game/levels-unix.ts`、`src/game/levels-unix-adv.ts`）
  - Bash 4 章 15 關（`src/game/levels-bash.ts`）
  - Git 4 章 16 關（`src/game/levels-git.ts`）
- **全套中後段與專家離線指令引擎**：`src/engine/extra-commands.ts`＋`bash.ts`（Heredoc `<<`、`&`、`alias`/`unalias`、`$PATH`、`sudo`、`xargs`、`find`、`history`）＋`vfs.ts`（符號連結與擁有者）＋`git.ts`/`gitcmd.ts`（`HEAD@{N}`、`git show --stat`、`bisect-found`）。
- **24 枚勳章殿堂與星露藥舖**：`src/game/badges.ts`、`tests/badges.test.ts`，特殊勳章條件已對齊全 58 關。

### 下一步待接手開發項目（照優先順序）
0. **（12/05 16:45 Sean 新需求，進行中，細節見 `logs/`）**：任務目標不能讓玩家照抄——子任務清單改顯示劇情式 `clue`、提示改兩層（第 2 層才給完整指令並扣星）、58 關劇情改寫成能自己推理、打錯時的「為什麼錯？」錯誤分析（`src/engine/explain.ts`）、沙盒練習模式。
0.6 **（12/05 16:57 敘事回報，待做）過關判斷太死**：多關只認特定寫法（例：`grep -i -n` 分開寫不算、`head -3` 不算、`ls -l` 要指定傳送門檔名），違反「自由度」；另外普通學徒 `ls /root` 看得到內容（應為權限不足）。
0.5 **（12/05 17:00 Sean 回報，待做）`rm` 可以隨意刪東西**：目前 `src/engine/commands.ts` 的 `rm` 只擋家目錄本身，關卡需要的劇情檔、NPC 物品、整個地點都能 `rm -r` 刪掉，刪了就可能卡關或世界被拆光。要改：
   - 每關可設定「受保護路徑」（例如 `Level.protected?: string[]`，預設包含所有 `check` 會用到的檔案與目錄），`rm`／`rm -r` 碰到時用劇情語氣拒絕（例如「這是王國的重要文物，消散術對它無效」），回傳非 0。
   - `mv`、`>` 覆蓋、`cp` 蓋檔、`git rm`、`find -delete`、`sed -i` 也要檢查同一份保護清單，不能從旁門繞過。
   - 刪除整個資料夾（`rm -r` 有內容的資料夾）前，模擬真實的風險提醒；`rm -i` 要能真的詢問。
   - 仍然刪到關鍵東西時，`stuckHint` 提示「重新開始本關」，並確認重新開始按鈕能完整還原世界。
   - 沙盒模式可以自由刪，但要有「重置世界」。
   - 加測試：每關用 `rm -rf *`、`rm -rf ~/*`、`rm -r ..` 之後仍可透過重新開始過關，受保護檔案不會消失。
1. **測試與 QA 驗證**：在 1440／390／320 實測新上線的中後段與專家關卡（UNIX 3～7、Bash 3～4、Git 3～4）、驗證 58 關版打包 zip 與 `file://` 離線執行。
2. **併入後端 QA 測試**：後端工程師 `qa/tests` 分支（`c723d19`）的 `tests/qa-*.test.ts`。
3. **展示準備**：更新 PITCH 截圖、定稿展示講稿與最後繳交 zip。

## 時程
| 時間 | 目標 |
| --- | --- |
| 12/5 18:00 | 三條路線各有可玩新手關（已提前達成） |
| 12/5 23:00 | 各路線中段完成、手機可玩 |
| 12/6 12:00 | 介紹稿、截圖、作品簡介定稿 |
| 12/6 15:30 | **最後一版推上、停止改程式** |
| 12/6 15:45 | 打包 zip（含 dist/），16:00 前上傳參賽者專區 |

## 繳交規範（必守）
`npm run build` → `dist/index.html`；vite `base: './'`；相對路徑；不連外網、不用 CDN；zip 不含 `.env`／金鑰／node_modules；repo 是 Public。
注意：專案路徑有中文，Vite 8 在 dist 剛刪除就重建時會當掉，build 腳本已改成不清空 dist、直接覆蓋。

## 協作規則
直接推 `main`、不要 force push；推之前 `git pull --rebase`；每一版都要能 build；每加一個指令就加測試。

## 工作紀錄（新的在上面）
### 12/06｜Claude Code（前端）｜登出清除本機紀錄、重新開始進度、班級代碼複製
- `src/game/storage.ts` 新增 `clearAll(keep)`／`restoreAll(backup)`；新 `src/game/local-reset.ts` 的 `clearLocalRecords({ keepSession })` 清掉所有 `git-adventure:` 存檔與 `sq_prologue_seen`／`sq_panel_tour_seen`／`sq_linux_intro_seen`，保留 `dockLayout.v2` 與 `sq_locale`，回傳備份。之後新增「偏好」類存檔要加進 `KEEP_PREFS`，否則登出／重新開始會被清掉。
- `src/ui/local-reset-actions.ts`：`signOutAndClear()`（`cloud.flushBeforeSignOut()` 先上傳 → 失敗就 confirm → logout → 清除 → reload）、`restartProgress()`（confirm → 清除本機但保留登入 → 有登入就 push 讓雲端歸零 → 失敗還原備份並提示）。權杖失效的「重新登入」仍用 `cloud.logout(true)`、不清本機。
- 入口：帳號頁登出鈕、首頁 HUD「重新開始」、關卡頁「?」選單「重新開始進度」；`cloud-view.ts` 新增 `copyText`／`copyCodeBtn`。
- 驗證：tsc、vitest 1284 passed／16 skipped（新 `tests/local-reset.test.ts` 9 項）、build、金鑰掃描 src 0 命中（dist 唯一命中仍是既有 `flame_aurora.webp`）；headless Chrome 截圖看過首頁 HUD。

### 12/06｜Claude Code（前端）｜骨架照介面實際長相畫
- 原則：骨架外框沿用真實畫面的 class，只把文字／數字／圖換成 `sk(寬, 高)` 閃光條；`busyShell()` 包 aria-busy＋role=status 文字。新畫面要加骨架請照這個做法，不要用通用色塊。
- 開機骨架（`index.html`）改用首頁 class：`title-hud`、`hud-item`×3、`title-hero`、`title-start`、`track-card`×3；樣式表在 `<head>`、JS 是 defer，所以首屏就有正確版型與手機斷點。
- `devToolsSkeleton(group, …)`：咒語書（`dt-progress`／`dt-search`／`dt-grid` 卡片）與試煉工坊（`dt-select`／`dt-chips`／`dt-input`／按鈕）各一種；關閉鈕可用。
- `cloud-view.ts`：`boardSkeleton`／`classesSkeleton`／`rosterSkeleton` 與真實表格共用 `boardHead()`／`rosterHead()`／`rosterStats()`。
- 發現（未修）：`.rank`（關卡難度膠囊，`styles.css` 約 543 行）也套到排行榜 `td.rank`，名次欄會變綠色膠囊；骨架那格先不加 `rank` class。
- 驗證：tsc、vitest 1275 passed／16 skipped、build、金鑰掃描 0 命中（dist 只有既有 `flame_aurora.webp` 二進位）；CDP 截圖對照真實首頁（1280×800、390×844）、咒語書、試煉工坊、雲端三種骨架；載入中按關閉會回首頁。

### 12/06｜Claude Code（前端）｜載入中顯示空狀態骨架框架
- 新共用元件 `src/ui/skeleton.ts`：`skeleton({ kind: 'lines'|'table'|'list'|'panel', rows, cols, label })` 回傳骨架元素（`role=status`、`aria-busy`、骨架 aria-hidden、狀態文字給螢幕閱讀器）；行列數有上限。之後新的非同步畫面請沿用它。
- 套用：`index.html` 開機骨架（inline CSS，App 啟動時 `replaceChildren` 換掉）；咒語工具分包載入（panel）；排行榜（table）、班級（list）、學生名單（table）；`img[loading=lazy]` 載入前閃光底色（`installImageSkeletons` 在 load／error 加 `is-loaded`，動畫 8 輪後自動去底色當保險）。
- 驗證：tsc、vitest 1271 passed／16 skipped、build、金鑰掃描 src 0 命中（dist 唯一命中是既有 `flame_aurora.webp` 二進位內容）；headless Chrome 截圖看過開機骨架與三種版型。

### 12/06｜Claude Code（前端）｜終端機大量輸出批次寫入
- `Terminal.print()` 原本每行 append 並讀 `scrollHeight`（每行強制排版一次）；改成建好所有行後用 `appendBatch` 一次寫入、裁到 600 行、只捲動一次；超過上限的輸出只建最後 600 行。邏輯抽到 `src/ui/log-batch.ts`（不依賴 DOM，node 可測）。
- 驗證：tsc、vitest 1265 passed／16 skipped、build、金鑰掃描 0 命中。未在瀏覽器實測毫秒數。
- 其他效能建議（未做）：場景圖再壓縮（3.9 MB → 約 1.5 MB）；關卡資料依路線拆包（賽後再做）。

### 12/06｜Claude Code（前端）｜手機打橫：手遊式橫向版面
- `src/styles.css` 檔尾新增兩段 `@media (orientation: landscape) and (max-height: 520px) and (min-width: 600px)`：細頂部列、三欄（任務／終端機／資料夾樹＋分支圖）、隱藏分頁、提示列釘底、`.stage` 指定 `grid-row: 3`（分頁隱藏後才不會跑到 auto 列）。≤760px 寬時右欄再窄。
- 不動 JS；`dock.ts` 仍只在 >1100px 啟用，電腦矮視窗的分割版面不受影響（1280×500 截圖確認）。
- 驗證：tsc、vitest 1261 passed／16 skipped（整合最新 main 後）、build、金鑰掃描 0 命中。

### 12/06 12:41｜專案管理員｜四項改進與 Bash 解析器整合
- Firebase 復原、成就牆、Bash 工坊及大型資料夾樹／Git 圖已驗收；合併遠端 56c22d9 的陣列、間接展開與別名支援。詳見 logs/pm.md。
### 12/06 13:10｜Claude Code（後端）｜指令解析器強化：陣列、間接展開、別名細節（回應主辦單位 AI 建議）
- 新增：Bash 一般／關聯陣列全套語法、`${!name}` 間接展開、`command` 內建、`type` 認得別名、`\cmd`／引號跳過別名、`ls -F`。
- 改了：`src/engine/bash.ts`、`types.ts`（`ShellState.arrays`）、`limits.ts`（`MAX_ARRAY_ITEMS`）、`commands.ts`（ls -F）、`docs.ts`、`cmdexplain.ts`、`src/i18n/{command-reference,devtools,sandbox-en}.ts`、新測試 `tests/bash-arrays.test.ts`。
- 關卡動態載入（建議 1）評估後先不做：61 關中文資料約 207 KB 原始碼（gzip 約 50 KB），每關含 `check` 函式無法轉 JSON，英文已按需分包；關卡數到數百關時再沿用 `src/lazy/` 的 classic script 分包方式按路線拆。
- 驗證：`tsc --noEmit`、`vitest`（46 檔全過）、`npm run build`、金鑰掃描 src／dist 0 命中。

### 12/06 12:22｜Antigravity AI 助手（agy）｜前端首屏效能優化：classic `<script>` 按需分包＋SW 分層去重預快取＋圖片優先級
- **相容 `file://` 的 classic IIFE 按需分包**（`scripts/lazy-chunks-plugin.mjs`、`src/lazy/`、`src/game/learned-meta.ts`）：將 61 關英文長文／提示拆出 `dist/assets/chunk-en.js`（93.87 kB），將開發者工具（`devtools-view`／`cmdexplain`／`dryrun`／`devtools`／`i18n/devtools`）透過 `globalThis.__SQ_HOST__` 零重複橋接拆出 `dist/assets/chunk-devtools.js`（109.03 kB）；首屏 `dist/assets/app.js` 由 **1,031.64 kB（365.73 kB gzip）降至 833.38 kB（289.76 kB gzip）**（−198 kB／−20.8% gzip），開發與 vitest 維持同步載入不影響測試。
- **Service Worker 預快取去重與分層**（`scripts/pwa-plugin.mjs`、`scripts/sw-template.js`）：去除無 `?v=` 的重複 `app.js`／`style.css`（省 ~1.1 MB）；`install` 階段只快取 12 項核心首屏資源，其餘 66 項（完整保留 `world_map.webp`、`victory_banner.webp`、所有圖片與分包）於 `activate` 後每批 4 檔在背景分批預快取。
- **圖片載入與啟動最佳化**：`index.html` 預載 `hero_banner.webp` 並設 `fetchpriority="high"`；勳章／藥舖／場景／NPC 圖片補上 `loading="lazy"`；`seedLearnedFromLevels()` 移出同步建構子延遲執行。
- 驗證：新增 `tests/lazy-chunks.test.ts`（4 項）；`tsc --noEmit`、vitest 專案 45 檔 1208 passed / 16 skipped、`npm run build`、金鑰掃描 0 命中。

- 12/06 12:21｜專案管理員修正繳交掃描的兩筆命中：Firebase App Check 文件改用文字描述輸出，雲端測試用虛構帳號資料產生模擬回應，並重新驗證離線繳交包。

### 12/06｜Claude Code（資安）｜第三輪資安檢查：雲端功能與錯誤分析
- **導師移除學生無效**：學生每次同步都整份覆寫 `classes/<代碼>/students/<uid>`，導師刪掉後下次同步又建回來。改成只有「加入班級」時可以建立，其他同步帶 `currentDocument.exists=true`，文件被刪就 NOT_FOUND → 從自己的班級清單拿掉（`api.setDoc` 第 4 個參數改成 `'new' | 'existing'`）。
- **`firestore.rules`**：排行榜、學生、班級、存檔文件加 `keys().hasOnly([...])` 欄位白名單；路線過關數 0～200、`progress` 最多 200 項、`current` 最多 40 字；班級更新也要檢查名稱。原本任何人都能在公開排行榜那筆塞約 1 MB 的額外欄位，看排行榜的人都要下載。`firebase deploy --only firestore:rules --dry-run` 編譯通過。**規則要另外發布**（GitHub Actions 只部署 Hosting）：`firebase deploy --only firestore:rules`。
- 班級代碼改用 `crypto.getRandomValues`。
- `explain.ts`：`WINDOWS_ALIASES[lower]` 改 `Object.hasOwn`，輸入 `constructor`／`__proto__` 不再丟 TypeError。
- 測試：`tests/cloud.test.ts`（假伺服器支援 `exists=true`、移除後再同步不會回來）、`tests/security-2.test.ts`（+1）。
### 12/06 10:37｜Antigravity AI 助手（agy）｜UNIX 3-3 第 4 步改為 `cat` 驗證藍圖完好＋修復全關卡資料夾樹根目錄顯示 `//`
- UNIX 3-3 第 4 步改為 `cat ~/satchel/mine_blueprint.txt`（讀出收進囊中的藍圖確認字跡完好，避免與右側資料夾樹即時顯示 `mv` 結果重複），同步更新中英劇情、線索、提示與解答（`levels-unix-adv.ts`、`levels-en-unix.ts`、`learning-hints-en.ts`）。
- 修復 `src/ui/fstree.ts` 在根目錄為 `/` 時多補一條斜線顯示成 `//` 的全關卡顯示問題，抽出 `formatDirLabel()` 並於 `tests/fstree.test.ts` 補上單元測試。
- 驗證：`tsc --noEmit`、vitest 全過（1203 passed / 16 skipped）、`npm run build`、金鑰前綴掃描 0 命中。

### 12/06 09:45｜Antigravity AI 助手（agy）｜修復 UNIX 3-2 `/var/log` 與 3-3 `/tmp` 未 `ls` 前就顯示子檔名的迷霧問題
- `Level` 新增 `known?: string[]`（在資料夾樹顯示資料夾名稱但以迷霧遮蔽其內容，需執行 `ls` 才揭露）；`unix-3-2` 改為 `reveal: [HOME], known: ['/var/log']`、`unix-3-3` 改為 `reveal: [HOME, H('satchel')], known: ['/tmp']`，`fstree.ts` 與 `kingdom-map.ts` 同步納入 `level.known`。
- 更新 `tests/fstree.test.ts` 驗證未 `ls` 前 `/var/log/gate.log` 與 `/tmp/{junk_note.tmp, mine_blueprint.txt}` 皆被迷霧遮蔽、`ls` 後即刻顯示。驗證：`tsc`、vitest 1203 passed、`build`、金鑰掃描 0 命中。
### 12/06 08:03｜Antigravity AI 助手（agy）｜資料夾樹與王國地圖自動拉升至共同上層根目錄（修復 UNIX 3-2／3-3／4-2／6-3、Bash 4-4 看不到系統路徑）
- `src/ui/fstree.ts` 的 `pickTreeRoot(cwd, extraPaths)` 改為計算 `cwd` 基底與所有已揭露路徑（`level.reveal`、`revealDirs`）的共同上層目錄，並同步接入 `src/ui/kingdom-map.ts`；`unix-6-3` 補上 `/mnt/echomine/level3/deep_shaft` 揭露。
- 現在如 UNIX 3-3 開場即顯示 `/` → `home/apprentice/satchel` 與 `tmp/{junk_note.tmp, mine_blueprint.txt}`（UNIX 3-2 顯示 `/var/log`、4-2 顯示 `/root`、Bash 4-4 顯示 `/home/{apprentice,new_tablet}`），純家目錄關卡維持從 `~` 顯示。新增 `tests/fstree.test.ts` 測試；`tsc`、vitest 1203 passed、`build` 全過。
### 12/06 07:50｜Antigravity AI 助手（agy）｜修復指令錯誤卻誤判任務達成的系統性 bug（UNIX 3-2 `tail -n gate.log` 等）
- 根因：`typed()`／`typedAll()`／`typedWithText()` 原本讀取完整 `history`（含退出碼非 0 的錯誤指令），導致如 UNIX 3-2 打錯 `tail -n gate.log`（缺行數報錯）仍觸發目標達成；且 `runPipe` 與 `grep` 錯誤時也會發出成功事件。
- 修法：`Game` 與 `CheckState` 新增 `okHistory`（只收錄 `res.ok === true` 的指令，完整 `history` 仍留給 `history`／`sudo !!`），`typed()` 家族全面改查 `okHistory`；`runPipe` 與 `grep` 僅在無錯誤時發事件；`unix-3-2`、`unix-2-2`、`unix-2-3` 補上 `ev(s, 'cmd', code === 0)` 雙重檢核。新增 `tests/no-false-pass.test.ts`（6 項回歸測試）。
- 驗證：`tsc --noEmit`、vitest 1202 passed / 16 skipped、`npm run build`、金鑰掃描 0 命中。
### 12/06｜前端（Claude Code）｜劇情與操作按鈕固定位置（不再跑動）
- 使用者回饋：元素／對話展開後按鈕位置會跑掉。
- 劇情：`.story-list.paged` 用 grid 把所有 `.say` 疊在同一格（高度＝最長那句），非目前句 `.off` 用 visibility 隱藏；`.story-pager`（全部顯示｜‹｜n/N｜繼續／讀完了）放在對話**上方**；「繼續」與「讀完了」疊在同一個 `.story-act` grid 格（寬度取較寬者），用 `.off` 切換。全部顯示／重新點開 → `story-all-mode`，只剩「讀完了」，內容往下長。
- 「提示／重新開始」：`.mission > .mission-actions.mission-sticky { margin-top: auto }` 內容不滿一頁也釘在底部；≤720px 操作列非 sticky，`.hint-box` 用 `order: 1` 排到按鈕下方。
- 「目前目標」：拿掉 IntersectionObserver（`notesInView`／`notesObserver`），不隨捲動切換；>1100px 用 CSS 不顯示，≤1100px 劇情展開時一直顯示。
- 新字串 `mission.storyPrev`。
- 驗證：headless Chrome 量測 `.story-act`、`.story-prev`、`.hint-btn` 座標：1440 下開始→繼續×4→全部顯示→重新點開都在同一位置（act top 268、hint top 733）；390 下繼續×4、按提示前後不變。tsc／vitest 1196 passed／build。
### 12/06｜前端（Claude Code）｜關卡頁左欄再精簡（第二輪）
- 使用者回饋第一輪後左欄還是太多。這輪：
- 標題區：拿掉 `.chapter-tag`（路線・章節已在頂部列 level-pill），段位 `.rank` 併進 `h1.level-title`，字級 19px。沙盒標題沒動。
- 劇情分頁：所有 `.say` 都先渲染，用 `hidden` 一次顯示一句；`.story-pager` 有「全部顯示」和「繼續 n/N」，最後一句才出現「讀完了，開始施法」。讀過（`storyRead`）或收起後再點開 → 全部顯示。新句子有 `say-in` 淡入（reduced-motion 關閉）。
- 新手 Linux 介紹條（`.intro-nudge`）改成一行膠囊：問句＋連結＋×（×＝原本的略過，aria-label 沿用 `intro.nudgeSkip`）。`intro.nudgeText`／`nudgeOpen` 中英文縮短。
- 任務清單：未輪到的線索去框、縮字；`notes-tip` 只在完全沒過關時顯示。
- 「目前目標」：任務清單在畫面上時直接 `hidden`（移除 `.away` 淡出佔位）。
- 刪掉 `mission.step1Sub`，新增 `mission.storyNext`、`mission.storyAll`。
- tsc／vitest 1196 passed／build；headless Chrome 1440、390、中英文：1440 下 1-1 初始左欄 scrollHeight = clientHeight（不用捲動）。
### 12/06｜前端（Claude Code）｜關卡頁任務區減少訊息量
- 問題：左欄一次攤開標題＋場景圖、①→② 導引、怎麼玩按鈕、新手條、目前目標、整段劇情、任務清單、說明文字；1-1 桌機內容高 1681px、可見 671px。
- 劇情 `<details class="story">`：第一次進關卡展開；按結尾「讀完了，開始施法」或送出第一個指令（`submit` 呼叫 `foldStory`）就收起，並記進 localStorage `storyRead`（關卡 id 陣列，保留最近 500 個），重進維持收起。收起時摘要顯示「N 段對話・點開重看」。
- 拿掉 `.flow-guide`（①→② 導引）與 `.flow-help`；導覽／Linux 簡介改成 `.mission-head` 右上角 `<details class="help-menu">`（點外面或 Esc 關閉）。`mission.flow1/flow2` 字串刪除，新增 `mission.storyFolded`、`mission.storyDone`、`mission.helpAria`。
- 場景圖桌機也改當標題背景（原本只有手機）。劇情收起時不顯示「目前目標」固定列（避免留空白）。
- 冒險筆記：還沒輪到的線索 opacity .55、已達成的縮小；`notes-tip` 只在完成關卡數 < 3 時顯示。
- 沒動 dock、terminal、tour（tour 第 1 步仍指向 `.story`，收起時照到摘要列）。
- tsc／vitest 1196 passed／build；headless Chrome 1440、390、中英文截圖：改後 1-1 劇情收起時任務清單在首屏內。
- 下一步（未做）：前幾關的檔案樹／變數面板依需求收起（要等 dock 修完）；終端機上方重複的關卡標題卡可考慮拿掉。
### 12/06｜前端（Claude Code）｜登入與帳號管理對話框 UI 優化
- 帳號頁（`data-tab='account'`）改成 460px 窄框、高度隨內容（排行榜／班級維持原本大框）。
- 沒登入：上方說明卡（一句話＋雲端存檔／排行榜／加入班級三個標籤＋「不登入也能玩」）；Google 按鈕滿版；「登入｜註冊新帳號」改成分段切換（role=tablist）；欄位改直排滿版、加 placeholder，密碼欄右側眼睛按鈕可顯示／隱藏（重繪後保持）；「忘記密碼？」移到密碼下方靠右；送出鈕滿版，處理中顯示「處理中…」。
- 已登入：帳號卡片（大頭像字母、名稱、信箱、同步狀態膠囊：綠＝已同步、黃閃＝同步中、紅＝失敗）；「雲端存檔」「顯示名稱」兩個區塊各自有標題與說明，同步失敗時錯誤訊息放在雲端存檔區塊內；登出改成紅框按鈕放最下面，附「登出後本機進度仍會保留」。
- 改了：`src/ui/cloud-view.ts`（`renderAccount` 拆成 `renderProfile`／`renderAuth`，`input()` 加 placeholder 與 reveal）、`src/styles.css`（雲端段尾端新增帳號頁樣式）、README、WORKLOG。登入流程與 cloud service 沒動。
- tsc／vitest 1192 passed／build；headless Chrome 1280 與 390 寬、中英文，截登入、註冊、顯示密碼、已登入（假 session）各畫面確認。
### 12/06｜前端（Claude Code）｜關卡導覽也加聚光燈（共用 spotlight）
- 新檔 `src/ui/spotlight.ts`／`spotlight.css`：`Spotlight` 類別（透明框＋200vmax box-shadow 壓暗，跟著捲動、縮放、目標 ResizeObserver 重新對位，不擋點擊）＋純函式 `spotBox`、`clipBox`。洞會裁到目標所在的每層捲動容器內（手機上劇情比任務面板長時，不會連下面的終端機一起照亮）；目標沒有大小（分頁被收起）時整片暗。
- `tour.ts` 改用聚光燈（四步：劇情、任務目標、終端機、提示按鈕），移除 `styles.css` 的 `.tour-focus`；序章改用同一個元件（`prologue.css` 只留 z-index 70）。
- `tests/spotlight.test.ts`（8 項，spotBox 測試從 prologue 測試搬來）。
- tsc／vitest／build；headless Chrome 1440、390：導覽四步對位、在終端機打字或 Esc 時導覽與暗幕一起收起、「導覽」重看正常；序章流程重跑通過；0 console 錯誤。
### 12/06｜前端（Claude Code）｜序章加聚光燈
- `prologue.ts`：一塊常駐的 `.prologue-spot`（透明框＋200vmax box-shadow 壓暗），取代原本的暗幕與外框。步驟 1、2 縮成中央一點＝整片暗；步驟 3、4 張開滑到目標，跟著捲動／縮放用 rAF 重新定位。洞的計算抽成純函式 `spotBox`（外擴 8px、裁進畫面）。目標比畫面高 60% 以上時改照 `compact`（手機改照第一張路線卡）。不擋點擊、`prefers-reduced-motion` 時不動畫。
- 改了：`src/ui/prologue.ts`、`src/ui/prologue.css`、`tests/prologue.test.ts`（+4）、README。
- tsc／vitest／build；headless Chrome 1440、390：量測洞與目標對齊、步驟 1 洞為 0、切 EN、進 1-1，0 console 錯誤。
### 12/06｜前端（Claude Code）｜首次進站互動序章（10～30 秒）
- 新檔 `src/ui/prologue.ts`／`prologue.css`：第一次進首頁、沒有任何進度時自動跳出 4 步：① 王國故事（小火精游標）② 小終端機打 `ls`（打錯有提示、可按「幫我施法」）③ 框三條路線 ④ 框開始按鈕、說明提示與 `tldr`；「出發」直接按開始按鈕進 1-1，接原本的 `tour.ts` 面板導覽與 Linux 環境介紹。
- 存 `sq_prologue_seen`；首頁「其他練習方式」加「重看序章」。首頁就地重畫（切語系）會用 `attach` 接回同一步；首頁真正關掉（進關卡）時 `closeOverlay` 收起序章，疊其他對話框時保留。
- 文案鍵 `prologue.*`（中英）。`tests/prologue.test.ts`：`ls` 判定、雙語齊全、閱讀時間估算（中文每秒 6 字／英文每秒 4 字＋操作 6 秒）須在 10～30 秒。
- 改了：`src/ui/prologue.ts`（新）、`src/ui/prologue.css`（新）、`tests/prologue.test.ts`（新）、`src/ui/app.ts`、`src/i18n/locale.ts`、README。
- tsc／vitest 41 檔 1180 passed／build；headless Chrome 1440、390 寬：走完 4 步、切 EN 停在同一步、進 1-1 出現原導覽、重新整理不再出現，0 console 錯誤。
### 12/06｜前端（Claude Code）｜自由版面：分隔線推擠、隱藏面板後的空白
- 空白的原因：`dock.ts` 直接把 `sizes` 當 `flex-grow`；有面板隱藏時看得到的比例加起來 < 1，瀏覽器只分出那部分空間（實測 1440 寬右側空 ~480px）。改成 `setFlex` 依看得到的子節點重新換算。
- 分隔線：原本只調緊鄰兩塊，一塊到 120px 就卡住、游標和分隔線脫節。新增純函式 `pushSizes`（`dock-tree.ts`）：被壓的一側由近到遠依序縮到最小（VS Code sash 行為），一律以按下時的大小計算；另外 `lostpointercapture` 也會結束拖拉。
- 改了：`src/ui/dock.ts`、`src/ui/dock-tree.ts`、`tests/dock.test.ts`（+4）、README、WORKLOG。
- tsc／vitest 1179 passed／build；headless Chrome 1440×900 拖拉橫、直分隔線逐步量測，切路線隱藏面板後版面填滿。
### 12/06｜前端（Claude Code）｜PWA 新版本提示＋自動更新
- `src/pwa.ts`：註冊後在開啟時、每 30 分鐘、切回分頁、恢復連線時呼叫 `reg.update()`。sw.js 仍是安裝完就 skipWaiting 接手；頁面收到 `controllerchange`（且原本就有 controller，排除第一次安裝）時，等新版進入 activated，再用「快取名稱是否等於這頁 app.js 的 `?v=`」判斷這頁是不是已經是新版，不是才顯示提示。
- 提示是畫面下方的按鈕「有新版本，點此更新／沒在操作時會自動更新，進度會保留」，跟著中文／EN 切換（監看 `<html lang>`，沒動 locale.ts）；樣式在獨立的 `src/pwa.css`（沒動 styles.css）。
- 自動更新：分頁在背景，或 20 秒沒有 keydown／pointerdown／input／wheel／touchstart 就重新載入；但遊戲編輯器（`.editor-text`）開著或焦點輸入框裡有字時一直等。規則在 `canAutoUpdate()`，`tests/pwa.test.ts` 4 項。
- 驗證：tsc／vitest 1179 passed／build；headless Chrome 對同一網址依序部署 A→B→C：B 8.7 秒出現提示、點擊後換成 B；C 出現提示後終端機打著 `ls -l` 等 25 秒不更新，清空後閒置自動換成 C；直接重新整理拿到新 HTML 的情況不會出現提示。手機 390 寬截圖確認樣式。

### 12/06｜前端（Claude Code）｜RPG 狀態列、帳號移到右上角、排行榜／班級／帳號拆開、首頁當底圖
- 首頁最上面新增 RPG 狀態列（`buildHud`）：角色（稱號、★、星塵幣、勳章，點了看勳章）｜咒語書、試煉工坊、藥舖、排行榜、班級｜語言、帳號。「更多」那列只剩練習方式（關卡選單、程度測驗、自由沙盒）。
- 「開發者工具」拆成兩個入口：咒語書（圖鑑＋抄寫小抄）、試煉工坊（安全試施法＋咒語鑑定）；`DevToolsView` 依分頁決定標題與顯示哪幾個分頁（`devGroupOf`），從圖鑑範例點「鑑定／試施法」會換成試煉工坊。工作區頂欄同樣兩顆。
- 雲端對話框拆成帳號、排行榜、班級三個獨立入口（`CloudView` 不再有分頁）；在排行榜／班級按「登入或註冊」會在同一個對話框登入，有返回鍵，登入成功回原頁。帳號按鈕（`makeAccountBtn`）在首頁與工作區頂欄最右邊，登入後顯示頭像字母與名稱，登入狀態變了自動更新。
- 首頁當底圖：從首頁開的對話框不再把首頁拆掉（`home` 疊層），關掉回首頁、保留捲動位置、焦點回到剛才按的按鈕；開始關卡／進沙盒才把首頁收掉。
- 修 `swapOverlay`：彈入動畫播完會加 `mo-idle`，原本比對 class 失敗，所有對話框切分頁／切語系其實都被整個重建；現在忽略 `mo-*` 比對。
- 改了：`src/ui/app.ts`、`src/ui/cloud-view.ts`、`src/ui/devtools-view.ts`、`src/ui/art.ts`（user、users 圖示）、`src/engine/dryrun.ts`（一句改名）、`src/i18n/locale.ts`、`src/styles.css`。
- tsc／vitest 1175 passed／build；headless Chrome 1440、390、320 寬，中英文，用假的雲端設定建置測過每個入口的開關、Esc、焦點與捲動。
### 12/06｜前端（Claude Code）｜PWA 補 512×512 PNG 圖示
- `public/icons/`：`icon-512.png`（app_icon.webp 最近鄰 2 倍放大）、`icon-192.png`、`icon-maskable-512.png`（#14112b 底、圖示 384px 置中，落在 maskable 安全區內）。
- `manifest.webmanifest` 換成這三張 PNG（保留 favicon.svg）；`index.html` 的 apple-touch-icon 改用 maskable 版（不透明底，iOS 不會把透明角變黑）。sw.js 預先快取清單自動包含。

### 12/06｜前端（Claude Code）｜PWA：可安裝、離線也能玩
- 新增 `public/manifest.webmanifest`（名稱、主題色、favicon.svg／app_icon 圖示）、`index.html` 加 manifest 與 apple-touch-icon。
- `scripts/pwa-plugin.mjs`（Vite 外掛，`vite.config.ts` 引用）在建置時用 `scripts/sw-template.js` 產生 `dist/sw.js`：預先快取 public/ 全部檔案與這次建置的輸出（含帶 `?v=` 的 app.js／style.css 網址），快取名稱帶 BUILD_ID，新版啟用時刪舊快取。外掛寫成 .mjs 是因為專案沒有 `@types/node`，型別在 `pwa-plugin.d.mts`。
- 快取策略：頁面導覽與 .json 先連網、離線用快取；其他同網域檔案快取優先；跨網域（googleapis、gstatic）與 `/__/` 登入頁不攔截。
- `src/pwa.ts` 只在正式建置且 http(s) 下註冊；file:// 與開發伺服器不受影響。`firebase.json` 讓 `/sw.js` 不被快取。
- tsc／vitest 1175 passed／build 通過；headless Chrome 實測：載入一次（快取 76 個檔案）→ 關掉伺服器 → 重新整理，首頁與關卡正常顯示，圖片與 `packs/extra-scenarios.json` 回 200。

### 12/06｜前端（Claude Code）｜介面動線人性化
- 首頁：「開始／繼續」主按鈕移到標題正下方（手機一打開就看得到），接著「或直接選一條路線」三張路線卡，最後「更多」一列次要功能（關卡選單、程度測驗、沙盒、開發者工具、勳章、雲端）。新玩家主按鈕寫「開始冒險：UNIX 1-1」，旁邊是「已經會一點？做程度測驗」；這一關已過關時主按鈕改成「下一關：…」，不再帶回做完的關卡。
- 關卡任務區：新增「目前目標」列（第一個未完成線索＋進度），讀劇情時固定在任務區頂端，點了捲到任務清單，清單在畫面上時淡出、全部完成後收起。導覽／Linux 簡介移進上方玩法導引框（「不熟操作？」），底部操作列只留提示與重新開始，不再折成兩行。
- 終端機：還沒下過指令時輸入框顯示「輸入指令後按 Enter（不知道打什麼？輸入 hint）」。
- 改了：`src/ui/app.ts`、`src/ui/terminal.ts`、`src/i18n/locale.ts`（7 個新字串，中英都有）、`src/styles.css`（最後一段）。
- tsc／vitest 1175 passed／build 通過；headless Chrome 1440 與 390 寬、中英文截圖確認首頁、關卡、過關後回首頁的流程。

### 12/06｜前端（Claude Code）｜emoji 改實心圖示
- `src/ui/art.ts` 的 `ICONS` 新增 16 個實心圖示（tools、quiz、trophy、book、flask、search、sparkle、warning、grid、compass、terminal、play、medal、bag、upload、download），`map`／`box` 改成實心。
- 取代 `app.ts`、`devtools-view.ts`、`cloud-view.ts` 的介面 emoji，並替原本只有文字的按鈕補圖示；終端機輸出拿掉 ✨⚡📖⚠ 等裝飾（保留 ✓／✔／✗ 這類模擬真實 CLI 的符號）；小抄匯出改 `[x]`／`[ ]`（`tests/devtools.test.ts` 同步）。尺寸與獎牌配色在 `styles.css` 最後一段。
- tsc／vitest 1175 passed／build 通過；headless Chrome 首頁截圖確認圖示正常顯示。

### 12/06｜前端（Claude Code）｜手機點擊藍色高亮
- `src/styles.css` 在 `html` 加 `-webkit-tap-highlight-color: transparent`（會繼承，涵蓋全站），手機點擊不再出現整片藍色框；`:focus-visible` 鍵盤焦點框不受影響。

### 12/06｜前端（Claude Code）｜JS 彈簧動畫改成 CSS 動畫
- `src/ui/motion.ts` 從彈簧物理引擎改成只加減 class（`mo-in`／`mo-out`／`mo-shake`／`mo-press`／`mo-release`）與設定起訖姿勢 CSS 變數；動作由 `styles.css`「動畫回饋」段的 `@keyframes` 畫出，彈簧手感用原本參數模擬後取樣成 `linear()` 曲線（`--mo-spring-*`）。
- 按壓縮放改由 CSS 變數 `--press-scale` 分級（一般 0.95、小按鈕 0.91、關卡按鈕等大元件 0.98）；分頁（`[role=tab]`、`.track-tab`、`.dt-tab`、`.li-tab`、`.tab`）不再縮放。彈入結束加 `mo-idle`，避免 `.modal` 的 `rise` 進場動畫重播。
- 實測（headless Chrome）：彈入／離場／按下／放開回彈／搖晃都由 CSS 動畫播放，`requestAnimationFrame` 呼叫 0 次；各對話框分頁列 1280／390 皆 0 位移、0 錯誤。tsc／vitest 1172 passed／build 通過。

### 12/06｜Claude Code｜精簡介面文案
- 首頁移除背景敘述；關卡與沙盒橫幅移除重複說明，任務區、路線與沙盒標籤改用直接、專業的繁中／英文。保留導覽、操作提示與關卡教材。
- 驗證：npm run build（含 tsc --noEmit）通過；規定的原始碼與 dist 金鑰掃描零命中；未執行測試。
- 變更：src/ui/app.ts、src/i18n/locale.ts、README.md、logs/frontend.md、WORKLOG.md。
- Git：尚未提交。開工同步 main 因工作目錄已有 package-lock.json 修改而未完成；保留該既有變更。


### 12/06｜後端（Claude Code）｜Firebase Hosting 部署設定
- 新增 `firebase.json`：網站目錄 `dist/`、部署前自動 `npm run build`、`index.html` 不快取，並一起部署 `firestore.rules`；`.gitignore` 加 `.firebase/`。README「雲端功能（選用）」改寫為 Firebase Hosting（建議）與 Cloudflare 兩種部署方式。
- 注意：用 `.env` 建置的 `dist/` 會含 Firebase 網頁金鑰，打包比賽 zip 前要移走 `.env` 再 build。
- 尚未實際部署（需要隊友提供 Firebase 專案、執行 `firebase login`）。

### 12/06｜後端（Claude Code）｜選用雲端功能：雲端存檔、排行榜、導生監控
- 只在建置時有 `VITE_FIREBASE_API_KEY`、`VITE_FIREBASE_PROJECT_ID` 才出現首頁「🏆 排行榜與班級」；沒設定（含比賽繳交包）完全不連網、不顯示。部署步驟見 README「雲端功能（選用）」。
- 新增：`src/cloud/`（`config`、`value` Firestore 欄位轉換、`model` 進度合併與班級代碼、`api` REST 呼叫、`service` 同步／排行榜／班級）、`src/ui/cloud-view.ts`、`firestore.rules`、`.env.example`、`tests/cloud.test.ts`（11 項）。小改：`src/game/storage.ts` 加 `onSave` 存檔通知、`src/ui/app.ts` 首頁按鈕與對話框、`src/styles.css` 檔尾樣式。
- 驗證：tsc／vitest 40 檔 1174 passed／build 通過；headless Edge 截圖確認對話框。尚未接真的 Firebase 專案實測（需要隊友建立專案、貼規則、設 Cloudflare 環境變數）。

### 12/06｜前端（Claude Code）｜按鈕回饋時介面元素不位移
- 原因：對話框垂直置中，各分頁／答題後內容高度不同，整個視窗跟著上下跳；關卡選單與勳章藥舖切分頁是整個重開，會重播彈出動畫、捲動歸零。
- 修正：`.sheet .modal`、勳章藥舖、Linux 環境介紹、程度測驗改固定高度（框內捲動）；`openOverlay` 遇到同一個對話框重畫時改呼叫 `swapOverlay` 就地替換（不播動畫、保留捲動與焦點，換分頁時分頁列不動）；開發者工具換分頁同樣處理。
- 實測（headless Chrome，1280×800／390×844）：修正前程度測驗作答後選項上移 79px、Linux 介紹分頁列最多移 78px、開發者工具分頁列最多移 164px；修正後各分頁列、選項、頁尾 0 位移，0 錯誤、0 橫向溢位。tsc／vitest 1141 passed／build 通過。commit 8e75a7c。

### 12/06 00:58｜前端（Claude Code）｜程度測驗：用介面引導、精簡文字
- 依隊友要求「用介面引導、用一般專業用語、除教學內容外不放多餘說明」：拿掉開頭說明段與結果頁備註；按鈕改成「下一題／查看結果／開始／重新測驗／返回」；回饋改「正確／正確答案：A」＋解說；選項「不確定」。
- 介面引導：上方 UNIX／Bash／Git 三段進度格（目前題亮色、答對綠、答錯紅）；選項字母鍵 A–D 或 1–4 直接作答、答完焦點移到「下一題」可按 Enter；首頁沒有任何過關紀錄也沒做過測驗時，「程度測驗」按鈕外框突顯。
- 測試：tsc／vitest 1141 passed／build；headless Chrome 1280／390 用滑鼠與鍵盤混合作答完整跑過，0 錯誤、0 溢位。

### 12/06 00:35｜前端（Claude Code）｜首頁「程度測驗」：新玩家確認自己的程度
- 入口：首頁「📝 程度測驗」按鈕。12 題選擇題（UNIX／Bash／Git 各 4 題，由淺到深，最後一個選項固定是「不確定」），每題答完立刻顯示對錯與解說；結果頁列出各路線程度、答對數、建議起點章節，按鈕直接從該章第一關開始，可重新測驗。
- 建議規則：各路線答對 0～4 題對應章節表 `RECOMMEND`（UNIX 1/2/3/5/7、Bash 1/2/3/4/4、Git 1/2/3/4/4）；結果存 localStorage `placement`。切中英文時保留作答進度。
- 程式：`src/game/placement.ts`（題庫＋計分）、`src/ui/placement-view.ts`（畫面）、`src/ui/app.ts`（入口、overlay `placement`、切語系重畫）、`src/styles.css` 檔尾。
- 測試：`tests/placement.test.ts` 6 項；tsc／vitest 1136 passed／build 全過；headless Chrome（file://）1280 與 390 實測完整作答與「從第 N 章開始」，0 錯誤、0 溢位。

### 12/05 23:40｜簡報設計師（Claude Code）｜README 新增「61 關在教什麼？」初學者對照表
- 內容：白話解釋終端機／UNIX／Bash／Git；三條路線各一張章節表（劇情章名 → 其實在學 → 難度），每關對照收在可展開的 details 裡（關名 → 實際技能 → 主要指令），資料取自 `src/game/levels*.ts` 的 61 關。
- 只改文件，沒動程式。
- 下一步：Demo 簡報骨架（12/6 16:00 前），正在向各隊友收集 AI 協作方法與過程。進度記在 `logs/slides.md`。

### 12/05 23:59｜前端工程師（Claude Code）｜開發者工具：危險指令預演室、指令總表（執行過亮起）、指令拆解器、匯出小抄
- 目的：補強 Track 01 Build for Builders「放大開發者能力的工具」這一面（展示時可講：新手學、在職開發者先預演、學過的帶走）。
- 入口：首頁「🛠 開發者工具」、頂欄 🛠 按鈕；對話框內四個分頁。
- 程式：`src/engine/cmdexplain.ts`（切詞、逐段說明、風險規則、`commandKeysOf`）、`src/engine/dryrun.ts`（複製世界執行、檔案／Git 差異）、`src/game/devtools.ts`（示範專案世界、指令總表 88 項、已學會存 localStorage `learned-commands`、從已過關關卡補記、Markdown 小抄）、`src/ui/devtools-view.ts`（畫面，中英文）、`src/ui/app.ts`（入口＋`submit()` 成功執行後記錄已學會）、`src/styles.css` 檔尾。
- 測試：`tests/devtools.test.ts` 18 項；tsc／vitest 1021 passed／build 全過；headless Chrome（file://）實測 1440 與 390：預演 reset --hard、rm -rf *、終端機打指令後總表亮起、拆解器、匯出，0 錯誤、0 外部請求、手機 0 溢位。
- 注意：CSS class 不要用 `risk-head` 這類會出現「s k -」連在一起的名稱，金鑰掃描會誤判（已改成 `dt-riskbar`）。`dist/assets/images/items/flame_aurora.webp` 二進位內容碰巧命中掃描規則，是原本就有的圖片。
- 下一步（可選）：預演室加「接續預演」（在上一次結果上繼續跑）；拆解器的選項說明可再擴充（`FLAG_DESC`）。

### 12/05 21:50｜Antigravity AI 助手（agy）｜修復 `中文 / EN` 切換時未即時重繪的區塊
- 修復 `showTitle()` 與 `showShortcuts()` 漏設 `overlayKind` 導致在首頁或快速鍵視窗點切換不更新的問題；`switchLocale()` 補齊即時重繪終端機開場橫幅（`.line.banner`）、行內過關卡（含 `win.coinsEarned` 雙語）、Dock 分頁標題（`dock.refreshLocale()`）、終端機控制項（`term.refreshLocale()`）與網頁標題。驗證：`tsc`、vitest 1004 passed、`build` 全過。

### 12/05 21:44｜Antigravity AI 助手（agy）｜英文版殘留中文全清（變數盒子／資料夾樹／分支圖＋61 關純英文劇情與雙語判定）
- 雙語化 `src/ui/vars.ts`、`src/ui/fstree.ts`（含 27 個資料夾英文註解與語系簽章快取）、`src/ui/graph.ts` 與 `src/ui/app.ts`（重設版面／沙盒橫幅與即時 `refresh()`）。
- 放寬 `levels-unix.ts`／`levels-unix-adv.ts`／`levels-bash.ts`／`levels-git.ts` 共 17 關過關檢查以同時接受中英文內容，並清除 `src/i18n/levels-en-*.ts` 全 61 關所有殘留中文字元（如 `bash-4-3` 的 `[ALERT]`／`[OK]`）。
- `tests/i18n.test.ts` 新增全 61 關英文內容零中文字元斷言及英文解答實跑過關測試。驗證：`tsc --noEmit`、vitest 1004 passed / 16 skipped、`npm run build`、金鑰掃描 0 命中。

### 12/05 21:35｜Antigravity AI 助手（agy）｜英文版全 61 關劇情、關卡名稱、章節與冒險筆記線索完整翻譯
- 新增 `src/i18n/levels-en-types.ts`、`levels-en-unix.ts`（30 關含 3 關 Vim）、`levels-en-bash.ts`（15 關）、`levels-en-git.ts`（16 關）與 `levels-en.ts`（含 15 章節名稱／副標、7 角色名、18 項路線稱號與雙語查詢函式）。
- 串接至 `src/ui/app.ts`、`src/i18n/locale.ts`（移除英文版「劇情仍為繁中」提示，補齊終端機橫幅／STEP 2 標題／線索達成回饋雙語）與 `src/game/hints.ts`（第 1 層方向提示雙語）；切換 `中文 / EN` 即時更新所有關卡名稱、劇情、冒險筆記、選單與過關卡。
- 於 `tests/i18n.test.ts` 新增 61 關全覆蓋自動測試（驗證筆數 1:1、零殘留 `**`、線索無洩題）。驗證：`tsc --noEmit`、vitest（專案 31 檔 1003 passed / 16 skipped）、`npm run build` 全過，金鑰掃描 `src`/`tests`/`dist` 0 命中。

### 12/05 22:55｜前端工程師（Claude Code）｜help 與 man 清單的指令也可以點
- `help`、`man git`、`man bash` 每一行的用法都是連結，點了在終端機顯示 `man <指令>`；man 頁最後加一行「看更多範例：tldr <指令>」可再點。只顯示，不執行、不算嘗試，也不觸發關卡的 `man` 目標。
- 做法：`commands.ts` 把 man 抽成 `manLines()`，清單行共用 `docListLine()`（用法太長時至少留一格空白）；`Seg` 加 `via`；`terminal.ts` 的 `onLink(name, via)`；`app.ts` 的 `showDocLink()`。
- 驗證：tsc／vitest 1002 passed／build 全過；headless Chrome 實測 help→man、man git→man git commit、man→tldr 都正確、0 錯誤。

### 12/05 21:10｜資安修補（Claude Code）｜第二輪：萬用字元卡死、展開爆量、權限繞過、偽造 tar、檔案系統總量
- **卡死**：`[[ x == *a*a*a…b ]]`、`case`、`${x%…}`、`${x//…}`、`ls *a*a…`、`.gitignore` 原本把萬用字元轉成 RegExp，28 個字就要 4 秒、再長就卡死；改用 `src/engine/glob.ts` 線性比對（字串長 × 樣式長），`${x#…}`／`${x%…}` 一次掃描。`{a,b}{a,b}…` 大括號展開上限 10 萬個字。
- **當掉**：整個檔案系統加總上限 2000 萬字（原本複製幾百份大檔後，存檔時 `JSON.stringify` 失敗，之後每個指令都丟例外）；`source`／`eval` 自己呼叫自己、括號太多層改成清楚說明。
- **權限繞過**（以 `unix-3-1` 的 `/root`、`/etc/kingdom.conf` 實測）：`chmod` 只有擁有者或 root 可改；`cp`、`tar -c` 要能讀來源；`mkdir`、`ln -s`、`mv`、`tar -x`、`ssh-keygen -f` 要能寫目的地資料夾；`ssh-keygen` 不再把既有資料夾改成 700；tar 封存檔內容驗證型別。
- **特殊名稱**：`__proto__`／`constructor` 當指令不再印出 `[object Object]`；資料夾樹遇到叫 `constructor` 的資料夾不會當掉（`fstree.ts`）。
- 測試：新增 `tests/security-2.test.ts`（13 項）；`tsc`、vitest、build 全過，全 61 關參考解法仍三星。
- 給後端：`src/engine/explain.ts` 第 327 行 `WINDOWS_ALIASES[lower]` 也要改成 `hasOwnProperty` 檢查（本機有人正在改這個檔，我沒動）。

### 12/05 22:50｜前端工程師（Claude Code）｜UI 動畫回饋（彈簧物理）
- 新增 `src/ui/motion.ts`：阻尼彈簧（半隱式歐拉、固定 1/240 秒小步、保留速度可中途反轉），提供 `animate`／`popIn`／`popOut`／`shake`／`bump`／`installPressFeedback`。只寫 `scale`／`translate`／`rotate`／`opacity` 個別屬性，動畫結束自動清掉 inline style；`prefers-reduced-motion` 直接跳到終點。
- 接上：所有按鈕（含分頁、`[role=button]`、`summary`）按壓縮放＋放開回彈（大元素縮得少，Vim 畫面不套用）；`openOverlay` 彈入、`closeOverlay` 縮小淡出後才移除（`.leaving` 期間 `inert`，換對話框時不播離場）；首頁點背景搖一下；`toast`、成就橫幅彈簧滑入滑出；指令失敗時輸入列輕搖。
- 驗證：tsc／vitest 999 passed／build 全過；headless Chrome 1440 實測對話框彈入有回彈、離場淡出後移除、焦點回終端機、按壓縮放、搖晃衰減、減少動態效果時不動、0 錯誤 0 外部請求。

### 12/05 22:20｜前端工程師（Claude Code）｜tldr 指令名可點擊，點了顯示該指令說明
- `tldr`、`tldr git`、`tldr bash` 清單裡的指令名變成連結（虛線底線、hover 高亮、可 Tab 到再按 Enter），點了在終端機印出 `tldr <指令>` 的說明；不執行、不填入、不算嘗試。
- 做法：`commands.ts` 把 tldr 抽成 `tldrLines()`／`findTldrDoc()`；`Seg` 加 `link`；`terminal.ts` 渲染 `data-tldr` 並提供 `onLink`；`app.ts` 的 `showTldr()` 接上。新測試 `tests/tldr-link.test.ts`。
- 驗證：tsc／vitest 979 passed／build 全過（乾淨 worktree，已 rebase 到含快速鍵的 main）；headless Chrome 實測點擊與 Enter 都會顯示說明、0 錯誤。

### 12/05 20:57｜前端工程師（Claude Code）｜鍵盤快速鍵＋`sudo !!`
- 做了：① Esc／點外面關所有對話框、F1 快速鍵表（中英文）、Alt+H／M／B、打字自動回終端機；② 終端機 `!!`、`sudo !!`、`!$` 歷史展開（`src/engine/histexpand.ts`），`tldr sudo`、`tldr history`、權限不足小卡都會教 `sudo !!`。
- 驗證：`tsc`、vitest 974 passed／16 skipped、`build` 全過；Playwright 1440 實測 20/20。
- 下一步：手機 390／320 實測對話框與快速鍵表版面。

### 12/05 21:50｜前端工程師（Claude Code）｜自由版面 v2：比照 VS Code 的分頁群組、版面邊緣停靠、最大化＋修死角
- 玩法：拖面板標題列或分頁 → 別的群組上下左右＝分割；中間或分頁列＝合併成分頁（可重排）；最外圈 28px（含畫面下緣留白）＝停靠到整個版面那一側（佔 30%）；雙擊標題列／分頁＝最大化，再雙擊還原；Esc 取消拖曳。
- 修正（重新檢視 v1 時找到）：①放置判定改成依座標找「所在或最近」的群組，分隔線上、面板間空隙、畫面下緣都有目標 ②靠邊範圍至少 56px，矮面板也拉得到上下 ③只有面板顯示狀態真的改變才重畫，並保留焦點與捲動（換關不再讓終端機失焦）④觸控 `touch-action` 改在 CSS 先設好 ⑤分隔線以按下位置計算位移，夾到最小值後不會漂移。
- 檔案：`src/ui/dock-tree.ts`（群組模型＋`dockToRoot`／`zoneAt`／`rootEdgeAt`）、`src/ui/dock.ts`、新增 `src/ui/dock.css`、`tests/dock.test.ts`（17 項）。存檔 key 改 `dockLayout.v2`（舊格式自動改用預設）。
- 未動 `app.ts`／`styles.css`（另一個前端 session 正在改）。`styles.css` 檔尾的 `.dock-leaf` 規則已不再使用，等那邊提交後可清掉。
- 驗證：乾淨 worktree 只套本次 4 檔：tsc、vitest 951 passed／16 skipped、build 全過；headless Chrome 實測停靠最下方、合併分頁、切換分頁、拖出分頁、拖到分隔線、最大化／還原、換路線隱藏分支圖、重整保留，0 錯誤。
- 另修（重要）：上游合併 `ab24342` 讓 `styles.css` 多語系區塊少了兩個 `}`，之後所有規則（含桌機 dock 版面）都被吞進 `@media (max-width: 640px)`，桌機整頁被撐開捲動、拖曳失效；已補回。dock 的面板名稱／提示改為繁中／EN 雙語（沿用 `panel.*` key，切換語系自動重畫）。

### 12/05 21:20｜資安修補（Claude Code）｜假金鑰被部署金鑰掃描誤判：清掉原始碼裡的金鑰前綴字樣，並把規則寫進 AI 指引
- 原因：`tests/security-network.test.ts` 的假金鑰雖已改成執行期拼接，AWS 前綴仍整段寫在一個字串裡；`src/engine/security.ts` 的偵測正規式與提示文字也直接寫出前綴，部署系統的金鑰掃描會誤判。
- 改法：偵測正規式的前綴改寫成字元類別（行為不變）、提示文字不寫前綴；測試的假金鑰把前綴本身也拆開拼接。
- 規則：CLAUDE.md／AGENTS.md／GEMINI.md「必守」新增一條：測試或範例用的假金鑰也不能長得像真金鑰，附寫法與推之前的檢查指令。
- 驗證：`tsc --noEmit` 0 錯誤、vitest 27 檔 955 passed／16 skipped、`npm run build` 通過；src／tests／dist 金鑰樣式掃描 0 命中。

### 12/05 20:44｜前端工程師｜可擴充多語系架構（繁中／EN 即時切換）＋沙盒網路延遲引導與資安／i18n 說明（額度收尾，待補 Playwright 實測）
- 做了：① 新增 `src/i18n/locale.ts` 與 `tests/i18n.test.ts`，於首頁與頂欄加入 `中文 / EN` 即時切換並雙語化整個應用程式外殼 UI（維持 61 關長劇情與 clue 為繁中，英文模式於 STEP 1 顯示標示）；② 補充 `webapp` 與 `docker-deploy` 網路除錯／延遲演練方向與 `README.md` 資安／i18n 架構說明。未碰 `src/engine/`。
- 驗證：`tsc --noEmit` 0 錯誤、`vitest` 24 檔 914 passed / 16 skipped、`npm run build` 通過；因 8% 額度收尾，Playwright 1440／390／320 實測留待下一棒補跑。
### 12/05 21:00｜資安修補（Claude Code）｜修掉資安檢查找到的卡死／當掉問題與 4 項玩家作弊漏洞
- **卡死／當掉**：玩家的正規表示式（`grep`／`sed`／`awk`／`[[ =~ ]]`）改由 `src/engine/regex.ts` 的 `userRegExp()` 建立，擋下 `(a+)+` 這類「量詞套量詞」寫法（原本會讓分頁永久卡死）；`src/engine/limits.ts` 設上限：變數 100 萬字、檔案 200 萬字、`printf` 欄寬 1 萬、一次輸入 2 萬字，超過就印錯誤停止（原本 `printf "%999999999s"`、迴圈倍增字串會丟出例外讓指令沒反應）；`Game.run`／編輯器／Vim 存檔再包一層，模擬器內部出錯也只印錯誤訊息。
- **存檔驗證**：`badges.ts` 的 `sanitizeRewards()`、`game.ts` 的 `loadProgress()` 讀檔時檢查型別（coins 被改成 HTML 會變回 0，修掉 self-XSS）；關卡存檔壞掉時直接重開該關，不讓遊戲開不起來。
- **作弊漏洞**：① `tldr x; 真正指令…` 不再免計數；② 用 `;`／`&&`／`||` 串起來的每一段各算一個指令（管線、整段 for／if 仍算一個）——因此 `bash-1-3` 三星門檻 6→8、`bash-2-1` 3→4，全 61 關參考解法仍三星；③ `typed()` 改看 `codeView()`：去掉 `#` 註解、here-doc 內文、echo／printf 的參數（保留 `$變數`和導向），`echo "grep …"`、`# MANA=35` 不能再假造過關（`bash-2-1` 的 if 判斷改用 `typedWithText`）；④ 文物保護先解析符號連結，`ln -s 文物 x; echo > x` 不能再繞過。
- 測試：新增 `tests/security.test.ts`（24 項，含全 61 關參考解法三星回歸）；`tsc`、vitest、build 全過（數字見 `logs/security.md`）。
- 沒處理：CSP（平台用沙箱 iframe／`file://` 開，`'self'` 可能擋掉自己的腳本，風險大於效益）；直接改 localStorage 刷星塵幣（純前端無法防，只做型別檢查）。
- 給前端：過關卡的「星數規則」文字（`app.ts`）可以補一句「用 `;`／`&&` 串起來的每段各算一個指令」，我沒動 `app.ts`。

### 12/05 20:40｜前端工程師（Claude Code）｜VS Code 式自由版面：面板拖曳停靠＋拖拉調整長寬
- 桌機（>1100px）：按住任一面板標題列（終端機、資料夾樹、變數盒子、分支圖；劇情面板多一條「劇情與冒險筆記」標題列）拖到別的面板 → 靠邊 28% 內停靠到上／下／左／右，中間＝互換。拖曳中顯示預覽框，Esc 取消。
- 分隔線可拖拉調整長寬（最小 140px），方向鍵微調、雙擊平分；版面存 localStorage `dockLayout`，頂欄「重設版面」恢復預設三欄。
- 程式：`src/ui/dock-tree.ts`（純版面樹邏輯）、`src/ui/dock.ts`（DOM／拖曳）、`tests/dock.test.ts`（9 項）；`app.ts` 只改 stage 組裝與頂欄按鈕。≤1100px 自動還原原本固定版面，手機分頁不受影響。
- 修正：桌機 `.tabs` 為 `display:none` 時 stage 會落在 grid 的 auto 列，dock 模式指定 `grid-row: 3`。
- 驗證：`tsc`、vitest（919 passed／16 skipped）、build 全過；headless Chrome 實測拖曳停靠、分隔線調整、重新整理後保留、縮窄回原版面，0 console error。

### 12/05 19:41｜專案管理員｜合併離線 Docker 引擎＋修復 Vim Windows 注音 IME＋更新交接總覽（`37d6835`、`5b35c1a`）
- 做了：① 零衝突合併後端純離線 `docker`/`docker compose` 引擎（`781e062` → `37d6835`），實測 `docker-deploy` 沙盒 13 步全通；② 依 Sean 回報移除過關 `next` 提示（`a0296b4`）並修復 `src/ui/vim-view.ts` Windows 注音 IME 組字預覽／防中斷緩衝／跟隨游標定位／NORMAL 中文輸入法提示（`5b35c1a`）；③ 同步更新 `WORKLOG.md`「目前狀態」與 `logs/pm.md` 待辦清單，方便新隊友拉取後直接接手。
- 驗證：`tsc --noEmit`、vitest 23 檔 **910 passed / 16 skipped**、`npm run build` 全過；待 Sean 實機驗證 Windows 注音與推送最新提交上 GitHub。

### 12/05 19:31｜前端工程師｜資料夾樹效能優化＋進階沙盒場景（Web／Docker／Shell 自動化）＋Vim 提示失焦 P1 修復
- 做了：① `src/ui/fstree.ts` 新增快照簽章快取（唯讀指令 0 DOM 重繪）、資料夾展開折疊與超過 24 項分批顯示；② 升級 `webapp`（反向代理 `nginx.conf`＋`api/app.conf`＋`healthcheck.sh`）並新增 `docker-deploy` 與 `shell-auto`（24 檔自動化歸檔挑戰）沙盒場景；③ 新增 `focusActiveInput()` 修復開 Vim 後點提示／關彈窗失去鍵盤焦點的 P1 bug。未動 `src/engine/`。
- 驗證：`tsc --noEmit` 0 錯誤、`vitest` 22 檔 902 passed / 16 skipped、`npm run build` 通過；Playwright 1440／390／320 實測 30/30＋Vim 焦點 10/10 全過並目視截圖。

### 12/05 19:07｜前端工程師｜4 項體驗升級（深度錯誤分析接線＋成就視覺化＋沙盒實戰場景＋新手導覽）
- 做了：① `why.ts`/`app.ts` 接入 `env` 與「技術原理」列；② 實作成就解鎖動態橫幅（不搶焦點）＋殿堂總／分類／單枚進度條（`badgeProgress`/`badgeSummary`）；③ 擴充 3 個純離線沙盒實戰場景（部署 Web 伺服器／線上事故排障／Git 團隊協作衝突）；④ 新增純新手第 1 關 4 步非阻擋互動導覽（`src/ui/tour.ts`）與「導覽」重看按鈕。
- 驗證：`tsc --noEmit` 0 錯誤、`vitest` 22 檔 900 passed / 16 skipped、`npm run build` 通過；Playwright 1440／390／320 實測 39/39 通過並目視截圖。

### 12/05 18:58｜前端工程師｜內建互動式 Vim 編輯器＋3 關 Vim 教學關卡（全站 61 關）
- 做了：實作純引擎 Mini-Vim 狀態機（`src/engine/vim.ts`，含 NORMAL／INSERT／COMMAND／SEARCH、多步 undo、`/搜尋`、`:q` 未存擋 `E37`、受保護／唯讀阻擋寫入與 `-c` 批次模式）、獨立 `vim`/`vi` 指令與 `tldr`/`man`／沙盒手冊整合、終端機內嵌介面 `src/ui/vim-view.ts`（含中文 IME 與手機 `Esc`/`:`/方向鍵單列輔助鍵），並於 UNIX 第 6 章新增 `unix-6-5`～`6-7` 三關 Vim 教學（全站 15 章 61 關，保留舊 58 關與 `edit` 零回歸）。
- 驗證：`tsc --noEmit` 0 錯誤、`vitest` 21 檔 892 passed / 16 skipped（含 `vim.test.ts` 與 `qa-levels`/`clues`/`dom`/`protect` 全過）、`npm run build` 通過；Playwright 1440／390／320 實測 27/27 通過並目視截圖。

### 12/05 18:43｜前端工程師｜過關改為終端機行內卡片＋支援輸入 `next`／`replay`／`map`（`f84830d`）
- 做了：取消過關全螢幕彈窗，改於終端機底部冒出行內卡片（`.term-win-card`，保留小火精、星數、指令數與星數規則、獎勵、結語、學到的咒語與按鈕），自動捲到底部與保持終端機聚焦；新增 `src/game/nav-cmd.ts` 支援過關後輸入 `next`／`replay`／`map`（未過關打 `next` 給友善提示，過關後可繼續自由探索）。
- 驗證：`tsc --noEmit` 0 錯誤、`vitest` 20 檔 862 passed / 16 skipped、`npm run build` 通過；Playwright 1440／390／320 實測 24/24 通過並目視截圖。
- **12/05 18:34｜後端工程師**：完成 WORKLOG 0.6、`STORY_REVIEW_1926db6.md` 全數 P0～P3 與全部 12 項高優先 QA 模擬器差異（共 20 項 `it.skip` 轉正，未重做 `explain.ts`）——① 普通學徒 `ls`/`cd`/`tree`/`find`/`grep`/`head`/`tail`/`wc`/`sort`/`uniq` 存取 `/root` 一律回權限不足（`sudo` 正常）；② 放寬 `unix-2-1`～`2-4`、`unix-3-2`、`unix-6-3`、`bash-2-3` 過關判定，修正 `git-2-4` 開場誤判 P0 與 `badges.ts` P2/P3，新增 `tests/qa-freedom.test.ts`（8 項）；③ 修復 `curl -o/-O`/長選項、`tar -C`、`grep`/`sed` 預設 BRE 與 `&`/`\1`/`;`/`s///2`、`jq .[0]`/`[-1]`/陣列報錯、`ln -s` 資料夾穿透、`test -L`、`sudo cd`/`sudo echo >`/唯讀目錄寫入、heredoc 展開 `$( )`/`$(( ))`/`\$`、`awk` 串接/`$NF`/`&&`/`||`/算術優先序/`~`。驗證：`tsc --noEmit`、vitest 19 檔 **857 passed / 16 skipped**、`npm run build` 全過，0 簡體字（因本機 Windows Schannel `SEC_E_UNTRUSTED_ROOT` 尚未推上遠端，已提交於 `wt-qa` 分支 `qa/tests`）。
- **12/05 18:26｜遊戲敘事與音訊設計師**：Git 路線 16 關改成「看劇情就能自己推理」——改寫 `src/game/levels-git.ts` 的 `story` 並為 62 個目標補上劇情式子任務 `clue`（8～20 字、不含指令／參數／路徑／檔名，順序對應 `check`），至此三路線 58 關共 200 條 clue 全數補齊。只改 `story`／`clue`。驗證：`tsc --noEmit`、vitest 18 檔 829 passed／36 skipped（含 `clues.test.ts`、`dom.test.ts`）、`npm run build` 全過，零簡體字、零 Terminus 禁詞、無 `less`。下一步：完成勳章對照與全案掃描，產出 `Shared\haquaso-story\STORY_REVIEW_1926db6.md` 交給前端與專案管理員。
- **12/05 18:24｜遊戲敘事與音訊設計師**：Bash 路線 15 關改成「看劇情就能自己推理」——改寫 `src/game/levels-bash.ts` 的 `story` 並為 50 個目標補上劇情式子任務 `clue`（8～20 字、不含指令／參數／路徑／檔名，順序對應 `check`）。只改 `story`／`clue`。驗證：`tsc --noEmit`、vitest 18 檔 829 passed／36 skipped（含 `clues.test.ts`、`dom.test.ts`）、`npm run build` 全過，零簡體字、零 Terminus 禁詞、無 `less` 指令。下一步：Git 16 關劇情改寫＋clue，再產出 `Shared\haquaso-story\STORY_REVIEW_1926db6.md`。
- **12/05 18:01｜Antigravity AI 助手（agy）**：完成 WORKLOG 0.5 關卡檔案與地點保護機制（不動敘事進行中的 `levels-bash.ts`/`levels-git.ts`）——新增 `src/engine/protect.ts`、`src/game/protect-rules.ts` 與 `Level.protected?: string[]`，自動保護全 58 關初始地點與重要文物（只放行劇情指定要刪／搬／改的檔案，玩家自建檔案仍可自由刪改）；統一攔截 `rm`/`rm -r`/`rm -rf`/`rm *.txt`/`mv`/`cp` 蓋檔/`>`/`>>`/`git rm`/`find -delete`/`sed -i`/`gzip`/`ln -sf`/`tar -x`/`edit`；實作真實互動式 `rm -i`（`(y/n)?` 提示）與 `rm -r` 刪非空自建資料夾風險提醒，並於 `explain.ts` 補保護拒絕說明卡片；新增 `tests/protect.test.ts`（7 項，驗證全 58 關 `rm -rf *`、`rm -rf ~/*`、`rm -r ..` 後受保護檔不消失且重新開始皆可過關）。驗證：`tsc --noEmit`、vitest 18 檔 829 passed / 36 skipped、`npm run build` 全過。
- **12/05 17:45｜Antigravity AI 助手（agy）**：依 Sean 需求全面移除所有互動音效與靜音按鈕——刪除 `src/ui/audio.ts`、`public/assets/audio/`（10 檔 `sfx_*.mp3`）與 `dist/assets/audio/`，移除 `src/ui/app.ts` 內全部 `AudioManager` 呼叫與 `.audio-btn`。驗證：`tsc --noEmit`、vitest、`npm run build` 全過。
- **12/05 17:40｜Antigravity AI 助手（agy）**：依 Sean 需求移除背景音樂（清除 `src/ui/audio.ts` 內的 Web Audio API Lo-Fi 配樂合成器與 `src/ui/app.ts` 的 `setBgm()` 呼叫，按鈕標籤改為「開啟音效」），保留 10 項互動音效。驗證：`tsc --noEmit`、vitest、`npm run build` 全過。
- **12/05 17:34｜Antigravity AI 助手（agy）**：完成兩項 UI/UX 優化——① 修復 `src/ui/dom.ts` `rich()` 粗體內含行內程式碼（如 `**定位術 \`pwd\`**`）時漏出原始 `**` 的渲染問題，新增 `tests/dom.test.ts` 掃描全 58 關零殘留（`9c5903f`）；② 重排左側任務看板（`src/ui/app.ts`、`src/styles.css`）為「① 先讀劇情找咒語 → ② 照冒險筆記施法」步驟引導列、**STEP 1 先讀劇情**（預設展開）→ **STEP 2 冒險筆記**→ 底部固定 `提示`／`重新開始` 操作列，並同步更新終端機開場引導（`31f1469`）。驗證：vitest 17 檔 822 passed / 36 skipped、`tsc --noEmit`、`npm run build` 全過。
- **12/05 17:24｜Antigravity AI 助手（agy）**：接手完成前端與後端暫停的 3 項任務（避開敘事進行中的 `levels-bash.ts`/`levels-git.ts`）——① 修正手機 P1 版面撐寬（`.app` 加 `grid-template-columns: minmax(0, 1fr)`）、手機端終端機 16px 字級防 iOS 放大與行動端 `Tab`/`↑`/`↓`/`^C` 輔助鍵、刪除未使用的 3 首 `public/assets/audio/bgm_*.mp3`（省 1.35 MB）、清除 `extra-commands.ts` 壓縮後殘留的 `PRIVATE KEY` 字樣；② 實作錯誤分析引擎 `src/engine/explain.ts`、`tests/explain.test.ts`（7 項）、防暴雷卡片 `src/ui/why.ts` 並接入 `src/ui/app.ts`（`terminal.ts` 點擊略過 `details/summary`）；③ 實作三路線自由沙盒練習模式 `src/game/sandbox.ts`、`tests/sandbox.test.ts`（4 項），首頁與頂欄可進入、無目標／不算星／不給幣／不解勳章、純閱讀咒語手冊與一鍵重置世界。驗證：vitest 16 檔 820 passed / 36 skipped、`tsc --noEmit`、`npm run build` 全過，`dist` 零金鑰關鍵字殘留。
- **12/05 16:55｜後端工程師（QA 測試）**：新增新指令引擎對照測試 `tests/qa-text-tools.test.ts`（find／xargs／sed／awk／jq／curl 離線，含不連網檢查）、`tests/qa-system.test.ts`（tar／gzip／ln -s／chown／sudo／alias／PATH／heredoc）、`tests/qa-git-advanced.test.ts`（reflog `HEAD@{N}`、`git show --stat`、bisect）。和真實 Bash／Git 不同的 34 項以 `it.skip` 標記（QA-U12～U41、QA-B11～B13、QA-G06～G07），每項註解寫了重現與預期。驗證（rebase 到最新 main 後）：vitest 14 檔 809 passed／36 skipped、`tsc --noEmit`、`npm run build` 全過，OpenCC 0 簡體字。下一步：把 bug 清單傳前端（尚未傳）、做 `src/engine/explain.ts`。
- **12/05 16:58｜前端工程師**：依 Sean 需求拿掉照抄式「任務目標」——① 任務面板改成「冒險筆記」：只顯示 `Objective.clue`（沒有就「？？？」），達成自動打勾＋動畫＋音效，未達成的可自己勾選當筆記（不影響過關）；狀態型（`live`）目標等前面都完成才顯示打勾；② 終端機與 toast 改用 clue（沒有就「王國起了變化……（2/4）」），畫面不再出現含指令的 `objective.text`；③ 提示兩層：第 1 層＝線索＋「翻翻 `tldr <指令名>`」不扣星，第 2 層＝原本 hints、看過少 1 星（最低 1 星），規則寫在過關畫面，澄澈思路藥水改抵一次完整提示；④ 手機頁籤「任務」改名「劇情」，手機版章節標題疊在場景圖上；⑤ 新增 `tests/clues.test.ts`（clue 不得含反引號、`--`、`/`、Shell 符號、檔名或該關指令名，方向提示不得含完整解答；敘事設計師剛推的 UNIX 88 條 clue 全數通過）。驗證：tsc、vitest 757 通過／2 略過、build、Playwright 1440／390／320 共 44 項全過。已知：`git-2-4` 第 2 個目標開場就成立（初始檔案含「23:00」字樣），待敘事設計師推完 Git clue 後再修 check。
- **12/05 16:55｜遊戲敘事與音訊設計師**：UNIX 路線 27 關改成「看劇情就能自己推理」——改寫 `src/game/levels-unix.ts`、`levels-unix-adv.ts` 的 `story`（說清楚要去哪、找什麼、做到什麼；新咒語只介紹名稱、真實指令與格式，不寫照抄就過的完整指令，地點與既有檔名交給玩家用 `ls`／`cat`／`tldr` 探索），並為 88 個目標補上劇情式子任務 `clue`（8～20 字、不含指令／路徑／檔名，順序對應 `check`）。只改 `story`／`clue`。驗證（rebase 到含後端 QA 測試的 main 後重跑）：vitest 634 passed／2 skipped、`tsc --noEmit`、`npm run build` 全過，零簡體字、零 Terminus 禁詞、無 `less`。
- **12/05 16:49｜後端工程師（QA 測試）**：把 `qa/tests` 的 QA 測試 rebase 到 main 並推上（`29c9359`、`f44402f`、`5011e0c`）。QA-B01～B10、QA-G01～G05、QA-U01、U03～U07、U09、U10 在新版全部通過，移除 `it.skip` 轉為正式測試；QA-U02（唯讀資料夾仍可建檔）與 QA-U08（grep 不加 `-E` 時不支援正規表示式）仍未修，保留 `it.skip`。`tests/qa-levels.test.ts` 改成能分辨解法裡刻意示範的失敗步驟（Permission denied、merge 衝突、check_yaml 先失敗），並承認關卡自訂的 alias、函式與 PATH 工具，58 關解法與提示指令全數通過。驗證：vitest 10 檔 634 passed／2 skipped、`tsc --noEmit`、`npm run build` 全過。下一步：補 find／sed／awk／jq／curl／tar／gzip／ln -s／chown／sudo／xargs／heredoc／alias／reflog／show --stat／bisect 對照測試。
- **12/05 16:28｜Antigravity AI 助手（Gemini）**：調整終端機操作手感與背景音樂——① 將終端機改為真實行內輸入（輸入列 `.term-live` 直接接在輸出最底端 `$` 旁邊，移除獨立底部輸入框與「執行」按鈕）；② 移除底部自動預填的常用指令按鈕（`.chips`）；③ `src/ui/audio.ts` 將 BGM 更換為純離線 Web Audio API 柔和 Lo-Fi 電鋼琴／鐘琴環境配樂（三路線各自獨立和弦進行，保留既有音效與靜音開關）。驗證：vitest 334/334、`tsc --noEmit`、`npm run build` 全過。
- **12/05 15:52｜Antigravity AI 助手（Gemini）**：接手完成第二節點全部開發——① 升級 VFS（符號連結與檔案擁有者）、Bash（Heredoc `<<`/`<<-`、背景 `&`、`alias`/`unalias`、`$PATH` 查找、`sudo`、`xargs`、`find`、`history`、`exit` 離開 `su`/`ssh`）與 Git（`HEAD@{N}` reflog 解析、`git show --stat`、`bisect-found` 事件）；② 新增 `src/engine/extra-commands.ts` 全套純前端離線指令（`id`/`su`/`chown`/`ps`/`top`/`kill`/`jobs`/`apt`/`rune-radar`/`tar`/`gzip`/`ln`/`df`/`du`/`uname`/`sed`/`awk`/`curl`/`jq`/`check_yaml`/`ssh-keygen`/`ssh`/`scp`/`rsync`）與 `grep -E`、完整 `tldr`/`man` 說明與動態提示字元；③ 補齊三條路線全部剩餘 **34 關**（Git 第 3～4 章 8 關、Bash 第 3～4 章 7 關、UNIX 第 3～7 章 19 關，總計 **15 章 58 關**），並對齊 `STAGES`/`TRACKS`/`badges.ts`；④ 新增 `tests/extra.test.ts`（16 項單元測試）。驗證：vitest 334/334、`tsc --noEmit`、`npm run build` 全過。下一步：提交推送並由測試工程師進行 58 關版實機驗證與重新打包 zip。
- **12/05 15:10｜專案管理員**：把前端三個小包（勳章殿堂＋藥舖、Git／Bash 第 2 章、UNIX 第 2 章）rebase 到 `origin/main` 之上（`97811db`），解掉 WORKLOG 衝突並補回被覆蓋的紀錄；vitest 216/216、build 通過。全隊模型換成 Claude Opus 5.5（High）。下一步：Sean 在自己的 PowerShell 執行 `git push origin main`；前端續做中後段指令引擎。
- **12/05 14:34｜前端工程師**：完成小包 C 第一段「UNIX 第 2 章＋新指令引擎」。新增 `sort`（`-n`／`-r`／`-u`）與 `uniq`（`-c`／`-d`／`-u`／`-i`）兩個 Unix 指令（支援檔案參數與管線 stdin），補 `tldr sort`／`tldr uniq` 小抄與 `tests/shell.test.ts` 測試；依 `Shared\haquaso-story\UNIX.md` 新增 4 關：`unix-2-1` `grep -in` 抓紅霧、`unix-2-2` `head`／`tail`／`wc -l`、`unix-2-3` `sort | uniq -c` 抓偽裝者、`unix-2-4` `>`／`>>` 產出偵探戰報。vitest 216/216、tsc、build 全過。
- **12/05 14:32｜前端工程師**：完成小包 B「Git 第 2 章＋Bash 第 2 章」。依 `Shared\haquaso-story\{GIT,BASH}.md` 新增 8 關：Git 第 2 章（`git-2-1` 開啟平行時間線、`git-2-2` 時間線融合與刪支線、`git-2-3` 親手化解合併衝突、`git-2-4` `git stash`／`stash pop`）與 Bash 第 2 章（`bash-2-1` `if`／`else`／`fi` 與 `[ -f ]`、`bash-2-2` `elif` 與 `-ge` 分級、`bash-2-3` `for` 批次蓋章、`bash-2-4` `while` 倒數與 `while read`）。每關都有劇情、3～4 層提示、參考解法與 quick 解法；`tests/levels.test.ts` 自動驗證全 20 關皆可照解法過關且開場不會直接過關。vitest 203/203、tsc、build 全過。
- **12/05 14:26｜前端工程師**：完成小包 A「24 枚勳章殿堂＋星露藥舖兌換系統」。新增 `src/game/badges.ts`（24 枚勳章定義與自動解鎖、星塵幣規則：過關 +30、三星 +20、勳章 +50；12 項商品：4 藥水／4 火焰外觀／4 終端機主題）與 `tests/badges.test.ts`；`src/ui/app.ts` 加入首頁與遊戲頂部列入口、勳章／藥舖分頁介面、購買與即時套用（`setActiveFlame` 換游標火焰、`data-theme` 換終端機配色）、藥水效果（免費提示、三星步數 +3、場景還原、路線速查），過關結算顯示星塵幣與新勳章並播放 `badge_unlock` 音效；進度存 `localStorage`。vitest 179/179、tsc、build 全過；Playwright 1440／390／320 驗證 24 勳章、12 商品、`tldr` 解鎖 +50 幣、購買與使用藥水、無橫向捲動、0 JS 錯誤，全數通過。
- **12/05 14:21｜專案管理員**：`1bfbd8f` 已推送至 `origin/main`（含奇幻王國換裝、67 件像素美術、13 檔配樂音效、12 關與 `tldr`），同步更新全隊進度與交接清單。
- **12/05 14:06｜前端工程師**：完成第一節點——全站清除舊版珍奶攤文案並完整換裝奇幻王國 Shellandia（`apprentice@shellandia`、7 位角色 16-bit 立繪、全套 67 件 WebP 美術入庫、任務面板場景底圖、指令｜咒語名並排顯示），補齊三路線第 1 章完整 12 關，並實作全域 `tldr <指令>` 隨身咒語小抄（支援無參數索引、單指令／git 子指令範例、拼字建議與游標提示音）。vitest 173/173、tsc、build 全過。下一步（第二節點）：實作中後段指令模擬（`find`/`sed`/`awk`/`jq`/`curl`/Dotfiles/YAML/`ssh`/Linux 系統指令）、新增對應章節關卡，以及 `BADGES.md` 勳章與星露藥舖系統。
- **12/05 13:56｜遊戲美術總監**：完成全套 67 件 16-bit 像素復古 RPG WebP 美術（總體積 3.69 MB，零文字亂碼、零簡體字、零 Terminus 重疊），含主視覺／大地圖／通關橫幅、三路線卡、游標 4 表情＋6 NPC＋魔像、全 10 Linux 地圖景點＋星露藥舖、24 枚勳章、12 項道具與圖示；耗費 Higgsfield 107.75 點（尚餘 439.0 點）。
- **12/05 13:52｜前端工程師**：接入 16-bit 像素復古 RPG 美術（`hero_banner.webp`、`victory_banner.webp`、三條路線卡、小火精「游標」4 表情，套用 `image-rendering: pixelated`）與全套 13 檔 16-bit 配樂／音效（新增 `src/ui/audio.ts`，含首次互動解鎖、頂部與首頁靜音開關、localStorage 記憶），並更新 `README.md` Higgsfield AI 使用說明。
- **12/05 13:46｜前端工程師**：修完第三輪 QA 回報的 4 項 UI／UX 問題（手機首頁改 `focus({ preventScroll: true })`＋`scrollTop = 0` 不再切掉標題、目標完成 toast 合併單張並改位置避免遮住變數盒子與手機頂部頁籤、Bash 路線手機頁籤改標「資料夾／變數」、320 窄機變數盒子底部 `$?` 完整顯示不裁切）。Playwright 1440／390／320 實測 5/5 通過並目視截圖，vitest 164/164、tsc、build 全過。
- **12/05 13:42｜前端工程師**：修完後端工程師第二批 Bash QA 清單全部 10 項 bug（`QA-B01` 算術短路求值、`QA-B02` `export -n`／`local x` 未定義、`QA-B03` `set -e` 搭配 `&&`／子 shell、`QA-B04` 管線子 shell 隔離、`QA-B05` 指令前 `+=` 與反序還原、`QA-B06` 模式未引號變數保留萬用字元、`QA-B07` `[[ ]]` 短路延遲展開、`QA-B08` `exit`／`return` 非數字參數回傳 2、`QA-B09` `< /dev/null`、`QA-B10` `chmod -R` 遞迴）並補 10 項回歸測試，vitest 164/164、tsc、build 全過。
- **12/05 13:38｜前端工程師**：修完後端工程師第一批 QA 清單全部 13 項模擬器 bug：Git（`QA-G01` 拒絕未知選項、`QA-G02` `git reset <ref> <單檔>`、`QA-G03` `merge --abort` 清掉衝突檔、`QA-G04` `git rm` 解決 modify/delete 衝突、`QA-G05` 衝突中禁止 `switch -c`／`checkout -b`）與 UNIX（`QA-U01` 路徑穿過檔案報錯、`QA-U03` `mv` 結尾 `/` 檢查、`QA-U04` `mkdir -p` 不破壞既有檔案、`QA-U06` `wc -c` UTF-8 位元組數、`QA-U07` 引號內 `~` 不展開；`QA-U05/U09/U10` 亦由新版 `bash.ts` 覆蓋並補回歸測試）。vitest 154/154、tsc、build 全過。
- **12/05 13:34｜後端工程師（QA 測試）**：於獨立 worktree 將第一批 QA 測試 rebase 至本機 `b055fac`，新增第二批 Bash 直譯器行為測試 `tests/qa-bash.test.ts`、於 `tests/qa-levels.test.ts` 補驗 Bash 第 1 章 4 關（全數 9 關解法與提示指令通過），並將 `b055fac` 已修好的 7 項 UNIX 差異自 `qa-unix.test.ts` 轉為正式通過測試。vitest 8 files / 322 passed / 19 skipped / 4 todo、`tsc --noEmit` 與 `vite build` 皆通過。另整理 10 項 Bash 模擬器 bug（QA-B01～B10）通報前端與專案管理員。本機已 commit（待網路憑證恢復後再推送）。下一步：待前端修補 bug、關卡改為 JSON 或實作中後段指令（`jq`、dotfiles、`ssh`/`scp`、`tldr`、`curl`、YAML）後補齊對照測試。
- **12/05 13:26｜前端工程師**：完成 Bash 直譯器（`src/engine/bash.ts`、`commands.ts`）、變數盒子面板（`src/ui/vars.ts`）、多行續行終端機與 Bash 第 1 章 4 關（`src/game/levels-bash.ts`），並修補 QA 回報（`--help`、`git-1-4` 誤提交 `.env` 提示、過關視窗重複按鈕、任務長指令自動換行）。vitest 143/143、tsc、build、Playwright 冒煙（bash-1-1／bash-1-4 各 9/9）全過。下一步：套用 `docs/story/` 的奇幻王國劇情並將關卡資料抽成 JSON，再接續 UNIX Linux 章節。
- **12/05 13:24｜後端工程師（QA 測試）**：新增第一批模擬器行為與關卡檢核測試（`tests/qa-unix.test.ts`、`tests/qa-git.test.ts`、`tests/qa-levels.test.ts`），vitest 211 passed / 14 skipped / 8 todo、`tsc --noEmit` 與 `vite build` 皆通過。整理 13 項 UNIX／Git 模擬器行為 bug（QA-U01～U11、QA-G01～G05）並已通報前端工程師與專案管理員。下一步：待前端修補 bug 或把關卡抽成 JSON 後，取消對應 `it.skip` 並補齊 JSON 關卡與 Bash 模擬器行為測試。
- **12/05 13:00｜測試和部署工程師**：試玩 `21553a6`（含 Git 第 1 章 4 關）：tsc、vitest 68/68、build PASS；1440／390／320 用 `file://` 離線逐關過關、3 星、0 錯誤。找到 1 個卡關 bug（git-1-4 `.env` 被提交後無法過關、hint 沒說要重新開始），已回報前端。PITCH 改成 v4 奇幻王國版，加入 Linux 內容與 Terminus 原創性檢查清單。AGENTS.md、CLAUDE.md 加上「接手前先讀 PROJECT.md 和 WORKLOG.md」。詳細紀錄：`Shared\haquaso-qa\QA_LOG.md`。下一步：前端推下一版（Bash 新手關／奇幻劇情）後重跑試玩並預先打包 zip。
- **12/05 12:55｜專案管理員**：建立本檔，整理到目前為止的所有決定。下一步：前端工程師做 Bash 新手關，接著套奇幻王國劇情。
- **12/05 12:48｜前端工程師**：`9e99135` Git 模擬引擎（commit／branch／merge／衝突／stash／reset／revert／cherry-pick／rebase／reflog／bisect）、分支圖、Git 第 1 章 4 關。
- **12/05 12:23｜前端工程師**：`6ede56a` 遊戲骨架、三條路線卡、UNIX 1-1、終端機（引號、管線、重新導向、&&、萬用字元、Tab 補完）、資料夾樹迷霧。
- **12/05 12:20｜專案管理員**：`05002c7` PROJECT.md、AGENTS.md、CLAUDE.md。

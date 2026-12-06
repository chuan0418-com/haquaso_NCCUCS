# Sean 另一台電腦（agy／Antigravity）｜即時進度紀錄
> 寫法見 [README.md](README.md)。新的寫在最上面。開工前先 `git pull --rebase origin main`，看其他 log 最上面一筆，避開別人 `🟡 進行中` 的檔案。

### 12/06 12:22｜✅ 完成｜前端首屏效能優化（方案 B：SW 預快取分層去重＋圖片優先級＋classic `<script>` 按需分包 `chunk-en.js`／`chunk-devtools.js`）
- 改了：`vite.config.ts`、`index.html`、`scripts/lazy-chunks-plugin.mjs`（新）、`scripts/lazy-chunks-plugin.d.mts`（新）、`scripts/pwa-plugin.mjs`、`scripts/sw-template.js`、`src/lazy/`（`script-loader.ts`、`host-bridge.ts`、`en-inline.ts`、`en-pack.ts`、`chunk-en-entry.ts`、`devtools-inline.ts`、`devtools-pack.ts`、`chunk-devtools-entry.ts`，皆新）、`src/game/learned-meta.ts`（新）、`src/i18n/levels-en.ts`、`src/game/hints.ts`、`src/ui/app.ts`、`src/ui/art.ts`、`src/styles.css`、`tests/lazy-chunks.test.ts`（新，4 項）、`WORKLOG.md`、`README.md`。
- 成果：
  1. **相容 `file://` 的 classic IIFE 按需分包**：主包 `dist/assets/app.js` 從 **1,031.64 kB（365.73 kB gzip）降到 833.38 kB（289.76 kB gzip）**（首屏 JS 減少 **198 kB / −20.8% gzip**）；拆出 `chunk-en.js`（93.87 kB，切換英文時按需載入）與 `chunk-devtools.js`（109.03 kB，透過 `globalThis.__SQ_HOST__` 橋接核心零重複，打開咒語書／試煉工坊或背景補記時按需載入）。
  2. **Service Worker 預快取分層＋去重**：移除 `assets/app.js`／`assets/style.css` 無 `?v=` 重複項目（省 ~1.1 MB）；`install` 階段只預快取 12 個首屏必載檔（~1.5 MB），其餘 66 個檔案（含保留的 `world_map.webp`、`victory_banner.webp`、所有場景／勳章／道具／按需分包）改在 `activate` 後於背景每批 4 檔分批快取，不搶首屏頻寬且維持 100% 離線 PWA。
  3. **圖片載入優先級與首頁初始化延遲**：`index.html` 預載 `hero_banner.webp` 並加 `fetchpriority="high"`；勳章／藥舖／場景／NPC 圖補上 `loading="lazy"`；`seedLearnedFromLevels()` 改為延遲執行。
- 驗證：`tsc --noEmit`、vitest 專案 45 檔 **1208 passed / 16 skipped**（含備份共 48 檔 1276 passed）、`npm run build`、金鑰掃描 0 命中。

### 12/06 10:37｜✅ 完成｜UNIX 3-3 第 4 步改為 `cat` 確認藍圖完好＋修復全關卡資料夾樹根目錄顯示 `//`
- 改了：`src/ui/fstree.ts`、`src/game/levels-unix-adv.ts`、`src/i18n/levels-en-unix.ts`、`src/i18n/learning-hints-en.ts`、`tests/fstree.test.ts`、`WORKLOG.md`、`README.md`。
- 內容：
  1. 依方案 2a 調整 UNIX 3-3 第 4 步：保留右側樹即時呈現 `mv` 搬移結果，將原本重複感較高的 `ls ~/satchel` 改為 `cat ~/satchel/mine_blueprint.txt`（檢查藍圖內容完好），同步更新中英劇情、冒險筆記線索、提示與解答。
  2. 修復 `src/ui/fstree.ts` 根目錄 `/` 多補一條斜線顯示為 `//` 的全關卡 bug（抽出 `formatDirLabel` 並在 `tests/fstree.test.ts` 補單元測試）。
- 驗證：`tsc --noEmit`、vitest 專案 44 檔 1203 passed / 16 skipped（含備份共 47 檔 1271 passed）、`npm run build`、金鑰掃描 0 命中。

### 12/06 09:45｜✅ 完成｜修復 UNIX 3-2 `/var/log` 與 3-3 `/tmp` 未 `ls` 前就暴雷子檔名的問題（新增 `Level.known`）
- 改了：`src/game/levels.ts`、`src/game/game.ts`、`src/game/levels-unix-adv.ts`、`src/ui/fstree.ts`、`src/ui/kingdom-map.ts`、`tests/fstree.test.ts`、`WORKLOG.md`、`README.md`。
- 根因：`unix-3-2` 的 `/var/log` 與 `unix-3-3` 的 `/tmp` 原本寫在 `reveal`（會直接攤開子檔名），導致還沒執行 `ls` 就先露出 `gate.log`、`junk_note.tmp`、`mine_blueprint.txt`，而底下的 `? 還沒看過，用 ls 探索` 其實是 `/` 的迷霧。
- 修法：於 `Level` 新增 `known?: string[]`（看得到資料夾節點本身，但裡面的檔案維持迷霧遮蔽直到 `ls`），將 `unix-3-2` 改為 `known: ['/var/log']`、`unix-3-3` 改為 `known: ['/tmp']`，`pickTreeRoot` 同步納入 `level.known`。
- 驗證：`tsc --noEmit`、vitest 專案 44 檔 1203 passed / 16 skipped、`npm run build`、金鑰掃描 0 命中。

### 12/06 08:03｜✅ 完成｜資料夾樹與王國地圖改依已揭露路徑自動拉升共同上層根目錄（修復 UNIX 3-2／3-3／4-2／6-3、Bash 4-4 看不到系統路徑）
- 改了：`src/ui/fstree.ts`、`src/ui/kingdom-map.ts`、`src/game/levels-unix-adv.ts`（`unix-6-3` 補上 `/mnt/echomine/level3/deep_shaft` 揭露）、`tests/fstree.test.ts`、`WORKLOG.md`、`README.md`。
- 內容：`pickTreeRoot(cwd, extraPaths)` 會同時考量目前位置與 `level.reveal`／`revealDirs` 裡所有已揭露路徑並取共同上層目錄（LCA），讓涉及 `/tmp`、`/var/log`、`/root`、`/mnt/echomine`、`/home/new_tablet` 的關卡從一開始就正確顯示完整階層（例如 UNIX 3-3 直接呈現 `/` → `home/apprentice/satchel` 與 `tmp/{junk_note.tmp, mine_blueprint.txt}`），而純家目錄關卡仍維持從 `~` 顯示。
- 驗證：`tsc --noEmit`、vitest 專案 44 檔 **1203 passed / 16 skipped**、`npm run build`、金鑰掃描 0 命中。

### 12/06 07:50｜✅ 完成｜修復指令執行錯誤仍誤判任務達成的系統性漏洞（如 UNIX 3-2 `tail -n gate.log`）
- 改了：`src/game/levels.ts`、`src/game/game.ts`、`src/game/checks.ts`、`src/game/levels-unix.ts`、`src/game/levels-unix-adv.ts`、`src/engine/bash.ts`、`src/engine/commands.ts`、`tests/no-false-pass.test.ts`（新，6 項）、`WORKLOG.md`、`README.md`。
- 根因：原本 `typed()`／`typedAll()`／`typedWithText()` 檢查的是包含失敗指令的 `history`，導致只要先前曾讀過同檔案（或同關其他條件已成立），接著下一個報錯指令（例如 UNIX 3-2 少打數字的 `tail -n gate.log`，或錯誤目錄／錯誤選項的 `head`/`tail`/`wc`/`sort`/`grep`）也會讓目標被誤判達成；此外管線 `pipe` 與 `grep` 發生錯誤時也會提早發出事件。
- 修法：
  1. `Game` 新增 `okHistory`（僅收錄 `res.ok === true`、退出碼為 0 的指令，並保留完整 `history` 供 `history` 與 `sudo !!` 展開）；`typed()`／`typedAll()`／`typedWithText()` 全面改查 `okHistory`。
  2. `bash.ts` 的 `runPipe` 改為管線成功（`code === 0`）才發出 `pipe` 事件；`commands.ts` 的 `grep` 改為未出錯（`code === 0`）才發出 `grep` 事件。
  3. 強化 `unix-3-2`、`unix-2-2`、`unix-2-3` 關卡判定，同時驗證對應指令本身 `ev(s, 'cmd', e => e.name === ... && e.code === 0)`（連 `tail -n gate.log || true` 也無法繞過）。
- 驗證：`tsc --noEmit`、vitest 專案 44 檔 **1202 passed / 16 skipped**（含 `tests/no-false-pass.test.ts` 6/6）、`npm run build`、金鑰掃描 0 命中。

### 12/05 21:50｜✅ 完成｜修復點擊 `中文 / EN` 按鈕時部分區域未即時切換語系的問題
- 改了：`src/ui/app.ts`、`src/ui/dock.ts`、`src/ui/terminal.ts`、`WORKLOG.md`、`README.md`。
- 內容：
  - 補齊 `showTitle()` 與 `showShortcuts()` 的 `overlayKind` 標記（原本首頁與快速鍵視窗點切換語系時不會即時重繪）。
  - `switchLocale()` 同步重繪終端機內既有的關卡／沙盒開場橫幅（`.line.banner`）與過關行內卡片（`.line.win-card-line`，並修正獲得星塵幣字串改走 `t('win.coinsEarned')`、英文版隱藏中文咒語副名）、強制呼叫 `dock.refreshLocale()` 與 `term.refreshLocale()`（行動端 `Tab 補完`／`取消 (^C)` 與輸入提示）、並同步更新 `document.title`。
- 驗證：`tsc --noEmit`、vitest 1004 passed / 16 skipped、`npm run build` 全過。

### 12/05 21:44｜✅ 完成｜清掉英文版殘留中文（變數盒子、資料夾樹、Git 分支圖、重設版面與 61 關純英文劇情＋雙語過關判定）
- 改了：`src/i18n/locale.ts`、`src/ui/vars.ts`、`src/ui/fstree.ts`、`src/ui/graph.ts`、`src/ui/app.ts`、`src/game/levels-unix.ts`、`src/game/levels-unix-adv.ts`、`src/game/levels-bash.ts`、`src/game/levels-git.ts`、`src/i18n/levels-en-unix.ts`、`src/i18n/levels-en-bash.ts`、`src/i18n/levels-en-git.ts`、`tests/i18n.test.ts`、`WORKLOG.md`、`README.md`。
- 內容：
  - 依桌面 3 張截圖補齊英文版全部殘留中文：① **變數盒子**（`vars.ts` 副標、空狀態提示、`$?` 成功／失敗、`函式`、`(empty)`）；② **資料夾樹**（`fstree.ts` 全 27 個王國資料夾英文註解如 `workshop/ Rune Workshop`、迷霧提示、`你在這裡`、`顯示其餘 N 項`、Git 狀態標籤，並於快取簽章納入語系以即時重繪）；③ **Git 分支圖與頂欄**（`graph.ts` 空狀態／提交狀態／提示字、`app.ts` `重設版面` 與沙盒橫幅）；④ 放寬 17 關過關判定（同時接受原本中文與對應英文內容），並清除 `levels-en-*.ts` 全 61 關中所有殘留中文字元（例如 `bash-4-3` 改為 `[ALERT]`／`[OK]`）。
- 驗證：`tsc --noEmit`、vitest 1004 passed / 16 skipped（`i18n.test.ts` 新增零中文字元斷言＋英文解答通關測試）、`npm run build`、金鑰掃描 0 命中。

### 12/05 21:35｜✅ 完成｜英文版全 61 關劇情、關卡名稱、章節名稱、冒險筆記線索與過關結語完整英文化
- 改了：`src/i18n/levels-en-types.ts`（新）、`src/i18n/levels-en-unix.ts`（新，30 關）、`src/i18n/levels-en-bash.ts`（新，15 關）、`src/i18n/levels-en-git.ts`（新，16 關）、`src/i18n/levels-en.ts`（新，彙整＋15 章節／7 角色／18 稱號雙語函式）、`src/i18n/locale.ts`、`src/game/hints.ts`、`src/ui/app.ts`、`tests/i18n.test.ts`、`WORKLOG.md`、`README.md`。
- 內容：
  - 補齊英文版（`en`）全部 **15 章 61 關**（UNIX 30 關含 3 關 Vim、Bash 15 關、Git 16 關）的關卡標題、對話劇情、冒險筆記線索（無洩題符號）、過關結語，以及全部章節名稱／副標、7 位角色名與 18 項路線稱號。
  - 清除英文版「劇情仍為繁中」提示，補齊 `app.ts`（頂欄關卡鈕、終端機橫幅、STEP 1/2 面板、關卡選單、首頁「繼續上次」、過關卡、線索達成回饋）與 `hints.ts` 第 1 層方向提示的英文切換。
  - 新增自動化測試驗證 61 關／15 章節／角色／稱號全覆蓋、筆數 1:1 一致、渲染無殘留 `**` 且線索無洩題。
- 驗證：`tsc --noEmit` 0 錯誤、vitest 1003 passed / 16 skipped（含子資料夾共 1071 passed）、`npm run build` 通過、金鑰前綴掃描 `src`/`tests`/`dist` 0 命中。

### 12/05 18:01｜✅ 完成｜實作 WORKLOG 0.5：關卡檔案與資料夾保護機制＋互動式 `rm -i`／`rm -r` 風險提醒
- 改了：`src/engine/types.ts`、`src/engine/protect.ts`（新）、`src/engine/commands.ts`、`src/engine/bash.ts`、`src/engine/extra-commands.ts`、`src/engine/gitcmd.ts`、`src/engine/explain.ts`、`src/game/levels.ts`、`src/game/protect-rules.ts`（新）、`src/game/game.ts`、`src/ui/terminal.ts`、`src/ui/app.ts`、`tests/protect.test.ts`（新）、`WORKLOG.md`、`README.md`。
- 避開：未動 `src/game/levels-bash.ts`、`src/game/levels-git.ts`（敘事設計師 🟡 進行中）。
- 內容：
  - 新增 `Level.protected?: string[]` 與預設全 58 關自動保護清單（`buildLevelProtect`）：保護關卡初始所有王國地點（資料夾）與重要檔案，只放行劇情明確要求刪除／搬移／改寫的目標；玩家自己新建的檔案與資料夾不受限。
  - 統一攔截所有破壞性繞道：`rm`／`rm -r`／`rm -rf`／`rm *.txt`、`mv`（搬走來源或覆蓋目標）、`cp` 覆蓋、`>` 與 `>>` 導向、`git rm`、`find -delete`、`sed -i`、`gzip`、`ln -sf`、`tar -x` 覆寫、`edit`，均以奇幻劇情語氣拒絕並回傳非 0，`explainError` 亦提供對應說明卡片。
  - 實作真實互動式 `rm -i`（逐一 `(y/n)?` 確認，Enter 預設取消、`^C` 中斷）與正式關卡 `rm -r` 刪除非空自建資料夾時的風險提醒確認；自由沙盒維持無限制且可一鍵重置。
  - 新增 `tests/protect.test.ts`（7 項，含全 58 關 `rm -rf *`／`rm -rf ~/*`／`rm -r ..`＋重新開始過關回歸）。
- 驗證：`tsc --noEmit`、vitest 18 檔 829 passed / 36 skipped、`npm run build` 全過。

### 12/05 17:45｜✅ 完成｜全面移除所有音樂與互動音效
- 改了：`src/ui/app.ts`、刪除 `src/ui/audio.ts` 與 `public/assets/audio/`（10 檔 `sfx_*.mp3`）、`WORKLOG.md`、`README.md`
- 內容：依 Sean 需求連同互動音效與頂部／首頁靜音按鈕一併移除，遊戲完全靜音無音訊載入，`dist/assets/audio/` 同步清除。

### 12/05 17:40｜✅ 完成｜移除背景音樂，僅保留 10 項互動音效
- 改了：`src/ui/audio.ts`、`src/ui/app.ts`、`README.md`、`WORKLOG.md`
- 內容：依 Sean 需求移除 `AudioManager` 內的 Web Audio API 背景配樂合成器與 `app.ts` 的 `setBgm()` 呼叫，靜音鈕 `aria-label` 改為「開啟音效」，保留 10 項互動音效（施法、過關、錯誤、勳章等）。

### 12/05 17:34｜✅ 完成｜重排左側看板閱讀順序：STEP 1 先讀劇情 → STEP 2 冒險筆記 → 底部固定操作列
- 改了：`src/ui/app.ts`、`src/styles.css`
- 內容：
  - 左側面板改為由上到下自然動線：關卡標題 → 步驟導引條（`① 先讀劇情找咒語 → ② 照冒險筆記施法`，點 ② 可平滑跳到筆記）→ **STEP 1 先讀劇情**（預設展開，可折疊）→ **STEP 2 冒險筆記**（進度 `0/N`）→ 提示框 → 底部 `sticky` 固定操作列（提示／重新開始永遠隨手可點）。
  - 終端機開場橫幅同步提示先讀左側 STEP 1 劇情再依 STEP 2 施法。

### 12/05 17:27｜✅ 完成｜修復 rich() 粗體內含反引號漏出原始 `**` 的渲染 bug
- 原因：`src/ui/dom.ts` 的 `rich()` 先用反引號把字串切開，導致 `**定位術 \`pwd\`**` 或 `**\`root\`**` 被切成三段後匹配不到成對 `**`，畫面直接印出原始 `**`。
- 已修：改為先將行內程式碼轉成佔位符 → 轉換 `**...**` 成 `<strong>` → 還原 `<code>`；新增 `tests/dom.test.ts` 驗證全 58 關劇情／outro／提示渲染後 0 殘留 `**`。

### 12/05 17:24｜✅ 完成｜完成前端與後端暫停項目：手機 P1 修復＋錯誤分析＋沙盒練習模式
- 避開：未動 `src/game/levels-bash.ts`、`src/game/levels-git.ts`（敘事設計師 🟡 進行中）。
- 已做：
  1. **手機 P1 修復與清理**：`.app` 加上 `grid-template-columns: minmax(0, 1fr)`、`.topbar` 加 `min-width: 0`；`<=720px` 行動端 `.term-input` 改 `16px` 防 iOS 放大並新增行動端輔助鍵（`Tab 補完`、`↑`、`↓`、`^C`，桌面不顯示且不預填解答）；刪除未使用的 3 首 `public/assets/audio/bgm_*.mp3`（省 1.35 MB）；`extra-commands.ts` 移除假金鑰 `PRIVATE KEY` 連續字樣（`dist` 掃描 0 命中）；更新 `README.md`。
  2. **錯誤分析「為什麼錯？」**：新增 `src/engine/explain.ts`（`explainError` 涵蓋引號、等號空白、`[ ]`、Windows 指令、大寫/拼字、權限/`sudo`、找不到檔案、資料夾誤用、Git 常見錯誤、選項、YAML、`curl`、缺少參數）、`tests/explain.test.ts`（7 項）、`src/ui/why.ts`（含 `sanitizeTryNext` 過濾完整解法指令防暴雷），並接進 `src/ui/app.ts` 渲染可折疊 `<details class="why-card">`、`terminal.ts` `mouseup` 略過 `details/summary`。
  3. **自由沙盒練習模式**：新增 `src/game/sandbox.ts`、`tests/sandbox.test.ts`（4 項），首頁與頂欄可進入三路線（UNIX／Bash／Git）獨立練習場；無目標、不算星、不給星塵幣、不解勳章、不覆寫冒險存檔；左欄提供純閱讀「咒語速查手冊」（不自動填入）與「重置沙盒世界」／「回到冒險」。
- 驗證：`tsc --noEmit`、vitest 16 檔 820 passed / 36 skipped、`npm run build` 通過；`dist/assets/app.js` 零 `PRIVATE KEY` 與 `bgm_` 殘留。
- 下一步：可接續 `WORKLOG.md` 0.5（`rm` 等關卡保護機制）、0.6（`ls /root` 權限與過關判斷放寬）或後端高優先 QA skip 修復。

### 12/05 16:28｜✅ 完成（專案管理員依 commit 補記）｜行內終端機輸入＋移除預填按鈕＋音樂調整
- commit：1926db6（之前 9cb6ace 補齊三路線 58 關與中後段指令引擎）。
- 下一步：照 WORKLOG.md「目前狀態」與 logs/ 各檔接續。

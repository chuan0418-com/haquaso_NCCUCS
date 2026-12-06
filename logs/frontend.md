# 前端工程師｜即時進度紀錄
> 寫法見 [README.md](README.md)。新的寫在最上面。

### 12/06｜✅ 完成｜雲端同步補齊所有存檔（勳章、星塵幣、試煉工坊、已學指令、快照、語言…）（Claude Code）
- 已做：新增 `src/cloud/extra.ts`（合併規則）、`extra-io.ts`（本機讀寫），`service.ts` 在每次同步後多做 `syncExtra`（下載→合併→寫回本機→上傳 `users/{uid}/extra/main`），存檔變動 4 秒後自動上傳；`storage.ts` 加 `loadRaw`/`saveRaw`、`badges.ts` 加 `reload()`、`local-reset.ts` 保留 `extra-meta`（讓「重新開始進度」能同步成已清除）、`firestore.rules` 加 `users/{uid}/extra/{docId}`。
- 不同步：面板版面 `dockLayout.v2`、登入資訊。失敗只記 `extraError`，不會暫停進度同步。
- **需要人工做**：把 `firestore.rules` 重新發布到 Firebase（未發布前其他存檔不會上傳，進度不受影響）。
- 測試：`tsc` 0 錯誤、`vitest` 54 檔 1309 passed / 16 skipped（新 `tests/cloud-extra.test.ts`）、`npm run build` 通過。未在真實 Firebase 與瀏覽器實測。
- 程式在哪：分支 `feat/cloud-extra-sync`，推 `main`（見 commit）

### 12/06｜✅ 完成｜深度升級 Mini-Vim 模擬器（進階快捷鍵、VISUAL 視覺選取、次數前綴、Redo、搜尋高亮與相對行號）
- 已做：於獨立 worktree 分支 `frontend/vim-depth` 嚴格在 6 個指定檔案內完成深度升級：（1）`src/engine/vim.ts` 新增單字與行內移動（`w`/`b`/`e`/`^`）、流暢插入（`I`/`A`）、常用組合鍵（`dw`/`cw`/`cc`/`D`/`C`/`r<char>`/`J`/`P`/字元級與行級 `p`/`P`/`N`/`ZZ`/`ZQ`）、數字次數前綴（`3j`/`2dd`/`4w`/`3x`/`5l`，單按 `0` 仍回行首、`Esc` 清除）、`Ctrl+r` Redo（`redoStack`）、`VISUAL`（`v`）／`VISUAL_LINE`（`V`）視覺選取與 `y`/`d`/`x`/`c`/`v`↔`V` 互切、`getSelectionRange()`，以及 `:noh`/`:nohlsearch` 與 `:set rnu`/`:set nornu`；（2）`src/ui/vim-view.ts` 與 `src/styles.css` 檔尾實作 `Ctrl+r`、`Ctrl+c`/`Ctrl+[`、`.vim-sel` 選區反白、`.vim-match` 跨行搜尋高亮、6 種模式色標與平滑過渡（含淺色羊皮紙主題與 `prefers-reduced-motion`）、相對行號顯示、底部輔助列加註 `w/b`、`v`、`Ctrl+r` 與觸控 `v` 鍵，完整保留既有 Vim 關卡、`-c` 批次模式與注音 IME。
- 改了：`src/engine/vim.ts`、`src/ui/vim-view.ts`、`src/styles.css`（檔尾）、`src/i18n/locale.ts`、`tests/vim.test.ts`、`logs/frontend.md`。
- 測試：`tsc --noEmit` 0 錯誤、`vitest` 53 檔 1298 passed / 16 skipped、`npm run build` 通過、OpenCC `s2tw` 新檔 0 簡體字；離線 `dist/index.html` Playwright 實測 1440／390 共 18/18 通過（`i`→`Esc`→`v` 選區高亮→`y`→`p`→`u`→`Ctrl+r`→`:set rnu`→`/` 搜尋高亮→`:noh`→EN 0 漢字→`:wq` 與手機觸控 `v` 選取，0 console 錯誤、0 外部請求、0 橫向溢位），4 張截圖存於 `preview/sq/vim-depth/` 並已目視確認。
- 程式在哪：worktree `wt-vim-depth` 分支 `frontend/vim-depth`（基於 `main @ 2bdf494`，未合回 main、未推遠端、未部署）

### 12/06｜✅ 完成｜RPG 天賦樹視野大升級（滿版瘦身＋縮放全景拖曳＋緊湊間距）
- 已做：於獨立 worktree 分支 `frontend/talent-tree-viewport` 完成三項視野升級：（1）滿版大視窗 `.level-select.mode-tree`（`min(96vw, 1440px) × min(94vh, 920px)`）＋單行整合瘦身頂欄（標題、路線頁籤、精簡進度條與切換控制）＋桌機 `>=1024px` 右側 `284px` 固定 RPG 技能詳情欄（手機 `<1024px` 維持底部精簡卡），左側星盤垂直吃滿 100% 剩餘高度；（2）新增 `clampTalentZoom`／`computeFitZoom`／`computeDefaultZoom` 與角落半透明浮動控制列（`−`／比例％／`+`／「全景總覽」／「聚焦目前」），支援滑鼠 5px 門檻拖曳平移（`grab`/`grabbing`，不誤觸點擊）與以游標為錨點的滾輪縮放（0.4～1.35），桌機預設開啟即一眼同框看見 `0-0`、Ch1 主幹與下方專精支線前 3～4 層；（3）收緊 UNIX／Bash／Git 三路線節點層距並確保全 65 節點零重疊。未動桌面主目錄、61 關判定、存檔、雲端或引擎，清單模式維持原版。
- 改了：`src/game/talent-tree.ts`、`src/ui/talent-tree.ts`、`src/ui/app.ts`、`src/i18n/locale.ts`、`src/styles.css`、`tests/talent-tree.test.ts`、`logs/frontend.md`。
- 測試：`tsc --noEmit` 0 錯誤、`vitest` 53 檔 1292 passed / 16 skipped、`npm run build` 通過、OpenCC `s2tw` 新改 UI 文案 0 簡體字；離線 `dist/index.html` Playwright 實測 1440×900、1280×800、390×844 共 22/22 通過（預設視野同框驗證、全景總覽 49% 完整納樹、`+`/`−`/`聚焦目前`、滾輪縮放、拖曳平移、點節點進關、清單模式、EN 模式 0 漢字、0 console 錯誤、0 外部請求、0 整頁橫向溢位），6 張截圖存於 `preview/sq/talent-tree-v2/` 並全部目視確認。
- 程式在哪：worktree `wt-talent-tree-viewport` 分支 `frontend/talent-tree-viewport`（基於 `main @ 9b510f3`，未合回 main、未推遠端、未部署）

### 12/06｜✅ 完成｜手機直式改底部分頁（任務／終端機／資料夾／分支圖）（Claude Code）
- 已做：手機（≤720px）分頁列移到底部，新增「終端機」分頁，一次只顯示一頁、各自全高；導覽第 2 步改切到終端機分頁；點終端機分頁會自動聚焦輸入框；橫向版面（三欄同時顯示）不變。
- 改了：`src/styles.css`（≤720px 段與橫向段）、`src/ui/app.ts`、`src/ui/tour.ts`、`src/i18n/locale.ts`。
- 測試：tsc／vitest 1291 passed／build 通過。headless 只截到首頁，遊戲畫面未實測。已更新 README 並推 `main`。

### 12/06｜✅ 完成｜選擇路線與關卡升級 RPG 天賦樹（符文星盤）模式
- 已做：於獨立 worktree 分支 `frontend/talent-tree` 實作純資料拓撲模組 `src/game/talent-tree.ts` 與 SVG 符文星盤渲染元件 `src/ui/talent-tree.ts`，並在 `showLevelSelect` 預設啟用天賦樹模式（提供「天賦樹／清單」切換存於 `localStorage`）。完整涵蓋 UNIX 30 關＋`0-0`（霧語初階幹→四系專精枝→大咒術師終極試煉）、Bash 15 關＋3 題腳本工坊（符文卷軸幹→結界迴圈／自創函式／實戰試煉三枝→自動化高塔終極試煉）、Git 16 關（時之書初頁幹→平行時間線／逆時修補雙枝→大史官時空秘技）；支援三狀態符文（已點亮／可挑戰／未探索皆可自由跳關）、專精分枝快捷列與已點天賦數、hover／選取前置能量路徑高光、固定底部 RPG 技能詳情卡（「習得咒語／指令」「點亮此天賦」）、桌機單擊進關／手機先預覽防誤觸、方向鍵空間導覽與繁中／EN 即時切換。未動引擎、存檔格式、雲端與 61 關判定。
- 改了：`src/game/talent-tree.ts`、`src/ui/talent-tree.ts`、`tests/talent-tree.test.ts`（皆新）、`src/ui/app.ts`、`src/i18n/locale.ts`、`src/styles.css`、`logs/frontend.md`。
- 測試：`tsc --noEmit` 0 錯誤、`vitest` 52 檔 1278 passed / 16 skipped、`npm run build` 通過、OpenCC `s2tw` 新檔 0 簡體字；離線 `dist/index.html` Playwright 1440／390 實測 24/24 通過（UNIX／Bash／Git 節點完整、前置路徑高光、`0-0` 與 Bash 腳本工坊開啟、EN 模式 0 漢字、切換清單與自由跳關、手機觸控防誤觸、0 console 錯誤、0 外部請求、0 橫向溢位），6 張截圖存於 `preview/sq/talent-tree/` 並已目視確認。
- 程式在哪：已合併至 `main`。

### 12/06｜✅ 完成｜登出清除本機紀錄、手動重新開始進度、班級代碼複製鈕（Claude Code）
- 要做：手動登出前先上傳一次，再清掉本機進度／勳章／偏好以外的紀錄並重新載入；首頁 HUD 與任務區「?」選單加「重新開始進度」（有登入時雲端進度一起歸零）；班級代碼旁加「複製」。
- 會動：`src/game/storage.ts`（新增 clearAll）、新 `src/game/local-reset.ts`、`src/cloud/service.ts`（登出前上傳）、`src/ui/cloud-view.ts`（只動登出鈕與班級代碼兩處，不碰骨架段）、`src/ui/app.ts`（只動 buildHud／buildHelpMenu）、`src/styles.css` 檔尾、新測試。在獨立 worktree 做；與上一筆骨架工作同檔但不同段落。
- 結果：tsc／vitest 1284 passed（新 `tests/local-reset.test.ts`）／build／金鑰掃描 0 命中；headless Chrome 截圖看過首頁 HUD。
- 程式在哪：main（見本筆 commit）

### 12/06｜✅ 完成｜骨架照介面實際長相畫（Claude Code）
- 要做：開機骨架改成首頁真實版型（HUD、主視覺、路線卡）；咒語工具、排行榜、班級、學生名單骨架照各自實際欄位與排版。
- 會動：`index.html`、`src/ui/skeleton.ts`、`src/ui/app.ts`、`src/ui/cloud-view.ts`、`src/styles.css` 檔尾骨架段、`tests/skeleton.test.ts`。在獨立 worktree 做。
- 結果：tsc／vitest 1275 passed／build／金鑰掃描 0 命中；CDP 截圖逐一對照真實畫面。發現排行榜名次欄誤套 `.rank` 綠膠囊樣式（未修，見 WORKLOG）。
- 程式在哪：main（見本筆 commit）

### 12/06｜✅ 完成｜載入中顯示空狀態骨架框架（Claude Code）
- 要做：介面或元素還在載入時顯示骨架（shimmer 框）而不是空白或「讀取中…」文字：首屏開機、咒語工具分包、排行榜／班級／學生名單、場景圖。
- 會動：新 `src/ui/skeleton.ts`、`index.html`（#app 內開機骨架）、`src/ui/app.ts`（devtools 載入一行）、`src/ui/cloud-view.ts`（三處讀取中）、`src/styles.css` 檔尾、新測試 `tests/skeleton.test.ts`。在獨立 worktree 做。
- 結果：tsc／vitest 1271 passed／build／金鑰掃描 0 命中；headless Chrome 截圖檢查開機骨架與面板／表格／清單三種版型。
- 程式在哪：main（見本筆 commit）

### 12/06｜✅ 完成｜終端機大量輸出效能：批次寫入（Claude Code）
- 要做：`print()` 原本每行 append 一次並讀 scrollHeight（強制排版），改成 DocumentFragment 一次寫入、只捲動一次。
- 會動：`src/ui/terminal.ts`（print／append），新測試 `tests/terminal-batch.test.ts`。在獨立 worktree 做。
- 結果：tsc／vitest 1265 passed／build／金鑰掃描 0 命中。
- 程式在哪：main（見本筆 commit）

### 12/06｜✅ 完成｜手機打橫：手遊式橫向版面（Claude Code）
- 要做：手機橫放（矮螢幕）改用類似電腦的左右排版：左邊任務、右邊地圖＋終端機；縮小頂部列與圖示，顧及瀏海安全區。
- 會動：`src/styles.css`（檔尾新增一段橫向專用規則），必要時 `src/ui/dock.ts`／`tour.ts` 的寬度判斷。在獨立 worktree 做。
- 結果：只改 `src/styles.css`（檔尾兩段橫向規則），JS 沒動。tsc／vitest 1261 passed（整合最新 main 後）／build 通過；headless Chrome 截 667×375、844×390、932×430、480×360（窄分割畫面→沿用直式）、1280×500（電腦分割版面不變）。
- 程式在哪：main（見本筆 commit）

### 12/06｜✅ 完成｜動態成就牆（近期達成、接近解鎖與可選下一步）
- 已做：沿用既有 `BADGES` 與本機舊存檔（不新增個資欄位），實作 `src/game/achievement-wall.ts` 與 `src/ui/achievement-wall.ts`；勳章殿堂依目前進度即時呈現「接近解鎖・推薦下一步」（點擊直接進對應關卡或回終端機試 `tldr`）、「近期達成」（最新在前含「最新」標記）與可鍵盤方向鍵切換的 4 類篩選列（全部／接近解鎖／已解鎖／未解鎖），並支援殿堂內即時切換繁中／EN 與手機 390／320 響應式。未碰 `cloud-view.ts`、`src/cloud`、`fstree.ts`，`app.ts` 僅改勳章畫面。
- 改了：`src/game/achievement-wall.ts`、`src/ui/achievement-wall.ts`、`tests/achievement-wall.test.ts`（皆新）、`src/ui/app.ts`、`src/i18n/locale.ts`、`src/styles.css`、`logs/frontend.md`。
- 測試：`tsc --noEmit` 0 錯誤、`vitest` 46 檔 1213 passed / 16 skipped、`npm run build` 通過；離線 `file://` Playwright 1440／390／320 實測 33/33 通過（解鎖前後、`Alt+B`/`ArrowRight`/`Enter`/`Esc` 鍵盤操作、繁中／EN 切換 0 漢字殘留、舊存檔相容、0 console 錯誤、0 外部請求、0 橫向溢位），OpenCC `s2tw` 新文案 0 簡體字。
- 程式在哪：分支 `frontend/achievement-wall`（基於 `main @ 577b4d6`，未推遠端、未部署）

### 12/06｜✅ 完成｜劇情對話框與操作按鈕固定位置
- 已做：劇情一格輪播、按鈕列在對話上方；繼續／讀完了同一格；提示／重新開始釘在底部（手機提示框排在按鈕下）；目前目標列不隨捲動切換。細節見 WORKLOG。
- 改了：`src/ui/app.ts`、`src/i18n/locale.ts`、`src/styles.css`、README、WORKLOG。
- 測試：tsc／vitest 1196 passed／build；headless Chrome 1440／390 量測按鈕座標不變。
- 程式在哪：main（見本筆 commit）

### 12/06｜✅ 完成｜關卡頁左欄再精簡（第二輪）
- 已做：劇情一句一句「繼續」；拿掉重複章節列；Linux 介紹條縮成一行；未輪到的目標精簡；目前目標列不留空白。細節見 WORKLOG。
- 改了：`src/ui/app.ts`、`src/i18n/locale.ts`、`src/styles.css`（任務區段）、README、WORKLOG。
- 測試：tsc／vitest 1196 passed／build；headless Chrome 桌機＋手機、中英文。
- 程式在哪：main（見本筆 commit）

### 12/06｜✅ 完成｜關卡頁任務區減少訊息量
- 已做：劇情讀完自動收起（讀過的關卡重進維持收起）；拿掉①→②導引，導覽／Linux 簡介收進 ? 選單；場景圖當標題背景；任務目標只突顯目前這條；說明文字只在前 3 關。細節見 WORKLOG。
- 改了：`src/ui/app.ts`、`src/i18n/locale.ts`、`src/styles.css`（任務區段）、README、WORKLOG。
- 測試：tsc／vitest 1196 passed／build；headless Chrome 桌機＋手機、中英文。
- 程式在哪：main（見本筆 commit）

### 12/06｜✅ 完成｜登入與帳號管理對話框 UI 優化
- 已做：帳號頁改窄版；登入頁加說明卡、Google 滿版、登入／註冊分段切換、密碼顯示切換；我的帳號改成帳號卡＋同步燈號＋分區，登出放最下面。細節見 WORKLOG。
- 改了：`src/ui/cloud-view.ts`、`src/styles.css`（雲端段）、README、WORKLOG。
- 測試：tsc／vitest 1192 passed／build；headless Chrome 桌機＋手機、中英文。
- 程式在哪：main（見本筆 commit）

### 12/06｜✅ 完成｜關卡導覽也加聚光燈（抽出共用 spotlight）
- 已做：關卡導覽四步都用聚光燈，與序章共用 `spotlight.ts`；洞裁在面板可見範圍內。細節見 WORKLOG。
- 改了：`src/ui/spotlight.ts`、`src/ui/spotlight.css`、`tests/spotlight.test.ts`（皆新）、`src/ui/tour.ts`、`src/ui/prologue.ts`、`src/ui/prologue.css`、`tests/prologue.test.ts`、`src/styles.css`、README、WORKLOG。
- 測試：tsc／vitest／build；headless Chrome 1440、390 量測對位。
- 程式在哪：main（見本筆 commit）

### 12/06｜✅ 完成｜序章加聚光燈（暗幕挖洞聚焦路線卡與開始按鈕）
- 已做：整片壓暗、只照亮目標並會滑動換位；手機路線卡太長時改照第一張。細節見 WORKLOG。
- 改了：`src/ui/prologue.ts`、`src/ui/prologue.css`、`tests/prologue.test.ts`、README、WORKLOG。
- 測試：tsc／vitest／build；headless Chrome 1440、390 量測對齊。
- 程式在哪：main（見本筆 commit）

### 12/06｜✅ 完成｜首次進站互動序章（10～30 秒：故事＋第一個咒語＋介面導引）
- 已做：第一次進首頁跳出 4 步序章（故事、小終端機打 `ls`、框路線、框開始按鈕），可略過／重看，「出發」直接進 1-1 接原導覽。細節見 WORKLOG。
- 改了：`src/ui/prologue.ts`、`src/ui/prologue.css`、`tests/prologue.test.ts`（皆新）、`src/ui/app.ts`、`src/i18n/locale.ts`、README、WORKLOG。
- 測試：tsc／vitest 1180 passed／build；headless Chrome 1440、390 中英文。
- 程式在哪：main（見本筆 commit）

### 12/06｜✅ 完成｜修分割視窗拉動怪怪的、莫名空白
- 已做：面板隱藏時版面沒填滿（flex-grow 比例和 < 1）→ 依看得到的面板重新換算；分隔線改成 VS Code 式推擠（`pushSizes`），不再卡住。
- 改了：`src/ui/dock.ts`、`src/ui/dock-tree.ts`、`tests/dock.test.ts`、README、WORKLOG。
- 測試：tsc／vitest 1179 passed／build；headless Chrome 實際拖拉量測。
- 程式在哪：main（見本筆 commit）

### 12/06｜✅ 完成｜PWA 新版本提示＋自動更新
- 已做：定期檢查新版；新版接手後顯示「有新版本，點此更新」；不點的話在背景或閒置 20 秒自動重新載入，編輯器開著或輸入框有字時等。細節見 WORKLOG。
- 改了：`src/pwa.ts`、`src/pwa.css`（新）、`tests/pwa.test.ts`（新）、README、WORKLOG。沒動 `app.ts`／`styles.css`／`locale.ts`。
- 測試：tsc／vitest 1179 passed／build；headless Chrome 連續部署三版實測。
- 程式在哪：main（見本筆 commit）


### 12/06 03:30｜✅ 完成｜RPG 狀態列、帳號移到右上角、排行榜／班級／帳號拆開、首頁當底圖
- 已做：首頁 RPG 狀態列（角色、咒語書、試煉工坊、藥舖、排行榜、班級、語言、帳號）；開發者工具拆成咒語書＋試煉工坊；雲端拆三個入口；從首頁開的對話框以首頁當底圖、關掉焦點回原按鈕；修 swapOverlay 被 mo-idle 擋掉。細節見 WORKLOG。
- 改了：`src/ui/{app,cloud-view,devtools-view,art}.ts`、`src/engine/dryrun.ts`、`src/i18n/locale.ts`、`src/styles.css`、README、WORKLOG。
- 測試：tsc／vitest 1175 passed／build；headless Chrome 桌機＋手機、中英文。
- 程式在哪：main（見本筆 commit）

### 12/06｜✅ 完成｜PWA 補 512×512 PNG 圖示
- 已做：`public/icons/` 192／512／maskable 512 三張 PNG，manifest 與 apple-touch-icon 改用；細節見 WORKLOG。
- 改了：`public/icons/`（新）、`public/manifest.webmanifest`、`index.html`、README、WORKLOG。
- 測試：tsc／vitest／build；dist/sw.js 含三張圖示。
- 程式在哪：main（見本筆 commit）

### 12/06｜✅ 完成｜PWA：可安裝、離線也能玩
- 已做：manifest、建置時自動產生的 service worker（預先快取全部 76 個檔案）、`src/main.ts` 註冊（只在 http(s)）；細節見 WORKLOG。
- 改了：`vite.config.ts`、`index.html`、`src/main.ts`、`src/pwa.ts`（新）、`public/manifest.webmanifest`（新）、`scripts/pwa-plugin.mjs`／`.d.mts`／`sw-template.js`（新）、`firebase.json`、README、WORKLOG。
- 測試：tsc／vitest 1175 passed／build；headless Chrome 關掉伺服器後重新整理仍可玩。
- 程式在哪：main（見本筆 commit）


### 12/06 02:45｜✅ 完成｜介面動線與功能位置人性化
- 已做：首頁主按鈕移到標題下（新玩家「開始冒險」＋程度測驗、過關後「下一關」），其他功能收進「更多」；任務區加固定「目前目標」列；導覽／Linux 簡介移到玩法導引框；終端機首次輸入提示。細節見 WORKLOG。
- 改了：`src/ui/app.ts`、`src/ui/terminal.ts`、`src/i18n/locale.ts`、`src/styles.css`、README、WORKLOG。
- 測試：tsc／vitest 1175 passed／build；headless Chrome 桌機＋手機、中英文截圖。
- 程式在哪：main（見本筆 commit）
### 12/06｜✅ 完成｜減少 emoji、改用實心圖示
- 已做：介面 emoji 換成 `ICONS` 實心 SVG，文字按鈕補圖示，終端機訊息拿掉裝飾 emoji。
- 改了：`src/ui/art.ts`、`src/ui/app.ts`、`src/ui/devtools-view.ts`、`src/ui/cloud-view.ts`、`src/game/devtools.ts`、`src/engine/{commands,protect,extra-commands}.ts`、`src/i18n/locale.ts`、`src/styles.css`、`tests/devtools.test.ts`、README、WORKLOG。
- 測試：tsc／vitest 1175 passed／build；headless Chrome 首頁截圖。
- 程式在哪：main（見本筆 commit）

### 12/06｜✅ 完成｜手機點擊整片藍色高亮
- 已做：`src/styles.css` 的 `html` 加 `-webkit-tap-highlight-color: transparent`。
- 改了：`src/styles.css`、README、WORKLOG。
- 程式在哪：main（見本筆 commit）

### 12/06｜✅ 完成｜JS 彈簧動畫改成 CSS 動畫
- 已做：拿掉 JS 彈簧引擎；按壓、彈入／離場、toast、成就卡片、搖晃全改 `@keyframes`＋`linear()` 彈簧曲線，`motion.ts` 只加減 class；分頁不縮放。
- 改了：`src/ui/motion.ts`、`src/styles.css`（動畫回饋段）、`tests/motion.test.ts`（改測 CSS 規則）、README、WORKLOG。
- 測試：tsc／vitest 1172 passed／build；headless Chrome 實測各動畫由 CSS 播放、rAF 0 次、分頁列 0 位移、0 錯誤；金鑰掃描 src 等 0 命中。
- 程式在哪：main（見本筆 commit）

### 12/06｜✅ 完成｜精簡非教學介面文字
- 已做：移除首頁背景敘述、關卡與沙盒橫幅的重複說明；精簡任務區與路線、沙盒中英文標籤。保留關卡教學、操作導覽和快捷操作提示。
- 驗證：npm run build（含 tsc --noEmit）通過；金鑰掃描 src／tests／scripts／index.html／dist 零命中；未執行測試。
- 改了：src/ui/app.ts、src/i18n/locale.ts、README、WORKLOG、logs/frontend.md。程式在目前工作目錄，尚未提交。

### 12/06 01:31｜✅ 完成｜實戰沙盒擴充（8→10 個）＋動態 JSON 場景包離線載入介面
- 分支：`frontend/pro-sandboxes`（自 `main @ 710f5fe` 獨立 worktree 開），未推遠端、未部署。
- 改了：`src/game/sandbox.ts`、`src/i18n/sandbox-en.ts`、`src/i18n/locale.ts`、`src/ui/app.ts`、`src/styles.css`、`tests/sandbox-extra.test.ts`（新）、`logs/frontend.md`（嚴守檔案邊界，未碰 `src/engine/`、`src/game/content-loader.ts`、`public/packs/`）。
- 內容：
  1. 新增 2 個真實開發環境實戰沙盒（內建沙盒升級至 10 個，繁中／EN 完整雙語）：`log-forensics`（`/var/log/prod/` 預置 40 行存取日誌含異常 IP 401/403 爆破與 `/api/checkout` 500/502 高耗時、`error.log` 連線池耗盡堆疊、`README.txt`）與 `yaml-repair`（`/srv/config/` 預置 3 份真實損壞 YAML：`deploy.yml` Tab＋缺空白、`ci-pipeline.yml` 未閉合引號＋重複鍵、`alert-rules.yml` 錯亂縮排與 `README.txt`）。
  2. 沙盒選擇器底部新增「動態載入自訂 JSON 場景（`.json`）」入口（支援本機 `.json` 檔案匯入、一鍵載入離線示範包、展開檢視格式範本；支援單一物件與 `{ packs: [...] }` 陣列，嚴格擋原型污染與 `..` 路徑穿越，匯入後即時加入清單並可啟動與重置）。
- 驗證：`npx tsc --noEmit` 0 錯誤、`npx vitest run` 37 檔 **1,146 passed / 16 skipped**、`npm run build` 通過；OpenCC `s2tw` diff 0 簡體字；離線 `file://` Playwright 1440／390 × 繁中／EN 共 4 組 **58/58 通過**（0 console 錯誤、0 外部請求、0 橫向捲動、EN 0 漢字），紀錄與截圖於 `preview/sq/pro-sandboxes/`。

### 12/06｜✅ 完成｜按鈕回饋時介面元素不位移（尤其對話框分頁）
- 已做：有分頁／內容會變的對話框固定高度、框內捲動；同一對話框重畫改就地替換（`swapOverlay`：不重播動畫、保留捲動與焦點、換分頁時分頁列不動）；開發者工具換分頁同樣保留分頁列位置。
- 改了：`src/styles.css`（`.sheet .modal`、`.rewards-modal`、`.linux-intro-modal`、`.placement-modal` 高度）、`src/ui/app.ts`、`src/ui/devtools-view.ts`、`src/ui/linux-intro.ts`、`src/ui/placement-view.ts`、README、WORKLOG。
- 測試：tsc／vitest 1141 passed／build；headless Chrome 1280／390 量測分頁列、選項、頁尾 0 位移（修正前最多 164px），0 錯誤、0 溢位；金鑰掃描 src 等 0 命中（dist 唯一命中為既有 webp 圖檔二進位內容）。
- 程式在哪：main @ 8e75a7c

### 12/06 01:04｜✅ 完成｜「Linux 環境介紹」收納進 UNIX 關卡選單 `0-0`＋精簡首頁按鈕
- 分支：`frontend/unix-0-0-intro`（自 `main @ b1e6191` 獨立 worktree 開），未推遠端、未部署。
- 改了：`src/ui/app.ts`、`src/ui/linux-intro.ts`、`src/i18n/locale.ts`、`src/styles.css`、`tests/intro-map.test.ts`、`logs/frontend.md`。未改動 61 關過關條件、星數與總關數。
- 內容：
  1. 在 UNIX 路線關卡選單最前面（第 1 章之前）加入獨立行前準備卡片 `0-0 Linux 環境介紹`／`0-0 Linux Basics`（不計入 61 關、Bash／Git 分頁不顯示），點開 4 張雙語圖文介紹，最後一頁按鈕可直接進入 `unix-1-1`（支援中英即時切換）。
  2. 移除首頁獨立「Linux 環境介紹」按鈕讓首頁更簡潔；保留 UNIX `1-1` 全新進度的非阻擋引導條與關卡操作列重開入口。
- 驗證：`npx tsc --noEmit` 0 錯誤、`npx vitest run` 35 檔 **1,135 passed / 16 skipped**、`npm run build` 通過；OpenCC `s2tw` diff 0 簡體字；離線 `file://` Playwright 1440／390 × 繁中／EN 共 4 組 **86/86 通過**（0 console 錯誤、0 外部請求、0 橫向捲動、EN 0 漢字），截圖於 `preview/sq/unix-0-0/`。


### 12/06 00:58｜✅ 完成｜程度測驗：用介面引導、精簡文字
- 已做：拿掉說明段與備註、改一般專業用語；分路線進度格、A–D／1–4 作答、Enter 下一題；新玩家首頁突顯「程度測驗」按鈕。題目與解說保留。
- 改了：`src/ui/placement-view.ts`、`src/game/placement.ts`、`src/ui/app.ts`、`src/styles.css`（程度測驗段）、README、WORKLOG。
- 測試：tsc／vitest 1141 passed／build；headless Chrome 1280／390 0 錯誤、0 溢位；金鑰掃描 0 命中。
- 程式在哪：main（見本筆 commit）

### 12/06 00:35｜✅ 完成｜首頁「程度測驗」：新玩家確認自己的程度
- 已做：首頁「📝 程度測驗」；UNIX／Bash／Git 各 4 題（含「不確定」），答完看解說，結果頁顯示各路線程度與建議起點章節、一鍵開始、可重測；中英雙語，結果存 localStorage `placement`。
- 改了：新增 `src/game/placement.ts`、`src/ui/placement-view.ts`、`tests/placement.test.ts`；`src/ui/app.ts`、`src/styles.css`（檔尾）、README、WORKLOG。
- 測試：tsc／vitest 1136 passed／build 全過；headless Chrome 1280／390 實測 0 錯誤、0 溢位；金鑰掃描 0 命中。
- 程式在哪：main（見本筆 commit）
- 下一步：可依真人試玩回饋調整題目難度或章節對照表 `RECOMMEND`。

### 12/05 23:59｜✅ 完成｜第 1 關前「Linux 環境介紹」＋可點擊導航「王國地圖」
- 分支：`frontend/intro-map`（自 `main @ 7622a9c` 獨立 worktree 開），未推遠端、未部署。
- 改了：`src/ui/linux-intro.ts`（新）、`src/ui/kingdom-map.ts`（新）、`src/ui/fstree.ts`、`src/ui/app.ts`、`src/i18n/locale.ts`、`src/styles.css`、`tests/intro-map.test.ts`（新）、`logs/frontend.md`。未修改 61 關既有過關條件或核心指令模擬引擎。
- 內容：
  1. **Linux 環境介紹（`src/ui/linux-intro.ts`）**：4 張圖文卡片（拆解 `apprentice@shellandia:~$` 提示字元、Linux 樹狀地圖 `/`／`~`／`.`／`..`、`ls -la /var/log` 指令結構、四大新手生存技巧），完整繁中／EN 雙語且支援彈窗內即時切換語系。首頁新增「Linux 環境介紹」入口、關卡操作列可隨時重開；全新進度首次進 UNIX 1-1 顯示非阻擋引導條（不鎖終端機、不干擾老手與自動化測試）。
  2. **可點擊定位「王國地圖」（`src/ui/kingdom-map.ts`、`src/ui/fstree.ts`）**：在資料夾樹面板上方新增「資料夾樹 / 王國地圖」一鍵切換分頁（預設維持資料夾樹與原簽章快取 0 回歸）；純離線 SVG 連線＋節點圖標示上層路徑、目前位置、子地點、同層鄰近地點與檔案，未探索維持 `?` 不暴雷；點擊目錄節點透過終端機執行真實 `cd <路徑>`（印出輸入與結果、走完整過關檢核），點擊檔案顯示路徑提示。
- 驗證：`npx tsc --noEmit` 0 錯誤、`npx vitest run` 35 檔 **1,135 passed / 16 skipped**、`npm run build` 通過；OpenCC `s2tw` 掃描新增／修改處 0 簡體字；離線 `file://` Playwright 1440／390／360／320 × 繁中／EN 共 8 組 **148/148 通過**（0 console 錯誤、0 外部請求、0 橫向捲動、EN 0 漢字），截圖於 `preview/sq/intro-map/` 並已目視確認。

### 12/05 23:44｜✅ 完成｜開發者工具四分頁補齊英文（預演範例 chips、指令總表、拆解與預演結果、Markdown 匯出）
- 分支：`frontend/devtools-en`（自 `main @ 40e2ab4` 開），commit `22bb86a`。未推 `main`、未部署、未發外部請求。
- 改了：`src/i18n/devtools.ts`（新）、`src/engine/cmdexplain.ts`、`src/engine/dryrun.ts`、`src/game/devtools.ts`、`src/ui/devtools-view.ts`、`tests/devtools.test.ts`、`logs/frontend.md`。未動 `src/ui/app.ts`、引擎其他檔、關卡與沙盒。
- 內容：
  1. 新增 `src/i18n/devtools.ts`：`devText([zh, en])`、指令名稱（`變數`/`引號`/`函式`/`腳本`）、分類名稱、指令用法與說明、範例說明的英文對照；英文缺資料時沿用 `src/i18n/sandbox-en.ts` 既有翻譯。
  2. 指令總表（`src/game/devtools.ts`、`src/ui/devtools-view.ts`）：名稱、用法、描述、分類、進度條與 Markdown 表頭全部依語系輸出；學習鍵（`變數`、`grep` 等）與玩家實際輸入的指令、檔名、範例指令原樣保留，不改可執行內容。
  3. 拆解器與預演結果（`src/engine/cmdexplain.ts`、`src/engine/dryrun.ts`）：切詞種類、選項／參數說明、風險警告、檔案與 Git 變化、確認說明改雙語；玩家輸入與 stderr 原文不動；範例倉庫的提交訊息只在英文畫面翻譯（`devCommitMessage`），底層資料不變。
  4. 預演範例 chips 標籤、Markdown 匯出（標題、統計列、分類、表頭、頁尾）雙語化；範例指令內的繁中字串（如 `grep 月光藥水`）保留，因屬可執行指令內容。
- 驗證：`npx tsc --noEmit` 0 錯誤、`npx vitest run` 32 檔 1027 passed / 16 skipped、`npm run build` 通過；離線 `file://` Playwright 1440／390／320 × EN／ZH 共 6 組：四分頁英文標籤與內文 0 漢字（僅指令範例保留繁中）、切換 `中文 / EN` 即時重繪並可切回、0 console 錯誤、0 外部請求、無橫向捲動；截圖在 `preview/sq/devtools-en/`。OpenCC `s2tw` 掃描僅剩「佔用／整臺／遊標」等台灣用字差異，0 簡體字。
- 剩餘範圍：`src/ui/app.ts`、`help`／`man`／`tldr`、勳章與共用 `src/i18n/command-reference.ts` 由 PM 處理；本分支未共用該介面，待整合時可改接。

### 12/05 23:19｜🟡 進行中｜開發者工具四分頁補齊英文
- 範圍：預演、指令總表、拆解、Markdown 小抄及其測試。從 40e2ab4 開 frontend/devtools-en 獨立工作目錄。
- 下一步：補齊介面與產出文案，確認指令範例、玩家資料與學習 ID 保持原樣，再驗證繁中／英文。
### 12/05 23:59｜✅ 完成｜開發者工具：B 危險指令預演室、指令總表（執行過亮起）、C 指令拆解器、D 匯出小抄
- 入口：首頁「🛠 開發者工具」＋頂欄 🛠。細節見 WORKLOG 同時間一筆。
- 改了：`src/engine/cmdexplain.ts`（新）、`src/engine/dryrun.ts`（新）、`src/game/devtools.ts`（新）、`src/ui/devtools-view.ts`（新）、`src/ui/app.ts`、`src/styles.css` 檔尾、`tests/devtools.test.ts`（新）、README、WORKLOG。
- 驗證：tsc／vitest 1021 passed／build 全過；headless Chrome 1440／390 實測 0 錯誤 0 外部請求 0 溢位；金鑰掃描 src 0 命中。
- 程式在哪：main（`git log --grep 開發者工具`）

### 12/05 22:55｜✅ 完成｜help 與 man 清單裡的指令也可以點，點了顯示 man 說明
- 完成：commit `8849279`；tsc／vitest 1002 passed／build 全過，headless Chrome 實測 0 錯誤。
- 會動：`src/engine/commands.ts`（man 抽成 `manLines()`）、`src/engine/types.ts`、`src/ui/terminal.ts`、`src/ui/app.ts`、`tests/tldr-link.test.ts`、README、WORKLOG。

### 12/05 22:50｜✅ 完成｜UI 動畫回饋：彈簧物理（按鈕按壓回彈、對話框彈入／彈出、提示訊息、點不可關的背景會搖一下）
- 會動：`src/ui/motion.ts`（新，阻尼彈簧＋保留速度可中途反轉）、`src/ui/app.ts`（`openOverlay`／`closeOverlay`／`toast`／成就橫幅接動畫）、`src/styles.css`（檔尾新增動畫區塊）、`tests/motion.test.ts`（新）、README、WORKLOG。
- 只用 CSS 個別屬性 `scale`／`translate`／`rotate`，不碰既有 `transform`，不會跟懸停效果打架；`prefers-reduced-motion` 時全部跳過。
- 程式在哪：main（`git log --grep 彈簧`）
- 驗證：tsc／vitest 999 passed／build 全過；headless Chrome 實測對話框彈入回彈、離場淡出後移除＋焦點回終端機、按鈕按壓縮放、首頁背景與打錯指令搖晃、減少動態效果時不動、0 錯誤 0 外部請求。

### 12/05 22:20｜✅ 完成｜tldr 輸出的指令名可點擊，點了直接顯示該指令的小抄說明
- 會動：`src/engine/commands.ts`（tldr 抽成 `tldrLines()`）、`src/engine/types.ts`（Seg 加 `link`）、`src/ui/terminal.ts`（可點擊連結）、`src/ui/app.ts`（接點擊）、`src/styles.css`、`tests/`、README、WORKLOG。
- 點擊只「顯示說明」，不會填入或執行指令、不算嘗試次數。
- 驗證：tsc／vitest 979 passed／build 全過；headless Chrome 實測點擊與鍵盤 Enter 都正確顯示、0 錯誤。commit `5d1da6c`。

### 12/05 20:57｜✅ 完成｜鍵盤快速鍵（Esc／點外面關視窗、F1 快速鍵表、Alt+H/M/B）＋ `!!`／`sudo !!`／`!$` 歷史展開
- 程式在哪：main（`git log --grep 鍵盤快速鍵`）
- 改了：`src/engine/histexpand.ts`（新）、`src/game/game.ts`（`run()` 先做歷史展開，`TurnResult.expanded`）、`src/ui/app.ts`（`openOverlay` 加 `onClose`、全頁 `onGlobalKey`、`showShortcuts`）、`src/ui/terminal.ts`（標題列「F1 快速鍵」可點、`replaceLastHistory`）、`src/i18n/locale.ts`（`shortcuts.*`、`editor.discardConfirm` 中英文）、`src/engine/docs.ts`（`tldr sudo`／`tldr history` 加 `!!` 範例）、`src/engine/explain.ts`（`/root` 權限不足小卡提示 `sudo !!`）、`src/styles.css`、`tests/histexpand.test.ts`（新，11 項）。
- 行為：所有可關的對話框按 Esc（焦點在哪都行）或點外面暗色背景就關；首頁不能關；從首頁開的勳章／快速鍵關掉會回首頁；編輯器有改過內容時會先確認。焦點跑掉時直接打字會回到終端機。Vim 開著時快速鍵全部交給 Vim。
- 另外：`styles.css` 少兩個 `}` 讓桌機版面失效的問題，自由版面 v2（`c154d7d`）已先修好，我這邊的同一修正 rebase 時自動略過。
- 驗證：`tsc` 0 錯誤、vitest 28 檔 974 passed／16 skipped、`npm run build` 通過；Playwright 1440 實測 20/20（Esc／點外面／首頁不可關／編輯器確認／打字回終端機／`!!` 與 ↑／Alt+H/M/B／F1 連結／中英切換後連結還在）並目視截圖。
- 給「自由版面 v2」：快速鍵已提交，`styles.css` 檔尾無用的 `.dock-leaf` 規則可以清了。

### 12/05 21:50｜✅ 完成｜自由版面 v2：比照 VS Code（分頁群組、拖到中間＝合併成分頁、整個版面邊緣停靠、雙擊最大化、無死角放置判定）
- 動了：`src/ui/dock.ts`、`src/ui/dock-tree.ts`、新增 `src/ui/dock.css`、`tests/dock.test.ts`。未動 `app.ts`／`styles.css`。
- 待清：`styles.css` 檔尾 `.dock-leaf` 相關規則已無用，等 21:10 快速鍵那筆提交後再刪，避免衝突。
- 另修：`styles.css` 多語系區塊漏掉的兩個 `}`（上游合併 `ab24342` 造成，桌機版面整個壞掉）；dock 文字雙語化。
- 驗證：tsc／vitest 951 passed／build 全過（乾淨 worktree）；headless Chrome 實測 0 錯誤。

### 12/05 20:44｜⏸ 暫停（額度收尾 8%）｜可擴充多語系架構（繁中／EN）＋沙盒網路延遲引導與 README 補完（程式與單測全過，僅待補 Playwright 實測）
- 改了：`src/i18n/locale.ts`（新）、`src/ui/app.ts`、`src/ui/tour.ts`、`src/ui/vim-view.ts`、`src/styles.css`、`src/game/sandbox.ts`、`tests/i18n.test.ts`（新）、`README.md`、`WORKLOG.md`。未碰 `src/engine/` 任何檔案。
- 已完成與已驗證：
  1. `src/i18n/locale.ts`：支援 `zh-TW`/`en`、`localStorage['sq_locale']` 持久化與無儲存容錯、型別安全 `t()` 變數插值與缺鍵退回繁中、`tRank()` 難度轉換。
  2. 首頁右上角與主介面頂欄新增 `中文 / EN` 切換鈕（窄螢幕自動收合為 `EN`/`中文`），完整雙語化外殼 UI（首頁、頂欄、關卡選單、STEP 1/2 面板、操作按鈕、沙盒入口與場景卡片、勳章殿堂與藥舖、4 步新手導覽、Vim 狀態與輔助列、過關行內卡）；61 關長劇情與 `clue` 維持繁中，切換 `en` 時於 STEP 1 顯示 `Story & clues currently in Traditional Chinese (zh-TW)`。
  3. `webapp` 與 `docker-deploy` 沙盒補齊 `/health`、`/slow` 延遲與逾時、`/unstable` 瞬斷重試、`/metrics` 演練方向與場景內 `README.md`；專案 `README.md` 補齊「資安與隱私保護說明」與「多語系（i18n）架構說明」。
  4. 驗證通過：`npx tsc --noEmit` 0 錯誤、`npx vitest run` 24 檔 914 passed / 16 skipped（含新檔 `tests/i18n.test.ts` 4/4）、`npm run build` 通過（`style.css` 54.81 kB、`app.js` 562.17 kB）。
- 尚未驗證：因 8% 額度立即收尾，尚未執行 Playwright 1440／390／320 離線雙語切換實測與截圖目視檢查，亦未執行 OpenCC 繁簡掃描。
- 背景程序：無開啟中的 Playwright 或伺服器程序。
- 接手第一步：基於本機 `main` 最新 commit 執行 Playwright 1440／390／320 離線 `file://` 實測（點擊首頁與頂欄 `中文 / EN` 切換首頁、關卡、沙盒、勳章殿堂並切回繁中，確認 0 console 錯誤、0 外部請求、0 橫向捲動）並確認截圖與 OpenCC 繁簡檢查。

### 12/05 20:40｜✅ 完成｜VS Code 式自由版面：面板拖曳換位（上下左右）＋拖拉調整長寬（`40244b3`）
- 新增 `src/ui/dock.ts`、`src/ui/dock-tree.ts`、`tests/dock.test.ts`；改 `src/ui/app.ts`（stage 組裝、頂欄「重設版面」）、`src/styles.css`（dock 樣式附在檔尾）。
- 只在桌機（>1100px）啟用，平板／手機維持原版面；版面存 localStorage `dockLayout`。
- 驗證：tsc／vitest 919 passed／build 全過（在乾淨 worktree 只套本次修改再驗一次）；headless Chrome 實測拖曳與調整大小。
- 注意：本機工作目錄另有未提交的引擎修改（`bash.ts`、`commands.ts`、`limits.ts`、`regex.ts` 等），不是本次工作，未一起提交。

### 12/05 19:31｜✅ 完成｜資料夾樹效能優化＋進階沙盒 3 場景＋修復 Vim 提示失焦 P1
- 改了：`src/ui/fstree.ts`、`src/game/sandbox.ts`、`src/ui/app.ts`、`src/ui/vim-view.ts`、`src/styles.css`、`tests/fstree.test.ts`（新）、`tests/sandbox.test.ts`、`README.md`、`WORKLOG.md`。未碰 `src/engine/extra-commands.ts`、`src/engine/types.ts`、`src/engine/docs.ts`、`src/engine/complete.ts`。
- 內容：
  1. 資料夾樹效能優化（`src/ui/fstree.ts`）：實作 `buildTreeModel` 與決定性快照簽章快取（唯讀指令 `pwd`/`echo`/`cat` 0 DOM 重繪）、資料夾點擊展開／折疊（`cwd` 與祖先強制展開、無關深層大目錄 `depth>=2 && children>=8` 預設折疊並顯示項目數）、單目錄超過 24 項分批顯示並附「顯示其餘 N 項」展開鈕、支援 `/srv/webapp`、`/srv/docker-app`、`/workspace` 根節點與符號連結提示。
  2. 進階沙盒場景（`src/game/sandbox.ts`、`src/ui/app.ts`）：升級 `webapp`（`nginx.conf` 反向代理錯埠 9999、`api/app.conf`、`healthcheck.sh`、`start.sh`）、新增 `docker-deploy`（`/srv/docker-app` 含 `Dockerfile`、`docker-compose.yml`、`app.py`、`README.md`、離線 `curl` 健康端點與純閱讀 Docker 速查）、新增 `shell-auto`（`/workspace/inbox` 24 個混合檔與腳本歸檔挑戰，全站共 3 基礎路線＋5 實戰場景）。
  3. 順手修復 P1 Vim 焦點問題（`app.ts`、`vim-view.ts`）：新增 `focusActiveInput()`，於 `showHint()`、`closeOverlay(focusTerm)`、勾選冒險筆記時自動把焦點還回開啟中的 `VimView`，並於 `VimView` 編輯區點擊時鎖定 `.vim-sink` 焦點。
- 驗證：`npx tsc --noEmit` 0 錯誤、`npx vitest run` 22 檔 902 passed / 16 skipped（含 260 檔大目錄與 5 個實戰場景單元測試）、`npm run build` 通過；離線 `file://` Playwright 1440／390／320 實測 `verify-fstree-sandbox.js` 30/30 通過＋`verify-vim-focus.js` 10/10 通過（0 console 錯誤、0 外部請求、0 橫向捲動），截圖已目視確認（前端工作資料夾 `preview/sq/fstree-sandbox/`）；OpenCC 0 簡體字。
- 下一步：依專案管理員指示待命。

### 12/05 19:07｜✅ 完成｜4 項體驗升級（深度錯誤分析接線＋成就視覺化＋沙盒實戰場景＋新手第 1 關導覽）
- 改了：`src/ui/why.ts`、`src/ui/tour.ts`（新）、`src/ui/app.ts`、`src/styles.css`、`src/game/badges.ts`、`src/game/sandbox.ts`、`src/game/game.ts`、`src/engine/types.ts`、`src/engine/extra-commands.ts`（`curl` 支援沙盒專屬離線 `world.http`）、`tests/sandbox.test.ts`、`tests/ux-upgrades.test.ts`（新）、`README.md`、`WORKLOG.md`。未修改 `src/engine/explain.ts`。
- 內容：
  1. 深度錯誤分析接線：`app.ts` 傳入 `env: game.world.sh?.vars`，`why.ts` 新增「技術原理」區塊（保留 `sanitizeTryNext` 防暴雷）。
  2. 成就視覺化回饋：新增右上／手機置頂成就解鎖橫幅（`.ach-toast`，不遮終端機、不搶焦點、5.5 秒淡出、附「前往殿堂」與關閉鈕）；勳章殿堂加入總計（`X/24`）／章節（`X/15`）／特殊（`X/9`）動態進度條與未解鎖單枚進度條（`badgeProgress`）；頂欄窄螢幕亦保留 `X/24` 勳章數。
  3. 沙盒 3 個純離線實戰場景：`webapp`（`/srv/webapp`、`server.conf`、`start.sh`、離線 `curl http://localhost:8080/health`）、`incident`（斷裂符號連結、0666 密鑰、多層 `/var/log` 與異常行程 `666`）、`git-team`（預建雙分支可演練合併衝突與 `revert`/`reflog`），左欄含純目標建議方向與一鍵重置。
  4. 純新手第 1 關輕量互動導覽（`src/ui/tour.ts`）：首次進 `*-1-1` 自動啟動 4 步導覽（`sq_tour_seen`、`localStorage` 容錯），無阻擋遮罩，支援 `Esc` 或直接打字自動收起，關卡操作列提供「導覽」重看按鈕。
- 驗證：`npx tsc --noEmit` 0 錯誤、`npx vitest run` 22 檔 900 passed / 16 skipped、`npm run build` 通過；離線 `file://` Playwright 1440／390／320 實測 39/39 通過（0 console 錯誤、0 外部請求、0 橫向捲動），桌機與手機截圖已目視確認（前端工作資料夾 `preview/sq/ux-4/`）；OpenCC 0 簡體字。
- 下一步：依專案管理員指示待命。

### 12/05 18:58｜✅ 完成｜內建互動式 Vim 編輯器＋3 關 Vim 教學關卡（unix-6-5～6-7，全站 61 關）
- 改了：`src/engine/vim.ts`（新）、`src/engine/types.ts`、`src/engine/commands.ts`、`src/engine/docs.ts`、`src/game/game.ts`、`src/game/levels.ts`、`src/game/levels-unix-adv.ts`、`src/game/protect-rules.ts`、`src/game/sandbox.ts`、`src/game/badges.ts`、`src/ui/vim-view.ts`（新）、`src/ui/app.ts`、`src/styles.css`、`tests/vim.test.ts`（新）、`tests/levels.test.ts`、`README.md`、`WORKLOG.md`。舊 58 關與 `edit` 指令維持原樣 0 回歸。
- 內容：
  - 純引擎狀態機 `src/engine/vim.ts`：完整支援 NORMAL（`h/j/k/l`/方向鍵/`0`/`$`/`gg`/`G`/`x`/`dd`/`yy`/`p`/`u` 多步復原/`/搜尋`/`n`/`i`/`a`/`o`/`O`/`:`）、INSERT（含中文輸入法、Enter、Backspace、Esc）、COMMAND（`:w`、`:q` 擋未存 `E37`、`:wq`/`:x`、`:q!`、`:行號`、`s///`）、保護檔與唯讀檔寫入攔截，以及 `-c` 非互動批次執行。
  - 指令與手冊：`vim`/`vi` 獨立出原 `edit` 轉跳（`nano`/`code`/`emacs`/`notepad` 維持轉跳）、補齊 `tldr vim`／`man vim` 與 UNIX 沙盒可查清單；`game.applyVim` 寫入 VFS 並觸發關卡判定。
  - 終端機內嵌介面 `src/ui/vim-view.ts`：行號、高對比青綠色游標（NORMAL 方塊／INSERT 豎線）、模式狀態列（`[+]`／`[受保護]`／`[唯讀]`）、指令訊息列、桌機鍵位提示與手機單列 8 顆輔助鍵（`Esc`、`:`、`/`、`←↓↑→`、`↵`）；離開後自動切回終端機聚焦並銜接行內過關卡。
  - UNIX 第 6 章新增 `unix-6-5`（模式與 `:wq`）、`unix-6-6`（`:q!` 無痕撤退＋`dd`/`u`）、`unix-6-7`（`/搜尋`、`o`、`yy`/`p`），全站升級至 15 章 61 關。
- 驗證：`npx tsc --noEmit` 0 錯誤、`npx vitest run` 21 檔 892 passed / 16 skipped（`levels`/`clues`/`dom`/`protect`/`qa-levels`/`vim` 全過）、`npm run build` 通過；離線 `file://` Playwright 1440／390／320 實測 `unix-6-5` 真實鍵盤與手機 `Esc` 輔助鍵通關＋`E37` 檢核＋行內過關卡＋`next` 進 `6-6` 共 27/27 通過，0 console 錯誤與 0 橫向捲動，截圖已目視確認（前端工作資料夾 `preview/sq/vim/`）。
- 下一步：依專案管理員指示待命。

### 12/05 18:43｜✅ 完成｜過關改為終端機行內卡片＋支援輸入 `next`／`replay`／`map`
- 改了：`src/game/nav-cmd.ts`（新）、`src/ui/terminal.ts`、`src/ui/app.ts`、`src/styles.css`、`tests/nav-cmd.test.ts`（新）、`WORKLOG.md`。未碰 `src/engine/` 核心指令模擬邏輯。
- 內容：
  - 取消全螢幕過關彈窗（modal），過關時立即在終端機輸出底部以進場動畫冒出行內卡片（`.term-win-card`），保留小火精開心頭像、星數、指令數與星數規則、新稱號、星塵幣／新勳章、結語與學到的咒語，自動捲到底部並維持 `#term-input` 聚焦。
  - 卡片內醒目提示「輸入 `next` 前往下一關（也可輸入 `replay` 重玩、`map` 開選單，或繼續自由探索）」，同時保留可點擊的「下一關」「關卡選單」「再玩一次」按鈕，且終端機待命 placeholder 同步提示輸入 `next`。
  - 新增 `parseNavCommand`：未過關打 `next` 給友善提示不跳關、不觸發錯誤卡；過關後打 `next`（不分大小寫、忽略空白）進下一關（最後一關開關卡選單），並支援 `replay` 與 `map`；過關後仍可輸入其他指令自由探索。
- 驗證：`npx tsc --noEmit` 0 錯誤、`npx vitest run` 20 檔 862 passed / 16 skipped、`npm run build` 通過；離線 `file://` Playwright 1440／390／320 全項目 24/24 通過（0 JS/console 錯誤、0 失敗請求、無橫向捲動），截圖已目視確認（前端工作資料夾 `preview/sq/inline-win/`）。
- 下一步：依專案管理員指示待命。

### 12/05 18:28｜✅ 完成｜1440／390／320 實測 agy 最新改動（@5ed0407）並修復 3 項 UI/UX 問題
- 改了：`src/ui/why.ts`、`src/styles.css`、`src/ui/app.ts`（另清理本機過期 `dist/assets/audio/` 並重建 `dist/`）。未碰 `src/game/levels-bash.ts`、`src/game/levels-git.ts`、`tests/qa-*.test.ts`。
- 實測與修復：
  1. 修復 `.why-card` 在終端機 `white-space: pre-wrap` 下展開出現大片換行空白的問題（`src/ui/why.ts` 改單行輸出、`.why-card` 加 `white-space: normal`），並以 CSS `::after` 讓按鈕文字在展開／收合時正確切換為「展開」／「收合」。
  2. 修復手機版（`<= 720px`）`.mission-sticky` 底部固定操作列在較矮的劇情面板內遮住 STEP 1 首條對話的問題（手機版改 `position: static` 隨捲動自然排列）。
  3. 沙盒模式於手機版將頁籤名稱由「劇情」動態切換為「沙盒」，回到正式關卡再切回「劇情」。
- 驗證：`npx tsc --noEmit` 0 錯誤、`npx vitest run` 18 檔 829 passed / 36 skipped、`npm run build` 通過；離線 `file://` Playwright 1440／390／320 全項目 75/75 通過（STEP 1/2 看板、沙盒模式與重置、錯誤分析卡片、`rm -i`/`rm -r` 互動確認、手機 16px 輸入框與 `Tab`/`↑`/`↓`/`^C` 輔助鍵、UNIX 4-3 長標題 `scrollWidth === innerWidth`、0 JS/console 錯誤、0 音訊請求與 0 404），截圖已目視確認（前端工作資料夾 `preview/sq/verify-5ed0407/`）。
- 下一步：依專案管理員指示待命；敘事設計師另交付 `STORY_REVIEW_1926db6.md`（9 項待修）待排程處理。

### 12/05 17:11｜⏸ 暫停｜Astra 五小時額度剩 7%
- 已核對：本機 main 已同步至 61590b5，已讀 frontend、agy 與 QA 交接。冒險筆記與兩層提示已交付。此次只有讀取原始碼，沒有修改功能，也沒有待推的 WIP 或本輪啟動的測試程序。
- 未驗：尚未重現 UNIX 4-3 手機長標題，未操作過關與關閉按鈕，未測行內輸入、真機鍵盤，也未跑型別檢查、單元測試與建置。
- 接手第一步：以 390 與 320 像素寬開 UNIX 4-3，量文件寬度，過關後按下一關，再開關卡選單按關閉；檢查 src/styles.css 的 .app 主欄最小寬度。
- 後續：手機終端補完／歷史／換行、確認並移除三首舊配樂、獨立練習沙盒與錯誤分析卡。恢復時先同步並重查其他人的紀錄。

### 12/05 16:58｜⏸ 暫停（額度收尾）｜停在第 2 段開始前，沒有未提交的程式
- 已完成：第 1 段（冒險筆記＋兩層提示＋clue 檢查）已在 main @ `330570e`、`5fc0f6d`，測試全過（見下一筆）。
- 還沒做（都沒有寫任何程式，也沒有 wip 分支）：
  1. 錯誤分析「為什麼錯？」卡片。接手作法：新檔 `src/ui/why.ts`，用 `import.meta.glob('../engine/explain.ts', { eager: true })` 接後端的 `explainError({ input, stderr, exitCode, cwd, levelId, knownPaths })`（後端還沒推，先回傳 null 的 stub）；在 `src/ui/app.ts` 的 `submit()` 於 `!res.ok` 時呼叫：stderr＝`res.lines` 裡 `kind === 'err'` 的文字，exitCode＝`game.world.sh?.status`；結果用 `term.printHtml` 印一個 `<details class="why-card">`（游標 thinking 頭像＋「為什麼錯？」＋title，展開顯示 why／tryNext）。若文字含本關 `solution` 裡帶參數的完整指令，就拿掉 tryNext。`src/ui/terminal.ts` 的 `mouseup` 要略過 `summary`，避免點卡片就叫出手機鍵盤。不要改 `src/engine/explain.ts`。
  2. 沙盒練習模式（首頁入口、選路線、無目標／不算星／不給幣／不解勳章、咒語說明側欄只顯示 tldr 不自動填入、重置世界）。
  3. 舊派工：刪 `public/assets/audio/bgm_*.mp3`（確認只有 `src/ui/audio.ts` 的 `SFX_SRC` 用 sfx 檔，bgm 已無引用；`dist/assets/audio/` 的舊 bgm 也要刪）並改 README「AI 使用說明」第 60 行配樂描述；1440／390／320 實測行內輸入（已看出的風險：手機 `.term-input` 字級 14px 會讓 iOS 聚焦時自動放大，建議觸控裝置改 16px；`<input>` 長指令不會換行；手機沒有 Tab／↑↓ 鍵）。
  4. `git-2-4` 第 2 個目標 check 開場就成立（初始 `gate_notice.txt` 含「23:00」），等敘事設計師改完 Git clue 後把 check 改成比對 `06:00 - 23:00`。
- 程式在哪：main @ `5fc0f6d`（工作區乾淨，沒有背景伺服器）
- 下一步：照上面 1 → 2 → 3 → 4 做；驗證腳本可參考前端工作資料夾 `scripts/cpe-playwright/verify-clues.js`。

### 12/05 16:54｜✅ 完成｜第 1 段：劇情式子任務清單＋兩層提示＋clue 自動檢查
- 結果：main @ `330570e`（功能）＋`5fc0f6d`（手機版標題疊在場景圖、README／WORKLOG）。tsc、vitest 757 通過／2 略過、build 全過；Playwright 1440／390／320 共 44 項全過（截圖在前端工作資料夾 `preview/sq/clues/`）。敘事設計師剛推的 UNIX 88 條 clue 通過 `tests/clues.test.ts`。
- 規則：方向提示不扣星；完整提示少 1 星（最低 1 星）；澄澈思路藥水抵一次完整提示；`live` 目標等前面都完成才打勾。

### 12/05 16:45｜✅ 完成（見上一筆）｜第 1 段：劇情式子任務清單＋兩層提示＋clue 自動檢查
- 要做：
  - 任務面板「任務目標」改成「冒險筆記」：顯示 `Objective.clue`（沒有就「？？？」），達成自動打勾＋動畫＋音效；玩家可手動勾選當筆記（存 localStorage），過關仍只看 `check`。狀態型（`live`）目標要等前面的目標都完成才顯示打勾，避免開場就自動打勾。
  - 終端機與 toast 改用 `clue`（沒有就「王國起了變化…（2/4）」），不再出現含指令的 `text`。
  - 提示兩層：第 1 層＝目前線索＋「翻翻 `tldr <指令名>`」不扣星；第 2 層＝原本 `hints`，看過少 1 顆星（最低 1 星）；規則寫在過關畫面；澄澈思路藥水改成抵一次完整提示。
  - 手機頁籤「任務」改名「劇情」；移除已不用的 `setChips`／`.chips`。
  - 新增 `tests/clues.test.ts`：clue 不得含反引號、`--`、`/`、檔名、該關指令名；第 1 層提示不得含完整解答。
- 會動：`src/game/game.ts`、新檔 `src/game/hints.ts`、`src/ui/app.ts`、`src/ui/terminal.ts`、`src/styles.css`、`src/game/badges.ts`（藥水說明文字）、`tests/badges.test.ts`（提示新規則）、新檔 `tests/clues.test.ts`、`README.md`。不改 `levels-*.ts` 的 `story`／`clue`。
- 已知關卡資料問題（先不改，避免和敘事設計師的 clue 修改衝突）：`git-2-4` 第 2 個目標的 check 在開場就成立（初始 `gate_notice.txt` 的「（誤植：請改為 23:00）」字樣含 `23:00`），第一個指令後就會被判定完成。
- 程式在哪：main @ 6b63f0f（尚未修改）
- 下一步：先改 `game.ts`＋`hints.ts`，再改 `app.ts` 與樣式。

### 12/05 16:50｜🟡 進行中（專案管理員代記，派工內容）｜去掉照抄式任務目標＋錯誤分析 UI＋沙盒模式
- 依序要做：
  1. 任務面板改成「劇情式子任務清單」：顯示 `Objective.clue`（沒有就顯示「？？？」），完成自動打勾＋動畫音效；玩家可手動勾選當筆記，但過關只看 `check`。終端機與 toast 不再顯示含指令的 `text`。
  2. 提示改兩層：第 1 層只給 `clue`＋「翻翻 `tldr <指令名>`」不扣星；第 2 層才顯示原本 `hints`，會扣星。
  3. 加測試：58 關 `clue` 不得含反引號、`--`、`/`、`.txt` 等指令或檔名樣式。
  4. 錯誤分析卡片：指令失敗時在下方顯示游標的「為什麼錯？」（呼叫後端的 `src/engine/explain.ts`，未推上前先用 stub）。
  5. 沙盒練習模式：首頁入口、選路線、無目標／不算星／不給幣／不解勳章、咒語說明側欄、重置世界。
  6. 刪除已不使用的 3 首 `public/assets/audio/bgm_*.mp3`，更新 README 素材說明。
- 程式在哪：main @ 76dc6e4（`clue` 欄位已加）
- 下一步：從第 1 項開始。

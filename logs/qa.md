# 測試和部署工程師｜即時進度紀錄
> 寫法見 [README.md](README.md)。新的寫在最上面。

### 12/05 19:13｜✅ 完成｜61 關完整版最終驗收 main @ 3635144＋新版繳交包
- 驗收對象：本機 main @ 3635144（唯讀 git archive 匯出至 Shared\haquaso-qa\snap-3635144 獨立建置與驗證，未改動遊戲程式碼）。
- 測試與合規結果：
  - 	sc --noEmit 0 錯誤、itest run 22 檔 900 passed / 16 skipped、
pm run build 過。
  - check_submission.mjs 9/9 PASS（1 預期 WARN：eacon.shellandia）；src／dist／zip 全文金鑰掃描 0 命中；OpenCC 0 真簡體字；src／dist 0 Terminus 禁詞、0 less、0 音訊檔殘留。
  - Playwright 桌機 1440 離線 ile://：全 61 關（含新 unix-6-5～6-7）61/61 三星通關，皆顯示終端機行內過關卡 .term-win-card，輸入 
ext 正常進下一關，0 console 錯誤、0 外網請求、0 音訊請求。
  - Playwright 手機 390／360／320 寬度掃描（fresh + late 共 6 組）：全 0/61 溢位（max +0px）。
  - 新功能全數實測通過：互動式 Mini-Vim（i→打字→Esc→:q 擋 E37→:wq 存檔、:q! 放棄、手機 Esc 輔助鍵正常）；錯誤分析 .why-card 展開顯示「技術原理」；成就解鎖橫幅 .ach-toast（不搶焦點、手機不遮終端機）＋勳章殿堂 9 條進度條；3 個離線實戰場景沙盒（切換、離線 curl、重置場景、不動幣／勳章／進度）；純新手第 1 關 4 步非阻擋導覽（出現、打字／Esc 自動收起、略過、重開、手機不溢位）。
  - **無 P0／P1 阻擋**。
- 產出繳交包：C:\Users\user\OpenBot\Shared\haquaso-qa\builds\ShellQuest_3635144_20261205_1912.zip（7.86 MB、189 檔、全正斜線、含 dist/index.html、無禁檔；已解壓離線實測 unix-1-1 三星＋
ext 跳 1-2 並清除暫存）。
- 截圖與報告：Shared\haquaso-qa\QA_LOG.md（第七輪）、Shared\haquaso-qa\screenshots\3635144\、Shared\haquaso-qa\reports\qa_3635144.json、width_sweep_3635144.json。

### 12/05 18:47｜✅ 完成｜最終驗收 main @ ac50264（58 關＋新功能＋手機版面＋新版繳交 zip）
- 驗收對象：本機 main @ ac50264（唯讀 git archive 匯出至 Shared\haquaso-qa\snap-ac50264 獨立建置與驗證，未改動遊戲程式碼）。
- 測試與合規結果：
  - 	sc --noEmit 0 錯誤、itest run 857 passed / 16 skipped（19 檔全過）、
pm run build 過。
  - check_submission.mjs 9/9 PASS（1 預期 WARN：eacon.shellandia 模擬網址）；src／dist／zip 全文金鑰掃描 0 命中（PRIVATE KEY、BEGIN OPENSSH、AKIA、ghp_、sk-）；OpenCC 0 真簡體字；src／dist 0 Terminus 禁詞、0 less、0 音訊檔殘留。
  - Playwright 桌機 1440 離線 ile://：58/58 關過關（全 3★）、0 console 錯誤、0 外部請求、0 音訊請求、0 橫向捲動。
  - Playwright 手機 390／360／320 寬度掃描（fresh + late 共 6 組）：全 0/58 溢位（max +0px，含 UNIX 4-3 長標題）；STEP 1→2 劇情與冒險筆記無遮擋；4 顆輔助鍵（Tab 補完／↑／↓／^C）實測可用；沙盒頁籤標示「沙盒」。
  - 新功能抽查全過：58 關 200 條冒險筆記 0 ？？？ 且不洩漏指令；兩層提示（第 1 層不扣星 3★／第 2 層 −1★ 得 2★）；錯誤分析「為什麼錯？」小卡可展開；三路線沙盒與重置世界正常且不動星塵幣／勳章／進度；保護檔攔截與 m -i/m -r 確認正常；/root 權限阻擋正常；等價寫法（grep -i -n、head -3／	ail -3）可過關；三路線第 1 關光看劇情可推理過關。
  - **無 P0／P1 阻擋**。
- 產出繳交包：C:\Users\user\OpenBot\Shared\haquaso-qa\builds\ShellQuest_ac50264_20261205_1845.zip（7.81 MB、185 檔、正斜線、含 dist/index.html、無 .env/
ode_modules/.git；已解壓離線實測 3★通關 UNIX 1-1 並清除暫存）。
- 截圖與詳細報告：Shared\haquaso-qa\QA_LOG.md（第六輪）、Shared\haquaso-qa\screenshots\ac50264\、Shared\haquaso-qa\reports\ac50264-desktop.json、width_sweep_ac50264.json、eatures_ac50264.json。

### 12/05 16:58｜⛔ 暫停（額度收尾，PM 指示停手）｜第五輪驗收做到一半，新保底包還沒打
- 停在哪：桌機 58 關全跑完；手機 390／320 全關重跑跑到一半，被我停掉了（PM 收尾指示），沒有結果。
- 已完成（驗收對象 main @ c181f54 = 1926db6 ＋ 假金鑰修正；程式沒改，沒有 wip 分支）：
  - tsc 0 錯、vitest 334/334、build 過（1926db6、c181f54 兩版都跑過）。
  - 繳交規範：c181f54 9/9 PASS，1 個 WARN：`beacon.shellandia` 是 curl 模擬用的虛構網址字串，不是資源載入。1926db6 被私鑰標頭擋下，c181f54 已修好。`BEGIN .*PRIVATE KEY` 在 src／dist 0 命中。
  - OpenCC 0 個真簡體字；Terminus 禁詞在會出貨的檔案裡 0 命中；沒有 `less` 指令。
  - 桌機 1440 `file://`：58/58 照參考解法過關、全三星、0 console 錯誤、0 外部請求、0 載入失敗、0 次載入 `bgm_*.mp3`；三路線進度 27/27、15/15、16/16，稱號升滿；勳章 23/24（沒用 tldr）；藥舖 12 項可買；Web Audio 合成配樂有在跑。
- 發現的問題：
  - **P1 手機版面被撐寬**：標題長的關卡（例：UNIX 4-3），頂欄 `.level-pill` 的不換行標題把 `.app` 的 auto 欄撐到 446～453px。390／320 手機上整個畫面右側被切掉，過關視窗左右被裁，關卡選單的關閉鈕跑到畫面外；自動化在 320 按不到「下一關」。重現：390 寬開 UNIX 4-3 → `document.documentElement.scrollWidth` = 446。已驗證修法：`.app { grid-template-columns: minmax(0, 1fr); }` 加上後變回 390。截圖：`Shared\haquaso-qa\screenshots\c181f54\modalfit-unix-4-3-320x700-t300.png`。
  - P1（未實機驗證）：手機上終端機輸入框字級 14px，iOS Safari 對小於 16px 的輸入框聚焦時會自動放大。建議 ≤720px 時改成 16px。
  - P2：手機沒有 Tab 和 ↑↓ 鍵，預填按鈕拿掉後，手機玩家用不到補完和歷史指令。
  - P2：3 首用不到的 `bgm_*.mp3`（1.35 MB）還在 `public/`，會被打進 dist 和 zip。
  - P2：dist 裡仍有連續字樣 `OPENSSH PRIVATE KEY`（壓縮器把 join 摺回去了），只是前面沒有 BEGIN。若平台重掃還是命中，改成不含 PRIVATE KEY 的字樣。
- 還沒測（不能算通過）：390／320 逐關；哪些關會撐寬；行內輸入專項（手機點擊聚焦、Tab、↑↓、多行、長指令、模擬鍵盤）；每路線 2 關真人式試玩與截圖目視；**新保底 zip 沒打包**；PM 的 `builds\ShellQuest_c181f54_20261205_1637.zip` 我沒有解壓實測。
- 接手照做（在 `Shared\haquaso-qa\qa-tools`，網址 `U=file:///C:/Users/user/OpenBot/Shared/haquaso-qa/wt-c181f54/dist/index.html`，關卡檔 `L=..\reports\levels_c181f54.json`）：
  1. `node qa_full58.mjs $U c181f54 $L m390`，再跑一次換成 `m320`（各約 4 分鐘）→ `reports\c181f54-m390.json`。
  2. `node qa_width_sweep.mjs $U $L ..\reports\width_sweep.json` → 列出撐寬的關卡。
  3. `node qa_inline.mjs $U c181f54` → 行內輸入專項＋6 關真人式試玩，截圖 `screenshots\c181f54\human-*.png`。
  4. `python -I pack_zip.py ..\wt-c181f54 ..\builds\ShellQuest_c181f54_<時間>.zip`（命中金鑰樣式會擋下）→ 解壓後用 http 伺服器實測。注意：`qa_zip_verify.mjs` 用的是舊版 bash-1-1 指令，要先換成 `levels_c181f54.json` 裡的解法。
  5. 新版（clue＋兩層提示＋沙盒）推上後，照 16:50 那筆第 3 項加驗。

### 12/05 16:55｜🟡 進行中｜第五輪驗收 1926db6／c181f54（58 關）＋新保底包
- 已做：
  - 唯讀 `git archive` 匯出到 `Shared\haquaso-qa\wt-1926db6`、`wt-c181f54`（沒動桌面資料夾、沒改 src）。
  - 兩版都：`tsc` 0 錯、`vitest` 334/334、`npm run build` 過。
  - 繳交規範 `qa-tools\check_submission.mjs`：1926db6 擋下假私鑰標頭（FAIL）；c181f54 9/9 PASS、1 WARN（`beacon.shellandia` 是 curl 模擬用的虛構網址字串，不是資源載入）。
  - 金鑰掃描已加強：`BEGIN…PRIVATE KEY`、`sk-`、`ghp_`、`AKIA`、`AIza`、`xox`、`glpat-`；`pack_zip.py` 打包前掃描，命中就不產生 zip。
  - OpenCC s2tw：0 個真正簡體字（命中的都是台灣正體異體：台、游標、發霉、占用、干預、宣布、神祕、和弦、不准）。Terminus 禁詞：src／dist／README／PROJECT 0 命中（只在 `docs/story/WORLD.md` 的「禁用清單」裡出現，docs 不進 zip）；沒有 `less` 指令。
  - Playwright `file://` 桌機 1440：58/58 關照參考解法過關、58 關全三星、0 console 錯誤、0 外部請求、0 載入失敗、0 次載入 `bgm_*.mp3`；勳章 23/24（只差 tldr 彩蛋）、4050 星塵幣、藥舖 12 項可買。
- 改了：只改 `Shared\haquaso-qa\qa-tools\`（check_submission.mjs、pack_zip.py、新增 text_scan.py、dump_levels.mjs、qa_full58.mjs）。
- 程式在哪：驗收對象 main @ c181f54（= 1926db6 ＋ 假金鑰修正）。
- 下一步：390／320 逐關（跑中）→ 行內輸入專項（聚焦、Tab、↑↓、多行、長指令、手機鍵盤）→ 每路線 2 關真人式試玩截圖 → 打包 `builds\ShellQuest_c181f54_<時間>.zip` 並解壓實測 → bug 傳前端（副本 PM）→ 更新 QA_LOG。

### 12/05 16:50｜🟡 進行中（專案管理員代記，派工內容）｜58 關版驗收＋重新打包
- 已有：專案管理員用 c181f54 打的上傳測試包 `Shared\haquaso-qa\builds\ShellQuest_c181f54_20261205_1637.zip`（金鑰掃描 0 命中，但尚未逐關驗收）。
- 要做：
  1. 驗收 c181f54 以後的版本：tsc、vitest、build、繳交規範、0 簡體字、Terminus 禁詞、1440／390／320 `file://` 離線逐關、行內輸入、0 外部請求。
  2. 打包前全文掃描金鑰樣式（`BEGIN .*PRIVATE KEY`、`AKIA`、`ghp_`、`sk-`）。
  3. 新版推上後加驗：不按提示時任何地方都看不到完整過關指令；不同走法也能過關；提示第 1 層不扣星、第 2 層扣星；沙盒不加幣、不解勳章。
- 下一步：照第 1 項開始；bug 傳前端、副本專案管理員。

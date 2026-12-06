# 遊戲敘事設計師｜即時進度紀錄
> 寫法見 [README.md](README.md)。新的寫在最上面。

### 12/06 12:39｜✅ 完成｜Bash 路線原創腳本實作任務（多測資驗證）
- 成果：在 Bash 路線新增 3 道原創雙語實作任務（`grade_crystal.sh` 魔力晶石分級 6 測資、`count_alerts.sh` 守望塔警報統計 4 測資、`tally_supply.sh` 補給清單總和 5 測資），透過現有離線 Bash 引擎逐組隔離執行並驗證實際輸出，介面顯示每組通過／失敗、預期與實際輸出、stderr／結束碼、3 層提示與即時修改重試；已於 Bash 關卡選擇頁頂部（`chapter-labs`）與 Bash 關卡操作列加入可發現入口，完全保留既有 15 章 61 關與進度（草稿與通過狀態另存 `bash-labs-v1`）。
- 改了：`src/game/bash-labs.ts`、`src/ui/bash-labs-view.ts`、`src/ui/app.ts`（僅 Bash 路線入口與語系重繪，未動勳章／雲端／效能檔）、`src/styles.css`、`tests/bash-labs.test.ts`、`logs/story.md`。
- 驗證：`npx tsc --noEmit` 通過；`npm test` 46 檔 1,228 passed／16 skipped（含 `tests/bash-labs.test.ts` 20/20，覆蓋每題多種等價解、寫死答案／寫死檔名／邊界錯誤皆判失敗、空腳本與缺 `fi` 不崩潰）；`npm run build` 通過；OpenCC 繁體檢查零簡體字、零 MIT Terminus 禁詞。未於瀏覽器做目視驗收。
- 分支：`story-bash-labs`（獨立 worktree `wt-bash-labs`，基底 `main @ 0dc7a80`，本機分支提交、未推 main、未部署或打包 ZIP）。

### 12/05 23:29｜✅ 完成｜61 關英文提示與沙盒教材
- 成果：61 關共 208 則完整提示、5 則救援提示，8 個沙盒共 11 份雙語 README，另補王國告示、工坊、學院和白塔的任務文件。方向提示改用英文速查名稱。教材初始化時提供雙語，切換介面不重建世界或改寫玩家內容。
- 驗證：61 關既有 QA 與 28 項新測試共 153 項通過。全套 Vitest 33 檔、1,051 通過、16 略過，tsc 與 npm run build 通過，建置有 Vite 大檔警告。
- 提交：story-en-learning @ 0eead86（基底 origin/main @ a0da27a）。本輪提交留在本機分支，交 PM 整合。
- 範圍：保留用於判定的樣本詞、固定路徑、設定值及 Git 提交識別文字；舊存檔裡的教材不主動更新。提示介面標籤已另交 PM。未做瀏覽器目視驗收。

### 12/05 18:28｜✅ 完成｜全 58 關＋勳章對稿與產出 `STORY_REVIEW_1926db6.md`
- 已做：完成三路線 58 關劇情改寫與 200 條劇情式 `clue`（UNIX `979039e`、Bash `2c9cfe0`、Git `4983f6e`）、對照 `src/game/badges.ts` 與全 `src/game/` 13 檔掃描（0 簡體字、0 Terminus 禁詞、0 `less` 指令），並將 9 項待修正建議（1 P0 / 5 P1 / 2 P2 / 1 P3）寫入 `C:\Users\user\OpenBot\Shared\haquaso-story\STORY_REVIEW_1926db6.md`，同步通知前端工程師與專案管理員。
- 狀態：敘事與對稿任務全數完成，工作區乾淨。

### 12/05 18:26｜✅ 完成（已併入上一筆）｜全 58 關＋勳章對稿與產出 `STORY_REVIEW_1926db6.md`
- 範圍：對照 `docs/story/BADGES.md` 與 `src/game/badges.ts`，整合全 58 關對稿結果（hints、check 判定、用語、簡體字／Terminus／`less` 掃描），寫入 `Shared\haquaso-story\STORY_REVIEW_1926db6.md` 並通知前端與專案管理員。

### 12/05 18:26｜✅ 完成｜Git 16 關：改寫 story＋補 62 條 clue（三路線 58 關全數完成）
- 改了：`src/game/levels-git.ts`、`WORKLOG.md`、`logs/story.md`
- 測試：tsc 通過、vitest 18 檔 829 passed／36 skipped（含 `clues.test.ts`、`dom.test.ts`）、build 通過；零簡體字、零 Terminus 禁詞、無 `less`。
- 程式在哪：已準備推送至 `main`（基底 `2c9cfe0`）。

### 12/05 18:24｜✅ 完成（已併入上一筆）｜Git 16 關：改寫 story＋補 clue
- 會動：`src/game/levels-git.ts`（只改 `story` 與新增 `clue`）、`WORKLOG.md`、`logs/story.md`。
- 做法：劇情與 clue 先寫在 repo 外的 `tools\story_git.json`，用 `tools\apply_story.py` 套進 TS，再跑 tsc／vitest／build 與簡體字掃描。
- 下一步：Git 16 關推上後，完成勳章對照與全 58 關掃描，產出 `Shared\haquaso-story\STORY_REVIEW_1926db6.md` 交給前端與專案管理員。

### 12/05 18:24｜✅ 完成｜Bash 15 關：改寫 story＋補 50 條 clue
- 改了：`src/game/levels-bash.ts`、`WORKLOG.md`、`logs/story.md`
- 測試：tsc 通過、vitest 18 檔 829 passed／36 skipped（含 `clues.test.ts`、`dom.test.ts`）、build 通過；零簡體字、零 Terminus 禁詞、無 `less` 指令（僅 `outro` 英文說明 `less than`）。
- 程式在哪：已準備推送至 `main`（基底 `5ed0407`）。

### 12/05 16:58｜✅ 完成（已併入上一筆）｜Bash 15 關：改寫 story＋補 clue
- 會動：`src/game/levels-bash.ts`（只改 `story` 與新增 `clue`）、`WORKLOG.md` 一筆。
- 做法：劇情與 clue 先寫在 repo 外的 `tools\story_bash.json`，用 `tools\apply_story.py` 套進 TS（只換 story、在每個 objective 的 text 後插 clue），再跑 tsc／vitest／build 與簡體字掃描。
- 程式在哪：分支 `story-text` @ 979039e（= main）
- 下一步：Bash 推上後做 Git 16 關，最後寫 `STORY_REVIEW_1926db6.md`。

### 12/05 16:57｜✅ 完成｜UNIX 27 關：改寫 story＋補 88 條 clue
- 改了：`src/game/levels-unix.ts`、`src/game/levels-unix-adv.ts`、`WORKLOG.md`
- 測試：tsc 通過、vitest 634 passed／2 skipped、build 通過；零簡體字、零 Terminus 禁詞、無 `less`。
- 程式在哪：main @ 979039e
- 發現（待寫進對稿清單給前端）：模擬器裡普通學徒 `ls /root` 也看得到內容（真實 Linux 會 Permission denied）；多關過關判斷只認特定寫法（例：`grep -i -n` 分開寫不算、`head -3` 不算、`ls -l` 要指定傳送門檔名）。

### 12/05 16:47｜✅ 完成（已併入上一筆）｜UNIX 27 關：改寫 story＋補 clue
- 已做：讀完 UNIX 27 關並對照 `docs/story/UNIX.md`；在 worktree 跑基線 `tsc` 通過、vitest 334/334。
- 改了：還沒改程式檔。
- 程式在哪：分支 `story-text` @ 06fe2f1（worktree `C:\Users\user\OpenBot\Agents\agent-5f93c919-9f11-45b3-8e9f-e16cb3314091\wt-story`）
- 會動：`src/game/levels-unix.ts`、`src/game/levels-unix-adv.ts`（只改 `story` 與新增 `clue`）、`WORKLOG.md` 一筆。
- 下一步：套用 UNIX 新劇情＋98 條 clue → tsc／vitest／build → commit 推 main；接著 Bash、Git；最後寫 `Shared\haquaso-story\STORY_REVIEW_1926db6.md`（hints／過關條件問題）給前端。

### 12/05 16:50｜🟡 進行中（專案管理員代記，派工內容）｜改寫 58 關劇情＋補子任務 clue
- 要做：
  1. 逐關改寫 `src/game/levels-*.ts` 的 `story`：光看劇情就知道要去哪、找什麼，但不寫出照抄就過的完整指令；新咒語可介紹名稱與用途。
  2. 每個 objective 補 `clue`（8～20 字劇情句，不含指令、參數、路徑、檔名），順序要跟 `check` 對應。
  3. 只改 `story`／`clue`；每改完一條路線就測試、commit、推。
- 程式在哪：分支 `story-text`（敘事設計師 worktree），基底 1926db6
- 下一步：先 `git pull --rebase origin main` 拿到 `clue` 欄位（76dc6e4）。

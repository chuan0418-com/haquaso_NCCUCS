# 遊戲敘事設計師｜即時進度紀錄
> 寫法見 [README.md](README.md)。新的寫在最上面。

### 12/05 16:47｜🟡 進行中｜UNIX 27 關：改寫 story＋補 clue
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

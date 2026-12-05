# 遊戲敘事設計師｜即時進度紀錄
> 寫法見 [README.md](README.md)。新的寫在最上面。

### 12/05 16:50｜🟡 進行中（專案管理員代記，派工內容）｜改寫 58 關劇情＋補子任務 clue
- 要做：
  1. 逐關改寫 `src/game/levels-*.ts` 的 `story`：光看劇情就知道要去哪、找什麼，但不寫出照抄就過的完整指令；新咒語可介紹名稱與用途。
  2. 每個 objective 補 `clue`（8～20 字劇情句，不含指令、參數、路徑、檔名），順序要跟 `check` 對應。
  3. 只改 `story`／`clue`；每改完一條路線就測試、commit、推。
- 程式在哪：分支 `story-text`（敘事設計師 worktree），基底 1926db6
- 下一步：先 `git pull --rebase origin main` 拿到 `clue` 欄位（76dc6e4）。

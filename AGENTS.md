# AI 工具請先讀

開始任何工作前，先讀 [PROJECT.md](PROJECT.md)：作品是「Shell Quest：指令冒險」（UNIX／Bash／Git 從 0 到專家的網頁遊戲）。

接手前先讀 PROJECT.md 和 [WORKLOG.md](WORKLOG.md)；每完成一段或每次推上 GitHub，都在 WORKLOG.md 記一筆。

必守：
- 純前端，`npm run build` 輸出 `dist/index.html`，相對路徑，不連外網、不用 CDN。
- 不提交 `.env` 或任何金鑰（repo 是公開的）。
- 直接推 `main`，不要 force push；推之前 `git pull --rebase`，推上去的版本要能 build。
- 你做的修改要記進 README 的「AI 使用說明」。

## 即時進度紀錄（必守，12/05 起）
額度隨時會用完，所以**邊做邊寫、寫完就推**，讓其他隊友和其他 AI 能從停下來的那一步接手。
- 開工前：`git pull --rebase origin main`，讀 [logs/README.md](logs/README.md)，再看 `logs/` 各檔**最上面一筆**。別人標 `🟡 進行中` 的檔案範圍先不要改，要改就先在自己的 log 寫明，避免互相覆蓋。
- 自己的紀錄檔：前端 `logs/frontend.md`、後端 `logs/backend.md`、敘事 `logs/story.md`、測試 `logs/qa.md`、專案管理員 `logs/pm.md`；**Sean 在另一台電腦用 agy（Antigravity）工作時寫 `logs/agy.md`**。只改自己的檔。
- 開始一步前寫 `🟡 進行中`，每完成一小步或最多約 10 分鐘更新一次，做完改 `✅ 完成` 附 commit，卡住寫 `⛔ 卡住`。
- 只改 `logs/` 的 commit 寫完就推 `main`。還沒通過 `tsc --noEmit`、`vitest`、`npm run build` 的程式推到自己的分支 `wip/<角色>`（agy 用 `wip/agy`），並在 log 寫上分支名和 commit。

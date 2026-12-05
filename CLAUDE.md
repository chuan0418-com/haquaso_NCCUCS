# AI 工具請先讀

開始任何工作前，先讀 [PROJECT.md](PROJECT.md)：作品是「Shell Quest：指令冒險」（UNIX／Bash／Git 從 0 到專家的網頁遊戲）。

接手前先讀 PROJECT.md 和 [WORKLOG.md](WORKLOG.md)；每完成一段或每次推上 GitHub，都在 WORKLOG.md 記一筆。

必守：
- 純前端，`npm run build` 輸出 `dist/index.html`，相對路徑，不連外網、不用 CDN。
- 不提交 `.env` 或任何金鑰（repo 是公開的）。
- 直接推 `main`，不要 force push；推之前 `git pull --rebase`，推上去的版本要能 build。
- 你做的修改要記進 README 的「AI 使用說明」。

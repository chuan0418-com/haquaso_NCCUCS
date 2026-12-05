# 即時進度紀錄（logs/）

> 給接手的人：額度隨時可能用完，所以每個人（含 AI）都在自己的檔案**邊做邊寫**。
> 接手順序：先看 [../WORKLOG.md](../WORKLOG.md) 的「目前狀態」→ 再看下面各角色檔案**最上面一筆**，就知道每個人停在哪一步。

| 檔案 | 角色 | 負責範圍 |
| --- | --- | --- |
| [frontend.md](frontend.md) | 前端工程師 | `src/ui/`、`src/game/game.ts`、樣式、沙盒模式、子任務清單、分層提示 |
| [backend.md](backend.md) | 後端工程師 | `src/engine/explain.ts`（錯誤分析）、`tests/qa-*.test.ts` |
| [story.md](story.md) | 遊戲敘事設計師 | `src/game/levels-*.ts` 的 `story`／`clue` 文字 |
| [qa.md](qa.md) | 測試和部署工程師 | 驗收、截圖、打包 zip |
| [pm.md](pm.md) | 專案管理員 | 分工、WORKLOG 總整理 |
| [agy.md](agy.md) | Sean 另一台電腦的 agy（Antigravity） | 依當下需要；開工前先看其他人 🟡 進行中的範圍 |
| [slides.md](slides.md) | 簡報設計師 | README 初學者介紹、Demo 簡報與講稿（不動程式） |
| [security.md](security.md) | 資安修補（Claude Code） | 資安檢查找到的漏洞與玩家作弊漏洞修補 |

## 寫法（每個人都要照做）
1. **開始一個步驟前**先寫一筆 `🟡 進行中`：要做什麼、會動哪些檔案。
2. **每完成一小步**（或最多約 10 分鐘）就更新：改了哪些檔、測試結果、下一步。
3. **做完**把那筆改成 `✅ 完成`，附 commit。
4. **卡住**寫 `⛔ 卡住`：原因、已試過什麼、需要誰處理。
5. 新的寫在**最上面**。每筆格式：

```
### 12/05 17:10｜🟡 進行中｜做什麼
- 已做：…
- 改了：檔案路徑…
- 程式在哪：main @ abc1234 ／ 分支 wip/frontend @ def5678（尚未通過測試）
- 下一步：…（接手的人照這行做）
```

## 推送規則
- **紀錄檔**：只改 `logs/` 的 commit 不影響 build，**寫完就推** `main`（先 `git pull --rebase origin main`），不用等程式完成。
- **程式**：通過 `tsc --noEmit`、`vitest`、`npm run build` 才推 `main`。
- **還沒做完的程式**：推到自己的分支 `wip/<角色>`（例如 `wip/frontend`），並在紀錄寫上分支名和 commit，接手的人才拿得到半成品。
- 不要 force push。

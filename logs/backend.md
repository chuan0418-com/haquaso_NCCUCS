# 後端工程師｜即時進度紀錄
> 寫法見 [README.md](README.md)。新的寫在最上面。

### 12/05 16:50｜🟡 進行中（專案管理員代記，派工內容）｜QA 測試併入 main＋錯誤分析模組
- 依序要做：
  1. 把 `qa/tests` 分支的 `tests/qa-*.test.ts` rebase 到 main 並推上；補新指令引擎（find/sed/awk/jq/curl/tar/ln/sudo/xargs/heredoc/git reflog…）的 QA 測試。
  2. 新增 `src/engine/explain.ts`：`explainError({ input, stderr, exitCode, cwd, levelId?, knownPaths? }) => { title, why, tryNext? } | null`，涵蓋拼錯指令、大小寫、路徑不存在、權限、引號、Bash 等號空格、Git 常見錯誤、管線與重新導向；`tryNext` 只給方向不給解答；附 `tests/explain.test.ts`。
- 程式在哪：本機分支 `qa/tests`（後端工程師 worktree）
- 下一步：從第 1 項開始。

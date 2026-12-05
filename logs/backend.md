# 後端工程師｜即時進度紀錄
> 寫法見 [README.md](README.md)。新的寫在最上面。

### 12/05 16:46｜🟡 進行中｜第 1 項：QA 測試 rebase 到 main＋新指令引擎測試
- 已做：`qa/tests` 兩個 commit 已 rebase 到 `1926db6`（解掉 WORKLOG 衝突）。舊的 `it.skip`（QA-B01～B10、QA-G01～G05、QA-U03～U07、U09、U10）在新版全部通過，準備轉成正式測試。
- 已做：`tests/qa-levels.test.ts` 改寫檢核規則：解法裡「先示範失敗、後面有補救」的步驟（Permission denied、merge 衝突、check_yaml 先失敗）不再誤判；關卡自訂的 alias／函式／PATH 工具算支援；PATH、PID、Regex 這類概念字不再當指令。
- 已做：實測 find／sed／awk／jq／curl／tar／gzip／ln -s／chown／sudo／xargs／heredoc／alias／reflog／show --stat／bisect，找到約 30 項和真實 Bash／Git 不同的地方（例如 `curl -o` 被當網址、awk `$NF` 與字串串接印空白、sed `&`／`\1` 沒作用、`sudo cd` 會成功、連到資料夾的 `ln -s` 無法往下讀檔、`tar -C` 被忽略）。
- 改了：`tests/qa-levels.test.ts`（未提交）
- 程式在哪：本機分支 `qa/tests` @ `b645213`（後端工程師 worktree `wt-qa`），稍後推 `wip/backend`
- 下一步：寫 `tests/qa-text-tools.test.ts`、`tests/qa-system.test.ts`、`tests/qa-git-advanced.test.ts`，未修好的差異標 `it.skip`；全綠後推 main，再把 bug 清單傳前端。

### 12/05 16:50｜🟡 進行中（專案管理員代記，派工內容）｜QA 測試併入 main＋錯誤分析模組
- 依序要做：
  1. 把 `qa/tests` 分支的 `tests/qa-*.test.ts` rebase 到 main 並推上；補新指令引擎（find/sed/awk/jq/curl/tar/ln/sudo/xargs/heredoc/git reflog…）的 QA 測試。
  2. 新增 `src/engine/explain.ts`：`explainError({ input, stderr, exitCode, cwd, levelId?, knownPaths? }) => { title, why, tryNext? } | null`，涵蓋拼錯指令、大小寫、路徑不存在、權限、引號、Bash 等號空格、Git 常見錯誤、管線與重新導向；`tryNext` 只給方向不給解答；附 `tests/explain.test.ts`。
- 程式在哪：本機分支 `qa/tests`（後端工程師 worktree）
- 下一步：從第 1 項開始。

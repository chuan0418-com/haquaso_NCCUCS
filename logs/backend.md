# 後端工程師｜即時進度紀錄
> 寫法見 [README.md](README.md)。新的寫在最上面。

### 12/05 16:52｜🟡 進行中｜第 1 項後半：新指令引擎對照測試
- 要做：新增 `tests/qa-text-tools.test.ts`（find／xargs／sed／awk／jq／curl 離線）、`tests/qa-system.test.ts`（tar／gzip／ln -s／chown／sudo／alias／heredoc）、`tests/qa-git-advanced.test.ts`（reflog `HEAD@{N}`／`show --stat`／bisect）。
- 已實測找到約 30 項和真實 Bash／Git 不同的地方，例如：`curl -o` 被當成網址、awk `$NF` 與字串串接印空白、awk `&&` 條件全部通過、sed `&`／`\1` 沒作用、`sudo cd` 會成功、`sudo echo > /root/x` 會成功、連到資料夾的 `ln -s` 無法往下讀檔、`tar -C` 被忽略、`xargs -n`／`-I` 被當成指令、jq `.[0]` 不支援。
- 程式在哪：本機分支 `qa/tests`（worktree `wt-qa`）；寫好一段就推 `wip/backend`。
- 下一步：寫完三個檔案，未修好的差異標 `it.skip`，全綠後推 main，再把 bug 清單傳前端（副本專案管理員）。

### 12/05 16:49｜✅ 完成｜第 1 項前半：QA 測試 rebase 到 main
- 已做：`qa/tests` rebase 到最新 main，已修好的 QA-B01～B10、QA-G01～G05、QA-U01、U03～U07、U09、U10 轉為正式測試；QA-U02、QA-U08 仍未修，保留 `it.skip`。
- 已做：`tests/qa-levels.test.ts` 檢核規則改寫：先示範失敗、後面有補救的步驟不誤判；關卡自訂 alias／函式／PATH 工具算支援；PATH、PID、Regex 等概念字不當指令。
- 驗證：vitest 10 檔 634 passed／2 skipped、`tsc --noEmit`、`npm run build` 全過。
- 程式在哪：main @ `db3a543`（含 `29c9359`、`f44402f`、`5011e0c`）

### 12/05 16:50｜🟡 進行中（專案管理員代記，派工內容）｜QA 測試併入 main＋錯誤分析模組
- 依序要做：
  1. 把 `qa/tests` 分支的 `tests/qa-*.test.ts` rebase 到 main 並推上；補新指令引擎（find/sed/awk/jq/curl/tar/ln/sudo/xargs/heredoc/git reflog…）的 QA 測試。
  2. 新增 `src/engine/explain.ts`：`explainError({ input, stderr, exitCode, cwd, levelId?, knownPaths? }) => { title, why, tryNext? } | null`，涵蓋拼錯指令、大小寫、路徑不存在、權限、引號、Bash 等號空格、Git 常見錯誤、管線與重新導向；`tryNext` 只給方向不給解答；附 `tests/explain.test.ts`。
- 程式在哪：本機分支 `qa/tests`（後端工程師 worktree）
- 下一步：從第 1 項開始。

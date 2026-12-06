# 資安修補（Claude Code）｜即時進度紀錄
> 寫法見 [README.md](README.md)。新的寫在最上面。

### 12/06｜✅ 完成｜第三輪檢查：雲端功能（Firestore 規則、班級）與錯誤分析當機
- 改了：`src/cloud/api.ts`、`service.ts`、`model.ts`、`firestore.rules`、`src/engine/explain.ts`（一行）、`tests/cloud.test.ts`、`tests/security-2.test.ts`、README、WORKLOG。在獨立 worktree 做，沒動主工作目錄。
- 修了：① 導師移除學生後學生下次同步又回到班上；② 規則加欄位白名單與數量上限（公開排行榜原本可塞約 1 MB）；③ 班級代碼改密碼學亂數；④ `constructor`／`__proto__` 讓 explain.ts 當機。
- 驗證：tsc 0 錯誤、vitest 1205 passed／16 skipped、build 通過、金鑰掃描 0 命中；規則 `--dry-run` 編譯通過。
- **待人處理**：規則還沒發布到線上（CI 只部署 Hosting），要有權限的人跑 `firebase deploy --only firestore:rules`。
- 檢查過沒問題：雲端畫面所有玩家名稱／班級名稱都有跳脫（沒有 XSS）；學生看不到同學；文件路徑有編碼。

### 12/05 21:10｜✅ 完成｜第二輪資安修補：萬用字元卡死、展開爆量、權限繞過、偽造 tar、檔案系統總量
- 做法：這次在獨立 worktree（`origin/main` 為底）修改與測試，**完全沒動主工作目錄**（裡面有前端未提交的半成品）。
- 改了：`src/engine/glob.ts`（新）、`bash.ts`（萬用字元、`${x#%…}`、大括號展開上限、遞迴訊息、Windows 別名查表）、`ignore.ts`、`commands.ts`（chmod／mkdir／cp／mv 權限）、`extra-commands.ts`（tar／ln／ssh-keygen 權限與 tar 內容驗證）、`vfs.ts`（檔案系統總量）、`limits.ts`、`src/game/checks.ts`（codeView 快取）、`src/ui/fstree.ts`（一行：特殊檔名）、`tests/security-2.test.ts`（新，13 項）、README、WORKLOG。
- 沒動：`app.ts`、`terminal.ts`、`game.ts`、`docs.ts`、`explain.ts`、dock 相關（前端／後端進行中）。bash.ts 只動萬用字元與展開相關函式，沒碰歷史展開。
- 驗證：tsc 0 錯誤、vitest 968 passed／16 skipped、build 通過；全 61 關參考解法仍三星。
- 待別人處理：`explain.ts:327` 的 `WINDOWS_ALIASES[lower]` 要加 `hasOwnProperty`（`__proto__` 會顯示 `[object Object]`）。

### 12/05 21:20｜✅ 完成｜假金鑰被部署金鑰掃描誤判，清掉前綴字樣並寫進 AI 指引
- 改了：src/engine/security.ts（前綴改字元類別、提示文字不寫前綴）、tests/security-network.test.ts（假金鑰前綴也拆開）、CLAUDE.md／AGENTS.md／GEMINI.md（新增必守規則）、README、WORKLOG。
- 驗證：tsc 0 錯誤、vitest 27 檔 955 passed／16 skipped、npm run build 通過；src／tests／dist 掃描 0 命中。
- 給所有人：以後寫假金鑰照 CLAUDE.md「必守」新規則，推之前跑裡面那行 git grep。

### 12/05 21:00｜✅ 完成｜修補資安檢查找到的 6 項問題＋4 項玩家作弊漏洞
- 程式在哪：main @ 37e4763
- 改了：src/engine/regex.ts（新）、src/engine/limits.ts（新）、bash.ts、commands.ts、extra-commands.ts、protect.ts、vfs.ts、src/game/game.ts、checks.ts、badges.ts、levels-bash.ts（bash-1-3／bash-2-1 三星門檻、bash-2-1 一條判定）、tests/security.test.ts（新，24 項）、README、WORKLOG。
- 避開：沒動 src/ui/app.ts、styles.css、dock 相關（前端同時在改版面）；app.ts 的錯誤處理改放在 Game.run，self-XSS 改在讀存檔時修。
- 驗證：tsc 0 錯誤、vitest 25 檔 943 passed／16 skipped、npm run build 通過。
- 沒處理：CSP（沙箱 iframe／file:// 下 self 可能擋掉自己的腳本）；直接改 localStorage 刷幣（純前端擋不住，只做型別檢查）。
- 下一步（給前端）：過關卡「星數規則」文字可補一句「; && 串起來的每段各算一個指令」。

### 12/05 20:30｜✅ 完成（見上一筆）｜修補資安檢查找到的 6 項問題＋4 項玩家作弊漏洞
- 要做：
  1. ReDoS：玩家給的正規表示式（grep／sed／awk／`[[ =~ ]]`）擋下「量詞套量詞」，例如 `(a+)+`。
  2. 超大字串：`printf` 寬度、變數長度設上限；`runLine` 接住 RangeError 等例外，改印錯誤訊息。
  3. `app.submit` 不再因例外沒反應。
  4. 存檔讀取時驗證型別（coins 只接受數字），修掉 self-XSS；壞掉的存檔不會讓遊戲開不起來。
  5. 指令數：`tldr x; …` 不再免計數；一行用 `;`／`&&`／`||` 串的每段都各算一個指令。
  6. `typed()` 判定：忽略 `#` 註解與 echo／printf 的參數內容（保留 `$變數`），`echo "grep …"` 不能再假造過關。
  7. 符號連結繞過文物保護：保護判斷先解析連結的真實路徑。
- 會動：`src/engine/`（bash.ts、commands.ts、extra-commands.ts、protect.ts、新 regex.ts）、`src/game/`（game.ts、checks.ts、storage 相關、badges.ts、levels-bash.ts 一條判定）、`src/ui/app.ts`、`tests/security.test.ts`（新）、README「AI 使用說明」、WORKLOG。
- 下一步：照上面順序改，每步跑 tsc／vitest。

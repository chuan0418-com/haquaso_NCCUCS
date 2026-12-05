# 資安修補（Claude Code）｜即時進度紀錄
> 寫法見 [README.md](README.md)。新的寫在最上面。

### 12/05 20:30｜🟡 進行中｜修補資安檢查找到的 6 項問題＋4 項玩家作弊漏洞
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

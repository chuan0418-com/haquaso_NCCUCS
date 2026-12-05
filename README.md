# Shell Quest：指令冒險

在瀏覽器裡用模擬終端機闖關，從 0 開始學 **UNIX、Bash、Git** 的網頁遊戲。

歡迎來到指令王國 **Shellandia**！這裡沒有滑鼠，王國的一磚一瓦全由資料夾與檔案編織而成。
你將帶著 16-bit 小火精「游標」，用真實終端機咒語探索霧語森林（UNIX／Linux）、在星符學院撰寫自動化卷軸（Bash），並在白塔城堡守護時之書（Git）。

- **三條路線自由選**：UNIX、Bash、Git，各自從新手練到專家。
- **真的在打指令**：終端機支援引號、管線 `|`、重新導向 `>` `>>`、`&&`、萬用字元 `*`、Tab 補完和歷史指令。
- **即時視覺化**：資料夾樹會畫出你所在的位置（沒探索過的地方有迷霧），Git 路線會畫出分支圖。
- **卡關有提示**：每關都有劇情、目標清單和逐步提示（按「提示」或輸入 `hint`）。
- **電腦和手機都能玩**：手機版有分頁和常用指令按鈕。
- **不需要網路**：純前端靜態網站，所有程式和圖都打包在 `dist/` 裡。

## 怎麼玩

1. 在標題畫面選一條路線。
2. 看左邊的「任務目標」，在終端機輸入指令。
3. 完成所有目標就過關，指令用得越少星星越多。

不知道要打什麼時，輸入 `help` 看所有指令，`man 指令` 看說明，`hint` 看提示。

## 開發

需要 Node.js 20 以上。

```bash
npm install
npm run dev      # 開發伺服器
npm test         # 單元測試（指令模擬器與每一關的參考解法）
npm run build    # 型別檢查並輸出到 dist/
```

`dist/index.html` 可以直接用瀏覽器開啟（`file://` 也可以），也能放在沙箱 iframe 裡執行。
在 Windows 的中文路徑下，Vite 8 刪掉 `dist` 後馬上重建偶爾會當掉，所以 `npm run build` 不會先清空 `dist`，而是用固定檔名直接覆蓋。需要時可以手動執行 `npm run clean`。

## 技術

- Vite 8 + TypeScript，沒有使用前端框架，執行期沒有任何外部依賴。
- `src/engine/`：指令模擬器
  - `vfs.ts` 記憶體裡的檔案系統；`path.ts` 路徑處理
  - `bash.ts`、`commands.ts`、`shell.ts` Bash 直譯器（變數、引號、`$()`、`$(())`、`if`／`for`／`while`／`case`、函式、腳本、多行續行）與 UNIX 指令
  - `git.ts`、`gitcmd.ts` 用 JS 模擬的 Git（不呼叫真的 git）
  - `diff.ts` 逐行比對與三方合併
  - `complete.ts` Tab 補完
- `src/game/`：路線、章節、關卡資料、過關判斷、進度存檔（localStorage，不能用時改存在記憶體）
- `src/ui/`：終端機、資料夾樹、變數盒子面板、分支圖、對話框；角色和圖示都是程式畫的 SVG
- 打包成一般的 `defer` 腳本，不用 `type="module"`，避免沙箱 iframe 或 `file://` 的 CORS 限制

## AI 使用說明

這個作品在開發過程中大量使用 AI 協助。

| 工具 | 用途 |
| --- | --- |
| Claude Code／Gemini，以 OpenBot Agent「前端工程師」的身分執行 | 撰寫遊戲程式（指令模擬器、Bash 直譯器、Git 模擬、介面、樣式）、關卡內容與劇情文字、單元測試、自動化瀏覽器測試與截圖、這份 README |
| OpenBot Agent「專案管理員」 | 整理隊伍的決定、拆分工作、安排時程與驗收 |
| Higgsfield Plus（`gpt_image_2_6`），由 OpenBot Agent「遊戲美術總監」操作 | 生成 16-bit 像素復古 RPG 風格原創美術（主視覺、三路線卡片、過關橫幅、小火精「游標」4 表情與王國 NPC 立繪） |
| Higgsfield Plus（`ElevenLabs Music v2.5` 與 `Mirelo Text to Audio`），由 OpenBot Agent「遊戲敘事與音訊設計師」操作並以本機 FFmpeg 處理 | 撰寫奇幻王國劇本，生成 3 首無縫循環 16-bit 配樂與 10 項互動音效（純本機離線 MP3） |

### 開發紀錄

- 12/5：建立專案骨架（Vite + TypeScript），完成虛擬檔案系統、指令列解析與 UNIX 基本指令、終端機介面、資料夾樹（含探索迷霧）、標題畫面與三條路線的選單、UNIX 第 1 關。（AI：前端工程師）
- 12/5：完成 Git 模擬引擎（add、commit、status、log、diff、branch、switch、checkout、merge 與衝突、stash、reset、revert、cherry-pick、rebase、reflog、bisect、.gitignore）、分支圖（珍珠節點、分支標籤、HEAD、合併線、等待中的提交）、資料夾樹的 Git 狀態標記，以及 Git 第 1 章四關。（AI：前端工程師）
- 12/5：完成 Bash 直譯器（變數與展開、單雙引號、命令與算術代換、`&&`／`||`、流程控制、函式、腳本執行、多行續行）、變數盒子面板與 Bash 第 1 章四關，並修補 QA 回報（`--help`、`git-1-4` 誤提交 `.env` 提示、過關視窗重複按鈕與長指令換行）。（AI：前端工程師）

# Shell Quest：指令冒險

在瀏覽器裡用模擬終端機闖關，從 0 開始學 **UNIX、Bash、Git** 的網頁遊戲。

歡迎來到指令王國 **Shellandia**！這裡沒有滑鼠，王國的一磚一瓦全由資料夾與檔案編織而成。
你將帶著 16-bit 小火精「游標」，用真實終端機咒語探索霧語森林（UNIX／Linux）、在星符學院撰寫自動化卷軸（Bash），並在白塔城堡守護時之書（Git）。

- **三條路線自由選**：UNIX、Bash、Git，各自從新手練到專家。
- **真的在打指令**：終端機支援引號、管線 `|`、重新導向 `>` `>>`、`&&`、萬用字元 `*`、Tab 補完和歷史指令。
- **即時視覺化**：資料夾樹會畫出你所在的位置（沒探索過的地方有迷霧），Git 路線會畫出分支圖。
- **跟著劇情冒險**：每關用劇情和「冒險筆記」線索帶路，不會直接告訴你要打什麼；線索達成會自動打勾，也能自己勾選當筆記。
- **卡關有兩層提示**：按「提示」或輸入 `hint`，第一次只給方向（該翻哪本 `tldr` 小抄），第二次才給完整做法（這關少 1 顆星）。
- **電腦和手機都能玩**：手機版用分頁切換劇情、資料夾與分支圖。
- **不需要網路**：純前端靜態網站，所有程式和圖都打包在 `dist/` 裡。

## 怎麼玩

1. 在標題畫面選一條路線。
2. 讀左邊的劇情和「冒險筆記」線索，想想該用哪個咒語，在終端機輸入指令（忘記用法就打 `tldr 指令名`）。
3. 線索全部達成就過關；指令用得越少星星越多，看過完整提示會少 1 顆星。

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
  - `bash.ts`、`commands.ts`、`extra-commands.ts`、`shell.ts` Bash 直譯器（變數、引號、Heredoc `<<`、`$()`、`$(())`、`if`／`for`／`while`／`case`、函式、腳本、背景 `&`、`alias`、`$PATH`）與 UNIX／Linux 專家指令（`find`、`xargs`、`sed`、`awk`、離線 `curl`/`jq`、`sudo`/`su`/`chown`、`ps`/`top`/`kill`/`jobs`、`apt`/`tar`/`ln -s`、`check_yaml`、`ssh`/`scp`/`rsync`）
  - `git.ts`、`gitcmd.ts` 用 JS 模擬的 Git（不呼叫真的 git）
  - `diff.ts` 逐行比對與三方合併
  - `complete.ts` Tab 補完
- `src/game/`：路線、章節、關卡資料、過關判斷、進度存檔（localStorage，不能用時改存在記憶體）
- `src/ui/`：終端機、資料夾樹、變數盒子面板、分支圖、對話框；角色和圖示都是程式畫的 SVG
- 打包成一般的 `defer` 腳本，不用 `type="module"`，避免沙箱 iframe 或 `file://` 的 CORS 限制

## 資安與隱私保護說明

- **純前端離線模擬**：所有 UNIX／Bash／Git／Vim／Docker／網路延遲指令皆在瀏覽器記憶體內的虛擬檔案系統執行，**0 外部網路請求、0 後端傳輸、0 帳號追蹤**。
- **敏感資訊防呆與歷史遮罩**：內建敏感格式攔截、指令歷史遮罩與關卡重要文物保護機制（防止誤刪關鍵檔案或將假密鑰寫進版本庫），避免玩家養成外洩憑證的習慣。
- **本機資料隔離**：遊戲進度、勳章與語系偏好僅存於瀏覽器本機 `localStorage`；在私密瀏覽或沙盒 iframe 停用儲存空間時自動退回記憶體模式，不報錯也不外傳資料。

## 多語系（i18n）架構說明

- 語系模組集中於 `src/i18n/locale.ts`，採型別安全鍵值字典（`zh-TW`／`en`），支援 `{變數}` 插值、缺鍵自動退回繁體中文，並以 `localStorage['sq_locale']` 記憶使用者選擇（無儲存空間時安全退回記憶體）。
- 首頁右上角與主介面頂欄皆設有 `中文 / EN` 切換鈕，點擊可即時重繪整個應用程式外殼（首頁、頂欄、關卡選單、STEP 1/2 面板、沙盒與實戰場景、勳章殿堂與藥舖、4 步新手導覽、Vim 狀態提示與過關卡片），無需重新整理頁面。
- 全站 61 關長劇情（`story`）與冒險筆記（`clue`）維持原創繁體中文（切換英文時於 STEP 1 顯示提示標示），未來新增第三語系只需在字典補上翻譯鍵值即可擴充。

## AI 使用說明

這個作品在開發過程中大量使用 AI 協助。

| 工具 | 用途 |
| --- | --- |
| Claude Code／Gemini，以 OpenBot Agent「前端工程師」的身分執行 | 撰寫遊戲程式（指令模擬器、Bash 直譯器、Git 模擬、介面、樣式）、關卡內容與劇情文字、單元測試、自動化瀏覽器測試與截圖、這份 README |
| OpenBot Agent「專案管理員」 | 整理隊伍的決定、拆分工作、安排時程與驗收 |
| Antigravity（Gemini） | 實作中後段與專家離線指令引擎（`extra-commands.ts`、Heredoc、背景工作、符號連結／權限、YAML 校驗與 SSH 模擬）、補齊三路線剩餘 34 關至全 15 章 58 關與單元測試 |
| Higgsfield Plus（`gpt_image_2_6`），由 OpenBot Agent「遊戲美術總監」操作 | 生成 16-bit 像素復古 RPG 風格原創美術（主視覺、三路線卡片、過關橫幅、小火精「游標」4 表情與王國 NPC 立繪） |
| OpenBot Agent「遊戲敘事與音訊設計師」 | 撰寫奇幻王國劇本與關卡劇情（最終版已依需求移除全部背景音樂與音效） |

### 開發紀錄
- 12/5：加入鍵盤快速鍵與 Bash 歷史展開：所有對話框按 Esc 或點外面就能關（編輯器有改過會先確認）、F1／終端機標題列「F1 快速鍵」打開快速鍵表（中英文）、Alt+H 提示、Alt+M 關卡選單、Alt+B 勳章；焦點跑掉時打字自動回終端機；終端機支援 `!!`、`sudo !!`、`!$`（`histexpand.ts`＋11 項測試）。（AI：Claude Code）

- 12/5：建立專案骨架（Vite + TypeScript），完成虛擬檔案系統、指令列解析與 UNIX 基本指令、終端機介面、資料夾樹（含探索迷霧）、標題畫面與三條路線的選單、UNIX 第 1 關。（AI：前端工程師）
- 12/5：完成 Git 模擬引擎（add、commit、status、log、diff、branch、switch、checkout、merge 與衝突、stash、reset、revert、cherry-pick、rebase、reflog、bisect、.gitignore）、分支圖（珍珠節點、分支標籤、HEAD、合併線、等待中的提交）、資料夾樹的 Git 狀態標記，以及 Git 第 1 章四關。（AI：前端工程師）
- 12/5：完成 Bash 直譯器（變數與展開、單雙引號、命令與算術代換、`&&`／`||`、流程控制、函式、腳本執行、多行續行）、變數盒子面板與 Bash 第 1 章四關，並修補 QA 回報（`--help`、`git-1-4` 誤提交 `.env` 提示、過關視窗重複按鈕與長指令換行）。（AI：前端工程師）
- 12/5：全站換裝奇幻王國 Shellandia，接入 67 件 16-bit 美術與 13 檔離線配樂音效，完成全域 `tldr`、24 枚勳章殿堂與星露藥舖兌換，以及三路線第 1～2 章 24 關。（AI：前端工程師／遊戲美術總監／遊戲敘事與音訊設計師）
- 12/5：完成中後段與專家離線指令引擎（`extra-commands.ts`、VFS 符號連結／擁有者、Bash Heredoc／背景 `&`／`alias`／`$PATH`、Git `HEAD@{N}` 與 `show --stat`）並補齊三路線全 15 章 58 關（UNIX 27 關、Bash 15 關、Git 16 關）與單元測試。（AI：Antigravity / Gemini）
- 12/5：將終端機改為真實行內輸入（直接接在 `$` 旁、移除底部輸入框與預填指令按鈕），並將背景配樂更換為純離線 Web Audio API 柔和 Lo-Fi 環境配樂。（AI：Antigravity / Gemini）
- 12/5：接手完成手機 P1 版面撐寬修復與行動端輔助鍵、清除未使用 `bgm_*.mp3` 與假金鑰殘留字樣、實作「為什麼錯？」錯誤分析（`explain.ts`＋`why.ts`）與三路線自由沙盒練習模式（`sandbox.ts`）。（AI：Antigravity / Gemini）
- 12/5：任務目標改成劇情式「冒險筆記」線索（畫面不再出現完整過關指令，可自己勾選當筆記），提示改成兩層（方向提示不扣星、完整提示少 1 星），並新增線索不洩題的自動檢查。（AI：前端工程師）
- 12/5：修復 `rich()` 粗體包覆行內程式碼時漏出原始 `**` 的渲染問題（含 58 關自動回歸測試），並將左側任務看板重排為 STEP 1 先讀劇情 → STEP 2 冒險筆記＋步驟引導列與底部固定操作列。（AI：Antigravity / Gemini）
- 12/5：移除背景音樂（Web Audio API 配樂合成器），僅保留 10 項互動音效與靜音開關。（AI：Antigravity / Gemini）
- 12/5：依需求進一步全面移除所有互動音效（刪除 `audio.ts` 與 `public/assets/audio/*.mp3` 及靜音按鈕），使遊戲完全靜音。（AI：Antigravity / Gemini）
- 12/5：建立可擴充多語系架構（`src/i18n/locale.ts`，支援繁中／EN 即時切換與 `localStorage` 容錯），補齊 `webapp`／`docker-deploy` 沙盒網路延遲除錯演練方向，並於 README 補完資安與 i18n 架構說明。（AI：Antigravity / Gemini）
- 12/5：資安檢查與修補：擋下會讓瀏覽器卡死的正規表示式寫法（ReDoS）、替變數／檔案／`printf`／輸入長度設上限、指令出錯不再讓畫面沒反應、讀存檔時檢查型別（修掉竄改存檔造成的 XSS）、修補玩家作弊漏洞（說明指令前綴免計數、一行串多個指令只算一個、用 `echo`／註解假造過關、用符號連結繞過文物保護），並加上 24 項回歸測試（`regex.ts`、`limits.ts`、`tests/security.test.ts`）。（AI：Claude Code）
- 12/5：第二輪資安修補：萬用字元比對改用不回溯的線性比對（`glob.ts`，修掉 `*a*a*a…` 讓分頁卡死）、大括號展開與整個檔案系統加總量上限、遞迴過深改成清楚的錯誤說明、補上 `chmod`（只有擁有者可改）／`mkdir`／`cp`／`mv`／`ln`／`tar`／`ssh-keygen` 的權限檢查（原本可讀出 `/root` 檔案或在 `/root` 建檔）、偽造 tar 內容驗證、`__proto__`／`constructor` 等特殊名稱不再讀到 JavaScript 內部物件，並加上 13 項回歸測試（`tests/security-2.test.ts`）。（AI：Claude Code）
- 12/5：桌機版加入 VS Code 式自由版面：按住面板標題列拖曳到其他面板的上下左右邊緣即可停靠、放中間互換位置，面板間分隔線可拖拉調整長寬（方向鍵微調、雙擊平分），版面存在瀏覽器並可在頂欄「重設版面」（`dock.ts`＋`dock-tree.ts`＋單元測試）；平板／手機維持原版面。（AI：Claude Code）
- 12/5：自由版面 v2 比照 VS Code：面板可合併成分頁群組（拖到中間或分頁列，可重排分頁）、拖到整個版面最外圈可停靠到最上／下／左／右（例如終端機橫跨全寬放最下方）、雙擊標題列或分頁最大化；修正拖到分隔線與畫面下緣留白時沒有放置目標、矮面板上下區太窄、換關時重畫造成終端機失焦與觸控拖曳變捲動等問題。（AI：Claude Code）
- 12/5：修復合併後 `styles.css` 漏掉兩個 `}` 導致桌機版面失效的問題，並將自由版面的面板名稱與提示雙語化（繁中／EN）。（AI：Claude Code）
- 12/5：優化資料夾樹渲染效能（`fstree.ts` 快照簽章快取 0 重繪、資料夾點擊展開／折疊、單目錄超過 24 項分批展開），擴充進階沙盒場景（升級反向代理 `webapp`、新增 `docker-deploy` 容器部署與 `shell-auto` 24 檔腳本自動化挑戰），並修復開啟 Vim 後點提示／關彈窗失焦的 P1 問題。（AI：Antigravity / Gemini）
- 12/5：完成 4 項體驗升級：深度錯誤分析接入環境變數 `env` 與「技術原理」列（`why.ts`）、成就解鎖橫幅彈窗與殿堂動態進度條（總計／章節／特殊＋單枚勳章進度）、沙盒擴充 3 個純離線實戰場景（部署 Web 伺服器／線上事故排障／Git 團隊協作衝突）、以及純新手第 1 關 4 步輕量互動導覽（`tour.ts`）。（AI：Antigravity / Gemini）
- 12/5：內建終端機互動式 Vim 編輯器（`vim.ts`、`vim-view.ts`，支援 NORMAL／INSERT／COMMAND／SEARCH 模式與手機輔助鍵）並於 UNIX 第 6 章新增 3 關 Vim 教學關卡（全站 15 章 61 關，UNIX 30 關、Bash 15 關、Git 16 關）。（AI：Antigravity / Gemini）
- 12/5：實作全 58 關檔案與地點保護機制（`protect.ts`、`protect-rules.ts`），防止 `rm`／`rm -r`／`mv`／`cp`／`>`／`git rm`／`find -delete`／`sed -i` 等指令破壞關卡重要文物與地點，並加入真實互動式 `rm -i` 與 `rm -r` 非空資料夾風險確認及 58 關回歸測試。（AI：Antigravity / Gemini）
- 12/5：部署系統的金鑰掃描把資安測試裡的假金鑰誤判成真金鑰：偵測正規式與測試改成原始碼不出現金鑰前綴字樣，並在 AI 指引（CLAUDE.md／AGENTS.md／GEMINI.md）新增「假金鑰也不能長得像真金鑰」的必守規則。（AI：Claude Code）
- 12/5：`tldr` 輸出裡的指令名可以點（滑鼠或鍵盤 Enter），點了直接在終端機顯示那個指令的小抄說明；只顯示說明，不會執行或填入指令、不算嘗試次數。（AI：前端工程師／Claude Code）

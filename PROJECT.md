# Shell Quest：指令冒險 — 專案說明

吃客松 2026（師大資工 × GDG）參賽作品，隊伍 NCCUCS>NTNUCSIE。
本文件寫給隊友和隊友的 AI 工具：先讀完再動手。

## 比賽資訊
- 共同主題：**網頁遊戲**
- 附加 Track：**Track 01 Build for Builders**（Developer & Creator Tools）
- 開發時間：12/5（六）12:00 起，**12/6（日）15:30 停止改程式**，16:00 繳交截止
- 評分：主題符合度 30%、創意 24.5%、技術實作 24.5%、展示 21%
- **作品必須註明 AI 協助**（見 README 的「AI 使用說明」）

## 作品概念
在瀏覽器裡用模擬終端機，從 0 練到專家的 **UNIX、Bash、Git** 闖關遊戲。
- 首頁選路線：**UNIX／Bash／Git**，可自由選，不用照順序。
- 每條路線由新手到專家，每關有目標、提示（`hint` 指令）、過關檢查。
- 旁邊即時視覺化：資料夾樹（UNIX／Bash）、commit 分支圖（Git）。
- 進度與稱號依路線分開，存在 localStorage。
- 電腦與手機都能玩。

### 路線與章節
| 路線 | 章節（新手 → 專家） |
| --- | --- |
| UNIX | 新手村（pwd/ls/cd/mkdir/touch/cat/echo/rm/mv/cp、路徑）→ 文字偵探（grep/head/tail/wc/sort/uniq、`\|`、`>` `>>`）→ 權限與環境（ls -l/chmod/whoami/export/$VAR/.env）→ 專家（sed/awk/regex/find -exec/xargs） |
| Bash | 變數與引號 → 條件與迴圈（if/test/for/while/$?）→ 函式與參數（$1、.sh、chmod +x、./run.sh）→ 專家（自動化腳本） |
| Git | 基礎（init/add/commit/status/log/diff/.gitignore）→ 分支與衝突（branch/checkout/merge/解衝突/stash）→ 補救（reset/revert、金鑰誤 commit）→ 專家（rebase/cherry-pick/bisect/reflog） |

開發順序：**三條路線的新手關先都能玩**，再往深處加關。有餘力：find/tree/du、ps/kill、音效、成就。

## 技術與繳交規範（必守）
- 純前端靜態網站：Vite + TypeScript，不需要後端。
- `npm run build` → 產出 `dist/index.html`；vite `base: './'`，資源一律相對路徑。
- 平台沙箱**不能連外網**：不用 CDN、外部 API、執行期 AI 呼叫；字型與素材都打包進 dist。
- 繳交 `.zip`，不得含 `.env` 或任何金鑰（需要時附 `.env.example`）。node_modules / .git 會被略過。
- 本 repo 是 **Public**：絕對不要提交金鑰。
- 素材必須原創或可合法使用。

## 協作規則
- 直接推 `main`，**不要 force push**；推之前先 `git pull --rebase`。
- 每一版推上去都要能 `npm run build`。
- 指令模擬器要好擴充：每加一個指令就加一個測試。
- 記錄 AI 協助了哪些部分，最後整理進 README。

## 時程
| 時間 | 目標 |
| --- | --- |
| 12/5 18:00 | 三條路線各有可玩的新手關 |
| 12/5 23:00 | 各路線中段章節完成，手機可玩 |
| 12/6 12:00 | 專家關、介紹稿、截圖、作品簡介 |
| 12/6 15:30 | 最後一版推上、停止改程式 |
| 12/6 15:45 | 打包 zip，16:00 前上傳 |

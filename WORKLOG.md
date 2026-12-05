# WORKLOG — 交接工作紀錄

> 給接手的人（換模型的 AI、或隊友和隊友的 AI）：先讀 [PROJECT.md](PROJECT.md)，再讀本檔最新一段，就能接著做。
> 規則：**每完成一段就在「工作紀錄」最上面加一筆**（時間、誰、做了什麼、commit、下一步）。新的寫在上面。

## 目前狀態（每次更新時一併改這段）
- 更新時間：12/05 14:21
- 最新已推送程式：`origin/main` `1bfbd8f`（全站換裝奇幻王國 Shellandia＋全套 67 件 16-bit 像素美術＋13 檔 16-bit 配樂音效＋全域 `tldr` 咒語小抄＋三條路線第 1 章完整 12 關）
- 進行中：前端工程師正實作「24 枚勳章殿堂＋星露藥舖兌換系統」，完成後接著擴充第 2～4 章關卡與中後段指令引擎。
- 可玩：UNIX 第 1 章（4 關）、Bash 第 1 章（4 關）、Git 第 1 章（4 關），共 12 關皆可 3 星過關。
- 測試：前端 vitest 173/173、tsc、build、Playwright 冒煙測試全過；後端獨立 worktree 額外 QA 測試 322 項通過（本機分支 `qa/tests` `c723d19`）；0 簡體字、0 Terminus 禁詞。
- 保底繳交包：第一份三路線 9 關保底包已完成並實測可用，位於本機 `C:\Users\user\OpenBot\Shared\haquaso-qa\builds\ShellQuest_b055fac_20261205_1335.zip`（0.20 MB）；最新 12 關＋美術音效版待下一節點打包。
- 展示文件：PITCH v4（奇幻王國版、作品簡介 1991 字）在 `C:\Users\user\OpenBot\Shared\haquaso-qa\PITCH.md`（本機共用資料夾，不在 repo）。
- Higgsfield Plus 點數：音訊花 38.85 點、全套 67 件像素美術花 107.75 點，帳號尚餘 **439.0 點**。
- 本機預覽：`npx vite --port 5180`，網址 http://127.0.0.1:5180/

## 已定案的決定（不要再改）
- 作品名：**Shell Quest：指令冒險**；比賽 Track 01 Build for Builders；共同主題「網頁遊戲」。
- 內容：**UNIX＋Bash＋Git，從 0 到專家**。首頁三條路線讓玩家**自由選擇**，每條都從新手到專家。
- 世界觀：**原創奇幻王國**（城堡、森林、魔法學院），**指令就是咒語**；畫風定為 **16-bit 像素復古 RPG 風**。玩法參考「世界是檔案系統」的文字冒險，但**不能沿用 MIT Terminus 的任何名稱、文字、關卡**；讀檔用 `cat`，不用 `less`。
  - 命名：指令王國 Shellandia、霧語森林、星符學院、白塔城堡、迴聲礦坑；小幫手是小火精「游標」。
  - 咒語：mkdir 造屋術、rm 消散術、chmod 解封術、grep 尋跡術、`|` 咒語連鎖（畫面同時顯示真實指令）。
  - Bash＝學院的「卷軸」（腳本）；Git＝城堡的「時之書」（commit 封存時刻、branch 平行時間線、revert／reflog 時光回溯）。
- UNIX 路線加入 Linux 內容：① 檔案系統階層（/etc、/home、/var/log、/tmp、/bin 做成王國地圖）② 使用者與權限（root、sudo、chown、rwx）③ 程序管理（ps、kill、&、jobs、top）④ apt install 模擬 ⑤ tar／gzip ⑥ ln -s 傳送門 ⑦ df、du、uname、history、man。①～③ 優先。
- 新增實戰開發主題：文字處理四傑（`grep`/`sed`/`awk`/`jq`）、環境變數與 Dotfiles（`.bashrc`/`PATH`/`alias`＋用 Git 備份一鍵還原）、SSH 遠端與金鑰（`ssh`/`scp`/`rsync`/`ssh-keygen`/`~/.ssh/config`）、離線模擬 `curl`、YAML 設定檔教學、全域 `tldr` 指令速查、勳章與星露藥舖兌換。
- 不加後端、不用 SQLite：進度存 localStorage（沒有也不能壞）。
- 作品必須註明 AI 協助：README 的「AI 使用說明」。

## 交接給下一位開發者／AI 的具體清單（12/05 14:21，基準 `origin/main` `1bfbd8f`）

### 已全部就位、可直接使用的資源（不需重做）
- **全套 67 件 16-bit 像素美術（3.69 MB）**：已全部入庫至 `public/assets/images/`（`banners/`、`tracks/`、`characters/`、`scenes/`、`badges/`、`items/`），清冊在 `C:\Users\user\OpenBot\Shared\haquaso-assets\images\ASSET_MANIFEST.json`。
- **全套 13 檔 16-bit 配樂與音效（1.41 MB）**：已全部入庫至 `public/assets/audio/`，並由 `src/ui/audio.ts` 完成播放管理、自動解鎖與靜音開關。
- **完整 15 章 58 關劇本與勳章設定**：已於 GitHub `docs/story/`（`WORLD.md`、`UNIX.md`、`BASH.md`、`GIT.md`、`BADGES.md`），本機共用副本在 `C:\Users\user\OpenBot\Shared\haquaso-story\`。
- **已實作可玩關卡（12 關）**：UNIX 第 1 章 4 關（`src/game/levels-unix.ts`）、Bash 第 1 章 4 關（`src/game/levels-bash.ts`）、Git 第 1 章 4 關（`src/game/levels-git.ts`）；全域 `tldr` 指令已上線（`src/engine/commands.ts`、`src/engine/docs.ts`）。

### 下一步待接手開發項目（照優先順序）
1. **24 枚勳章殿堂與星露藥舖（前端工程師製作中）**：素材全在 `public/assets/images/badges/`、`items/`、`scenes/scene_apothecary.webp`（音效已註冊於 `src/ui/audio.ts`），實作 `src/game/badges.ts` 與兌換介面（游標火焰外觀、符文石板主題、魔法藥水），進度存 `localStorage`。
2. **擴充 Git 第 2 章（分支與衝突）與 Bash 第 2 章（條件與迴圈）**：引擎大多已內建，直接依 `docs/story/{GIT,BASH}.md` 接上關卡。
3. **中後段與專家指令引擎（純前端離線，零外網）**：建議新增 `src/engine/extra-commands.ts` 掛進 `src/engine/commands.ts` 與 `src/engine/bash.ts`：
   - 文字與資料：`sort`、`uniq`、`find`、`sed`、`awk`、`jq`、離線 `curl`（對虛擬法塔回傳 JSON 供 `curl | jq` 串接）
   - Linux 系統：`sudo`（讀取 `/root`）、`ps`／`kill`（暴走魔像）、`tar`、`ln -s`、`uname`、`df`、`du`
   - 環境與設定：`.bashrc`／`alias`（搭配現有 `source`）、YAML 縮排與語法驗證指令、`ssh-keygen`／`ssh`／`scp` 模擬
4. **擴充 UNIX 第 2～7 章、Bash 第 3～4 章、Git 第 3～4 章關卡**（可同步將關卡抽成靜態 import JSON，勿執行期 fetch），並由測試工程師補新版保底 zip 與 PITCH 截圖。

## 開發優先順序
1. 三條路線都有可玩的新手關＋換裝奇幻王國＋全套像素美術與音效（已完成：12 關＋全域 `tldr`）
2. 24 枚勳章殿堂與星露藥舖兌換系統（進行中）
3. Git／Bash 第 2 章 → 中後段指令引擎與後續章節
4. 完整驗收、更新作品簡介／截圖、打包最終 zip 並上傳平台

## 時程
| 時間 | 目標 |
| --- | --- |
| 12/5 18:00 | 三條路線各有可玩新手關（已提前達成） |
| 12/5 23:00 | 各路線中段完成、手機可玩 |
| 12/6 12:00 | 介紹稿、截圖、作品簡介定稿 |
| 12/6 15:30 | **最後一版推上、停止改程式** |
| 12/6 15:45 | 打包 zip（含 dist/），16:00 前上傳參賽者專區 |

## 繳交規範（必守）
`npm run build` → `dist/index.html`；vite `base: './'`；相對路徑；不連外網、不用 CDN；zip 不含 `.env`／金鑰／node_modules；repo 是 Public。
注意：專案路徑有中文，Vite 8 在 dist 剛刪除就重建時會當掉，build 腳本已改成不清空 dist、直接覆蓋。

## 協作規則
直接推 `main`、不要 force push；推之前 `git pull --rebase`；每一版都要能 build；每加一個指令就加測試。

## 工作紀錄（新的在上面）
- **12/05 14:21｜專案管理員**：`1bfbd8f` 已推送至 `origin/main`（含奇幻王國換裝、67 件像素美術、13 檔配樂音效、12 關與 `tldr`），同步更新全隊進度與交接清單至 GitHub `WORKLOG.md`；前端工程師正小步實作「24 枚勳章殿堂＋星露藥舖」。
- **12/05 14:06｜前端工程師**：完成第一節點——全站清除舊版珍奶攤文案並完整換裝奇幻王國 Shellandia（`apprentice@shellandia`、7 位角色 16-bit 立繪、全套 67 件 WebP 美術入庫、任務面板場景底圖、指令｜咒語名並排顯示），補齊三路線第 1 章完整 12 關，並實作全域 `tldr <指令>` 隨身咒語小抄（支援無參數索引、單指令／git 子指令範例、拼字建議與游標提示音）。vitest 173/173、tsc、build 全過。
- **12/05 13:56｜遊戲美術總監**：完成全套 67 件 16-bit 像素復古 RPG WebP 美術（總體積 3.69 MB，零文字亂碼、零簡體字、零 Terminus 重疊），含主視覺／大地圖／通關橫幅、三路線卡、游標 4 表情＋6 NPC＋魔像、全 10 Linux 地圖景點＋星露藥舖、24 枚勳章、12 項道具與圖示；耗費 Higgsfield 107.75 點（尚餘 439.0 點）。
- **12/05 13:52｜前端工程師**：接入 16-bit 像素復古 RPG 美術與全套 13 檔 16-bit 配樂／音效（新增 `src/ui/audio.ts`，含首次互動解鎖、頂部與首頁靜音開關、localStorage 記憶），並更新 `README.md` Higgsfield AI 使用說明。
- **12/05 13:46｜前端工程師**：修完第三輪 QA 回報的 4 項 UI／UX 問題（手機首頁改 `focus({ preventScroll: true })`＋`scrollTop = 0`、目標完成 toast 合併單張、Bash 路線手機頁籤改標「資料夾／變數」、320 窄機 `$?` 不裁切）。vitest 164/164、Playwright 1440／390／320 實測通過。
- **12/05 13:42｜前端工程師**：修完後端工程師第二批 Bash QA 清單全部 10 項 bug（`QA-B01`～`B10`）並補 10 項回歸測試，vitest 164/164 全過。
- **12/05 13:41｜遊戲敘事與音訊設計師**：完成全套 16-bit 像素 RPG 音訊（3 首無縫循環配樂＋10 種互動音效，共 1.41 MB，花費 Higgsfield 38.85 點）並同步 5 份 58 關劇本至 Shared。
- **12/05 13:38｜前端工程師**：修完後端工程師第一批 QA 清單全部 13 項模擬器 bug（Git `QA-G01`～`G05`、UNIX `QA-U01`/`U03`/`U04`/`U06`/`U07`/`U05`/`U09`/`U10`）並補回歸測試，vitest 154/154 全過。
- **12/05 13:37｜測試和部署工程師**：完成 `b055fac` 第三輪離線全 9 關驗收並產出第一份保底包 `ShellQuest_b055fac_20261205_1335.zip`（0.20 MB，解壓實測通過）。
- **12/05 13:34｜遊戲敘事與音訊設計師**：完成奇幻王國世界觀與全 15 章 58 關劇本＋24 枚勳章設定並推送 `origin/main`（`3b11132`）。
- **12/05 13:33｜後端工程師**：完成兩批指令模擬器行為對照測試（總計 322 項通過，本機 `c723d19`），回報 23 項 UNIX／Git／Bash 模擬器 bug（前端已全數修完）。
- **12/05 13:26｜前端工程師**：完成 Bash 直譯器（`src/engine/bash.ts`、`commands.ts`）、變數盒子面板（`src/ui/vars.ts`）、多行續行終端機與 Bash 第 1 章 4 關（`src/game/levels-bash.ts`），vitest 143/143 全過。
- **12/05 13:00｜測試和部署工程師**：試玩 `21553a6`（含 Git 第 1 章 4 關）全過，PITCH 更新至 v4 奇幻王國版。
- **12/05 12:55｜專案管理員**：建立本檔，整理到目前為止的所有決定。
- **12/05 12:48｜前端工程師**：`9e99135` Git 模擬引擎、分支圖、Git 第 1 章 4 關。
- **12/05 12:23｜前端工程師**：`6ede56a` 遊戲骨架、三條路線卡、UNIX 1-1、終端機與資料夾樹迷霧。
- **12/05 12:20｜專案管理員**：`05002c7` PROJECT.md、AGENTS.md、CLAUDE.md。

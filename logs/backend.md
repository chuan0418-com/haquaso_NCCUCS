# 後端工程師｜即時進度紀錄
> 寫法見 [README.md](README.md)。新的寫在最上面。

### 12/06 13:10｜✅ 完成｜指令解析器強化：陣列、間接展開、alias 細節（Claude Code，回應主辦單位 AI 建議）
- 要做：`arr=(a b c)`、`arr[i]=v`、`arr+=(d)`、`${arr[i]}`、`"${arr[@]}"`、`${#arr[@]}`、`${!arr[@]}`、`declare -a/-A` 關聯陣列、`unset 'arr[i]'`；`${!name}` 間接展開；`type`／新增 `command` 認得 alias；`\ls`、`'ls'` 跳過 alias；`ls -F`。
- 會動：`src/engine/bash.ts`、`src/engine/types.ts`、`src/engine/docs.ts`、新測試 `tests/bash-arrays.test.ts`（不動 `src/ui/`）。
- 結果：全部完成；`tsc`、`vitest` 46 檔全過、`build` 通過、金鑰掃描 0 命中。陣列鍵 `__proto__` 已防原型汙染、單一陣列上限 1 萬元素。
- 未做：`(( arr[i]++ ))` 算式裡直接寫陣列元素、`local -a`；關卡動態載入評估後暫不做（見 WORKLOG）。
- 程式在哪：main（commit 見 git log「feat(engine): Bash 陣列」）。

### 12/06 12:34｜✅ 完成｜Firebase 權杖到期／撤銷／權限拒絕／離線之繁中／EN 回饋與復原
- 程式在獨立工作區 `wt-cloud-recovery`，分支 `backend/cloud-recovery`，基底 `577b4d6`（未推遠端、未更動線上資料或部署、無任何真金鑰）。
- **雲端錯誤分類與防重試循環**（`src/cloud/api.ts`、`src/cloud/service.ts`）：
  - 新增 `classifyCloudError` 區分 `expired`（`TOKEN_EXPIRED`／`UNAUTHENTICATED`／`HTTP_401`）、`revoked`（`TOKEN_REVOKED`／`INVALID_REFRESH_TOKEN`／`USER_DISABLED`／`USER_NOT_FOUND`）、`permission`（`PERMISSION_DENIED`／`HTTP_403`）、`offline`（`OFFLINE`／`NETWORK`／`UNAVAILABLE`／`HTTP_503`），並於 `navigator.onLine === false` 即早回報 `OFFLINE`。
  - 新增 `withToken` 與共享 `refreshInFlight`：遇中途 `401` 最多強制換新權杖重試 **1 次**（絕不重試循環）；換新失敗或遭撤銷時以 `expireSession` 安全登出並保留 `lastError`／`lastErrorKind`／`lastEmail`；遇 `permission`／`offline` 自動設 `autoSyncPaused = true` 停止背景上傳，**全程絕不更動本機 `progress` 與 `snapshot`**。
- **繁中／EN 雙語 UI 回饋與復原操作**（`src/ui/cloud-view.ts`）：
  - 補齊 `errorText` 與 `cloudRecoveryInfo` 雙語說明（明確告知「本機存檔完整保留」）；新增復原卡片（已登入與到期登出皆顯示、預填 `lastEmail`），提供「手動重試同步／恢復連線後重試」、「重新登入」與「繼續離線遊玩」操作，同步狀態膠囊區分離線／權限不足已暫停。
- **驗證**：擴充 `tests/cloud.test.ts` 新增 6 組測試（單次換權杖恢復、到期失敗、撤銷重登、權限拒絕無循環、離線恢復、雙語檢查）；`npx tsc --noEmit`、`npx vitest run`（**45 檔、1214 passed | 16 skipped**）、`npm run build` 全數通過，OpenCC `s2tw` 0 簡體字。

### 12/06｜✅ 完成｜GitHub Actions 自動部署到 Firebase Hosting
- 已做：`firebase init hosting:github` 建好服務帳戶並寫入 repo Secret `FIREBASE_SERVICE_ACCOUNT_SHELL_QUEST_WEB`；新增 `.github/workflows/firebase-hosting-merge.yml`（推 main → 測試 → build → 部署 live）與 `firebase-hosting-pull-request.yml`（PR 預覽）。
- 改動：加 Node 22；build 前從 `https://shell-quest-web.web.app/__/firebase/init.json` 讀 Firebase 網頁設定（不需額外 Secret、repo 不放金鑰，log 會遮蔽）；測試失敗就不部署；連續推送時只部署最新一次。
- 驗證：第一次執行（run 47554268437，commit 577f910）43 秒完成，測試 1175 passed，線上版含雲端功能；Actions log 搜尋不到金鑰。之後把 checkout／setup-node 升到 v5（Node 20 棄用警告）。
- 之後：隊友推到 main 就會自動上線；測試失敗不會部署。本機不用再手動 `firebase deploy`。

### 12/06｜✅ 完成｜修正新帳號第一次登入出現「Document ... not found」
- 原因：`api.ts` 解析錯誤時先取 `message`，Firestore 404 的 message 是長句，沒被認成 NOT_FOUND，新帳號（雲端還沒有存檔）第一次同步就報錯。測試的假伺服器錯誤格式和真的不同，所以沒抓到。
- 修正：Firestore 錯誤改看 `status`，登入 API 才取訊息開頭的代碼；假伺服器改成真實錯誤格式，加 1 項錯誤格式測試。已重新部署。

### 12/06｜✅ 完成｜修正 Google 登入 redirect_uri_mismatch
- 原因：在 web.app 上改用同網域登入處理頁，但 Firebase 自動建立的 OAuth 用戶端只登記 `shell-quest-web.firebaseapp.com/__/auth/handler`。
- 修正：`src/cloud/google.ts` 一律用 `<專案>.firebaseapp.com`（可用 `VITE_FIREBASE_AUTH_DOMAIN` 覆寫，需先在 Google Cloud 憑證加重新導向 URI）。已重新部署。

### 12/06｜✅ 完成｜Google 登入＋線上實測
- Google 登入：`src/cloud/google.ts`（按下時從 gstatic 動態載入 Firebase Auth 13.4.0，彈出視窗登入，記憶體保存，取出權杖後交給既有 REST 流程）、`service.loginWithGoogle`、帳號頁「使用 Google 登入」按鈕、2 項測試。已部署。
- 線上實測（Node 腳本直接打 shell-quest-web）：電子郵件註冊、寫自己的排行榜／存檔、不能改別人分數、不能讀別人存檔、導師開班、學生加入、導師列出學生、學生不能看同學、導師查自己的班、公開排行榜 — 11 項全過，測試帳號與資料已刪除。
- Authentication 已由隊友在 Console 開啟電子郵件／密碼與 Google。Google 彈出視窗登入需要真人在瀏覽器試一次。

### 12/06｜✅ 完成｜部署到 Firebase Hosting：https://shell-quest-web.web.app
- 已做：Firebase 專案 `shell-quest-web` 建網頁應用程式、Firestore 資料庫（`firebase deploy --only firestore:rules` 自動開 API 並建庫）、發布 `firestore.rules`、`firebase deploy --only hosting` 上線；新增 `.firebaserc`。本機 `.env`（不提交）放網頁金鑰。
- 部署後已用空環境變數重建主工作目錄的 `dist/`，金鑰掃描 0 命中，打包 zip 不會帶到金鑰。
- Authentication 已開啟（電子郵件／密碼、Google）。
- 之後重新部署：`firebase deploy`（會用 `.env` 自動 build），部署完再跑一次 `VITE_FIREBASE_API_KEY= VITE_FIREBASE_PROJECT_ID= npm run build` 把 `dist/` 還原成無金鑰版本。

### 12/06｜✅ 完成｜Firebase Hosting 部署設定（`firebase.json`）
- 改了：`firebase.json`（新）、`.gitignore`（`.firebase/`）、README「雲端功能（選用）」、WORKLOG。
- 下一步：建 Firebase 專案 → `.env` 填兩個值 → `firebase use --add` → `firebase deploy`，再實測註冊、開班、加入班級。打包比賽 zip 前先移走 `.env` 再 build。

### 12/06 10:40｜✅ 完成｜Firebase 雲端存檔、排行榜、導生監控（選用功能）
- 要做：用 Firebase REST API（不裝 SDK）做帳號登入、雲端進度同步、星數排行榜，以及導師開班、學生用班級代碼加入、導師看全班進度。
- 只在設定 `VITE_FIREBASE_*` 環境變數時啟用（預計部署 Cloudflare Pages）；沒設定時首頁不出現入口，離線繳交版不受影響。金鑰只放 Cloudflare 環境變數，不進 repo。
- 會動：`src/cloud/`（新）、`src/ui/cloud-view.ts`（新）、`src/ui/app.ts`（首頁按鈕與對話框）、`src/game/storage.ts`（存檔通知）、`src/styles.css`（樣式附加在檔尾）、`firestore.rules`、`.env.example`、`tests/cloud.test.ts`。
- 驗證：tsc／vitest 40 檔 1174 passed／build 通過，headless Edge 截圖確認對話框。尚未接真的 Firebase 專案實測。
- 下一步：建 Firebase 專案（開電子郵件登入、建 Firestore、貼 `firestore.rules`、授權 Cloudflare 網域），在 Cloudflare Pages 設兩個環境變數後實測註冊、開班、加入班級。

### 12/06 01:31｜✅ 完成｜靜態 JSON 動態內容載入器＋離線 `yamllint` 指令
- 程式在獨立工作區 `wt-dynamic-yaml`，分支 `backend/dynamic-yaml`，基底 `710f5fe`（未推遠端、未部署）。
- **目標 1（動態內容載入器）**：新增 `src/game/content-loader.ts`（`DynamicSandboxSpec`／`DynamicPackJSON`、`parseDynamicPack` 防原型污染／64 檔／256 KB／路徑穿越阻擋與繁中／EN 雙語錯誤、`fetchDynamicPack` 支援 `http:`/`https:` 按需載入＋記憶體快取與 `file://`／無網路安全降級）與示範擴充包 `public/packs/extra-scenarios.json`（「CI 建置失敗排查」雙語場景）。
- **目標 2（離線 `yamllint`）**：於 `src/engine/extra-commands.ts` 實作 `lintYaml` 與 `yamllint [-s|--strict] <file...>`（偵測 Tab 縮排 `syntax error: found character '\t'`、冒號後缺空白、未閉合單／雙引號、奇數／錯亂縮排、同層重複 key、空檔案警告；雙語輸出與退出碼 0/1），補齊 `src/engine/docs.ts`（`tldr`/`man`）與 `src/engine/complete.ts`（Tab 補完）。
- **邊界說明**：為通過既有全套 EN 語系測試（`tests/i18n.test.ts`、`tests/devtools.test.ts`），另於 `src/i18n/sandbox-en.ts`、`src/i18n/command-reference.ts`、`src/i18n/devtools.ts` 各補上 1～4 行 `yamllint` 英文對照（未碰 `src/game/sandbox.ts`、`src/ui/`、`src/i18n/locale.ts`、`src/styles.css`）。
- **驗證**：新增 `tests/content-loader.test.ts`（9 項）與 `tests/yamllint.test.ts`（8 項）；`npx tsc --noEmit`、`npx vitest run`（**38 檔、1158 passed / 16 skipped**）、`npm run build` 全數通過，OpenCC `s2tw` 0 簡體字。

### 12/05 23:31｜✅ 完成｜英語模式引擎診斷與 Vim
- 程式在獨立工作區 `wt-engine-en`，分支 `backend/engine-en`，基底 `40e2ab4`，功能提交 `e60d2a8`。
- Bash、Git、Docker、進階 UNIX 指令、離線資安與檔案保護提示依語系顯示。錯誤分析能辨識英繁診斷。Vim 開著時也能以目前語系提供狀態文字。保留玩家輸入、檔名、檔案內容、提交訊息及退出狀態。
- 驗證：`npx tsc --noEmit`、`npx vitest run`、`npm run build` 均通過。33 個測試檔，1097 通過、16 項既有跳過。新測試含 61 關英繁參考解法重播。原始碼與建置輸出金鑰模式掃描零命中。
- 交接：`src/engine/commands.ts` 一般 UNIX 訊息及指令說明由 PM 合併處理。畫面仍須接上 `src/ui/why.ts` 卡片標籤、`src/ui/vim-view.ts` 輸入法提示、`src/game/game.ts` 意外例外訊息。另有前端負責的 `src/engine/cmdexplain.ts` 與 `src/engine/dryrun.ts`。這些路徑的整合畫面未驗。
- 依派工範圍只在功能分支本機提交。

### 12/05 20:39｜✅ 完成｜資安防呆遮罩＋`curl` 擬真網路延遲／逾時／重試模擬
- 已做（同步自本機 `main @ 86b8db1`，嚴守檔案邊界，僅動 `src/engine/security.ts`、`src/engine/shell.ts`、`src/engine/docker.ts`、`src/engine/extra-commands.ts`、`src/engine/docs.ts`、`src/engine/explain.ts`、`tests/security-network.test.ts`、`logs/backend.md`）：
  1. **資安防呆與 history 遮罩**（`src/engine/security.ts`、`src/engine/shell.ts`、`src/engine/extra-commands.ts`）：偵測 `sk-`、`ghp_`／`gho_`、`AKIA[0-9A-Z]{16}`、真實 `Bearer <長度>=16>`、`curl -u user:pass` 明文密碼與 `ssh`/`scp`/`rsync` 連往非教學外部網域／公網 IP；偵測時將 `world.history` 敏感片段自動遮罩成 `[REDACTED]`、不回顯明文並輸出友善資安提醒；完整放行 `beacon.shellandia`、`localhost`、`127.0.0.1`、私有 IP、SSH config 別名與教學假 token。
  2. **`curl` 擬真延遲／逾時／重試與內建實戰端點**（`src/engine/extra-commands.ts`、`src/engine/docker.ts`）：支援 `-v`/`--verbose` 標頭與 `X-Simulated-Latency-Ms`／`Timing: DNS | TCP | TTFB | Total` 拆解、`-m`/`--max-time` 逾時退出碼 `28`、`--retry <N>` 503 自動重試；同時於 `*.shellandia` 與 Docker `localhost:<port>` 內建 `/health`（35ms）、`/slow`（2400ms）、`/unstable`（420ms，503→第 2 次重試 200 OK）、`/metrics`（吞吐量／P95／錯誤率），同步維持沙盒預設 `world.http` 相容性。
  3. **說明與錯誤分析**（`src/engine/docs.ts`、`src/engine/explain.ts`）：補上 `curl`／`ssh`／`scp`／`ssh-keygen` 離線資安提醒與 `-v`/`-m`/`--retry` 範例，於 `explainError` 補上資安攔截、逾時 28、連線被拒 7、503 重試解析。
  4. **單元測試**（`tests/security-network.test.ts`）：8 組完整測試覆蓋金鑰攔截與 history 遮罩、白名單放行、`-v` 延遲拆解、`/slow` 逾時 28、`/unstable` 重試復原、`/metrics` 與 Docker 聯動及 `explainError`。
- 驗證：`npx tsc --noEmit` 通過、`npx vitest run` **24 檔 918 passed / 16 skipped**（1.36s）、`npm run build` 通過、OpenCC `s2tw` 0 簡體字。
- 程式在哪：本機 worktree `wt-qa` 分支 `qa/tests`（待專案管理員自本機合併或推送至 `main`）。

### 12/05 19:27｜✅ 完成｜離線 Docker 與 Docker Compose 模擬引擎（`src/engine/docker.ts`）
- 已做（同步自本機 `main @ a0296b4`，嚴守檔案邊界，僅動 `src/engine/docker.ts`、`src/engine/types.ts`、`src/engine/extra-commands.ts`、`src/engine/docs.ts`、`src/engine/complete.ts`、`tests/docker.test.ts`、`logs/backend.md`）：
  1. `src/engine/types.ts`：於 `World`／`WorldJSON` 加入可選 `docker?: DockerState`（`images`／`containers`／`nextSeq`），懶初始化不影響任何舊關卡或存檔。
  2. `src/engine/docker.ts`（新）：實作純離線 `docker`（`images`、`build` 解析 VFS `Dockerfile`、`run` 支援 `-d`/`-p`/`--name`/`-e` 與埠號／名稱衝突檢查、`ps`/`ps -a`、`logs`、`exec`、`stop`、`rm`/`rm -f`）與 `docker compose`／`docker-compose`（`up`/`ps`/`logs`/`down`，解析 `docker-compose.yml` 多服務）。
  3. `src/engine/extra-commands.ts`：註冊 `docker` 與 `docker-compose`，並於 `curl` 支援 `http://localhost:<port>`／`http://127.0.0.1:<port>` 對應執行中容器回傳 JSON／HTML 健康回應並寫入 `docker logs`（未啟動時回 `curl: (7) ... Connection refused`）。
  4. `src/engine/docs.ts` 與 `src/engine/complete.ts`：新增 `tldr docker`／`man docker` 說明（繁體中文台灣用語），並於 Tab 補完加入 `docker`／`docker compose` 子指令、映像檔與容器名稱補完。
  5. `tests/docker.test.ts`（新）：8 組完整單元測試，覆蓋所有指令、錯誤處理、`docker compose`、`curl localhost:<port> | jq` 聯動與補完。
- 驗證：`npx tsc --noEmit` 通過、`npx vitest run` **22 檔 903 passed / 16 skipped**、`npm run build` 通過、OpenCC `s2tw` 0 簡體字。
- 程式在哪：本機 worktree `wt-qa` 分支 `qa/tests`（待專案管理員自本機合併或推送至 `main`）。

### 12/05 18:56｜✅ 完成｜優化錯誤分析深度（`src/engine/explain.ts`＋`tests/explain.test.ts`）
- 已做（同步自本機 `main @ ad91c63`，嚴守檔案邊界，只改 `src/engine/explain.ts`、`tests/explain.test.ts`、`logs/backend.md`）：
  1. **向後相容介面升級**：保留 `ExplainInput`／`ErrorExplanation`（新增別名 `ExplainResult`），新增可選欄位 `ExplainInput.env?: Record<string, string>` 與 `ErrorExplanation.concept?: string`（1～2 句作業系統／Shell／Git 核心技術原理），既有呼叫端 `src/ui/why.ts` 不必修改即可運作。
  2. **深度技術解析補強**：
     - 變數未定義／空值展開（含 `env` 偵測、`set -u`、`echo "$VAR"`／`env` 排查、單雙引號展開差異與未加引號分詞錯誤）。
     - 權限不足（`owner/group/others` 與 `r`/`w`/`x` 權限位元、`ls -l`／`chmod` vs `sudo`、`/root` `700`、唯讀目錄上層 `w` 權限、`.sh` `+x`、`sudo cd` 子行程內建指令限制、`sudo ... >` 外層 Shell 重導向陷阱）。
     - Shell 語法陷阱（`VAR = value` 空白切詞、`[ -f x ]` 為獨立 `test` 指令、引號未閉合與單雙引號差異、`fi`/`done` 漏寫）。
     - 路徑與檔案類型（相對／絕對路徑、大小寫、隱藏檔 `.`、符號連結斷裂、`cat` 資料夾、`cd` 檔案）。
     - 選項／參數／管線（短選項 `-a` vs 長選項 `--all`、`$PATH` 與退出碼 `127`、`|` 接不吃 `stdin` 指令與 `xargs`、`>` 覆蓋 vs `>>` 附加）。
     - Git 核心概念（`.git` 隱藏目錄、工作區→暫存區→歷史紀錄三層模型／忘記 `git add`、`<<<<<<<` 衝突標記、游離 HEAD `detached HEAD`、子指令大小寫與拼字建議）＋保留關卡保護、YAML 與離線 `curl` 提示。
  3. **單元測試**：擴充 `tests/explain.test.ts`（10 大類情境、覆蓋全部新增深度解析與不暴雷檢查）。
- 驗證：`npx tsc --noEmit` 通過、`npx vitest run` **20 檔 865 passed / 16 skipped**、`npm run build` 通過、OpenCC `s2tw` 0 簡體字。
- 程式在哪：本機 worktree `wt-qa` 分支 `qa/tests`（待專案管理員自本機合併或推送至 `main`）。

### 12/05 18:34｜✅ 完成｜WORKLOG 0.6＋STORY_REVIEW 修正＋全部 12 項高優先 QA 差異（共 20 項轉正）
- 已完成（基底同步至 `origin/main @ a3b29af`，未重做 `explain.ts`）：
  1. **WORKLOG 0.6（`/root` 權限與過關自由度）**（`bd13001`→rebase 後）：
     - `/root` 權限阻擋：`ls`、`cd`、`tree`、`find`、`grep`、`head`/`tail`、`wc`、`sort`、`uniq` 皆檢查 `fs.can(..., 'r'/'x', user)`，普通學徒窺視 `/root` 一律回 `Permission denied（權限不足）`，`sudo` 正常存取。
     - UNIX 關卡放寬：`unix-2-1`（`grep -i -n` 分開寫、引號與管線）、`unix-2-2`（`head -3`/`tail -3`、`cat | wc -l`）、`unix-2-3`（`sort -u`、管線）、`unix-2-4`、`unix-3-2`、`unix-6-3`（`ln -s` 後直接 `ls -l` 不指定檔名即可過關）。
     - 新增 `tests/qa-freedom.test.ts`（8 項回歸測試全過）。
  2. **解鎖後的 `levels-git.ts`／`levels-bash.ts`／`badges.ts` 修正**（`ce0ec54`）：
     - `git-2-4`（P0）：第 2 目標改檢查 `includes('23:00') && !includes('誤植') && !includes('22:00')`，不再開場即成立。
     - `bash-2-3`（P1）：第 3 抽查目標放寬接受任一 `.scroll` 的 `cat`/`tail` 或讀取事件。
     - `badges.ts`（P2／P3）：修正 `badge_four_relics` 四關判斷條件，潤飾 `badge_reflog_hero` 與 `badge_grand_sage` 說明。
  3. **高優先 QA 模擬器差異全數修復（共 20 項 `it.skip` 轉正，剩 16 項中／低優先）**（`971f40b`、`605856f`＋本筆）：
     - 全部 12 項高優先：`curl -o`/`-O`（QA-U27）、`ln -s` 連資料夾穿透（QA-U31）、`sudo cd` 拒絕（QA-U34）、`sudo echo > /root` 權限（QA-U35）、`sed` `&`/`\1`/`\&`（QA-U13）、`awk` 字串串接（QA-U16）、`awk $NF`/`$(NF-1)`（QA-U17）、`awk &&`/`||`（QA-U18）、`grep` 預設 BRE（QA-U08）、`jq .[0]`/`[-1]`（QA-U24）、`tar -C`（QA-U29）、heredoc 展開 `$( )`/`$(( ))`/`\$`（QA-B11）。
     - 順手一併修復 8 項中／低優先：唯讀資料夾建檔權限（QA-U02）、`curl` 長選項與 `-fsSL`（QA-U28）、`jq` 陣列取欄位報錯（QA-U25）、`test -L`/`-h`（QA-U32）、`sed` 樣式內 `;`（QA-U14）、`sed` 預設 BRE 與 `s///2`（QA-U15）、`awk` 算術優先序與括號（QA-U19）、`awk ~`/`!~`/`!/re/`（QA-U21）。
  4. **交接**：已將 36 項模擬器差異清單傳給前端工程師（副本專案管理員）。
- 驗證：`tsc --noEmit` 通過、vitest **19 檔 857 passed / 16 skipped**（`qa-unix.test.ts` 0 skipped）、`npm run build` 通過、變更檔 0 簡體字。
- 程式在哪：本機 worktree `wt-qa` 分支 `qa/tests`（基底 `a3b29af`）；若推遠端仍遇 Windows Schannel `SEC_E_UNTRUSTED_ROOT`，需於正常憑證環境執行 `git push origin HEAD:main`。
- 下一步：待推上 `main`；剩餘 16 項中／低優先 `it.skip`（`find -type l`/`-maxdepth`、`xargs -n`/`-I`、`awk printf`/`-v`/`%.6g`、`jq map`、`gzip -k`/`-c`、`chown` 查帳號、`sudo` 群組／擁有者、`alias` 子 shell、`type`/`which`、`git show --stat` 行數與 `<commit>:<file>`）視比賽時間決定是否續修。

### 12/05 18:27｜✅ 已完成（詳見 18:34）｜修復高優先 QA 模擬器差異（`it.skip` 轉正）
- 已完成 WORKLOG 0.6（未動 `explain.ts`、`levels-bash.ts`、`levels-git.ts`）：
  1. `/root` 權限阻擋：`ls`、`cd`、`tree`、`find`、`grep`、`head`/`tail`、`wc`、`sort`、`uniq` 均檢查 `fs.can(..., 'r'/'x', user)`，普通學徒存取 `/root` 一律回 `Permission denied（權限不足）`，`sudo` 仍正常通過。
  2. UNIX 關卡過關自由度放寬：`unix-2-1`（支援 `grep -i -n` 分開寫、引號與管線）、`unix-2-2`（支援 `head -3`/`tail -3`、`cat | wc -l`）、`unix-2-3`（支援 `sort -u`、`cat | sort | uniq -c`）、`unix-2-4`（管線與 `ev('read')`）、`unix-3-2`（管線 `tail`）、`unix-6-3`（`ln -s` 後直接 `ls -l` 不指定檔名即可過關）。
  3. 新增回歸測試 `tests/qa-freedom.test.ts`（6 項全過），vitest 19 檔 835 passed / 36 skipped、`tsc --noEmit`、`npm run build` 全過。
- 下一步：依序修復高優先 QA 模擬器差異（`curl -o`、`ln -s` 連資料夾、`sudo cd`/`sudo echo >`、`grep` 預設 BRE、`tar -C`、`jq .[0]`、`sed` `&`/`\1`、`awk` `$NF`/串接/`&&`、heredoc `$()`）並取消對應 `it.skip`。

### 12/05 18:20｜✅ 已轉向（依緊急同步還原 explain.ts）｜交接 36 項 QA 模擬器差異清單＋補齊 `explain.ts` 缺漏項目與測試
- 已做：將 `qa/tests` rebase 對齊 `origin/main`（`5ed0407`，已透過 GitHub 確認為遠端最新）；核對 `logs/agy.md` 確認 agy 已於 `61d10c4`／`5ed0407` 建立初版 `src/engine/explain.ts`、`src/ui/why.ts` 與 `tests/explain.test.ts`（7 項）；重跑 vitest 18 檔 829 passed / 36 skipped。
- 會動：`src/engine/explain.ts`、`tests/explain.test.ts`、`WORKLOG.md`、`logs/backend.md`（不碰 UI，完整保留 `5ed0407` 關卡保護卡片與 `why.ts` 介面）。
- 要補齊：`explain.ts` 目前缺 `knownPaths` 近似檔名／大小寫建議、相對／絕對路徑與 `cwd` 說明、Git 子指令拼字建議、Git detached HEAD、區分「忘了 `git add`」與「沒有改動」、`fi`/`done` 漏寫、`$` 變數未加引號、`>` 與 `>>` 差別、`|` 後接不吃 stdin 的指令、以及游標口吻與完整分類測試。
- 程式在哪：本機分支 `qa/tests` @ `5ed0407`（目前 `git fetch` 遇 Windows Schannel `SEC_E_UNTRUSTED_ROOT`，不繞過 SSL）。
- 下一步：① 傳送 36 項模擬器差異清單給前端（副本專案管理員）；② 補齊 `src/engine/explain.ts` 與 `tests/explain.test.ts` 並完成全套驗證。

### 12/05 16:57｜✅ 完成第 1 項，停在這裡（額度將用完）｜第 2 項 explain.ts 尚未開始
- 已完成：新指令引擎對照測試已推 main @ `75b5c15`：`tests/qa-text-tools.test.ts`（find／xargs／sed／awk／jq／curl 離線，含不連網檢查）、`tests/qa-system.test.ts`（tar／gzip／ln -s／chown／sudo／alias／PATH／heredoc）、`tests/qa-git-advanced.test.ts`（reflog `HEAD@{N}`、`show --stat`、bisect）。和真實 Bash／Git 不同的 34 項標 `it.skip`：QA-U12～U41、QA-B11～B13、QA-G06～G07。
- 驗證：rebase 到最新 main 後 vitest 14 檔 809 passed／36 skipped、`tsc --noEmit`、`npm run build` 全過；7 個 `tests/qa-*.test.ts` OpenCC 0 簡體字。
- 還沒做：① bug 清單**還沒傳給前端工程師**。每一項的重現、預期、實際都寫在三個新測試檔 `it.skip` 的註解裡。② `src/engine/explain.ts`、`tests/explain.test.ts` **完全沒開始**，沒有半成品、沒有 wip 分支。
- 建議優先順序（給前端）：高＝U27 `curl -o`、U31 `ln -s` 連資料夾、U34 `sudo cd`、U35 `sudo echo >`、U13 sed `&`／`\1`、U16～U18 awk 串接／`$NF`／`&&`、U08 grep 基本正規表示式、U24 jq `.[0]`、U29 `tar -C`、B11 heredoc 的 `$()`；中＝U02、U12、U14、U19～U22、U25、U28、U30、U32、U37、B12、B13；低＝U15、U23、U26、U33、U36、U39～U41、G06、G07。
- 程式在哪：main @ `75b5c15`；本機分支 `qa/tests` 與 main 相同，沒有未提交的改動。
- 下一步：① 照上面優先順序把 bug 清單傳給前端工程師（副本專案管理員）；② 依 16:50 那筆的簽名做 `explain.ts`＋測試，全綠再推 main。

### 12/05 16:52｜✅ 完成（見 16:57）｜第 1 項後半：新指令引擎對照測試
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

/** 可擴充多語系架構（zh-TW / en）：型別安全鍵值、變數插值、缺鍵退回繁中與無 localStorage 容錯。 */

export type Locale = 'zh-TW' | 'en';

export const LOCALE_STORAGE_KEY = 'sq_locale';

const ZH_TW = {
  // 品牌與首頁
  'app.subtitle': '指令冒險',
  'app.homeAria': '回到標題畫面',
  'app.tagline': '在指令王國 Shellandia，用真實終端機咒語從新手練到專家',
  'app.storyHtml': '這裡沒有滑鼠，王國的一磚一瓦全由<b>資料夾與檔案</b>編織而成。<br>帶著小火精「游標」，任選一條路線展開冒險！',
  'app.continuePrefix': '繼續上次：',
  'app.levelSelect': '關卡選單',
  'app.linuxIntro': 'Linux 環境介紹',
  'app.sandboxEntry': '自由沙盒練習',
  'app.rewardsEntry': '勳章與藥舖（{got}/{total}）',
  'app.langToggleAria': '切換介面語言（繁體中文／English）',
  'app.langDesktop': '中文 / EN',
  'app.langCompact': 'EN',

  // 路線卡片
  'track.unix.tagline': '探索霧語森林與王國地圖',
  'track.unix.desc': '路徑、檔案、尋跡、Linux 目錄、權限、程序管理，到 vim、find、sed、awk、jq、SSH。',
  'track.unix.place': '霧語森林・王國地圖',
  'track.bash.tagline': '星符學院・自動化卷軸課',
  'track.bash.desc': '符文變數、引號、條件結界、迴圈詠唱、函式與 .sh 封印卷軸、YAML 與 Dotfiles。',
  'track.bash.place': '星符學院・卷軸殿',
  'track.git.tagline': '白塔城堡・守護時之書',
  'track.git.desc': '封存時刻、平行時間線、融合衝突、密鑰搶救，到 rebase、bisect 與 reflog。',
  'track.git.place': '白塔城堡・時之書庫',
  'track.meta': '稱號：<b>{title}</b>・{done}/{total} 關・',
  'track.wip': '關卡製作中',
  'track.goContinue': '繼續',
  'track.goStart': '開始',
  'track.goSoon': '敬請期待',

  // 頂欄與分頁
  'header.sandboxLab': '實戰演練沙盒',
  'header.sandboxFree': '自由沙盒練習',
  'header.switchSandbox': '切換沙盒路線',
  'header.openLevels': '開啟關卡選單',
  'header.badgeLabel': '勳章 ',
  'header.openRewards': '開啟勳章殿堂與星露藥舖',
  'header.trackTitle': '{track} 稱號',
  'header.layoutReset': '重設版面',
  'header.layoutResetToast': '版面已恢復預設',
  'header.layoutResetTitle': '拖曳面板標題列可換位置，拖拉分隔線可調整大小；按這裡恢復預設版面',
  'tab.mission': '劇情',
  'tab.sandbox': '沙盒',
  'tab.tree': '資料夾',
  'tab.treeVars': '資料夾／變數',
  'tab.graph': '分支圖',

  // 關卡選單與難度
  'levels.title': '選擇路線與關卡',
  'levels.close': '關閉選單',
  'levels.progress': '{track} 稱號 <b>{title}</b>',
  'levels.doneCount': '完成 {done}/{total} 關・',
  'levels.wip': '製作中',
  'levels.coming': '這一章還在準備中，敬請期待！',
  'levels.starsAria': '{n} 顆星',
  'levels.unfinishedAria': '尚未完成',
  'rank.beginner': '新手',
  'rank.starter': '入門',
  'rank.intermediate': '進階',
  'rank.expert': '專家',
  'rank.sandbox': '自由探索',
  'rank.scenario': '實戰演練',
  'rank.open': '無目標',

  // 左側任務面板（STEP 1 / STEP 2）
  'mission.chapterTag': '{track}・第 {no} 章 {title}',
  'mission.flow1': '先讀劇情找咒語',
  'mission.flow2': '照冒險筆記施法',
  'mission.step1Title': '先讀劇情',
  'mission.step1Sub': '背景與新咒語都在這裡',
  'mission.storyLangNote': '',
  'mission.step2Title': '冒險筆記',
  'mission.notesTip': '讀完劇情後，在右側終端機打指令；達成會自動打勾，未達成的也可手動勾當筆記。',
  'mission.clueDone': '達成',
  'mission.clueNote': '筆記',
  'mission.clueUnknown': '？？？',
  'mission.hintDir': '方向提示',
  'mission.hintFull': '完整提示',
  'mission.hintBtn': '提示',
  'mission.hintFullBtn': '完整提示 −1★',
  'mission.hintFreeBtn': '完整提示（免扣星）',
  'mission.restart': '重新開始',
  'mission.tour': '導覽',
  'mission.tourAria': '重看新手互動導覽',
  'mission.linuxIntro': 'Linux 簡介',
  'mission.linuxIntroAria': '開啟 Linux 環境介紹',
  'mission.restartedToast': '已重新開始這一關',
  'mission.bannerTip': '先讀左側 <b>STEP 1 劇情</b>認識咒語，再依 <b>STEP 2 冒險筆記</b>在下方 <code>$</code> 旁施法；查範例打 <code>tldr 指令</code>，卡關打 <code>hint</code>。',
  'mission.clueDoneLine': '線索達成：<b>{clue}</b>',
  'mission.clueDoneToast': '線索達成：{clue}',
  'mission.clueMultiToast': '一次達成 {n} 條線索！（{count}/{total}）',
  'mission.worldChanged': '王國起了變化……',
  'mission.clueCheckDoneTitle': '這條線索已經達成',
  'mission.clueCheckNoteTitle': '自己勾選或取消，當作冒險筆記（不影響過關判定）',

  // 終端機與視覺化面板標題
  'panel.mission': '劇情與冒險筆記',
  'panel.terminal': '終端機',
  'panel.termTip': 'Tab 補完・↑↓ 歷史指令・Ctrl+L 清除',
  'panel.tree': '資料夾樹',
  'panel.vars': '變數盒子',
  'panel.graph': 'Git 分支圖',
  'graph.legend': '一顆光點＝一個時刻',

  // 變數盒子
  'vars.legend': '名稱=值，用 $名稱 拿出來',
  'vars.emptyHtml': '還沒有符文變數。試試輸入 <code>HERO=見習法師</code>',
  'vars.exportTitle': 'export 過：執行腳本時也看得到',
  'vars.blank': '（空的）',
  'vars.func': '函式',
  'vars.statusLabel': '上一個指令的結束狀態 ',
  'vars.ok': '成功',
  'vars.bad': '失敗',

  // 資料夾樹
  'tree.fogHtml': '還沒看過，用 <code>ls</code> 探索',
  'tree.moreBtn': '顯示其餘 {n} 項',
  'tree.count': '{n} 項',
  'tree.symlinkTitle': '符號連結指向 {target}',
  'tree.here': '你在這裡',
  'tree.gitDotTitle': '裡面有還沒提交的變動',
  'tree.gitStagedNew': '新檔案，已放進暫存區，等 git commit',
  'tree.gitStagedMod': '修改已放進暫存區，等 git commit',
  'tree.gitMod': '改過了，還沒 git add',
  'tree.gitIgnored': '忽略',
  'tree.gitIgnoredTitle': '被 .gitignore 忽略，Git 不會追蹤它',
  'tree.gitUntracked': '新檔案，Git 還沒開始追蹤（untracked）',
  'tree.gitConflict': '衝突',
  'tree.gitConflictTitle': '有衝突：打開檔案解決後再 git add',

  // Git 分支圖
  'graph.noRepoHtml': '<p><b>還沒有 Git 儲存庫</b></p><p>輸入 <code>git init</code> 建立儲存庫。之後每次 <code>git commit</code>，這裡就會點亮一顆新的時間節點。</p>',
  'graph.noCommitHead': '儲存庫建立好了，還沒有任何提交',
  'graph.noCommitStaged': '暫存區已經有 {n} 個檔案，輸入 <code>git commit -m "說明"</code> 就會點亮第一顆時間節點！',
  'graph.noCommitEmpty': '先用 <code>git add 檔名</code> 把檔案放進暫存區，再 <code>git commit</code>。',
  'graph.pendingMergeConflict': '合併中・{n} 個衝突',
  'graph.pendingMergeReady': '合併中・可以 commit',
  'graph.pendingPickConflict': '{kind}・有衝突',
  'graph.pendingPick': '{kind} 中',
  'graph.pendingNext': '下一個提交',
  'graph.nodeTitle': '{id}：{msg}（點一下看詳細）',
  'graph.tagDetached': 'HEAD 直接指著這個提交（分離 HEAD）',
  'graph.tagCurrent': 'HEAD → {label}：你現在在這個分支上',
  'graph.tagBranch': '分支 {label}',
  'graph.filesCount': '{n} 個檔案',
  'graph.mergeCommit': '合併提交',
  'graph.detachedHead': '分離 HEAD',
  'graph.noCommits': '還沒有提交',
  'graph.conflicts': '{n} 個衝突',
  'graph.staged': '已暫存 {n}',
  'graph.unstaged': '未暫存 {n}',
  'graph.rebasing': 'rebase 中',
  'graph.bisecting': 'bisect 中',
  'sandbox.bannerTip': '隨意嘗試任何指令——本模式不算星、不給星塵幣、不解鎖勳章；弄亂可隨時按左側「重置場景」。',

  // 過關行內卡片
  'win.title': '過關！',
  'win.trackClear': '路線全破！',
  'win.stat': '你用了 <b>{count}</b> 個指令（三星目標：{par} 個以內）',
  'win.usedHint': '・看過完整提示 <b>−1★</b>',
  'win.starRule': '星數規則：{par} 個指令內 3 星、{par2} 個內 2 星，其餘 1 星；看過「完整提示」少 1 星（最低 1 星），只看「方向提示」不扣星。',
  'win.newTitle': '獲得 {track} 新稱號：<b>{title}</b>',
  'win.coinsEarned': '獲得 <b>+{coins}</b> 星塵幣（目前共 {total} 枚）',
  'win.nextBtn': '下一關：{label} {title}',
  'win.backMapBtn': '回到關卡選單',
  'win.mapBtn': '關卡選單',
  'win.replayBtn': '再玩一次',

  // 沙盒與實戰場景
  'sandbox.modalTitle': '自由沙盒與實戰場景',
  'sandbox.modalDesc': '純離線自由練習場：無過關限制、不算星、不改冒險存檔，弄亂隨時一鍵重置。',
  'sandbox.baseHeading': '基礎路線練習場',
  'sandbox.scenarioHeading': '實戰演練場景（模擬真實工程情境）',
  'sandbox.baseLabel': '基礎路線',
  'sandbox.scenarioLabel': '實戰場景',
  'sandbox.panelTagScenario': '沙盒實戰場景',
  'sandbox.panelTagFree': '自由沙盒練習',
  'sandbox.disclaimer': '本模式純離線運作，不算星、不給星塵幣、不解鎖勳章，也不會影響你的冒險進度。',
  'sandbox.goalsTitle': '建議練習方向',
  'sandbox.goalsCount': '純目標・自由解法',
  'sandbox.resetScenario': '重置場景',
  'sandbox.resetWorld': '重置沙盒世界',
  'sandbox.resetToast': '沙盒場景已重置',
  'sandbox.backCampaign': '回到冒險',
  'sandbox.docsTitle': '咒語速查手冊',
  'sandbox.docsSub': '純閱讀・請親手輸入',
  'sandbox.example': '範例 {n}',
  'sandbox.hint': '（自由沙盒沒有關卡目標，想查指令範例可輸入 tldr <指令> 或看左側手冊）',
  'sandbox.short.webapp': 'Web 部署',
  'sandbox.short.docker-deploy': 'Docker 部署',
  'sandbox.short.shell-auto': 'Shell 自動化',
  'sandbox.short.incident': '事故排障',
  'sandbox.short.git-team': 'Git 協作',
  'sandbox.unix.title': 'UNIX／Linux 自由沙盒',
  'sandbox.unix.subtitle': '檔案系統、權限、管線、文字四神器、程序管理與 vim 任意練習',
  'sandbox.bash.title': 'Bash 卷軸自由沙盒',
  'sandbox.bash.subtitle': '變數、引號、if／for／while、函式、.sh 卷軸與 YAML 練習',
  'sandbox.git.title': 'Git 時之書自由沙盒',
  'sandbox.git.subtitle': 'commit、branch、merge、衝突、stash、reset、rebase、reflog 任意試',
  'sandbox.webapp.title': '實戰：反向代理與 Web 伺服器部署',
  'sandbox.webapp.subtitle': '修復反向代理上游埠號、授權啟動與健康檢查腳本、網路延遲除錯與 502 排查',
  'sandbox.docker-deploy.title': '實戰：Docker 容器化部署',
  'sandbox.docker-deploy.subtitle': '建置映像檔、背景啟動與埠號映射、網路延遲／重試驗證與 Compose 多服務編排',
  'sandbox.shell-auto.title': '實戰：Shell Script 檔案自動化挑戰',
  'sandbox.shell-auto.subtitle': '用腳本批次歸檔 24 個混雜檔案、清暫存、統計日誌錯誤並打包備份',
  'sandbox.incident.title': '實戰：線上事故排障救火',
  'sandbox.incident.subtitle': '多層日誌搜查、終止暴走行程、修復斷裂捷徑與收緊密鑰權限',
  'sandbox.git-team.title': '實戰：Git 團隊協作與衝突演練',
  'sandbox.git-team.subtitle': '預建功能分支與緊急修復分支，親手合併解衝突、還原與救援提交',

  // 勳章殿堂與星露藥舖
  'rewards.title': '勳章殿堂與星露藥舖',
  'rewards.coins': '星塵幣',
  'rewards.close': '關閉勳章與藥舖',
  'rewards.tabBadges': '勳章殿堂（{got}/{total}）',
  'rewards.tabShop': '星露藥舖（道具與外觀）',
  'rewards.totalProgress': '總成就進度',
  'rewards.chapterProgress': '章節通關',
  'rewards.specialProgress': '特殊彩蛋',
  'rewards.chapterGroup': '章節通關勳章（15 枚）',
  'rewards.specialGroup': '特殊與彩蛋勳章（9 枚）',
  'rewards.unlocked': '已解鎖',
  'rewards.locked': '未解鎖',
  'rewards.shopTitle': '星露藥舖',
  'rewards.shopDesc': '首次過關 +30、三星 +20、每枚勳章 +50 星塵幣。永久外觀可隨時免費切換！',
  'rewards.achKicker': '✦ 成就解鎖！',
  'rewards.achOpen': '前往殿堂',
  'rewards.achClose': '關閉成就通知',

  // 新手 4 步導覽
  'tour.aria': '新手互動導覽',
  'tour.kicker': '新手導覽 {cur}/{total}',
  'tour.skip': '略過導覽',
  'tour.prev': '上一步',
  'tour.next': '下一步',
  'tour.done': '開始冒險！',
  'tour.s1.title': '① 先讀 STEP 1 劇情',
  'tour.s1.body': '先讀這裡的 NPC 對話！劇情裡藏著要用的咒語名字與線索方向，不需要死背指令。',
  'tour.s2.title': '② 看 STEP 2 冒險筆記',
  'tour.s2.body': '完成每一項目標會自動打勾！你也可以自己點選打勾當備忘筆記，不影響過關判定。',
  'tour.s3.title': '③ 在終端機 $ 旁直接輸入',
  'tour.s3.body': '在 $ 旁直接打指令按 Enter 施法！打檔名按 Tab 可自動補完，按 ↑↓ 可叫回歷史指令。',
  'tour.s4.title': '④ 卡關幫手：提示與 tldr',
  'tour.s4.body': '卡關隨時按「提示」（第 1 層方向提示不扣星），或在終端機打 tldr 指令 翻隨身咒語小抄！',

  // Vim 狀態提示
  'vim.help.i': '插入',
  'vim.help.o': '新行插入',
  'vim.help.esc': '返回',
  'vim.help.dd': '刪行',
  'vim.help.u': '復原',
  'vim.help.search': '搜尋',
  'vim.help.wq': '存檔離開',
  'vim.help.qbang': '放棄離開',
  'vim.pos': '第 {row}/{total} 行，第 {col} 欄',
  'vim.flag.protected': '[受保護]',
  'vim.flag.readonly': '[唯讀]',
  'vim.flag.new': '[新檔]',

  // 鍵盤快速鍵與對話框
  'shortcuts.title': '鍵盤快速鍵',
  'shortcuts.closeAria': '關閉快速鍵說明',
  'shortcuts.tipLink': 'F1 快速鍵',
  'shortcuts.tipLinkTitle': '打開鍵盤快速鍵表',
  'shortcuts.backdropTitle': '點外面或按 Esc 關閉',
  'shortcuts.secGlobal': '整個畫面',
  'shortcuts.secTerm': '終端機',
  'shortcuts.secHistory': '歷史展開（真實 Bash 也能用）',
  'shortcuts.or': '或',
  'shortcuts.esc': '關閉目前的視窗（也可以點視窗外面的暗色區域）',
  'shortcuts.f1': '打開這張快速鍵表',
  'shortcuts.altH': '看提示（第 1 層方向提示不扣星）',
  'shortcuts.altM': '打開關卡選單',
  'shortcuts.altB': '打開勳章殿堂與星露藥舖',
  'shortcuts.typeKey': '直接打字',
  'shortcuts.type': '焦點跑掉時，打字會自動回到終端機',
  'shortcuts.enter': '執行指令',
  'shortcuts.tab': '自動補完指令或檔名（有好幾個選項時會全部列出來）',
  'shortcuts.arrows': '叫回之前打過的指令',
  'shortcuts.ctrlC': '取消這一行或還沒打完的多行指令',
  'shortcuts.ctrlL': '清除畫面（跟輸入 <code>clear</code> 一樣）',
  'shortcuts.bang': '代表上一條指令，例如直接輸入 <code>!!</code> 再執行一次',
  'shortcuts.sudoBang': '上一條指令權限不足時，借 root 權限重唸一次',
  'shortcuts.bangDollar': '代表上一條指令的最後一個參數，例如 <code>mkdir shed</code> 之後打 <code>cd !$</code>',
  'shortcuts.note': 'Mac 請把 <kbd>Alt</kbd> 換成 <kbd>Option</kbd>、<kbd>Ctrl</kbd> + <kbd>/</kbd> 換成 <kbd>⌘</kbd> + <kbd>/</kbd>。Vim 開著時，按鍵都交給 Vim。',
  'editor.discardConfirm': '內容還沒儲存，確定要放棄修改並關閉嗎？',

  // Linux 環境介紹（第 1 關前新手指南）
  'intro.title': 'Linux 環境介紹',
  'intro.subtitle': '30 秒看懂終端機、樹狀目錄與指令寫法，零基礎也能輕鬆上手',
  'intro.closeAria': '關閉 Linux 環境介紹',
  'intro.prev': '上一頁',
  'intro.next': '下一頁',
  'intro.startPlay': '準備好了，開始冒險！',
  'intro.doneClose': '我知道了',
  'intro.nudgeText': '第一次接觸 Linux 終端機嗎？花 30 秒看懂提示字元與樹狀地圖再出發！',
  'intro.nudgeOpen': '看 Linux 環境介紹',
  'intro.nudgeSkip': '略過，直接開玩',

  // 王國地圖（資料夾樹面板切換）
  'map.tabTree': '資料夾樹',
  'map.tabMap': '王國地圖',
  'map.switchAria': '切換資料夾樹與王國地圖',
  'map.aria': '王國互動地圖',
  'map.ancestorsLabel': '上層路徑（點一下可往回走）',
  'map.hereBadge': '你目前在這裡',
  'map.childrenLabel': '可前往的子地點（點一下自動輸入 cd）',
  'map.siblingsLabel': '同層相鄰地點',
  'map.filesLabel': '目前地點的檔案（點一下看路徑）',
  'map.emptyChildren': '這個地點底下目前沒有其他子資料夾',
  'map.fogTitle': '未知區域',
  'map.fogDesc': '尚未探索・在終端機輸入 ls 揭露',
  'map.unexploredTag': '未探索',
  'map.subCount': '{n} 項',
  'map.clickToCd': '點一下執行 {cmd}',
  'map.moreFiles': '另有 {n} 個檔案（用 ls 查看全部）',
  'map.fileHint': '檔案路徑：{path}（目前目錄下的 {name}）',
  'map.fileHintPlaceholder': '點選目錄節點可透過終端機 cd 前往；點選檔案可查看路徑。',
  'map.vimBusy': '目前正在 Vim 編輯器中，離開 Vim 後就能點擊地圖移動。',
} as const;

export type I18nKey = keyof typeof ZH_TW;

const EN: Record<I18nKey, string> = {
  // Brand & Title
  'app.subtitle': 'Command Adventure',
  'app.homeAria': 'Back to Title Screen',
  'app.tagline': 'Master real UNIX, Bash & Git commands in the fantasy realm of Shellandia',
  'app.storyHtml': 'No mouse here — every brick of the kingdom is built from <b>folders and files</b>.<br>Join Cursor the fire sprite and pick a track to begin your quest!',
  'app.continuePrefix': 'Resume: ',
  'app.levelSelect': 'Levels',
  'app.linuxIntro': 'Linux Basics',
  'app.sandboxEntry': 'Sandbox Labs',
  'app.rewardsEntry': 'Badges & Shop ({got}/{total})',
  'app.langToggleAria': 'Switch interface language (Traditional Chinese / English)',
  'app.langDesktop': '中文 / EN',
  'app.langCompact': '中文',

  // Track cards
  'track.unix.tagline': 'Explore Mistwood & Linux Filesystem',
  'track.unix.desc': 'Paths, files, grep, Linux hierarchy, permissions, processes, vim, find, sed, awk, jq & SSH.',
  'track.unix.place': 'Mistwood & Kingdom Map',
  'track.bash.tagline': 'Star Academy · Automation Scrolls',
  'track.bash.desc': 'Variables, quoting, conditionals, loops, functions, .sh scripts, YAML & Dotfiles.',
  'track.bash.place': 'Star Academy · Scroll Hall',
  'track.git.tagline': 'White Tower · Book of Time',
  'track.git.desc': 'Commits, branches, merge conflicts, secret rescue, rebase, bisect & reflog.',
  'track.git.place': 'White Tower · Chronicle Vault',
  'track.meta': 'Title: <b>{title}</b> · {done}/{total} levels · ',
  'track.wip': 'Coming Soon',
  'track.goContinue': 'Continue',
  'track.goStart': 'Start',
  'track.goSoon': 'Soon',

  // Topbar & Tabs
  'header.sandboxLab': 'Hands-On Sandbox',
  'header.sandboxFree': 'Free Sandbox',
  'header.switchSandbox': 'Switch Sandbox',
  'header.openLevels': 'Open Level Select',
  'header.badgeLabel': 'Badges ',
  'header.openRewards': 'Open Badges & Apothecary Shop',
  'header.trackTitle': '{track} Rank',
  'header.layoutReset': 'Reset Layout',
  'header.layoutResetToast': 'Layout reset to default',
  'header.layoutResetTitle': 'Drag panel headers to dock or split, drag dividers to resize; click here to reset layout',
  'tab.mission': 'Story',
  'tab.sandbox': 'Sandbox',
  'tab.tree': 'Files',
  'tab.treeVars': 'Files / Vars',
  'tab.graph': 'Git Graph',

  // Level select & ranks
  'levels.title': 'Select Track & Level',
  'levels.close': 'Close Menu',
  'levels.progress': '{track} Rank <b>{title}</b>',
  'levels.doneCount': '{done}/{total} cleared · ',
  'levels.wip': 'WIP',
  'levels.coming': 'This chapter is in progress. Stay tuned!',
  'levels.starsAria': '{n} stars',
  'levels.unfinishedAria': 'Not cleared yet',
  'rank.beginner': 'Beginner',
  'rank.starter': 'Starter',
  'rank.intermediate': 'Intermediate',
  'rank.expert': 'Expert',
  'rank.sandbox': 'Free Play',
  'rank.scenario': 'Hands-On Lab',
  'rank.open': 'Open Sandbox',

  // Mission panel
  'mission.chapterTag': '{track} · Ch.{no} {title}',
  'mission.flow1': 'Read Story for Spells',
  'mission.flow2': 'Follow Adventure Notes',
  'mission.step1Title': 'Read Story',
  'mission.step1Sub': 'Lore & new spells are here',
  'mission.storyLangNote': '',
  'mission.step2Title': 'Adventure Notes',
  'mission.notesTip': 'Type commands in the terminal on the right; completed clues check off automatically, or tick items manually as notes.',
  'mission.clueDone': 'Done',
  'mission.clueNote': 'Note',
  'mission.clueUnknown': '???',
  'mission.hintDir': 'Direction Hint',
  'mission.hintFull': 'Full Hint',
  'mission.hintBtn': 'Hint',
  'mission.hintFullBtn': 'Full Hint −1★',
  'mission.hintFreeBtn': 'Full Hint (Free)',
  'mission.restart': 'Restart',
  'mission.tour': 'Tour',
  'mission.tourAria': 'Replay Onboarding Tour',
  'mission.linuxIntro': 'Linux Basics',
  'mission.linuxIntroAria': 'Open Linux Basics guide',
  'mission.restartedToast': 'Level restarted',
  'mission.bannerTip': 'Read <b>STEP 1 Story</b> on the left for spells, then follow <b>STEP 2 Adventure Notes</b> at the <code>$</code> prompt below; try <code>tldr &lt;cmd&gt;</code> for examples or <code>hint</code> if stuck.',
  'mission.clueDoneLine': 'Clue cleared: <b>{clue}</b>',
  'mission.clueDoneToast': 'Clue cleared: {clue}',
  'mission.clueMultiToast': '{n} clues cleared at once! ({count}/{total})',
  'mission.worldChanged': 'The kingdom shifts…',
  'mission.clueCheckDoneTitle': 'This clue is already completed',
  'mission.clueCheckNoteTitle': 'Check or uncheck as your personal note (does not affect level completion)',

  // Panel headers
  'panel.mission': 'Story & Notes',
  'panel.terminal': 'Terminal',
  'panel.termTip': 'Tab Complete · ↑↓ History · Ctrl+L Clear',
  'panel.tree': 'File Tree',
  'panel.vars': 'Variables',
  'panel.graph': 'Git Graph',
  'graph.legend': 'Each dot is a commit',

  // Variables box
  'vars.legend': 'name=value, read with $name',
  'vars.emptyHtml': 'No rune variables yet. Try typing <code>HERO=Apprentice</code>',
  'vars.exportTitle': 'Exported: visible to child scripts',
  'vars.blank': '(empty)',
  'vars.func': 'func',
  'vars.statusLabel': 'Last exit status ',
  'vars.ok': 'OK',
  'vars.bad': 'Failed',

  // File tree
  'tree.fogHtml': 'Unexplored — use <code>ls</code> to reveal',
  'tree.moreBtn': 'Show {n} more',
  'tree.count': '{n} items',
  'tree.symlinkTitle': 'Symlink pointing to {target}',
  'tree.here': 'You are here',
  'tree.gitDotTitle': 'Contains uncommitted changes',
  'tree.gitStagedNew': 'New file staged for git commit',
  'tree.gitStagedMod': 'Modified and staged for git commit',
  'tree.gitMod': 'Modified, not yet staged (git add)',
  'tree.gitIgnored': 'ignored',
  'tree.gitIgnoredTitle': 'Ignored by .gitignore',
  'tree.gitUntracked': 'New untracked file',
  'tree.gitConflict': 'conflict',
  'tree.gitConflictTitle': 'Merge conflict: resolve then git add',

  // Git graph
  'graph.noRepoHtml': '<p><b>No Git repository yet</b></p><p>Type <code>git init</code> to create one. Every <code>git commit</code> lights up a new time node here.</p>',
  'graph.noCommitHead': 'Repository initialized — no commits yet',
  'graph.noCommitStaged': '{n} file(s) staged — run <code>git commit -m "message"</code> to create the first commit!',
  'graph.noCommitEmpty': 'Use <code>git add &lt;file&gt;</code> to stage changes, then <code>git commit</code>.',
  'graph.pendingMergeConflict': 'Merging · {n} conflict(s)',
  'graph.pendingMergeReady': 'Merging · ready to commit',
  'graph.pendingPickConflict': '{kind} · conflict',
  'graph.pendingPick': '{kind} in progress',
  'graph.pendingNext': 'Next commit',
  'graph.nodeTitle': '{id}: {msg} (click for details)',
  'graph.tagDetached': 'HEAD points directly to this commit (detached HEAD)',
  'graph.tagCurrent': 'HEAD → {label}: current branch',
  'graph.tagBranch': 'Branch {label}',
  'graph.filesCount': '{n} files',
  'graph.mergeCommit': 'Merge commit',
  'graph.detachedHead': 'Detached HEAD',
  'graph.noCommits': 'No commits yet',
  'graph.conflicts': '{n} conflict(s)',
  'graph.staged': 'Staged {n}',
  'graph.unstaged': 'Unstaged {n}',
  'graph.rebasing': 'Rebasing',
  'graph.bisecting': 'Bisecting',
  'sandbox.bannerTip': 'Experiment freely — no stars, coins, or badges are affected, and you can reset the sandbox anytime from the left panel.',

  // Inline win card
  'win.title': 'Level Cleared!',
  'win.trackClear': 'Track Mastered!',
  'win.stat': 'You used <b>{count}</b> commands (3★ target: ≤ {par})',
  'win.usedHint': ' · Full hint used <b>−1★</b>',
  'win.starRule': 'Stars: ≤ {par} cmds = 3★, ≤ {par2} = 2★, otherwise 1★. Full hint costs 1★ (min 1★); direction hint is free.',
  'win.newTitle': 'New {track} Rank unlocked: <b>{title}</b>',
  'win.coinsEarned': 'Earned <b>+{coins}</b> Stardust (Total: {total})',
  'win.nextBtn': 'Next: {label} {title}',
  'win.backMapBtn': 'Back to Levels',
  'win.mapBtn': 'Levels',
  'win.replayBtn': 'Replay',

  // Sandbox & scenarios
  'sandbox.modalTitle': 'Free Sandbox & Hands-On Labs',
  'sandbox.modalDesc': '100% offline practice arenas: no pass/fail pressure, no effect on campaign save, instant one-click reset.',
  'sandbox.baseHeading': 'Core Track Playgrounds',
  'sandbox.scenarioHeading': 'Hands-On Engineering Labs',
  'sandbox.baseLabel': 'Tracks',
  'sandbox.scenarioLabel': 'Labs',
  'sandbox.panelTagScenario': 'Hands-On Lab',
  'sandbox.panelTagFree': 'Free Sandbox',
  'sandbox.disclaimer': 'Runs 100% offline — no stars, coins, or badges awarded, and never alters your campaign progress.',
  'sandbox.goalsTitle': 'Suggested Practice Goals',
  'sandbox.goalsCount': 'Goals only · Open solutions',
  'sandbox.resetScenario': 'Reset Lab',
  'sandbox.resetWorld': 'Reset Sandbox',
  'sandbox.resetToast': 'Sandbox scene reset',
  'sandbox.backCampaign': 'Back to Quest',
  'sandbox.docsTitle': 'Spell Reference',
  'sandbox.docsSub': 'Read-only · Type it yourself',
  'sandbox.example': 'Example {n}',
  'sandbox.hint': '(Free play has no required objectives. Type tldr <command> or read the reference panel for examples.)',
  'sandbox.short.webapp': 'Web Deploy',
  'sandbox.short.docker-deploy': 'Docker Lab',
  'sandbox.short.shell-auto': 'Shell Auto',
  'sandbox.short.incident': 'Incident Ops',
  'sandbox.short.git-team': 'Git Team',
  'sandbox.unix.title': 'UNIX / Linux Free Sandbox',
  'sandbox.unix.subtitle': 'Files, permissions, pipes, grep/sed/awk/jq, processes & vim',
  'sandbox.bash.title': 'Bash Scripting Free Sandbox',
  'sandbox.bash.subtitle': 'Variables, quotes, if/for/while, functions, .sh scripts & YAML',
  'sandbox.git.title': 'Git Chronicle Free Sandbox',
  'sandbox.git.subtitle': 'Commits, branches, merges, conflicts, stash, reset, rebase & reflog',
  'sandbox.webapp.title': 'Lab: Reverse Proxy & Web Server Deploy',
  'sandbox.webapp.subtitle': 'Fix proxy upstream port, authorize scripts, debug 502 logs & network latency',
  'sandbox.docker-deploy.title': 'Lab: Docker Container Deployment',
  'sandbox.docker-deploy.subtitle': 'Build images, run containers, inspect logs, test latency/retry & Compose services',
  'sandbox.shell-auto.title': 'Lab: Shell Script File Automation',
  'sandbox.shell-auto.subtitle': 'Organize 24 mixed files, purge temp files, count log errors & archive backup',
  'sandbox.incident.title': 'Lab: Production Incident Triage',
  'sandbox.incident.subtitle': 'Search nested logs, kill runaway process, repair broken symlink & lock secret perms',
  'sandbox.git-team.title': 'Lab: Git Team Workflow & Conflicts',
  'sandbox.git-team.subtitle': 'Prebuilt feature & hotfix branches to practice merging, conflicts, revert & reflog',

  // Rewards & Shop
  'rewards.title': 'Badges Hall & Starlight Apothecary',
  'rewards.coins': 'Stardust',
  'rewards.close': 'Close Badges & Shop',
  'rewards.tabBadges': 'Badges Hall ({got}/{total})',
  'rewards.tabShop': 'Apothecary Shop (Items & Themes)',
  'rewards.totalProgress': 'Overall Progress',
  'rewards.chapterProgress': 'Chapters',
  'rewards.specialProgress': 'Special',
  'rewards.chapterGroup': 'Chapter Badges (15)',
  'rewards.specialGroup': 'Special & Secret Badges (9)',
  'rewards.unlocked': 'Unlocked',
  'rewards.locked': 'Locked',
  'rewards.shopTitle': 'Starlight Apothecary',
  'rewards.shopDesc': 'First clear +30, 3★ +20, each badge +50 Stardust. Permanent styles can be toggled anytime for free!',
  'rewards.achKicker': '✦ Achievement Unlocked!',
  'rewards.achOpen': 'View Hall',
  'rewards.achClose': 'Dismiss notification',

  // Onboarding Tour
  'tour.aria': 'Onboarding Tour',
  'tour.kicker': 'Quick Tour {cur}/{total}',
  'tour.skip': 'Skip Tour',
  'tour.prev': 'Back',
  'tour.next': 'Next',
  'tour.done': 'Start Quest!',
  'tour.s1.title': '① Read STEP 1 Story',
  'tour.s1.body': 'Start with the NPC dialogue here — spell names and exploration clues are woven right into the story.',
  'tour.s2.title': '② Check STEP 2 Adventure Notes',
  'tour.s2.body': 'Clues tick off automatically when achieved. You can also check items manually as personal notes.',
  'tour.s3.title': '③ Type Next to $ in Terminal',
  'tour.s3.body': 'Type commands beside $ and press Enter. Use Tab for autocomplete and ↑↓ for command history.',
  'tour.s4.title': '④ Need Help? Hint & tldr',
  'tour.s4.body': 'Click "Hint" (Layer 1 direction hint is free!) or type tldr <cmd> in the terminal anytime.',

  // Vim status
  'vim.help.i': 'Insert',
  'vim.help.o': 'New Line',
  'vim.help.esc': 'Normal',
  'vim.help.dd': 'Del Line',
  'vim.help.u': 'Undo',
  'vim.help.search': 'Search',
  'vim.help.wq': 'Save & Quit',
  'vim.help.qbang': 'Force Quit',
  'vim.pos': 'Ln {row}/{total}, Col {col}',
  'vim.flag.protected': '[Protected]',
  'vim.flag.readonly': '[Read-only]',
  'vim.flag.new': '[New File]',

  // Keyboard shortcuts & dialogs
  'shortcuts.title': 'Keyboard Shortcuts',
  'shortcuts.closeAria': 'Close keyboard shortcuts',
  'shortcuts.tipLink': 'F1 Shortcuts',
  'shortcuts.tipLinkTitle': 'Open keyboard shortcuts',
  'shortcuts.backdropTitle': 'Click outside or press Esc to close',
  'shortcuts.secGlobal': 'Anywhere',
  'shortcuts.secTerm': 'Terminal',
  'shortcuts.secHistory': 'History expansion (works in real Bash too)',
  'shortcuts.or': 'or',
  'shortcuts.esc': 'Close the current window (or click the dark area outside it)',
  'shortcuts.f1': 'Open this shortcut list',
  'shortcuts.altH': 'Show a hint (level-1 direction hints are free)',
  'shortcuts.altM': 'Open the level menu',
  'shortcuts.altB': 'Open badges & shop',
  'shortcuts.typeKey': 'Just type',
  'shortcuts.type': 'If focus wanders off, typing jumps back to the terminal',
  'shortcuts.enter': 'Run the command',
  'shortcuts.tab': 'Auto-complete commands or file names (lists all options when there are several)',
  'shortcuts.arrows': 'Recall earlier commands',
  'shortcuts.ctrlC': 'Cancel this line or an unfinished multi-line command',
  'shortcuts.ctrlL': 'Clear the screen (same as <code>clear</code>)',
  'shortcuts.bang': 'The previous command, e.g. type <code>!!</code> to run it again',
  'shortcuts.sudoBang': 'Re-run the previous command with root privileges after a permission error',
  'shortcuts.bangDollar': 'The last argument of the previous command, e.g. <code>cd !$</code> after <code>mkdir shed</code>',
  'shortcuts.note': 'On a Mac, use <kbd>Option</kbd> for <kbd>Alt</kbd> and <kbd>⌘</kbd> + <kbd>/</kbd> for <kbd>Ctrl</kbd> + <kbd>/</kbd>. While Vim is open, all keys go to Vim.',
  'editor.discardConfirm': 'You have unsaved changes. Discard them and close?',

  // Linux Basics (Pre-Level-1 Beginner Guide)
  'intro.title': 'Linux Basics',
  'intro.subtitle': 'Learn the terminal prompt, folder tree, and command structure in 30 seconds',
  'intro.closeAria': 'Close Linux Basics',
  'intro.prev': 'Back',
  'intro.next': 'Next',
  'intro.startPlay': "I'm ready — let's play!",
  'intro.doneClose': 'Got it',
  'intro.nudgeText': 'New to the Linux terminal? Take 30 seconds to learn the prompt and folder map first!',
  'intro.nudgeOpen': 'Open Linux Basics',
  'intro.nudgeSkip': 'Skip, jump right in',

  // Kingdom Map (File Tree panel toggle)
  'map.tabTree': 'File Tree',
  'map.tabMap': 'Kingdom Map',
  'map.switchAria': 'Switch between File Tree and Kingdom Map',
  'map.aria': 'Interactive Kingdom Map',
  'map.ancestorsLabel': 'Parent Path (click to go back)',
  'map.hereBadge': 'You are here',
  'map.childrenLabel': 'Reachable Sub-locations (click to run cd)',
  'map.siblingsLabel': 'Nearby Sibling Locations',
  'map.filesLabel': 'Files Here (click for path)',
  'map.emptyChildren': 'No sub-folders inside this location yet',
  'map.fogTitle': 'Unexplored Area',
  'map.fogDesc': 'Hidden in fog — run ls in the terminal to reveal',
  'map.unexploredTag': 'Unexplored',
  'map.subCount': '{n} items',
  'map.clickToCd': 'Click to run {cmd}',
  'map.moreFiles': '+{n} more files (run ls to view all)',
  'map.fileHint': 'File path: {path} ({name} in current folder)',
  'map.fileHintPlaceholder': 'Click a folder node to navigate via cd in the terminal; click a file to inspect its path.',
  'map.vimBusy': 'Exit Vim first before clicking map nodes to move.',
};

const MESSAGES: Record<Locale, Partial<Record<I18nKey, string>>> = {
  'zh-TW': ZH_TW,
  en: EN,
};

let currentLocale: Locale | null = null;

function readStoredLocale(): Locale {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = window.localStorage.getItem(LOCALE_STORAGE_KEY);
      if (raw === 'en' || raw === 'zh-TW') return raw;
    }
  } catch {
    // 沙盒 iframe 或停用儲存時退回預設語系
  }
  return 'zh-TW';
}

export function getLocale(): Locale {
  if (currentLocale === null) currentLocale = readStoredLocale();
  return currentLocale;
}

export function setLocale(next: Locale): Locale {
  currentLocale = next === 'en' ? 'en' : 'zh-TW';
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(LOCALE_STORAGE_KEY, currentLocale);
    }
  } catch {
    // 無 localStorage 時僅保存在記憶體中
  }
  try {
    if (typeof document !== 'undefined' && document.documentElement) {
      document.documentElement.lang = currentLocale;
    }
  } catch {
    // 非瀏覽器環境略過
  }
  return currentLocale;
}

export function toggleLocale(): Locale {
  return setLocale(getLocale() === 'zh-TW' ? 'en' : 'zh-TW');
}

/** 供測試重置記憶體快取，重新讀取 localStorage。 */
export function resetLocaleCache(): void {
  currentLocale = null;
}

/** 依目前語系取字串，支援 {key} 變數插值與缺鍵自動退回 zh-TW。 */
export function t(key: I18nKey, params?: Record<string, string | number>, locale?: Locale): string {
  const lang = locale ?? getLocale();
  const template = MESSAGES[lang]?.[key] ?? ZH_TW[key] ?? String(key);
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (_, k: string) => (params[k] !== undefined ? String(params[k]) : `{${k}}`));
}

const RANK_MAP: Record<string, I18nKey> = {
  新手: 'rank.beginner',
  入門: 'rank.starter',
  進階: 'rank.intermediate',
  專家: 'rank.expert',
  自由探索: 'rank.sandbox',
  實戰演練: 'rank.scenario',
  無目標: 'rank.open',
};

export function tRank(rank: string): string {
  const key = RANK_MAP[rank];
  return key ? t(key) : rank;
}

/** 自由沙盒練習模式：三條基礎路線＋三個實戰演練場景（純離線、無任務目標、不算星、不給幣、不解勳章，隨時可重置）。 */
import { HOME, join } from '../engine/path';
import { runLine } from '../engine/shell';
import type { World } from '../engine/types';
import { buildVfs } from '../engine/vfs';
import type { Level, TrackId } from './levels';
import { STAR_ACADEMY, WHITE_TOWER, shellandiaWorld } from './world';

export type SandboxScenarioId = 'webapp' | 'incident' | 'git-team';
export type SandboxId = TrackId | SandboxScenarioId;

export interface SandboxPreset {
  id: SandboxId;
  category: 'track' | 'scenario';
  /** 對應的主題色與速查手冊分類 */
  track: TrackId;
  title: string;
  subtitle: string;
  intro: string;
  /** 實戰場景建議練習方向（只描述目標，不洩漏完整指令） */
  goals?: string[];
  scene: string;
  vars: boolean;
  setup: () => World;
}

export const SANDBOX_TRACK_IDS: TrackId[] = ['unix', 'bash', 'git'];
export const SANDBOX_SCENARIO_IDS: SandboxScenarioId[] = ['webapp', 'incident', 'git-team'];

function unixSandboxWorld(): World {
  const fs = buildVfs('/', {
    'home/apprentice/README.txt':
      '歡迎來到 UNIX／Linux 自由沙盒！\n這裡可以盡情練習所有指令（含管道、grep、sed、awk、jq、tar、ln -s、ps、kill、chmod、sudo、vim）。\n弄亂了隨時按左側「重置沙盒世界」即可還原！\n',
    'home/apprentice/notes/spells.txt': 'SPELL-104 cast shade barrier\nSPELL-208 dispel shade mist\nNOTE: sandbox draft\n',
    'home/apprentice/notes/ore.txt': 'star_copper shaft_a 120\nmoon_silver shaft_b 85\nrune_quartz shaft_a 195\n',
    'home/apprentice/notes/.secret_hint': '你用 ls -a 找到這張隱藏小紙條了！\n',
    'home/apprentice/data/beacons.json':
      JSON.stringify({
        kingdom: 'Shellandia',
        beacons: [
          { name: 'north_spire', status: 'ok', mana: 92 },
          { name: 'mist_beacon', status: 'warning', mana: 28 },
          { name: 'echo_tower', status: 'warning', mana: 15 },
        ],
      }) + '\n',
    'etc/kingdom.conf': 'KINGDOM_NAME=Shellandia\nMODE=sandbox\n',
    'var/log/guard.log': '[09:00] INFO gate ok\n[09:15] WARN fog rising\n[09:30] ERROR golem overload\n',
    'tmp/draft.tmp': '暫存草稿\n',
    'root/royal_note.txt': '國王的沙盒密卷（需要 sudo 才能讀取）\n',
  });
  fs.setMode('/root', 0o700);
  fs.setOwner('/root', 'root');
  fs.setMode('/root/royal_note.txt', 0o600);
  fs.setOwner('/root/royal_note.txt', 'root');
  return {
    fs,
    cwd: HOME,
    git: null,
    procs: [
      { pid: 101, user: 'root', cpu: 0.2, mem: 0.8, cmd: 'kernel_heart', state: 'running' },
      { pid: 418, user: 'apprentice', cpu: 64.5, mem: 18.0, cmd: 'practice_golem', state: 'running' },
    ],
  };
}

function bashSandboxWorld(): World {
  return shellandiaWorld(
    {
      'sandbox/README.txt':
        '歡迎來到 Bash 星符學院沙盒！\n自由練習變數、引號、if／for／while、函式、Heredoc、.sh 腳本與 check_yaml。\n',
      'sandbox/orders.txt': '月光藥水\n星露草茶\n月光藥水\n微風糖漿\n月光藥水\n',
      'sandbox/north.log': 'OK gate\nOK lamp\n',
      'sandbox/mist.log': 'OK path\nFAIL fog_sensor\n',
      'sandbox/ritual.yml':
        'name: sandbox_ritual\nschedule:\n  cron: "0 6 * * *"\n  enabled: true\nsteps:\n  - name: check\n    run: echo ok\n',
    },
    join(STAR_ACADEMY, 'sandbox'),
    STAR_ACADEMY,
  );
}

function gitSandboxWorld(): World {
  const dir = join(WHITE_TOWER, 'sandbox');
  const w = shellandiaWorld(
    {
      'sandbox/README.txt':
        '歡迎來到 Git 白塔沙盒！\n這個資料夾已經初始化好 Git 儲存庫，你可以自由練習 branch、switch、merge、stash、reset、revert、rebase、reflog！\n',
      'sandbox/chronicle.txt': '第一頁：星光祭典籌備開始\n',
      'sandbox/menu.txt': '星露茶 40\n月光蜜釀 60\n',
    },
    dir,
    WHITE_TOWER,
  );
  for (const cmd of [
    'git init',
    'git add README.txt chronicle.txt menu.txt',
    'git commit -m "初始化沙盒史冊"',
    'echo "第二頁：城牆燈火點亮" >> chronicle.txt',
    'git add chronicle.txt',
    'git commit -m "補寫第二頁燈火紀錄"',
  ]) {
    runLine(w, cmd);
  }
  return w;
}

/** 實戰場景 1：部署簡易 Web 伺服器 */
function webappSandboxWorld(): World {
  const fs = buildVfs('/', {
    'home/apprentice/README.txt': '實戰演練：請在 /srv/webapp 檢查設定檔、啟動腳本與伺服器日誌。\n',
    'srv/webapp/server.conf': [
      '# Shellandia Web 伺服器設定',
      'PORT=8080',
      'HOST=0.0.0.0',
      'ENV=staging',
      'DEBUG=true',
      'WORKERS=2',
    ].join('\n') + '\n',
    'srv/webapp/deploy.env': [
      'APP_NAME=ShellandiaPortal',
      'API_VERSION=v1',
      'HEALTH_URL=http://localhost:8080/health',
    ].join('\n') + '\n',
    'srv/webapp/start.sh': [
      '#!/bin/bash',
      'echo "=== 啟動 Shellandia Web 伺服器 ==="',
      'cat /srv/webapp/server.conf',
      'echo "伺服器已於本機 8080 埠就緒（離線端點：http://localhost:8080/health）"',
    ].join('\n') + '\n',
    'srv/webapp/public/index.html':
      '<!DOCTYPE html>\n<html><body><h1>Shellandia Web Portal</h1><p>Status: Online</p></body></html>\n',
    'srv/webapp/logs/access.log': [
      '127.0.0.1 - [10:00:01] "GET / HTTP/1.1" 200 142 12ms',
      '127.0.0.1 - [10:00:05] "GET /health HTTP/1.1" 200 84 4ms',
      '127.0.0.1 - [10:01:12] "GET /api/orders HTTP/1.1" 502 68 3012ms',
      '127.0.0.1 - [10:01:18] "GET /assets/logo.png HTTP/1.1" 404 19 8ms',
      '127.0.0.1 - [10:02:00] "GET /health HTTP/1.1" 200 84 3ms',
      '127.0.0.1 - [10:02:44] "POST /api/deploy HTTP/1.1" 502 68 3005ms',
    ].join('\n') + '\n',
    'srv/webapp/logs/error.log': [
      '[10:00:02] WARN  DEBUG=true 仍在測試模式，正式上線前應關閉',
      '[10:01:12] ERROR upstream timeout on /api/orders (3012ms)',
      '[10:01:18] WARN  missing static file /assets/logo.png',
      '[10:02:44] ERROR upstream timeout on /api/deploy (3005ms)',
    ].join('\n') + '\n',
  });
  fs.setMode('/srv/webapp/start.sh', 0o644);
  return {
    fs,
    cwd: '/srv/webapp',
    git: null,
    procs: [
      { pid: 101, user: 'root', cpu: 0.3, mem: 1.0, cmd: 'systemd_core', state: 'running' },
      { pid: 305, user: 'apprentice', cpu: 4.2, mem: 6.5, cmd: 'nginx_worker', state: 'running' },
    ],
    http: {
      'http://localhost:8080/': '<!DOCTYPE html><html><body><h1>Shellandia Web Portal</h1><p>Status: Online</p></body></html>',
      'http://localhost:8080/health': JSON.stringify({
        service: 'ShellandiaPortal',
        status: 'ok',
        port: 8080,
        workers: 2,
        uptime_sec: 4820,
      }),
    },
  };
}

/** 實戰場景 2：線上事故排障救火 */
function incidentSandboxWorld(): World {
  const fs = buildVfs('/', {
    'home/apprentice/README.txt': '實戰演練：線上服務告警大響，請排查 /var/log 日誌、/etc/beacon 設定與異常行程。\n',
    'etc/beacon/v2_valid.conf': 'BEACON_HOST=10.0.0.8\nRETRY_LIMIT=3\nMODE=production\n',
    'etc/beacon/secret.key': 'DEMO-KEY-PLACEHOLDER-NOT-REAL-9912\n',
    'var/log/app/worker.log': [
      '[14:10:01] INFO  worker pool started',
      '[14:12:33] WARN  memory pressure rising (pid=666)',
      '[14:13:02] ERROR runaway_indexer stuck in infinite loop (pid=666)',
      '[14:13:15] CRITICAL cpu usage 98.7% caused by pid=666',
    ].join('\n') + '\n',
    'var/log/nginx/error.log': [
      '[14:11:20] WARN  slow response from backend (1820ms)',
      '[14:12:40] ERROR cannot open /etc/beacon/current.conf: broken symlink',
      '[14:13:05] ERROR 503 Service Unavailable - worker overloaded',
    ].join('\n') + '\n',
    'var/log/sys/security.log': [
      '[14:05:00] INFO  audit check started',
      '[14:05:02] WARN  /etc/beacon/secret.key permissions too open (0666)',
    ].join('\n') + '\n',
  });
  // 建立斷裂符號連結（指向不存在的 v1_missing.conf）與過度開放權限的密鑰檔
  fs.symlink('/etc/beacon/current.conf', '/etc/beacon/v1_missing.conf');
  fs.setMode('/etc/beacon/secret.key', 0o666);
  return {
    fs,
    cwd: '/var/log',
    git: null,
    procs: [
      { pid: 101, user: 'root', cpu: 0.2, mem: 0.9, cmd: 'systemd_core', state: 'running' },
      { pid: 412, user: 'apprentice', cpu: 5.4, mem: 12.1, cmd: 'beacon_api', state: 'running' },
      { pid: 666, user: 'apprentice', cpu: 98.7, mem: 74.2, cmd: 'runaway_indexer', state: 'running' },
    ],
  };
}

/** 實戰場景 3：Git 團隊協作與衝突演練 */
function gitTeamSandboxWorld(): World {
  const dir = join(WHITE_TOWER, 'team-repo');
  const w = shellandiaWorld(
    {
      'team-repo/README.md': '# Shellandia 團隊專案\n自由演練分支合併、解衝突、revert 與 reflog！\n',
      'team-repo/config.txt': 'PORT=3000\nTHEME=dark\nTIMEOUT=30\n',
      'team-repo/CHANGELOG.md': '- v1.0 初始版本\n',
    },
    dir,
    WHITE_TOWER,
  );
  const setupCmds = [
    'git init',
    'git add README.md config.txt CHANGELOG.md',
    'git commit -m "chore: 初始化團隊專案 v1.0"',
    'git switch -c feature/banner',
    'echo "PORT=3000" > config.txt',
    'echo "THEME=starlight" >> config.txt',
    'echo "TIMEOUT=45" >> config.txt',
    'echo "歡迎來到星光祭典！" > banner.txt',
    'git add config.txt banner.txt',
    'git commit -m "feat: 新增星光橫幅並調整逾時為 45s"',
    'git switch main',
    'git switch -c hotfix/timeout',
    'echo "PORT=3000" > config.txt',
    'echo "THEME=dark" >> config.txt',
    'echo "TIMEOUT=60" >> config.txt',
    'git add config.txt',
    'git commit -m "fix: 緊急將逾時上限提高至 60s"',
    'git switch main',
    'echo "- v1.1 準備合併團隊分支" >> CHANGELOG.md',
    'git add CHANGELOG.md',
    'git commit -m "docs: 更新變更紀錄"',
  ];
  for (const cmd of setupCmds) runLine(w, cmd);
  return w;
}

export const SANDBOX_PRESETS: Record<SandboxId, SandboxPreset> = {
  unix: {
    id: 'unix',
    category: 'track',
    track: 'unix',
    title: 'UNIX／Linux 自由沙盒',
    subtitle: '檔案系統、權限、管線、文字四神器、程序管理與 vim 任意練習',
    intro: '這裡沒有過關條件限制，隨意實驗 `ls`、`grep`、`sed`、`awk`、`jq`、`tar`、`ln -s`、`ps`、`kill`、`sudo`、`vim` 等指令。',
    scene: 'home_mistwood',
    vars: false,
    setup: unixSandboxWorld,
  },
  bash: {
    id: 'bash',
    category: 'track',
    track: 'bash',
    title: 'Bash 卷軸自由沙盒',
    subtitle: '變數、引號、if／for／while、函式、.sh 卷軸與 YAML 練習',
    intro: '右方會即時顯示變數盒子！自由嘗試變數展開、`$(())`、`if`/`for`/`while`、自訂函式與可執行 `.sh` 腳本。',
    scene: 'staracademy',
    vars: true,
    setup: bashSandboxWorld,
  },
  git: {
    id: 'git',
    category: 'track',
    track: 'git',
    title: 'Git 時之書自由沙盒',
    subtitle: 'commit、branch、merge、衝突、stash、reset、rebase、reflog 任意試',
    intro: '已為你建好示範儲存庫與分支圖！隨意開分支、製造衝突、倒帶 `reset` 再用 `reflog` 撈回來練手感。',
    scene: 'whitetower',
    vars: false,
    setup: gitSandboxWorld,
  },
  webapp: {
    id: 'webapp',
    category: 'scenario',
    track: 'unix',
    title: '實戰：部署簡易 Web 伺服器',
    subtitle: '調整伺服器設定、賦予啟動權限、查看日誌並發送離線健康檢查',
    intro: '你剛接手一台位於 `/srv/webapp` 的網站伺服器，目前還停在測試環境且啟動腳本無法直接執行。自由調整設定、試跑啟動流程並排查日誌！',
    goals: [
      '檢查伺服器設定檔，將環境從測試調整為正式並關閉除錯模式',
      '為啟動腳本加上可執行權限並實際試跑確認輸出',
      '從存取與錯誤日誌中找出 502 逾時與異常記錄',
      '向本機健康檢查端點送出離線請求並解析回傳資料',
    ],
    scene: 'bin_library',
    vars: false,
    setup: webappSandboxWorld,
  },
  incident: {
    id: 'incident',
    category: 'scenario',
    track: 'unix',
    title: '實戰：線上事故排障救火',
    subtitle: '多層日誌搜查、終止暴走行程、修復斷裂捷徑與收緊密鑰權限',
    intro: '線上系統同時亮起三道紅燈：CPU 飆滿、設定捷徑失效、密鑰權限過寬！請運用排障工具逐一找出病灶並現場止血。',
    goals: [
      '搜尋多層日誌找出造成高負載與服務失敗的真正元兇',
      '查出吃滿資源的異常行程並加以終止',
      '檢查設定資料夾裡的斷裂符號連結並重新指向正確設定檔',
      '收緊過度開放的密鑰檔權限，避免外洩風險',
    ],
    scene: 'var_log',
    vars: false,
    setup: incidentSandboxWorld,
  },
  'git-team': {
    id: 'git-team',
    category: 'scenario',
    track: 'git',
    title: '實戰：Git 團隊協作與衝突演練',
    subtitle: '預建功能分支與緊急修復分支，親手合併解衝突、還原與救援提交',
    intro: '團隊同時開了兩條分支修改同一份設定檔，右側分支圖已即時呈現目前狀態！自由練習合併分支、親手解決衝突與歷史回溯。',
    goals: [
      '檢視各條分支與提交紀錄，比對兩條分支的改動差異',
      '嘗試將兩條分支陸續合併進主線，遇到衝突時親手修整並完成提交',
      '演練以安全方式撤銷一筆提交，或重設後從操作紀錄救回遺失提交',
    ],
    scene: 'whitetower',
    vars: false,
    setup: gitTeamSandboxWorld,
  },
};

export function sandboxLevelFor(id: SandboxId): Level {
  const preset = SANDBOX_PRESETS[id];
  return {
    id: `sandbox-${id}`,
    stage: `${preset.track}-1`,
    title: preset.title,
    scene: preset.scene,
    story: [{ who: 'cursor', text: preset.intro }],
    objectives: [],
    hints: [],
    setup: preset.setup,
    fog: false,
    vars: preset.vars,
    par: 999,
    learned: [],
    outro: '',
    solution: [],
    quick: [],
  };
}

/** 自由沙盒練習模式：三條基礎路線＋七個實戰演練場景＋動態 JSON 場景包（純離線、無任務目標、不算星、不給幣、不解勳章，隨時可重置）。 */
import { HOME, join } from '../engine/path';
import { runLine } from '../engine/shell';
import type { World } from '../engine/types';
import { buildVfs } from '../engine/vfs';
import type { Level, TrackId } from './levels';
import { STAR_ACADEMY, WHITE_TOWER, bilingualDocument, shellandiaWorld } from './world';

export type SandboxScenarioId =
  | 'webapp'
  | 'docker-deploy'
  | 'shell-auto'
  | 'incident'
  | 'git-team'
  | 'log-forensics'
  | 'yaml-repair';
export type BuiltinSandboxId = TrackId | SandboxScenarioId;
export type CustomSandboxId = `custom:${string}`;
export type SandboxId = BuiltinSandboxId | CustomSandboxId;

export interface SandboxExtraDoc {
  name: string;
  spell?: string;
  desc: string;
  examples: Array<{ desc: string; cmd: string }>;
}

export interface SandboxPreset {
  id: SandboxId;
  category: 'track' | 'scenario';
  /** 對應的主題色與速查手冊分類 */
  track: TrackId;
  title: string;
  titleEn?: string;
  subtitle: string;
  subtitleEn?: string;
  intro: string;
  introEn?: string;
  /** 實戰場景建議練習方向（只描述目標，不洩漏完整指令） */
  goals?: string[];
  goalsEn?: string[];
  /** 是否為動態匯入的自訂 JSON 場景 */
  custom?: boolean;
  /** 場景專屬補充速查（純閱讀，若全域 COMMAND_DOCS 已收錄則自動去重） */
  extraDocs?: SandboxExtraDoc[];
  scene: string;
  vars: boolean;
  setup: () => World;
}

export interface CustomScenarioPackJson {
  id: string;
  title: string;
  titleEn?: string;
  summary: string;
  summaryEn?: string;
  goals?: string[];
  goalsEn?: string[];
  startDir?: string;
  files: Record<string, string>;
}

export const SANDBOX_TRACK_IDS: TrackId[] = ['unix', 'bash', 'git'];
export const SANDBOX_SCENARIO_IDS: SandboxScenarioId[] = [
  'webapp',
  'docker-deploy',
  'shell-auto',
  'incident',
  'git-team',
  'log-forensics',
  'yaml-repair',
];

function unixSandboxWorld(): World {
  const fs = buildVfs('/', {
    'home/apprentice/README.txt': bilingualDocument(
      '歡迎來到 UNIX／Linux 自由沙盒！\n這裡可以盡情練習所有指令（含管道、grep、sed、awk、jq、tar、ln -s、ps、kill、chmod、sudo、vim）。\n弄亂了隨時按左側「重置沙盒世界」即可還原！\n',
      "Welcome to the UNIX/Linux sandbox!\nPractice pipes, text tools, archives, symbolic links, processes, permissions, and Vim. Use Reset Sandbox to start fresh.",
    ),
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
      'sandbox/README.txt': bilingualDocument(
        '歡迎來到 Bash 星符學院沙盒！\n自由練習變數、引號、if／for／while、函式、Heredoc、.sh 腳本與 check_yaml。\n',
        "Welcome to the Bash sandbox at Star Sigil Academy!\nPractice variables, quotes, conditionals, loops, functions, here-documents, shell scripts, and check_yaml.",
      ),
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
      'sandbox/README.txt': bilingualDocument(
        '歡迎來到 Git 白塔沙盒！\n這個資料夾已經初始化好 Git 儲存庫，你可以自由練習 branch、switch、merge、stash、reset、revert、rebase、reflog！\n',
        "Welcome to the White Tower Git sandbox!\nThis directory already contains a Git repository. Practice branches, switching, merging, stashing, undoing changes, rebasing, and recovering commits with the reflog.",
      ),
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

/** 實戰場景 1（升級版）：複雜反向代理＋多檔 Web 伺服器部署 */
function webappSandboxWorld(): World {
  const fs = buildVfs('/', {
    'home/apprentice/README.txt': bilingualDocument(
      '實戰演練：請在 /srv/webapp 檢查反向代理設定、後端設定、啟動／健康檢查腳本與伺服器日誌。\n',
      "Reverse proxy exercise: Go to /srv/webapp to inspect the proxy and backend configurations, maintenance scripts, and server logs.",
    ),
    'srv/webapp/README.md': bilingualDocument([
      '# 反向代理與 Web 伺服器部署＋網路延遲演練',
      '',
      '本機已準備好反向代理設定（nginx.conf）、後端設定（api/app.conf）與維運腳本。',
      '',
      '## 網路除錯與延遲演練方向（純離線模擬）',
      '- 健康檢查：請求本機 /health 端點確認服務狀態與回傳格式',
      '- 延遲與逾時保護：使用詳細模式觀察 /slow 端點的回應延遲，並加上最大逾時上限測試保護行為',
      '- 瞬斷與重試：針對會偶發失敗的 /unstable 端點練習自動重試策略',
      '- 監控指標：檢視 /metrics 端點回傳的即時統計資訊',
    ].join('\n') + '\n', "## Reverse proxy and web server lab\n\nCompare nginx.conf with api/app.conf. Use the maintenance scripts to verify the repair.\n\n- Check the response and service status at /health.\n- Use verbose output and a maximum request time to inspect /slow.\n- Try automatic retries for the intermittent failure at /unstable.\n- Read /metrics for simulated service statistics."),
    'srv/webapp/nginx.conf': [
      '# Shellandia 反向代理設定檔',
      'worker_processes auto;',
      'server {',
      '  listen 80;',
      '  server_name portal.shellandia;',
      '  root /srv/webapp/public;',
      '  location / {',
      '    # 注意：目前上游埠號設錯，導致 502，請核對 api/app.conf 修正',
      '    proxy_pass http://127.0.0.1:9999;',
      '  }',
      '  location /health {',
      '    proxy_pass http://127.0.0.1:9999/health;',
      '  }',
      '}',
    ].join('\n') + '\n',
    'srv/webapp/api/app.conf': [
      '# 後端 API 服務設定',
      'APP_NAME=ShellandiaPortal',
      'PORT=8080',
      'ENV=staging',
      'DEBUG=true',
      'WORKERS=2',
    ].join('\n') + '\n',
    'srv/webapp/server.conf': [
      '# 主伺服器相容設定（核心反向代理請同步核對 nginx.conf 與 api/app.conf）',
      'PORT=8080',
      'HOST=0.0.0.0',
      'ENV=staging',
      'DEBUG=true',
      'WORKERS=2',
    ].join('\n') + '\n',
    'srv/webapp/deploy.env': [
      'APP_NAME=ShellandiaPortal',
      'API_VERSION=v2',
      'HEALTH_URL=http://localhost:8080/health',
    ].join('\n') + '\n',
    'srv/webapp/start.sh': [
      '#!/bin/bash',
      'echo "=== 啟動 Shellandia 反向代理與後端服務 ==="',
      'echo "[1/2] 檢查 nginx.conf 上游設定："',
      'grep proxy_pass /srv/webapp/nginx.conf',
      'echo "[2/2] 載入 api/app.conf："',
      'cat /srv/webapp/api/app.conf',
      'echo "服務已於 8080 埠就緒，可執行 ./healthcheck.sh 或用 curl 驗證健康端點"',
    ].join('\n') + '\n',
    'srv/webapp/healthcheck.sh': [
      '#!/bin/bash',
      'echo "正在檢查本機健康端點 http://localhost:8080/health ..."',
      'curl -s http://localhost:8080/health',
      'echo "健康檢查完成！"',
    ].join('\n') + '\n',
    'srv/webapp/public/index.html':
      '<!DOCTYPE html>\n<html><body><h1>Shellandia Web Portal</h1><p>Reverse Proxy Ready</p></body></html>\n',
    'srv/webapp/logs/access.log': [
      '127.0.0.1 - [10:00:01] "GET / HTTP/1.1" 200 142 12ms',
      '127.0.0.1 - [10:00:05] "GET /health HTTP/1.1" 200 84 4ms',
      '127.0.0.1 - [10:01:12] "GET /api/orders HTTP/1.1" 502 68 3012ms',
      '127.0.0.1 - [10:01:18] "GET /assets/logo.png HTTP/1.1" 404 19 8ms',
      '127.0.0.1 - [10:02:00] "GET /health HTTP/1.1" 502 68 3001ms',
      '127.0.0.1 - [10:02:44] "POST /api/deploy HTTP/1.1" 502 68 3005ms',
    ].join('\n') + '\n',
    'srv/webapp/logs/error.log': [
      '[10:00:02] WARN  api/app.conf 中 DEBUG=true 仍在測試模式，正式上線前應關閉',
      '[10:01:12] ERROR connect() failed (111: Connection refused) while connecting to upstream http://127.0.0.1:9999',
      '[10:01:18] WARN  missing static file /assets/logo.png',
      '[10:02:44] ERROR upstream http://127.0.0.1:9999 unreachable (502 Bad Gateway)',
    ].join('\n') + '\n',
  });
  fs.setMode('/srv/webapp/start.sh', 0o644);
  fs.setMode('/srv/webapp/healthcheck.sh', 0o644);
  return {
    fs,
    cwd: '/srv/webapp',
    git: null,
    procs: [
      { pid: 101, user: 'root', cpu: 0.3, mem: 1.0, cmd: 'systemd_core', state: 'running' },
      { pid: 305, user: 'apprentice', cpu: 4.2, mem: 6.5, cmd: 'nginx_proxy', state: 'running' },
      { pid: 308, user: 'apprentice', cpu: 2.8, mem: 11.2, cmd: 'portal_api_8080', state: 'running' },
    ],
    http: {
      'http://localhost:8080/': '<!DOCTYPE html><html><body><h1>Shellandia Web Portal</h1><p>Reverse Proxy Ready</p></body></html>',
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

/** 實戰場景 2：Docker 容器化部署 */
function dockerDeploySandboxWorld(): World {
  const fs = buildVfs('/', {
    'home/apprentice/README.txt': bilingualDocument(
      '實戰演練：請在 /srv/docker-app 演練容器映像建置、背景執行、日誌查詢與多服務編排。\n',
      "Docker exercise: Go to /srv/docker-app to practice building an image, running containers, reading logs, and managing multiple services with Compose.",
    ),
    'srv/docker-app/Dockerfile': [
      'FROM python:3.12-slim',
      'WORKDIR /app',
      'COPY app.py /app/app.py',
      'EXPOSE 8000',
      'CMD ["python", "app.py"]',
    ].join('\n') + '\n',
    'srv/docker-app/docker-compose.yml': [
      'services:',
      '  web:',
      '    build: .',
      '    ports:',
      '      - "8080:80"',
      '    depends_on:',
      '      - redis',
      '  redis:',
      '    image: redis:7-alpine',
      '    ports:',
      '      - "6379:6379"',
    ].join('\n') + '\n',
    'srv/docker-app/app.py': [
      'from http.server import HTTPServer, BaseHTTPRequestHandler',
      'import json',
      '',
      'class Handler(BaseHTTPRequestHandler):',
      '    def do_GET(self):',
      '        body = json.dumps({"app": "shellandia-docker", "status": "ok"}).encode()',
      '        self.send_response(200)',
      '        self.send_header("Content-Type", "application/json")',
      '        self.end_headers()',
      '        self.wfile.write(body)',
      '',
      'if __name__ == "__main__":',
      '    HTTPServer(("0.0.0.0", 8000), Handler).serve_forever()',
    ].join('\n') + '\n',
    'srv/docker-app/README.md': bilingualDocument([
      '# Shellandia 容器化應用部署＋網路延遲演練',
      '',
      '這個專案包含單容器建置檔（Dockerfile）與雙服務編排檔（docker-compose.yml：web + redis）。',
      '請自由練習映像建置、背景啟動與埠號映射、查看容器狀態與日誌，以及多服務起停。',
      '',
      '## 容器網路除錯與延遲演練方向（純離線模擬）',
      '- 檢查本機 /health 端點，確認容器服務與快取連線狀態',
      '- 以詳細輸出模式請求 /slow 端點觀察延遲，並演練設定請求逾時上限',
      '- 對容易瞬斷的 /unstable 端點測試重試機制，確認失敗恢復流程',
      '- 讀取 /metrics 端點觀察容器服務的執行指標',
    ].join('\n') + '\n', "## Shellandia container deployment lab\n\nThe Dockerfile builds one application. The Compose file defines two services: the website and Redis.\n\n1. Build an image, run it in the background with a published port, and inspect its status and logs.\n2. Start and stop both services with Compose.\n3. Check /health and /metrics. Use /slow to practice timeouts and /unstable to practice retries. All endpoints are simulated offline."),
  });
  return {
    fs,
    cwd: '/srv/docker-app',
    git: null,
    procs: [
      { pid: 101, user: 'root', cpu: 0.4, mem: 1.5, cmd: 'containerd', state: 'running' },
    ],
    http: {
      'http://localhost:8080/': JSON.stringify({ app: 'shellandia-docker', status: 'ok', message: 'Welcome from container!' }),
      'http://localhost:8080/health': JSON.stringify({ app: 'shellandia-docker', status: 'healthy', redis: 'connected' }),
    },
  };
}

/** 實戰場景 3：Shell Script 檔案自動化挑戰（/workspace/inbox 含 24 個混合檔案） */
function shellAutoSandboxWorld(): World {
  const files: Record<string, string> = {
    'home/apprentice/README.txt': bilingualDocument(
      '實戰演練：請在 /workspace 撰寫自動化腳本整理 inbox 裡的 24 個檔案。\n',
      "Shell scripting exercise: Write a script in /workspace to organize the 24 files in inbox.",
    ),
    'workspace/README.txt': bilingualDocument([
      '=== Shell Script 檔案自動化挑戰 ===',
      'inbox/ 資料夾目前混雜了 24 個檔案（.log、.csv、.txt、.tmp）。',
      '建議挑戰流程：',
      '1. 寫一支整理腳本（例如用 vim 建立 .sh 檔），依副檔名分類建立資料夾並搬移歸檔',
      '2. 清理所有 .tmp 暫存檔',
      '3. 統計所有 .log 檔內的 ERROR 筆數，把結果輸出成 summary.txt',
      '4. 將整理完的歸檔資料夾封箱成 .tar.gz 備份檔',
      '執行腳本後，右側資料夾樹會即時呈現整理成果！',
    ].join('\n') + '\n', "Shell Script File Automation Challenge\n\nThe inbox/ folder has 24 unsorted .log, .csv, .txt, and .tmp files.\n1. Write a shell script to create folders and file the inputs by extension.\n2. Remove the .tmp files.\n3. Count lines containing ERROR in the logs and save the counts to summary.txt.\n4. Pack the organized folders into a .tar.gz backup.\nCheck the File Tree after you run the script."),
    // 8 個 .log（不同日期與錯誤紀錄）
    'workspace/inbox/2026-12-01_api.log': '[08:10] INFO boot ok\n[08:42] ERROR db timeout\n[09:05] WARN slow query\n',
    'workspace/inbox/2026-12-01_auth.log': '[09:11] INFO login apprentice\n[10:03] ERROR invalid token\n',
    'workspace/inbox/2026-12-02_api.log': '[11:20] INFO request 200\n[11:55] ERROR upstream 502\n[12:01] ERROR retry failed\n',
    'workspace/inbox/2026-12-02_worker.log': '[13:00] INFO job #41 done\n[13:18] WARN queue 80%\n',
    'workspace/inbox/2026-12-03_api.log': '[14:04] INFO request 200\n[14:30] ERROR connection reset\n',
    'workspace/inbox/2026-12-03_cron.log': '[00:00] INFO nightly backup ok\n',
    'workspace/inbox/2026-12-04_api.log': '[15:12] INFO health ok\n[15:40] ERROR timeout 3001ms\n',
    'workspace/inbox/2026-12-04_guard.log': '[16:00] WARN fog rising\n[16:15] ERROR sensor offline\n',
    // 6 個 .csv
    'workspace/inbox/sales_2026_12_01.csv': 'item,qty,revenue\nstar_tea,18,720\nmoon_elixir,9,540\n',
    'workspace/inbox/sales_2026_12_02.csv': 'item,qty,revenue\nstar_tea,22,880\nmoon_elixir,12,720\n',
    'workspace/inbox/sales_2026_12_03.csv': 'item,qty,revenue\nstar_tea,15,600\nwind_syrup,10,450\n',
    'workspace/inbox/metrics_cpu.csv': 'node,cpu_pct\nnorth,24\nsouth,61\n',
    'workspace/inbox/metrics_mem.csv': 'node,mem_pct\nnorth,40\nsouth,73\n',
    'workspace/inbox/inventory.csv': 'sku,stock\nrune_stone,42\nmana_flask,19\n',
    // 6 個 .txt
    'workspace/inbox/meeting_1201.txt': '12/01 會議重點：準備週末部署自動化腳本。\n',
    'workspace/inbox/meeting_1202.txt': '12/02 會議重點：確認日誌錯誤統計格式。\n',
    'workspace/inbox/todo_release.txt': '- 整理收件匣檔案\n- 產出錯誤報告\n- 打包備份\n',
    'workspace/inbox/runbook_note.txt': '異常發生時優先檢查最近四天的 api.log。\n',
    'workspace/inbox/changelog_draft.txt': 'v1.4 草稿：強化批次處理與日誌歸檔。\n',
    'workspace/inbox/shift_roster.txt': '早班：艾琳\n晚班：布蘭\n',
    // 4 個 .tmp 暫存垃圾檔
    'workspace/inbox/cache_01.tmp': 'temp cache 1\n',
    'workspace/inbox/cache_02.tmp': 'temp cache 2\n',
    'workspace/inbox/upload_partial.tmp': 'incomplete upload\n',
    'workspace/inbox/preview_old.tmp': 'stale preview\n',
  };
  const fs = buildVfs('/', files);
  return {
    fs,
    cwd: '/workspace',
    git: null,
  };
}

/** 實戰場景 4：線上事故排障救火 */
function incidentSandboxWorld(): World {
  const fs = buildVfs('/', {
    'home/apprentice/README.txt': bilingualDocument(
      '實戰演練：線上服務告警大響，請排查 /var/log 日誌、/etc/beacon 設定與異常行程。\n',
      "Incident response exercise: Inspect the logs in /var/log, investigate the configuration in /etc/beacon, and look for runaway processes.",
    ),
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

/** 實戰場景 5：Git 團隊協作與衝突演練 */
function gitTeamSandboxWorld(): World {
  const dir = join(WHITE_TOWER, 'team-repo');
  const w = shellandiaWorld(
    {
      'team-repo/README.md': bilingualDocument(
        '# Shellandia 團隊專案\n自由演練分支合併、解衝突、revert 與 reflog！\n',
        "## Shellandia team repository\n\nPractice merging two branches, resolving conflicts, undoing a commit with revert, and recovering a commit with reflog.",
      ),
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

/** 實戰場景 6：真實伺服器 Log 事故鑑識（/var/log/prod/ 含 42 行存取紀錄與錯誤堆疊） */
function logForensicsSandboxWorld(): World {
  const accessLines = [
    '10.0.1.12 - [06/Dec/2026:01:00:02 +0800] "GET /health HTTP/1.1" 200 64 4ms',
    '10.0.1.18 - [06/Dec/2026:01:00:05 +0800] "GET /api/products HTTP/1.1" 200 1842 19ms',
    '10.0.2.45 - [06/Dec/2026:01:00:08 +0800] "GET /api/cart HTTP/1.1" 200 412 14ms',
    '203.0.113.77 - [06/Dec/2026:01:00:11 +0800] "POST /api/login HTTP/1.1" 401 92 11ms',
    '203.0.113.77 - [06/Dec/2026:01:00:12 +0800] "POST /api/login HTTP/1.1" 401 92 10ms',
    '172.16.0.9 - [06/Dec/2026:01:00:14 +0800] "GET /assets/app.js HTTP/1.1" 304 0 3ms',
    '203.0.113.77 - [06/Dec/2026:01:00:15 +0800] "POST /api/login HTTP/1.1" 401 92 12ms',
    '10.0.1.12 - [06/Dec/2026:01:00:18 +0800] "GET /api/products HTTP/1.1" 200 1842 22ms',
    '203.0.113.77 - [06/Dec/2026:01:00:19 +0800] "GET /admin/tokens HTTP/1.1" 403 84 9ms',
    '203.0.113.77 - [06/Dec/2026:01:00:20 +0800] "POST /api/login HTTP/1.1" 401 92 11ms',
    '10.0.1.18 - [06/Dec/2026:01:00:24 +0800] "POST /api/checkout HTTP/1.1" 200 512 46ms',
    '203.0.113.77 - [06/Dec/2026:01:00:25 +0800] "POST /api/login HTTP/1.1" 401 92 13ms',
    '10.0.2.45 - [06/Dec/2026:01:00:29 +0800] "GET /api/products HTTP/1.1" 200 1842 21ms',
    '203.0.113.77 - [06/Dec/2026:01:00:30 +0800] "GET /admin/tokens HTTP/1.1" 403 84 8ms',
    '203.0.113.77 - [06/Dec/2026:01:00:31 +0800] "POST /api/login HTTP/1.1" 401 92 10ms',
    '10.0.1.12 - [06/Dec/2026:01:00:35 +0800] "POST /api/checkout HTTP/1.1" 502 128 3018ms',
    '10.0.1.18 - [06/Dec/2026:01:00:37 +0800] "POST /api/checkout HTTP/1.1" 500 144 4120ms',
    '203.0.113.77 - [06/Dec/2026:01:00:38 +0800] "POST /api/login HTTP/1.1" 401 92 12ms',
    '10.0.2.45 - [06/Dec/2026:01:00:40 +0800] "POST /api/checkout HTTP/1.1" 502 128 3045ms',
    '172.16.0.9 - [06/Dec/2026:01:00:42 +0800] "GET /health HTTP/1.1" 200 64 5ms',
    '203.0.113.77 - [06/Dec/2026:01:00:43 +0800] "GET /admin/tokens HTTP/1.1" 403 84 9ms',
    '10.0.1.12 - [06/Dec/2026:01:00:46 +0800] "POST /api/checkout HTTP/1.1" 500 144 4890ms',
    '10.0.1.18 - [06/Dec/2026:01:00:49 +0800] "GET /api/cart HTTP/1.1" 200 412 18ms',
    '203.0.113.77 - [06/Dec/2026:01:00:50 +0800] "POST /api/login HTTP/1.1" 401 92 11ms',
    '10.0.2.45 - [06/Dec/2026:01:00:52 +0800] "POST /api/checkout HTTP/1.1" 502 128 3102ms',
    '10.0.1.12 - [06/Dec/2026:01:00:55 +0800] "GET /api/products HTTP/1.1" 200 1842 25ms',
    '203.0.113.77 - [06/Dec/2026:01:00:56 +0800] "POST /api/login HTTP/1.1" 401 92 10ms',
    '10.0.1.18 - [06/Dec/2026:01:00:59 +0800] "POST /api/checkout HTTP/1.1" 502 128 5012ms',
    '172.16.0.9 - [06/Dec/2026:01:01:01 +0800] "GET / HTTP/1.1" 200 980 15ms',
    '203.0.113.77 - [06/Dec/2026:01:01:02 +0800] "GET /admin/tokens HTTP/1.1" 403 84 9ms',
    '10.0.2.45 - [06/Dec/2026:01:01:05 +0800] "POST /api/checkout HTTP/1.1" 500 144 4610ms',
    '10.0.1.12 - [06/Dec/2026:01:01:08 +0800] "GET /health HTTP/1.1" 200 64 4ms',
    '203.0.113.77 - [06/Dec/2026:01:01:09 +0800] "POST /api/login HTTP/1.1" 401 92 11ms',
    '10.0.1.18 - [06/Dec/2026:01:01:12 +0800] "POST /api/checkout HTTP/1.1" 502 128 3290ms',
    '10.0.2.45 - [06/Dec/2026:01:01:15 +0800] "GET /api/products HTTP/1.1" 200 1842 23ms',
    '172.16.0.9 - [06/Dec/2026:01:01:18 +0800] "GET /api/cart HTTP/1.1" 200 412 16ms',
    '10.0.1.12 - [06/Dec/2026:01:01:22 +0800] "GET /api/products HTTP/1.1" 200 1842 20ms',
    '10.0.1.18 - [06/Dec/2026:01:01:26 +0800] "GET /health HTTP/1.1" 200 64 5ms',
    '10.0.2.45 - [06/Dec/2026:01:01:30 +0800] "GET / HTTP/1.1" 200 980 14ms',
    '172.16.0.9 - [06/Dec/2026:01:01:35 +0800] "GET /assets/app.js HTTP/1.1" 200 6420 12ms',
  ];
  const errorLines = [
    '[2026-12-06 01:00:19] WARN  AuthGuard: repeated 401/403 burst detected from 203.0.113.77 (target=/api/login, /admin/tokens)',
    '[2026-12-06 01:00:35] ERROR CheckoutService: upstream 502 Bad Gateway on POST /api/checkout (3018ms)',
    '[2026-12-06 01:00:37] ERROR DbPool: TimeoutError: connection pool exhausted (max=20, active=20, waiting=47)',
    '  at CheckoutRepository.reserveInventory (/srv/app/checkout/repo.ts:142:15)',
    '  at CheckoutService.createOrder (/srv/app/checkout/service.ts:88:22)',
    '  at Router.handlePost (/srv/app/http/router.ts:51:9)',
    '[2026-12-06 01:00:46] ERROR DbPool: connection acquire timeout after 4890ms for POST /api/checkout',
    '[2026-12-06 01:00:59] CRITICAL Gateway: circuit breaker half-open for /api/checkout (5xx rate > 40%)',
    '[2026-12-06 01:01:05] ERROR DbPool: TimeoutError: connection pool exhausted (max=20, active=20, waiting=61)',
  ];
  const fs = buildVfs('/', {
    'home/apprentice/README.txt': bilingualDocument(
      '實戰演練：請在 /var/log/prod 分析線上存取紀錄與錯誤日誌，找出爆破 IP 與 5xx 結帳事故原因。\n',
      'Server log forensics: Inspect /var/log/prod/access.log and error.log to identify the brute-force IP and root cause of the 5xx checkout failures.\n',
    ),
    'var/log/prod/README.txt': bilingualDocument(
      [
        '=== 真實伺服器 Log 事故鑑識 ===',
        '線上服務在 01:00 左右同時爆發高頻驗證失敗與結帳 5xx 異常。',
        '本目錄包含：',
        '- access.log：40 行 HTTP 存取紀錄（含來源 IP、請求路徑、狀態碼、回應大小、耗時）',
        '- error.log：應用程式錯誤堆疊與資料庫連線池告警',
        '建議分析工具：grep、awk、sort、uniq -c、head、tail，並將結果整理至 summary.txt。',
      ].join('\n') + '\n',
      [
        '=== Server Log Forensics ===',
        'Around 01:00, production saw both repeated auth failures and a burst of 5xx checkout errors.',
        'Files here:',
        '- access.log: 40 lines of HTTP access logs (source IP, path, status code, bytes, latency)',
        '- error.log: application stack traces and database connection pool alerts',
        'Suggested tools: grep, awk, sort, uniq -c, head, tail — then save your findings to summary.txt.',
      ].join('\n') + '\n',
    ),
    'var/log/prod/access.log': accessLines.join('\n') + '\n',
    'var/log/prod/error.log': errorLines.join('\n') + '\n',
  });
  return {
    fs,
    cwd: '/var/log/prod',
    git: null,
  };
}

/** 實戰場景 7：損壞 YAML 設定檔修復（/srv/config/ 含 3 個真實語法／縮排損壞的 YAML 檔） */
function yamlRepairSandboxWorld(): World {
  const fs = buildVfs('/', {
    'home/apprentice/README.txt': bilingualDocument(
      '實戰演練：請在 /srv/config 逐一修復 3 份損壞的 YAML 設定檔，並用 yamllint 驗證。\n',
      'Broken YAML repair: Fix the three broken YAML configs in /srv/config with vim, then validate them with yamllint.\n',
    ),
    'srv/config/README.txt': bilingualDocument(
      [
        '=== 損壞 YAML 設定檔修復 ===',
        '部署管線剛因為三個 YAML 設定檔格式錯誤而中斷，請用 vim 逐一檢查並修正：',
        '1. deploy.yml：混入 Tab 縮排，且有冒號後缺少空白的寫法（例如 port:8080）',
        '2. ci-pipeline.yml：字串引號未閉合，且同一層級出現重複鍵名',
        '3. alert-rules.yml：縮排層級錯亂不一致',
        '修好後可執行 yamllint <檔名>（或 check_yaml <檔名>）確認是否全部通過！',
      ].join('\n') + '\n',
      [
        '=== Broken YAML Repair ===',
        'The deployment pipeline failed due to three malformed YAML files. Inspect and repair them with vim:',
        '1. deploy.yml: contains Tab indentation and a missing space after a colon (port:8080)',
        '2. ci-pipeline.yml: contains an unclosed quote and a duplicate key at the same level',
        '3. alert-rules.yml: contains inconsistent / misaligned indentation',
        'After fixing each file, run yamllint <file> (or check_yaml <file>) to verify.',
      ].join('\n') + '\n',
    ),
    'srv/config/deploy.yml': [
      'service: shellandia-api',
      'replicas: 3',
      'network:',
      '\tport:8080',
      '  host: 0.0.0.0',
      'env:',
      '\tmode: production',
    ].join('\n') + '\n',
    'srv/config/ci-pipeline.yml': [
      'pipeline: release-check',
      'build:',
      '  image: node:22-alpine',
      '  script: "npm test',
      '  timeout: 300',
      '  timeout: 600',
    ].join('\n') + '\n',
    'srv/config/alert-rules.yml': [
      'version: 1',
      'rules:',
      '  - name: high-5xx',
      '     threshold: 5',
      '    severity: critical',
      '  - name: pool-exhausted',
      '   threshold: 1',
      '    severity: warning',
    ].join('\n') + '\n',
  });
  return {
    fs,
    cwd: '/srv/config',
    git: null,
  };
}

const BUILTIN_SANDBOX_PRESETS: Record<BuiltinSandboxId, SandboxPreset> = {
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
    title: '實戰：反向代理與 Web 伺服器部署',
    subtitle: '修復反向代理上游埠號、授權啟動與健康檢查腳本、排查 502 日誌與離線驗證',
    intro: '你接手了位於 `/srv/webapp` 的反向代理與後端服務架構：目前日誌狂噴 502，且兩個維運腳本尚未開放執行權限。請核對設定檔、修正問題並驗證服務！',
    goals: [
      '比對反向代理設定檔與後端服務設定，修正錯誤的上游埠號與測試環境旗標',
      '為啟動與健康檢查腳本補上可執行權限並依序試跑，並從日誌確認 502 原因',
      '驗證本機 /health 與 /metrics 端點，並用詳細模式觀察 /slow 延遲與逾時保護',
      '針對 /unstable 瞬斷端點演練自動重試，體會真實網路排障流程',
    ],
    scene: 'bin_library',
    vars: false,
    setup: webappSandboxWorld,
  },
  'docker-deploy': {
    id: 'docker-deploy',
    category: 'scenario',
    track: 'unix',
    title: '實戰：Docker 容器化部署',
    subtitle: '建置映像檔、背景啟動與埠號映射、檢視容器日誌與 Compose 多服務編排',
    intro: '位於 `/srv/docker-app` 的專案已經準備好容器建置檔與多服務編排設定（網站服務與快取服務）。演練從建置映像、啟動容器、看日誌到多服務起停的完整流程！',
    goals: [
      '檢視容器建置檔與多服務編排設定，確認對外埠號與服務相依關係',
      '建置應用程式映像檔、背景啟動並映射埠號，再檢視容器狀態與日誌',
      '嘗試用編排工具一次啟動與停止多組容器服務',
      '驗證 /health 與 /metrics，並用詳細模式測試 /slow 逾時保護與 /unstable 瞬斷重試',
    ],
    extraDocs: [
      {
        name: 'docker',
        spell: '容器封裝術',
        desc: '建置映像檔、啟動／停止隔離容器與檢視容器日誌（純閱讀速查）',
        examples: [
          { desc: '依目前目錄 Dockerfile 建置映像檔', cmd: 'docker build -t myapp:1.0 .' },
          { desc: '背景啟動容器並映射本機 8080 埠', cmd: 'docker run -d -p 8080:80 --name web myapp:1.0' },
          { desc: '查看執行中容器與輸出日誌', cmd: 'docker ps / docker logs web' },
          { desc: '一次啟動或停止 Compose 多服務', cmd: 'docker compose up -d / docker compose down' },
        ],
      },
    ],
    scene: 'bin_library',
    vars: false,
    setup: dockerDeploySandboxWorld,
  },
  'shell-auto': {
    id: 'shell-auto',
    category: 'scenario',
    track: 'bash',
    title: '實戰：Shell Script 檔案自動化挑戰',
    subtitle: '用腳本批次歸檔 24 個混雜檔案、清暫存、統計日誌錯誤並打包備份',
    intro: '位於 `/workspace/inbox` 堆滿了 24 個未分類檔案（日誌、報表、筆記與暫存垃圾）！用 `vim` 撰寫自動化整理腳本並執行，立刻從右側資料夾樹驗收整理成果。',
    goals: [
      '撰寫一支自動化整理腳本，依副檔名建立分類資料夾並批次歸檔',
      '自動清理收件匣內所有暫存垃圾檔，保持工作區整潔',
      '統計所有日誌檔內的錯誤筆數，將彙整結果寫入報告檔',
      '將歸檔後的資料夾封箱壓縮成備份檔，並從右側資料夾樹確認結果',
    ],
    scene: 'staracademy',
    vars: true,
    setup: shellAutoSandboxWorld,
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
  'log-forensics': {
    id: 'log-forensics',
    category: 'scenario',
    track: 'unix',
    title: '實戰：真實伺服器 Log 事故鑑識',
    subtitle: '分析 40 行線上存取與錯誤堆疊日誌，揪出爆破 IP、統計 5xx 端點並產出摘要',
    intro: '線上伺服器在 `/var/log/prod` 留下了 40 行真實風格的 `access.log` 與 `error.log`：異常 IP 持續爆破登入，同時結帳端點狂噴 500／502。運用 `grep`、`awk`、`sort`、`uniq -c`、`head`/`tail` 展開事故鑑識！',
    goals: [
      '分析存取日誌，找出高頻觸發 401 與 403 驗證失敗的異常來源 IP 並統計次數',
      '篩選出所有 5xx 伺服器錯誤與高耗時請求，定位受影響最嚴重的 API 端點',
      '對照錯誤日誌中的堆疊與告警，找出造成結帳失敗的底層連線池瓶頸',
      '將異常來源 IP、5xx 錯誤統計與關鍵錯誤行彙整寫入報告檔',
    ],
    scene: 'var_log',
    vars: false,
    setup: logForensicsSandboxWorld,
  },
  'yaml-repair': {
    id: 'yaml-repair',
    category: 'scenario',
    track: 'bash',
    title: '實戰：損壞 YAML 設定檔修復',
    subtitle: '用 vim 修復 3 份含 Tab、缺空白、未閉合引號、重複鍵與錯亂縮排的 YAML 並驗證',
    intro: '部署管線因為 `/srv/config` 裡三份損壞的 YAML 設定檔（`deploy.yml`、`ci-pipeline.yml`、`alert-rules.yml`）全數卡關！用 `vim` 逐一修補後執行 `yamllint` 驗證是否全部過關。',
    goals: [
      '檢查並修復 deploy.yml 中的 Tab 縮排與冒號後方缺少空白的語法錯誤',
      '檢查並修復 ci-pipeline.yml 中的未閉合引號與同層重複欄位',
      '檢查並修復 alert-rules.yml 中錯亂不一致的縮排層級',
      '逐一修補完成後，對三份設定檔執行 YAML 檢查工具確認全部通過',
    ],
    extraDocs: [
      {
        name: 'yamllint',
        spell: '卷軸語法檢查',
        desc: '檢查 YAML 設定檔的縮排、Tab、冒號空白、未閉合引號與重複鍵（純閱讀速查）',
        examples: [
          { desc: '檢查單一 YAML 設定檔語法', cmd: 'yamllint deploy.yml' },
          { desc: '一次檢查目錄下多個設定檔', cmd: 'yamllint deploy.yml ci-pipeline.yml alert-rules.yml' },
        ],
      },
    ],
    scene: 'staracademy',
    vars: false,
    setup: yamlRepairSandboxWorld,
  },
};

export const SANDBOX_PRESETS = BUILTIN_SANDBOX_PRESETS as Record<SandboxId, SandboxPreset>;

// ───────────── 動態 JSON 場景包（純前端離線載入，防原型污染與路徑穿越） ─────────────

const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const MAX_PACKS_PER_IMPORT = 12;
const MAX_FILES_PER_PACK = 60;

const CUSTOM_SANDBOXES = new Map<CustomSandboxId, SandboxPreset>();

/** 內建離線示範 JSON 場景包範本，讓使用者可檢視格式或一鍵載入體驗動態擴充。 */
export const SAMPLE_CUSTOM_PACK_JSON = JSON.stringify(
  {
    packs: [
      {
        id: 'api-rate-limit',
        title: '自訂範例：API 限流設定調整',
        titleEn: 'Custom Demo: API Rate-Limit Tuning',
        summary: '載入自訂 JSON 場景包示範：檢查 /srv/gateway/limits.conf 與流量紀錄，練習用 vim 與 grep 調整限流門檻。',
        summaryEn: 'Dynamic JSON pack demo: inspect /srv/gateway/limits.conf and traffic logs, then tune rate limits with vim and grep.',
        goals: [
          '檢視限流設定檔與異常請求紀錄，找出超過門檻的端點',
          '使用文字編輯器調整限流參數並另存備份',
          '確認更新後的設定檔內容正確無誤',
        ],
        goalsEn: [
          'Inspect the rate-limit config and traffic log to spot throttled endpoints.',
          'Adjust the rate-limit values with an editor and keep a backup.',
          'Verify the updated configuration file.',
        ],
        startDir: '/srv/gateway',
        files: {
          'srv/gateway/README.txt':
            '歡迎體驗動態 JSON 場景包！這組環境完全由 JSON 動態生成，不需重新編譯主程式。\n',
          'srv/gateway/limits.conf': 'RATE_LIMIT_PER_MIN=30\nBURST=10\nTARGET_ENDPOINT=/api/search\n',
          'srv/gateway/traffic.log':
            '[01:10] GET /api/search 200 18ms\n[01:11] GET /api/search 429 rate_limit_exceeded\n[01:12] GET /api/search 429 rate_limit_exceeded\n',
        },
      },
    ],
  },
  null,
  2,
);

function isPlainObject(v: unknown): v is Record<string, unknown> {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return false;
  const proto = Object.getPrototypeOf(v);
  return proto === Object.prototype || proto === null;
}

function hasPrototypePollutionKey(v: unknown, depth = 0): boolean {
  if (depth > 8 || !v || typeof v !== 'object') return false;
  if (Array.isArray(v)) return v.some((item) => hasPrototypePollutionKey(item, depth + 1));
  for (const key of Object.getOwnPropertyNames(v)) {
    if (FORBIDDEN_KEYS.has(key)) return true;
    const child = (v as Record<string, unknown>)[key];
    if (hasPrototypePollutionKey(child, depth + 1)) return true;
  }
  return false;
}

function sanitizeVfsRelPath(rawPath: string): string | null {
  if (typeof rawPath !== 'string' || !rawPath.trim()) return null;
  if (rawPath.includes('\0') || rawPath.includes('\\')) return null;
  const trimmed = rawPath.replace(/^\/+/, '').replace(/\/+$/, '');
  if (!trimmed) return null;
  const segs = trimmed.split('/');
  for (const s of segs) {
    if (!s || s === '.' || s === '..' || FORBIDDEN_KEYS.has(s)) return null;
  }
  return segs.join('/');
}

function sanitizeStartDir(rawDir: unknown): string | null {
  if (rawDir === undefined || rawDir === null || rawDir === '') return '/workspace';
  if (typeof rawDir !== 'string') return null;
  if (rawDir === '/') return '/';
  const rel = sanitizeVfsRelPath(rawDir);
  return rel ? `/${rel}` : null;
}

function cleanStringList(raw: unknown): string[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const list = raw
    .filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
    .map((x) => x.trim().slice(0, 200))
    .slice(0, 8);
  return list.length ? list : undefined;
}

export type ImportCustomPackResult =
  | { ok: true; added: SandboxPreset[] }
  | { ok: false; error: string; errorEn: string };

/** 驗證並動態註冊自訂 JSON 場景包（支援單一物件或 `{ packs: [...] }`，擋原型污染與 `..` 路徑穿越）。 */
export function registerCustomSandboxPacks(input: unknown): ImportCustomPackResult {
  let parsed: unknown = input;
  if (typeof input === 'string') {
    if (/"(?:__proto__|constructor|prototype)"\s*:/.test(input)) {
      return {
        ok: false,
        error: '拒絕載入：偵測到不安全的原型污染欄位名稱。',
        errorEn: 'Rejected: unsafe prototype-pollution property name detected.',
      };
    }
    try {
      parsed = JSON.parse(input);
    } catch {
      return {
        ok: false,
        error: 'JSON 格式無法解析，請確認括號與引號是否正確。',
        errorEn: 'Invalid JSON syntax. Please check brackets and quotes.',
      };
    }
  }

  if (hasPrototypePollutionKey(parsed)) {
    return {
      ok: false,
      error: '拒絕載入：偵測到不安全的原型污染欄位名稱。',
      errorEn: 'Rejected: unsafe prototype-pollution property name detected.',
    };
  }

  let rawList: unknown[];
  if (isPlainObject(parsed) && Array.isArray(parsed.packs)) {
    rawList = parsed.packs;
  } else if (isPlainObject(parsed)) {
    rawList = [parsed];
  } else {
    return {
      ok: false,
      error: '格式不符：請提供單一場景物件或 { "packs": [...] } 陣列。',
      errorEn: 'Invalid format: expected a scenario object or { "packs": [...] }.',
    };
  }

  if (rawList.length === 0 || rawList.length > MAX_PACKS_PER_IMPORT) {
    return {
      ok: false,
      error: `場景數量須介於 1 到 ${MAX_PACKS_PER_IMPORT} 個之間。`,
      errorEn: `Pack count must be between 1 and ${MAX_PACKS_PER_IMPORT}.`,
    };
  }

  const built: SandboxPreset[] = [];
  for (const item of rawList) {
    if (!isPlainObject(item)) {
      return { ok: false, error: '每個場景包項目都必須是 JSON 物件。', errorEn: 'Each pack entry must be a JSON object.' };
    }
    const rawId = typeof item.id === 'string' ? item.id.trim() : '';
    if (!/^[a-z0-9][a-z0-9_-]{1,40}$/i.test(rawId) || FORBIDDEN_KEYS.has(rawId)) {
      return {
        ok: false,
        error: `場景 id「${rawId || '(空)'}」無效，請使用英數、連字號或底線（2–41 字元）。`,
        errorEn: `Invalid scenario id "${rawId || '(empty)'}". Use 2-41 alphanumeric, dash, or underscore characters.`,
      };
    }
    const title = typeof item.title === 'string' ? item.title.trim() : '';
    const summary = typeof item.summary === 'string' ? item.summary.trim() : '';
    if (!title || !summary) {
      return {
        ok: false,
        error: `場景「${rawId}」缺少必填欄位 title 或 summary。`,
        errorEn: `Scenario "${rawId}" is missing required title or summary.`,
      };
    }
    const startDir = sanitizeStartDir(item.startDir);
    if (!startDir) {
      return {
        ok: false,
        error: `場景「${rawId}」的 startDir 含不安全路徑（禁止 .. 或反斜線）。`,
        errorEn: `Scenario "${rawId}" has an unsafe startDir (no .. or backslashes allowed).`,
      };
    }
    if (!isPlainObject(item.files)) {
      return {
        ok: false,
        error: `場景「${rawId}」的 files 必須是「路徑 → 文字內容」物件。`,
        errorEn: `Scenario "${rawId}" files must be a path-to-text object.`,
      };
    }
    const entries = Object.entries(item.files);
    if (entries.length === 0 || entries.length > MAX_FILES_PER_PACK) {
      return {
        ok: false,
        error: `場景「${rawId}」的檔案數須介於 1 到 ${MAX_FILES_PER_PACK} 之間。`,
        errorEn: `Scenario "${rawId}" must contain between 1 and ${MAX_FILES_PER_PACK} files.`,
      };
    }
    const safeFiles: Record<string, string> = Object.create(null);
    for (const [k, v] of entries) {
      const safePath = sanitizeVfsRelPath(k);
      if (!safePath) {
        return {
          ok: false,
          error: `拒絕不安全檔案路徑「${k}」（禁止 .. 路徑穿越或特殊保留名）。`,
          errorEn: `Rejected unsafe file path "${k}" (path traversal or reserved key).`,
        };
      }
      if (typeof v !== 'string') {
        return {
          ok: false,
          error: `檔案「${k}」的內容必須是純文字字串。`,
          errorEn: `File "${k}" content must be a plain string.`,
        };
      }
      safeFiles[safePath] = v;
    }

    const titleEn = typeof item.titleEn === 'string' && item.titleEn.trim() ? item.titleEn.trim() : title;
    const summaryEn = typeof item.summaryEn === 'string' && item.summaryEn.trim() ? item.summaryEn.trim() : summary;
    const goals = cleanStringList(item.goals);
    const goalsEn = cleanStringList(item.goalsEn) ?? goals;
    const fullId: CustomSandboxId = `custom:${rawId}`;

    const preset: SandboxPreset = {
      id: fullId,
      category: 'scenario',
      track: 'unix',
      custom: true,
      title,
      titleEn,
      subtitle: summary,
      subtitleEn: summaryEn,
      intro: summary,
      introEn: summaryEn,
      goals,
      goalsEn,
      scene: 'bin_library',
      vars: false,
      setup: () => {
        const fs = buildVfs('/', safeFiles);
        if (startDir !== '/' && !fs.isDir(startDir)) {
          fs.mkdirp(startDir);
        }
        return { fs, cwd: startDir, git: null };
      },
    };
    built.push(preset);
  }

  for (const p of built) {
    CUSTOM_SANDBOXES.set(p.id as CustomSandboxId, p);
  }
  return { ok: true, added: built };
}

export function listCustomSandboxes(): SandboxPreset[] {
  return [...CUSTOM_SANDBOXES.values()];
}

export function clearCustomSandboxes(): void {
  CUSTOM_SANDBOXES.clear();
}

export function getSandboxPreset(id: SandboxId): SandboxPreset | undefined {
  if (id.startsWith('custom:')) return CUSTOM_SANDBOXES.get(id as CustomSandboxId);
  return Object.prototype.hasOwnProperty.call(SANDBOX_PRESETS, id) ? SANDBOX_PRESETS[id as BuiltinSandboxId] : undefined;
}

export function sandboxLevelFor(id: SandboxId): Level {
  const preset = getSandboxPreset(id) ?? SANDBOX_PRESETS.unix;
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

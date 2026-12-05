/** 自由沙盒練習模式：三條路線各自獨立的練習場，無任務目標、不算星、不給幣、不解勳章，隨時可重置世界。 */
import { HOME, join } from '../engine/path';
import { runLine } from '../engine/shell';
import type { World } from '../engine/types';
import { buildVfs } from '../engine/vfs';
import type { Level, TrackId } from './levels';
import { STAR_ACADEMY, WHITE_TOWER, shellandiaWorld } from './world';

export interface SandboxPreset {
  track: TrackId;
  title: string;
  subtitle: string;
  intro: string;
  scene: string;
  vars: boolean;
  setup: () => World;
}

function unixSandboxWorld(): World {
  const fs = buildVfs('/', {
    'home/apprentice/README.txt': '歡迎來到 UNIX／Linux 自由沙盒！\n這裡可以盡情練習所有指令（含管道、grep、sed、awk、jq、tar、ln -s、ps、kill、chmod、sudo、vim）。\n弄亂了隨時按左側「重置沙盒世界」即可還原！\n',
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
      'sandbox/README.txt': '歡迎來到 Bash 星符學院沙盒！\n自由練習變數、引號、if／for／while、函式、Heredoc、.sh 腳本與 check_yaml。\n',
      'sandbox/orders.txt': '月光藥水\n星露草茶\n月光藥水\n微風糖漿\n月光藥水\n',
      'sandbox/north.log': 'OK gate\nOK lamp\n',
      'sandbox/mist.log': 'OK path\nFAIL fog_sensor\n',
      'sandbox/ritual.yml': 'name: sandbox_ritual\nschedule:\n  cron: "0 6 * * *"\n  enabled: true\nsteps:\n  - name: check\n    run: echo ok\n',
    },
    join(STAR_ACADEMY, 'sandbox'),
    STAR_ACADEMY,
  );
}

function gitSandboxWorld(): World {
  const dir = join(WHITE_TOWER, 'sandbox');
  const w = shellandiaWorld(
    {
      'sandbox/README.txt': '歡迎來到 Git 白塔沙盒！\n這個資料夾已經初始化好 Git 儲存庫，你可以自由練習 branch、switch、merge、stash、reset、revert、rebase、reflog！\n',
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

export const SANDBOX_PRESETS: Record<TrackId, SandboxPreset> = {
  unix: {
    track: 'unix',
    title: 'UNIX／Linux 自由沙盒',
    subtitle: '檔案系統、權限、管線、文字四神器、程序管理任意練習',
    intro: '這裡沒有過關條件限制，隨意實驗 `ls`、`grep`、`sed`、`awk`、`jq`、`tar`、`ln -s`、`ps`、`kill`、`sudo`、`vim` 等指令。',
    scene: 'home_mistwood',
    vars: false,
    setup: unixSandboxWorld,
  },
  bash: {
    track: 'bash',
    title: 'Bash 卷軸自由沙盒',
    subtitle: '變數、引號、if／for／while、函式、.sh 卷軸與 YAML 練習',
    intro: '右方會即時顯示變數盒子！自由嘗試變數展開、`$(())`、`if`/`for`/`while`、自訂函式與可執行 `.sh` 腳本。',
    scene: 'staracademy',
    vars: true,
    setup: bashSandboxWorld,
  },
  git: {
    track: 'git',
    title: 'Git 時之書自由沙盒',
    subtitle: 'commit、branch、merge、衝突、stash、reset、rebase、reflog 任意試',
    intro: '已為你建好示範儲存庫與分支圖！隨意開分支、製造衝突、倒帶 `reset` 再用 `reflog` 撈回來練手感。',
    scene: 'whitetower',
    vars: false,
    setup: gitSandboxWorld,
  },
};

export function sandboxLevelFor(track: TrackId): Level {
  const preset = SANDBOX_PRESETS[track];
  return {
    id: `sandbox-${track}`,
    stage: `${track}-1`,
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

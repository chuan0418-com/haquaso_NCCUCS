/**
 * Bash 路線原創實作任務（腳本工坊）：
 * 玩家自行撰寫 .sh 腳本，由現有離線 Bash 引擎針對多組輸入逐一執行並驗證實際輸出，
 * 呈現每組測資的通過／失敗與實際輸出差異，支援即時修改重試，且不影響既有 61 關與進度。
 */
import { HOME, join } from '../engine/path';
import { defaultShell, runLine } from '../engine/shell';
import type { World } from '../engine/types';
import { buildVfs } from '../engine/vfs';
import { bilingual } from '../i18n/copy';
import type { Speaker } from './levels';
import { load, save } from './storage';

export interface LabBi {
  zh: string;
  en: string;
}

export type BashLabId = 'mana-grade' | 'log-summary' | 'supply-total';

export interface BashLabCase {
  id: string;
  label: LabBi;
  /** 傳給腳本的參數清單（對應 $1, $2, ... / $@） */
  args: string[];
  /** 此測資專屬的虛擬檔案（相對於 /home/apprentice） */
  files?: Record<string, string>;
  /** 預期標準輸出（會正規化行尾換行與行末空白） */
  expectedStdout: string;
  /** 預期結束碼（預設 0） */
  expectedExit?: number;
}

export interface BashLab {
  id: BashLabId;
  no: string;
  rank: '入門' | '進階' | '專家';
  speaker: Speaker;
  scriptName: string;
  title: LabBi;
  subtitle: LabBi;
  story: LabBi;
  spec: LabBi[];
  starter: string;
  hints: LabBi[];
  cases: BashLabCase[];
}

export interface BashLabCaseResult {
  id: string;
  label: LabBi;
  commandPreview: string;
  filePreview?: { path: string; content: string };
  passed: boolean;
  expected: string;
  actual: string;
  stderr: string;
  exitCode: number;
  expectedExit: number;
}

export interface BashLabRunResult {
  labId: BashLabId;
  passedCount: number;
  totalCount: number;
  allPassed: boolean;
  cases: BashLabCaseResult[];
}

export interface BashLabProgress {
  solved: Record<string, { solvedAt: number; attempts: number }>;
  drafts: Record<string, string>;
}

const STORAGE_KEY = 'bash-labs-v1';

export const BASH_LABS: BashLab[] = [
  {
    id: 'mana-grade',
    no: 'LAB 1',
    rank: '入門',
    speaker: 'elin',
    scriptName: 'grade_crystal.sh',
    title: {
      zh: '魔力晶石分級卷軸',
      en: 'Mana Crystal Grader',
    },
    subtitle: {
      zh: '條件結界（$1、if / elif / else、數值比較）',
      en: 'Conditionals ($1, if / elif / else, numeric checks)',
    },
    story: {
      zh: '大魔導師艾琳把一袋剛開採的魔力晶石倒在桌上：「每天人工目測太慢了！幫學院寫一支 `grade_crystal.sh`，只要傳入一個整數魔力值，就自動判定它的品級。」',
      en: 'Archmage Elin pours freshly mined mana crystals onto the desk: "Grading these by eye takes forever! Write `grade_crystal.sh` so passing a crystal\'s integer mana score prints its grade automatically."',
    },
    spec: [
      {
        zh: '接收第 1 個參數 `$1`（非負整數魔力值）。',
        en: 'Read the first argument `$1` (a non-negative integer mana value).',
      },
      {
        zh: '魔力值 `>= 80` 輸出 `HIGH`；`50` 到 `79` 輸出 `MID`；小於 `50` 輸出 `LOW`。',
        en: 'Print `HIGH` for `>= 80`, `MID` for `50`–`79`, and `LOW` for `< 50`.',
      },
      {
        zh: '引擎會連續代入 6 組不同數值（含 80、50、0 邊界）驗證，只寫死單一答案不會過關。',
        en: 'The engine runs 6 inputs (including boundaries 80, 50, and 0), so hardcoded output will fail.',
      },
    ],
    starter: [
      '#!/usr/bin/env bash',
      '# Read mana score from $1 and print HIGH (>=80), MID (50-79), or LOW (<50)',
      'score="$1"',
      '',
      'if [ "$score" -ge 80 ]; then',
      '  echo "HIGH"',
      'fi',
      '',
    ].join('\n'),
    hints: [
      {
        zh: '方向：目前範本只處理了 `>= 80`，還需要補上 `elif`（處理 `>= 50`）與 `else`（處理小於 50）。',
        en: 'Direction: The starter only handles `>= 80`. Add an `elif` branch for `>= 50` and an `else` branch for values below 50.',
      },
      {
        zh: '語法：Bash 整數比較可以用 `[ "$score" -ge 50 ]` 或算術條件 `(( score >= 50 ))`，兩者都能通過。',
        en: 'Syntax: Numeric checks can use `[ "$score" -ge 50 ]` or arithmetic `(( score >= 50 ))`—both are valid.',
      },
      {
        zh: '結構參考：`if [ "$1" -ge 80 ]; then echo HIGH; elif [ "$1" -ge 50 ]; then echo MID; else echo LOW; fi`。',
        en: 'Structure: `if [ "$1" -ge 80 ]; then echo HIGH; elif [ "$1" -ge 50 ]; then echo MID; else echo LOW; fi`.',
      },
    ],
    cases: [
      {
        id: 'high-95',
        label: { zh: '高魔力晶石（95）', en: 'High mana crystal (95)' },
        args: ['95'],
        expectedStdout: 'HIGH',
      },
      {
        id: 'boundary-80',
        label: { zh: '高階邊界值（80）', en: 'High boundary (80)' },
        args: ['80'],
        expectedStdout: 'HIGH',
      },
      {
        id: 'mid-65',
        label: { zh: '中階晶石（65）', en: 'Mid mana crystal (65)' },
        args: ['65'],
        expectedStdout: 'MID',
      },
      {
        id: 'boundary-50',
        label: { zh: '中階邊界值（50）', en: 'Mid boundary (50)' },
        args: ['50'],
        expectedStdout: 'MID',
      },
      {
        id: 'low-12',
        label: { zh: '微弱晶石（12）', en: 'Low mana crystal (12)' },
        args: ['12'],
        expectedStdout: 'LOW',
      },
      {
        id: 'zero-0',
        label: { zh: '枯竭邊界（0）', en: 'Depleted boundary (0)' },
        args: ['0'],
        expectedStdout: 'LOW',
      },
    ],
  },
  {
    id: 'log-summary',
    no: 'LAB 2',
    rank: '進階',
    speaker: 'bran',
    scriptName: 'count_alerts.sh',
    title: {
      zh: '守望塔警報統計卷軸',
      en: 'Watchtower Alert Counter',
    },
    subtitle: {
      zh: '檔案參數與文字管線（$1、grep / wc / while read、$()）',
      en: 'File arguments & text pipelines ($1, grep / wc / while read, $())',
    },
    story: {
      zh: '守望隊長布蘭遞來幾份不同哨站的衛兵日誌：「每次換班都要重算一次警報太容易看花眼。寫一支 `count_alerts.sh`，吃進日誌檔路徑 `$1`，直接回報 `ERROR` 和 `WARN` 各有幾行！」',
      en: 'Captain Bran hands you watch logs from several outposts: "Counting alerts by hand every shift is error-prone. Write `count_alerts.sh` to take a log path in `$1` and report how many `ERROR` and `WARN` lines it contains!"',
    },
    spec: [
      {
        zh: '接收第 1 個參數 `$1` 作為日誌檔案路徑（每組測資會傳入不同檔名與內容）。',
        en: 'Take the log file path from `$1` (each test case passes a different file path and content).',
      },
      {
        zh: '固定輸出兩行：第 1 行 `ERROR=<次數>`，第 2 行 `WARN=<次數>`；找不到時也要輸出 `0`。',
        en: 'Print exactly two lines: `ERROR=<count>` then `WARN=<count>`, printing `0` when none match.',
      },
      {
        zh: '可用 `grep -c`、`grep ... | wc -l` 或 `while read` 迴圈等任何等價寫法。',
        en: 'Any equivalent Bash approach works: `grep -c`, `grep ... | wc -l`, or a `while read` loop.',
      },
    ],
    starter: [
      '#!/usr/bin/env bash',
      '# Count ERROR and WARN lines in the file passed as $1',
      'log_file="$1"',
      '',
      'err_count=$(grep -c "ERROR" "$log_file")',
      'echo "ERROR=$err_count"',
      '',
    ].join('\n'),
    hints: [
      {
        zh: '方向：記得對 `$1` 同時統計 `ERROR` 與 `WARN`，並分別印出 `ERROR=...` 與 `WARN=...`。',
        en: 'Direction: Count both `ERROR` and `WARN` lines from `$1`, then print `ERROR=...` and `WARN=...`.',
      },
      {
        zh: '注意：當某種警報為 0 筆時，`grep -c` 會印出 `0` 但結束碼為 1；若你開了 `set -e`，記得在後面加 `|| true`。',
        en: 'Tip: When there are 0 matches, `grep -c` outputs `0` with exit code 1. If you use `set -e`, add `|| true`.',
      },
      {
        zh: '結構參考：`e=$(grep -c "ERROR" "$1"); w=$(grep -c "WARN" "$1"); echo "ERROR=$e"; echo "WARN=$w"`。',
        en: 'Structure: `e=$(grep -c "ERROR" "$1"); w=$(grep -c "WARN" "$1"); echo "ERROR=$e"; echo "WARN=$w"`.',
      },
    ],
    cases: [
      {
        id: 'north-tower',
        label: { zh: '北哨站例行日誌', en: 'North outpost routine log' },
        args: ['logs/tower_north.log'],
        files: {
          'logs/tower_north.log': [
            '[08:00] INFO gate open',
            '[08:12] WARN mist thickening',
            '[08:25] ERROR rune lamp flickered',
            '[08:40] INFO patrol checked in',
            '[08:55] ERROR south seal cracked',
          ].join('\n') + '\n',
        },
        expectedStdout: 'ERROR=2\nWARN=1',
      },
      {
        id: 'calm-night',
        label: { zh: '平靜夜晚（雙零驗證）', en: 'Calm night (zero alerts)' },
        args: ['logs/calm_night.log'],
        files: {
          'logs/calm_night.log': [
            '[22:00] INFO watch started',
            '[23:00] INFO skies clear',
            '[00:00] INFO shift changed',
          ].join('\n') + '\n',
        },
        expectedStdout: 'ERROR=0\nWARN=0',
      },
      {
        id: 'storm-watch',
        label: { zh: '暴雨夜高壓警報', en: 'Storm night heavy alerts' },
        args: ['logs/storm_watch.log'],
        files: {
          'logs/storm_watch.log': [
            '[01:02] WARN wind speed rising',
            '[01:05] ERROR north beacon offline',
            '[01:10] WARN visibility low',
            '[01:14] ERROR ward voltage drop',
            '[01:19] ERROR golem relay timeout',
            '[01:22] INFO backup crystal online',
            '[01:30] WARN perimeter wet',
            '[01:35] ERROR east gate jammed',
          ].join('\n') + '\n',
        },
        expectedStdout: 'ERROR=4\nWARN=3',
      },
      {
        id: 'mist-only',
        label: { zh: '僅有警告無錯誤', en: 'Warnings only, zero errors' },
        args: ['logs/mist_only.log'],
        files: {
          'logs/mist_only.log': [
            '[05:10] INFO dawn patrol',
            '[05:25] WARN fog near river',
            '[05:45] WARN damp powder kegs',
          ].join('\n') + '\n',
        },
        expectedStdout: 'ERROR=0\nWARN=2',
      },
    ],
  },
  {
    id: 'supply-total',
    no: 'LAB 3',
    rank: '專家',
    speaker: 'mog',
    scriptName: 'tally_supply.sh',
    title: {
      zh: '補給清單總和卷軸',
      en: 'Supply Tally Scroll',
    },
    subtitle: {
      zh: '不定長度參數與迴圈加總（$@、for / while、$(( ))）',
      en: 'Variable arguments & loop accumulation ($@, for / while, $(( )))',
    },
    story: {
      zh: '老石匠莫格拍拍滿是星銅粉的圍裙：「礦車每次送來的箱數都不固定，有時 1 箱、有時 5 箱，空車也有可能！幫我寫一支 `tally_supply.sh`，把傳進來的全部數字加起來。」',
      en: 'Old Mason Mog dusts star-copper powder off his apron: "Mine carts never bring the same number of crates—sometimes one, sometimes five, sometimes none! Write `tally_supply.sh` to sum every number passed in."',
    },
    spec: [
      {
        zh: '接收 0 個或多個整數參數（`$@`），數量不固定。',
        en: 'Accept zero or more integer arguments (`$@`) of any length.',
      },
      {
        zh: '將所有參數加總後輸出 `TOTAL=<總和>`；沒有任何參數時輸出 `TOTAL=0`。',
        en: 'Sum all arguments and print `TOTAL=<sum>`; when no arguments are given, print `TOTAL=0`.',
      },
      {
        zh: '只加前三個參數（`$1+$2+$3`）會在 0 筆、1 筆或 5 筆測資失敗，需用迴圈逐一累計。',
        en: 'Hardcoding `$1+$2+$3` fails on 0, 1, or 5 arguments—use a loop to accumulate dynamically.',
      },
    ],
    starter: [
      '#!/usr/bin/env bash',
      '# Sum all integer arguments ($@) and print TOTAL=<sum>',
      'total=0',
      '',
      '# Loop over "$@" and add each number to total',
      '',
      'echo "TOTAL=$total"',
      '',
    ].join('\n'),
    hints: [
      {
        zh: '方向：用 `for n in "$@"` 走訪全部參數，每次把 `n` 加進 `total`；空參數時迴圈不會執行，`total` 自然保持 `0`。',
        en: 'Direction: Loop with `for n in "$@"` and add each `n` to `total`. With zero arguments, the loop skips cleanly and `total` stays `0`.',
      },
      {
        zh: '語法：算術累加可以寫 `total=$((total + n))` 或 `(( total += n ))`，也可以用 `while [ $# -gt 0 ]` 搭配 `shift`。',
        en: 'Syntax: Use `total=$((total + n))` or `(( total += n ))`, or a `while [ $# -gt 0 ]` loop with `shift`.',
      },
      {
        zh: '結構參考：`total=0; for n in "$@"; do total=$((total + n)); done; echo "TOTAL=$total"`。',
        en: 'Structure: `total=0; for n in "$@"; do total=$((total + n)); done; echo "TOTAL=$total"`.',
      },
    ],
    cases: [
      {
        id: 'three-crates',
        label: { zh: '三箱星銅（10 20 30）', en: 'Three crates (10 20 30)' },
        args: ['10', '20', '30'],
        expectedStdout: 'TOTAL=60',
      },
      {
        id: 'single-crate',
        label: { zh: '單箱試運（5）', en: 'Single crate (5)' },
        args: ['5'],
        expectedStdout: 'TOTAL=5',
      },
      {
        id: 'five-crates',
        label: { zh: '五箱大宗（7 13 25 5 50）', en: 'Five crates (7 13 25 5 50)' },
        args: ['7', '13', '25', '5', '50'],
        expectedStdout: 'TOTAL=100',
      },
      {
        id: 'empty-cart',
        label: { zh: '空車進站（無參數）', en: 'Empty cart (no args)' },
        args: [],
        expectedStdout: 'TOTAL=0',
      },
      {
        id: 'heavy-haul',
        label: { zh: '重載礦車（120 85 195）', en: 'Heavy haul (120 85 195)' },
        args: ['120', '85', '195'],
        expectedStdout: 'TOTAL=400',
      },
    ],
  },
];

export function bashLabById(id: BashLabId): BashLab {
  return BASH_LABS.find((l) => l.id === id) ?? BASH_LABS[0];
}

function shellQuote(arg: string): string {
  if (/^[A-Za-z0-9_./:=+-]+$/.test(arg)) return arg;
  return `'${arg.replace(/'/g, "'\\''")}'`;
}

function normalizeOutput(text: string): string {
  const lines = text.replace(/\r\n?/g, '\n').split('\n');
  while (lines.length && lines[lines.length - 1].trim() === '') lines.pop();
  return lines.map((l) => l.replace(/[ \t]+$/, '')).join('\n');
}

function hasExecutableBody(src: string): boolean {
  return src
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .some((line) => {
      const trimmed = line.trim();
      return trimmed.length > 0 && !trimmed.startsWith('#');
    });
}

function buildLabWorld(scriptName: string, scriptSource: string, extraFiles?: Record<string, string>): World {
  const files: Record<string, string> = {
    [`home/apprentice/${scriptName}`]: scriptSource.replace(/\r\n?/g, '\n'),
  };
  if (extraFiles) {
    for (const [rel, content] of Object.entries(extraFiles)) {
      const cleanRel = rel.replace(/^\/+/, '');
      files[`home/apprentice/${cleanRel}`] = content;
    }
  }
  const fs = buildVfs('/', files);
  fs.setMode(join(HOME, scriptName), 0o755);
  return {
    fs,
    cwd: HOME,
    git: null,
    user: 'apprentice',
    sh: defaultShell(),
    history: [],
    procs: [],
    pkgs: [],
  };
}

/**
 * 使用現有離線 Bash 引擎對指定實作任務的所有測資逐一執行並驗證實際輸出。
 * 每組測資皆在全新隔離的虛擬檔案系統與 Shell 狀態中執行，避免跨測資汙染。
 */
export function runBashLab(lab: BashLab, scriptSource: string): BashLabRunResult {
  const normalizedScript = scriptSource.replace(/\r\n?/g, '\n');
  const runnable = hasExecutableBody(normalizedScript);
  const results: BashLabCaseResult[] = lab.cases.map((c) => {
    const expectedExit = c.expectedExit ?? 0;
    const expected = normalizeOutput(c.expectedStdout);
    const argPreview = c.args.map(shellQuote).join(' ');
    const commandPreview = argPreview ? `bash ${lab.scriptName} ${argPreview}` : `bash ${lab.scriptName}`;
    const firstFile = c.files ? Object.entries(c.files)[0] : undefined;
    const filePreview = firstFile ? { path: firstFile[0], content: firstFile[1] } : undefined;

    if (!runnable) {
      return {
        id: c.id,
        label: c.label,
        commandPreview,
        filePreview,
        passed: false,
        expected,
        actual: '',
        stderr: bilingual('腳本目前沒有可執行的指令，請先撰寫內容再驗證。', 'Your script has no executable commands yet. Write your solution and run again.'),
        exitCode: 1,
        expectedExit,
      };
    }

    const world = buildLabWorld(lab.scriptName, normalizedScript, c.files);
    const res = runLine(world, commandPreview);
    const stdout = normalizeOutput(
      res.lines
        .filter((l) => l.kind !== 'err')
        .map((l) => l.text)
        .join('\n'),
    );
    const errLines = res.lines.filter((l) => l.kind === 'err').map((l) => l.text);
    if (res.incomplete) {
      errLines.push(bilingual('腳本語法未閉合（例如缺少 fi、done 或引號）。', 'Incomplete script syntax (missing fi, done, or closing quote).'));
    }
    const stderr = normalizeOutput(errLines.join('\n'));
    const exitCode = res.incomplete ? 2 : (world.sh?.status ?? (res.ok ? 0 : 1));
    const passed = !res.incomplete && exitCode === expectedExit && stdout === expected;

    return {
      id: c.id,
      label: c.label,
      commandPreview,
      filePreview,
      passed,
      expected,
      actual: stdout,
      stderr,
      exitCode,
      expectedExit,
    };
  });

  const passedCount = results.filter((r) => r.passed).length;
  return {
    labId: lab.id,
    passedCount,
    totalCount: results.length,
    allPassed: passedCount === results.length,
    cases: results,
  };
}

export function loadBashLabProgress(): BashLabProgress {
  const raw = load<Partial<BashLabProgress>>(STORAGE_KEY, {});
  return {
    solved: raw.solved && typeof raw.solved === 'object' ? { ...raw.solved } : {},
    drafts: raw.drafts && typeof raw.drafts === 'object' ? { ...raw.drafts } : {},
  };
}

export function saveBashLabDraft(labId: BashLabId, script: string): void {
  const cur = loadBashLabProgress();
  cur.drafts[labId] = script;
  save(STORAGE_KEY, cur);
}

export function resetBashLabDraft(labId: BashLabId): string {
  const lab = bashLabById(labId);
  const cur = loadBashLabProgress();
  delete cur.drafts[labId];
  save(STORAGE_KEY, cur);
  return lab.starter;
}

export function recordBashLabAttempt(labId: BashLabId, allPassed: boolean): BashLabProgress {
  const cur = loadBashLabProgress();
  const prev = cur.solved[labId];
  if (allPassed) {
    cur.solved[labId] = {
      solvedAt: prev?.solvedAt ?? Date.now(),
      attempts: (prev?.attempts ?? 0) + 1,
    };
    save(STORAGE_KEY, cur);
  }
  return cur;
}

export function solvedBashLabCount(): number {
  const cur = loadBashLabProgress();
  return BASH_LABS.filter((l) => Boolean(cur.solved[l.id])).length;
}

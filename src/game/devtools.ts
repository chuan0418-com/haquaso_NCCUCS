/**
 * 開發者工具的資料層：預演室的起始世界、指令總表（含「執行過就亮起＝已學會」）、匯出 Markdown 小抄。
 * 畫面在 src/ui/devtools-view.ts。
 */
import { commandKeysOf } from '../engine/cmdexplain';
import { COMMAND_DOCS, type TldrExample } from '../engine/docs';
import { join } from '../engine/path';
import { runLine } from '../engine/shell';
import type { World } from '../engine/types';
import { devCategory, devExampleDescription, devReferenceDescription, devReferenceName, devReferenceUsage, devText, type DevCopy } from '../i18n/devtools';
import { getLocale } from '../i18n/locale';
import { SANDBOX_PRESETS } from './sandbox';
import { load, save } from './storage';
import { WHITE_TOWER, shellandiaWorld } from './world';

// ───────────── 預演室的起始世界 ─────────────

export type DryBaseId = 'project' | 'current' | 'unix' | 'git-team' | 'webapp';

/** 一個像真的 Web 專案：有 src、log、.env、.gitignore、兩條分支、還有一個沒提交的修改。 */
export function devProjectWorld(): World {
  const dir = join(WHITE_TOWER, 'my-app');
  const w = shellandiaWorld(
    {
      'my-app/README.md': '# my-app\n一個示範用的小型 Web 專案。\n',
      'my-app/package.json': '{\n  "name": "my-app",\n  "version": "1.2.0",\n  "scripts": { "start": "node src/server.js" }\n}\n',
      'my-app/.gitignore': '.env\nlogs/\nnode_modules/\n',
      'my-app/.env': 'DB_PASSWORD=demo-only-not-a-real-password\nPORT=3000\n',
      'my-app/src/server.js': "const port = process.env.PORT || 3000;\nconsole.log('listening on ' + port);\n",
      'my-app/src/routes.js': "module.exports = ['/health', '/api/items'];\n",
      'my-app/src/util.js': 'module.exports = { add: (a, b) => a + b };\n',
      'my-app/logs/app.log': '[09:00] INFO start\n[09:05] WARN slow query\n[09:10] ERROR db timeout\n',
      'my-app/logs/old-2026-11.log': '[11-30] INFO archived\n',
      'my-app/scripts/deploy.sh': '#!/bin/bash\necho "deploying..."\n',
    },
    dir,
    WHITE_TOWER,
  );
  const setup = [
    'git init',
    'git add README.md package.json .gitignore src scripts',
    'git commit -m "init: 專案骨架"',
    'echo "module.exports = { add: (a, b) => a + b, sub: (a, b) => a - b };" > src/util.js',
    'git add src/util.js',
    'git commit -m "feat: util 加上 sub"',
    'git switch -c feature/login',
    'echo "module.exports = () => \'login page\';" > src/login.js',
    'git add src/login.js',
    'git commit -m "feat: 登入頁"',
    'git switch main',
    'echo "fix: 修正 README" >> README.md',
    'git add README.md',
    'git commit -m "docs: 更新 README"',
    // 還沒提交的修改：reset --hard、checkout . 會讓它消失
    'echo "// TODO: 還沒存檔的重要修改" >> src/server.js',
  ];
  for (const c of setup) runLine(w, c);
  w.history = [];
  return w;
}

export function dryBaseWorld(id: Exclude<DryBaseId, 'current'>): World {
  if (id === 'project') return devProjectWorld();
  return SANDBOX_PRESETS[id].setup();
}

/** 預演室的範例指令（點了填進輸入框）。 */
export const DRY_EXAMPLES: Array<{ label: string | DevCopy; cmd: string }> = [
  { label: ['清掉舊 log', 'Delete old logs'], cmd: 'find . -name "*.log" -delete' },
  { label: 'reset --hard', cmd: 'git reset --hard HEAD~1' },
  { label: 'rm -rf *', cmd: 'rm -rf *' },
  { label: 'chmod 777', cmd: 'chmod -R 777 .' },
  { label: ['覆寫 >', 'Overwrite with >'], cmd: 'echo "PORT=8080" > .env' },
  { label: ['改寫設定 sed -i', 'Edit settings with sed -i'], cmd: "sed -i 's/3000/8080/' src/server.js" },
  { label: ['合併分支', 'Merge a branch'], cmd: 'git merge feature/login' },
  { label: ['刪分支', 'Delete a branch'], cmd: 'git branch -D feature/login' },
  { label: ['變數是空的', 'Empty variable'], cmd: 'BUILD_DIR=""\nrm -rf "$BUILD_DIR"/*' },
  { label: ['批次改名腳本', 'Batch rename script'], cmd: 'for f in logs/*.log; do\n  mv "$f" "$f.bak"\ndone' },
];

// ───────────── 指令總表 ─────────────

export type CatalogGroup = 'unix' | 'bash' | 'git';

export interface CatalogEntry {
  key: string;
  group: CatalogGroup;
  category: string;
  spell?: string;
  usage: string;
  desc: string;
  examples: TldrExample[];
}

/** COMMAND_DOCS 沒有的 git 子指令，補上說明讓總表完整。 */
const EXTRA_GIT: Array<Omit<CatalogEntry, 'group' | 'category'> & { category: string }> = [
  { key: 'git reset', category: '補救與回溯', spell: '時光倒轉', usage: 'git reset [--soft|--mixed|--hard] <提交>', desc: '把分支指標移回指定提交；--hard 連工作區修改一起丟掉', examples: [{ desc: '取消上一次提交，修改留在工作區', cmd: 'git reset HEAD~1' }, { desc: '完全回到上一個提交（未提交修改會消失）', cmd: 'git reset --hard HEAD~1' }] },
  { key: 'git revert', category: '補救與回溯', spell: '反向咒', usage: 'git revert <提交>', desc: '新增一個反向提交抵銷某次修改，不改寫歷史，適合已推上去的分支', examples: [{ desc: '抵銷最新一次提交', cmd: 'git revert HEAD' }] },
  { key: 'git stash', category: '補救與回溯', spell: '暫存口袋', usage: 'git stash [pop|list|drop]', desc: '把還沒提交的修改先收起來，之後再拿回來', examples: [{ desc: '收起目前修改', cmd: 'git stash' }, { desc: '拿回最近收起的修改', cmd: 'git stash pop' }] },
  { key: 'git cherry-pick', category: '進階', spell: '摘星術', usage: 'git cherry-pick <提交>', desc: '把別的分支上的某個提交複製一份到目前分支', examples: [{ desc: '挑一個提交過來', cmd: 'git cherry-pick a1b2c3d' }] },
  { key: 'git reflog', category: '補救與回溯', spell: '時之足跡', usage: 'git reflog', desc: '列出 HEAD 走過的每一步，reset 弄丟的提交從這裡救回來', examples: [{ desc: '看操作紀錄', cmd: 'git reflog' }, { desc: '回到兩步之前的狀態', cmd: 'git reset --hard HEAD@{2}' }] },
  { key: 'git bisect', category: '進階', spell: '二分占卜', usage: 'git bisect start|good|bad|reset', desc: '用二分搜尋找出哪個提交弄壞了東西', examples: [{ desc: '開始搜尋並標記好壞', cmd: 'git bisect start && git bisect bad && git bisect good a1b2c3d' }] },
  { key: 'git tag', category: '進階', spell: '里程碑', usage: 'git tag <名稱>', desc: '替某個提交貼上版本標籤', examples: [{ desc: '標記目前版本', cmd: 'git tag v1.0' }] },
  { key: 'git show', category: '基礎', spell: '回望術', usage: 'git show [提交]', desc: '顯示某個提交的訊息與修改內容', examples: [{ desc: '看最新提交改了什麼', cmd: 'git show --stat' }] },
  { key: 'git rm', category: '補救與回溯', spell: '除名術', usage: 'git rm [--cached] 檔案', desc: '刪除檔案並記錄；--cached 只取消追蹤（誤 commit 金鑰時用）', examples: [{ desc: '取消追蹤 .env 但保留檔案', cmd: 'git rm --cached .env' }] },
  { key: 'git mv', category: '基礎', spell: '遷名術', usage: 'git mv 舊 新', desc: '搬移或改名檔案並記錄到下次提交', examples: [{ desc: '改檔名', cmd: 'git mv old.txt new.txt' }] },
  { key: 'git config', category: '基礎', spell: '立誓術', usage: 'git config [--global] 鍵 值', desc: '設定你的名字、email 與 Git 行為', examples: [{ desc: '設定名字', cmd: 'git config --global user.name "Apprentice"' }] },
];

const UNIX_CATEGORY: Array<[string, string[]]> = [
  ['檔案與目錄', ['pwd', 'ls', 'cd', 'cat', 'mkdir', 'touch', 'echo', 'cp', 'mv', 'rm', 'tree', 'ln', 'find', 'vim']],
  ['文字處理與管線', ['grep', '|', 'head', 'tail', 'wc', 'sort', 'uniq', 'sed', 'awk', 'xargs', 'jq']],
  ['權限與使用者', ['chmod', 'chown', 'whoami', 'id', 'sudo', 'su', 'alias']],
  ['系統與程序', ['ps', 'top', 'kill', 'jobs', 'apt', 'tar', 'df', 'du', 'uname', 'history']],
  ['網路與部署', ['curl', 'ssh-keygen', 'ssh', 'scp', 'rsync', 'docker']],
];
const BASH_CATEGORY: Array<[string, string[]]> = [
  ['變數與引號', ['變數', '引號', 'export', 'read', 'printf', '$( )', '$(( ))']],
  ['流程控制', ['$?', '&&', 'if', 'for', 'while', 'case']],
  ['函式與腳本', ['函式', '腳本', 'source', 'check_yaml']],
];
const GIT_CATEGORY: Array<[string, string[]]> = [
  ['基礎', ['git init', 'git status', 'git add', 'git commit', 'git log', 'git diff']],
  ['分支與合併', ['git branch', 'git switch', 'git checkout', 'git merge', 'git rebase']],
  ['補救與回溯', ['git restore']],
];

function categoryOf(key: string, table: Array<[string, string[]]>, fallback: string): string {
  return table.find(([, keys]) => keys.includes(key))?.[0] ?? fallback;
}

function buildCatalog(): CatalogEntry[] {
  const out: CatalogEntry[] = [];
  for (const d of COMMAND_DOCS) {
    if (d.group === 'game') continue;
    const group = d.group as CatalogGroup;
    const table = group === 'unix' ? UNIX_CATEGORY : group === 'bash' ? BASH_CATEGORY : GIT_CATEGORY;
    const examples = d.tldr?.length ? d.tldr : d.example ? [{ desc: d.desc, cmd: d.example }] : [];
    out.push({ key: d.name, group, category: categoryOf(d.name, table, group === 'git' ? '進階' : '其他'), spell: d.spell, usage: d.usage, desc: d.desc, examples });
  }
  for (const e of EXTRA_GIT) if (!out.some((o) => o.key === e.key)) out.push({ ...e, group: 'git' });
  return out;
}

export const CATALOG: CatalogEntry[] = buildCatalog();

export const CATALOG_GROUPS: Array<{ id: CatalogGroup; name: string; categories: string[] }> = [
  { id: 'unix', name: 'UNIX／Linux', categories: [...UNIX_CATEGORY.map(([c]) => c), '其他'] },
  { id: 'bash', name: 'Bash', categories: [...BASH_CATEGORY.map(([c]) => c), '其他'] },
  { id: 'git', name: 'Git', categories: ['基礎', '分支與合併', '補救與回溯', '進階'] },
];

export function catalogGroupName(group: { id: CatalogGroup; name: string }): string {
  return group.id === 'unix' ? devText([group.name, 'UNIX / Linux']) : group.name;
}

/** Display fields use the current locale. Keys and example commands stay as stored. */
export function catalogCopy(c: CatalogEntry) {
  if (getLocale() !== 'en') return { ...c, name: c.key };
  const desc = devReferenceDescription(c.key, c.desc);
  return {
    ...c,
    name: devReferenceName(c.key),
    spell: undefined,
    usage: devReferenceUsage(c.key, c.usage),
    desc,
    examples: c.examples.map((example, index) => ({
      ...example,
      desc: example.desc === c.desc ? desc : devExampleDescription(example.desc, index),
    })),
  };
}

const CATALOG_KEYS = new Set(CATALOG.map((c) => c.key));

// ───────────── 已學會的指令 ─────────────

export interface LearnedInfo {
  /** 成功執行幾次 */
  count: number;
  /** 第一次學會的時間（毫秒） */
  first: number;
}

export type Learned = Record<string, LearnedInfo>;

const LEARNED_KEY = 'learned-commands';

/** 讀存檔並檢查型別（存檔可能被手動改壞）：只留下總表裡有的項目。 */
export function loadLearned(): Learned {
  const raw = load<unknown>(LEARNED_KEY, null);
  const out: Learned = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (!CATALOG_KEYS.has(k) || !v || typeof v !== 'object') continue;
    const { count, first } = v as Record<string, unknown>;
    if (typeof count !== 'number' || typeof first !== 'number' || !Number.isFinite(count) || !Number.isFinite(first)) continue;
    out[k] = { count: Math.max(1, Math.min(1e6, Math.trunc(count))), first };
  }
  return out;
}

/**
 * 一行指令成功執行後呼叫：把用到的總表項目記成「已學會」。
 * 回傳這次「第一次學會」的項目（給畫面提示用）。
 */
export function recordLearned(cmdLine: string, now = Date.now()): string[] {
  const keys = commandKeysOf(cmdLine).filter((k) => CATALOG_KEYS.has(k));
  if (!keys.length) return [];
  const learned = loadLearned();
  const fresh: string[] = [];
  for (const k of keys) {
    const cur = learned[k];
    if (cur) cur.count = Math.min(1e6, cur.count + 1);
    else {
      learned[k] = { count: 1, first: now };
      fresh.push(k);
    }
  }
  save(LEARNED_KEY, learned);
  return fresh;
}

export function learnedSummary(learned: Learned = loadLearned()): { got: number; total: number; byGroup: Record<CatalogGroup, { got: number; total: number }> } {
  const byGroup = { unix: { got: 0, total: 0 }, bash: { got: 0, total: 0 }, git: { got: 0, total: 0 } };
  for (const c of CATALOG) {
    byGroup[c.group].total++;
    if (learned[c.key]) byGroup[c.group].got++;
  }
  return { got: Object.keys(learned).filter((k) => CATALOG_KEYS.has(k)).length, total: CATALOG.length, byGroup };
}

// ───────────── 匯出小抄（D） ─────────────

export interface CheatsheetOptions {
  /** true：只匯出已學會的；false：全部 */
  learnedOnly: boolean;
  /** 每個指令最多幾個範例 */
  maxExamples?: number;
  date?: Date;
}

function mdCode(s: string): string {
  const ticks = s.includes('`') ? '``' : '`';
  const pad = ticks.length > 1 ? ' ' : '';
  return `${ticks}${pad}${s}${pad}${ticks}`;
}

function mdText(s: string): string {
  return s.replace(/\|/g, '\\|').replace(/\n/g, ' ');
}

/** 產生 Markdown 小抄（依路線、分類整理，已學會的打勾 [x] 和次數）。 */
export function buildCheatsheet(learned: Learned, opts: CheatsheetOptions): string {
  const maxEx = opts.maxExamples ?? 2;
  const date = opts.date ?? new Date();
  const ds = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  const sum = learnedSummary(learned);
  const lines: string[] = [];
  lines.push(devText(['# Shell Quest 指令小抄', '# Shell Quest Command Cheatsheet']));
  lines.push('');
  const { unix, bash, git } = sum.byGroup;
  lines.push(devText([
    `> 匯出日期：${ds}｜已學會 ${sum.got}／${sum.total} 個指令（UNIX ${unix.got}／${unix.total}、Bash ${bash.got}／${bash.total}、Git ${git.got}／${git.total}）`,
    `> Exported ${ds} · Learned ${sum.got}/${sum.total} commands (UNIX ${unix.got}/${unix.total}, Bash ${bash.got}/${bash.total}, Git ${git.got}/${git.total})`,
  ]));
  lines.push(opts.learnedOnly
    ? devText(['> 只列出你在遊戲裡成功執行過的指令。', '> Includes commands you have run successfully in the game.'])
    : devText(['> 列出全部指令，[x] 是你在遊戲裡成功執行過的。', '> Includes all commands. [x] marks commands you have run successfully.']));
  let any = false;
  for (const g of CATALOG_GROUPS) {
    const entries = CATALOG.filter((c) => c.group === g.id && (!opts.learnedOnly || learned[c.key]));
    if (!entries.length) continue;
    any = true;
    lines.push('', `## ${catalogGroupName(g)}`);
    for (const cat of g.categories) {
      const inCat = entries.filter((c) => c.category === cat);
      if (!inCat.length) continue;
      lines.push('', `### ${devCategory(cat)}`, '', devText(['| 指令 | 用法 | 說明 | 範例 |', '| Command | Usage | Description | Examples |']), '| --- | --- | --- | --- |');
      for (const c of inCat) {
        const l = learned[c.key];
        const mark = opts.learnedOnly ? '' : l ? '[x] ' : '[ ] ';
        const copy = catalogCopy(c);
        const name = `${mark}${mdCode(mdText(copy.name))}${copy.spell ? `（${mdText(copy.spell)}）` : ''}`;
        const ex = copy.examples
          .slice(0, maxEx)
          .map((e) => `${mdCode(mdText(e.cmd))} ${mdText(e.desc)}`)
          .join('<br>');
        lines.push(`| ${name} | ${mdCode(mdText(copy.usage))} | ${mdText(copy.desc)} | ${ex} |`);
      }
    }
  }
  if (!any) lines.push('', devText([
    '（還沒有學會的指令。到遊戲裡成功執行指令後，這裡就會出現。）',
    'No commands learned yet. Run a command successfully in the game to add it here.',
  ]));
  lines.push('', '---', '', devText([
    '由 Shell Quest：指令冒險 產生（完全離線，資料只存在你的瀏覽器）。',
    'Generated offline by Shell Quest. Your data stays in your browser.',
  ]), '');
  return lines.join('\n');
}

/**
 * 已經過關的關卡（這個功能上線前就玩過的進度）：把關卡教的指令補記成「已學會」。
 * learnedLists 是各關的 `level.learned`（自由文字，例如 'git reset --soft HEAD~1'、'chmod +x'）。
 * 只補還沒記錄的項目，回傳補上的項目。
 */
export function seedLearnedFromLevels(learnedLists: string[][], now = Date.now()): string[] {
  const keys = new Set<string>();
  for (const list of learnedLists) {
    for (const item of list) {
      if (CATALOG_KEYS.has(item)) keys.add(item);
      else for (const k of commandKeysOf(item)) if (CATALOG_KEYS.has(k)) keys.add(k);
    }
  }
  const learned = loadLearned();
  const fresh = [...keys].filter((k) => !learned[k]);
  if (!fresh.length) return [];
  for (const k of fresh) learned[k] = { count: 1, first: now };
  save(LEARNED_KEY, learned);
  return fresh;
}

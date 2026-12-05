/**
 * 開發者工具視窗：危險指令預演室、指令總表（執行過就亮起）、指令拆解器、匯出小抄。
 * 資料與邏輯在 src/engine/cmdexplain.ts、src/engine/dryrun.ts、src/game/devtools.ts。
 */
import { explainCommand, type Explanation, type PartKind, type Risk } from '../engine/cmdexplain';
import { cloneWorld, dryRun, removedCount, type CommitRow, type DryRunResult, type FsChange } from '../engine/dryrun';
import { displayPath } from '../engine/path';
import type { OutLine, World } from '../engine/types';
import {
  CATALOG,
  CATALOG_GROUPS,
  DRY_EXAMPLES,
  buildCheatsheet,
  catalogCopy,
  catalogGroupName,
  dryBaseWorld,
  learnedSummary,
  loadLearned,
  recordLearned,
  type CatalogEntry,
  type DryBaseId,
} from '../game/devtools';
import { devCategory, devCommitMessage, devReferenceName, devText, type DevCopy } from '../i18n/devtools';
import { getLocale } from '../i18n/locale';
import { ICONS } from './art';
import { button, el, esc } from './dom';

export type DevTab = 'dry' | 'catalog' | 'explain' | 'export';
/** 兩個入口：咒語書（圖鑑、小抄）與試煉工坊（試施法、鑑定） */
export type DevGroup = 'spellbook' | 'workshop';
const GROUP_TABS: Record<DevGroup, DevTab[]> = { spellbook: ['catalog', 'export'], workshop: ['dry', 'explain'] };
export function devGroupOf(tab: DevTab): DevGroup {
  return tab === 'catalog' || tab === 'export' ? 'spellbook' : 'workshop';
}

export interface DevToolsHost {
  /** 目前遊戲裡的世界（預演會先複製一份，不會改到它）；null 代表沒有 */
  currentWorld(): World | null;
  /** 目前世界的名稱（例如「UNIX 1-1」） */
  currentLabel(): string;
  /** 有新學會的指令（給頂欄／提示用） */
  onLearned(fresh: string[]): void;
  close(): void;
}

const ZH = {
  'spellbook.title': '咒語書',
  'spellbook.sub': '你施展過的每道咒語都會記在圖鑑裡，也能抄成小抄帶走。',
  'workshop.title': '試煉工坊',
  'workshop.sub': '危險咒語先在複本世界試施法、看清後果；看不懂的咒語拿來鑑定，逐段拆開說明。',
  'tab.dry': '安全試施法',
  'tab.catalog': '咒語圖鑑',
  'tab.explain': '咒語鑑定',
  'tab.export': '抄寫小抄',
  close: '關閉',
  dryIntro: '貼上你不確定的指令或腳本，在「複本」裡先跑一次。原本的世界完全不會變，看清楚後果再到真的機器上執行。',
  base: '起始世界',
  'base.project': '示範 Web 專案（含 Git、.env、log、未提交修改）',
  'base.current': '目前遊戲中的世界：{label}',
  'base.unix': 'UNIX 自由沙盒',
  'base.git-team': 'Git 團隊協作專案',
  'base.webapp': 'Web 伺服器部署專案',
  examples: '試試看',
  run: '預演',
  placeholder: '例如：git reset --hard HEAD~1（可以多行）',
  risk: '風險評估',
  'risk.safe': '看起來安全',
  'risk.caution': '要小心',
  'risk.danger': '危險',
  output: '終端機輸出',
  noOutput: '（沒有輸出）',
  fsTitle: '檔案變化',
  fsNone: '沒有任何檔案被新增、刪除或修改。',
  gitTitle: 'Git 變化',
  gitNone: '分支與提交都沒有變化。',
  before: '執行前',
  after: '執行後',
  cwd: '目前位置：{a} → {b}',
  'fs.added': '新增',
  'fs.removed': '刪除',
  'fs.modified': '修改',
  'fs.mode': '權限',
  files: '{n} 個檔案',
  incomplete: '指令還沒打完（例如 if 少了 fi、for 少了 done），所以沒有執行。',
  explainIt: '拆解這行',
  dryIt: '預演這行',
  catIntro: '遊戲裡（關卡、沙盒、試煉工坊）成功施展過的咒語會亮起來，代表你已經學會了。點一下看用法和範例。',
  search: '搜尋指令或說明…',
  'filter.all': '全部',
  'filter.learned': '已學會',
  'filter.todo': '還沒學',
  learned: '已學會 {got}／{total}',
  times: '用過 {n} 次',
  usage: '用法',
  none: '沒有符合的指令。',
  exIntro: '貼上一行看不懂的指令（網路上抄來的、同事給的），逐段告訴你每個部分在做什麼，並標出危險寫法。只分析，不會執行。',
  explainBtn: '拆解',
  exPlaceholder: '例如：find . -name "*.log" -mtime +7 -exec rm {} \\;',
  parts: '逐段說明',
  warnings: '要注意',
  noWarn: '沒有發現危險寫法。',
  'kind.cmd': '指令',
  'kind.sub': '子指令',
  'kind.flag': '選項',
  'kind.value': '選項的值',
  'kind.arg': '參數',
  'kind.op': '連接',
  'kind.redirect': '導向',
  'kind.assign': '設定變數',
  'kind.keyword': '語法',
  'kind.prefix': '前綴',
  'kind.comment': '註解',
  expIntro: '把學過的指令整理成 Markdown 小抄，可以下載、貼到筆記或 README。',
  'exp.learned': '只匯出已學會的',
  'exp.all': '匯出全部（已學會的打勾）',
  download: '下載 .md',
  copy: '複製',
  copied: '已複製到剪貼簿',
  copyFail: '瀏覽器不允許複製，請手動全選複製',
  newLearned: '學會新指令：{list}',
  total: '總計',
};

const EN: Record<keyof typeof ZH, string> = {
  'spellbook.title': 'Spellbook',
  'spellbook.sub': 'Every spell you cast is recorded in the index. Copy them into a cheatsheet to take with you.',
  'workshop.title': 'Trial Workshop',
  'workshop.sub': 'Rehearse risky spells in a copy of the world first, or appraise a confusing spell piece by piece.',
  'tab.dry': 'Safe Rehearsal',
  'tab.catalog': 'Spell Index',
  'tab.explain': 'Spell Appraisal',
  'tab.export': 'Cheatsheet',
  close: 'Close',
  dryIntro: 'Paste a command or script you are unsure about and run it on a copy first. The original world never changes — see the consequences before running it for real.',
  base: 'Start from',
  'base.project': 'Demo web project (Git, .env, logs, uncommitted change)',
  'base.current': 'Current game world: {label}',
  'base.unix': 'UNIX sandbox',
  'base.git-team': 'Git team project',
  'base.webapp': 'Web server deploy project',
  examples: 'Try',
  run: 'Dry run',
  placeholder: 'e.g. git reset --hard HEAD~1 (multi-line OK)',
  risk: 'Risk',
  'risk.safe': 'Looks safe',
  'risk.caution': 'Be careful',
  'risk.danger': 'Dangerous',
  output: 'Terminal output',
  noOutput: '(no output)',
  fsTitle: 'File changes',
  fsNone: 'No files were added, removed or changed.',
  gitTitle: 'Git changes',
  gitNone: 'No branch or commit changes.',
  before: 'Before',
  after: 'After',
  cwd: 'Working dir: {a} → {b}',
  'fs.added': 'added',
  'fs.removed': 'removed',
  'fs.modified': 'modified',
  'fs.mode': 'mode',
  files: '{n} files',
  incomplete: 'The command is unfinished (e.g. if without fi, for without done), so nothing ran.',
  explainIt: 'Explain',
  dryIt: 'Dry run',
  catIntro: 'Spells you have cast successfully (levels, sandbox, Trial Workshop) light up — that means you learned them. Click one for usage and examples.',
  search: 'Search commands…',
  'filter.all': 'All',
  'filter.learned': 'Learned',
  'filter.todo': 'Not yet',
  learned: 'Learned {got}/{total}',
  times: 'used {n}×',
  usage: 'Usage',
  none: 'No matching commands.',
  exIntro: 'Paste a command you do not understand and get a part-by-part explanation with risky patterns flagged. Analysis only — nothing runs.',
  explainBtn: 'Explain',
  exPlaceholder: 'e.g. find . -name "*.log" -mtime +7 -exec rm {} \\;',
  parts: 'Part by part',
  warnings: 'Watch out',
  noWarn: 'No risky patterns found.',
  'kind.cmd': 'command',
  'kind.sub': 'subcommand',
  'kind.flag': 'option',
  'kind.value': 'option value',
  'kind.arg': 'argument',
  'kind.op': 'operator',
  'kind.redirect': 'redirect',
  'kind.assign': 'variable',
  'kind.keyword': 'syntax',
  'kind.prefix': 'prefix',
  'kind.comment': 'comment',
  expIntro: 'Turn the commands you learned into a Markdown cheatsheet to download or paste into your notes.',
  'exp.learned': 'Learned only',
  'exp.all': 'Everything (learned ones checked)',
  download: 'Download .md',
  copy: 'Copy',
  copied: 'Copied to clipboard',
  copyFail: 'Clipboard blocked — please select and copy manually',
  newLearned: 'New command learned: {list}',
  total: 'Total',
};

function L(key: keyof typeof ZH, params?: Record<string, string | number>): string {
  const s = (getLocale() === 'en' ? EN : ZH)[key];
  return params ? s.replace(/\{(\w+)\}/g, (_, k: string) => String(params[k] ?? '')) : s;
}

export function devGroupLabel(group: DevGroup): string {
  return L(`${group}.title`);
}

export function learnedToastText(fresh: string[]): string {
  return L('newLearned', { list: fresh.slice(0, 4).map(devReferenceName).join(devText(['、', ', '])) + (fresh.length > 4 ? '…' : '') });
}

const RISK_ICON: Record<Risk, string> = { safe: ICONS.check, caution: ICONS.warning, danger: ICONS.warning };

export class DevToolsView {
  readonly root: HTMLElement;
  private tab: DevTab;
  private readonly body: HTMLElement;
  private readonly tabBar: HTMLElement;
  private readonly heading: HTMLElement;
  private readonly subLine: HTMLElement;
  private dryBase: DryBaseId;
  private dryText = DRY_EXAMPLES[1].cmd;
  private dryResult: DryRunResult | null = null;
  private readonly baseCache = new Map<DryBaseId, World>();
  private exText = 'find . -name "*.log" -mtime +7 -exec rm {} \\;';
  private catFilter: 'all' | 'learned' | 'todo' = 'all';
  private catQuery = '';
  private catOpen: string | null = null;
  private expAll = false;

  constructor(
    private readonly host: DevToolsHost,
    tab: DevTab = 'dry',
  ) {
    this.tab = tab;
    this.dryBase = 'project';
    this.root = el('div', 'modal devtools');
    const head = el('div', 'modal-head');
    this.heading = el('h2');
    this.subLine = el('p', 'dt-sub');
    head.append(this.heading, button('icon-btn', ICONS.close, () => host.close(), L('close')));
    this.root.append(head, this.subLine);
    this.tabBar = el('div', 'dt-tabs');
    this.tabBar.setAttribute('role', 'tablist');
    this.body = el('div', 'dt-body');
    this.root.append(this.tabBar, this.body);
    this.renderTabs();
    this.render();
  }

  /** 目前分頁屬於哪個入口；從圖鑑的範例點「鑑定／試施法」會換到試煉工坊 */
  get group(): DevGroup {
    return devGroupOf(this.tab);
  }

  private renderHead(): void {
    const g = this.group;
    this.heading.innerHTML = `${g === 'spellbook' ? ICONS.book : ICONS.flask} ${esc(L(`${g}.title`))}`;
    this.subLine.textContent = L(`${g}.sub`);
    this.root.dataset.group = g;
  }

  show(tab: DevTab, preset?: string): void {
    this.tab = tab;
    if (preset !== undefined) {
      if (tab === 'dry') {
        this.dryText = preset;
        this.dryResult = null;
      }
      if (tab === 'explain') this.exText = preset;
    }
    // 換分頁時分頁列留在原位：原本看得到分頁列就不捲，已捲過分頁列就停在分頁列
    const prev = this.root.scrollTop;
    this.renderTabs();
    this.render();
    this.root.scrollTop = 0;
    const barTop = this.tabBar.getBoundingClientRect().top - this.root.getBoundingClientRect().top;
    this.root.scrollTop = Math.min(prev, Math.max(0, barTop));
  }

  private renderTabs(): void {
    this.tabBar.innerHTML = '';
    this.renderHead();
    const tabs = GROUP_TABS[this.group];
    const icons: Record<DevTab, string> = { dry: ICONS.flask, catalog: ICONS.book, explain: ICONS.search, export: ICONS.download };
    for (const id of tabs) {
      let label = L(`tab.${id}` as keyof typeof ZH);
      if (id === 'catalog') {
        const s = learnedSummary();
        label += ` <small>${s.got}/${s.total}</small>`;
      }
      const b = button(`dt-tab${id === this.tab ? ' on' : ''}`, `${icons[id]}<span>${label}</span>`, () => this.show(id));
      b.setAttribute('role', 'tab');
      b.setAttribute('aria-selected', String(id === this.tab));
      b.dataset.tab = id;
      this.tabBar.append(b);
    }
  }

  private render(): void {
    this.body.innerHTML = '';
    if (this.tab === 'dry') this.renderDry();
    else if (this.tab === 'catalog') this.renderCatalog();
    else if (this.tab === 'explain') this.renderExplain();
    else this.renderExport();
  }

  private learnFrom(cmd: string): void {
    const fresh = recordLearned(cmd);
    if (fresh.length) {
      this.host.onLearned(fresh);
      this.renderTabs();
    }
  }

  // ───────────── 預演室 ─────────────

  private baseWorld(): World | null {
    if (this.dryBase === 'current') {
      const w = this.host.currentWorld();
      if (!w) return null;
      const c = cloneWorld(w);
      // 預演看的是「真的機器上會怎樣」，所以拿掉關卡的文物保護
      c.protect = undefined;
      c.confirmDirRm = undefined;
      c.pendingRm = undefined;
      return c;
    }
    let w = this.baseCache.get(this.dryBase);
    if (!w) {
      w = dryBaseWorld(this.dryBase);
      this.baseCache.set(this.dryBase, w);
    }
    return w;
  }

  private renderDry(): void {
    const b = this.body;
    b.append(el('p', 'dt-intro', esc(L('dryIntro'))));
    const row = el('div', 'dt-row');
    const lbl = el('label', 'dt-label', esc(L('base')));
    const sel = el('select', 'dt-select');
    sel.id = 'dt-base';
    lbl.htmlFor = sel.id;
    const ids: DryBaseId[] = ['project', ...(this.host.currentWorld() ? (['current'] as DryBaseId[]) : []), 'git-team', 'unix', 'webapp'];
    for (const id of ids) {
      const o = el('option', '', esc(L(`base.${id}` as keyof typeof ZH, { label: this.host.currentLabel() })));
      o.value = id;
      o.selected = id === this.dryBase;
      sel.append(o);
    }
    sel.addEventListener('change', () => {
      this.dryBase = sel.value as DryBaseId;
      this.dryResult = null;
      this.render();
    });
    row.append(lbl, sel);
    b.append(row);

    const ta = el('textarea', 'dt-input');
    ta.value = this.dryText;
    ta.rows = Math.min(6, Math.max(2, this.dryText.split('\n').length + 1));
    ta.placeholder = L('placeholder');
    ta.spellcheck = false;
    ta.setAttribute('autocapitalize', 'off');
    ta.setAttribute('autocomplete', 'off');
    ta.setAttribute('aria-label', L('placeholder'));
    ta.dataset.autofocus = '';
    ta.addEventListener('input', () => {
      this.dryText = ta.value;
    });
    const go = () => {
      this.dryText = ta.value;
      const base = this.baseWorld();
      if (!base) return;
      this.dryResult = dryRun(base, this.dryText);
      if (this.dryResult.ok && !this.dryResult.incomplete) this.learnFrom(this.dryText);
      this.render();
      this.body.querySelector('.dt-result')?.scrollIntoView({ block: 'nearest' });
    };
    ta.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        go();
      }
    });
    b.append(this.exampleChips(DRY_EXAMPLES, (cmd) => {
      this.dryText = cmd;
      this.dryResult = null;
      this.render();
    }));
    const base = this.baseWorld();
    if (base) b.append(el('div', 'dt-cwd', `<span class="dt-prompt">${esc(displayPath(base.cwd))} $</span>`));
    b.append(ta);
    const actions = el('div', 'dt-actions');
    const runBtn = button('btn primary', `<span aria-hidden="true">▶</span><span>${esc(L('run'))}</span>`, go);
    runBtn.title = 'Ctrl + Enter';
    actions.append(runBtn, button('btn ghost', esc(L('explainIt')), () => this.show('explain', ta.value.split('\n')[0])));
    b.append(actions);
    if (this.dryResult && base) b.append(this.renderDryResult(this.dryResult, base));
  }

  private exampleChips(list: Array<{ label: string | DevCopy; cmd: string }>, pick: (cmd: string) => void): HTMLElement {
    const wrap = el('div', 'dt-chips');
    wrap.append(el('span', 'dt-chips-lbl', esc(L('examples'))));
    for (const ex of list) {
      const c = button('dt-chip', esc(typeof ex.label === 'string' ? ex.label : devText(ex.label)), () => pick(ex.cmd));
      c.title = ex.cmd;
      wrap.append(c);
    }
    return wrap;
  }

  private renderDryResult(r: DryRunResult, base: World): HTMLElement {
    const box = el('div', 'dt-result');
    box.setAttribute('aria-live', 'polite');
    if (r.incomplete) {
      box.append(el('div', 'dt-risk caution', `<b>!</b><span>${esc(L('incomplete'))}</span>`));
      return box;
    }
    box.append(this.riskBox(r.risk, r.warnings.map((w) => ({ level: w.level, text: w.text })), r.notes));

    // 檔案變化
    const fsSec = el('section', 'dt-sec');
    fsSec.append(el('h3', '', `${esc(L('fsTitle'))} <small>${r.fs.length}</small>`));
    if (r.cwdBefore !== r.cwdAfter) fsSec.append(el('p', 'dt-note', esc(L('cwd', { a: displayPath(r.cwdBefore), b: displayPath(r.cwdAfter) }))));
    if (!r.fs.length) fsSec.append(el('p', 'dt-empty', esc(L('fsNone'))));
    else fsSec.append(this.fsTree(r.fs, base));
    box.append(fsSec);

    // Git 變化
    if (base.git || r.after.git) {
      const gSec = el('section', 'dt-sec');
      gSec.append(el('h3', '', `${esc(L('gitTitle'))} <small>${r.git.length}</small>`));
      if (!r.git.length) gSec.append(el('p', 'dt-empty', esc(L('gitNone'))));
      else {
        const ul = el('ul', 'dt-git-list');
        for (const g of r.git) ul.append(el('li', `lv-${g.level}`, `<span class="dt-dot" aria-hidden="true"></span>${esc(g.text)}`));
        gSec.append(ul);
      }
      const cols = el('div', 'dt-cols');
      cols.append(this.commitCol(L('before'), r.commitsBefore), this.commitCol(L('after'), r.commitsAfter));
      gSec.append(cols);
      box.append(gSec);
    }

    // 輸出
    const out = el('section', 'dt-sec');
    out.append(el('h3', '', esc(L('output'))));
    out.append(this.outBox(r.lines));
    box.append(out);
    return box;
  }

  private riskBox(risk: Risk, warnings: Array<{ level: Risk; text: string }>, notes: string[] = []): HTMLElement {
    const box = el('div', `dt-risk ${risk}`);
    box.append(el('div', 'dt-riskbar', `<b aria-hidden="true">${RISK_ICON[risk]}</b><span>${esc(L('risk'))}${devText(['：', ': '])}${esc(L(`risk.${risk}` as keyof typeof ZH))}</span>`));
    if (warnings.length) {
      const ul = el('ul', 'dt-warn-list');
      for (const w of warnings) ul.append(el('li', `lv-${w.level}`, esc(w.text)));
      box.append(ul);
    }
    for (const n of notes) box.append(el('p', 'dt-note', esc(n)));
    return box;
  }

  private outBox(lines: OutLine[]): HTMLElement {
    const pre = el('pre', 'dt-out');
    if (!lines.length) pre.append(el('span', 'k-dim', esc(L('noOutput'))));
    for (const l of lines.slice(0, 200)) {
      pre.append(el('span', `k-${l.kind ?? 'out'}`, esc(l.text)));
      if (l.nl !== false) pre.append(document.createTextNode('\n'));
    }
    return pre;
  }

  private commitCol(title: string, rows: CommitRow[]): HTMLElement {
    const col = el('div', 'dt-col');
    col.append(el('h4', '', esc(title)));
    const ul = el('ul', 'dt-commits');
    if (!rows.length) ul.append(el('li', 'dt-empty', '—'));
    for (const c of rows) {
      const refs = c.refs.map((r) => `<span class="dt-ref">${esc(r)}</span>`).join('');
      ul.append(el('li', c.mark ? `mark-${c.mark}` : '', `<code>${esc(c.id.slice(0, 7))}</code>${refs}<span class="dt-msg">${esc(devCommitMessage(c.message))}</span>`));
    }
    col.append(ul);
    return col;
  }

  /** 只畫出有變化的路徑和它們的上層資料夾。 */
  private fsTree(changes: FsChange[], base: World): HTMLElement {
    const paths = changes.map((c) => c.path);
    const split = (p: string) => p.split('/').filter(Boolean);
    let common = split(paths[0]).slice(0, -1);
    for (const p of paths) {
      const s = split(p).slice(0, -1);
      let i = 0;
      while (i < common.length && i < s.length && common[i] === s[i]) i++;
      common = common.slice(0, i);
    }
    const rootPath = '/' + common.join('/');
    interface Node { name: string; path: string; change?: FsChange; kids: Map<string, Node> }
    const root: Node = { name: displayPath(rootPath), path: rootPath, kids: new Map() };
    for (const c of changes) {
      const parts = split(c.path).slice(common.length);
      let cur = root;
      let acc = rootPath === '/' ? '' : rootPath;
      parts.forEach((name, i) => {
        acc += '/' + name;
        let n = cur.kids.get(name);
        if (!n) {
          n = { name, path: acc, kids: new Map() };
          cur.kids.set(name, n);
        }
        if (i === parts.length - 1) n.change = c;
        cur = n;
      });
    }
    const ul = el('ul', 'dt-tree');
    const draw = (n: Node, depth: number) => {
      const c = n.change;
      const isDir = c ? c.isDir : true;
      let tag = '';
      if (c) {
        if (c.kind === 'removed' && c.isDir) {
          const k = removedCount(base, c.path);
          tag = `<span class="dt-tag removed">${esc(L('fs.removed'))}${k ? `${devText(['・', ' · '])}${esc(getLocale() === 'en' && k === 1 ? '1 file' : L('files', { n: k }))}` : ''}</span>`;
        } else if (c.kind === 'modified') tag = `<span class="dt-tag modified">${esc(L('fs.modified'))} <b class="add">+${c.added ?? 0}</b> <b class="del">−${c.removed ?? 0}</b></span>`;
        else if (c.kind === 'mode') tag = `<span class="dt-tag mode">${esc(L('fs.mode'))} ${esc(c.modeBefore ?? '')} → ${esc(c.modeAfter ?? '')}</span>`;
        else tag = `<span class="dt-tag ${c.kind}">${esc(L(`fs.${c.kind}` as keyof typeof ZH))}</span>`;
      }
      const li = el('li', c ? `ch-${c.kind}` : 'ch-none', `<span class="dt-indent" style="width:${depth * 16}px"></span>${isDir ? ICONS.folder : ICONS.file}<span class="dt-name">${esc(n.name)}${isDir && depth > 0 ? '/' : ''}</span>${tag}`);
      ul.append(li);
      for (const k of [...n.kids.values()].sort((a, b) => (a.name < b.name ? -1 : 1))) draw(k, depth + 1);
    };
    draw(root, 0);
    return ul;
  }

  // ───────────── 指令總表 ─────────────

  private renderCatalog(): void {
    const b = this.body;
    const learned = loadLearned();
    const sum = learnedSummary(learned);
    b.append(el('p', 'dt-intro', esc(L('catIntro'))));
    const prog = el('div', 'dt-progress');
    const bar = (got: number, total: number, label: string, cls: string) =>
      `<div class="dt-bar ${cls}"><span class="dt-bar-lbl">${esc(label)} <b>${got}/${total}</b></span><span class="dt-bar-track"><span class="dt-bar-fill" style="width:${total ? Math.round((got / total) * 100) : 0}%"></span></span></div>`;
    prog.innerHTML =
      bar(sum.got, sum.total, L('total'), 'all') +
      CATALOG_GROUPS.map((g) => bar(sum.byGroup[g.id].got, sum.byGroup[g.id].total, catalogGroupName(g), g.id)).join('');
    b.append(prog);

    const tools = el('div', 'dt-row');
    const q = el('input', 'dt-search');
    q.type = 'search';
    q.placeholder = L('search');
    q.value = this.catQuery;
    q.setAttribute('aria-label', L('search'));
    const list = el('div', 'dt-cat');
    q.addEventListener('input', () => {
      this.catQuery = q.value;
      this.fillCatalog(list, learned);
    });
    tools.append(q);
    const seg = el('div', 'dt-seg');
    for (const f of ['all', 'learned', 'todo'] as const) {
      const btn = button(`dt-seg-btn${this.catFilter === f ? ' on' : ''}`, esc(L(`filter.${f}`)), () => {
        this.catFilter = f;
        for (const x of seg.children) x.classList.toggle('on', x === btn);
        this.fillCatalog(list, learned);
      });
      btn.setAttribute('aria-pressed', String(this.catFilter === f));
      seg.append(btn);
    }
    tools.append(seg);
    b.append(tools, list);
    this.fillCatalog(list, learned);
  }

  private fillCatalog(list: HTMLElement, learned: ReturnType<typeof loadLearned>): void {
    list.innerHTML = '';
    const q = this.catQuery.trim().toLowerCase();
    const match = (c: ReturnType<typeof catalogCopy>) =>
      (!q || [c.key, c.name, c.desc, c.usage, c.spell ?? ''].some((field) => field.toLowerCase().includes(q))) &&
      (this.catFilter === 'all' || (this.catFilter === 'learned' ? !!learned[c.key] : !learned[c.key]));
    const matches = CATALOG.map(catalogCopy).filter(match);
    let shown = 0;
    for (const g of CATALOG_GROUPS) {
      const entries = matches.filter((c) => c.group === g.id);
      if (!entries.length) continue;
      const sec = el('section', 'dt-cat-group');
      sec.dataset.track = g.id;
      sec.append(el('h3', '', esc(catalogGroupName(g))));
      for (const cat of g.categories) {
        const inCat = entries.filter((c) => c.category === cat);
        if (!inCat.length) continue;
        sec.append(el('h4', '', esc(devCategory(cat))));
        const grid = el('div', 'dt-grid');
        for (const c of inCat) {
          shown++;
          const l = learned[c.key];
          const open = this.catOpen === c.key;
          const card = button(
            `dt-card${l ? ' lit' : ''}${open ? ' open' : ''}`,
            `<span class="dt-card-top"><code>${esc(c.name)}</code>${l ? `<span class="dt-check" aria-hidden="true">${ICONS.check}</span>` : ''}</span>${c.spell ? `<span class="dt-spell">${esc(c.spell)}</span>` : ''}<span class="dt-card-desc">${esc(c.desc)}</span>${l ? `<span class="dt-count">${esc(L('times', { n: l.count }))}</span>` : ''}`,
            () => {
              this.catOpen = open ? null : c.key;
              this.fillCatalog(list, learned);
              list.querySelector<HTMLElement>(`.dt-card.open`)?.focus({ preventScroll: true });
            },
          );
          card.setAttribute('aria-expanded', String(open));
          const learnedLabel = l ? devText([`（${L('filter.learned')}）`, ` (${L('filter.learned')})`]) : '';
          card.setAttribute('aria-label', `${c.name}${learnedLabel}${devText(['：', ': '])}${c.desc}`);
          grid.append(card);
          if (open) grid.append(this.catalogDetail(c));
        }
        sec.append(grid);
      }
      list.append(sec);
    }
    if (!shown) list.append(el('p', 'dt-empty', esc(L('none'))));
  }

  private catalogDetail(c: CatalogEntry): HTMLElement {
    const d = el('div', 'dt-detail');
    d.append(el('div', 'dt-usage', `<span>${esc(L('usage'))}</span><code>${esc(c.usage)}</code>`));
    const ul = el('ul', 'dt-ex-list');
    for (const ex of c.examples) {
      const li = el('li', '', `<code>${esc(ex.cmd)}</code><span>${esc(ex.desc)}</span>`);
      const acts = el('span', 'dt-ex-acts');
      acts.append(
        button('dt-mini', esc(L('explainIt')), () => this.show('explain', ex.cmd)),
        button('dt-mini', esc(L('dryIt')), () => this.show('dry', ex.cmd)),
      );
      li.append(acts);
      ul.append(li);
    }
    d.append(ul);
    return d;
  }

  // ───────────── 拆解器 ─────────────

  private renderExplain(): void {
    const b = this.body;
    b.append(el('p', 'dt-intro', esc(L('exIntro'))));
    const inp = el('input', 'dt-input one');
    inp.type = 'text';
    inp.value = this.exText;
    inp.placeholder = L('exPlaceholder');
    inp.spellcheck = false;
    inp.setAttribute('autocapitalize', 'off');
    inp.setAttribute('autocomplete', 'off');
    inp.setAttribute('aria-label', L('exPlaceholder'));
    inp.dataset.autofocus = '';
    const out = el('div', 'dt-result');
    out.setAttribute('aria-live', 'polite');
    const go = () => {
      this.exText = inp.value;
      out.replaceChildren(this.renderExplanation(explainCommand(this.exText), this.exText));
    };
    inp.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        go();
      }
    });
    b.append(
      this.exampleChips(
        [
          { label: 'find -exec', cmd: 'find . -name "*.log" -mtime +7 -exec rm {} \\;' },
          { label: ['統計錯誤', 'Count errors'], cmd: 'grep -i error app.log | sort | uniq -c | sort -rn | head -5' },
          { label: 'tar', cmd: 'tar -czvf backup.tar.gz src/' },
          { label: 'docker run', cmd: 'docker run -d -p 8080:80 --name web nginx:alpine' },
          { label: 'git log', cmd: 'git log --oneline --graph --all' },
          { label: 'curl | sh', cmd: 'curl -fsSL https://get.example.com/install.sh | sudo bash' },
          { label: 'awk', cmd: "awk -F: '{print $1}' /etc/passwd" },
          { label: 'if', cmd: 'if [ -f .env ]; then echo "found"; fi' },
        ],
        (cmd) => {
          inp.value = cmd;
          go();
        },
      ),
    );
    const row = el('div', 'dt-row');
    row.append(inp, button('btn primary', esc(L('explainBtn')), go), button('btn ghost', esc(L('dryIt')), () => this.show('dry', inp.value)));
    b.append(row, out);
    if (this.exText.trim()) go();
  }

  private renderExplanation(ex: Explanation, src: string): HTMLElement {
    const box = el('div', 'dt-explain');
    if (!src.trim()) return box;
    // 上面一排彩色積木，下面逐段說明；滑過或聚焦積木時對應說明會亮起
    const strip = el('div', 'dt-strip');
    const list = el('ol', 'dt-parts');
    ex.parts.forEach((p, i) => {
      const chip = el('span', `dt-tok k-${p.kind}`, esc(p.text));
      chip.tabIndex = 0;
      chip.dataset.i = String(i);
      const row = el('li', `k-${p.kind}`, `<code class="dt-tok k-${p.kind}">${esc(p.text)}</code><span class="dt-kind">${esc(L(`kind.${p.kind}` as keyof typeof ZH))}</span><span class="dt-desc">${esc(p.desc)}</span>`);
      row.dataset.i = String(i);
      const hi = (on: boolean) => {
        chip.classList.toggle('hl', on);
        row.classList.toggle('hl', on);
      };
      for (const n of [chip, row]) {
        n.addEventListener('mouseenter', () => hi(true));
        n.addEventListener('mouseleave', () => hi(false));
      }
      chip.addEventListener('focus', () => {
        hi(true);
        row.scrollIntoView({ block: 'nearest' });
      });
      chip.addEventListener('blur', () => hi(false));
      strip.append(chip);
      list.append(row);
    });
    box.append(strip);
    if (ex.note) box.append(el('p', 'dt-note', esc(ex.note)));
    box.append(this.riskBox(ex.risk, ex.warnings));
    if (!ex.warnings.length) box.lastElementChild?.append(el('p', 'dt-note', esc(L('noWarn'))));
    const sec = el('section', 'dt-sec');
    sec.append(el('h3', '', esc(L('parts'))), list);
    box.append(sec);
    return box;
  }

  // ───────────── 匯出小抄 ─────────────

  private renderExport(): void {
    const b = this.body;
    b.append(el('p', 'dt-intro', esc(L('expIntro'))));
    const learned = loadLearned();
    const seg = el('div', 'dt-seg');
    const ta = el('textarea', 'dt-md');
    ta.readOnly = true;
    ta.rows = 16;
    ta.spellcheck = false;
    ta.setAttribute('aria-label', 'Markdown');
    const fill = () => {
      ta.value = buildCheatsheet(learned, { learnedOnly: !this.expAll });
    };
    for (const all of [false, true]) {
      const btn = button(`dt-seg-btn${this.expAll === all ? ' on' : ''}`, esc(L(all ? 'exp.all' : 'exp.learned')), () => {
        this.expAll = all;
        for (const x of seg.children) x.classList.toggle('on', x === btn);
        fill();
      });
      seg.append(btn);
    }
    const msg = el('span', 'dt-copy-msg');
    msg.setAttribute('role', 'status');
    const actions = el('div', 'dt-actions');
    actions.append(
      button('btn primary', `<span aria-hidden="true">⬇</span><span>${esc(L('download'))}</span>`, () => {
        const blob = new Blob([ta.value], { type: 'text/markdown;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = el('a');
        a.href = url;
        a.download = 'shell-quest-cheatsheet.md';
        document.body.append(a);
        a.click();
        a.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      }),
      button('btn', esc(L('copy')), () => {
        const done = (ok: boolean) => {
          msg.textContent = L(ok ? 'copied' : 'copyFail');
        };
        const fallback = () => {
          ta.focus();
          ta.select();
          let ok = false;
          try {
            ok = document.execCommand('copy');
          } catch {
            ok = false;
          }
          done(ok);
        };
        if (navigator.clipboard?.writeText) navigator.clipboard.writeText(ta.value).then(() => done(true), fallback);
        else fallback();
      }),
      msg,
    );
    b.append(seg, actions, ta);
    fill();
  }
}

/** 給測試用：各種片段的中文標籤。 */
export const PART_KIND_LABELS: Record<PartKind, string> = Object.fromEntries(
  (['cmd', 'sub', 'flag', 'value', 'arg', 'op', 'redirect', 'assign', 'keyword', 'prefix', 'comment'] as PartKind[]).map((k) => [k, ZH[`kind.${k}` as keyof typeof ZH]]),
) as Record<PartKind, string>;

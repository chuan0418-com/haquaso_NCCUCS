/** 資料夾樹：把虛擬檔案系統畫成樹狀圖，具快照簽章快取、可展開折疊、大目錄分批顯示與迷霧標記。 */
import { getStatus } from '../engine/git';
import { isIgnored, parseIgnore } from '../engine/ignore';
import { HOME, dirname, isInside, join } from '../engine/path';
import type { World } from '../engine/types';
import type { Entry } from '../engine/vfs';
import type { Game } from '../game/game';
import { getLocale, t } from '../i18n/locale';
import { ICONS, pearlSvg } from './art';
import { button, el, esc } from './dom';
import { KingdomMapView } from './kingdom-map';

/** 單一目錄預設最多一次顯示幾筆項目，超過改以「顯示其餘 N 項」按鈕分批展開。 */
export const DIR_BATCH_LIMIT = 24;
/** 每次點擊「再顯示」按鈕增量展開的項目數，避免一次湧入上千列。 */
export const DIR_BATCH_STEP = 24;
/** 整棵資料夾樹預設最多一次顯示的列數上限（目前所在路徑 cwd 與祖先一律保留可見）。 */
export const TREE_MAX_ROWS = 120;
/** 每次點擊「載入更多項目」增加的整棵樹列數預算。 */
export const TREE_ROW_STEP = 80;
/** 全域列數預算折疊列的保留鍵名。 */
export const TREE_MORE_KEY = '__tree__';

/** 首次載入時，與目前位置無關且項目數達此門檻的深層資料夾預設折疊。 */
export const AUTO_COLLAPSE_DEPTH = 2;
export const AUTO_COLLAPSE_CHILDREN = 8;

const NOTES: Record<string, string> = {
  satchel: '行囊',
  village: '霧語村',
  mistwood: '霧語森林',
  lantern_path: '提燈小徑',
  hollow: '耳語樹洞',
  empty_lot: '空地',
  potion_shed: '見習藥棚',
  warehouse: '補給倉房',
  backup: '備份區',
  shelf: '藥草架',
  staracademy: '星符學院',
  workshop: '符文工坊',
  pantry: '材料庫',
  whitetower: '白塔城堡',
  chronicle: '時之書史料桌',
  etc: '王國法典',
  var: '王國紀錄',
  log: '守望日誌庫',
  tmp: '晨露營地',
  bin: '咒語藏書閣',
  echomine: '迴聲礦坑',
  root: '國王寶庫',
  webapp: 'Web 專案',
  'docker-app': '容器應用',
  workspace: '工作區',
  inbox: '待整理收件匣',
  '.git': '時之書核心',
};

const NOTES_EN: Record<string, string> = {
  satchel: 'Satchel',
  village: 'Mistwood Village',
  mistwood: 'Mistwood Forest',
  lantern_path: 'Lantern Path',
  hollow: 'Whispering Hollow',
  empty_lot: 'Empty Lot',
  potion_shed: 'Potion Shed',
  warehouse: 'Supply Warehouse',
  backup: 'Backup Area',
  shelf: 'Herb Shelf',
  staracademy: 'Star Academy',
  workshop: 'Rune Workshop',
  pantry: 'Ingredient Pantry',
  whitetower: 'White Tower Castle',
  chronicle: 'Chronicle Desk',
  etc: 'Kingdom Edicts',
  var: 'Kingdom Records',
  log: 'Watchtower Logs',
  tmp: 'Dawn Dew Camp',
  bin: 'Spell Archive',
  echomine: 'Echo Mine',
  root: 'Royal Vault',
  webapp: 'Web App',
  'docker-app': 'Docker App',
  workspace: 'Workspace',
  inbox: 'Inbox',
  '.git': 'Book of Time Core',
};

export function noteFor(name: string): string | undefined {
  const dict = getLocale() === 'en' ? NOTES_EN : NOTES;
  return Object.prototype.hasOwnProperty.call(dict, name) ? dict[name] : undefined;
}

export interface TreeRow {
  entry: Entry;
  depth: number;
  fog?: boolean;
  /** 大目錄分批顯示的「顯示其餘 N 項」列（若為 TREE_MORE_KEY 則代表整棵樹列數上限） */
  moreFor?: string;
  moreCount?: number;
  moreShown?: number;
  /** 資料夾是否目前為折疊狀態、以及內含可見子項數量 */
  collapsed?: boolean;
  childCount?: number;
  symlink?: string;
  last: boolean;
}

export interface TreeBadges {
  [absPath: string]: { text: string; cls: string; title: string } | undefined;
}

export interface TreeModel {
  treeRoot: string;
  rootLabel: string;
  rows: TreeRow[];
  badges: TreeBadges;
  signature: string;
}

export interface TreeBuildOptions {
  /** 手動展開／折疊覆寫：true＝折疊、false＝展開 */
  collapseOverrides?: ReadonlyMap<string, boolean>;
  /** 已一次展開全部項目的目錄集合（相容舊呼叫端） */
  expandedBatches?: ReadonlySet<string>;
  /** 各目錄目前的分批顯示上限（點擊「再顯示」逐批遞增） */
  batchLimits?: ReadonlyMap<string, number>;
  batchLimit?: number;
  /** 整棵樹的總列數上限（預設 TREE_MAX_ROWS；若傳入 expandedBatches 且未指定則不限制） */
  maxRows?: number;
}

/** Git 狀態標記：U 未追蹤、M 改過還沒 add、A／M（青色）已暫存、衝突、忽略；資料夾裡有變動就加一個點。 */
export function gitBadges(world: World): TreeBadges {
  const g = world.git;
  if (!g) return {};
  const st = getStatus(world.fs, g);
  const rules = parseIgnore(world.fs.read(join(g.root, '.gitignore')) ?? '');
  const out: TreeBadges = {};
  const mark = (rel: string, badge: NonNullable<TreeBadges[string]>) => {
    const abs = join(g.root, rel);
    out[abs] = badge;
    for (let d = dirname(abs); d !== g.root && isInside(d, g.root); d = dirname(d)) {
      if (!out[d]) out[d] = { text: '', cls: 'b-dot', title: t('tree.gitDotTitle') };
    }
  };
  for (const s of st.staged) {
    if (s.kind === 'new') mark(s.path, { text: 'A', cls: 'b-staged', title: t('tree.gitStagedNew') });
    else if (s.kind === 'modified') mark(s.path, { text: 'M', cls: 'b-staged', title: t('tree.gitStagedMod') });
  }
  for (const u of st.unstaged) if (u.kind === 'modified') mark(u.path, { text: 'M', cls: 'b-modified', title: t('tree.gitMod') });
  for (const p of st.untracked) {
    if (isIgnored(rules, p)) out[join(g.root, p)] = { text: t('tree.gitIgnored'), cls: 'b-ignored', title: t('tree.gitIgnoredTitle') };
    else mark(p, { text: 'U', cls: 'b-untracked', title: t('tree.gitUntracked') });
  }
  for (const p of st.conflicts) mark(p, { text: t('tree.gitConflict'), cls: 'b-conflict', title: t('tree.gitConflictTitle') });
  return out;
}

function commonAncestor(a: string, b: string): string {
  if (a === b) return a;
  if (isInside(b, a)) return a;
  if (isInside(a, b)) return b;
  const pa = a.split('/').filter(Boolean);
  const pb = b.split('/').filter(Boolean);
  const shared: string[] = [];
  for (let i = 0; i < Math.min(pa.length, pb.length); i++) {
    if (pa[i] !== pb[i]) break;
    shared.push(pa[i]);
  }
  return shared.length ? '/' + shared.join('/') : '/';
}

/** 依目前所在目錄與已揭露（reveal）路徑決定資料夾樹顯示的根節點；若關卡涉及家目錄以外的系統路徑（如 /tmp、/var/log、/root），自動拉升至共同上層根目錄。 */
export function pickTreeRoot(cwd: string, extraPaths?: Iterable<string>): string {
  let root = isInside(cwd, HOME)
    ? HOME
    : isInside(cwd, '/opt/staracademy')
      ? '/opt/staracademy'
      : isInside(cwd, '/srv/whitetower')
        ? '/srv/whitetower'
        : isInside(cwd, '/mnt/echomine')
          ? '/mnt/echomine'
          : isInside(cwd, '/srv/webapp')
            ? '/srv/webapp'
            : isInside(cwd, '/srv/docker-app')
              ? '/srv/docker-app'
              : isInside(cwd, '/workspace')
                ? '/workspace'
                : '/';
  if (extraPaths) {
    for (const p of extraPaths) {
      if (!p || p === '*' || !p.startsWith('/')) continue;
      if (!isInside(p, root)) root = commonAncestor(root, p);
      if (root === '/') break;
    }
  }
  return root;
}

/** 純函式建構資料夾樹顯示模型與快照簽章（無 DOM 依賴，方便單元測試）。 */
export function formatDirLabel(name: string, dir: boolean): string {
  return dir && name !== '~' && name !== '/' ? `${name}/` : name;
}

export function buildTreeModel(game: Game, rawBadges: TreeBadges = {}, opts: TreeBuildOptions = {}): TreeModel {
  const { fs, cwd } = game.world;
  const collapseOverrides = opts.collapseOverrides ?? new Map<string, boolean>();
  const expandedBatches = opts.expandedBatches ?? new Set<string>();
  const batchLimits = opts.batchLimits ?? new Map<string, number>();
  const limit = opts.batchLimit ?? DIR_BATCH_LIMIT;
  const maxRows =
    opts.maxRows !== undefined ? opts.maxRows : expandedBatches.size > 0 ? Number.POSITIVE_INFINITY : TREE_MAX_ROWS;

  const treeRoot = pickTreeRoot(cwd, [...(game.level.reveal ?? []), ...(game.level.known ?? []), ...game.revealDirs]);
  const rootLabel = treeRoot === HOME ? '~' : treeRoot;
  const rows: TreeRow[] = [];
  let omittedByBudget = 0;

  // 單次 build 內快取各目錄可見子項，避免同目錄重複走訪 VFS
  const childrenCache = new Map<string, { shown: Entry[]; unseen: boolean }>();
  const getShownChildren = (dir: string) => {
    const cached = childrenCache.get(dir);
    if (cached) return cached;
    const all = fs.children(dir);
    const revealed = game.isRevealed(dir);
    const showHidden = game.showsHidden(dir);
    const shown = all.filter((e) => {
      if (game.isKnown(e.path)) return true;
      if (!revealed) return false;
      return !e.name.startsWith('.') || showHidden;
    });
    const unseen = all.length > shown.length && !revealed;
    const res = { shown, unseen };
    childrenCache.set(dir, res);
    return res;
  };

  const isCollapsed = (dirPath: string, depth: number, childCount: number): boolean => {
    // cwd 與其所有祖先一律強制展開
    if (isInside(cwd, dirPath)) return false;
    const ov = collapseOverrides.get(dirPath);
    if (ov !== undefined) return ov;
    // 無關的深層大目錄預設折疊以減少節點數
    return depth >= AUTO_COLLAPSE_DEPTH && childCount >= AUTO_COLLAPSE_CHILDREN;
  };

  const visit = (dir: string, depth: number) => {
    const { shown, unseen } = getShownChildren(dir);
    const expandAll = expandedBatches.has(dir);
    const dirLimit = batchLimits.get(dir) ?? limit;
    const cap = expandAll ? shown.length : Math.min(shown.length, dirLimit);
    const remaining = shown.length - cap;
    const slice = shown.slice(0, cap);

    // 若 cwd 剛好落在被折疊的剩餘項目中，自動確保該祖先節點出現在顯示名單裡
    const extraAncestors =
      remaining > 0
        ? shown.slice(cap).filter((e) => e.dir && isInside(cwd, e.path))
        : [];
    const renderList = extraAncestors.length ? [...slice, ...extraAncestors] : slice;
    const actualRemaining = shown.length - renderList.length;

    let stoppedInDir = false;
    for (let i = 0; i < renderList.length; i++) {
      const e = renderList[i];
      const onCwdPath = e.path === cwd || (e.dir && isInside(cwd, e.path));
      if (rows.length >= maxRows && !onCwdPath) {
        omittedByBudget += renderList.length - i + actualRemaining;
        stoppedInDir = true;
        // 若後方還有 cwd 祖先尚未渲染，只補上該祖先路徑
        for (let j = i + 1; j < renderList.length; j++) {
          const cand = renderList[j];
          if (cand.path === cwd || (cand.dir && isInside(cwd, cand.path))) {
            omittedByBudget = Math.max(0, omittedByBudget - 1);
            const symlink = fs.readlink(cand.path);
            if (cand.dir && cand.name !== '.git') {
              const sub = getShownChildren(cand.path);
              rows.push({ entry: cand, depth, collapsed: false, childCount: sub.shown.length, symlink, last: false });
              visit(cand.path, depth + 1);
            } else {
              rows.push({ entry: cand, depth, symlink, last: false });
            }
          }
        }
        break;
      }

      const isLast = i === renderList.length - 1 && !unseen && actualRemaining === 0;
      const symlink = fs.readlink(e.path);
      if (e.dir && e.name !== '.git') {
        const sub = getShownChildren(e.path);
        const subCount = sub.shown.length + (sub.unseen ? 1 : 0);
        const collapsed = subCount > 0 && isCollapsed(e.path, depth, subCount);
        rows.push({ entry: e, depth, collapsed, childCount: sub.shown.length, symlink, last: isLast });
        if (!collapsed) visit(e.path, depth + 1);
      } else {
        rows.push({ entry: e, depth, symlink, last: isLast });
      }
    }

    if (!stoppedInDir && actualRemaining > 0) {
      rows.push({
        entry: { name: '', path: `${dir}/__more__`, dir: false },
        depth,
        moreFor: dir,
        moreCount: actualRemaining,
        last: !unseen,
      });
    }
    if (!stoppedInDir && unseen) {
      rows.push({ entry: { name: '', path: dir + '/…', dir: false }, depth, fog: true, last: true });
    }
  };

  visit(treeRoot, 1);

  if (omittedByBudget > 0) {
    rows.push({
      entry: { name: '', path: `${treeRoot}/${TREE_MORE_KEY}`, dir: false },
      depth: 1,
      moreFor: TREE_MORE_KEY,
      moreCount: omittedByBudget,
      moreShown: rows.length,
      last: true,
    });
  }

  // chmod +x 過的檔案標上 x（Git 標記優先）
  const badges: TreeBadges = { ...rawBadges };
  for (const r of rows) {
    if (!r.fog && !r.moreFor && !r.entry.dir && !badges[r.entry.path] && fs.isFile(r.entry.path) && fs.can(r.entry.path, 'x')) {
      badges[r.entry.path] = { text: 'x', cls: 'b-exec', title: '可以執行（有執行權限 x），用 ./檔名 執行' };
    }
  }

  // 產生決定性快照簽章（含 treeRoot、cwd、各可見節點路徑／型別／符號連結／權限／折疊／分批／標記）
  const parts: string[] = [game.level.id, treeRoot, cwd];
  const rootBadge = badges[treeRoot];
  if (rootBadge) parts.push(`R:${rootBadge.cls}:${rootBadge.text}`);
  for (const r of rows) {
    if (r.fog) {
      parts.push(`F:${r.depth}:${r.entry.path}`);
      continue;
    }
    if (r.moreFor) {
      parts.push(`M:${r.depth}:${r.moreFor}:${r.moreCount}`);
      continue;
    }
    const b = badges[r.entry.path];
    const mode = fs.exists(r.entry.path) ? fs.mode(r.entry.path) : 0;
    parts.push(
      `${r.entry.dir ? 'D' : 'f'}:${r.depth}:${r.entry.path}:${mode}:${r.symlink ?? ''}:${r.collapsed ? 'c' : 'o'}:${r.childCount ?? 0}:${b ? b.cls + '/' + b.text : ''}`,
    );
  }

  return {
    treeRoot,
    rootLabel,
    rows,
    badges,
    signature: `${getLocale()}|${parts.join('|')}`,
  };
}

export type FsViewMode = 'tree' | 'map';

export class FsTreeView {
  readonly root: HTMLElement;
  private readonly body: HTMLElement;
  private readonly modeBar: HTMLElement;
  private readonly treeTabBtn: HTMLButtonElement;
  private readonly mapTabBtn: HTMLButtonElement;
  private readonly mapView: KingdomMapView;
  private readonly pathLabel: HTMLElement;
  private mode: FsViewMode = 'tree';
  private prev = new Set<string>();
  private lastSig = '';
  private lastLevelId = '';
  private lastCwd = '';
  private collapseOverrides = new Map<string, boolean>();
  private batchLimits = new Map<string, number>();
  private rowBudget = TREE_MAX_ROWS;
  private lastGame: Game | null = null;
  private lastRawBadges: TreeBadges = {};
  private _renderCount = 0;

  /** 點擊王國地圖目錄節點時的導航回呼（由 App 接上終端機 cd 執行）。 */
  onNavigateDir: ((cmd: string) => void) | null = null;

  constructor() {
    this.root = el('section', 'panel fs-panel');
    this.root.setAttribute('aria-label', t('panel.tree'));
    const bar = el('div', 'panel-bar', `<span class="panel-icon">${ICONS.folderOpen}</span><span class="panel-title">${esc(t('panel.tree'))}</span>`);
    this.pathLabel = el('span', 'fs-path');
    bar.append(this.pathLabel);

    this.modeBar = el('div', 'fs-mode-bar');
    this.modeBar.setAttribute('role', 'tablist');
    this.modeBar.setAttribute('aria-label', t('map.switchAria'));
    this.treeTabBtn = button('fs-mode-btn on', esc(t('map.tabTree')), () => this.setViewMode('tree'));
    this.treeTabBtn.dataset.fsView = 'tree';
    this.treeTabBtn.setAttribute('role', 'tab');
    this.treeTabBtn.setAttribute('aria-selected', 'true');
    this.mapTabBtn = button('fs-mode-btn', esc(t('map.tabMap')), () => this.setViewMode('map'));
    this.mapTabBtn.dataset.fsView = 'map';
    this.mapTabBtn.setAttribute('role', 'tab');
    this.mapTabBtn.setAttribute('aria-selected', 'false');
    this.modeBar.append(this.treeTabBtn, this.mapTabBtn);

    this.body = el('div', 'fs-body');
    this.mapView = new KingdomMapView((cmd) => this.onNavigateDir?.(cmd));
    this.mapView.root.hidden = true;
    this.root.append(bar, this.modeBar, this.body, this.mapView.root);

    // 單一事件委派處理資料夾展開／折疊與分批載入
    const activateMore = (dir: string) => {
      if (!this.lastGame) return;
      if (dir === TREE_MORE_KEY) {
        this.rowBudget += TREE_ROW_STEP;
      } else {
        const cur = this.batchLimits.get(dir) ?? DIR_BATCH_LIMIT;
        this.batchLimits.set(dir, cur + DIR_BATCH_STEP);
        // 確保單目錄分批擴充不會被總列數上限吃掉
        this.rowBudget = Math.max(this.rowBudget, cur + DIR_BATCH_STEP + 32);
      }
      this.render(this.lastGame, this.lastRawBadges);
    };

    const toggleDir = (dirRow: HTMLElement, forceCollapsed?: boolean) => {
      if (!this.lastGame) return;
      const dirPath = dirRow.dataset.dirPath;
      const currentlyCollapsed = dirRow.dataset.collapsed === '1';
      if (!dirPath || dirPath === this.lastGame.world.cwd) return;
      // 若點擊的是目前 cwd 祖先則不折疊（保持你在這裡可見）
      if (isInside(this.lastGame.world.cwd, dirPath)) return;
      const next = forceCollapsed !== undefined ? forceCollapsed : !currentlyCollapsed;
      if (next === currentlyCollapsed) return;
      this.collapseOverrides.set(dirPath, next);
      this.render(this.lastGame, this.lastRawBadges);
    };

    this.body.addEventListener('click', (e) => {
      const target = e.target as HTMLElement | null;
      if (!target || !this.lastGame) return;

      const moreBtn = target.closest<HTMLButtonElement>('.fs-more-btn');
      if (moreBtn) {
        const dir = moreBtn.dataset.moreDir;
        if (dir) activateMore(dir);
        return;
      }

      const dirRow = target.closest<HTMLElement>('.fs-row.is-dir[data-dir-path]');
      if (dirRow) toggleDir(dirRow);
    });

    // 鍵盤操作：Enter/Space 折疊展開、←/→ 折疊/展開、↑/↓ 在可聚焦列間移動
    this.body.addEventListener('keydown', (e) => {
      const target = e.target as HTMLElement | null;
      if (!target || !this.lastGame) return;

      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        const focusables = [...this.body.querySelectorAll<HTMLElement>('.fs-row.is-collapsible, .fs-more-btn')];
        const idx = focusables.indexOf(target);
        if (idx >= 0) {
          e.preventDefault();
          const nextIdx = e.key === 'ArrowDown' ? Math.min(focusables.length - 1, idx + 1) : Math.max(0, idx - 1);
          focusables[nextIdx]?.focus();
        }
        return;
      }

      const dirRow = target.closest<HTMLElement>('.fs-row.is-dir[data-dir-path]');
      if (!dirRow) return;
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        toggleDir(dirRow);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        toggleDir(dirRow, true);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        toggleDir(dirRow, false);
      }
    });
  }

  /** 實際執行 DOM 重建的次數（簽章快取命中時不會增加）。 */
  get renderCount(): number {
    return this._renderCount;
  }

  get viewMode(): FsViewMode {
    return this.mode;
  }

  setViewMode(next: FsViewMode): void {
    if (this.mode === next) return;
    this.mode = next;
    const isMap = next === 'map';
    this.treeTabBtn.classList.toggle('on', !isMap);
    this.treeTabBtn.setAttribute('aria-selected', String(!isMap));
    this.mapTabBtn.classList.toggle('on', isMap);
    this.mapTabBtn.setAttribute('aria-selected', String(isMap));
    this.body.hidden = isMap;
    this.mapView.root.hidden = !isMap;
    if (isMap && this.lastGame) {
      this.mapView.render(this.lastGame);
    }
  }

  refreshLocale(): void {
    this.root.setAttribute('aria-label', t('panel.tree'));
    this.modeBar.setAttribute('aria-label', t('map.switchAria'));
    this.treeTabBtn.textContent = t('map.tabTree');
    this.mapTabBtn.textContent = t('map.tabMap');
    if (this.mode === 'map' && this.lastGame) {
      this.mapView.render(this.lastGame);
    }
  }

  render(game: Game, badges: TreeBadges = {}): void {
    this.lastGame = game;
    this.root.setAttribute('aria-label', t('panel.tree'));
    this.lastRawBadges = badges;
    const { cwd } = game.world;

    if (this.mode === 'map') {
      this.mapView.render(game);
    }

    // 切換關卡或沙盒時清空手動折疊與分批展開快取
    if (game.level.id !== this.lastLevelId) {
      this.lastLevelId = game.level.id;
      this.collapseOverrides.clear();
      this.batchLimits.clear();
      this.rowBudget = TREE_MAX_ROWS;
      this.prev.clear();
      this.lastSig = '';
    }

    // 若 cwd 進入先前手動折疊的目錄，解除該目錄與祖先的折疊狀態
    if (cwd !== this.lastCwd) {
      this.lastCwd = cwd;
      for (const dirPath of [...this.collapseOverrides.keys()]) {
        if (isInside(cwd, dirPath) && this.collapseOverrides.get(dirPath) === true) {
          this.collapseOverrides.delete(dirPath);
        }
      }
    }

    const model = buildTreeModel(game, badges, {
      collapseOverrides: this.collapseOverrides,
      batchLimits: this.batchLimits,
      maxRows: this.rowBudget,
    });

    // 快照簽章完全一致 → 0 DOM 重繪
    if (model.signature === this.lastSig) return;
    this.lastSig = model.signature;
    this._renderCount++;

    // 重建 DOM 前記錄目前焦點位置，重建後還原以確保鍵盤操作連貫
    const active = document.activeElement as HTMLElement | null;
    const focusDir = active && this.body.contains(active) ? active.dataset.dirPath ?? null : null;
    const focusMore = active && this.body.contains(active) ? active.dataset.moreDir ?? null : null;

    const visible = new Set<string>();
    const frag = document.createDocumentFragment();
    frag.append(
      this.row(
        { entry: { name: model.rootLabel, path: model.treeRoot, dir: true }, depth: 0, last: true },
        cwd === model.treeRoot,
        false,
        model.badges,
        true,
      ),
    );
    for (const r of model.rows) {
      visible.add(r.entry.path);
      const isNew = this.prev.size > 0 && !this.prev.has(r.entry.path) && !r.fog && !r.moreFor;
      frag.append(this.row(r, r.entry.path === cwd, isNew, model.badges, false));
    }
    this.body.replaceChildren(frag);
    this.prev = visible.size ? visible : new Set([model.treeRoot]);
    this.pathLabel.textContent = isInside(cwd, HOME) ? cwd.replace(HOME, '~') : cwd;
    if (focusDir) {
      const target = [...this.body.querySelectorAll<HTMLElement>('.fs-row.is-collapsible')].find((el) => el.dataset.dirPath === focusDir);
      target?.focus({ preventScroll: true });
    } else if (focusMore) {
      const target = [...this.body.querySelectorAll<HTMLButtonElement>('.fs-more-btn')].find((el) => el.dataset.moreDir === focusMore);
      target?.focus({ preventScroll: true });
    }
    const here = this.body.querySelector<HTMLElement>('.fs-row.cwd');
    here?.scrollIntoView({ block: 'nearest' });
  }

  private row(r: TreeRow, isCwd: boolean, isNew: boolean, badges: TreeBadges, isRoot: boolean): HTMLElement {
    const { entry } = r;
    const node = el('div', 'fs-row');
    node.style.setProperty('--depth', String(r.depth));

    if (r.fog) {
      node.classList.add('fog');
      node.innerHTML = `<span class="fs-icon">?</span><span class="fs-name">${t('tree.fogHtml')}</span>`;
      return node;
    }

    if (r.moreFor && r.moreCount) {
      node.classList.add('fs-more');
      const label =
        r.moreFor === TREE_MORE_KEY
          ? t('tree.globalMoreBtn', { shown: r.moreShown ?? TREE_MAX_ROWS, n: r.moreCount })
          : r.moreCount > DIR_BATCH_STEP
            ? t('tree.moreStepBtn', { step: DIR_BATCH_STEP, n: r.moreCount })
            : t('tree.moreBtn', { n: r.moreCount });
      const btn = el('button', 'fs-more-btn', esc(label));
      btn.type = 'button';
      btn.dataset.moreDir = r.moreFor;
      node.append(btn);
      return node;
    }

    node.classList.add(entry.dir ? 'is-dir' : 'is-file');
    if (entry.name.startsWith('.') && entry.name !== '~') node.classList.add('hidden-file');
    if (isCwd) node.classList.add('cwd');
    if (isNew) node.classList.add('enter');

    const collapsible = entry.dir && !isRoot && entry.name !== '.git';
    if (collapsible) {
      node.classList.add('is-collapsible');
      node.tabIndex = 0;
      node.setAttribute('role', 'button');
      node.dataset.dirPath = entry.path;
      node.dataset.collapsed = r.collapsed ? '1' : '0';
      node.setAttribute('aria-expanded', String(!r.collapsed));
    }

    const caret = collapsible
      ? `<span class="fs-caret" aria-hidden="true">${r.collapsed ? '▸' : '▾'}</span>`
      : '<span class="fs-caret spacer" aria-hidden="true"></span>';
    const icon = entry.dir ? (isCwd || !r.collapsed ? ICONS.folderOpen : ICONS.folder) : ICONS.file;
    // 檔名是玩家取的：只看自己的鍵，`mkdir constructor` 才不會讀到 Object 的函式而讓畫面當掉
    const note = noteFor(entry.name);
    const badge = badges[entry.path];
    const collapsedCount =
      collapsible && r.collapsed && typeof r.childCount === 'number' && r.childCount > 0
        ? `<span class="fs-count">${esc(t('tree.count', { n: r.childCount }))}</span>`
        : '';
    const linkHint = r.symlink ? `<span class="fs-link" title="${esc(t('tree.symlinkTitle', { target: r.symlink }))}">→ ${esc(r.symlink)}</span>` : '';

    node.innerHTML =
      caret +
      `<span class="fs-icon">${icon}</span><span class="fs-name">${esc(formatDirLabel(entry.name, entry.dir))}</span>` +
      (note ? `<span class="fs-note">${esc(note)}</span>` : '') +
      collapsedCount +
      linkHint +
      (badge ? `<span class="fs-badge ${badge.cls}" title="${esc(badge.title)}">${esc(badge.text)}</span>` : '') +
      (isCwd ? `<span class="fs-here">${pearlSvg(22)}<span>${esc(t('tree.here'))}</span></span>` : '');
    node.title = entry.path;
    return node;
  }
}

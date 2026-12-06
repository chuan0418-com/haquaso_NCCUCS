/** 可點擊定位的「王國地圖」（100% 離線 SVG＋節點圖）：呈現上層路徑、目前位置、子地點與檔案，點目錄透過終端機執行 cd。 */
import { HOME, dirname, displayPath, isInside } from '../engine/path';
import type { Game } from '../game/game';
import { getLocale, t } from '../i18n/locale';
import { ICONS, pearlSvg } from './art';
import { el, esc } from './dom';
import { noteFor, pickTreeRoot } from './fstree';

const MAX_FILES_SHOWN = 16;
const MAX_SIBLINGS_SHOWN = 6;

function baseName(p: string): string {
  if (p === '/') return '/';
  const idx = p.lastIndexOf('/');
  return idx >= 0 ? p.slice(idx + 1) : p;
}

/** 若路徑含空白或特殊字元，自動以單引號安全包裹供終端機 cd 執行。 */
export function shellQuoteArg(arg: string): string {
  if (/^[A-Za-z0-9_./~-]+$/.test(arg)) return arg;
  return `'${arg.replace(/'/g, `'\\''`)}'`;
}

/** 依目前目錄與目標目錄產生最自然、適合學習的 cd 指令。 */
export function buildCdCommand(fromCwd: string, targetPath: string): string | null {
  if (!targetPath || targetPath === fromCwd) return null;
  if (targetPath === dirname(fromCwd)) return 'cd ..';
  if (dirname(targetPath) === fromCwd) return `cd ${shellQuoteArg(baseName(targetPath))}`;
  if (fromCwd !== '/' && dirname(targetPath) === dirname(fromCwd)) {
    return `cd ../${shellQuoteArg(baseName(targetPath))}`;
  }
  if (targetPath === HOME) return 'cd ~';
  if (isInside(targetPath, HOME)) return `cd ~/${shellQuoteArg(targetPath.slice(HOME.length + 1))}`;
  return `cd ${shellQuoteArg(targetPath)}`;
}

export interface MapDirNode {
  path: string;
  name: string;
  note?: string;
  explored: boolean;
  childCount: number | null;
  symlink?: string;
  cdCmd: string;
}

export interface MapFileNode {
  path: string;
  name: string;
  displayPath: string;
  symlink?: string;
  executable: boolean;
}

export interface KingdomMapModel {
  treeRoot: string;
  current: {
    path: string;
    name: string;
    displayPath: string;
    note?: string;
    fog: boolean;
  };
  ancestors: MapDirNode[];
  childDirs: MapDirNode[];
  siblings: MapDirNode[];
  files: MapFileNode[];
  moreFilesCount: number;
  signature: string;
}

/** 純函式建構王國地圖節點模型與簽章（無 DOM 依賴，嚴格遵守未探索迷霧不暴雷原則）。 */
export function buildKingdomMapModel(game: Game): KingdomMapModel {
  const { fs, cwd } = game.world;
  const treeRoot = pickTreeRoot(cwd, [...(game.level.reveal ?? []), ...(game.level.known ?? []), ...game.revealDirs]);

  const visibleChildren = (dir: string) => {
    const all = fs.children(dir);
    const revealed = game.isRevealed(dir);
    const showHidden = game.showsHidden(dir);
    const shown = all.filter((e) => {
      if (game.isKnown(e.path)) return true;
      if (!revealed) return false;
      return !e.name.startsWith('.') || showHidden;
    });
    const unseen = all.length > shown.length && !revealed;
    return { shown, unseen };
  };

  // 上層祖先鏈（由 treeRoot 往下一路到 dirname(cwd)）
  const ancestorPaths: string[] = [];
  if (cwd !== treeRoot) {
    let p = dirname(cwd);
    while (true) {
      ancestorPaths.unshift(p);
      if (p === treeRoot || p === '/' || !isInside(p, treeRoot)) break;
      p = dirname(p);
    }
  }
  const ancestors: MapDirNode[] = ancestorPaths.map((p) => {
    const rawName = p === HOME && treeRoot === HOME ? '~' : baseName(p);
    return {
      path: p,
      name: rawName,
      note: p === HOME ? undefined : noteFor(baseName(p)),
      explored: game.isRevealed(p),
      childCount: null,
      cdCmd: buildCdCommand(cwd, p) ?? 'cd ..',
    };
  });

  // 目前位置的子目錄與檔案
  const curSub = visibleChildren(cwd);
  const childDirs: MapDirNode[] = curSub.shown
    .filter((e) => e.dir && e.name !== '.git')
    .map((e) => {
      const explored = game.isRevealed(e.path);
      const subCount = explored ? visibleChildren(e.path).shown.length : null;
      return {
        path: e.path,
        name: e.name,
        note: noteFor(e.name),
        explored,
        childCount: subCount,
        symlink: fs.readlink(e.path),
        cdCmd: buildCdCommand(cwd, e.path) ?? `cd ${shellQuoteArg(e.name)}`,
      };
    });

  const allFiles = curSub.shown.filter((e) => !e.dir);
  const files: MapFileNode[] = allFiles.slice(0, MAX_FILES_SHOWN).map((e) => ({
    path: e.path,
    name: e.name,
    displayPath: displayPath(e.path),
    symlink: fs.readlink(e.path),
    executable: fs.isFile(e.path) && fs.can(e.path, 'x'),
  }));
  const moreFilesCount = Math.max(0, allFiles.length - files.length);

  // 同層相鄰目錄（若上層已探索）
  const siblings: MapDirNode[] = [];
  if (cwd !== treeRoot) {
    const parent = dirname(cwd);
    const parentSub = visibleChildren(parent);
    for (const e of parentSub.shown) {
      if (!e.dir || e.path === cwd || e.name === '.git') continue;
      if (siblings.length >= MAX_SIBLINGS_SHOWN) break;
      siblings.push({
        path: e.path,
        name: e.name,
        note: noteFor(e.name),
        explored: game.isRevealed(e.path),
        childCount: null,
        symlink: fs.readlink(e.path),
        cdCmd: buildCdCommand(cwd, e.path) ?? `cd ../${shellQuoteArg(e.name)}`,
      });
    }
  }

  const curName = cwd === HOME ? '~' : baseName(cwd);
  const current = {
    path: cwd,
    name: curName,
    displayPath: displayPath(cwd),
    note: cwd === HOME ? undefined : noteFor(baseName(cwd)),
    fog: curSub.unseen,
  };

  const sigParts: string[] = [
    getLocale(),
    game.level.id,
    treeRoot,
    cwd,
    current.fog ? 'fog1' : 'fog0',
    ancestors.map((a) => `${a.path}:${a.cdCmd}`).join(','),
    childDirs.map((d) => `${d.path}:${d.explored ? '1' : '0'}:${d.childCount ?? '-'}:${d.symlink ?? ''}`).join(','),
    siblings.map((s) => `${s.path}:${s.explored ? '1' : '0'}`).join(','),
    files.map((f) => `${f.path}:${f.executable ? 'x' : ''}:${f.symlink ?? ''}`).join(','),
    String(moreFilesCount),
  ];

  return {
    treeRoot,
    current,
    ancestors,
    childDirs,
    siblings,
    files,
    moreFilesCount,
    signature: sigParts.join('|'),
  };
}

const SVG_CONNECTOR_DOWN = `<svg class="kmap-edge" viewBox="0 0 24 22" width="24" height="22" aria-hidden="true"><path d="M12 0 L12 16 M7 12 L12 18 L17 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

const SVG_BRANCH_FORK = `<svg class="kmap-fork" viewBox="0 0 200 22" preserveAspectRatio="none" aria-hidden="true"><path d="M100 0 L100 11 M24 11 L176 11 M24 11 L24 22 M100 11 L100 22 M176 11 L176 22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`;

export class KingdomMapView {
  readonly root: HTMLElement;
  private readonly stage: HTMLElement;
  private readonly hintBar: HTMLElement;
  private lastSig = '';
  private lastLevelId = '';
  private _renderCount = 0;

  constructor(private readonly onNavigateDir: (cmd: string) => void) {
    this.root = el('div', 'kmap-body');
    this.root.setAttribute('aria-label', t('map.aria'));
    this.stage = el('div', 'kmap-stage');
    this.hintBar = el('div', 'kmap-hint', esc(t('map.fileHintPlaceholder')));
    this.hintBar.setAttribute('role', 'status');
    this.root.append(this.stage, this.hintBar);

    this.stage.addEventListener('click', (e) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;

      const dirBtn = target.closest<HTMLButtonElement>('button.kmap-node[data-cd]');
      if (dirBtn) {
        const cmd = dirBtn.dataset.cd;
        if (cmd) this.onNavigateDir(cmd);
        return;
      }

      const fileBtn = target.closest<HTMLButtonElement>('button.kmap-file[data-file-path]');
      if (fileBtn) {
        const path = fileBtn.dataset.filePath ?? '';
        const name = fileBtn.dataset.fileName ?? '';
        this.hintBar.textContent = t('map.fileHint', { path, name });
        this.hintBar.classList.add('active');
        for (const f of this.stage.querySelectorAll('.kmap-file.selected')) {
          f.classList.remove('selected');
        }
        fileBtn.classList.add('selected');
      }
    });
  }

  get renderCount(): number {
    return this._renderCount;
  }

  render(game: Game): void {
    this.root.setAttribute('aria-label', t('map.aria'));
    if (game.level.id !== this.lastLevelId) {
      this.lastLevelId = game.level.id;
      this.lastSig = '';
      this.hintBar.textContent = t('map.fileHintPlaceholder');
      this.hintBar.classList.remove('active');
    }

    const model = buildKingdomMapModel(game);
    if (model.signature === this.lastSig) return;
    this.lastSig = model.signature;
    this._renderCount++;

    if (!this.hintBar.classList.contains('active')) {
      this.hintBar.textContent = t('map.fileHintPlaceholder');
    }

    const parts: string[] = [];

    // 1. 上層路徑
    if (model.ancestors.length) {
      parts.push(`<div class="kmap-section-label">${esc(t('map.ancestorsLabel'))}</div>`);
      parts.push('<div class="kmap-ancestors">');
      model.ancestors.forEach((a, idx) => {
        const label = a.name === '~' || a.name === '/' ? a.name : `${a.name}/`;
        parts.push(
          `<button type="button" class="kmap-node is-ancestor" data-cd="${esc(a.cdCmd)}" data-path="${esc(a.path)}" title="${esc(t('map.clickToCd', { cmd: a.cdCmd }))}">` +
            `<span class="kmap-node-icon">${ICONS.folder}</span>` +
            `<span class="kmap-node-name">${esc(label)}</span>` +
            (a.note ? `<span class="kmap-node-note">${esc(a.note)}</span>` : '') +
            `<code class="kmap-cd-pill">${esc(a.cdCmd)}</code>` +
            `</button>`,
        );
        if (idx < model.ancestors.length - 1) parts.push(SVG_CONNECTOR_DOWN);
      });
      parts.push('</div>');
      parts.push(SVG_CONNECTOR_DOWN);
    }

    // 2. 目前所在位置
    const hereLabel = model.current.name === '~' || model.current.name === '/' ? model.current.name : `${model.current.name}/`;
    parts.push(
      `<div class="kmap-here" data-cwd="${esc(model.current.path)}">` +
        `<div class="kmap-here-top"><span class="kmap-here-badge">${pearlSvg(20)}<span>${esc(t('map.hereBadge'))}</span></span><code class="kmap-here-path">${esc(model.current.displayPath)}</code></div>` +
        `<div class="kmap-here-main"><span class="kmap-node-icon">${ICONS.folderOpen}</span><b class="kmap-here-name">${esc(hereLabel)}</b>${model.current.note ? `<span class="kmap-node-note">${esc(model.current.note)}</span>` : ''}</div>` +
      `</div>`,
    );

    // 3. 可前往的子地點（含迷霧節點）
    const hasBranch = model.childDirs.length > 0 || model.current.fog;
    if (hasBranch) {
      parts.push(model.childDirs.length + (model.current.fog ? 1 : 0) > 1 ? SVG_BRANCH_FORK : SVG_CONNECTOR_DOWN);
      parts.push(`<div class="kmap-section-label">${esc(t('map.childrenLabel'))}</div>`);
      parts.push('<div class="kmap-children">');
      for (const d of model.childDirs) {
        const subMeta = d.explored
          ? `<span class="kmap-sub-tag">${esc(t('map.subCount', { n: d.childCount ?? 0 }))}</span>`
          : `<span class="kmap-sub-tag is-fog" title="${esc(t('map.unexploredTag'))}">?</span>`;
        parts.push(
          `<button type="button" class="kmap-node is-child${d.explored ? ' is-explored' : ' is-unexplored'}" data-cd="${esc(d.cdCmd)}" data-path="${esc(d.path)}" title="${esc(t('map.clickToCd', { cmd: d.cdCmd }))}">` +
            `<div class="kmap-child-head"><span class="kmap-node-icon">${d.explored ? ICONS.folderOpen : ICONS.folder}</span><span class="kmap-node-name">${esc(d.name)}/</span>${subMeta}</div>` +
            (d.note ? `<div class="kmap-node-note">${esc(d.note)}</div>` : '') +
            (d.symlink ? `<div class="kmap-node-link">→ ${esc(d.symlink)}</div>` : '') +
            `<code class="kmap-cd-pill">${esc(d.cdCmd)}</code>` +
          `</button>`,
        );
      }
      if (model.current.fog) {
        parts.push(
          `<div class="kmap-node is-fog" aria-label="${esc(t('map.fogTitle'))}">` +
            `<div class="kmap-child-head"><span class="kmap-fog-q">?</span><span class="kmap-node-name">${esc(t('map.fogTitle'))}</span></div>` +
            `<div class="kmap-node-note">${esc(t('map.fogDesc'))}</div>` +
          `</div>`,
        );
      }
      parts.push('</div>');
    } else {
      parts.push(`<p class="kmap-empty">${esc(t('map.emptyChildren'))}</p>`);
    }

    // 4. 同層相鄰地點
    if (model.siblings.length) {
      parts.push(`<div class="kmap-section-label">${esc(t('map.siblingsLabel'))}</div>`);
      parts.push('<div class="kmap-siblings">');
      for (const s of model.siblings) {
        parts.push(
          `<button type="button" class="kmap-node is-sibling" data-cd="${esc(s.cdCmd)}" data-path="${esc(s.path)}" title="${esc(t('map.clickToCd', { cmd: s.cdCmd }))}">` +
            `<span class="kmap-node-icon">${ICONS.folder}</span>` +
            `<span class="kmap-node-name">${esc(s.name)}/</span>` +
            (s.explored ? '' : `<span class="kmap-sub-tag is-fog">?</span>`) +
          `</button>`,
        );
      }
      parts.push('</div>');
    }

    // 5. 目前目錄的檔案（點擊顯示路徑提示，不暴雷）
    if (model.files.length) {
      parts.push(`<div class="kmap-section-label">${esc(t('map.filesLabel'))}</div>`);
      parts.push('<div class="kmap-files">');
      for (const f of model.files) {
        parts.push(
          `<button type="button" class="kmap-file${f.executable ? ' is-exec' : ''}" data-file-path="${esc(f.displayPath)}" data-file-name="${esc(f.name)}" title="${esc(f.displayPath)}">` +
            `<span class="kmap-file-icon">${ICONS.file}</span>` +
            `<span class="kmap-file-name">${esc(f.name)}</span>` +
            (f.executable ? `<span class="kmap-file-x">x</span>` : '') +
          `</button>`,
        );
      }
      if (model.moreFilesCount > 0) {
        parts.push(`<span class="kmap-more-files">${esc(t('map.moreFiles', { n: model.moreFilesCount }))}</span>`);
      }
      parts.push('</div>');
    }

    this.stage.innerHTML = parts.join('');
  }
}

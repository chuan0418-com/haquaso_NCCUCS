/** 資料夾樹：把虛擬檔案系統畫成樹狀圖，標出你所在的位置；沒探索過的地方蓋上迷霧。 */
import { HOME } from '../engine/path';
import type { Entry } from '../engine/vfs';
import type { Game } from '../game/game';
import { ICONS, pearlSvg } from './art';
import { el, esc } from './dom';

const NOTES: Record<string, string> = {
  stall: '攤位',
  storage: '倉庫',
  kitchen: '廚房',
  downloads: '下載',
  boxes: '箱子',
  'old-box': '舊箱子',
  logs: '紀錄',
  pos: '收銀機',
  scripts: '腳本',
  recipes: '食譜',
  backup: '備份',
  '.git': 'Git 的資料',
};

interface Row {
  entry: Entry;
  depth: number;
  fog?: boolean;
  last: boolean;
}

export interface TreeBadges {
  [absPath: string]: { text: string; cls: string; title: string } | undefined;
}

export class FsTreeView {
  readonly root: HTMLElement;
  private readonly body: HTMLElement;
  private readonly pathLabel: HTMLElement;
  private prev = new Set<string>();

  constructor() {
    this.root = el('section', 'panel fs-panel');
    this.root.setAttribute('aria-label', '資料夾樹');
    const bar = el('div', 'panel-bar', `<span class="panel-icon">${ICONS.folderOpen}</span><span class="panel-title">資料夾樹</span>`);
    this.pathLabel = el('span', 'fs-path');
    bar.append(this.pathLabel);
    this.body = el('div', 'fs-body');
    this.root.append(bar, this.body);
  }

  render(game: Game, badges: TreeBadges = {}): void {
    const { fs, cwd } = game.world;
    const rows: Row[] = [];
    const visit = (dir: string, depth: number) => {
      const all = fs.children(dir);
      const revealed = game.isRevealed(dir);
      const showHidden = game.showsHidden(dir);
      const shown = all.filter((e) => {
        if (game.isKnown(e.path)) return true;
        if (!revealed) return false;
        return !e.name.startsWith('.') || showHidden;
      });
      const unseen = all.length > shown.length && !revealed;
      shown.forEach((e, i) => {
        rows.push({ entry: e, depth, last: i === shown.length - 1 && !unseen });
        if (e.dir && e.name !== '.git') visit(e.path, depth + 1);
      });
      if (unseen) rows.push({ entry: { name: '', path: dir + '/…', dir: false }, depth, fog: true, last: true });
    };
    visit(HOME, 1);

    const visible = new Set<string>();
    const frag = document.createDocumentFragment();
    frag.append(this.row({ entry: { name: '~', path: HOME, dir: true }, depth: 0, last: true }, cwd === HOME, false, badges));
    for (const r of rows) {
      visible.add(r.entry.path);
      const isNew = this.prev.size > 0 && !this.prev.has(r.entry.path) && !r.fog;
      frag.append(this.row(r, r.entry.path === cwd, isNew, badges));
    }
    this.body.replaceChildren(frag);
    this.prev = visible.size ? visible : new Set([HOME]);
    this.pathLabel.textContent = cwd.replace(HOME, '~');
    const here = this.body.querySelector<HTMLElement>('.fs-row.cwd');
    here?.scrollIntoView({ block: 'nearest' });
  }

  private row(r: Row, isCwd: boolean, isNew: boolean, badges: TreeBadges): HTMLElement {
    const { entry } = r;
    const node = el('div', 'fs-row');
    node.style.setProperty('--depth', String(r.depth));
    if (r.fog) {
      node.classList.add('fog');
      node.innerHTML = `<span class="fs-icon">？</span><span class="fs-name">還沒看過，用 <code>ls</code> 探索</span>`;
      return node;
    }
    node.classList.add(entry.dir ? 'is-dir' : 'is-file');
    if (entry.name.startsWith('.') && entry.name !== '~') node.classList.add('hidden-file');
    if (isCwd) node.classList.add('cwd');
    if (isNew) node.classList.add('enter');
    const icon = entry.dir ? (isCwd ? ICONS.folderOpen : ICONS.folder) : ICONS.file;
    const note = NOTES[entry.name];
    const badge = badges[entry.path];
    node.innerHTML =
      `<span class="fs-icon">${icon}</span><span class="fs-name">${esc(entry.name)}${entry.dir && entry.name !== '~' ? '/' : ''}</span>` +
      (note ? `<span class="fs-note">${esc(note)}</span>` : '') +
      (badge ? `<span class="fs-badge ${badge.cls}" title="${esc(badge.title)}">${esc(badge.text)}</span>` : '') +
      (isCwd ? `<span class="fs-here">${pearlSvg(22)}<span>你在這裡</span></span>` : '');
    node.title = entry.path;
    return node;
  }
}

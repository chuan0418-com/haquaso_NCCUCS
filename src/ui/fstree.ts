/** 資料夾樹：把虛擬檔案系統畫成樹狀圖，標出你所在的位置；沒探索過的地方蓋上迷霧。 */
import { getStatus } from '../engine/git';
import { isIgnored, parseIgnore } from '../engine/ignore';
import { HOME, dirname, isInside, join } from '../engine/path';
import type { World } from '../engine/types';
import type { Entry } from '../engine/vfs';
import type { Game } from '../game/game';
import { ICONS, pearlSvg } from './art';
import { el, esc } from './dom';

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
  '.git': '時之書核心',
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
      if (!out[d]) out[d] = { text: '', cls: 'b-dot', title: '裡面有還沒提交的變動' };
    }
  };
  for (const s of st.staged) {
    if (s.kind === 'new') mark(s.path, { text: 'A', cls: 'b-staged', title: '新檔案，已放進暫存區，等 git commit' });
    else if (s.kind === 'modified') mark(s.path, { text: 'M', cls: 'b-staged', title: '修改已放進暫存區，等 git commit' });
  }
  for (const u of st.unstaged) if (u.kind === 'modified') mark(u.path, { text: 'M', cls: 'b-modified', title: '改過了，還沒 git add' });
  for (const p of st.untracked) {
    if (isIgnored(rules, p)) out[join(g.root, p)] = { text: '忽略', cls: 'b-ignored', title: '被 .gitignore 忽略，Git 不會追蹤它' };
    else mark(p, { text: 'U', cls: 'b-untracked', title: '新檔案，Git 還沒開始追蹤（untracked）' });
  }
  for (const p of st.conflicts) mark(p, { text: '衝突', cls: 'b-conflict', title: '有衝突：打開檔案解決後再 git add' });
  return out;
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
    const treeRoot = isInside(cwd, HOME)
      ? HOME
      : isInside(cwd, '/opt/staracademy')
        ? '/opt/staracademy'
        : isInside(cwd, '/srv/whitetower')
          ? '/srv/whitetower'
          : isInside(cwd, '/mnt/echomine')
            ? '/mnt/echomine'
            : '/';
    const rootLabel = treeRoot === HOME ? '~' : treeRoot;
    visit(treeRoot, 1);

    // chmod +x 過的檔案標上 x（Git 標記優先）
    badges = { ...badges };
    for (const r of rows) {
      if (!r.fog && !r.entry.dir && !badges[r.entry.path] && fs.isFile(r.entry.path) && fs.can(r.entry.path, 'x')) {
        badges[r.entry.path] = { text: 'x', cls: 'b-exec', title: '可以執行（有執行權限 x），用 ./檔名 執行' };
      }
    }

    const visible = new Set<string>();
    const frag = document.createDocumentFragment();
    frag.append(this.row({ entry: { name: rootLabel, path: treeRoot, dir: true }, depth: 0, last: true }, cwd === treeRoot, false, badges));
    for (const r of rows) {
      visible.add(r.entry.path);
      const isNew = this.prev.size > 0 && !this.prev.has(r.entry.path) && !r.fog;
      frag.append(this.row(r, r.entry.path === cwd, isNew, badges));
    }
    this.body.replaceChildren(frag);
    this.prev = visible.size ? visible : new Set([treeRoot]);
    this.pathLabel.textContent = isInside(cwd, HOME) ? cwd.replace(HOME, '~') : cwd;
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

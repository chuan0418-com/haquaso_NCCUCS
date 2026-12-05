/** VS Code 式自由版面（桌機寬度才啟用）：
 *  - 按住面板標題列或分頁拖曳：放到別的群組上下左右＝切出新群組；放中間或分頁列＝合併成分頁。
 *  - 拖到整個版面的最外圈＝停靠到整個版面那一側（例如最下方橫跨全寬）。
 *  - 分隔線拖拉調整長寬（方向鍵微調、雙擊平分）；雙擊標題列／分頁＝最大化，再雙擊還原。
 *  - 版面存在 localStorage；平板／手機（≤1100px）維持原本固定版面。 */
import { load, save } from '../game/storage';
import { getLocale, t } from '../i18n/locale';
import { el, esc } from './dom';
import {
  defaultLayout,
  dockToRoot,
  findGroup,
  isValidLayout,
  movePanel,
  pushSizes,
  rootEdgeAt,
  setActive,
  zoneAt,
  type DockNode,
  type DropZone,
  type Edge,
  type GroupNode,
  type PanelId,
  type SplitNode,
} from './dock-tree';
import './dock.css';

const STORE_KEY = 'dockLayout.v2';
const MEDIA = 'not all and (max-width: 1100px)';
const MIN_PX = 120;
const DRAG_START_PX = 5;
const ROOT_SHARE = 0.3;

/** 介面文字（繁中／EN）：面板名稱沿用 i18n 既有的 key，其餘是本模組專用字串 */
const TEXT = {
  'zh-TW': {
    mission: '劇情與冒險筆記',
    tabTip: '點一下切換；拖曳可移動或分割；雙擊最大化',
    sash: '拖拉調整面板大小（方向鍵微調，雙擊平分）',
    merge: '加入成為分頁',
    left: '停靠到最左側',
    right: '停靠到最右側',
    top: '停靠到最上方',
    bottom: '停靠到最下方',
  },
  en: {
    mission: 'Story & Notes',
    tabTip: 'Click to switch; drag to move or split; double-click to maximize',
    sash: 'Drag to resize (arrow keys to nudge, double-click to split evenly)',
    merge: 'Add as tab',
    left: 'Dock to far left',
    right: 'Dock to far right',
    top: 'Dock to top',
    bottom: 'Dock to bottom',
  },
} as const;

const tx = (key: keyof (typeof TEXT)['en']): string => TEXT[getLocale() === 'en' ? 'en' : 'zh-TW'][key];

function title(id: PanelId): string {
  if (id === 'mission') return tx('mission');
  return t(id === 'term' ? 'panel.terminal' : id === 'tree' ? 'panel.tree' : id === 'vars' ? 'panel.vars' : 'panel.graph');
}

type DropTarget =
  | { kind: 'root'; edge: Edge }
  | { kind: 'group'; panel: PanelId; zone: DropZone }
  | { kind: 'tab'; panel: PanelId; index: number };

type Part = { elem: HTMLElement; index: number };

/** 依「看得到的」子節點重新換算 flex-grow。
 *  直接拿 sizes 當 flex-grow 的話，有面板隱藏時看得到的比例加起來 < 1，
 *  瀏覽器只會分出那一部分空間，其餘就變成空白。 */
function setFlex(node: SplitNode, parts: Part[]): void {
  const total = parts.reduce((sum, p) => sum + node.sizes[p.index], 0) || 1;
  for (const p of parts) p.elem.style.flex = `${(node.sizes[p.index] / total) * 1000} 1 0`;
}

/** 把量到的像素大小寫回比例（隱藏的子節點比例不動） */
function applyPx(node: SplitNode, parts: Part[], px: number[]): void {
  const totalPx = px.reduce((a, b) => a + b, 0);
  if (totalPx <= 0) return;
  const totalSize = parts.reduce((sum, p) => sum + node.sizes[p.index], 0);
  parts.forEach((p, k) => (node.sizes[p.index] = Math.max((totalSize * px[k]) / totalPx, 1e-4)));
  setFlex(node, parts);
}

export class DockLayout {
  private layout: DockNode;
  private active = false;
  private maximized: PanelId | null = null;
  private visibleSig = '';
  private readonly root = el('div', 'dock-root');
  private readonly indicator = el('div', 'dock-indicator');
  private readonly media: MediaQueryList | null;
  /** 面板被收進背景分頁時會離開 DOM，捲動位置先記在這裡 */
  private readonly scrollMemo = new WeakMap<Element, [number, number]>();
  private drag: { src: PanelId; ghost: HTMLElement; target: DropTarget | null } | null = null;

  constructor(
    private readonly stage: HTMLElement,
    private readonly panels: Record<PanelId, HTMLElement>,
    private readonly isVisible: (id: PanelId) => boolean,
    /** 停用時把面板放回原本的固定版面 */
    private readonly restore: () => void,
  ) {
    const saved = load<unknown>(STORE_KEY, null);
    this.layout = isValidLayout(saved) ? saved : defaultLayout();
    this.media = typeof window.matchMedia === 'function' ? window.matchMedia(MEDIA) : null;
    this.media?.addEventListener('change', () => this.sync());
    // 切換語系時（setLocale 會改 <html lang>）重畫分頁與標題文字
    new MutationObserver(() => {
      if (this.active) this.render();
    }).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
    this.sync();
  }

  /** 面板顯示與否可能改變（換路線、換關卡）時呼叫；真的有變才重畫，避免終端機失焦 */
  refresh(): void {
    if (!this.active) return;
    if (this.signature() !== this.visibleSig) this.render();
  }

  /** 切換語系時強制重畫分頁標題與工具提示 */
  refreshLocale(): void {
    if (this.active) this.render();
  }

  reset(): void {
    this.layout = defaultLayout();
    this.maximized = null;
    save(STORE_KEY, this.layout);
    if (this.active) this.render();
  }

  private signature(): string {
    return (Object.keys(this.panels) as PanelId[]).filter((id) => this.isVisible(id)).join(',');
  }

  private sync(): void {
    const want = this.media?.matches ?? false;
    if (want === this.active) return;
    this.active = want;
    this.stage.classList.toggle('docked', want);
    if (want) this.render();
    else {
      this.cancelDrag();
      this.restore();
    }
  }

  private commit(next: DockNode): void {
    this.layout = next;
    save(STORE_KEY, this.layout);
    this.render();
  }

  // ───────────── 畫面 ─────────────

  private render(): void {
    this.visibleSig = this.signature();
    for (const n of this.stage.querySelectorAll('*')) if (n.scrollTop || n.scrollLeft || this.scrollMemo.has(n)) this.scrollMemo.set(n, [n.scrollTop, n.scrollLeft]);
    const focused = document.activeElement instanceof HTMLElement ? document.activeElement : null;

    const maxGroup = this.maximized ? findGroup(this.layout, this.maximized) : null;
    if (this.maximized && (!maxGroup || !this.visiblePanels(maxGroup).length)) this.maximized = null;
    const tree = maxGroup && this.maximized ? this.renderGroup(maxGroup) : this.renderNode(this.layout);
    if (tree) tree.style.flex = '1 1 0';
    this.root.classList.toggle('is-max', !!this.maximized);
    this.root.replaceChildren(...(tree ? [tree] : []), this.indicator);
    if (this.root.parentElement !== this.stage || this.stage.childElementCount !== 1) this.stage.replaceChildren(this.root);

    for (const n of this.stage.querySelectorAll('*')) {
      const memo = this.scrollMemo.get(n);
      if (memo) [n.scrollTop, n.scrollLeft] = memo;
    }
    if (focused?.isConnected && focused !== document.activeElement && this.stage.contains(focused)) focused.focus({ preventScroll: true });
  }

  private visiblePanels(g: GroupNode): PanelId[] {
    return g.panels.filter((p) => this.isVisible(p));
  }

  private renderNode(node: DockNode): HTMLElement | null {
    if (node.type === 'group') return this.renderGroup(node);
    const parts: Part[] = [];
    node.children.forEach((c, index) => {
      const elem = this.renderNode(c);
      if (elem) parts.push({ elem, index });
    });
    if (!parts.length) return null;
    if (parts.length === 1) return parts[0].elem;
    const box = el('div', `dock-split dock-${node.dir}`);
    setFlex(node, parts);
    parts.forEach((p, i) => {
      if (i > 0) box.append(this.gutter(node, parts, i));
      box.append(p.elem);
    });
    return box;
  }

  private renderGroup(g: GroupNode): HTMLElement | null {
    const vis = this.visiblePanels(g);
    if (!vis.length) return null;
    const shown = vis.includes(g.active) ? g.active : vis[0];
    const box = el('div', 'dock-group');
    box.dataset.panel = shown;
    if (this.maximized) box.classList.add('is-max');

    if (vis.length > 1) {
      const tabs = el('div', 'dock-tabs');
      tabs.setAttribute('role', 'tablist');
      for (const id of vis) {
        const tab = el('button', 'dock-tab', `<span>${esc(title(id))}</span>`);
        tab.type = 'button';
        tab.dataset.panel = id;
        tab.setAttribute('role', 'tab');
        tab.setAttribute('aria-selected', String(id === shown));
        tab.title = tx('tabTip');
        if (id === shown) tab.classList.add('on');
        tab.addEventListener('click', () => {
          if (id !== shown) this.commit(setActive(this.layout, id));
        });
        tabs.append(tab);
      }
      box.append(tabs);
    } else if (shown === 'mission') {
      // 劇情面板沒有自己的標題列，補一條可拖曳的
      box.append(el('div', 'dock-bar panel-bar', `<span class="dock-grip" aria-hidden="true">⠿</span><span class="panel-title">${title('mission')}</span>`));
    }
    const body = el('div', 'dock-body');
    body.append(this.panels[shown]);
    box.append(body);
    box.addEventListener('pointerdown', (ev) => this.onPointerDown(ev, box, shown));
    box.addEventListener('dblclick', (ev) => this.onDoubleClick(ev, shown));
    return box;
  }

  /** 拖曳把手：分頁、或群組最上面那條標題列（不含裡面的按鈕） */
  private handleFor(target: HTMLElement, box: HTMLElement, shown: PanelId): PanelId | null {
    const tab = target.closest<HTMLElement>('.dock-tab');
    if (tab && box.contains(tab)) return tab.dataset.panel as PanelId;
    const bar = target.closest('.panel-bar');
    if (!bar || bar.closest('.dock-group') !== box) return null;
    if (target.closest('button, a, input, select, textarea, summary, [contenteditable]')) return null;
    return shown;
  }

  private onDoubleClick(ev: MouseEvent, shown: PanelId): void {
    const box = ev.currentTarget as HTMLElement;
    const id = this.handleFor(ev.target as HTMLElement, box, shown);
    if (!id) return;
    ev.preventDefault();
    this.maximized = this.maximized ? null : id;
    this.render();
  }

  // ───────────── 分隔線：調整長寬 ─────────────

  /** 分隔線 i 夾在 parts[i-1] 和 parts[i] 之間。像 VS Code：一邊縮到最小時，繼續推下一塊。 */
  private gutter(node: SplitNode, parts: Part[], i: number): HTMLElement {
    const horizontal = node.dir === 'row';
    const g = el('div', 'dock-gutter');
    g.tabIndex = 0;
    g.setAttribute('role', 'separator');
    g.setAttribute('aria-orientation', horizontal ? 'vertical' : 'horizontal');
    g.setAttribute('aria-label', tx('sash'));
    const measure = (): number[] =>
      parts.map((p) => {
        const r = p.elem.getBoundingClientRect();
        return horizontal ? r.width : r.height;
      });
    g.addEventListener('pointerdown', (ev) => {
      if (ev.button !== 0) return;
      ev.preventDefault();
      ev.stopPropagation();
      g.setPointerCapture(ev.pointerId);
      // 一律從「按下時」的位置與各塊大小算，夾到最小值後滑鼠回頭也不會漂移
      const origin = horizontal ? ev.clientX : ev.clientY;
      const start = measure();
      document.body.classList.add(horizontal ? 'dock-resizing-x' : 'dock-resizing-y');
      g.classList.add('on');
      const move = (e: PointerEvent): void => {
        if (e.pointerId !== ev.pointerId) return;
        applyPx(node, parts, pushSizes(start, i, MIN_PX, (horizontal ? e.clientX : e.clientY) - origin));
      };
      const up = (): void => {
        g.removeEventListener('pointermove', move);
        g.removeEventListener('pointerup', up);
        g.removeEventListener('pointercancel', up);
        g.removeEventListener('lostpointercapture', up);
        document.body.classList.remove('dock-resizing-x', 'dock-resizing-y');
        g.classList.remove('on');
        save(STORE_KEY, this.layout);
      };
      g.addEventListener('pointermove', move);
      g.addEventListener('pointerup', up);
      g.addEventListener('pointercancel', up);
      g.addEventListener('lostpointercapture', up);
    });
    g.addEventListener('keydown', (ev) => {
      const back = horizontal ? 'ArrowLeft' : 'ArrowUp';
      const fwd = horizontal ? 'ArrowRight' : 'ArrowDown';
      if (ev.key !== back && ev.key !== fwd) return;
      ev.preventDefault();
      applyPx(node, parts, pushSizes(measure(), i, MIN_PX, ev.key === fwd ? 24 : -24));
      save(STORE_KEY, this.layout);
    });
    g.addEventListener('dblclick', (ev) => {
      ev.stopPropagation();
      const a = parts[i - 1].index;
      const b = parts[i].index;
      const avg = (node.sizes[a] + node.sizes[b]) / 2;
      node.sizes[a] = avg;
      node.sizes[b] = avg;
      setFlex(node, parts);
      save(STORE_KEY, this.layout);
    });
    return g;
  }

  // ───────────── 拖曳面板 ─────────────

  private onPointerDown(ev: PointerEvent, box: HTMLElement, shown: PanelId): void {
    if (ev.button !== 0 || this.drag) return;
    const id = this.handleFor(ev.target as HTMLElement, box, shown);
    if (!id) return;
    const startX = ev.clientX;
    const startY = ev.clientY;
    const pid = ev.pointerId;
    let started = false;

    const move = (e: PointerEvent): void => {
      if (e.pointerId !== pid) return;
      if (!started) {
        if (Math.hypot(e.clientX - startX, e.clientY - startY) < DRAG_START_PX) return;
        started = true;
        this.startDrag(id);
      }
      e.preventDefault();
      this.updateDrag(e.clientX, e.clientY);
    };
    const end = (e: PointerEvent): void => {
      if (e.pointerId !== pid) return;
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', end);
      window.removeEventListener('pointercancel', end);
      window.removeEventListener('keydown', onKey, true);
      if (started) this.finishDrag(e.type === 'pointerup');
    };
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape' && this.drag) {
        e.preventDefault();
        e.stopPropagation();
        this.cancelDrag();
      }
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
    window.addEventListener('keydown', onKey, true);
  }

  private startDrag(src: PanelId): void {
    if (this.maximized) {
      this.maximized = null;
      this.render();
    }
    const ghost = el('div', 'dock-ghost', `<span class="dock-grip" aria-hidden="true">⠿</span>${esc(title(src))}`);
    document.body.append(ghost);
    document.body.classList.add('dock-dragging');
    this.root.querySelector(`.dock-tab[data-panel="${src}"]`)?.classList.add('dock-src');
    this.root.querySelector(`.dock-group[data-panel="${src}"]`)?.classList.add('dock-src');
    this.drag = { src, ghost, target: null };
  }

  /** 依滑鼠位置找放置目標：版面外圈 → 分頁列 → 所在（或最近）的群組。沒有死角。 */
  private hitTest(x: number, y: number, src: PanelId): DropTarget | null {
    const stageRect = this.stage.getBoundingClientRect();
    if (x < stageRect.left || x > stageRect.right || y < stageRect.top || y > stageRect.bottom) return null;
    const rootRect = this.root.getBoundingClientRect();
    const groups = [...this.root.querySelectorAll<HTMLElement>('.dock-group')];
    if (groups.length > 1 || this.groupSize(src) > 1) {
      const edge = rootEdgeAt(x - rootRect.left, y - rootRect.top, rootRect.width, rootRect.height);
      if (edge) return { kind: 'root', edge };
    }

    for (const tabs of this.root.querySelectorAll<HTMLElement>('.dock-tabs')) {
      const r = tabs.getBoundingClientRect();
      if (x < r.left || x > r.right || y < r.top || y > r.bottom) continue;
      const list = [...tabs.querySelectorAll<HTMLElement>('.dock-tab')];
      let index = list.length;
      list.forEach((t, i) => {
        const tr = t.getBoundingClientRect();
        if (index === list.length && x < tr.left + tr.width / 2) index = i;
      });
      return { kind: 'tab', panel: list[0].dataset.panel as PanelId, index };
    }

    let best: HTMLElement | null = null;
    let bestDist = Infinity;
    for (const g of groups) {
      const r = g.getBoundingClientRect();
      const dx = Math.max(r.left - x, 0, x - r.right);
      const dy = Math.max(r.top - y, 0, y - r.bottom);
      const dist = Math.hypot(dx, dy);
      if (dist < bestDist) {
        bestDist = dist;
        best = g;
      }
    }
    if (!best) return null;
    const r = best.getBoundingClientRect();
    const zone = zoneAt(Math.min(Math.max(x - r.left, 0), r.width), Math.min(Math.max(y - r.top, 0), r.height), r.width, r.height);
    return { kind: 'group', panel: best.dataset.panel as PanelId, zone };
  }

  private groupSize(id: PanelId): number {
    const g = findGroup(this.layout, id);
    return g ? this.visiblePanels(g).length : 0;
  }

  /** 放下去會不會真的改變版面（不會的話不顯示預覽） */
  private wouldChange(t: DropTarget, src: PanelId): boolean {
    const g = findGroup(this.layout, src);
    if (t.kind === 'root') return true;
    const sameGroup = g === findGroup(this.layout, t.panel);
    if (!sameGroup) return true;
    if (t.kind === 'tab') return true;
    return t.zone !== 'center' && this.groupSize(src) > 1;
  }

  private updateDrag(x: number, y: number): void {
    const d = this.drag;
    if (!d) return;
    d.ghost.style.transform = `translate(${x + 14}px, ${y + 12}px)`;
    const t = this.hitTest(x, y, d.src);
    d.target = t && this.wouldChange(t, d.src) ? t : null;
    if (!d.target) {
      this.indicator.classList.remove('on');
      return;
    }
    const base = this.root.getBoundingClientRect();
    let rect: { left: number; top: number; width: number; height: number };
    let label = '';
    let kind = 'area';
    if (d.target.kind === 'root') {
      const e = d.target.edge;
      const w = base.width;
      const h = base.height;
      rect =
        e === 'left'
          ? { left: 0, top: 0, width: w * ROOT_SHARE, height: h }
          : e === 'right'
            ? { left: w * (1 - ROOT_SHARE), top: 0, width: w * ROOT_SHARE, height: h }
            : e === 'top'
              ? { left: 0, top: 0, width: w, height: h * ROOT_SHARE }
              : { left: 0, top: h * (1 - ROOT_SHARE), width: w, height: h * ROOT_SHARE };
      label = tx(e);
    } else if (d.target.kind === 'tab') {
      kind = 'line';
      const tabsEl = this.root.querySelector<HTMLElement>(`.dock-tab[data-panel="${d.target.panel}"]`)!.parentElement!;
      const list = [...tabsEl.querySelectorAll<HTMLElement>('.dock-tab')];
      const tr = tabsEl.getBoundingClientRect();
      const ref = list[d.target.index];
      const xLine = ref ? ref.getBoundingClientRect().left : list[list.length - 1].getBoundingClientRect().right;
      rect = { left: xLine - base.left - 1, top: tr.top - base.top + 4, width: 3, height: tr.height - 8 };
    } else {
      const g = this.root.querySelector<HTMLElement>(`.dock-group[data-panel="${d.target.panel}"]`)!;
      const r = g.getBoundingClientRect();
      rect = { left: r.left - base.left, top: r.top - base.top, width: r.width, height: r.height };
      const z = d.target.zone;
      if (z === 'left' || z === 'right') rect.width /= 2;
      if (z === 'right') rect.left += rect.width;
      if (z === 'top' || z === 'bottom') rect.height /= 2;
      if (z === 'bottom') rect.top += rect.height;
      label = z === 'center' ? tx('merge') : '';
    }
    Object.assign(this.indicator.style, { left: `${rect.left}px`, top: `${rect.top}px`, width: `${rect.width}px`, height: `${rect.height}px` });
    this.indicator.dataset.kind = kind;
    this.indicator.textContent = label;
    this.indicator.classList.add('on');
  }

  private finishDrag(doCommit: boolean): void {
    const d = this.drag;
    if (!d) return;
    this.cancelDrag();
    const t = d.target;
    if (!doCommit || !t) return;
    if (t.kind === 'root') this.commit(dockToRoot(this.layout, d.src, t.edge, ROOT_SHARE));
    else if (t.kind === 'tab') this.commit(movePanel(this.layout, d.src, t.panel, 'center', this.tabIndexInModel(t.panel, t.index)));
    else this.commit(movePanel(this.layout, d.src, t.panel, t.zone));
  }

  /** 分頁列只畫「看得到」的分頁；換算成群組實際陣列裡的插入位置 */
  private tabIndexInModel(panel: PanelId, visIndex: number): number {
    const g = findGroup(this.layout, panel);
    if (!g) return visIndex;
    const vis = this.visiblePanels(g);
    const ref = vis[visIndex];
    return ref ? g.panels.indexOf(ref) : g.panels.length;
  }

  private cancelDrag(): void {
    if (!this.drag) return;
    this.drag.ghost.remove();
    this.drag = null;
    document.body.classList.remove('dock-dragging');
    this.indicator.classList.remove('on');
    for (const n of this.root.querySelectorAll('.dock-src')) n.classList.remove('dock-src');
  }
}

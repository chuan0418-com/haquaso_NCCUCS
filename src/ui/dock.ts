/** VS Code 式自由版面（桌機寬度才啟用）：
 *  - 按住面板標題列拖曳，放到別的面板上下左右邊緣＝停靠到那一側；放中間＝兩個面板互換。
 *  - 面板之間的分隔線可拖拉調整長寬（也可用方向鍵；雙擊恢復平均）。
 *  - 版面存在 localStorage；平板／手機（≤1100px）維持原本固定版面。 */
import { load, save } from '../game/storage';
import { el } from './dom';
import { defaultLayout, isValidLayout, movePanel, zoneAt, type DockNode, type DropZone, type PanelId } from './dock-tree';

const STORE_KEY = 'dockLayout';
const MEDIA = 'not all and (max-width: 1100px)';
const MIN_PX = 140;
const DRAG_START_PX = 6;

const TITLES: Record<PanelId, string> = {
  mission: '劇情與冒險筆記',
  term: '終端機',
  tree: '資料夾樹',
  vars: '變數盒子',
  graph: '分支圖',
};

export class DockLayout {
  private layout: DockNode;
  private active = false;
  private readonly root = el('div', 'dock-root');
  private readonly indicator = el('div', 'dock-indicator');
  private readonly media: MediaQueryList | null;
  private drag: { src: PanelId; ghost: HTMLElement; target: PanelId | null; zone: DropZone } | null = null;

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
    this.sync();
  }

  /** 面板顯示與否改變（換路線、換關卡）時重畫 */
  refresh(): void {
    if (this.active) this.render();
  }

  reset(): void {
    this.layout = defaultLayout();
    save(STORE_KEY, this.layout);
    this.refresh();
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

  private persist(): void {
    save(STORE_KEY, this.layout);
  }

  // ───────────── 畫面 ─────────────

  private render(): void {
    // 把面板搬來搬去會讓捲動位置歸零，先記下來再還原
    const scrolls: Array<[Element, number, number]> = [];
    for (const n of this.stage.querySelectorAll('*')) {
      if (n.scrollTop || n.scrollLeft) scrolls.push([n, n.scrollTop, n.scrollLeft]);
    }
    const tree = this.renderNode(this.layout);
    this.root.replaceChildren(...(tree ? [tree] : []), this.indicator);
    if (tree) tree.style.flex = '1 1 0';
    if (this.root.parentElement !== this.stage || this.stage.childElementCount !== 1) this.stage.replaceChildren(this.root);
    for (const [n, top, left] of scrolls) {
      n.scrollTop = top;
      n.scrollLeft = left;
    }
  }

  private renderNode(node: DockNode): HTMLElement | null {
    if (node.type === 'leaf') return this.isVisible(node.id) ? this.renderLeaf(node.id) : null;
    const parts: Array<{ elem: HTMLElement; index: number }> = [];
    node.children.forEach((c, index) => {
      const elem = this.renderNode(c);
      if (elem) parts.push({ elem, index });
    });
    if (!parts.length) return null;
    if (parts.length === 1) return parts[0].elem;
    const box = el('div', `dock-split dock-${node.dir}`);
    parts.forEach((p, i) => {
      p.elem.style.flex = `${node.sizes[p.index]} 1 0`;
      if (i > 0) box.append(this.gutter(node, parts[i - 1], p));
      box.append(p.elem);
    });
    return box;
  }

  private renderLeaf(id: PanelId): HTMLElement {
    const wrap = el('div', 'dock-leaf');
    wrap.dataset.panel = id;
    // 劇情面板沒有自己的標題列，補一條可拖曳的
    if (id === 'mission') wrap.append(el('div', 'dock-bar panel-bar', `<span class="dock-grip" aria-hidden="true">⠿</span><span class="panel-title">${TITLES.mission}</span>`));
    wrap.append(this.panels[id]);
    wrap.addEventListener('pointerdown', (ev) => this.onPointerDown(ev, id));
    return wrap;
  }

  // ───────────── 分隔線：調整長寬 ─────────────

  private gutter(node: Extract<DockNode, { type: 'split' }>, a: { elem: HTMLElement; index: number }, b: { elem: HTMLElement; index: number }): HTMLElement {
    const horizontal = node.dir === 'row';
    const g = el('div', 'dock-gutter');
    g.tabIndex = 0;
    g.setAttribute('role', 'separator');
    g.setAttribute('aria-orientation', horizontal ? 'vertical' : 'horizontal');
    g.setAttribute('aria-label', '拖拉調整面板大小（方向鍵微調，雙擊平分）');
    const apply = (): void => {
      a.elem.style.flex = `${node.sizes[a.index]} 1 0`;
      b.elem.style.flex = `${node.sizes[b.index]} 1 0`;
    };
    const resize = (deltaPx: number): void => {
      const ra = a.elem.getBoundingClientRect();
      const rb = b.elem.getBoundingClientRect();
      const pa = horizontal ? ra.width : ra.height;
      const pb = horizontal ? rb.width : rb.height;
      const totalPx = pa + pb;
      if (totalPx <= 0) return;
      const min = Math.min(MIN_PX, totalPx / 2);
      const nextA = Math.max(min, Math.min(totalPx - min, pa + deltaPx));
      const totalSize = node.sizes[a.index] + node.sizes[b.index];
      node.sizes[a.index] = (totalSize * nextA) / totalPx;
      node.sizes[b.index] = totalSize - node.sizes[a.index];
      apply();
    };
    g.addEventListener('pointerdown', (ev) => {
      if (ev.button !== 0) return;
      ev.preventDefault();
      ev.stopPropagation();
      g.setPointerCapture(ev.pointerId);
      let last = horizontal ? ev.clientX : ev.clientY;
      document.body.classList.add(horizontal ? 'dock-resizing-x' : 'dock-resizing-y');
      g.classList.add('on');
      const move = (e: PointerEvent): void => {
        const cur = horizontal ? e.clientX : e.clientY;
        resize(cur - last);
        last = cur;
      };
      const up = (): void => {
        g.removeEventListener('pointermove', move);
        g.removeEventListener('pointerup', up);
        g.removeEventListener('pointercancel', up);
        document.body.classList.remove('dock-resizing-x', 'dock-resizing-y');
        g.classList.remove('on');
        this.persist();
      };
      g.addEventListener('pointermove', move);
      g.addEventListener('pointerup', up);
      g.addEventListener('pointercancel', up);
    });
    g.addEventListener('keydown', (ev) => {
      const back = horizontal ? 'ArrowLeft' : 'ArrowUp';
      const fwd = horizontal ? 'ArrowRight' : 'ArrowDown';
      if (ev.key !== back && ev.key !== fwd) return;
      ev.preventDefault();
      resize(ev.key === fwd ? 24 : -24);
      this.persist();
    });
    g.addEventListener('dblclick', () => {
      const avg = (node.sizes[a.index] + node.sizes[b.index]) / 2;
      node.sizes[a.index] = avg;
      node.sizes[b.index] = avg;
      apply();
      this.persist();
    });
    return g;
  }

  // ───────────── 拖曳面板：換位置 ─────────────

  private onPointerDown(ev: PointerEvent, id: PanelId): void {
    if (ev.button !== 0 || this.drag) return;
    const t = ev.target as HTMLElement;
    const bar = t.closest('.panel-bar');
    if (!bar || !bar.closest('.dock-leaf') || bar.closest('.dock-leaf') !== ev.currentTarget) return;
    if (t.closest('button, a, input, select, textarea, summary, [contenteditable]')) return;
    const startX = ev.clientX;
    const startY = ev.clientY;
    const pid = ev.pointerId;
    const barEl = bar as HTMLElement;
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
      window.removeEventListener('keydown', esc, true);
      if (started) this.finishDrag(e.type === 'pointerup');
    };
    const esc = (e: KeyboardEvent): void => {
      if (e.key === 'Escape' && this.drag) {
        e.preventDefault();
        e.stopPropagation();
        this.cancelDrag();
      }
    };
    barEl.style.touchAction = 'none';
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
    window.addEventListener('keydown', esc, true);
  }

  private startDrag(src: PanelId): void {
    const ghost = el('div', 'dock-ghost', `<span class="dock-grip" aria-hidden="true">⠿</span>${TITLES[src]}`);
    document.body.append(ghost);
    document.body.classList.add('dock-dragging');
    this.root.querySelector(`.dock-leaf[data-panel="${src}"]`)?.classList.add('dock-src');
    this.drag = { src, ghost, target: null, zone: 'center' };
  }

  private updateDrag(x: number, y: number): void {
    const d = this.drag;
    if (!d) return;
    d.ghost.style.transform = `translate(${x + 14}px, ${y + 12}px)`;
    const leafEl = document.elementFromPoint(x, y)?.closest<HTMLElement>('.dock-leaf');
    const target = (leafEl?.dataset.panel as PanelId | undefined) ?? null;
    if (!leafEl || !target || target === d.src || !this.root.contains(leafEl)) {
      d.target = null;
      this.indicator.classList.remove('on');
      return;
    }
    const r = leafEl.getBoundingClientRect();
    const zone = zoneAt((x - r.left) / r.width, (y - r.top) / r.height);
    d.target = target;
    d.zone = zone;
    const base = this.root.getBoundingClientRect();
    let left = r.left - base.left;
    let top = r.top - base.top;
    let w = r.width;
    let h = r.height;
    if (zone === 'left') w /= 2;
    if (zone === 'right') {
      left += w / 2;
      w /= 2;
    }
    if (zone === 'top') h /= 2;
    if (zone === 'bottom') {
      top += h / 2;
      h /= 2;
    }
    Object.assign(this.indicator.style, { left: `${left}px`, top: `${top}px`, width: `${w}px`, height: `${h}px` });
    this.indicator.dataset.zone = zone;
    this.indicator.textContent = zone === 'center' ? `與「${TITLES[target]}」互換` : '';
    this.indicator.classList.add('on');
  }

  private finishDrag(commit: boolean): void {
    const d = this.drag;
    if (!d) return;
    this.cancelDrag();
    if (commit && d.target) {
      this.layout = movePanel(this.layout, d.src, d.target, d.zone);
      this.persist();
      this.render();
    }
  }

  private cancelDrag(): void {
    if (!this.drag) return;
    this.drag.ghost.remove();
    this.drag = null;
    document.body.classList.remove('dock-dragging');
    this.indicator.classList.remove('on');
    this.root.querySelector('.dock-src')?.classList.remove('dock-src');
  }
}

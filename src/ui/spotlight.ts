/**
 * 聚光燈：一塊透明框＋超大 box-shadow，把四周壓暗，只照亮目標。序章與關卡導覽共用。
 * 沒有目標時洞縮成畫面中央一點（整片暗）；換目標時洞會滑過去；跟著捲動、縮放、目標大小變化重新對位。
 * 不擋點擊（pointer-events: none），照到的按鈕、終端機都能直接操作。
 */
import { el } from './dom';
import './spotlight.css';

export interface Box {
  top: number;
  left: number;
  width: number;
  height: number;
}

/**
 * 洞的位置：目標外擴 pad，再裁進畫面（留 margin）。沒有目標、或目標沒有大小（被收起的分頁）就縮成中央一點。
 * 目標比畫面大時，洞只開在看得到的那一段。
 */
export function spotBox(target: Box | null, vw: number, vh: number, pad = 8, margin = 4): Box {
  if (!target || (target.width === 0 && target.height === 0)) return { top: vh / 2, left: vw / 2, width: 0, height: 0 };
  const top = Math.max(margin, target.top - pad);
  const left = Math.max(margin, target.left - pad);
  const bottom = Math.min(vh - margin, target.top + target.height + pad);
  const right = Math.min(vw - margin, target.left + target.width + pad);
  return { top, left, width: Math.max(0, right - left), height: Math.max(0, bottom - top) };
}

/** 把目標裁到每一層捲動容器看得到的範圍內（目標比面板長時，洞不會跑出面板外）。完全看不到時大小為 0。 */
export function clipBox(box: Box, clips: Box[]): Box {
  let top = box.top;
  let left = box.left;
  let bottom = box.top + box.height;
  let right = box.left + box.width;
  for (const c of clips) {
    top = Math.max(top, c.top);
    left = Math.max(left, c.left);
    bottom = Math.min(bottom, c.top + c.height);
    right = Math.min(right, c.left + c.width);
  }
  if (bottom <= top || right <= left) return { top, left, width: 0, height: 0 };
  return { top, left, width: right - left, height: bottom - top };
}

/** 目標往上每一層會裁切內容的容器（overflow 不是 visible）。 */
function clipsOf(node: HTMLElement): Box[] {
  const clips: Box[] = [];
  for (let p = node.parentElement; p && p !== document.body; p = p.parentElement) {
    const st = getComputedStyle(p);
    if (st.overflowX !== 'visible' || st.overflowY !== 'visible') clips.push(p.getBoundingClientRect());
  }
  return clips;
}

export class Spotlight {
  readonly root: HTMLElement;
  private target: HTMLElement | null = null;
  private frame = 0;
  private resize: ResizeObserver | null = null;
  private readonly schedule = () => {
    if (!this.frame) this.frame = window.requestAnimationFrame(() => this.place());
  };

  /** extraClass 用來決定疊層（例如序章要蓋在首頁上，導覽要在導覽卡下面）。 */
  constructor(extraClass = '') {
    this.root = el('div', `spotlight ${extraClass}`.trim());
    this.root.setAttribute('aria-hidden', 'true');
    window.addEventListener('scroll', this.schedule, true);
    window.addEventListener('resize', this.schedule);
    if (typeof ResizeObserver !== 'undefined') this.resize = new ResizeObserver(this.schedule);
  }

  /** 照向新目標（null＝整片暗）。scroll 為 true 時先把目標捲進畫面。 */
  focus(target: HTMLElement | null, scroll = true): void {
    this.resize?.disconnect();
    this.target = target;
    if (target) {
      this.resize?.observe(target);
      if (scroll) target.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }
    this.place();
  }

  destroy(): void {
    window.removeEventListener('scroll', this.schedule, true);
    window.removeEventListener('resize', this.schedule);
    this.resize?.disconnect();
    if (this.frame) window.cancelAnimationFrame(this.frame);
    this.frame = 0;
    this.target = null;
    this.root.remove();
  }

  private place(): void {
    this.frame = 0;
    const t = this.target?.isConnected ? this.target : null;
    const r = t ? clipBox(t.getBoundingClientRect(), clipsOf(t)) : null;
    const b = spotBox(r, window.innerWidth, window.innerHeight);
    Object.assign(this.root.style, { top: `${b.top}px`, left: `${b.left}px`, width: `${b.width}px`, height: `${b.height}px` });
    this.root.classList.toggle('open', b.width > 0 && b.height > 0);
  }
}

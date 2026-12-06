/**
 * 載入中的空狀態骨架框架（skeleton）。
 * 內容還沒到之前先畫出大致版型的灰色閃光框，避免畫面空白或只剩「讀取中…」一行字。
 * 骨架本身 aria-hidden，另外附一段只給螢幕閱讀器看的狀態文字，外框標 aria-busy。
 */
import { el, esc } from './dom';

export type SkeletonKind = 'lines' | 'table' | 'list' | 'panel';

export interface SkeletonOptions {
  /** 版型：多行文字、表格、清單、工具面板 */
  kind?: SkeletonKind;
  /** 行數（table／list 為列數） */
  rows?: number;
  /** 表格欄數 */
  cols?: number;
  /** 螢幕閱讀器念的狀態文字 */
  label: string;
  className?: string;
}

const MAX_ROWS = 12;
const MAX_COLS = 8;
const clamp = (n: number, lo: number, hi: number): number => (Number.isFinite(n) ? Math.max(lo, Math.min(hi, Math.floor(n))) : lo);

/** 行寬稍微錯開，看起來像真的文字而不是整齊的色塊 */
const WIDTHS = [92, 78, 85, 64, 88, 70];

function bar(cls: string, width?: number): string {
  return `<span class="skel-bar ${cls}"${width ? ` style="width:${width}%"` : ''}></span>`;
}

export function skeletonHtml(kind: SkeletonKind, rows: number, cols: number): string {
  const r = clamp(rows, 1, MAX_ROWS);
  const c = clamp(cols, 1, MAX_COLS);
  const range = (n: number): number[] => Array.from({ length: n }, (_, i) => i);
  switch (kind) {
    case 'table':
      return `<div class="skel-table">${range(r + 1)
        .map((i) => `<div class="skel-row${i === 0 ? ' skel-head' : ''}">${range(c).map((j) => bar(j === 1 ? 'skel-wide' : 'skel-cell')).join('')}</div>`)
        .join('')}</div>`;
    case 'list':
      return `<div class="skel-list">${range(r)
        .map((i) => `<div class="skel-item"><span class="skel-dot"></span><span class="skel-item-text">${bar('skel-line', WIDTHS[i % WIDTHS.length])}${bar('skel-line skel-sub', 45)}</span></div>`)
        .join('')}</div>`;
    case 'panel':
      return `<div class="skel-panel">${bar('skel-title', 40)}<div class="skel-tabs">${range(4).map(() => bar('skel-chip')).join('')}</div>${bar('skel-block')}${range(r)
        .map((i) => bar('skel-line', WIDTHS[i % WIDTHS.length]))
        .join('')}</div>`;
    default:
      return `<div class="skel-lines">${range(r)
        .map((i) => bar('skel-line', i === r - 1 && r > 1 ? 55 : WIDTHS[i % WIDTHS.length]))
        .join('')}</div>`;
  }
}

/** 建立骨架元素；內容到了之後用 replaceChildren／重新 render 換掉即可 */
export function skeleton(opts: SkeletonOptions): HTMLElement {
  const kind = opts.kind ?? 'lines';
  const node = el('div', `skeleton skel-${kind}-wrap ${opts.className ?? ''}`.trim());
  node.setAttribute('role', 'status');
  node.setAttribute('aria-busy', 'true');
  node.innerHTML = `<span class="sr-only">${esc(opts.label)}</span><div class="skel-body" aria-hidden="true">${skeletonHtml(kind, opts.rows ?? 3, opts.cols ?? 4)}</div>`;
  return node;
}

/**
 * 延遲載入的圖片：載入前顯示閃光底色，載入（或失敗）後移除。
 * 用 document 層級的 capture 監聽，所有之後插入的 img 都適用，不必逐一綁定。
 * CSS 端的閃光動畫有次數上限，就算漏接 load 事件，透明背景的角色圖也不會一直帶著底色。
 */
let imgHooked = false;
export function installImageSkeletons(doc: Document = document): void {
  if (imgHooked) return;
  imgHooked = true;
  const done = (e: Event): void => {
    const t = e.target;
    if (t instanceof HTMLImageElement) t.classList.add('is-loaded');
  };
  doc.addEventListener('load', done, true);
  doc.addEventListener('error', done, true);
}

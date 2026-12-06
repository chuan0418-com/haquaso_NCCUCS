/**
 * 載入中的空狀態骨架框架（skeleton）。
 * 原則：骨架要「長得像真的畫面」——外框直接沿用真實介面的 class（表格、卡片、分頁列…），
 * 只把還沒拿到的文字／數字／圖片換成閃光條，載入完成時版面不跳動。
 * 無障礙：外框標 aria-busy；閃光內容 aria-hidden；另外附一段 role=status 的文字給螢幕閱讀器。
 */
import { el, esc } from './dom';

const MAX_ROWS = 12;
const MAX_COLS = 8;
const clamp = (n: number, lo: number, hi: number): number => (Number.isFinite(n) ? Math.max(lo, Math.min(hi, Math.floor(n))) : lo);
const range = (n: number): number[] => Array.from({ length: n }, (_, i) => i);

/** 行寬稍微錯開，看起來像真的文字而不是整齊的色塊 */
const WIDTHS = [92, 78, 85, 64, 88, 70];

/**
 * 一條閃光條。width 可給數字（px）或 CSS 長度字串（如 '60%'），height 單位 px。
 * inline 用在跟圖示、文字同一行的位置。
 */
export function sk(width: number | string, height = 12, opts: { inline?: boolean; cls?: string } = {}): string {
  const w = typeof width === 'number' ? `${Math.max(0, Math.round(width))}px` : /^[\d.]+(px|%|em|rem)$/.test(width) ? width : '100%';
  const h = Math.max(1, Math.round(height));
  const cls = ['skel-bar', opts.inline ? 'skel-inl' : '', opts.cls ?? ''].filter(Boolean).join(' ');
  return `<span class="${cls}" style="width:${w};height:${h}px"></span>`;
}

/**
 * 包一層忙碌外框：className 用真實介面的 class，hiddenHtml 是骨架內容（aria-hidden）。
 * visible 是要保留可操作的真元素（例如關閉鈕所在的標題列），放在骨架內容前面。
 */
export function busyShell(tag: keyof HTMLElementTagNameMap, className: string, label: string, hiddenHtml: string, visible: Node[] = []): HTMLElement {
  const node = el(tag, `${className} skeleton`.trim());
  node.setAttribute('aria-busy', 'true');
  if (visible.length) node.append(...visible);
  node.insertAdjacentHTML('beforeend', `<span class="sr-only" role="status">${esc(label)}</span><div class="skel-content" aria-hidden="true">${hiddenHtml}</div>`);
  return node;
}

// ───────────── 通用版型（沒有對應真實畫面時才用） ─────────────

export type SkeletonKind = 'lines' | 'table' | 'list';

export function skeletonHtml(kind: SkeletonKind, rows: number, cols: number): string {
  const r = clamp(rows, 1, MAX_ROWS);
  const c = clamp(cols, 1, MAX_COLS);
  switch (kind) {
    case 'table':
      return `<div class="skel-table">${range(r + 1)
        .map((i) => `<div class="skel-row${i === 0 ? ' skel-head' : ''}">${range(c).map((j) => `<span class="skel-bar ${j === 1 ? 'skel-wide' : 'skel-cell'}"></span>`).join('')}</div>`)
        .join('')}</div>`;
    case 'list':
      return `<div class="skel-list">${range(r)
        .map((i) => `<div class="skel-item"><span class="skel-dot"></span><span class="skel-item-text">${sk(`${WIDTHS[i % WIDTHS.length]}%`, 12, { cls: 'skel-line' })}${sk('45%', 9, { cls: 'skel-line skel-sub' })}</span></div>`)
        .join('')}</div>`;
    default:
      return `<div class="skel-lines">${range(r)
        .map((i) => sk(`${i === r - 1 && r > 1 ? 55 : WIDTHS[i % WIDTHS.length]}%`, 12, { cls: 'skel-line' }))
        .join('')}</div>`;
  }
}

export function skeleton(opts: { kind?: SkeletonKind; rows?: number; cols?: number; label: string; className?: string }): HTMLElement {
  const kind = opts.kind ?? 'lines';
  return busyShell('div', `skel-generic ${opts.className ?? ''}`.trim(), opts.label, skeletonHtml(kind, opts.rows ?? 3, opts.cols ?? 4));
}

// ───────────── 咒語書／試煉工坊（工具分包載入前） ─────────────

/** 咒語書：說明、四條進度、搜尋列＋篩選、指令卡片格（與 devtools-view 的 renderCatalog 同一套 class） */
function catalogBody(): string {
  const bar = (lbl: number) => `<div class="dt-bar"><span class="dt-bar-lbl">${sk(lbl, 12, { inline: true })}</span><span class="dt-bar-track"></span></div>`;
  const card = (i: number) =>
    `<div class="dt-card"><span class="dt-card-top">${sk(36 + (i % 3) * 10, 16, { inline: true })}</span>${sk(48, 11)}${sk(`${WIDTHS[i % WIDTHS.length]}%`, 10)}${sk('55%', 10)}</div>`;
  return (
    `<p class="dt-intro">${sk('72%', 13)}</p>` +
    `<div class="dt-progress">${[64, 100, 64, 56].map(bar).join('')}</div>` +
    `<div class="dt-row"><div class="dt-search">${sk('30%', 14)}</div><div class="dt-seg">${[32, 40, 40].map((w) => `<span class="dt-seg-btn">${sk(w, 12, { inline: true })}</span>`).join('')}</div></div>` +
    `<div class="dt-cat"><section class="dt-cat-group" data-track="unix"><h3>${sk(110, 18)}</h3><h4>${sk(64, 12)}</h4><div class="dt-grid">${range(12).map(card).join('')}</div></section></div>`
  );
}

/** 試煉工坊：說明、起始世界選單、範例膠囊、提示字、輸入框、兩顆按鈕（與 renderDry 同一套 class） */
function dryBody(): string {
  const chips = [52, 70, 48, 64, 40, 74, 52, 44, 60, 64];
  return (
    `<p class="dt-intro">${sk('76%', 13)}</p>` +
    `<div class="dt-row"><span class="dt-label">${sk(48, 12, { inline: true })}</span><div class="dt-select">${sk('42%', 14)}</div></div>` +
    `<div class="dt-chips"><span class="dt-chips-lbl">${sk(32, 11, { inline: true })}</span>${chips.map((w) => `<span class="dt-chip">${sk(w, 11, { inline: true })}</span>`).join('')}</div>` +
    `<div class="dt-cwd">${sk(160, 13)}</div>` +
    `<div class="dt-input skel-input">${sk('28%', 14)}</div>` +
    `<div class="dt-actions"><span class="btn primary skel-btn">${sk(48, 13, { inline: true })}</span><span class="btn ghost skel-btn">${sk(56, 13, { inline: true })}</span></div>`
  );
}

/**
 * 工具分包還在下載時顯示的視窗：外框就是 `.modal.devtools`，標題（咒語書／試煉工坊）和關閉鈕照實顯示，
 * 其餘照該分頁真實版面畫骨架。
 */
export function devToolsSkeleton(group: 'spellbook' | 'workshop', title: string, iconSvg: string, closeBtn: HTMLElement, label: string): HTMLElement {
  const head = el('div', 'modal-head');
  head.append(el('h2', '', `${iconSvg} ${esc(title)}`), closeBtn);
  const tabs = group === 'spellbook' ? [104, 76] : [92, 76];
  const html =
    `<p class="dt-sub">${sk('58%', 13)}</p>` +
    `<div class="dt-tabs">${tabs.map((w, i) => `<span class="dt-tab${i === 0 ? ' on' : ''}">${sk(w, 13, { inline: true })}</span>`).join('')}</div>` +
    `<div class="dt-body">${group === 'spellbook' ? catalogBody() : dryBody()}</div>`;
  const node = busyShell('div', 'modal devtools', label, html, [head]);
  node.dataset.group = group;
  return node;
}

// ───────────── 延遲載入的圖片 ─────────────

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

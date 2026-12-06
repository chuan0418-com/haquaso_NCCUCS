/** 手機版面斷點：要和 styles.css 的 @media (max-width: 720px) 同步。 */
export function isMobileLayout(): boolean {
  return window.matchMedia('(max-width: 720px)').matches;
}

export function esc(text: string): string {
  return text.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}

/** 把 `指令` 轉成 <code>、**重點** 轉成 <strong>（支援粗體內含 `指令`），其他文字跳脫。 */
export function rich(text: string): string {
  const codes: string[] = [];
  const withPlaceholders = esc(text).replace(/`([^`]+)`/g, (_m, code: string) => {
    const idx = codes.push(`<code>${code}</code>`) - 1;
    return `\u0000CODE${idx}\u0000`;
  });
  const withBold = withPlaceholders.replace(/\*\*([^*]+?)\*\*/g, '<strong>$1</strong>');
  return withBold.replace(/\u0000CODE(\d+)\u0000/g, (_m, i: string) => codes[Number(i)]);
}

export function el<K extends keyof HTMLElementTagNameMap>(tag: K, className = '', html = ''): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (html) node.innerHTML = html;
  return node;
}

export function button(className: string, html: string, onClick: (ev: MouseEvent) => void, label?: string): HTMLButtonElement {
  const b = el('button', className, html);
  b.type = 'button';
  if (label) b.setAttribute('aria-label', label);
  b.addEventListener('click', onClick);
  return b;
}

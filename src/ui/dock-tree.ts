/** VS Code 式自由版面的「版面樹」純邏輯（不碰 DOM，方便測試）。
 *  - 群組（group）＝一個「分頁群組」，可放多個面板、一次顯示一個（像 VS Code 的編輯器群組）。
 *  - 分割（split）＝橫向（row）或縱向（col）排列的子節點與各自比例。 */

export type PanelId = 'mission' | 'term' | 'tree' | 'vars' | 'graph';
export type Dir = 'row' | 'col';
export type Edge = 'left' | 'right' | 'top' | 'bottom';
export type DropZone = Edge | 'center';

export type GroupNode = { type: 'group'; panels: PanelId[]; active: PanelId };
export type SplitNode = { type: 'split'; dir: Dir; children: DockNode[]; sizes: number[] };
export type DockNode = GroupNode | SplitNode;

export const PANEL_IDS: PanelId[] = ['mission', 'term', 'tree', 'vars', 'graph'];

const group = (...panels: PanelId[]): GroupNode => ({ type: 'group', panels, active: panels[0] });

/** 預設版面＝原本的三欄：劇情｜終端機｜（資料夾／變數／分支圖 上下疊） */
export function defaultLayout(): DockNode {
  return {
    type: 'split',
    dir: 'row',
    sizes: [0.24, 0.42, 0.34],
    children: [
      group('mission'),
      group('term'),
      { type: 'split', dir: 'col', sizes: [0.45, 0.2, 0.35], children: [group('tree'), group('vars'), group('graph')] },
    ],
  };
}

export function panelsOf(node: DockNode): PanelId[] {
  return node.type === 'group' ? [...node.panels] : node.children.flatMap(panelsOf);
}

export function findGroup(node: DockNode, id: PanelId): GroupNode | null {
  if (node.type === 'group') return node.panels.includes(id) ? node : null;
  for (const c of node.children) {
    const g = findGroup(c, id);
    if (g) return g;
  }
  return null;
}

/** 檢查存檔的版面是否合法：五個面板各出現一次、群組不空、比例都是正數。 */
export function isValidLayout(node: unknown): node is DockNode {
  const ok = (n: unknown): boolean => {
    if (!n || typeof n !== 'object') return false;
    const o = n as Record<string, unknown>;
    if (o.type === 'group') {
      return Array.isArray(o.panels) && o.panels.length > 0 && o.panels.every((p) => PANEL_IDS.includes(p as PanelId)) && o.panels.includes(o.active);
    }
    if (o.type !== 'split' || (o.dir !== 'row' && o.dir !== 'col')) return false;
    if (!Array.isArray(o.children) || !Array.isArray(o.sizes)) return false;
    if (o.children.length < 2 || o.children.length !== o.sizes.length) return false;
    if (!o.sizes.every((s) => typeof s === 'number' && Number.isFinite(s) && s > 0)) return false;
    return o.children.every(ok);
  };
  if (!ok(node)) return false;
  const ids = panelsOf(node as DockNode);
  return ids.length === PANEL_IDS.length && PANEL_IDS.every((id) => ids.includes(id));
}

/** 整理：拿掉空群組／空分割、只剩一個子節點就往上提、同方向巢狀分割攤平，比例重新正規化。 */
export function normalize(node: DockNode): DockNode | null {
  if (node.type === 'group') {
    if (!node.panels.length) return null;
    return { ...node, panels: [...node.panels], active: node.panels.includes(node.active) ? node.active : node.panels[0] };
  }
  const kids: DockNode[] = [];
  const sizes: number[] = [];
  node.children.forEach((c, i) => {
    const n = normalize(c);
    if (!n) return;
    const s = node.sizes[i] ?? 1;
    if (n.type === 'split' && n.dir === node.dir) {
      const total = n.sizes.reduce((a, b) => a + b, 0);
      n.children.forEach((cc, j) => {
        kids.push(cc);
        sizes.push((s * n.sizes[j]) / total);
      });
    } else {
      kids.push(n);
      sizes.push(s);
    }
  });
  if (!kids.length) return null;
  if (kids.length === 1) return kids[0];
  const total = sizes.reduce((a, b) => a + b, 0) || 1;
  return { type: 'split', dir: node.dir, children: kids, sizes: sizes.map((s) => s / total) };
}

/** 深拷貝並對每個群組套用 fn（回傳新群組；可回傳空群組，稍後 normalize 會清掉）。 */
function mapGroups(node: DockNode, fn: (g: GroupNode) => DockNode): DockNode {
  if (node.type === 'group') return fn({ ...node, panels: [...node.panels] });
  return { ...node, children: node.children.map((c) => mapGroups(c, fn)), sizes: [...node.sizes] };
}

/** 從所在群組拿掉面板；被拿掉的是目前分頁時，改顯示它旁邊的分頁（同 VS Code）。 */
export function removePanel(root: DockNode, id: PanelId): DockNode | null {
  return normalize(
    mapGroups(root, (g) => {
      const i = g.panels.indexOf(id);
      if (i < 0) return g;
      g.panels.splice(i, 1);
      if (g.active === id) g.active = g.panels[Math.min(i, g.panels.length - 1)] ?? id;
      return g;
    }),
  );
}

export function setActive(root: DockNode, id: PanelId): DockNode {
  return mapGroups(root, (g) => (g.panels.includes(id) ? { ...g, active: id } : g));
}

/** 把面板 src 放進「含有 target 的群組」：
 *  center＝加入成為分頁（index 指定插入位置，預設放最後）；上下左右＝在該群組旁切出新群組。 */
export function movePanel(root: DockNode, src: PanelId, target: PanelId, zone: DropZone, index?: number): DockNode {
  const srcGroup = findGroup(root, src);
  if (!srcGroup) return root;
  if (target === src) {
    // 拖到自己所在的群組：改用同群組的另一個面板當目標；只有自己就不用動
    const other = srcGroup.panels.find((p) => p !== src);
    if (!other) return root;
    target = other;
  }
  const tgtGroup = findGroup(root, target);
  if (!tgtGroup) return root;
  const same = srcGroup === tgtGroup;

  if (zone === 'center') {
    if (same) {
      // 同群組內：只調整分頁順序
      if (index === undefined) return root;
      return mapGroups(root, (g) => {
        if (!g.panels.includes(src)) return g;
        const from = g.panels.indexOf(src);
        g.panels.splice(from, 1);
        const at = Math.max(0, Math.min(g.panels.length, index > from ? index - 1 : index));
        g.panels.splice(at, 0, src);
        return { ...g, active: src };
      });
    }
    const without = removePanel(root, src);
    if (!without) return root;
    return mapGroups(without, (g) => {
      if (!g.panels.includes(target)) return g;
      const at = index === undefined ? g.panels.length : Math.max(0, Math.min(g.panels.length, index));
      g.panels.splice(at, 0, src);
      return { ...g, active: src };
    });
  }

  // 自己一個人的群組拖到自己的邊上：不用動
  if (same && srcGroup.panels.length === 1) return root;
  const without = removePanel(root, src);
  if (!without) return root;
  const dir: Dir = zone === 'left' || zone === 'right' ? 'row' : 'col';
  const first = zone === 'left' || zone === 'top';
  const placed = mapGroups(without, (g) => {
    if (!g.panels.includes(target)) return g;
    return { type: 'split', dir, children: first ? [group(src), g] : [g, group(src)], sizes: [0.5, 0.5] };
  });
  return normalize(placed) ?? root;
}

/** 停靠到整個版面的邊緣（像 VS Code 把面板放到最下方橫跨全寬）。 */
export function dockToRoot(root: DockNode, src: PanelId, edge: Edge, share = 0.3): DockNode {
  const without = removePanel(root, src);
  if (!without) return root;
  const dir: Dir = edge === 'left' || edge === 'right' ? 'row' : 'col';
  const first = edge === 'left' || edge === 'top';
  const fresh = group(src);
  const wrapped: SplitNode = {
    type: 'split',
    dir,
    children: first ? [fresh, without] : [without, fresh],
    sizes: first ? [share, 1 - share] : [1 - share, share],
  };
  return normalize(wrapped) ?? root;
}

/** 決定放置區。x、y 是滑鼠相對目標的像素位置，w、h 是目標大小。
 *  靠邊的判定寬度＝邊長 30%，但至少 56px（太小的面板也拉得到上下左右），最多一半。 */
export function zoneAt(x: number, y: number, w: number, h: number): DropZone {
  const band = (len: number): number => Math.min(len / 2, Math.max(len * 0.3, 56));
  const bx = band(w);
  const by = band(h);
  // 用「距離／判定寬度」比較，矮面板的上下區不會被左右區搶走
  const d: Array<[Edge, number]> = [
    ['left', x / bx],
    ['right', (w - x) / bx],
    ['top', y / by],
    ['bottom', (h - y) / by],
  ];
  const best = d.reduce((a, b) => (b[1] < a[1] ? b : a));
  return best[1] < 1 ? best[0] : 'center';
}

/** 版面最外圈的判定：離版面邊緣 band 像素內（或在版面外）＝停靠到整個版面那一側。 */
export function rootEdgeAt(x: number, y: number, w: number, h: number, band = 28): Edge | null {
  const d: Array<[Edge, number]> = [
    ['left', x],
    ['right', w - x],
    ['top', y],
    ['bottom', h - y],
  ];
  const best = d.reduce((a, b) => (b[1] < a[1] ? b : a));
  return best[1] < band ? best[0] : null;
}

/** 拖分隔線 i（在第 i-1 和第 i 塊之間）delta 像素：
 *  被壓的那一側從最靠近分隔線的開始縮，縮到最小再換下一塊（VS Code 的 sash 行為）；
 *  另一側只有緊鄰的那一塊變大。 */
export function pushSizes(start: number[], i: number, minPx: number, delta: number): number[] {
  const out = [...start];
  const total = start.reduce((a, b) => a + b, 0);
  const min = Math.min(minPx, total / start.length);
  const shrink = delta > 0 ? range(i, start.length) : range(i - 1, -1);
  const grow = delta > 0 ? i - 1 : i;
  let want = Math.abs(delta);
  for (const k of shrink) {
    if (want <= 0) break;
    const take = Math.min(want, Math.max(0, out[k] - min));
    out[k] -= take;
    want -= take;
  }
  out[grow] += Math.abs(delta) - want;
  return out;
}

function range(from: number, to: number): number[] {
  const r: number[] = [];
  if (from < to) for (let k = from; k < to; k++) r.push(k);
  else for (let k = from; k > to; k--) r.push(k);
  return r;
}

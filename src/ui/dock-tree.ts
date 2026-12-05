/** VS Code 式自由版面的「版面樹」純邏輯（不碰 DOM，方便測試）：
 *  葉節點＝一個面板；分割節點＝橫向（row）或縱向（col）排列的子節點與各自比例。 */

export type PanelId = 'mission' | 'term' | 'tree' | 'vars' | 'graph';
export type Dir = 'row' | 'col';
export type DropZone = 'left' | 'right' | 'top' | 'bottom' | 'center';

export type DockNode = { type: 'leaf'; id: PanelId } | { type: 'split'; dir: Dir; children: DockNode[]; sizes: number[] };

export const PANEL_IDS: PanelId[] = ['mission', 'term', 'tree', 'vars', 'graph'];

const leaf = (id: PanelId): DockNode => ({ type: 'leaf', id });

/** 預設版面＝原本的三欄：劇情｜終端機｜（資料夾／變數／分支圖 上下疊） */
export function defaultLayout(): DockNode {
  return {
    type: 'split',
    dir: 'row',
    sizes: [0.24, 0.42, 0.34],
    children: [
      leaf('mission'),
      leaf('term'),
      { type: 'split', dir: 'col', sizes: [0.45, 0.2, 0.35], children: [leaf('tree'), leaf('vars'), leaf('graph')] },
    ],
  };
}

export function leaves(node: DockNode): PanelId[] {
  return node.type === 'leaf' ? [node.id] : node.children.flatMap(leaves);
}

/** 檢查存檔的版面是否合法：五個面板各出現一次、比例都是正數。 */
export function isValidLayout(node: unknown): node is DockNode {
  const ok = (n: unknown): boolean => {
    if (!n || typeof n !== 'object') return false;
    const o = n as Record<string, unknown>;
    if (o.type === 'leaf') return PANEL_IDS.includes(o.id as PanelId);
    if (o.type !== 'split' || (o.dir !== 'row' && o.dir !== 'col')) return false;
    if (!Array.isArray(o.children) || !Array.isArray(o.sizes)) return false;
    if (o.children.length < 2 || o.children.length !== o.sizes.length) return false;
    if (!o.sizes.every((s) => typeof s === 'number' && Number.isFinite(s) && s > 0)) return false;
    return o.children.every(ok);
  };
  if (!ok(node)) return false;
  const ids = leaves(node as DockNode);
  return ids.length === PANEL_IDS.length && PANEL_IDS.every((id) => ids.includes(id));
}

/** 整理：拿掉空分割、只剩一個子節點就往上提、同方向巢狀分割攤平，比例重新正規化。 */
export function normalize(node: DockNode): DockNode {
  if (node.type === 'leaf') return node;
  const kids: DockNode[] = [];
  const sizes: number[] = [];
  node.children.forEach((c, i) => {
    const n = normalize(c);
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
  if (kids.length === 1) return kids[0];
  const total = sizes.reduce((a, b) => a + b, 0) || 1;
  return { type: 'split', dir: node.dir, children: kids, sizes: sizes.map((s) => s / total) };
}

/** 從樹中拿掉某個面板（回傳新樹；整棵只剩它時回傳 null）。 */
export function removeLeaf(node: DockNode, id: PanelId): DockNode | null {
  if (node.type === 'leaf') return node.id === id ? null : node;
  const kids: DockNode[] = [];
  const sizes: number[] = [];
  node.children.forEach((c, i) => {
    const n = removeLeaf(c, id);
    if (n) {
      kids.push(n);
      sizes.push(node.sizes[i]);
    }
  });
  if (!kids.length) return null;
  return normalize({ type: 'split', dir: node.dir, children: kids, sizes });
}

function mapLeaf(node: DockNode, id: PanelId, fn: (l: DockNode) => DockNode): DockNode {
  if (node.type === 'leaf') return node.id === id ? fn(node) : node;
  return { ...node, children: node.children.map((c) => mapLeaf(c, id, fn)), sizes: [...node.sizes] };
}

/** 把面板 src 拖到面板 target 的某一側（center＝兩者互換位置）。 */
export function movePanel(root: DockNode, src: PanelId, target: PanelId, zone: DropZone): DockNode {
  if (src === target) return root;
  if (zone === 'center') {
    const swapped = mapLeaf(mapLeaf(root, src, () => leaf('__tmp__' as PanelId)), target, () => leaf(src));
    return mapLeaf(swapped, '__tmp__' as PanelId, () => leaf(target));
  }
  const without = removeLeaf(root, src);
  if (!without) return root;
  const dir: Dir = zone === 'left' || zone === 'right' ? 'row' : 'col';
  const first = zone === 'left' || zone === 'top';
  const placed = mapLeaf(without, target, (t) => ({
    type: 'split',
    dir,
    children: first ? [leaf(src), t] : [t, leaf(src)],
    sizes: [0.5, 0.5],
  }));
  return normalize(placed);
}

/** 依滑鼠在目標面板裡的相對位置（0~1）決定放置區：靠邊 28% 內＝那一側，其餘＝互換。 */
export function zoneAt(x: number, y: number): DropZone {
  const edge = 0.28;
  const d = [
    ['left', x],
    ['right', 1 - x],
    ['top', y],
    ['bottom', 1 - y],
  ] as const;
  const best = d.reduce((a, b) => (b[1] < a[1] ? b : a));
  return best[1] < edge ? best[0] : 'center';
}

/** VS Code 式自由版面：版面樹的分割停靠、合併分頁、整個版面邊緣停靠、整理與存檔驗證、放置判定。 */
import { describe, expect, it } from 'vitest';
import {
  defaultLayout,
  dockToRoot,
  findGroup,
  isValidLayout,
  movePanel,
  normalize,
  panelsOf,
  pushSizes,
  removePanel,
  rootEdgeAt,
  setActive,
  zoneAt,
  type DockNode,
} from '../src/ui/dock-tree';

/** 把版面樹印成好讀的字串：row[...]、col[...]、群組 {a,b*}（* = 目前分頁） */
const show = (n: DockNode): string =>
  n.type === 'group'
    ? n.panels.length === 1
      ? n.panels[0]
      : `{${n.panels.map((p) => (p === n.active ? `${p}*` : p)).join(',')}}`
    : `${n.dir}[${n.children.map(show).join(',')}]`;

const sizesOk = (n: DockNode): boolean =>
  n.type === 'group' || (Math.abs(n.sizes.reduce((a, b) => a + b, 0) - 1) < 1e-9 && n.children.every(sizesOk));

describe('dock-tree 版面樹', () => {
  it('預設版面合法，五個面板各一次', () => {
    const d = defaultLayout();
    expect(isValidLayout(d)).toBe(true);
    expect(show(d)).toBe('row[mission,term,col[tree,vars,graph]]');
  });

  it('拖到右側＝在目標旁切出新群組（同方向攤平）', () => {
    const next = movePanel(defaultLayout(), 'mission', 'term', 'right');
    expect(show(next)).toBe('row[term,mission,col[tree,vars,graph]]');
    expect(isValidLayout(next) && sizesOk(next)).toBe(true);
  });

  it('拖到下方＝和目標上下疊', () => {
    const next = movePanel(defaultLayout(), 'mission', 'term', 'bottom');
    expect(show(next)).toBe('row[col[term,mission],col[tree,vars,graph]]');
  });

  it('拖到中間＝合併成分頁，被拖的變成目前分頁', () => {
    const next = movePanel(defaultLayout(), 'graph', 'tree', 'center');
    expect(show(next)).toBe('row[mission,term,col[{tree,graph*},vars]]');
  });

  it('拖到分頁列＝插在指定位置；同群組內可重排分頁', () => {
    let l = movePanel(defaultLayout(), 'graph', 'tree', 'center');
    l = movePanel(l, 'vars', 'tree', 'center', 0);
    expect(show(l)).toBe('row[mission,term,{vars*,tree,graph}]');
    l = movePanel(l, 'graph', 'vars', 'center', 0);
    expect(show(l)).toBe('row[mission,term,{graph*,vars,tree}]');
  });

  it('從分頁群組拖出到自己群組的邊緣＝分割出來', () => {
    let l = movePanel(defaultLayout(), 'graph', 'tree', 'center');
    l = movePanel(l, 'graph', 'graph', 'bottom');
    expect(show(l)).toBe('row[mission,term,col[tree,graph,vars]]');
    expect(isValidLayout(l)).toBe(true);
  });

  it('單獨一個面板拖到自己身上不變、不會弄丟面板', () => {
    const d = defaultLayout();
    expect(movePanel(d, 'term', 'term', 'left')).toEqual(d);
    expect(movePanel(d, 'term', 'term', 'center')).toEqual(d);
  });

  it('停靠到整個版面最下方＝橫跨全寬', () => {
    const next = dockToRoot(defaultLayout(), 'term', 'bottom');
    expect(show(next)).toBe('col[row[mission,col[tree,vars,graph]],term]');
    expect(next.type === 'split' && next.sizes[1]).toBeCloseTo(0.3);
    expect(isValidLayout(next) && sizesOk(next)).toBe(true);
  });

  it('停靠到整個版面左側會和原本的橫向排列攤平', () => {
    const next = dockToRoot(defaultLayout(), 'graph', 'left');
    expect(show(next)).toBe('row[graph,mission,term,col[tree,vars]]');
    expect(sizesOk(next)).toBe(true);
  });

  it('移走目前分頁時改顯示旁邊的分頁', () => {
    let l = movePanel(defaultLayout(), 'graph', 'tree', 'center');
    l = setActive(l, 'graph');
    l = removePanel(l, 'graph')!;
    expect(findGroup(l, 'tree')?.active).toBe('tree');
  });

  it('連續搬動後空群組、單子節點分割都會被收掉', () => {
    let l = defaultLayout();
    l = movePanel(l, 'tree', 'term', 'top');
    l = movePanel(l, 'vars', 'term', 'center');
    l = movePanel(l, 'graph', 'mission', 'bottom');
    expect(isValidLayout(l) && sizesOk(l)).toBe(true);
    expect(panelsOf(l).sort()).toEqual(['graph', 'mission', 'term', 'tree', 'vars']);
    expect(show(l)).toBe('row[col[mission,graph],col[tree,{term,vars*}]]');
  });

  it('normalize 攤平同方向分割並正規化比例', () => {
    const n = normalize({
      type: 'split',
      dir: 'row',
      sizes: [1, 1],
      children: [
        { type: 'group', panels: ['term'], active: 'term' },
        { type: 'split', dir: 'row', sizes: [1, 3], children: [{ type: 'group', panels: ['tree'], active: 'tree' }, { type: 'group', panels: [], active: 'vars' }] },
      ],
    });
    expect(n && show(n)).toBe('row[term,tree]');
    expect(n?.type === 'split' && n.sizes).toEqual([0.5, 0.5]);
  });

  it('壞掉、缺面板或舊版格式的存檔不採用', () => {
    expect(isValidLayout(null)).toBe(false);
    expect(isValidLayout({ type: 'group', panels: ['term'], active: 'term' })).toBe(false);
    expect(isValidLayout({ type: 'leaf', id: 'term' })).toBe(false);
    const bad = defaultLayout() as Extract<DockNode, { type: 'split' }>;
    bad.sizes[0] = -1;
    expect(isValidLayout(bad)).toBe(false);
  });
});

describe('放置判定', () => {
  it('zoneAt：靠邊是那一側、中間是合併', () => {
    expect(zoneAt(10, 300, 400, 600)).toBe('left');
    expect(zoneAt(390, 300, 400, 600)).toBe('right');
    expect(zoneAt(200, 10, 400, 600)).toBe('top');
    expect(zoneAt(200, 590, 400, 600)).toBe('bottom');
    expect(zoneAt(200, 300, 400, 600)).toBe('center');
  });

  it('矮面板的上下區至少 56px（原本 28% 只剩二三十 px）', () => {
    // 寬 900、高 120 的面板：離底部 45px 仍算「下方」
    expect(zoneAt(450, 75, 900, 120)).toBe('bottom');
    expect(zoneAt(450, 45, 900, 120)).toBe('top');
  });

  it('靠近角落時，以「距離／判定寬度」比較，窄邊不會搶走', () => {
    // 窄長面板（340×800）左下角附近：離左 60px、離底 100px → 底部判定寬 240px，比例較小 → bottom
    expect(zoneAt(60, 700, 340, 800)).toBe('bottom');
  });

  it('rootEdgeAt：版面外圈 28px 內（含版面外的留白）才算整個版面邊緣', () => {
    expect(rootEdgeAt(500, 795, 1000, 800)).toBe('bottom');
    expect(rootEdgeAt(500, 810, 1000, 800)).toBe('bottom');
    expect(rootEdgeAt(-5, 400, 1000, 800)).toBe('left');
    expect(rootEdgeAt(500, 400, 1000, 800)).toBeNull();
  });
});

describe('pushSizes：拖分隔線（VS Code 式推擠）', () => {
  it('緊鄰兩塊一縮一長，總和不變', () => {
    expect(pushSizes([300, 300, 300], 1, 100, 50)).toEqual([350, 250, 300]);
    expect(pushSizes([300, 300, 300], 1, 100, -50)).toEqual([250, 350, 300]);
  });
  it('緊鄰那塊縮到最小後，繼續推下一塊', () => {
    expect(pushSizes([300, 150, 300], 1, 100, 200)).toEqual([500, 100, 150]);
    expect(pushSizes([300, 150, 300], 2, 100, -200)).toEqual([150, 100, 500]);
  });
  it('整側都到最小就停住，不會超出', () => {
    expect(pushSizes([300, 150, 150], 1, 100, 999)).toEqual([400, 100, 100]);
  });
  it('容器太小時最小值降為平均寬度', () => {
    expect(pushSizes([80, 40], 1, 100, -50)).toEqual([60, 60]);
  });
});

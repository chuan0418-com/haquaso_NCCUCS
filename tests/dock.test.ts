/** VS Code 式自由版面：版面樹的拖曳停靠、互換、整理與存檔驗證。 */
import { describe, expect, it } from 'vitest';
import { defaultLayout, isValidLayout, leaves, movePanel, normalize, removeLeaf, zoneAt, type DockNode } from '../src/ui/dock-tree';

const sum = (n: DockNode): number => (n.type === 'split' ? n.sizes.reduce((a, b) => a + b, 0) : 1);

describe('dock-tree 版面樹', () => {
  it('預設版面合法，五個面板各一次', () => {
    const d = defaultLayout();
    expect(isValidLayout(d)).toBe(true);
    expect(leaves(d).sort()).toEqual(['graph', 'mission', 'term', 'tree', 'vars']);
  });

  it('拖到右側＝在目標旁邊新開一欄', () => {
    const next = movePanel(defaultLayout(), 'mission', 'term', 'right');
    expect(isValidLayout(next)).toBe(true);
    // 同方向（row）會被攤平：term、mission、右欄
    expect(next.type === 'split' && next.dir).toBe('row');
    expect(next.type === 'split' && next.children.map((c) => (c.type === 'leaf' ? c.id : 'split'))).toEqual(['term', 'mission', 'split']);
    expect(sum(next)).toBeCloseTo(1);
  });

  it('拖到下方＝和目標上下疊', () => {
    const next = movePanel(defaultLayout(), 'mission', 'term', 'bottom');
    expect(isValidLayout(next)).toBe(true);
    expect(next.type === 'split' && next.children.length).toBe(2);
    const col = next.type === 'split' ? next.children[0] : null;
    expect(col?.type === 'split' && col.dir).toBe('col');
    expect(col && leaves(col)).toEqual(['term', 'mission']);
  });

  it('放中間＝兩個面板互換，其他不變', () => {
    const next = movePanel(defaultLayout(), 'mission', 'graph', 'center');
    expect(leaves(next)).toEqual(['graph', 'term', 'tree', 'vars', 'mission']);
  });

  it('把右欄全部搬走後，空分割會被收掉', () => {
    let l = defaultLayout();
    l = movePanel(l, 'tree', 'term', 'top');
    l = movePanel(l, 'vars', 'term', 'top');
    l = movePanel(l, 'graph', 'mission', 'bottom');
    expect(isValidLayout(l)).toBe(true);
    const json = JSON.stringify(l);
    expect(json).not.toMatch(/"children":\[\{"type":"leaf","id":"\w+"\}\]/);
  });

  it('拖到自己身上不變', () => {
    const d = defaultLayout();
    expect(movePanel(d, 'term', 'term', 'left')).toEqual(d);
  });

  it('removeLeaf + normalize 會讓只剩一個子節點的分割往上提', () => {
    const n = normalize({ type: 'split', dir: 'row', sizes: [1, 1], children: [{ type: 'leaf', id: 'term' }, { type: 'split', dir: 'row', sizes: [1, 3], children: [{ type: 'leaf', id: 'tree' }, { type: 'leaf', id: 'vars' }] }] });
    expect(n.type === 'split' && n.sizes).toEqual([0.5, 0.125, 0.375]);
    expect(removeLeaf({ type: 'leaf', id: 'term' }, 'term')).toBeNull();
  });

  it('壞掉或缺面板的存檔不採用', () => {
    expect(isValidLayout(null)).toBe(false);
    expect(isValidLayout({ type: 'leaf', id: 'term' })).toBe(false);
    expect(isValidLayout({ type: 'split', dir: 'row', sizes: [1, -1], children: [{ type: 'leaf', id: 'term' }, { type: 'leaf', id: 'tree' }] })).toBe(false);
  });

  it('zoneAt：靠邊是那一側、中間是互換', () => {
    expect(zoneAt(0.05, 0.5)).toBe('left');
    expect(zoneAt(0.95, 0.5)).toBe('right');
    expect(zoneAt(0.5, 0.1)).toBe('top');
    expect(zoneAt(0.5, 0.9)).toBe('bottom');
    expect(zoneAt(0.5, 0.5)).toBe('center');
  });
});

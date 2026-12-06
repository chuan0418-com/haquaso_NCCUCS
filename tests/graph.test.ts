import { describe, expect, it } from 'vitest';
import { newRepo, type Commit, type GitData } from '../src/engine/git';
import { GRAPH_WINDOW_SIZE, computeLayout, selectCommitWindow } from '../src/ui/graph';

function makeSyntheticGit(totalCommits: number, branchCount: number, ghostCount = 0): GitData {
  const g = newRepo('/home/apprentice', 'main');
  const branchNames = ['main'];
  for (let b = 1; b < branchCount; b++) branchNames.push(`feat-${b}`);
  g.branchOrder = [...branchNames];

  const tips: Record<string, string> = {};
  let seq = 0;
  const addCommit = (parents: string[], message: string): Commit => {
    seq++;
    const id = seq.toString(16).padStart(7, '0');
    const c: Commit = { id, parents, message, tree: { 'README.md': `v${seq}\n` }, seq };
    g.commits[id] = c;
    return c;
  };

  const root = addCommit([], 'init');
  for (const b of branchNames) tips[b] = root.id;

  const mainCount = totalCommits - ghostCount;
  while (seq < mainCount) {
    const b = branchNames[seq % branchNames.length];
    const parent = tips[b];
    if (b === 'main' && branchNames.length > 1 && seq % 25 === 0) {
      const other = branchNames[1 + ((seq / 25) % (branchNames.length - 1))];
      const c = addCommit([parent, tips[other]], `merge ${other} #${seq}`);
      tips.main = c.id;
    } else {
      const c = addCommit([parent], `${b}: commit #${seq}`);
      tips[b] = c.id;
    }
  }
  for (const b of branchNames) g.branches[b] = tips[b];

  let ghostParent = root.id;
  for (let i = 0; i < ghostCount; i++) {
    const c = addCommit([ghostParent], `abandoned #${i + 1}`);
    ghostParent = c.id;
  }

  g.seq = seq;
  g.head = { kind: 'branch', name: 'main' };
  return g;
}

describe('Git 分支圖有界滑動視窗與排版效能', () => {
  it('小型關卡（提交數 <= GRAPH_WINDOW_SIZE）不啟用分頁，原樣顯示全部提交', () => {
    const g = makeSyntheticGit(5, 2, 0);
    const win = selectCommitWindow(g);
    expect(win.isWindowed).toBe(false);
    expect(win.commits.length).toBe(5);
    expect(win.hasOlder).toBe(false);
    expect(win.hasNewer).toBe(false);
    expect(win.truncatedParents.size).toBe(0);

    const layout = computeLayout(g, win);
    expect(layout.pos.size).toBe(5);
    expect(layout.tagsAt.size).toBeGreaterThan(0);
  });

  it('1000 筆提交預設僅渲染最新一窗（48 筆），排版有界且準確標記幽靈提交與截斷父節點', () => {
    const g = makeSyntheticGit(1000, 6, 20);
    const t0 = performance.now();
    const win = selectCommitWindow(g);
    const layout = computeLayout(g, win);
    const elapsed = performance.now() - t0;

    expect(win.isWindowed).toBe(true);
    expect(win.total).toBe(1000);
    expect(win.commits.length).toBe(GRAPH_WINDOW_SIZE);
    expect(win.startIndex).toBe(1000 - GRAPH_WINDOW_SIZE);
    expect(win.endIndex).toBe(1000);
    expect(win.hasOlder).toBe(true);
    expect(win.hasNewer).toBe(false);
    expect(win.truncatedParents.size).toBeGreaterThan(0);

    expect(layout.pos.size).toBe(GRAPH_WINDOW_SIZE);
    expect(layout.width).toBeLessThan(4000);
    expect(elapsed).toBeLessThan(150);

    // 最後 20 筆為不可達幽靈提交，reachable 應排除它們
    const lastGhost = win.commits[win.commits.length - 1];
    expect(layout.reachable.has(lastGhost.id)).toBe(false);
    expect(layout.reachable.has(g.branches.main)).toBe(true);
  });

  it('支援往前翻頁瀏覽較早提交，直到最早第 1 筆仍維持有界渲染', () => {
    const g = makeSyntheticGit(500, 4, 0);

    const mid = selectCommitWindow(g, { windowEnd: 250 });
    expect(mid.commits.length).toBe(GRAPH_WINDOW_SIZE);
    expect(mid.startIndex).toBe(250 - GRAPH_WINDOW_SIZE);
    expect(mid.endIndex).toBe(250);
    expect(mid.hasOlder).toBe(true);
    expect(mid.hasNewer).toBe(true);
    expect(mid.truncatedParents.size).toBeGreaterThan(0);
    const midLayout = computeLayout(g, mid);
    expect(midLayout.pos.size).toBe(GRAPH_WINDOW_SIZE);

    const oldest = selectCommitWindow(g, { windowEnd: GRAPH_WINDOW_SIZE });
    expect(oldest.commits.length).toBe(GRAPH_WINDOW_SIZE);
    expect(oldest.startIndex).toBe(0);
    expect(oldest.endIndex).toBe(GRAPH_WINDOW_SIZE);
    expect(oldest.hasOlder).toBe(false);
    expect(oldest.hasNewer).toBe(true);
    expect(oldest.commits[0].seq).toBe(1);
    expect(oldest.truncatedParents.size).toBe(0);
    const oldestLayout = computeLayout(g, oldest);
    expect(oldestLayout.pos.size).toBe(GRAPH_WINDOW_SIZE);
  });
});

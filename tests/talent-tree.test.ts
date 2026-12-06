import { describe, expect, it } from 'vitest';
import { BASH_LABS } from '../src/game/bash-labs';
import { LEVELS, levelsOfTrack, type TrackId } from '../src/game/levels';
import {
  TALENT_TREES,
  TALENT_ZOOM_MAX,
  TALENT_ZOOM_MIN,
  clampTalentZoom,
  computeDefaultZoom,
  computeFitZoom,
  evaluateTalentTree,
  findNearestNodeInDirection,
  loadLevelViewMode,
  saveLevelViewMode,
  traceAncestorPath,
} from '../src/game/talent-tree';

const TRACKS: TrackId[] = ['unix', 'bash', 'git'];

describe('RPG 天賦樹拓撲完整性（61 關＋4 特殊節點）', () => {
  it('UNIX 30 關＋0-0、Bash 15 關＋3 腳本工坊、Git 16 關須 100% 完整出現且無重複', () => {
    const unixNodes = TALENT_TREES.unix.nodes;
    const bashNodes = TALENT_TREES.bash.nodes;
    const gitNodes = TALENT_TREES.git.nodes;

    expect(unixNodes).toHaveLength(31);
    expect(bashNodes).toHaveLength(18);
    expect(gitNodes).toHaveLength(16);

    const allLevelIdsInTree = TRACKS.flatMap((tr) =>
      TALENT_TREES[tr].nodes.filter((n) => n.kind === 'level').map((n) => n.levelId!),
    );
    expect(allLevelIdsInTree).toHaveLength(LEVELS.length);
    expect(new Set(allLevelIdsInTree).size).toBe(LEVELS.length);

    for (const tr of TRACKS) {
      const expected = new Set(levelsOfTrack(tr).map((l) => l.id));
      const actual = new Set(
        TALENT_TREES[tr].nodes.filter((n) => n.kind === 'level').map((n) => n.levelId!),
      );
      expect(actual).toEqual(expected);
    }

    // 4 個特殊節點：UNIX 0-0 與 Bash 3 題腳本工坊
    expect(unixNodes.filter((n) => n.kind === 'intro').map((n) => n.id)).toEqual(['unix-0-0']);
    const labIds = bashNodes.filter((n) => n.kind === 'bash-lab').map((n) => n.labId);
    expect(labIds).toEqual(BASH_LABS.map((l) => l.id));
  });

  it('所有天賦樹應為無斷裂邊、無孤立節點、無循環之 DAG，且節點座標不重疊', () => {
    for (const tr of TRACKS) {
      const spec = TALENT_TREES[tr];
      const ids = new Set(spec.nodes.map((n) => n.id));
      expect(ids.size).toBe(spec.nodes.length);

      // 邊的兩端皆須存在且無自環
      const children = new Map<string, string[]>();
      const inDegree = new Map<string, number>();
      for (const n of spec.nodes) {
        children.set(n.id, []);
        inDegree.set(n.id, 0);
      }
      for (const e of spec.edges) {
        expect(ids.has(e.from)).toBe(true);
        expect(ids.has(e.to)).toBe(true);
        expect(e.from).not.toBe(e.to);
        children.get(e.from)!.push(e.to);
        inDegree.set(e.to, (inDegree.get(e.to) ?? 0) + 1);
      }

      // 從所有起點（inDegree === 0）BFS 必須涵蓋 100% 節點（無孤立）
      const roots = spec.nodes.filter((n) => (inDegree.get(n.id) ?? 0) === 0).map((n) => n.id);
      expect(roots.length).toBeGreaterThanOrEqual(1);
      const visited = new Set<string>(roots);
      const q = [...roots];
      while (q.length) {
        const cur = q.shift()!;
        for (const nxt of children.get(cur) ?? []) {
          if (!visited.has(nxt)) {
            visited.add(nxt);
            q.push(nxt);
          }
        }
      }
      expect(visited.size).toBe(spec.nodes.length);

      // Kahn 拓撲排序確認無循環
      const rem = new Map(inDegree);
      const topoQ = [...roots];
      let popped = 0;
      while (topoQ.length) {
        const cur = topoQ.shift()!;
        popped++;
        for (const nxt of children.get(cur) ?? []) {
          const deg = (rem.get(nxt) ?? 0) - 1;
          rem.set(nxt, deg);
          if (deg === 0) topoQ.push(nxt);
        }
      }
      expect(popped).toBe(spec.nodes.length);

      // 所有分枝 nodeIds 皆存在且無重複
      for (const br of spec.branches) {
        expect(new Set(br.nodeIds).size).toBe(br.nodeIds.length);
        for (const nid of br.nodeIds) expect(ids.has(nid)).toBe(true);
        expect(br.title.en).not.toMatch(/[\u4e00-\u9fff]/);
        expect(br.subtitle.en).not.toMatch(/[\u4e00-\u9fff]/);
      }

      // 任意兩節點中心距離不得過近（緊湊排版同時確保圖示、星數與文字不重疊）
      for (let i = 0; i < spec.nodes.length; i++) {
        for (let j = i + 1; j < spec.nodes.length; j++) {
          const a = spec.nodes[i];
          const b = spec.nodes[j];
          const dist = Math.hypot(a.x - b.x, a.y - b.y);
          expect(dist, `${a.id} vs ${b.id}`).toBeGreaterThanOrEqual(98);
        }
      }
    }
  });

  it('三條路線皆應具備真正的分岔與匯聚結構', () => {
    // UNIX: unix-1-4 分出 4 條專精枝，4 條匯聚至 unix-7-1，再由 7-2/7-3/7-4 匯聚至 unix-7-5
    expect(TALENT_TREES.unix.edges.filter((e) => e.from === 'unix-1-4')).toHaveLength(4);
    expect(TALENT_TREES.unix.edges.filter((e) => e.to === 'unix-7-1')).toHaveLength(4);
    expect(TALENT_TREES.unix.edges.filter((e) => e.to === 'unix-7-5')).toHaveLength(3);

    // Bash: bash-1-4 分出 3 條枝（Ch2 / Ch3 / 腳本工坊），Ch2 & Ch3 匯聚至 bash-4-1
    expect(TALENT_TREES.bash.edges.filter((e) => e.from === 'bash-1-4')).toHaveLength(3);
    expect(TALENT_TREES.bash.edges.filter((e) => e.to === 'bash-4-1')).toHaveLength(2);
    expect(TALENT_TREES.bash.edges.filter((e) => e.to === 'bash-4-4')).toHaveLength(2);

    // Git: git-1-4 分出 2 條枝（Ch2 / Ch3），匯聚至 git-4-1
    expect(TALENT_TREES.git.edges.filter((e) => e.from === 'git-1-4')).toHaveLength(2);
    expect(TALENT_TREES.git.edges.filter((e) => e.to === 'git-4-1')).toHaveLength(2);
    expect(TALENT_TREES.git.edges.filter((e) => e.to === 'git-4-4')).toHaveLength(2);
  });
});

describe('RPG 天賦樹狀態計算、前置路徑預覽與導覽', () => {
  it('UNIX 狀態應隨通關進度正確切換為 cleared / available / unexplored', () => {
    // 全新玩家：0-0 與 1-1 可挑戰（0-0 為選讀不擋 1-1），其餘為未探索
    const fresh = evaluateTalentTree('unix', { completed: {}, currentLevelId: 'unix-1-1' });
    expect(fresh.nodeMap.get('unix-0-0')?.state).toBe('available');
    expect(fresh.nodeMap.get('unix-1-1')?.state).toBe('available');
    expect(fresh.nodeMap.get('unix-1-1')?.isCurrent).toBe(true);
    expect(fresh.nodeMap.get('unix-1-2')?.state).toBe('unexplored');
    expect(fresh.nodeMap.get('unix-2-1')?.state).toBe('unexplored');

    // 通關第 1 章後：四條專精枝起點應同時亮起 available，讓玩家自由挑支線
    const ch1Done = evaluateTalentTree('unix', {
      completed: {
        'unix-1-1': { stars: 3, commands: 2 },
        'unix-1-2': { stars: 3, commands: 3 },
        'unix-1-3': { stars: 2, commands: 4 },
        'unix-1-4': { stars: 3, commands: 3 },
      },
      currentLevelId: 'unix-2-1',
    });
    expect(ch1Done.nodeMap.get('unix-0-0')?.state).toBe('cleared');
    expect(ch1Done.nodeMap.get('unix-1-4')?.state).toBe('cleared');
    expect(ch1Done.nodeMap.get('unix-2-1')?.state).toBe('available');
    expect(ch1Done.nodeMap.get('unix-3-1')?.state).toBe('available');
    expect(ch1Done.nodeMap.get('unix-4-1')?.state).toBe('available');
    expect(ch1Done.nodeMap.get('unix-6-1')?.state).toBe('available');
    expect(ch1Done.nodeMap.get('unix-7-1')?.state).toBe('unexplored');
    expect(ch1Done.branches.find((b) => b.spec.id === 'unix-trunk')).toMatchObject({ done: 4, total: 4 });

    // 任一專精枝全通（例如文字偵探枝 Ch2）即點亮大咒術師終極試煉入口 unix-7-1
    const ch2Done = evaluateTalentTree('unix', {
      completed: {
        'unix-1-1': { stars: 3, commands: 2 },
        'unix-1-2': { stars: 3, commands: 3 },
        'unix-1-3': { stars: 3, commands: 3 },
        'unix-1-4': { stars: 3, commands: 3 },
        'unix-2-1': { stars: 3, commands: 3 },
        'unix-2-2': { stars: 3, commands: 3 },
        'unix-2-3': { stars: 3, commands: 3 },
        'unix-2-4': { stars: 3, commands: 3 },
      },
    });
    expect(ch2Done.nodeMap.get('unix-7-1')?.state).toBe('available');
    expect(ch2Done.edges.find((e) => e.spec.id === 'unix-2-4->unix-7-1')?.ready).toBe(true);
    expect(ch2Done.nodeMap.get('unix-7-5')?.state).toBe('unexplored');
  });

  it('Bash 腳本工坊進度應反映於實戰試煉枝節點與已點天賦數', () => {
    const ev = evaluateTalentTree('bash', {
      completed: {
        'bash-1-1': { stars: 3, commands: 2 },
        'bash-1-2': { stars: 3, commands: 2 },
        'bash-1-3': { stars: 3, commands: 2 },
        'bash-1-4': { stars: 3, commands: 2 },
      },
      bashLabSolved: { 'mana-grade': { solvedAt: 1, attempts: 1 } },
    });
    expect(ev.nodeMap.get('lab:mana-grade')?.state).toBe('cleared');
    expect(ev.nodeMap.get('lab:log-summary')?.state).toBe('available');
    expect(ev.nodeMap.get('lab:supply-total')?.state).toBe('unexplored');
    expect(ev.branches.find((b) => b.spec.id === 'bash-forge')).toMatchObject({ done: 1, total: 3 });
  });

  it('前置路徑回溯與方向鍵空間導覽應準確運作', () => {
    const path = traceAncestorPath(TALENT_TREES.unix, 'unix-2-3');
    expect([...path.nodes].sort()).toEqual([
      'unix-0-0',
      'unix-1-1',
      'unix-1-2',
      'unix-1-3',
      'unix-1-4',
      'unix-2-1',
      'unix-2-2',
      'unix-2-3',
    ]);
    expect(path.edges.has('unix-1-4->unix-2-1')).toBe(true);
    expect(path.edges.has('unix-2-2->unix-2-3')).toBe(true);
    expect(path.edges.has('unix-1-4->unix-3-1')).toBe(false);

    expect(findNearestNodeInDirection(TALENT_TREES.unix, 'unix-1-2', 'left')).toBe('unix-1-1');
    expect(findNearestNodeInDirection(TALENT_TREES.unix, 'unix-1-2', 'right')).toBe('unix-1-3');
    expect(findNearestNodeInDirection(TALENT_TREES.unix, 'unix-1-2', 'down')).toBe('unix-1-4');
    expect(findNearestNodeInDirection(TALENT_TREES.unix, 'unix-1-2', 'up')).toBe('unix-0-0');
  });

  it('關卡顯示模式預設應為天賦樹（tree）並支援切換與記憶', () => {
    expect(loadLevelViewMode()).toBe('tree');
    saveLevelViewMode('list');
    expect(loadLevelViewMode()).toBe('list');
    saveLevelViewMode('tree');
    expect(loadLevelViewMode()).toBe('tree');
  });

  it('全景總覽（computeFitZoom）與預設縮放（computeDefaultZoom）應計算合理倍率且完整容納畫布', () => {
    expect(clampTalentZoom(0.1)).toBe(TALENT_ZOOM_MIN);
    expect(clampTalentZoom(3)).toBe(TALENT_ZOOM_MAX);
    expect(clampTalentZoom(Number.NaN)).toBe(1);

    // 桌機 1440×900 可視區（約 1040×700）：全景總覽應將整棵樹（從起點到終極試煉）完整縮入畫面內
    for (const tr of TRACKS) {
      const spec = TALENT_TREES[tr];
      const fit = computeFitZoom(spec, 1040, 700);
      expect(fit).toBeGreaterThanOrEqual(TALENT_ZOOM_MIN);
      expect(fit).toBeLessThanOrEqual(1);
      expect(spec.width * fit).toBeLessThanOrEqual(1040);
      expect(spec.height * fit).toBeLessThanOrEqual(700);

      // 桌機預設縮放：應讓上方主幹與 4/3/2 條專精支線開頭節點（y <= 470）同框可見
      const def1440 = computeDefaultZoom(spec, 1040, 700);
      expect(def1440).toBeGreaterThanOrEqual(0.68);
      expect(def1440).toBeLessThanOrEqual(0.96);
      expect(470 * def1440).toBeLessThanOrEqual(700);

      const def1280 = computeDefaultZoom(spec, 880, 590);
      expect(def1280).toBeGreaterThanOrEqual(0.68);
      expect(470 * def1280).toBeLessThanOrEqual(590);
    }

    // 手機窄螢幕：維持方便點擊的 0.86 預設倍率
    expect(computeDefaultZoom(TALENT_TREES.unix, 360, 480)).toBe(0.86);
  });
});

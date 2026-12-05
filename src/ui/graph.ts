/** 時之書分支圖：每個提交是一顆時間節點，每條分支一種顏色；HEAD 標示目前所在的時刻。 */
import { ancestors, currentBranch, getStatus, headId, type GitData } from '../engine/git';
import type { Game } from '../game/game';
import { t } from '../i18n/locale';
import { ICONS, pearlSvg } from './art';
import { el, esc } from './dom';

const NS = 'http://www.w3.org/2000/svg';
const COL = 70;
const TAG_GAP = 23;
const COLORS = ['#3ee6c4', '#ff7ab6', '#ffc857', '#7cc4ff', '#b48cff', '#7ee08a', '#ff9a6b'];
const DETACHED = '#e9e4ff';
const MERGED = '#c9c2ee';
const GHOST = '#6f6895';

export interface Pos {
  x: number;
  y: number;
  lane: number;
  depth: number;
  color: string;
}

export interface TagSpec {
  key: string;
  label: string;
  color: string;
  current: boolean;
  detached: boolean;
}

export interface Layout {
  pos: Map<string, Pos>;
  lanes: number;
  laneY: number[];
  maxDepth: number;
  reachable: Set<string>;
  tagsAt: Map<string, TagSpec[]>;
  padLeft: number;
  width: number;
  height: number;
}

function svg<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number> = {}, cls = ''): SVGElementTagNameMap[K] {
  const node = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
  if (cls) node.setAttribute('class', cls);
  return node;
}

function textWidth(text: string): number {
  let w = 0;
  for (const ch of text) w += /[⺀-￿]/.test(ch) ? 13 : 7.4;
  return w;
}

function tagWidth(t: TagSpec): number {
  return textWidth(t.label) + 18 + (t.current ? 14 : 0);
}

/** 排版：分支沿著第一個父提交排成一條「道」，main 永遠在最上面；沒有分支指到的提交畫成半透明。 */
export function computeLayout(g: GitData): Layout {
  const commits = Object.values(g.commits).sort((a, b) => a.seq - b.seq);
  const depth = new Map<string, number>();
  for (const c of commits) depth.set(c.id, c.parents.length ? Math.max(...c.parents.map((p) => depth.get(p) ?? 0)) + 1 : 0);
  const mergedAt = new Map<string, number>();
  for (const c of commits) for (const p of c.parents.slice(1)) mergedAt.set(p, Math.max(mergedAt.get(p) ?? 0, depth.get(c.id)!));

  const head = headId(g);
  const reachable = new Set<string>();
  const tips = Object.values(g.branches);
  if (head) tips.push(head);
  if (g.merge) tips.push(g.merge.theirs);
  if (g.rebase) tips.push(g.rebase.origHead);
  for (const s of g.stash) tips.push(s.base);
  for (const t of tips) for (const id of ancestors(g, t)) reachable.add(id);

  const order = [...new Set([...g.branchOrder, ...Object.keys(g.branches)])].filter((b) => g.branches[b]);
  for (const m of ['master', 'main']) {
    const i = order.indexOf(m);
    if (i > 0) order.unshift(...order.splice(i, 1));
  }
  const branchColor = new Map<string, string>();
  order.forEach((b, i) => branchColor.set(b, COLORS[i % COLORS.length]));

  const lane = new Map<string, number>();
  const color = new Map<string, string>();
  const occupied: Array<Array<[number, number]>> = [];
  const fits = (l: number, a: number, b: number) => (occupied[l] ?? []).every(([x, y]) => b <= x || a >= y);
  let placedAny = false;
  const walk = (tip: string): string[] => {
    const chain: string[] = [];
    let cur: string | undefined = tip;
    while (cur && g.commits[cur] && !lane.has(cur)) {
      chain.push(cur);
      cur = g.commits[cur].parents[0];
    }
    return chain;
  };
  const place = (chain: string[], c: string) => {
    if (!chain.length) return;
    const ds = chain.map((id) => depth.get(id)!);
    const fork = g.commits[chain[chain.length - 1]].parents[0];
    const a = fork !== undefined && depth.has(fork) ? depth.get(fork)! : Math.min(...ds) - 1;
    let b = Math.max(...ds) + 1;
    for (const id of chain) b = Math.max(b, (mergedAt.get(id) ?? 0) - 1);
    let l = placedAny ? 1 : 0;
    while (!fits(l, a, b)) l++;
    (occupied[l] ??= []).push([a, b]);
    for (const id of chain) {
      lane.set(id, l);
      color.set(id, c);
    }
    placedAny = true;
  };
  for (const b of order) place(walk(g.branches[b]), branchColor.get(b)!);
  if (head) place(walk(head), DETACHED);
  if (g.merge) place(walk(g.merge.theirs), DETACHED);
  if (g.rebase) place(walk(g.rebase.origHead), MERGED);
  // 合併進來、但分支已經刪掉的提交：沿著合併提交的其他父提交往回找
  let changed = true;
  while (changed) {
    changed = false;
    for (const c of commits) {
      if (!lane.has(c.id) || !reachable.has(c.id)) continue;
      for (const p of c.parents.slice(1)) {
        if (!lane.has(p)) {
          place(walk(p), MERGED);
          changed = true;
        }
      }
    }
  }
  for (const s of g.stash) place(walk(s.base), MERGED);
  for (const c of [...commits].reverse()) if (!lane.has(c.id)) place(walk(c.id), GHOST);

  // 標籤：分離 HEAD 最靠近提交，接著是目前分支，再來是其他分支
  const tagsAt = new Map<string, TagSpec[]>();
  const addTag = (id: string, t: TagSpec) => {
    const list = tagsAt.get(id) ?? [];
    list.push(t);
    tagsAt.set(id, list);
  };
  const cur = currentBranch(g);
  if (g.head.kind === 'detached' && head) addTag(head, { key: 'HEAD', label: 'HEAD', color: '#ffc857', current: true, detached: true });
  for (const b of [...order].sort((x, y) => (x === cur ? -1 : y === cur ? 1 : 0))) {
    addTag(g.branches[b], { key: b, label: b, color: branchColor.get(b)!, current: b === cur, detached: false });
  }

  let lanes = 1;
  let maxDepth = 0;
  for (const c of commits) {
    lanes = Math.max(lanes, lane.get(c.id)! + 1);
    maxDepth = Math.max(maxDepth, depth.get(c.id)!);
  }
  const laneStack = new Array<number>(lanes).fill(0);
  for (const [id, list] of tagsAt) {
    const l = lane.get(id);
    if (l !== undefined) laneStack[l] = Math.max(laneStack[l], list.length);
  }
  const laneY: number[] = [];
  let y = 6;
  for (let l = 0; l < lanes; l++) {
    y += laneStack[l] ? 21 + laneStack[l] * TAG_GAP : 18;
    laneY[l] = y;
    y += 40;
  }

  let padLeft = 40;
  for (const [id, list] of tagsAt) {
    const d = depth.get(id) ?? 0;
    for (const t of list) padLeft = Math.max(padLeft, tagWidth(t) / 2 + 6 - d * COL);
  }

  const pos = new Map<string, Pos>();
  let right = 0;
  for (const c of commits) {
    const d = depth.get(c.id)!;
    const l = lane.get(c.id)!;
    const x = padLeft + d * COL;
    pos.set(c.id, { x, y: laneY[l], lane: l, depth: d, color: color.get(c.id)! });
    right = Math.max(right, x + 36);
    for (const t of tagsAt.get(c.id) ?? []) right = Math.max(right, x + tagWidth(t) / 2 + 8);
  }
  return { pos, lanes, laneY, maxDepth, reachable, tagsAt, padLeft, width: right, height: y + 4 };
}

function edgePath(a: { x: number; y: number }, b: { x: number; y: number }, mergeIn: boolean): string {
  if (a.y === b.y) return `M${a.x},${a.y} L${b.x},${b.y}`;
  const span = b.x - a.x;
  if (span <= COL) {
    const m = (a.x + b.x) / 2;
    return `M${a.x},${a.y} C${m},${a.y} ${m},${b.y} ${b.x},${b.y}`;
  }
  if (mergeIn) {
    const s = b.x - COL;
    return `M${a.x},${a.y} L${s},${a.y} C${s + COL / 2},${a.y} ${s + COL / 2},${b.y} ${b.x},${b.y}`;
  }
  const e = a.x + COL;
  return `M${a.x},${a.y} C${a.x + COL / 2},${a.y} ${a.x + COL / 2},${b.y} ${e},${b.y} L${b.x},${b.y}`;
}

export class GraphView {
  readonly root: HTMLElement;
  private readonly body: HTMLElement;
  private readonly info: HTMLElement;
  private readonly empty: HTMLElement;
  private readonly canvas: SVGSVGElement;
  private readonly edges: SVGGElement;
  private readonly extra: SVGGElement;
  private readonly nodesLayer: SVGGElement;
  private readonly tagsLayer: SVGGElement;
  private readonly nodes = new Map<string, SVGGElement>();
  private readonly tags = new Map<string, SVGGElement>();
  private seenEdges = new Set<string>();
  private selected: string | null = null;
  private lastGame: Game | null = null;

  constructor() {
    this.root = el('section', 'panel graph-panel');
    this.root.setAttribute('aria-label', '分支圖');
    this.root.append(el('div', 'panel-bar', `<span class="panel-icon">${ICONS.branch}</span><span class="panel-title">分支圖</span><span class="graph-legend">一顆光點＝一個時刻</span>`));
    this.body = el('div', 'graph-body');
    this.empty = el('div', 'graph-empty');
    this.canvas = svg('svg', { role: 'img', 'aria-label': '提交分支圖' }, 'graph-svg');
    const defs = svg('defs');
    defs.innerHTML = `<radialGradient id="gp" cx="36%" cy="30%" r="75%"><stop offset="0" stop-color="#9a6a48"/><stop offset=".5" stop-color="#4d2c1b"/><stop offset="1" stop-color="#26130a"/></radialGradient>`;
    this.edges = svg('g', {}, 'edges');
    this.extra = svg('g', {}, 'extra');
    this.nodesLayer = svg('g', {}, 'nodes');
    this.tagsLayer = svg('g', {}, 'tags');
    this.canvas.append(defs, this.edges, this.extra, this.nodesLayer, this.tagsLayer);
    this.body.append(this.empty, this.canvas);
    this.info = el('div', 'graph-info');
    this.root.append(this.body, this.info);
    this.canvas.addEventListener('click', (e) => {
      const node = (e.target as Element).closest<SVGGElement>('.node');
      const id = node?.dataset.id ?? null;
      this.selected = id === this.selected ? null : id;
      if (this.lastGame) this.render(this.lastGame);
    });
  }

  render(game: Game): void {
    this.lastGame = game;
    this.root.setAttribute('aria-label', t('panel.graph'));
    this.canvas.setAttribute('aria-label', t('panel.graph'));
    const legend = this.root.querySelector('.graph-legend');
    if (legend) legend.textContent = t('graph.legend');
    const g = game.world.git;
    if (!g) {
      this.showEmpty(`${pearlSvg(56)}${t('graph.noRepoHtml')}`);
      this.info.innerHTML = '';
      return;
    }
    const st = getStatus(game.world.fs, g);
    const head = headId(g);
    if (!Object.keys(g.commits).length) {
      const staged = st.staged.length;
      this.showEmpty(
        `${pearlSvg(56)}<p><b>${esc(t('graph.noCommitHead'))}</b></p><p>${staged ? t('graph.noCommitStaged', { n: staged }) : t('graph.noCommitEmpty')}</p>`,
      );
      this.renderInfo(game);
      return;
    }
    this.empty.hidden = true;
    this.canvas.style.display = '';
    if (this.selected && !g.commits[this.selected]) this.selected = null;
    const L = computeLayout(g);

    // 等待中的提交：暫存區有東西、合併或 cherry-pick 進行中
    let pending: { x: number; y: number; label: string; mark: string; from: Array<{ x: number; y: number }> } | null = null;
    const hp = head ? L.pos.get(head) : undefined;
    if (hp && !g.rebase && (g.merge || g.pick || st.staged.length)) {
      const tp = g.merge ? L.pos.get(g.merge.theirs) : undefined;
      const x = Math.max(hp.x, tp?.x ?? 0) + COL;
      const y = hp.y;
      const taken = [...L.pos.values()].some((p) => Math.abs(p.x - x) < 1 && Math.abs(p.y - y) < 1);
      if (!taken) {
        const label = g.merge
          ? st.conflicts.length
            ? t('graph.pendingMergeConflict', { n: st.conflicts.length })
            : t('graph.pendingMergeReady')
          : g.pick
            ? st.conflicts.length
              ? t('graph.pendingPickConflict', { kind: g.pick.kind })
              : t('graph.pendingPick', { kind: g.pick.kind })
            : t('graph.pendingNext');
        pending = { x, y, label, mark: g.merge || g.pick ? '?' : '+', from: [hp, ...(tp ? [tp] : [])] };
      }
    }
    const width = Math.max(L.width, pending ? pending.x + 70 : 0);
    this.canvas.setAttribute('viewBox', `0 0 ${width} ${L.height}`);
    this.canvas.setAttribute('width', String(width));
    this.canvas.setAttribute('height', String(L.height));

    // 線
    const edgeFrag = document.createDocumentFragment();
    const newEdges = new Set<string>();
    for (const c of Object.values(g.commits)) {
      const b = L.pos.get(c.id)!;
      c.parents.forEach((p, i) => {
        const a = L.pos.get(p);
        if (!a) return;
        const key = `${p}>${c.id}`;
        newEdges.add(key);
        const ghost = !L.reachable.has(c.id);
        const fresh = !this.seenEdges.has(key) && !ghost;
        const attrs: Record<string, string | number> = { d: edgePath(a, b, i > 0), stroke: i > 0 ? a.color : b.color };
        if (fresh) attrs.pathLength = 1;
        edgeFrag.append(svg('path', attrs, `edge${ghost ? ' ghost' : ''}${fresh ? ' enter' : ''}`));
      });
    }
    this.seenEdges = newEdges;
    this.edges.replaceChildren(edgeFrag);

    // 時間節點
    for (const c of Object.values(g.commits)) {
      const p = L.pos.get(c.id)!;
      let node = this.nodes.get(c.id);
      if (!node) {
        node = svg('g', {}, 'node enter');
        node.dataset.id = c.id;
        node.innerHTML = `<circle class="halo" r="21"/><g class="node-body"><circle r="14" fill="url(#gp)"/><circle class="ring" r="14" fill="none"/><ellipse cx="-4.5" cy="-5.5" rx="4" ry="2.4" fill="#fff" opacity=".35" transform="rotate(-28 -4.5 -5.5)"/></g><text class="hash" y="31">${esc(c.id.slice(0, 7))}</text><title></title>`;
        node.style.transform = `translate(${p.x}px, ${p.y}px)`;
        this.nodesLayer.append(node);
        this.nodes.set(c.id, node);
      } else {
        node.classList.remove('enter');
        node.style.transform = `translate(${p.x}px, ${p.y}px)`;
      }
      node.querySelector('.ring')!.setAttribute('stroke', p.color);
      node.querySelector('title')!.textContent = t('graph.nodeTitle', { id: c.id.slice(0, 7), msg: c.message.split('\n')[0] });
      node.classList.toggle('ghost', !L.reachable.has(c.id));
      node.classList.toggle('is-head', c.id === head);
      node.classList.toggle('selected', c.id === this.selected);
    }
    for (const [id, node] of this.nodes) {
      if (!g.commits[id]) {
        node.remove();
        this.nodes.delete(id);
      }
    }

    // 等待中的提交
    this.extra.replaceChildren();
    if (pending) {
      for (const f of pending.from) this.extra.append(svg('path', { d: edgePath(f, pending, true) }, 'edge pending-edge'));
      const ghost = svg('g', {}, 'pending');
      ghost.style.transform = `translate(${pending.x}px, ${pending.y}px)`;
      ghost.innerHTML = `<circle r="14" class="pending-dot"/><text class="pending-mark" y="5">${pending.mark}</text><text class="pending-label" y="31">${esc(pending.label)}</text>`;
      this.extra.append(ghost);
    }

    // 標籤（分支名稱與 HEAD）
    const alive = new Set<string>();
    for (const [id, list] of L.tagsAt) {
      const p = L.pos.get(id);
      if (!p) continue;
      list.forEach((tagSpec, k) => {
        alive.add(tagSpec.key);
        const w = tagWidth(tagSpec);
        const x = p.x;
        const y = p.y - 30 - k * TAG_GAP;
        let tag = this.tags.get(tagSpec.key);
        if (!tag) {
          tag = svg('g', {}, 'tag enter');
          tag.innerHTML = `<rect height="20" y="-10" rx="10"/><g class="tag-pearl"><circle r="5.5" fill="url(#gp)"/><circle r="1.6" cx="-1.6" cy="-1.8" fill="#fff" opacity=".45"/></g><text y="4.5"></text><title></title>`;
          tag.style.transform = `translate(${x}px, ${y}px)`;
          this.tagsLayer.append(tag);
          this.tags.set(tagSpec.key, tag);
        } else {
          tag.classList.remove('enter');
          tag.style.transform = `translate(${x}px, ${y}px)`;
        }
        const rect = tag.querySelector('rect')!;
        rect.setAttribute('x', String(-w / 2));
        rect.setAttribute('width', String(w));
        rect.setAttribute('fill', tagSpec.detached ? 'rgba(255,200,87,.16)' : tagSpec.color);
        rect.setAttribute('stroke', tagSpec.color);
        const pearl = tag.querySelector<SVGGElement>('.tag-pearl')!;
        pearl.style.display = tagSpec.current ? '' : 'none';
        pearl.setAttribute('transform', `translate(${-w / 2 + 11}, 0)`);
        const text = tag.querySelector('text')!;
        text.textContent = tagSpec.label;
        text.setAttribute('x', String(tagSpec.current ? 7 : 0));
        tag.classList.toggle('current', tagSpec.current);
        tag.classList.toggle('detached', tagSpec.detached);
        tag.querySelector('title')!.textContent = tagSpec.detached
          ? t('graph.tagDetached')
          : tagSpec.current
            ? t('graph.tagCurrent', { label: tagSpec.label })
            : t('graph.tagBranch', { label: tagSpec.label });
      });
    }
    for (const [key, tag] of this.tags) {
      if (!alive.has(key)) {
        tag.remove();
        this.tags.delete(key);
      }
    }
    this.renderInfo(game);

    // 讓 HEAD 保持在畫面裡
    if (hp && this.body.clientWidth) {
      const { scrollLeft, scrollTop, clientWidth, clientHeight } = this.body;
      const wantX = hp.x + 120 > scrollLeft + clientWidth || hp.x - 60 < scrollLeft ? Math.max(0, hp.x - clientWidth / 2) : scrollLeft;
      const wantY = hp.y + 50 > scrollTop + clientHeight || hp.y - 80 < scrollTop ? Math.max(0, hp.y - clientHeight / 2) : scrollTop;
      if (wantX !== scrollLeft || wantY !== scrollTop) this.body.scrollTo({ left: wantX, top: wantY, behavior: 'smooth' });
    }
  }

  private showEmpty(html: string): void {
    this.empty.hidden = false;
    this.empty.innerHTML = html;
    this.canvas.style.display = 'none';
  }

  private renderInfo(game: Game): void {
    const g = game.world.git;
    if (!g) {
      this.info.innerHTML = '';
      return;
    }
    const head = headId(g);
    const cur = currentBranch(g);
    const parts: string[] = [];
    const sel = this.selected ? g.commits[this.selected] : undefined;
    if (sel) {
      parts.push(`<span class="gi-commit"><b>${esc(sel.id)}</b> "${esc(sel.message.split('\n')[0])}"</span>`);
      parts.push(`<span class="gi-chip">${esc(t('graph.filesCount', { n: Object.keys(sel.tree).length }))}</span>`);
      if (sel.parents.length > 1) parts.push(`<span class="gi-chip">${esc(t('graph.mergeCommit'))}</span>`);
    } else if (head) {
      const c = g.commits[head];
      parts.push(
        `<span class="gi-head">HEAD</span><span class="gi-arrow">→</span>${cur ? `<span class="gi-branch">${esc(cur)}</span><span class="gi-arrow">→</span>` : `<span class="gi-chip warn">${esc(t('graph.detachedHead'))}</span>`}<span class="gi-commit"><b>${esc(head)}</b> "${esc(c.message.split('\n')[0])}"</span>`,
      );
    } else parts.push(`<span class="gi-head">HEAD</span><span class="gi-arrow">→</span><span class="gi-branch">${esc(cur ?? 'main')}</span><span class="gi-chip">${esc(t('graph.noCommits'))}</span>`);
    const st = getStatus(game.world.fs, g);
    if (st.conflicts.length) parts.push(`<span class="gi-chip bad">${esc(t('graph.conflicts', { n: st.conflicts.length }))}</span>`);
    if (st.staged.length) parts.push(`<span class="gi-chip good">${esc(t('graph.staged', { n: st.staged.length }))}</span>`);
    if (st.unstaged.length) parts.push(`<span class="gi-chip warn">${esc(t('graph.unstaged', { n: st.unstaged.length }))}</span>`);
    if (g.stash.length) parts.push(`<span class="gi-chip">stash ${g.stash.length}</span>`);
    if (g.rebase) parts.push(`<span class="gi-chip warn">${esc(t('graph.rebasing'))}</span>`);
    if (g.bisect) parts.push(`<span class="gi-chip warn">${esc(t('graph.bisecting'))}</span>`);
    this.info.innerHTML = parts.join('');
  }
}

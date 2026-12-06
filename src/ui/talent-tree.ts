/**
 * RPG 天賦樹（符文星盤）互動介面：
 * - SVG 貝茲能量連線＋星盤背景＋高光前置路徑預覽
 * - 專精分枝快捷列（顯示各分枝已點天賦數，點擊平滑捲動）
 * - 三種視覺狀態（已點亮 cleared／可挑戰 available／自由探索 unexplored），絕不鎖死跳關
 * - 固定底部 RPG 技能詳情卡（習得咒語／指令、星數、專精歸屬、「點亮此天賦」按鈕）
 * - 桌機單擊即進關；手機／觸控初次輕觸預覽、再點或按詳情卡按鈕進關；支援 Tab／方向鍵／Enter／Esc
 */
import { BASH_LABS, type BashLab, type BashLabId } from '../game/bash-labs';
import { bashLabsLabel } from './bash-labs-view';
import type { LevelProgressMap } from '../game/badges';
import { levelById, stageOf, type Level, type TrackId } from '../game/levels';
import {
  evaluateTalentTree,
  findNearestNodeInDirection,
  traceAncestorPath,
  type TalentBranchEval,
  type TalentNodeEval,
  type TalentNodeSpec,
} from '../game/talent-tree';
import { learnedLabel } from '../i18n/command-reference';
import { tLevelTitle, tStageTitle } from '../i18n/levels-en';
import { getLocale, t, tRank } from '../i18n/locale';
import { button, el, esc } from './dom';

const SVG_NS = 'http://www.w3.org/2000/svg';

export interface TalentTreeViewOptions {
  trackId: TrackId;
  completed: LevelProgressMap;
  currentLevelId?: string;
  introSeen?: boolean;
  bashLabSolved?: Record<string, unknown>;
  onSelectLevel: (level: Level) => void;
  onOpenIntro: () => void;
  onOpenBashLab: (labId: BashLabId) => void;
}

interface NodeMeta {
  title: string;
  chapterName: string;
  rank: string;
  commands: string[];
  subtitle: string;
  ctaLabel: string;
}

function svgEl<K extends keyof SVGElementTagNameMap>(
  tag: K,
  attrs: Record<string, string | number> = {},
): SVGElementTagNameMap[K] {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
  return node;
}

/** 計算兩節點之間的流暢三次貝茲能量曲線。 */
function edgePathD(from: TalentNodeSpec, to: TalentNodeSpec): string {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  if (Math.abs(dx) < 4) {
    return `M ${from.x} ${from.y} L ${to.x} ${to.y}`;
  }
  if (Math.abs(dy) < 4) {
    const midX = (from.x + to.x) / 2;
    const lift = -22;
    return `M ${from.x} ${from.y} Q ${midX} ${from.y + lift} ${to.x} ${to.y}`;
  }
  const c1y = Math.round(from.y + dy * 0.52);
  const c2y = Math.round(to.y - dy * 0.48);
  return `M ${from.x} ${from.y} C ${from.x} ${c1y}, ${to.x} ${c2y}, ${to.x} ${to.y}`;
}

function isTouchPreviewMode(): boolean {
  if (typeof window === 'undefined') return false;
  if (window.innerWidth <= 720) return true;
  return typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;
}

function findBashLab(id?: BashLabId): BashLab | undefined {
  return id ? BASH_LABS.find((l) => l.id === id) : undefined;
}

function resolveNodeMeta(ev: TalentNodeEval): NodeMeta {
  const locale = getLocale();
  const n = ev.spec;

  if (n.kind === 'intro') {
    return {
      title: t('intro.levelTitle'),
      chapterName: t('intro.chapterTitle'),
      rank: t('intro.chapterRank'),
      commands: ['Terminal', '~', '/', 'Tab', 'tldr'],
      subtitle: t('intro.chapterSub'),
      ctaLabel: t('talent.ctaIntro'),
    };
  }

  if (n.kind === 'bash-lab') {
    const lab = findBashLab(n.labId);
    const title = lab ? (locale === 'en' ? lab.title.en : lab.title.zh) : n.code;
    const sub = lab ? (locale === 'en' ? lab.subtitle.en : lab.subtitle.zh) : '';
    const cmds = lab ? [lab.scriptName, t('talent.labCases', { n: lab.cases.length })] : [];
    return {
      title,
      chapterName: bashLabsLabel(),
      rank: lab ? tRank(lab.rank) : t('talent.labRank'),
      commands: cmds,
      subtitle: sub,
      ctaLabel: ev.state === 'cleared' ? t('talent.ctaLabReplay') : t('talent.ctaLab'),
    };
  }

  const lv = n.levelId ? levelById(n.levelId) : undefined;
  const st = lv ? stageOf(lv) : undefined;
  return {
    title: lv ? tLevelTitle(lv) : n.code,
    chapterName: st ? tStageTitle(st) : '',
    rank: st ? tRank(st.rank) : '',
    commands: lv ? lv.learned.map((c) => learnedLabel(c)) : [],
    subtitle: '',
    ctaLabel: ev.state === 'cleared' ? t('talent.ctaReplay') : t('talent.ctaStart'),
  };
}

export function renderTalentTreeView(opts: TalentTreeViewOptions): HTMLElement {
  const locale = getLocale();
  const evaluated = evaluateTalentTree(opts.trackId, {
    completed: opts.completed,
    currentLevelId: opts.currentLevelId,
    introSeen: opts.introSeen,
    bashLabSolved: opts.bashLabSolved,
  });
  const { spec, nodes, nodeMap, branches, edges } = evaluated;
  const branchMap = new Map<string, TalentBranchEval>(branches.map((b) => [b.spec.id, b]));

  const root = el('div', `talent-tree-wrap track-${opts.trackId}`);

  // 1. 上方專精分枝快捷列＋狀態圖例
  const topBar = el('div', 'tt-topbar');
  const specStrip = el('div', 'tt-spec-strip');
  specStrip.setAttribute('role', 'navigation');
  specStrip.setAttribute('aria-label', t('talent.branchNavAria'));

  const legend = el(
    'div',
    'tt-legend',
    `<span class="tt-leg cleared"><i></i>${esc(t('talent.legendCleared'))}</span><span class="tt-leg available"><i></i>${esc(t('talent.legendAvailable'))}</span><span class="tt-leg unexplored"><i></i>${esc(t('talent.legendFree'))}</span>`,
  );

  // 2. 符文星盤畫布視口
  const viewport = el('div', 'tt-viewport');
  viewport.setAttribute('role', 'region');
  viewport.setAttribute('aria-label', t('talent.canvasAria'));

  const stage = el('div', 'tt-stage');
  stage.style.width = `${spec.width}px`;
  stage.style.height = `${spec.height}px`;

  // 2a. SVG 星盤底紋與能量連線層
  const svg = svgEl('svg', {
    class: 'tt-svg',
    width: spec.width,
    height: spec.height,
    viewBox: `0 0 ${spec.width} ${spec.height}`,
    'aria-hidden': 'true',
  });

  // 淡雅星盤同心環裝飾（純離線 SVG）
  const bgGroup = svgEl('g', { class: 'tt-astrolabe-bg' });
  const cx = Math.round(spec.width / 2);
  for (const [cy, r] of [
    [190, 140],
    [190, 235],
    [Math.round(spec.height * 0.52), 280],
    [spec.height - 230, 190],
  ]) {
    bgGroup.append(svgEl('circle', { cx, cy, r, class: 'tt-astro-ring' }));
  }
  svg.append(bgGroup);

  const edgeGroup = svgEl('g', { class: 'tt-edges' });
  const edgeEls = new Map<string, SVGGElement>();

  for (const edgeEval of edges) {
    const from = nodeMap.get(edgeEval.spec.from)?.spec;
    const to = nodeMap.get(edgeEval.spec.to)?.spec;
    if (!from || !to) continue;
    const branch = branchMap.get(edgeEval.spec.branchId)?.spec;
    const d = edgePathD(from, to);
    const g = svgEl('g', {
      class: `tt-edge accent-${branch?.accent ?? 'teal'}${edgeEval.lit ? ' lit' : ''}${edgeEval.ready ? ' ready' : ''}`,
      'data-edge-id': edgeEval.spec.id,
    });
    g.append(
      svgEl('path', { d, class: 'tt-edge-base' }),
      svgEl('path', { d, class: 'tt-edge-beam' }),
    );
    edgeGroup.append(g);
    edgeEls.set(edgeEval.spec.id, g);
  }
  svg.append(edgeGroup);
  stage.append(svg);

  // 2b. 分枝專精浮標（直接標示專精名稱＋已點天賦數）
  const bannerLayer = el('div', 'tt-banners');
  for (const br of branches) {
    const title = locale === 'en' ? br.spec.title.en : br.spec.title.zh;
    const sub = locale === 'en' ? br.spec.subtitle.en : br.spec.subtitle.zh;
    const banner = el(
      'div',
      `tt-branch-banner accent-${br.spec.accent}${br.done === br.total && br.total > 0 ? ' mastered' : ''}`,
      `<div class="tt-bb-row"><b>${esc(title)}</b><span class="tt-bb-pts">${br.done}/${br.total}</span></div><small>${esc(sub)}</small>`,
    );
    banner.style.left = `${br.spec.badgeX}px`;
    banner.style.top = `${br.spec.badgeY}px`;
    banner.dataset.branchBanner = br.spec.id;
    bannerLayer.append(banner);
  }
  stage.append(bannerLayer);

  // 2c. 互動符文節點層
  const nodeLayer = el('div', 'tt-nodes');
  const nodeBtns = new Map<string, HTMLButtonElement>();

  // 3. 底部固定 RPG 技能詳情卡
  const inspector = el('div', 'tt-inspector');
  inspector.setAttribute('aria-live', 'polite');

  const activateNode = (ev: TalentNodeEval): void => {
    const n = ev.spec;
    if (n.kind === 'intro') {
      opts.onOpenIntro();
      return;
    }
    if (n.kind === 'bash-lab' && n.labId) {
      opts.onOpenBashLab(n.labId);
      return;
    }
    if (n.kind === 'level' && n.levelId) {
      const lv = levelById(n.levelId);
      if (lv) opts.onSelectLevel(lv);
    }
  };

  let selectedId =
    nodes.find((n) => n.isCurrent)?.spec.id ??
    nodes.find((n) => n.spec.kind === 'level' && n.state === 'available')?.spec.id ??
    nodes[0]?.spec.id ??
    '';
  /** 手機／觸控模式防誤觸：需明確點過一次該節點才算「準備出發」，避免 focus/mouseenter 搶先觸發直接進關 */
  let armedTapId: string | null = null;

  const applyHighlight = (targetId: string): void => {
    const path = traceAncestorPath(spec, targetId);
    for (const [id, btn] of nodeBtns) {
      btn.classList.toggle('selected', id === targetId);
      btn.classList.toggle('in-path', id !== targetId && path.nodes.has(id));
      btn.setAttribute('aria-current', id === targetId ? 'true' : 'false');
    }
    for (const [edgeId, g] of edgeEls) {
      g.classList.toggle('preview-path', path.edges.has(edgeId));
    }
  };

  const renderInspector = (targetId: string): void => {
    const ev = nodeMap.get(targetId);
    if (!ev) return;
    const meta = resolveNodeMeta(ev);
    const br = branchMap.get(ev.spec.branchId);
    const brTitle = br ? (locale === 'en' ? br.spec.title.en : br.spec.title.zh) : '';
    const accent = br?.spec.accent ?? 'teal';

    const statusBadge =
      ev.state === 'cleared'
        ? ev.spec.kind === 'level'
          ? `${'★'.repeat(ev.stars)}${'☆'.repeat(3 - ev.stars)} ${t('talent.stateCleared')}`
          : `✓ ${t('talent.stateCleared')}`
        : ev.state === 'available'
          ? `◎ ${t('talent.stateAvailable')}`
          : `◇ ${t('talent.stateUnexplored')}`;

    const cmdsHtml = meta.commands.length
      ? `<div class="tt-insp-spells"><span class="tt-insp-spells-lbl">${esc(t('talent.spellsLabel'))}</span><div class="tt-spell-chips">${meta.commands
          .map((c) => `<code>${esc(c)}</code>`)
          .join('')}</div></div>`
      : '';

    const touchTip = isTouchPreviewMode() ? `<span class="tt-touch-tip">${esc(t('talent.touchHint'))}</span>` : '';

    inspector.innerHTML = '';
    inspector.className = `tt-inspector accent-${accent} state-${ev.state}`;

    const left = el(
      'div',
      'tt-insp-left',
      `<div class="tt-insp-crest shape-${ev.spec.shape}"><span>${esc(ev.spec.code)}</span></div><div class="tt-insp-main"><div class="tt-insp-kicker"><span class="tt-insp-branch">${esc(brTitle)}${br ? ` · ${br.done}/${br.total}` : ''}</span>${meta.rank ? `<span class="tt-insp-rank">${esc(meta.rank)}</span>` : ''}<span class="tt-insp-state">${esc(statusBadge)}</span></div><h3 class="tt-insp-title">${esc(meta.title)}</h3>${meta.chapterName ? `<p class="tt-insp-chapter">${esc(meta.chapterName)}${meta.subtitle ? ` — ${esc(meta.subtitle)}` : ''}</p>` : ''}${cmdsHtml}</div>`,
    );

    const right = el('div', 'tt-insp-actions');
    const cta = button(
      'btn primary tt-cta-btn',
      `<span>${esc(meta.ctaLabel)}</span><span aria-hidden="true">→</span>`,
      () => activateNode(ev),
    );
    cta.dataset.talentLaunch = ev.spec.id;
    right.append(cta);
    if (touchTip) right.insertAdjacentHTML('beforeend', touchTip);

    inspector.append(left, right);
  };

  const selectNode = (targetId: string): void => {
    if (!nodeMap.has(targetId)) return;
    selectedId = targetId;
    applyHighlight(targetId);
    renderInspector(targetId);
  };

  const scrollNodeIntoView = (targetId: string, smooth = true): void => {
    const n = nodeMap.get(targetId)?.spec;
    if (!n) return;
    const left = Math.max(0, n.x - viewport.clientWidth / 2);
    const top = Math.max(0, n.y - viewport.clientHeight * 0.42);
    if (typeof viewport.scrollTo === 'function') {
      viewport.scrollTo({ left, top, behavior: smooth ? 'smooth' : 'auto' });
    } else {
      viewport.scrollLeft = left;
      viewport.scrollTop = top;
    }
  };

  // 建立上方專精分枝快捷按鈕
  for (const br of branches) {
    const title = locale === 'en' ? br.spec.title.en : br.spec.title.zh;
    const chip = button(
      `tt-spec-chip accent-${br.spec.accent}${br.done === br.total && br.total > 0 ? ' mastered' : ''}`,
      `<span class="tt-spec-dot" aria-hidden="true"></span><span>${esc(title)}</span><b>${br.done}/${br.total}</b>`,
      () => {
        const pick =
          br.spec.nodeIds.find((id) => nodeMap.get(id)?.state === 'available') ??
          br.spec.nodeIds[0];
        if (!pick) return;
        selectNode(pick);
        scrollNodeIntoView(pick, true);
        nodeBtns.get(pick)?.focus({ preventScroll: true });
      },
    );
    chip.dataset.branchJump = br.spec.id;
    specStrip.append(chip);
  }

  // 建立每個符文節點
  for (const ev of nodes) {
    const n = ev.spec;
    const br = branchMap.get(n.branchId)?.spec;
    const meta = resolveNodeMeta(ev);
    const starsHtml =
      ev.state === 'cleared'
        ? n.kind === 'level'
          ? `<span class="tt-stars" aria-hidden="true">${'★'.repeat(ev.stars)}${'☆'.repeat(3 - ev.stars)}</span>`
          : `<span class="tt-stars tt-check" aria-hidden="true">✓</span>`
        : ev.isCurrent
          ? `<span class="tt-now-pill">${esc(t('talent.currentTag'))}</span>`
          : '';

    const ariaState =
      ev.state === 'cleared'
        ? n.kind === 'level'
          ? t('levels.starsAria', { n: ev.stars })
          : t('talent.stateCleared')
        : ev.state === 'available'
          ? t('talent.stateAvailable')
          : t('talent.stateUnexplored');

    const btn = button(
      `tt-node shape-${n.shape} state-${ev.state} accent-${br?.accent ?? 'teal'}${ev.isCurrent ? ' current' : ''}${n.kind === 'intro' ? ' is-intro' : ''}${n.kind === 'bash-lab' ? ' is-lab' : ''}`,
      `<span class="tt-medallion"><span class="tt-ring" aria-hidden="true"></span><span class="tt-code">${esc(n.code)}</span></span>${starsHtml}<span class="tt-caption">${esc(meta.title)}</span>`,
      () => {
        if (isTouchPreviewMode() && armedTapId !== n.id) {
          armedTapId = n.id;
          selectNode(n.id);
          return;
        }
        armedTapId = n.id;
        selectNode(n.id);
        activateNode(ev);
      },
      locale === 'en' ? `${n.code} ${meta.title} (${ariaState})` : `${n.code} ${meta.title}（${ariaState}）`,
    );

    btn.style.left = `${n.x}px`;
    btn.style.top = `${n.y}px`;
    btn.dataset.nodeId = n.id;
    btn.dataset.branch = n.branchId;
    btn.dataset.state = ev.state;
    btn.dataset.shape = n.shape;
    if (n.kind === 'level' && n.levelId) btn.dataset.levelId = n.levelId;
    if (n.kind === 'intro') btn.dataset.introLevel = '0-0';
    if (n.kind === 'bash-lab' && n.labId) btn.dataset.bashLabId = n.labId;
    if (ev.isCurrent) btn.dataset.autofocus = '';

    btn.addEventListener('mouseenter', () => selectNode(n.id));
    btn.addEventListener('focus', () => selectNode(n.id));
    btn.addEventListener('keydown', (e) => {
      const dirMap: Record<string, 'up' | 'down' | 'left' | 'right' | undefined> = {
        ArrowUp: 'up',
        ArrowDown: 'down',
        ArrowLeft: 'left',
        ArrowRight: 'right',
      };
      const dir = dirMap[e.key];
      if (!dir) return;
      const nextId = findNearestNodeInDirection(spec, n.id, dir);
      if (!nextId) return;
      e.preventDefault();
      selectNode(nextId);
      scrollNodeIntoView(nextId, true);
      nodeBtns.get(nextId)?.focus({ preventScroll: true });
    });

    nodeBtns.set(n.id, btn);
    nodeLayer.append(btn);
  }

  stage.append(nodeLayer);
  viewport.append(stage);

  topBar.append(specStrip, legend);
  root.append(topBar, viewport, inspector);

  if (selectedId) {
    selectNode(selectedId);
    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(() => scrollNodeIntoView(selectedId, false));
    }
  }

  return root;
}

/**
 * RPG 天賦樹（符文星盤）互動介面（視野升級版）：
 * - 桌機寬螢幕（>=1024px）採左畫布＋右側固定技能詳情欄，垂直吃滿剩餘高度；手機維持底部詳情卡
 * - 支援滑鼠按住拖曳平移（5px 門檻防誤觸點擊）、滑鼠滾輪以游標為錨點縮放（0.4～1.35）
 * - 浮動縮放控制列：−／比例％／+／「全景總覽（Fit）」／「聚焦目前（Center）」
 * - SVG 貝茲能量連線＋星盤背景＋hover／focus 前置能量路徑高光
 * - 三狀態符文（已點亮／可挑戰／未探索皆不鎖死跳關）＋專精分枝快捷列與已點天賦數
 */
import { BASH_LABS, type BashLab, type BashLabId } from '../game/bash-labs';
import { bashLabsLabel } from './bash-labs-view';
import type { LevelProgressMap } from '../game/badges';
import { levelById, stageOf, type Level, type TrackId } from '../game/levels';
import {
  TALENT_ZOOM_STEP,
  clampTalentZoom,
  computeDefaultZoom,
  computeFitZoom,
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
const DRAG_THRESHOLD_PX = 5;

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
    const lift = -20;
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

  // 1. 單行精簡專精分枝快捷列＋圖例
  const topBar = el('div', 'tt-topbar');
  const specStrip = el('div', 'tt-spec-strip');
  specStrip.setAttribute('role', 'navigation');
  specStrip.setAttribute('aria-label', t('talent.branchNavAria'));

  const legend = el(
    'div',
    'tt-legend',
    `<span class="tt-leg cleared"><i></i>${esc(t('talent.legendCleared'))}</span><span class="tt-leg available"><i></i>${esc(t('talent.legendAvailable'))}</span><span class="tt-leg unexplored"><i></i>${esc(t('talent.legendFree'))}</span>`,
  );

  // 2. 主雙欄區（桌機左畫布＋右側詳情欄；窄螢幕上下堆疊）
  const workspace = el('div', 'tt-workspace');

  // 2a. 畫布外殼（含可滾動拖曳視口＋角落浮動縮放列）
  const canvasShell = el('div', 'tt-canvas-shell');
  const viewport = el('div', 'tt-viewport');
  viewport.setAttribute('role', 'region');
  viewport.setAttribute('aria-label', t('talent.canvasAria'));

  const sizer = el('div', 'tt-stage-sizer');
  const frame = el('div', 'tt-stage-frame');
  const stage = el('div', 'tt-stage');
  stage.style.width = `${spec.width}px`;
  stage.style.height = `${spec.height}px`;

  // SVG 星盤底紋與能量連線層
  const svg = svgEl('svg', {
    class: 'tt-svg',
    width: spec.width,
    height: spec.height,
    viewBox: `0 0 ${spec.width} ${spec.height}`,
    'aria-hidden': 'true',
  });

  const bgGroup = svgEl('g', { class: 'tt-astrolabe-bg' });
  const cx = Math.round(spec.width / 2);
  for (const [cy, r] of [
    [170, 128],
    [170, 215],
    [Math.round(spec.height * 0.5), 255],
    [spec.height - 200, 175],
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

  // 分枝專精浮標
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

  // 互動符文節點層
  const nodeLayer = el('div', 'tt-nodes');
  const nodeBtns = new Map<string, HTMLButtonElement>();

  // 2b. 右側（桌機）／底部（手機）RPG 技能詳情欄
  const inspector = el('aside', 'tt-inspector');
  inspector.setAttribute('aria-live', 'polite');

  // ── 縮放與平移狀態 ──
  let zoom = 1;
  let suppressNextClick = false;
  const zoomPctEl = el('span', 'tt-zoom-pct', '100%');
  zoomPctEl.dataset.zoomValue = '100';

  const applyZoom = (nextZoom: number, anchor?: { clientX: number; clientY: number }): void => {
    const clamped = clampTalentZoom(nextZoom);
    const prevZoom = zoom;
    const vw = viewport.clientWidth;
    const vh = viewport.clientHeight;

    // 計算縮放前錨點在邏輯畫布上的位置
    let logicalX = spec.width / 2;
    let logicalY = spec.height / 2;
    let relX = vw / 2;
    let relY = vh / 2;

    if (vw > 0 && vh > 0) {
      const vpRect = viewport.getBoundingClientRect();
      const frameRect = frame.getBoundingClientRect();
      if (anchor) {
        relX = anchor.clientX - vpRect.left;
        relY = anchor.clientY - vpRect.top;
      }
      logicalX = (vpRect.left + relX - frameRect.left) / prevZoom;
      logicalY = (vpRect.top + relY - frameRect.top) / prevZoom;
    }

    zoom = clamped;
    const scaledW = Math.round(spec.width * zoom);
    const scaledH = Math.round(spec.height * zoom);
    frame.style.width = `${scaledW}px`;
    frame.style.height = `${scaledH}px`;
    stage.style.transform = `scale(${zoom})`;
    sizer.classList.toggle('is-fit', scaledW <= vw && scaledH <= vh);

    const pct = Math.round(zoom * 100);
    zoomPctEl.textContent = `${pct}%`;
    zoomPctEl.dataset.zoomValue = String(pct);
    viewport.dataset.zoom = String(zoom);

    if (anchor && vw > 0 && vh > 0) {
      const padLeft = Math.max(0, (sizer.clientWidth - scaledW) / 2);
      const padTop = Math.max(0, (sizer.clientHeight - scaledH) / 2);
      viewport.scrollLeft = Math.max(0, padLeft + logicalX * zoom - relX);
      viewport.scrollTop = Math.max(0, padTop + logicalY * zoom - relY);
    }
  };

  const scrollNodeIntoView = (targetId: string, smooth = true): void => {
    const n = nodeMap.get(targetId)?.spec;
    if (!n) return;
    const scaledW = spec.width * zoom;
    const scaledH = spec.height * zoom;
    const padLeft = Math.max(0, (sizer.clientWidth - scaledW) / 2);
    const padTop = Math.max(0, (sizer.clientHeight - scaledH) / 2);
    const left = Math.max(0, padLeft + n.x * zoom - viewport.clientWidth / 2);
    const top = Math.max(0, padTop + n.y * zoom - viewport.clientHeight * 0.42);
    if (typeof viewport.scrollTo === 'function') {
      viewport.scrollTo({ left, top, behavior: smooth ? 'smooth' : 'auto' });
    } else {
      viewport.scrollLeft = left;
      viewport.scrollTop = top;
    }
  };

  const fitOverview = (): void => {
    const vw = viewport.clientWidth || 960;
    const vh = viewport.clientHeight || 640;
    applyZoom(computeFitZoom(spec, vw, vh));
    if (typeof viewport.scrollTo === 'function') {
      viewport.scrollTo({ left: 0, top: 0, behavior: 'smooth' });
    } else {
      viewport.scrollLeft = 0;
      viewport.scrollTop = 0;
    }
  };

  const centerOnCurrent = (smooth = true): void => {
    const vw = viewport.clientWidth || 960;
    const vh = viewport.clientHeight || 640;
    applyZoom(computeDefaultZoom(spec, vw, vh));
    const focusNode = nodeMap.get(selectedId)?.spec;
    if (!focusNode) return;
    // 若焦點節點位於上半部（如 0-0 或 Ch1 主幹），桌機預設頂部對齊，一眼看盡起點主幹＋下方專精分岔
    if (vw >= 640 && focusNode.y * zoom < vh * 0.72) {
      const scaledW = spec.width * zoom;
      const padLeft = Math.max(0, (sizer.clientWidth - scaledW) / 2);
      const left = Math.max(0, padLeft + (spec.width / 2) * zoom - vw / 2);
      if (typeof viewport.scrollTo === 'function') {
        viewport.scrollTo({ left, top: 0, behavior: smooth ? 'smooth' : 'auto' });
      } else {
        viewport.scrollLeft = left;
        viewport.scrollTop = 0;
      }
      return;
    }
    scrollNodeIntoView(selectedId, smooth);
  };

  // 浮動縮放控制列（中英雙語）
  const zoomBar = el('div', 'tt-zoom-bar');
  zoomBar.setAttribute('role', 'toolbar');
  zoomBar.setAttribute('aria-label', t('talent.zoomAria'));

  const zoomOutBtn = button(
    'tt-zoom-btn',
    '−',
    () => {
      const r = viewport.getBoundingClientRect();
      applyZoom(zoom - TALENT_ZOOM_STEP, { clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 });
    },
    t('talent.zoomOut'),
  );
  zoomOutBtn.dataset.zoomAction = 'out';

  const zoomInBtn = button(
    'tt-zoom-btn',
    '+',
    () => {
      const r = viewport.getBoundingClientRect();
      applyZoom(zoom + TALENT_ZOOM_STEP, { clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 });
    },
    t('talent.zoomIn'),
  );
  zoomInBtn.dataset.zoomAction = 'in';

  const fitBtn = button(
    'tt-zoom-btn tt-zoom-text',
    esc(t('talent.zoomFit')),
    () => fitOverview(),
    t('talent.zoomFitAria'),
  );
  fitBtn.dataset.zoomAction = 'fit';

  const centerBtn = button(
    'tt-zoom-btn tt-zoom-text',
    esc(t('talent.zoomCenter')),
    () => centerOnCurrent(true),
    t('talent.zoomCenterAria'),
  );
  centerBtn.dataset.zoomAction = 'center';

  zoomBar.append(zoomOutBtn, zoomPctEl, zoomInBtn, el('span', 'tt-zoom-sep'), fitBtn, centerBtn);

  // ── 滑鼠拖曳平移（5px 門檻避免干擾節點點擊） ──
  let pointerId: number | null = null;
  let dragStartX = 0;
  let dragStartY = 0;
  let dragScrollLeft = 0;
  let dragScrollTop = 0;
  let dragging = false;

  viewport.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    pointerId = e.pointerId;
    dragStartX = e.clientX;
    dragStartY = e.clientY;
    dragScrollLeft = viewport.scrollLeft;
    dragScrollTop = viewport.scrollTop;
    dragging = false;
  });

  viewport.addEventListener('pointermove', (e) => {
    if (pointerId === null || e.pointerId !== pointerId) return;
    const dx = e.clientX - dragStartX;
    const dy = e.clientY - dragStartY;
    if (!dragging && Math.hypot(dx, dy) >= DRAG_THRESHOLD_PX) {
      dragging = true;
      viewport.classList.add('is-dragging');
      try {
        viewport.setPointerCapture(e.pointerId);
      } catch {
        /* 模擬環境不支援時忽略 */
      }
    }
    if (dragging) {
      viewport.scrollLeft = dragScrollLeft - dx;
      viewport.scrollTop = dragScrollTop - dy;
    }
  });

  const endDrag = (e: PointerEvent) => {
    if (pointerId === null || e.pointerId !== pointerId) return;
    if (dragging) {
      suppressNextClick = true;
      window.setTimeout(() => {
        suppressNextClick = false;
      }, 60);
    }
    pointerId = null;
    dragging = false;
    viewport.classList.remove('is-dragging');
    try {
      if (viewport.hasPointerCapture(e.pointerId)) viewport.releasePointerCapture(e.pointerId);
    } catch {
      /* 忽略 */
    }
  };
  viewport.addEventListener('pointerup', endDrag);
  viewport.addEventListener('pointercancel', endDrag);

  // ── 滑鼠滾輪以游標為中心平滑縮放 ──
  viewport.addEventListener(
    'wheel',
    (e) => {
      if (Math.abs(e.deltaY) < 1) return;
      e.preventDefault();
      const dir = e.deltaY < 0 ? 1 : -1;
      applyZoom(zoom + dir * TALENT_ZOOM_STEP * 0.75, { clientX: e.clientX, clientY: e.clientY });
    },
    { passive: false },
  );

  // ── 節點啟用與詳情卡 ──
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
  /** 手機／觸控模式防誤觸：需明確點過一次該節點才算「準備出發」 */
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
    if (touchTip) {
      right.insertAdjacentHTML('beforeend', touchTip);
    } else {
      right.append(el('p', 'tt-desk-hint', esc(t('talent.navHintDesktop'))));
    }

    inspector.append(left, right);
  };

  const selectNode = (targetId: string): void => {
    if (!nodeMap.has(targetId)) return;
    selectedId = targetId;
    applyHighlight(targetId);
    renderInspector(targetId);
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
        // 若正處於全景總覽極小縮放，切回舒適閱讀比例再定位該支線
        const vw = viewport.clientWidth || 960;
        const vh = viewport.clientHeight || 640;
        const minBranchZoom = computeDefaultZoom(spec, vw, vh);
        if (zoom < minBranchZoom - 0.05) applyZoom(minBranchZoom);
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
        if (suppressNextClick) return;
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

    btn.addEventListener('mouseenter', () => {
      if (!dragging) selectNode(n.id);
    });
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
  frame.append(stage);
  sizer.append(frame);
  viewport.append(sizer);
  canvasShell.append(viewport, zoomBar);

  topBar.append(specStrip, legend);
  workspace.append(canvasShell, inspector);
  root.append(topBar, workspace);

  if (selectedId) {
    selectNode(selectedId);
  }

  // 初始套用舒適縮放並對齊起點主幹＋專精分岔視野
  const initViewport = () => centerOnCurrent(false);
  if (typeof requestAnimationFrame === 'function') {
    requestAnimationFrame(() => {
      initViewport();
      // 二次校準：避免彈窗進場動畫尚未定型時 clientWidth/Height 為 0
      window.setTimeout(initViewport, 60);
    });
  } else {
    applyZoom(1);
  }

  return root;
}

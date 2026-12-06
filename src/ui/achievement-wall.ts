/**
 * 動態成就牆介面（勳章殿堂分頁）：
 * 依目前本機進度即時呈現「總進度條」、「接近解鎖・推薦下一步」、「近期達成」與可篩選的全 24 枚勳章牆，
 * 支援繁體中文／EN 即時切換、手機響應式與鍵盤操作（Tab / Enter / 方向鍵切換篩選）。
 */
import {
  buildAchievementWall,
  filterAchievementEntries,
  type AchievementAction,
  type AchievementEntry,
  type AchievementFilter,
} from '../game/achievement-wall';
import type { LevelProgressMap, RewardState } from '../game/badges';
import { t } from '../i18n/locale';
import { localReward } from '../i18n/rewards-en';
import { button, el, esc } from './dom';

export interface AchievementWallOptions {
  completed: LevelProgressMap;
  state: RewardState;
  initialFilter?: AchievementFilter;
  onFilterChange?: (filter: AchievementFilter) => void;
  onSelectLevel: (levelId: string) => void;
  onTryTerminal: (command: 'tldr') => void;
}

const FILTERS: AchievementFilter[] = ['all', 'near', 'unlocked', 'locked'];

export function renderAchievementWall(opts: AchievementWallOptions): HTMLElement {
  const root = el('div', 'ach-wall');
  const wall = buildAchievementWall(opts.completed, opts.state);
  let activeFilter: AchievementFilter = opts.initialFilter ?? 'all';

  const triggerAction = (action: AchievementAction): void => {
    if (action.kind === 'level') opts.onSelectLevel(action.levelId);
    else opts.onTryTerminal(action.command);
  };

  // 1. 總達成進度條
  const sum = wall.summary;
  const summaryEl = el(
    'div',
    'rewards-progress-summary',
    `<div class="rps-main"><div class="rps-row"><b>${esc(t('rewards.totalProgress'))}</b><span>${sum.total.current}/${sum.total.target}（${sum.total.pct}%）</span></div><div class="rps-bar" role="progressbar" aria-label="${esc(t('rewards.totalProgress'))}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${sum.total.pct}"><i style="width:${sum.total.pct}%"></i></div></div><div class="rps-subs"><div class="rps-sub"><div class="rps-row"><span>${esc(t('rewards.chapterProgress'))}</span><b>${sum.chapter.current}/${sum.chapter.target}</b></div><div class="rps-bar sm"><i style="width:${sum.chapter.pct}%"></i></div></div><div class="rps-sub"><div class="rps-row"><span>${esc(t('rewards.specialProgress'))}</span><b>${sum.special.current}/${sum.special.target}</b></div><div class="rps-bar sm special"><i style="width:${sum.special.pct}%"></i></div></div></div>`,
  );
  root.append(summaryEl);

  // 2. 動態焦點區：接近解鎖（推薦下一步）＋ 近期達成
  const highlights = el('div', 'ach-wall-highlights');

  // 2a. 接近解鎖・推薦下一步
  const nearPanel = el('section', 'ach-panel ach-near');
  nearPanel.setAttribute('aria-labelledby', 'ach-near-heading');
  const nearHead = el('div', 'ach-panel-head');
  const nearTitle = el('h3', 'ach-panel-title', esc(t('rewards.wall.nearTitle')));
  nearTitle.id = 'ach-near-heading';
  nearHead.append(nearTitle, el('p', 'ach-panel-sub', esc(t('rewards.wall.nearSub'))));
  nearPanel.append(nearHead);

  if (wall.nearUnlock.length === 0) {
    nearPanel.append(el('p', 'ach-empty', esc(t('rewards.wall.nearAllDone'))));
  } else {
    const nearList = el('div', 'ach-spot-list');
    for (const entry of wall.nearUnlock) {
      const b = localReward(entry.badge);
      const item = el('div', 'ach-spot-card');
      item.dataset.badgeId = b.id;

      const top = el(
        'div',
        'ach-spot-top',
        `<img class="pixel-art ach-spot-img" src="${b.img}" width="44" height="44" alt="" aria-hidden="true" loading="lazy" decoding="async" /><div class="ach-spot-meta"><b>${esc(b.name)}</b><span class="ach-spot-status">${esc(entry.statusText)}</span></div>`,
      );
      item.append(top);

      if (entry.progress) {
        item.append(
          el(
            'div',
            'badge-prog',
            `<div class="badge-prog-bar" role="progressbar" aria-label="${esc(b.name)}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${entry.pct}"><i style="width:${entry.pct}%"></i></div><span class="badge-prog-lbl">${esc(entry.progress.label)}</span>`,
          ),
        );
      }

      if (entry.nextStep) {
        const action = entry.nextStep;
        const cta = button(
          'btn primary sm ach-action-btn',
          `<span>${esc(action.label)}</span><span aria-hidden="true">→</span>`,
          () => triggerAction(action),
          t('rewards.wall.actionAria', { badge: b.name, action: action.label }),
        );
        cta.dataset.nextLevel = action.kind === 'level' ? action.levelId : action.command;
        item.append(cta);
      }

      nearList.append(item);
    }
    nearPanel.append(nearList);
  }

  // 2b. 近期達成
  const recentPanel = el('section', 'ach-panel ach-recent');
  recentPanel.setAttribute('aria-labelledby', 'ach-recent-heading');
  const recentHead = el('div', 'ach-panel-head');
  const recentTitle = el('h3', 'ach-panel-title', esc(t('rewards.wall.recentTitle')));
  recentTitle.id = 'ach-recent-heading';
  recentHead.append(recentTitle, el('p', 'ach-panel-sub', esc(t('rewards.wall.recentSub'))));
  recentPanel.append(recentHead);

  if (wall.recent.length === 0) {
    recentPanel.append(el('p', 'ach-empty', esc(t('rewards.wall.recentEmpty'))));
  } else {
    const recentList = el('div', 'ach-recent-list');
    wall.recent.forEach((entry, idx) => {
      const b = localReward(entry.badge);
      const latestHtml = idx === 0 ? `<span class="ach-latest-pill">${esc(t('rewards.wall.latestTag'))}</span>` : '';
      const card = el(
        'div',
        'ach-recent-card',
        `<img class="pixel-art ach-recent-img" src="${b.img}" width="42" height="42" alt="" aria-hidden="true" loading="lazy" decoding="async" /><div class="ach-recent-info"><div class="ach-recent-row"><b>${esc(b.name)}</b>${latestHtml}</div><p>${esc(b.desc)}</p></div>`,
      );
      card.dataset.badgeId = b.id;
      recentList.append(card);
    });
    recentPanel.append(recentList);
  }

  highlights.append(nearPanel, recentPanel);
  root.append(highlights);

  // 3. 篩選列（鍵盤方向鍵＋Tab／Enter 可操作）
  const filterBar = el('div', 'ach-filter-bar');
  filterBar.setAttribute('role', 'group');
  filterBar.setAttribute('aria-label', t('rewards.wall.filterAria'));

  const filterButtons: HTMLButtonElement[] = [];
  const catalogHost = el('div', 'ach-wall-catalog');

  const filterLabel = (f: AchievementFilter): string => {
    if (f === 'all') return t('rewards.wall.filterAll', { n: wall.counts.all });
    if (f === 'near') return t('rewards.wall.filterNear', { n: wall.counts.near });
    if (f === 'unlocked') return t('rewards.wall.filterUnlocked', { n: wall.counts.unlocked });
    return t('rewards.wall.filterLocked', { n: wall.counts.locked });
  };

  const renderBadgeCard = (entry: AchievementEntry): HTMLElement => {
    const b = localReward(entry.badge);
    const card = el('div', `badge-card${entry.unlocked ? ' unlocked' : ' locked'}`);
    card.dataset.badgeId = b.id;

    const progHtml = entry.progress
      ? `<div class="badge-prog"><div class="badge-prog-bar"><i style="width:${entry.pct}%"></i></div><span class="badge-prog-lbl">${esc(entry.progress.label)}</span></div>`
      : '';

    const img = el('img', 'pixel-art badge-img') as HTMLImageElement;
    img.src = b.img;
    img.width = 56;
    img.height = 56;
    img.alt = '';
    img.setAttribute('aria-hidden', 'true');
    img.loading = 'lazy';
    img.decoding = 'async';

    const info = el(
      'div',
      'badge-info',
      `<b>${esc(b.name)}</b><p>${esc(b.desc)}</p>${progHtml}`,
    );

    const footer = el('div', 'badge-card-foot');
    footer.append(
      el('span', 'badge-tag', esc(entry.unlocked ? t('rewards.unlocked') : entry.statusText)),
    );
    if (!entry.unlocked && entry.nextStep) {
      const action = entry.nextStep;
      const cta = button(
        'btn ghost sm ach-card-cta',
        esc(action.label),
        () => triggerAction(action),
        t('rewards.wall.actionAria', { badge: b.name, action: action.label }),
      );
      cta.dataset.nextLevel = action.kind === 'level' ? action.levelId : action.command;
      footer.append(cta);
    }
    info.append(footer);
    card.append(img, info);
    return card;
  };

  const renderCatalog = (): void => {
    catalogHost.innerHTML = '';
    filterButtons.forEach((btn, i) => {
      const on = FILTERS[i] === activeFilter;
      btn.classList.toggle('on', on);
      btn.setAttribute('aria-pressed', String(on));
    });

    if (activeFilter === 'all') {
      const renderGroup = (title: string, list: AchievementEntry[]) => {
        const sec = el('section', 'rewards-section');
        const got = list.filter((e) => e.unlocked).length;
        sec.append(el('h3', 'rewards-sec-title', `${esc(title)}<span>${got}/${list.length}</span>`));
        const grid = el('div', 'badge-grid');
        for (const entry of list) grid.append(renderBadgeCard(entry));
        sec.append(grid);
        return sec;
      };
      catalogHost.append(
        renderGroup(t('rewards.chapterGroup'), wall.all.filter((e) => e.badge.group === 'chapter')),
        renderGroup(t('rewards.specialGroup'), wall.all.filter((e) => e.badge.group === 'special')),
      );
      return;
    }

    const entries = filterAchievementEntries(wall, activeFilter);
    if (entries.length === 0) {
      const emptyKey =
        activeFilter === 'unlocked'
          ? 'rewards.wall.emptyUnlocked'
          : activeFilter === 'locked'
            ? 'rewards.wall.emptyLocked'
            : 'rewards.wall.emptyNear';
      catalogHost.append(el('p', 'ach-empty ach-empty-catalog', esc(t(emptyKey))));
      return;
    }

    const grid = el('div', 'badge-grid');
    for (const entry of entries) grid.append(renderBadgeCard(entry));
    catalogHost.append(grid);
  };

  FILTERS.forEach((f, idx) => {
    const btn = button(
      `ach-filter-btn${f === activeFilter ? ' on' : ''}`,
      esc(filterLabel(f)),
      () => {
        if (activeFilter === f) return;
        activeFilter = f;
        opts.onFilterChange?.(f);
        renderCatalog();
      },
    );
    btn.dataset.filter = f;
    btn.setAttribute('aria-pressed', String(f === activeFilter));
    btn.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      e.preventDefault();
      const nextIdx = (idx + (e.key === 'ArrowRight' ? 1 : -1) + FILTERS.length) % FILTERS.length;
      const target = filterButtons[nextIdx];
      target.focus();
      target.click();
    });
    filterButtons.push(btn);
    filterBar.append(btn);
  });

  renderCatalog();
  root.append(filterBar, catalogHost);
  return root;
}

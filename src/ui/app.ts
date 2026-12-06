/** 整個遊戲畫面：標題畫面（選路線）、關卡選單、任務面板、終端機、資料夾樹、分支圖與各種對話框。 */
import { complete } from '../engine/complete';
import { currentBranch, headId } from '../engine/git';
import { manLines, tldrLines } from '../engine/commands';
import { displayPath } from '../engine/path';
import { isProtectedFor } from '../engine/protect';
import { Game, type TurnResult } from '../game/game';
import { LEVELS, STAGES, TRACKS, levelById, levelLabel, levelsOfStage, levelsOfTrack, nextLevel, stageOf, trackOf, type Level, type Speaker, type TrackId } from '../game/levels';
import { load, save } from '../game/storage';
import { COMMAND_DOCS, spellName } from '../engine/docs';
import { BADGES, RewardStore, SHOP_ITEMS, type BadgeDef, type ShopItem } from '../game/badges';
import type { AchievementFilter } from '../game/achievement-wall';
import {
  SAMPLE_CUSTOM_PACK_JSON,
  SANDBOX_PRESETS,
  SANDBOX_SCENARIO_IDS,
  SANDBOX_TRACK_IDS,
  getSandboxPreset,
  listCustomSandboxes,
  registerCustomSandboxPacks,
  type BuiltinSandboxId,
  type SandboxId,
  type SandboxPreset,
} from '../game/sandbox';
import { APOTHECARY_SCENE, HERO_BANNER, ICONS, SCENE_ART, STARDUST_COIN, TRACK_ART, characterImg, cursorImg, noteSvg, pearlSvg, setActiveFlame } from './art';
import { getLocale, t, tRank, toggleLocale, type I18nKey } from '../i18n/locale';
import { SANDBOX_EN } from '../i18n/sandbox-en';
import { bilingual } from '../i18n/copy';
import { localReward } from '../i18n/rewards-en';
import { learnedLabel, localCommandDoc, referenceName } from '../i18n/command-reference';
import { tLevelClue, tLevelOutro, tLevelStory, tLevelTitle, tPlayerTitle, tSpeaker, tStageSubtitle, tStageTitle } from '../i18n/levels-en';
import { button, el, esc, rich } from './dom';
import { installPressFeedback, popIn, popOut, shake } from './motion';
import { FsTreeView, gitBadges } from './fstree';
import { GraphView } from './graph';
import { Terminal } from './terminal';
import { VarsView } from './vars';
import { OnboardingTour, hasSeenTour } from './tour';
import { Prologue, hasSeenPrologue } from './prologue';
import { buildLinuxIntroModal, hasSeenLinuxIntro, markLinuxIntroSeen } from './linux-intro';
import { VimView } from './vim-view';
import { buildWhyCardHtml } from './why';
import { renderAchievementWall } from './achievement-wall';
import { loadLevelViewMode, saveLevelViewMode, type TalentViewMode } from '../game/talent-tree';
import { renderTalentTreeView } from './talent-tree';
import { DockLayout } from './dock';
import { devGroupLabel, devGroupOf, learnedToastText, type DevGroup, type DevTab } from '../game/learned-meta';
import { deferSeedLearned, ensureDevToolsPack, isDevToolsPackLoaded, recordLearnedLazy } from '../lazy/devtools-pack';
import { ensureEnPack, isEnPackLoaded } from '../lazy/en-pack';
import { devToolsSkeleton, installImageSkeletons } from './skeleton';
import { PlacementView, placementLabel } from './placement-view';
import { loadPlacement } from '../game/placement';
import { BASH_LABS, loadBashLabProgress, type BashLabId } from '../game/bash-labs';
import { BashLabsView, bashLabsLabel } from './bash-labs-view';
import { CloudView, cloudLabel, type CloudTab } from './cloud-view';
import { cloud } from '../cloud/service';
import { cloudEnabled } from '../cloud/config';
import { restartProgress } from './local-reset-actions';

type Tab = 'mission' | 'term' | 'tree' | 'graph';

const AVATAR: Record<Speaker, () => string> = {
  cursor: () => characterImg('cursor', 42) ?? pearlSvg(40),
  king: () => characterImg('king', 42) ?? pearlSvg(40),
  bran: () => characterImg('bran', 42) ?? pearlSvg(40),
  elin: () => characterImg('elin', 42) ?? pearlSvg(40),
  baldo: () => characterImg('baldo', 42) ?? pearlSvg(40),
  mog: () => characterImg('mog', 42) ?? pearlSvg(40),
  note: () => characterImg('note', 42) ?? noteSvg(40),
};

const SPEAKER_NAME: Record<Speaker, string> = {
  cursor: '游標',
  king: '阿爾文國王',
  bran: '守望隊長布蘭',
  elin: '大魔導師艾琳',
  baldo: '首席史官巴爾多',
  mog: '老石匠莫格',
  note: '王國卷軸',
};

export class App {
  private game: Game;
  private readonly term = new Terminal();
  private readonly tree = new FsTreeView();
  private readonly graph = new GraphView();
  private readonly vars = new VarsView();
  private readonly shell: HTMLElement;
  private readonly header: HTMLElement;
  private readonly stage: HTMLElement;
  private readonly mission: HTMLElement;
  private readonly tabs: HTMLElement;
  private readonly toastHost: HTMLElement;
  private readonly achStack: HTMLElement;
  private readonly tour: OnboardingTour;
  /** 首次進站序章：首頁上的 4 步互動導引（故事＋第一個咒語＋路線與開始按鈕）。 */
  private readonly prologue = new Prologue(() => this.overlay?.querySelector<HTMLButtonElement>('.title-go')?.click());
  private readonly dock: DockLayout;
  private overlay: HTMLElement | null = null;
  /** 從首頁開對話框時，首頁留在底下：記住它和開對話框的那顆按鈕（關掉後焦點回到那裡） */
  private home: { ov: HTMLElement; openerIdx: number } | null = null;
  private accountKey = '';
  private overlayKind:
    | null
    | { kind: 'title' }
    | { kind: 'levels'; track: TrackId }
    | { kind: 'sandbox-picker' }
    | { kind: 'rewards'; tab: 'badges' | 'shop'; fromTitle: boolean }
    | { kind: 'shortcuts'; fromTitle: boolean }
    | { kind: 'devtools'; tab: DevTab; fromTitle: boolean }
    | { kind: 'linux-intro'; step: number; returnTo: 'none' | 'title' | 'unix-levels'; isFirstStart: boolean }
    | { kind: 'placement' }
    | { kind: 'bash-labs'; returnTo: 'none' | 'bash-levels' }
    | { kind: 'cloud' } = null;
  /** 雲端對話框（切語系時保留表單內容，關掉才清空） */
  private cloudView: CloudView | null = null;
  /** 程度測驗進行中的狀態（切語系時保留，關掉才清空） */
  private placement: PlacementView | null = null;
  /** Bash 腳本工坊狀態（切語系時保留草稿與測試結果，關掉才清空） */
  private bashLabsView: BashLabsView | null = null;
  private lastWinOldTitle: string | null = null;
  /** 目前對話框的關閉方式（null 代表這個對話框不能用 Esc／點外面關，例如首頁） */
  private overlayClose: (() => void) | null = null;
  private vimView: VimView | null = null;
  private tab: Tab = 'mission';
  private readonly rewards = new RewardStore();
  private badgeWallFilter: AchievementFilter = 'all';
  private lastReward: { coinsEarned: number; newBadges: BadgeDef[] } | null = null;
  private hintBtn: HTMLButtonElement | null = null;
  /** 上一次畫面顯示的子任務達成狀態（用來找出「新達成」的線索、播動畫） */
  private lastShown: boolean[] = [];
  /** 玩家自己勾選的冒險筆記（只影響畫面，過關仍只看 check） */
  private clueNotes = new Set<number>();
  /** 收起本關劇情（玩家開始輸入指令時呼叫）；沙盒或劇情已收起時不做事。 */
  private foldStory: (() => void) | null = null;
  /** 進入自由沙盒前的正式關卡，離開沙盒時可直接返回 */
  private savedCampaignLevel: Level | null = null;
  /** 開發者工具非同步載入序號，避免使用者取消後才覆蓋畫面 */
  private devToolsReqId = 0;

  constructor(private readonly root: HTMLElement) {
    this.game = new Game();
    // 雲端（有設定 Firebase 才啟用）：登入後別台裝置的進度合併回來，每關取較好的成績
    cloud.start((merged) => {
      Object.assign(this.game.progress.completed, merged.completed);
      if (this.overlayKind?.kind === 'title') this.showTitle();
    });
    cloud.subscribe(() => this.refreshAccountBtns());
    this.accountKey = `${cloud.signedIn}|${cloud.name}`;
    // 指令總表：延遲補記既有過關進度的已學指令，不佔用首屏同步初始化時間
    deferSeedLearned(() => Object.keys(this.game.progress.completed).map((id) => LEVELS.find((l) => l.id === id)?.learned ?? []));
    this.shell = el('div', 'app');
    this.header = el('header', 'topbar');
    this.stage = el('main', 'stage');
    this.mission = el('aside', 'panel mission');
    this.mission.setAttribute('aria-label', t('panel.mission'));
    this.tabs = el('nav', 'tabs');
    this.tabs.setAttribute('aria-label', bilingual('切換畫面', 'Switch panels'));
    this.toastHost = el('div', 'toasts');
    this.toastHost.setAttribute('aria-live', 'polite');
    this.achStack = el('div', 'ach-stack');
    this.achStack.setAttribute('aria-live', 'polite');

    const viz = el('div', 'viz');
    const fixedLayout = (): void => {
      viz.replaceChildren(this.tree.root, this.vars.root, this.graph.root);
      this.stage.replaceChildren(this.mission, this.term.root, viz);
    };
    fixedLayout();
    this.shell.append(this.header, this.tabs, this.stage, this.toastHost, this.achStack);
    // 桌機寬度：VS Code 式自由版面（拖曳面板換位、拖拉分隔線調整長寬）
    this.dock = new DockLayout(
      this.stage,
      { mission: this.mission, term: this.term.root, tree: this.tree.root, vars: this.vars.root, graph: this.graph.root },
      (id) => (id === 'graph' ? this.shell.dataset.track === 'git' : id === 'vars' ? this.shell.dataset.vars === 'on' : true),
      fixedLayout,
    );
    new MutationObserver(() => this.dock.refresh()).observe(this.shell, { attributes: true, attributeFilter: ['data-track', 'data-vars'] });
    this.tour = new OnboardingTour(this.shell, (t) => this.setTab(t));
    this.term.input.addEventListener('input', () => {
      if (this.tour.active) this.tour.close(true);
    });
    // 換掉 index.html 裡的開機骨架
    this.root.replaceChildren(this.shell);
    this.root.removeAttribute('aria-busy');
    installPressFeedback(this.shell);
    if (typeof document !== 'undefined') installImageSkeletons(document);

    this.buildTabs();
    this.term.onSubmit = (cmd) => this.submit(cmd);
    this.term.onCancel = () => this.game.cancelPending();
    this.term.onTab = (value) => complete(this.game.world, value);
    this.term.onShortcuts = () => {
      if (!this.overlay) this.showShortcuts();
    };
    this.tree.onNavigateDir = (cmd) => this.navigateFromMap(cmd);
    window.addEventListener('keydown', (e) => this.onGlobalKey(e));
    this.term.onLink = (name, via) => this.showDocLink(name, via);

    if (typeof document !== 'undefined') {
      document.documentElement.lang = getLocale();
      document.title = `Shell Quest · ${t('app.subtitle')}`;
    }
    this.applyAppearance();
    this.updatePanelTitles();
    this.term.refreshLocale();
    this.tree.refreshLocale();
    this.dock.refreshLocale();
    this.enterLevel(this.game.level, false, false);
    this.showTitle();
    if (getLocale() === 'en' && !isEnPackLoaded()) {
      void ensureEnPack()
        .then(() => {
          if (getLocale() === 'en') this.applyLocaleViews();
        })
        .catch(() => {
          /* 離線且尚未快取英文分包時維持安全降級文字 */
        });
    }
  }

  // ───────────── 版面 ─────────────

  private makeLangBtn(extraClass = ''): HTMLButtonElement {
    const b = button(
      `lang-btn ${extraClass}`.trim(),
      `<span class="lang-full">${esc(t('app.langDesktop'))}</span><span class="lang-short">${esc(t('app.langCompact'))}</span>`,
      () => this.switchLocale(),
      t('app.langToggleAria'),
    );
    b.dataset.locale = getLocale();
    return b;
  }

  private updatePanelTitles(): void {
    const termTitle = this.term.root.querySelector('.panel-title');
    if (termTitle) termTitle.textContent = t('panel.terminal');
    const termTip = this.term.root.querySelector('.term-tip-text');
    if (termTip) termTip.textContent = t('panel.termTip');
    const tipLink = this.term.root.querySelector<HTMLElement>('.term-tip-link');
    if (tipLink) {
      tipLink.textContent = t('shortcuts.tipLink');
      tipLink.title = t('shortcuts.tipLinkTitle');
    }
    const treeTitle = this.tree.root.querySelector('.panel-title');
    if (treeTitle) treeTitle.textContent = t('panel.tree');
    const varsTitle = this.vars.root.querySelector('.panel-title');
    if (varsTitle) varsTitle.textContent = t('panel.vars');
    const graphTitle = this.graph.root.querySelector('.panel-title');
    if (graphTitle) graphTitle.textContent = t('panel.graph');
  }

  private switchLocale(): void {
    toggleLocale();
    this.applyLocaleViews();
    if (getLocale() === 'en' && !isEnPackLoaded()) {
      void ensureEnPack()
        .then(() => {
          if (getLocale() === 'en') this.applyLocaleViews();
        })
        .catch(() => {
          /* 離線且尚未快取英文分包時維持安全降級文字 */
        });
    }
  }

  private applyLocaleViews(): void {
    this.mission.setAttribute('aria-label', t('panel.mission'));
    this.tabs.setAttribute('aria-label', bilingual('切換畫面', 'Switch panels'));
    if (typeof document !== 'undefined') {
      document.title = `Shell Quest · ${t('app.subtitle')}`;
    }
    const curOv = this.overlayKind;
    this.buildHeader();
    this.buildTabs();
    this.syncTabLabels();
    this.updatePanelTitles();
    this.term.refreshLocale();
    this.tree.refreshLocale();
    this.dock.refreshLocale();
    if (this.game.sandbox) this.renderSandboxPanel(this.game.sandbox);
    else this.renderMission();
    this.refreshTerminalBanner();
    this.refreshInlineWinCard();
    this.refresh();
    this.vimView?.refreshLocale();
    this.tour.refreshLocale();
    if (curOv) {
      if (curOv.kind === 'title') this.showTitle();
      else if (curOv.kind === 'levels') this.showLevelSelect(curOv.track);
      else if (curOv.kind === 'sandbox-picker') this.showSandboxPicker();
      else if (curOv.kind === 'rewards') this.showRewardsModal(curOv.tab, curOv.fromTitle);
      else if (curOv.kind === 'shortcuts') this.showShortcuts(curOv.fromTitle);
      else if (curOv.kind === 'devtools') this.showDevTools(curOv.tab, curOv.fromTitle);
      else if (curOv.kind === 'linux-intro') this.showLinuxIntro(curOv.returnTo, curOv.step, curOv.isFirstStart);
      else if (curOv.kind === 'placement') this.placement?.render();
      else if (curOv.kind === 'bash-labs') this.bashLabsView?.render();
      else if (curOv.kind === 'cloud') this.cloudView?.render();
    }
  }

  private levelBannerHtml(level: Level): string {
    const stage = stageOf(level);
    const track = trackOf(level);
    return `<div class="banner-chapter">${esc(t('mission.chapterTag', { track: track.name, no: stage.no, title: tStageTitle(stage) }))}<span class="rank" data-rank="${esc(stage.rank)}">${esc(tRank(stage.rank))}</span></div><div class="banner-title">${esc(levelLabel(level))} ${esc(tLevelTitle(level))}</div>`;
  }

  private sandboxPreset(id: SandboxId): SandboxPreset {
    return getSandboxPreset(id) ?? SANDBOX_PRESETS.unix;
  }

  private sandboxTitle(id: SandboxId): string {
    const preset = this.sandboxPreset(id);
    if (preset.custom) return getLocale() === 'en' ? (preset.titleEn ?? preset.title) : preset.title;
    return t(`sandbox.${id}.title` as I18nKey);
  }

  private sandboxBannerHtml(id: SandboxId): string {
    const preset = this.sandboxPreset(id);
    const kindLabel = preset.category === 'scenario' ? t('sandbox.panelTagScenario') : t('sandbox.panelTagFree');
    const sbTitle = this.sandboxTitle(id);
    return `<div class="banner-chapter">${esc(kindLabel)}<span class="rank" data-rank="沙盒">${esc(tRank('自由探索'))}</span></div><div class="banner-title">${esc(sbTitle)}</div>`;
  }

  private refreshTerminalBanner(): void {
    const banners = this.term.root.querySelectorAll<HTMLElement>('.line.banner');
    const last = banners[banners.length - 1];
    if (!last) return;
    last.innerHTML = this.game.sandbox ? this.sandboxBannerHtml(this.game.sandbox) : this.levelBannerHtml(this.game.level);
  }

  private refreshInlineWinCard(): void {
    if (this.game.sandbox || !this.game.completed || this.lastWinOldTitle === null) return;
    const cards = this.term.root.querySelectorAll<HTMLElement>('.line.win-card-line');
    const last = cards[cards.length - 1];
    if (!last) return;
    last.replaceChildren(this.buildCompleteCard(this.lastWinOldTitle));
  }

  private syncTabLabels(): void {
    const hasVars = this.game.sandbox
      ? this.sandboxPreset(this.game.sandbox).vars
      : trackOf(this.game.level).id === 'bash' || !!this.game.level.vars;
    const missionTab = this.tabs.querySelector<HTMLButtonElement>('.tab[data-tab="mission"]');
    if (missionTab) missionTab.textContent = this.game.sandbox ? t('tab.sandbox') : t('tab.mission');
    const termTab = this.tabs.querySelector<HTMLButtonElement>('.tab[data-tab="term"]');
    if (termTab) termTab.textContent = t('tab.term');
    const treeTab = this.tabs.querySelector<HTMLButtonElement>('.tab[data-tab="tree"]');
    if (treeTab) treeTab.textContent = hasVars ? t('tab.treeVars') : t('tab.tree');
    const graphTab = this.tabs.querySelector<HTMLButtonElement>('.tab[data-tab="graph"]');
    if (graphTab) graphTab.textContent = t('tab.graph');
  }

  private buildHeader(): void {
    const sandbox = this.game.sandbox;
    const sandboxPreset = sandbox ? this.sandboxPreset(sandbox) : null;
    const level = this.game.level;
    const track = sandboxPreset ? TRACKS.find((t) => t.id === sandboxPreset.track)! : trackOf(level);
    this.header.innerHTML = '';
    const brand = button('brand', `${pearlSvg(30)}<span class="brand-text"><b>Shell Quest</b><small>${esc(t('app.subtitle'))}</small></span>`, () => this.showTitle(), t('app.homeAria'));
    const sbTitle = sandbox ? this.sandboxTitle(sandbox) : '';
    const pill = sandbox
      ? button(
          'level-pill',
          `${ICONS.map}<span class="pill-text"><small>${esc(sandboxPreset?.category === 'scenario' ? t('header.sandboxLab') : t('header.sandboxFree'))}</small><b>${esc(sbTitle)}</b></span>${ICONS.chevron}`,
          () => this.showSandboxPicker(),
          t('header.switchSandbox'),
        )
      : button(
          'level-pill',
          `${ICONS.map}<span class="pill-text"><small>${esc(track.name)}・${esc(tStageTitle(stageOf(level)))}</small><b>${esc(levelLabel(level))} ${esc(tLevelTitle(level))}</b></span>${ICONS.chevron}`,
          () => this.showLevelSelect(track.id),
          t('header.openLevels'),
        );
    pill.dataset.track = track.id;
    const right = el('div', 'top-right');
    const coinBtn = button(
      'coin-pill',
      `<img class="pixel-art coin-icon" src="${STARDUST_COIN}" width="18" height="18" alt="" aria-hidden="true" /><b>${this.rewards.state.coins}</b><span class="coin-sep" aria-hidden="true">・</span><span class="coin-label">${esc(t('header.badgeLabel'))}</span><span class="coin-badges">${this.rewards.state.unlocked.length}/${BADGES.length}</span>`,
      () => {
        this.showRewardsModal('badges', false);
      },
      t('header.openRewards'),
    );
    const layoutBtn = button('layout-reset', `${ICONS.grid}<span class="layout-reset-text">${esc(t('header.layoutReset'))}</span>`, () => {
      this.dock.reset();
      this.toast(t('header.layoutResetToast'));
    }, t('header.layoutResetTitle'));
    layoutBtn.title = t('header.layoutResetTitle');
    // RPG 式選單：咒語書（圖鑑、小抄）、試煉工坊（試施法、鑑定）；帳號固定在最右邊
    const menuBtn = (group: DevGroup) =>
      button(`dev-btn ${group}-btn`, `${group === 'spellbook' ? ICONS.book : ICONS.flask}<span class="dev-btn-text">${esc(devGroupLabel(group))}</span>`, () => this.showDevTools(group === 'spellbook' ? 'catalog' : 'dry', false), devGroupLabel(group));
    const account = this.makeAccountBtn('top-account');
    right.append(
      menuBtn('spellbook'),
      menuBtn('workshop'),
      layoutBtn,
      this.makeLangBtn('top-lang'),
      coinBtn,
      el('span', 'player-title', `<small>${esc(t('header.trackTitle', { track: track.name }))}</small><b>${esc(tPlayerTitle(this.game.titleFor(track.id)))}</b>`),
      ...(account ? [account] : []),
    );
    this.header.append(brand, pill, right);
  }

  /** 右上角帳號按鈕：登入後顯示頭像字母與名稱，沒登入顯示「登入」。沒設定雲端就不顯示。 */
  private makeAccountBtn(extraClass: string): HTMLButtonElement | null {
    if (!cloudEnabled) return null;
    const name = cloud.signedIn ? cloud.name || '?' : '';
    const initial = name ? [...name][0].toUpperCase() : '';
    const b = button(
      `account-btn ${extraClass}${cloud.signedIn ? ' signed-in' : ''}`,
      cloud.signedIn
        ? `<span class="account-avatar" aria-hidden="true">${esc(initial)}</span><span class="account-name">${esc(name)}</span>`
        : `${ICONS.user}<span class="account-name">${esc(t('account.signIn'))}</span>`,
      () => this.showCloud('account'),
      cloud.signedIn ? t('account.openAria', { name }) : t('account.signIn'),
    );
    b.title = cloud.signedIn ? t('account.openAria', { name }) : t('account.signInTitle');
    return b;
  }

  /** 登入狀態變了：換掉畫面上所有帳號按鈕（頂欄、首頁） */
  private refreshAccountBtns(): void {
    const key = `${cloud.signedIn}|${cloud.name}`;
    if (key === this.accountKey) return;
    this.accountKey = key;
    for (const old of this.shell.querySelectorAll<HTMLButtonElement>('.account-btn')) {
      const cls = old.classList.contains('top-account') ? 'top-account' : 'hud-account';
      const fresh = this.makeAccountBtn(cls);
      if (fresh) old.replaceWith(fresh);
    }
  }

  private buildTabs(): void {
    const items: Array<[Tab, string]> = [
      ['mission', t('tab.mission')],
      ['term', t('tab.term')],
      ['tree', t('tab.tree')],
      ['graph', t('tab.graph')],
    ];
    this.tabs.innerHTML = '';
    for (const [id, label] of items) {
      const b = button('tab', esc(label), () => {
        this.setTab(id);
        // 手機點「終端機」分頁就直接叫出輸入框
        if (id === 'term' && window.innerWidth <= 720) this.term.focus();
      });
      b.dataset.tab = id;
      this.tabs.append(b);
    }
    this.setTab(this.tab);
  }

  private setTab(tab: Tab): void {
    this.tab = tab;
    this.stage.dataset.tab = tab;
    for (const b of this.tabs.querySelectorAll<HTMLButtonElement>('.tab')) {
      const on = b.dataset.tab === tab;
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', String(on));
      if (on) b.classList.remove('ping');
    }
  }

  private pingTab(tab: Tab): void {
    if (this.tab === tab) return;
    this.tabs.querySelector(`.tab[data-tab="${tab}"]`)?.classList.add('ping');
  }

  // ───────────── 關卡 ─────────────

  private enterLevel(level: Level, fresh: boolean, allowTour = true): void {
    this.closeVim();
    this.tour.close(false);
    const restarted = fresh || this.game.sandbox !== null || this.game.level.id !== level.id;
    if (restarted) this.game.start(level);
    this.savedCampaignLevel = level;
    this.loadClueNotes(restarted);
    save('lastLevel', level.id);
    delete this.shell.dataset.sandbox;
    this.shell.dataset.track = trackOf(level).id;
    const hasVars = trackOf(level).id === 'bash' || !!level.vars;
    this.shell.dataset.vars = hasVars ? 'on' : 'off';
    this.syncTabLabels();
    this.vars.reset();
    this.buildHeader();
    this.renderMission();
    this.term.clear();
    this.term.setContinuation(false);
    this.term.setConfirmMode(false);
    this.lastWinOldTitle = null;
    this.lastReward = null;
    this.term.printHtml('banner', this.levelBannerHtml(level));
    if (this.game.history.length) {
      const count = this.game.history.length;
      this.term.print([{ text: bilingual(`（已載入這一關的進度：你下過 ${count} 個指令）`, `Level progress restored (${count} commands).`), kind: 'dim' }]);
    }
    this.refresh();
    this.setTab('mission');
    if (allowTour) this.maybeStartTour();
  }

  private maybeStartTour(): void {
    if (this.game.sandbox || this.overlay) return;
    if (!hasSeenTour()) {
      this.shell.querySelectorAll('.overlay.leaving').forEach((n) => n.remove());
      this.tour.start();
    }
  }

  /** 進入自由沙盒／實戰演練模式：無目標、不算星、不給幣、不解勳章，側欄提供情境方向、純閱讀咒語手冊與重置世界。 */
  private enterSandbox(id: SandboxId): void {
    this.closeVim();
    this.tour.close(false);
    if (!this.game.sandbox) this.savedCampaignLevel = this.game.level;
    this.game.startSandbox(id);
    this.closeOverlay();
    const preset = this.sandboxPreset(id);
    const track = preset.track;
    this.shell.dataset.sandbox = 'on';
    this.shell.dataset.track = track;
    const hasVars = preset.vars;
    this.shell.dataset.vars = hasVars ? 'on' : 'off';
    this.syncTabLabels();
    this.vars.reset();
    this.buildHeader();
    this.renderSandboxPanel(id);
    this.term.setContinuation(false);
    this.term.setConfirmMode(false);
    this.term.clear();
    this.lastWinOldTitle = null;
    this.lastReward = null;
    this.term.printHtml('banner', this.sandboxBannerHtml(id));
    this.refresh();
    this.setTab('mission');
    this.term.focus();
  }

  private renderSandboxPanel(id: SandboxId): void {
    const preset = this.sandboxPreset(id);
    const track = preset.track;
    this.mission.innerHTML = '';
    this.hintBtn = null;
    const sceneSrc = SCENE_ART[preset.scene];
    const sbTitle = this.sandboxTitle(id);
    const badgeTag = tRank(preset.category === 'scenario' ? '實戰演練' : '無目標');
    const head = el(
      'div',
      'mission-head',
      `${sceneSrc ? `<div class="mission-scene"><img class="pixel-art" src="${sceneSrc}" alt="" aria-hidden="true" loading="lazy" decoding="async" /></div>` : ''}<div class="chapter-tag">${esc(preset.category === 'scenario' ? t('sandbox.panelTagScenario') : t('sandbox.panelTagFree'))}<span class="rank" data-rank="沙盒">${esc(badgeTag)}</span></div><h1 class="level-title">${esc(sbTitle)}</h1>`,
    );
    const english = getLocale() === 'en';
    const content = preset.custom
      ? { intro: english ? (preset.introEn ?? preset.intro) : preset.intro, goals: english ? (preset.goalsEn ?? preset.goals) : preset.goals }
      : english
        ? SANDBOX_EN[id as BuiltinSandboxId]
        : preset;
    const note = el('p', 'sb-intro', rich(content.intro));

    // 實戰場景建議練習方向（只描述目標，絕不洩漏完整指令）
    let goalsSec: HTMLElement | null = null;
    if (content.goals?.length) {
      goalsSec = el('section', 'sb-goals');
      goalsSec.innerHTML = `<div class="notes-head"><h2>${esc(t('sandbox.goalsTitle'))}</h2><span class="notes-count">${esc(t('sandbox.goalsCount'))}</span></div><ul class="sb-goal-list">${content.goals.map((g) => `<li>${esc(g)}</li>`).join('')}</ul>`;
    }

    const switcher = el('div', 'sb-switcher');
    const trackRow = el('div', 'sb-tracks');
    trackRow.append(el('span', 'sb-group-lbl', esc(t('sandbox.baseLabel'))));
    for (const tid of SANDBOX_TRACK_IDS) {
      const tr = TRACKS.find((x) => x.id === tid)!;
      trackRow.append(
        button(`btn sm ${tid === id ? 'primary' : 'ghost'}`, esc(tr.name), () => {
          this.enterSandbox(tid);
        }),
      );
    }
    const scenRow = el('div', 'sb-tracks sb-scenarios');
    scenRow.append(el('span', 'sb-group-lbl', esc(t('sandbox.scenarioLabel'))));
    for (const sid of SANDBOX_SCENARIO_IDS) {
      scenRow.append(
        button(`btn sm ${sid === id ? 'primary' : 'ghost'}`, esc(t(`sandbox.short.${sid}` as I18nKey)), () => {
          this.enterSandbox(sid);
        }),
      );
    }
    switcher.append(trackRow, scenRow);
    const customList = listCustomSandboxes();
    if (customList.length) {
      const custRow = el('div', 'sb-tracks sb-scenarios');
      custRow.append(el('span', 'sb-group-lbl', esc(t('sandbox.customLabel'))));
      for (const cp of customList) {
        const label = english ? (cp.titleEn ?? cp.title) : cp.title;
        custRow.append(
          button(`btn sm ${cp.id === id ? 'primary' : 'ghost'}`, esc(label), () => {
            this.enterSandbox(cp.id);
          }),
        );
      }
      switcher.append(custRow);
    }

    const actions = el('div', 'mission-actions');
    actions.append(
      button('btn ghost', `${ICONS.restart}<span>${esc(preset.category === 'scenario' ? t('sandbox.resetScenario') : t('sandbox.resetWorld'))}</span>`, () => {
        this.enterSandbox(id);
        this.toast(t('sandbox.resetToast'));
      }),
      button('btn', `${ICONS.map}<span>${esc(t('sandbox.backCampaign'))}</span>`, () => {
        this.enterLevel(this.savedCampaignLevel ?? LEVELS[0], false);
        this.term.focus();
      }),
    );

    // 咒語說明側欄（純閱讀，顯示 tldr 與範例，絕不自動填入終端機）
    const docsSec = el('section', 'sb-docs');
    docsSec.innerHTML = `<div class="notes-head"><h2>${esc(t('sandbox.docsTitle'))}</h2><span class="notes-count">${esc(t('sandbox.docsSub'))}</span></div>`;
    const list = el('div', 'sb-doc-list');
    const docs = COMMAND_DOCS.filter((d) => d.group === track || (track === 'bash' && d.group === 'unix') || d.group === 'game');
    const seenDocNames = new Set(docs.map((d) => d.name));
    if (preset.extraDocs?.length) {
      for (const ed of preset.extraDocs) {
        if (seenDocNames.has(ed.name)) continue;
        const det = el('details', 'sb-doc');
        const reference = localCommandDoc({ ...ed, usage: ed.name });
        const label = !english && ed.spell ? `<code>${esc(ed.name)}</code> <span class="sb-spell">｜${esc(ed.spell)}</span>` : `<code>${esc(reference.name)}</code>`;
        const exHtml = ed.examples.map((e, i) => `<div class="sb-ex"><small>${esc(english ? t('sandbox.example', { n: i + 1 }) : e.desc)}</small><code>${esc(e.cmd)}</code></div>`).join('');
        det.innerHTML = `<summary>${label}</summary><div class="sb-doc-body"><p>${esc(reference.desc ?? '')}</p>${exHtml}</div>`;
        list.append(det);
      }
    }
    for (const d of docs) {
      const det = el('details', 'sb-doc');
      const reference = localCommandDoc(d);
      const label = !english && d.spell ? `<code>${esc(d.name)}</code> <span class="sb-spell">｜${esc(d.spell)}</span>` : `<code>${esc(reference.name)}</code>`;
      const exHtml = (d.tldr?.length ? d.tldr : d.example ? [{ desc: d.usage, cmd: d.example }] : [])
        .map((e, i) => `<div class="sb-ex"><small>${esc(english ? t('sandbox.example', { n: i + 1 }) : e.desc)}</small><code>${esc(e.cmd)}</code></div>`)
        .join('');
      det.innerHTML = `<summary>${label}</summary><div class="sb-doc-body"><p>${esc(reference.desc ?? '')}</p>${exHtml}</div>`;
      list.append(det);
    }
    docsSec.append(list);
    this.mission.append(head, note, ...(goalsSec ? [goalsSec] : []), switcher, actions, docsSec);
  }

  private showSandboxPicker(importStatus?: { ok: boolean; text: string }): void {
    const box = el('div', 'modal sb-picker');
    const head = el('div', 'modal-head', `<h2>${esc(t('sandbox.modalTitle'))}</h2>`);
    head.append(button('icon-btn', ICONS.close, () => this.dismiss(), t('levels.close')));
    const desc = el('p', 'sb-picker-desc', esc(t('sandbox.modalDesc')));

    const baseHead = el('h3', 'sb-picker-sub', esc(t('sandbox.baseHeading')));
    const baseGrid = el('div', 'sb-picker-grid');
    for (const tid of SANDBOX_TRACK_IDS) {
      const b = button('sb-pick-card', `<b>${esc(t(`sandbox.${tid}.title` as I18nKey))}</b><span>${esc(t(`sandbox.${tid}.subtitle` as I18nKey))}</span>`, () => {
        this.enterSandbox(tid);
      });
      b.dataset.sandboxId = tid;
      baseGrid.append(b);
    }

    const scenHead = el('h3', 'sb-picker-sub', esc(t('sandbox.scenarioHeading')));
    const scenGrid = el('div', 'sb-picker-grid');
    for (const sid of SANDBOX_SCENARIO_IDS) {
      const b = button('sb-pick-card scenario', `<b>${esc(t(`sandbox.${sid}.title` as I18nKey))}</b><span>${esc(t(`sandbox.${sid}.subtitle` as I18nKey))}</span>`, () => {
        this.enterSandbox(sid);
      });
      b.dataset.sandboxId = sid;
      scenGrid.append(b);
    }

    const customNodes: HTMLElement[] = [];
    const loadedCustom = listCustomSandboxes();
    if (loadedCustom.length) {
      const en = getLocale() === 'en';
      customNodes.push(el('h3', 'sb-picker-sub', esc(t('sandbox.customGroup', { n: loadedCustom.length }))));
      const cGrid = el('div', 'sb-picker-grid');
      for (const cp of loadedCustom) {
        const title = en ? (cp.titleEn ?? cp.title) : cp.title;
        const sub = en ? (cp.subtitleEn ?? cp.subtitle) : cp.subtitle;
        const b = button('sb-pick-card scenario custom-pack', `<b>${esc(title)}</b><span>${esc(sub)}</span>`, () => {
          this.enterSandbox(cp.id);
        });
        b.dataset.sandboxId = cp.id;
        cGrid.append(b);
      }
      customNodes.push(cGrid);
    }

    // 動態載入自訂 JSON 場景包（純前端離線解析，支援單一物件或 { packs: [...] }）
    const customSec = el('section', 'sb-custom-loader');
    customSec.innerHTML = `<h3 class="sb-picker-sub">${esc(t('sandbox.customHeading'))}</h3><p class="sb-custom-desc">${esc(t('sandbox.customDesc'))}</p>`;
    const fileInput = el('input', 'sb-file-input');
    fileInput.type = 'file';
    fileInput.accept = '.json,application/json';
    fileInput.hidden = true;
    const handleImportText = (rawText: string) => {
      const res = registerCustomSandboxPacks(rawText);
      if (res.ok) {
        this.showSandboxPicker({ ok: true, text: t('sandbox.customLoaded', { n: res.added.length }) });
      } else {
        this.showSandboxPicker({ ok: false, text: getLocale() === 'en' ? res.errorEn : res.error });
      }
    };
    fileInput.addEventListener('change', () => {
      const file = fileInput.files?.[0];
      if (!file) return;
      void file.text().then(handleImportText).catch(() => {
        this.showSandboxPicker({ ok: false, text: bilingual('讀取檔案失敗，請重試。', 'Failed to read file. Please try again.') });
      });
    });

    const btnRow = el('div', 'sb-custom-actions');
    btnRow.append(
      button('btn sm primary sb-import-btn', `${ICONS.upload}<span>${esc(t('sandbox.customImportBtn'))}</span>`, () => fileInput.click()),
      button('btn sm sb-sample-btn', `${ICONS.box}<span>${esc(t('sandbox.customSampleBtn'))}</span>`, () => handleImportText(SAMPLE_CUSTOM_PACK_JSON)),
    );
    const tpl = el(
      'details',
      'sb-json-template',
      `<summary>${esc(t('sandbox.customTemplateBtn'))}</summary><pre class="sb-json-pre">${esc(SAMPLE_CUSTOM_PACK_JSON)}</pre>`,
    );
    customSec.append(fileInput, btnRow);
    if (importStatus) {
      const msg = el('div', `sb-import-status ${importStatus.ok ? 'ok' : 'err'}`, esc(importStatus.text));
      msg.setAttribute('role', 'status');
      customSec.append(msg);
    }
    customSec.append(tpl);

    box.append(head, desc, baseHead, baseGrid, scenHead, scenGrid, ...customNodes, customSec);
    this.openOverlay(box, 'center', t('sandbox.modalTitle'));
    this.overlayKind = { kind: 'sandbox-picker' };
  }

  /** 讀過劇情的關卡 id（重進時劇情預設收起）。 */
  private storyRead(): string[] {
    const ids = load<string[]>('storyRead', []);
    return Array.isArray(ids) ? ids : [];
  }

  private markStoryRead(id: string): void {
    const ids = this.storyRead();
    if (!ids.includes(id)) save('storyRead', [...ids, id].slice(-500));
  }

  /** 任務區的 ? 選單：導覽、Linux 簡介。點選單外任何地方就關起來。 */
  private buildHelpMenu(): HTMLElement {
    const menu = el('details', 'help-menu');
    menu.innerHTML = `<summary class="help-menu-btn" aria-label="${esc(t('mission.helpAria'))}" title="${esc(t('mission.helpLabel'))}">?</summary>`;
    const pop = el('div', 'help-menu-pop', `<span class="help-menu-label">${esc(t('mission.helpLabel'))}</span>`);
    const close = (): void => {
      menu.open = false;
    };
    pop.append(
      button('flow-help-btn tour-replay-btn', `${ICONS.compass}<span>${esc(t('mission.tour'))}</span>`, () => (close(), this.tour.start()), t('mission.tourAria')),
      button('flow-help-btn intro-replay-btn', `${ICONS.terminal}<span>${esc(t('mission.linuxIntro'))}</span>`, () => (close(), this.showLinuxIntro('none', 0, false)), t('mission.linuxIntroAria')),
      button('flow-help-btn restart-progress-btn', `${ICONS.restart}<span>${esc(bilingual('重新開始進度', 'Restart progress'))}</span>`, () => (close(), void restartProgress())),
    );
    menu.append(pop);
    const outside = (e: Event): void => {
      if (!menu.contains(e.target as Node)) close();
    };
    menu.addEventListener('toggle', () => {
      if (menu.open) document.addEventListener('pointerdown', outside, true);
      else document.removeEventListener('pointerdown', outside, true);
    });
    menu.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && menu.open) {
        e.stopPropagation();
        close();
        menu.querySelector('summary')?.focus();
      }
    });
    return menu;
  }

  private renderMission(): void {
    const { level } = this.game;
    const stage = stageOf(level);
    this.mission.innerHTML = '';
    const sceneSrc = level.scene ? SCENE_ART[level.scene] : undefined;
    // 路線與章節名已經在頂部列的關卡按鈕上，這裡只留關卡標題與段位
    const head = el(
      'div',
      'mission-head',
      `${sceneSrc ? `<div class="mission-scene"><img class="pixel-art" src="${sceneSrc}" alt="" aria-hidden="true" loading="lazy" decoding="async" /></div>` : ''}<h1 class="level-title"><span class="level-no">${esc(levelLabel(level))}</span>${esc(tLevelTitle(level))}<span class="rank" data-rank="${esc(stage.rank)}">${esc(tRank(stage.rank))}</span></h1>`,
    );
    // 「怎麼玩」（導覽、Linux 簡介）收進章節列右側的 ? 小選單，不再佔一整塊版面
    head.append(this.buildHelpMenu());
    // 目前目標：小螢幕讀劇情時固定在任務區頂端，隨時知道下一步要做什麼
    const nowGoal = button('now-goal', '', () => notes.scrollIntoView({ behavior: 'smooth', block: 'start' }));
    nowGoal.hidden = true;
    // STEP 1 劇情：第一次進關卡展開；讀完（按「讀完了」或開始輸入指令）就收成一行，之後重進這關也維持收起
    const story = el('details', 'story');
    const storyLines = tLevelStory(level);
    story.open = !this.storyRead().includes(level.id);
    const langNote = t('mission.storyLangNote');
    story.innerHTML = `<summary class="step-head"><span class="step-pill">STEP 1</span><span class="step-title">${esc(t('mission.step1Title'))}</span><span class="step-sub step-sub-folded">${esc(t('mission.storyFolded', { n: storyLines.length }))}</span></summary>${langNote ? `<div class="story-lang-note">${esc(langNote)}</div>` : ''}`;
    // 對話像 RPG 對話框一次一句：所有句子疊在同一格（高度＝最長那句）。
    // 也可以「全部顯示」改成整串列出；讀過的關卡直接整串列出。
    const list = el('div', 'story-list');
    const says = storyLines.map((d) => el('div', `say say-${d.who}`, `<div class="avatar">${AVATAR[d.who]()}</div><div class="bubble"><div class="who">${esc(tSpeaker(d.who, SPEAKER_NAME[d.who]))}</div><p>${rich(d.text)}</p></div>`));
    list.append(...says);
    const foldStory = (): void => {
      this.markStoryRead(level.id);
      if (story.isConnected) story.open = false;
    };
    const doneReading = button('btn sm primary story-done', `<span>${esc(t('mission.storyDone'))}</span>`, () => {
      foldStory();
      notes.scrollIntoView({ behavior: 'smooth', block: 'start' });
      this.focusActiveInput();
    });
    const pager = el('div', 'story-pager');
    const allBtn = button('story-all', esc(t('mission.storyAll')), () => showAll());
    const prevBtn = button('btn sm ghost story-prev', '‹', () => go(cur - 1), t('mission.storyPrev'));
    const progress = el('span', 'story-progress');
    progress.setAttribute('aria-live', 'polite');
    const nextBtn = button('btn sm primary story-next', `<span>${esc(t('mission.storyNext'))}</span> ›`, () => go(cur + 1));
    // 「繼續」和「讀完了」疊在同一格，寬度取較寬者，切換時旁邊的按鈕也不會被推動
    const act = el('span', 'story-act');
    act.append(nextBtn, doneReading);
    pager.append(allBtn, prevBtn, progress, act);
    let cur = 0;
    const go = (n: number): void => {
      cur = Math.max(0, Math.min(n, says.length - 1));
      says.forEach((s, i) => s.classList.toggle('off', i !== cur));
      const last = cur === says.length - 1;
      prevBtn.disabled = cur === 0;
      progress.textContent = `${cur + 1}/${says.length}`;
      nextBtn.classList.toggle('off', last);
      doneReading.classList.toggle('off', !last);
      // 按鈕位置不變；最後一句時「繼續」換成「讀完了」，焦點跟著移過去
      if (last && document.activeElement === nextBtn) doneReading.focus({ preventScroll: true });
    };
    const showAll = (): void => {
      list.classList.remove('paged');
      says.forEach((s) => s.classList.remove('off'));
      story.classList.add('story-all-mode');
      nextBtn.classList.add('off');
      doneReading.classList.remove('off');
    };
    if (story.open && says.length > 1) {
      list.classList.add('paged');
      go(0);
    } else showAll();
    // 收起後再點開重看：直接整串列出
    story.addEventListener('toggle', () => {
      if (story.open && this.storyRead().includes(level.id)) showAll();
    });
    // 按鈕列放在對話「上方」：對話展開（全部顯示、重新點開）時內容往下長，按鈕不會被推走
    story.append(pager, list);
    story.addEventListener('toggle', () => this.updateNowGoal());
    this.foldStory = () => {
      if (story.isConnected && story.open) foldStory();
    };
    // 冒險筆記：只顯示劇情式線索（clue），絕不顯示含指令的 objective.text
    const notes = el('section', 'quest-notes');
    notes.setAttribute('aria-labelledby', 'notes-title');
    notes.innerHTML = `<div class="notes-head"><span class="step-pill step-2">STEP 2</span><h2 id="notes-title">${esc(t('mission.step2Title'))}</h2><span class="notes-count"></span></div>`;
    const ol = el('ol', 'clue-list');
    level.objectives.forEach((_o, i) => {
      const li = el('li', 'clue');
      const input = el('input', 'clue-check');
      input.type = 'checkbox';
      input.id = `clue-${i}`;
      input.dataset.i = String(i);
      const clueText = tLevelClue(level, i);
      const row = el(
        'label',
        'clue-row',
        `<span class="clue-mark" aria-hidden="true"></span><span class="clue-text">${clueText ? rich(clueText) : `<span class="clue-unknown">${esc(t('mission.clueUnknown'))}</span>`}</span><span class="clue-tag"></span>`,
      );
      row.htmlFor = input.id;
      li.append(input, row);
      ol.append(li);
    });
    ol.addEventListener('change', (e) => this.onClueToggle(e));
    notes.append(ol);
    // 操作說明只給剛開始玩的人看；過了前幾關就不再重複
    if (Object.keys(this.game.progress.completed).length === 0) notes.append(el('p', 'notes-tip', esc(t('mission.notesTip'))));
    const actions = el('div', 'mission-actions mission-sticky');
    this.hintBtn = button('btn hint-btn', '', () => this.showHint());
    actions.append(this.hintBtn, button('btn ghost', `${ICONS.restart}<span>${esc(t('mission.restart'))}</span>`, () => this.restartLevel()));
    if (trackOf(level).id === 'bash') {
      const labsBtn = button(
        'btn bash-labs-entry',
        `${ICONS.flask}<span>${esc(bashLabsLabel())}</span>`,
        () => this.showBashLabs(undefined, 'none'),
      );
      labsBtn.dataset.bashLabsEntry = 'mission';
      actions.append(labsBtn);
    }
    const hintBox = el('div', 'hint-box');
    hintBox.hidden = true;
    // 純新手首次進 UNIX 1-1：不阻擋、不強迫的輕量 Linux 環境介紹引導條
    const isFreshUnix1 = level.id === 'unix-1-1' && !hasSeenLinuxIntro() && Object.keys(this.game.progress.completed).length === 0;
    const nudgeNodes: HTMLElement[] = [];
    if (isFreshUnix1) {
      const nudge = el('div', 'intro-nudge');
      nudge.setAttribute('role', 'region');
      nudge.setAttribute('aria-label', t('intro.title'));
      // 一行就好：問句＋連結＋關閉
      nudge.innerHTML = `<span class="intro-nudge-text">${esc(t('intro.nudgeText'))}</span>`;
      nudge.append(
        button('intro-nudge-open', `${esc(t('intro.nudgeOpen'))} ›`, () => {
          nudge.remove();
          this.showLinuxIntro('none', 0, true);
        }),
        button(
          'intro-nudge-skip',
          '×',
          () => {
            markLinuxIntroSeen();
            nudge.remove();
            this.focusActiveInput();
          },
          t('intro.nudgeSkip'),
        ),
      );
      nudgeNodes.push(nudge);
    }
    // 自然閱讀順序：關卡標題 →（可選新手環境介紹條）→ STEP 1 劇情 → STEP 2 冒險筆記 → 提示框 → 固定底部操作列
    this.mission.append(head, ...nudgeNodes, nowGoal, story, notes, hintBox, actions);
    this.mission.scrollTop = 0;
    this.lastShown = this.game.shownDone();
    this.updateClues();
    this.updateHintButton();
  }

  /** 依遊戲判定與玩家筆記更新子任務清單；新達成的線索會播放打勾動畫。 */
  private updateClues(): void {
    const items = [...this.mission.querySelectorAll<HTMLLIElement>('.clue')];
    if (!items.length) return;
    const shown = this.game.shownDone();
    const prev = this.lastShown;
    let notesChanged = false;
    shown.forEach((v, i) => {
      if (v && this.clueNotes.delete(i)) notesChanged = true;
    });
    if (notesChanged) this.saveClueNotes();
    const checked = shown.map((v, i) => v || this.clueNotes.has(i));
    const cur = checked.findIndex((c) => !c);
    items.forEach((li, i) => {
      const verified = !!shown[i];
      const input = li.querySelector<HTMLInputElement>('.clue-check');
      if (input) {
        input.checked = checked[i];
        input.disabled = verified;
        input.title = verified ? t('mission.clueCheckDoneTitle') : t('mission.clueCheckNoteTitle');
      }
      li.classList.toggle('verified', verified);
      li.classList.toggle('noted', !verified && checked[i]);
      li.classList.toggle('current', i === cur);
      if (verified && !prev[i]) {
        li.classList.remove('fresh');
        void li.offsetWidth;
        li.classList.add('fresh');
      } else if (!verified) li.classList.remove('fresh');
      const mark = li.querySelector('.clue-mark');
      if (mark) mark.innerHTML = checked[i] ? ICONS.check : String(i + 1);
      const tag = li.querySelector('.clue-tag');
      if (tag) tag.textContent = verified ? t('mission.clueDone') : checked[i] ? t('mission.clueNote') : '';
    });
    const count = this.mission.querySelector('.notes-count');
    if (count) count.textContent = `${shown.filter(Boolean).length}/${shown.length}`;
    this.lastShown = shown;
    this.updateNowGoal();
  }

  /** 「目前目標」列：顯示第一個還沒完成的線索；全部完成就收起，任務清單在畫面上時淡出（不改版面高度）。 */
  private updateNowGoal(): void {
    const box = this.mission.querySelector<HTMLButtonElement>('.now-goal');
    if (!box || this.game.sandbox) return;
    const shown = this.game.shownDone();
    const cur = shown.findIndex((v, i) => !v && !this.clueNotes.has(i));
    // 劇情收起時清單就在上方，不需要「目前目標」列。不隨捲動出現／消失，避免內容跳動；
    // 桌機版面任務清單本來就看得到，CSS 直接不顯示這列（只在 ≤1100px 的矮任務區出現）
    const storyOpen = !!this.mission.querySelector<HTMLDetailsElement>('.story')?.open;
    if (cur < 0 || this.game.completed || !storyOpen) {
      box.hidden = true;
      return;
    }
    const clue = tLevelClue(this.game.level, cur);
    const done = shown.filter(Boolean).length;
    box.hidden = false;
    box.innerHTML = `<span class="now-goal-label">${esc(t('mission.nowGoal'))}</span><span class="now-goal-no">${cur + 1}</span><span class="now-goal-text">${clue ? rich(clue) : esc(t('mission.clueUnknown'))}</span><span class="now-goal-count">${done}/${shown.length}</span>`;
    box.setAttribute('aria-label', `${t('mission.nowGoal')} ${cur + 1}: ${(clue ?? '').replace(/\*\*/g, '')} (${done}/${shown.length})`);
  }

  private onClueToggle(e: Event): void {
    const input = e.target as HTMLInputElement;
    if (!input.classList?.contains('clue-check')) return;
    const i = Number(input.dataset.i);
    if (this.game.shownDone()[i]) {
      input.checked = true;
      return;
    }
    if (input.checked) this.clueNotes.add(i);
    else this.clueNotes.delete(i);
    this.saveClueNotes();
    this.updateClues();
    if (this.vimView) this.vimView.focus();
  }

  private loadClueNotes(restarted: boolean): void {
    const saved = load<{ levelId: string; marks: number[] } | null>('clueNotes', null);
    this.clueNotes = new Set(!restarted && saved?.levelId === this.game.level.id && Array.isArray(saved.marks) ? saved.marks : []);
    if (restarted) this.saveClueNotes();
  }

  private saveClueNotes(): void {
    save('clueNotes', { levelId: this.game.level.id, marks: [...this.clueNotes] });
  }

  /** 提示按鈕標出下一次是方向提示（不扣星）還是完整提示（−1★）。 */
  private updateHintButton(): void {
    const b = this.hintBtn;
    if (!b) return;
    const full = this.game.nextHintLayer() === 2;
    const cost = full && !this.game.usedHint ? (this.game.freeHints > 0 ? (getLocale() === 'en' ? 'Free' : '免費') : '−1★') : '';
    b.innerHTML = `${ICONS.bulb}<span>${esc(full ? t('mission.hintFull') : t('mission.hintBtn'))}</span>${cost ? `<small class="hint-cost">${cost}</small>` : ''}`;
    b.classList.toggle('full', full);
    b.setAttribute(
      'aria-label',
      !full ? t('mission.hintDir') : cost === '−1★' ? t('mission.hintFullBtn') : cost ? t('mission.hintFreeBtn') : t('mission.hintFull'),
    );
  }

  private refresh(): void {
    const { world } = this.game;
    const branch = world.git ? (currentBranch(world.git) ?? (headId(world.git) ?? '').slice(0, 7)) : null;
    this.term.setPrompt({
      path: world.sshHost ? '/srv/beacon' : displayPath(world.cwd),
      branch: world.sshHost ? null : branch,
      user: world.user ?? 'apprentice',
      host: world.sshHost ?? 'shellandia',
    });
    this.tree.render(this.game, gitBadges(world));
    if (this.shell.dataset.vars === 'on') this.vars.render(world);
    this.graph.render(this.game);
    this.updateClues();
    this.updateHintButton();
  }

  private submit(cmd: string): void {
    this.term.echo(cmd);
    const answeringRm = !!this.game.world.pendingRm?.queue.length;
    const continuing = this.game.pending.length > 0;
    const fullText = continuing ? [...this.game.pending, cmd].join('\n') : cmd;
    const res = this.game.run(cmd);
    if (res.expanded !== undefined) {
      // 跟真實 Bash 一樣，先印出 `!!` 展開後真正執行的指令；↑ 叫回的也是展開後的版本
      this.term.print([{ text: res.expanded, kind: 'dim' }]);
      this.term.replaceLastHistory(res.expanded);
      cmd = res.expanded;
    }
    this.term.setContinuation(!!res.incomplete);
    this.term.setConfirmMode(!!this.game.world.pendingRm?.queue.length);
    if (res.incomplete) return;
    // 開始施法就代表劇情讀完了：收起劇情，讓任務目標往上靠
    if (!this.game.sandbox) this.foldStory?.();
    if (res.effects.clear) this.term.clear();
    this.term.print(res.lines);
    if (res.effects.hint) {
      if (this.game.sandbox) this.term.print([{ text: t('sandbox.hint'), kind: 'dim' }]);
      else this.showHint();
    }
    if (res.effects.tldr) {
      if (!this.game.sandbox) {
        const r = this.rewards.onTldrUsed();
        if (r.newBadges.length) {
          this.announceBadges(r.newBadges);
          this.buildHeader();
        }
      }
    }
    if (res.effects.edit) this.openEditor(res.effects.edit);
    if (res.effects.vim) this.openVim(res.effects.vim);
    if (!res.ok) {
      const line = this.term.input.parentElement;
      if (line) void shake(line, 0.45);
      const stderr = res.lines
        .filter((l) => l.kind === 'err' || l.kind === 'warn')
        .map((l) => l.text)
        .join('\n');
      const knownPaths = this.game.world.fs.children(this.game.world.cwd).map((e) => e.name);
      const card = buildWhyCardHtml(
        {
          input: cmd,
          stderr,
          exitCode: this.game.world.sh?.status ?? 1,
          cwd: this.game.world.cwd,
          levelId: this.game.sandbox ? undefined : this.game.level.id,
          knownPaths,
          env: this.game.world.sh?.vars,
        },
        this.game.sandbox ? undefined : this.game.level,
      );
      if (card) this.term.printHtml('why-line', card);
    }
    // 指令總表：成功執行的指令亮起（代表學會了）
    if (res.ok && !answeringRm) {
      recordLearnedLazy(res.expanded ?? fullText, (fresh) => this.toast(learnedToastText(fresh), 'spark'));
    }
    this.afterTurn(res);
  }

  private afterTurn(res: Pick<TurnResult, 'completed'>): void {
    // 只用劇情式線索（clue）回饋，絕不顯示含指令的 objective.text
    const shown = this.game.shownDone();
    const newly = shown.flatMap((v, i) => (v && !this.lastShown[i] ? [i] : []));
    if (newly.length) {
      const total = shown.length;
      const count = shown.filter(Boolean).length;
      const clues = newly.map((i) => tLevelClue(this.game.level, i));
      for (const clue of clues) {
        this.term.printHtml(
          'goal-done',
          `<span class="spark" aria-hidden="true">${ICONS.sparkle}</span><span>${clue ? t('mission.clueDoneLine', { clue: rich(clue) }) : esc(t('mission.worldChanged'))} (${count}/${total})</span>`,
        );
      }
      this.pingTab('mission');
      if (!res.completed) {
        const plain = (s: string) => s.replace(/\*\*/g, '');
        this.toast(
          newly.length > 1
            ? t('mission.clueMultiToast', { n: newly.length, count, total })
            : clues[0]
              ? t('mission.clueDoneToast', { clue: plain(clues[0]) })
              : `${t('mission.worldChanged')} (${count}/${total})`,
          'spark',
        );
      }
    }
    this.refresh();
    if (res.completed) {
      const oldTitle = this.header.querySelector('.player-title b')?.textContent ?? '';
      this.lastReward = this.rewards.onLevelClear(this.game.level, this.game.stars(), this.game.usedHint, this.game.progress.completed);
      const unlockedNow = [...this.lastReward.newBadges];
      this.buildHeader();
      this.showCompleteInline(oldTitle);
      if (unlockedNow.length) this.showBadgeBanners(unlockedNow);
    }
  }

  private focusActiveInput(): void {
    if (this.vimView) this.vimView.focus();
    else this.term.focus();
  }

  /** 王國地圖點擊目錄節點：透過終端機執行真實 cd 指令（印出輸入與結果、走完整過關檢核）。 */
  private navigateFromMap(cmd: string): void {
    if (this.overlay) return;
    if (this.vimView) {
      this.toast(t('map.vimBusy'));
      this.vimView.focus();
      return;
    }
    this.submit(cmd);
    this.term.focus();
  }

  /** 第 1 關前的「Linux 環境介紹」（4 卡片圖文指南，支援即時雙語切換；從 UNIX 0-0 開啟時最後一頁可直接進 1-1）。 */
  private showLinuxIntro(returnTo: 'none' | 'title' | 'unix-levels' = 'none', initialStep = 0, isFirstStart = false): void {
    const close = () => {
      markLinuxIntroSeen();
      if (returnTo === 'title') this.backToTitle();
      else if (returnTo === 'unix-levels') this.showLevelSelect('unix');
      else {
        this.closeOverlay(true);
        this.mission.querySelector('.intro-nudge')?.remove();
      }
    };
    const startUnix1 = () => {
      markLinuxIntroSeen();
      const firstUnix = LEVELS.find((l) => l.id === 'unix-1-1') ?? LEVELS[0];
      this.startLevel(firstUnix);
    };
    const modal = buildLinuxIntroModal({
      initialStep,
      isFirstStart,
      finishLabel: returnTo === 'unix-levels' ? t('intro.startUnix1') : undefined,
      onStepChange: (step) => {
        if (this.overlayKind?.kind === 'linux-intro') this.overlayKind.step = step;
      },
      onFinish: returnTo === 'unix-levels' ? startUnix1 : undefined,
      onClose: close,
      onLangToggle: () => this.switchLocale(),
    });
    this.openOverlay(modal, 'center linux-intro-overlay', t('intro.title'), true, close);
    this.overlayKind = { kind: 'linux-intro', step: initialStep, returnTo, isFirstStart };
  }

  /** 點了 help／man／tldr 清單裡的指令名：直接在終端機顯示那個指令的說明。只顯示，不執行、不填入、不算嘗試。 */
  private showDocLink(name: string, via: 'tldr' | 'man'): void {
    const r = via === 'man' ? manLines(name) : tldrLines(name);
    this.term.print([{ text: `${via} ${referenceName(name)}`, kind: 'info' }, ...r.out, ...r.err]);
    this.term.focus();
  }

  private showHint(): void {
    const text = this.game.nextHint();
    const full = this.game.lastHintLayer === 2;
    const tag = `<b class="hint-tag${full ? ' full' : ''}">${esc(t(full ? 'mission.hintFull' : 'mission.hintDir'))}</b>`;
    this.term.printHtml('hint-line', `${cursorImg(24, 'thinking')}<span>${tag}${rich(text)}</span>`);
    const box = this.mission.querySelector<HTMLElement>('.hint-box');
    if (box) {
      box.hidden = false;
      box.innerHTML = `${ICONS.bulb}<p>${tag}${rich(text)}</p>`;
    }
    this.updateHintButton();
    this.focusActiveInput();
  }

  private restartLevel(): void {
    this.enterLevel(this.game.level, true);
    this.toast(bilingual('已重新開始這一關', 'Level restarted.'));
    this.term.focus();
  }

  private goNext(): void {
    this.closeOverlay();
    const next = nextLevel(this.game.level.id);
    if (next) this.enterLevel(next, true);
    else this.showLevelSelect(trackOf(this.game.level).id);
    this.term.focus();
  }

  private startLevel(level: Level): void {
    this.closeOverlay(false, hasSeenTour());
    const same = level.id === this.game.level.id;
    this.enterLevel(level, !same || this.game.completed);
    if (!this.tour.active) this.term.focus();
  }

  // ───────────── 鍵盤快速鍵 ─────────────

  /**
   * 全頁快速鍵：Esc 關對話框、F1 快速鍵說明、Alt+H 提示、Alt+M 關卡選單、Alt+B 勳章與藥舖；
   * 焦點不在任何輸入框時直接打字，會自動跳回終端機。Vim 開著時全部交給 Vim。
   */
  private onGlobalKey(e: KeyboardEvent): void {
    if (e.isComposing || e.keyCode === 229 || e.defaultPrevented) return;
    if (this.vimView) return;
    const ov = this.overlay;
    if (e.key === 'Escape') {
      if (ov && this.overlayClose) {
        e.preventDefault();
        this.overlayClose();
      }
      return;
    }
    // 會開新對話框的快速鍵：只在沒有對話框、或停在首頁時才動作（不會蓋掉還沒存的編輯器）
    const free = !ov || this.overlayClose === null;
    const onTitle = !!ov && this.overlayClose === null;
    if (e.key === 'F1' || ((e.ctrlKey || e.metaKey) && e.key === '/')) {
      e.preventDefault();
      if (free) this.showShortcuts(onTitle);
      return;
    }
    if (e.altKey && !e.ctrlKey && !e.metaKey && free) {
      // 用 e.code：Mac 按 Option+H 時 e.key 會變成特殊符號
      if (e.code === 'KeyH' && !ov) {
        e.preventDefault();
        if (this.game.sandbox) this.term.print([{ text: t('sandbox.hint'), kind: 'dim' }]);
        else this.showHint();
        return;
      }
      if (e.code === 'KeyM') {
        e.preventDefault();
        if (this.game.sandbox && !onTitle) this.showSandboxPicker();
        else this.showLevelSelect(trackOf(this.savedCampaignLevel ?? this.game.level).id);
        return;
      }
      if (e.code === 'KeyB') {
        e.preventDefault();
        this.showRewardsModal('badges', onTitle);
        return;
      }
    }
    // 點到別處後直接打字：自動把焦點送回終端機，字也會打進去
    if (!ov && e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
      const t = e.target as HTMLElement | null;
      if (t && (t.closest('input, textarea, select, [contenteditable="true"]') || t.isContentEditable)) return;
      this.focusActiveInput();
    }
  }

  private showShortcuts(fromTitle = false): void {
    const box = el('div', 'modal shortcuts-modal');
    const close = () => {
      if (fromTitle) this.backToTitle();
      else this.closeOverlay(true);
    };
    const head = el('div', 'modal-head', `<h2>${esc(t('shortcuts.title'))}</h2>`);
    head.append(button('icon-btn', ICONS.close, close, t('shortcuts.closeAria')));
    const k = (...keys: string[]) => keys.map((x) => `<kbd>${esc(x)}</kbd>`).join('<span class="kbd-plus">+</span>');
    const rows = (list: [string, string][]) => list.map(([keys, desc]) => `<tr><th>${keys}</th><td>${desc}</td></tr>`).join('');
    const body = el(
      'div',
      'shortcuts-body',
      `<h3>${esc(t('shortcuts.secGlobal'))}</h3><table class="shortcut-table">${rows([
        [k('Esc'), t('shortcuts.esc')],
        [`${k('F1')} ${esc(t('shortcuts.or'))} ${k('Ctrl', '/')}`, t('shortcuts.f1')],
        [k('Alt', 'H'), t('shortcuts.altH')],
        [k('Alt', 'M'), t('shortcuts.altM')],
        [k('Alt', 'B'), t('shortcuts.altB')],
        [esc(t('shortcuts.typeKey')), t('shortcuts.type')],
      ])}</table>
      <h3>${esc(t('shortcuts.secTerm'))}</h3><table class="shortcut-table">${rows([
        [k('Enter'), t('shortcuts.enter')],
        [k('Tab'), t('shortcuts.tab')],
        [`${k('↑')} ${k('↓')}`, t('shortcuts.arrows')],
        [k('Ctrl', 'C'), t('shortcuts.ctrlC')],
        [k('Ctrl', 'L'), t('shortcuts.ctrlL')],
      ])}</table>
      <h3>${esc(t('shortcuts.secHistory'))}</h3><table class="shortcut-table">${rows([
        ['<code>!!</code>', t('shortcuts.bang')],
        ['<code>sudo !!</code>', t('shortcuts.sudoBang')],
        ['<code>!$</code>', t('shortcuts.bangDollar')],
      ])}</table>
      <p class="shortcuts-note">${t('shortcuts.note')}</p>`,
    );
    box.append(head, body);
    this.openOverlay(box, 'center', t('shortcuts.title'), true, close);
    this.overlayKind = { kind: 'shortcuts', fromTitle };
  }

  // ───────────── 對話框 ─────────────

  /**
   * 開對話框。closable 為 true 時：按 Esc（焦點在哪都行）或點對話框外面的暗色背景都會關閉；
   * onClose 可換成自訂的關法（例如回到首頁、或編輯器先確認要不要放棄修改）。
   */
  private openOverlay(node: HTMLElement, className: string, label: string, closable = true, onClose?: () => void): void {
    if (this.swapOverlay(node, className, label, closable, onClose)) return;
    // 從首頁開的對話框：首頁留在底下當底圖（不拆掉、不捲回頂端），關掉時回到首頁原位
    if (this.overlay && this.overlayKind?.kind === 'title' && className !== 'title-screen') {
      const home = this.overlay;
      const opener = document.activeElement instanceof HTMLElement && home.contains(document.activeElement) ? document.activeElement : null;
      home.inert = true;
      home.setAttribute('aria-hidden', 'true');
      home.classList.add('home-under');
      this.home = { ov: home, openerIdx: opener ? focusablesIn(home).indexOf(opener) : -1 };
      this.overlay = null;
      this.overlayKind = null;
    }
    this.closeOverlay(false, false, true);
    this.tour.close(false);
    const ov = el('div', `overlay ${className}`);
    ov.setAttribute('role', 'dialog');
    ov.setAttribute('aria-modal', 'true');
    ov.setAttribute('aria-label', label);
    ov.append(node);
    this.overlayClose = closable ? (onClose ?? (() => this.dismiss())) : null;
    if (closable) {
      ov.classList.add('closable');
      ov.title = t('shortcuts.backdropTitle');
      node.title = '';
      // 要「按下和放開都在背景上」才關，避免在輸入框裡拖曳選字、滑到外面放開時誤關
      let downOnBackdrop = false;
      ov.addEventListener('pointerdown', (e) => {
        downOnBackdrop = e.target === ov;
      });
      ov.addEventListener('click', (e) => {
        if (e.target === ov && downOnBackdrop) this.overlayClose?.();
        downOnBackdrop = false;
      });
    } else {
      // 不能關的對話框（首頁）：點背景時搖一下，表示「這裡不能關」
      ov.addEventListener('click', (e) => {
        if (e.target === ov) void shake(node);
      });
    }
    ov.addEventListener('keydown', (e) => {
      if (e.key === 'Tab') trapFocus(ov, e);
    });
    this.shell.append(ov);
    this.overlay = ov;
    this.shell.classList.add('has-overlay');
    ov.scrollTop = 0;
    void popIn(node, className === 'title-screen' ? { scale: 0.97, y: 10, opacity: 0 } : undefined);
    const first = node.querySelector<HTMLElement>('[data-autofocus]') ?? node.querySelector<HTMLElement>('button, textarea, input');
    first?.focus({ preventScroll: true });
    ov.scrollTop = 0;
  }

  /**
   * 同一個對話框重畫（切分頁、買東西、切語系）時就地替換內容：不重播彈出動畫、
   * 保留捲動位置，讓分頁列與按鈕留在原地。換了分頁時最多捲回到分頁列，分頁列不會跳。
   */
  private swapOverlay(node: HTMLElement, className: string, label: string, closable: boolean, onClose?: () => void): boolean {
    const ov = this.overlay;
    const old = ov?.firstElementChild as HTMLElement | null | undefined;
    // 比對時忽略動畫留下的 mo-* class（彈入動畫播完會加上 mo-idle，否則同一個對話框會被當成不同的而整個重建）
    const baseClass = (x: HTMLElement) => [...x.classList].filter((c) => !c.startsWith('mo-')).join(' ');
    if (!ov || !old || !ov.isConnected || ov.className !== `overlay ${className}${closable ? ' closable' : ''}` || baseClass(old) !== baseClass(node)) return false;
    if (old.classList.contains('mo-idle')) node.classList.add('mo-idle');
    const scrollers = (root: HTMLElement): HTMLElement[] => [root, ...root.querySelectorAll<HTMLElement>('*')].filter((x) => x.scrollTop > 0);
    const saved = [ov, ...scrollers(old)].map((x) => ({ path: x === ov ? null : pathOf(old, x), top: x.scrollTop }));
    const selected = (root: HTMLElement) => root.querySelector('[role="tab"][aria-selected="true"]')?.textContent ?? '';
    const sameTab = selected(old) === selected(node);
    const focusables = (root: HTMLElement) => [...root.querySelectorAll<HTMLElement>('button, input, textarea, select, [tabindex]')];
    const active = document.activeElement as HTMLElement | null;
    const wasTab = active?.getAttribute('role') === 'tab' && old.contains(active);
    const focusIdx = active && old.contains(active) ? focusables(old).indexOf(active) : -1;

    node.style.animation = 'none';
    ov.replaceChildren(node);
    ov.setAttribute('aria-label', label);
    this.overlayClose = closable ? (onClose ?? (() => this.dismiss())) : null;
    if (closable) node.title = '';
    for (const s of saved) {
      const target = s.path === null ? ov : nodeAt(node, s.path);
      if (!target) continue;
      let top = s.top;
      if (!sameTab) {
        // 換分頁：分頁列原本看得到就留在同一個位置；已捲過分頁列就停在分頁列
        target.scrollTop = 0;
        const bar = target.querySelector<HTMLElement>('[role="tablist"]');
        const barTop = bar ? bar.getBoundingClientRect().top - target.getBoundingClientRect().top : 0;
        top = Math.min(top, Math.max(0, barTop));
      }
      target.scrollTop = top;
    }
    const next = wasTab
      ? node.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]')
      : focusIdx >= 0
        ? (focusables(node)[focusIdx] ?? null)
        : null;
    (next ?? node.querySelector<HTMLElement>('[data-autofocus]') ?? focusables(node)[0])?.focus({ preventScroll: true });
    return true;
  }

  /**
   * animate 為 false：馬上換成下一個對話框，不播離場動畫（避免兩層暗色背景疊在一起）。
   * keepHome 為 true：只關最上層，底下的首頁保留（換到另一個對話框、或回首頁時用）；
   * 其他情況（開始關卡、進沙盒）連首頁一起收掉。
   */
  private closeOverlay(focusTerm = false, animate = true, keepHome = false): void {
    // 首頁真的要關掉了（進關卡等），序章跟著收起；只是疊另一個對話框在首頁上時保留
    if (this.prologue.active && !keepHome && (this.home || this.overlayKind?.kind === 'title')) this.prologue.close(true);
    if (!keepHome && this.home) {
      this.home.ov.remove();
      this.home = null;
    }
    const old = this.overlay;
    if (old) {
      const inner = old.firstElementChild as HTMLElement | null;
      if (animate && inner) {
        // 先從狀態裡拿掉（邏輯上已經關了），畫面上播完離場動畫再移除
        old.classList.add('leaving');
        old.setAttribute('aria-hidden', 'true');
        old.inert = true;
        const done = () => old.remove();
        void popOut(inner).then(done);
        window.setTimeout(done, 600); // 保險：分頁在背景時 rAF 不跑
      } else old.remove();
    }
    this.overlay = null;
    this.overlayKind = null;
    this.overlayClose = null;
    this.shell.classList.remove('has-overlay');
    if (focusTerm) this.focusActiveInput();
  }

  /** 關掉目前的對話框：從首頁開的回首頁，從工作區開的回終端機。 */
  private dismiss(): void {
    if (this.home) this.returnHome();
    else this.closeOverlay(true);
  }

  /** 回首頁：首頁還在底下就直接露出來（保留捲動位置、焦點回到開對話框的按鈕），否則重新打開首頁。 */
  private backToTitle(): void {
    if (this.home) this.returnHome();
    else this.showTitle();
  }

  private returnHome(): void {
    const home = this.home;
    if (!home) return;
    this.home = null;
    this.closeOverlay(false, true, true);
    home.ov.inert = false;
    home.ov.removeAttribute('aria-hidden');
    home.ov.classList.remove('home-under');
    this.overlay = home.ov;
    this.overlayKind = { kind: 'title' };
    this.overlayClose = null;
    this.shell.classList.add('has-overlay');
    // 就地更新首頁內容（勳章數、登入名稱等可能變了），不重播動畫、不捲回頂端
    this.showTitle();
    const target = home.openerIdx >= 0 ? focusablesIn(home.ov)[home.openerIdx] : null;
    target?.focus({ preventScroll: true });
  }

  /** 開發者工具（預演室、指令總表、拆解器、匯出小抄）。從首頁開的，關掉回首頁。 */
  private showDevTools(tab: DevTab = 'dry', fromTitle = false): void {
    const reqId = ++this.devToolsReqId;
    const close = () => {
      this.devToolsReqId++;
      if (fromTitle) this.backToTitle();
      else this.closeOverlay(true);
    };
    const host = {
      currentWorld: () => this.game.world,
      currentLabel: () =>
        this.game.sandbox
          ? this.sandboxTitle(this.game.sandbox)
          : `${trackOf(this.game.level).name} ${levelLabel(this.game.level)} ${tLevelTitle(this.game.level)}`,
      onLearned: (fresh: string[]) => this.toast(learnedToastText(fresh), 'spark'),
      close,
    };
    const openWith = (pack: Awaited<ReturnType<typeof ensureDevToolsPack>>) => {
      if (reqId !== this.devToolsReqId) return;
      const view = pack.createView(host, tab);
      this.openOverlay(view.root, 'sheet devtools-sheet', devGroupLabel(devGroupOf(tab)), true, close);
      this.overlayKind = { kind: 'devtools', tab, fromTitle };
    };
    if (isDevToolsPackLoaded()) {
      void ensureDevToolsPack().then(openWith);
      return;
    }
    const group = devGroupOf(tab);
    const loading = devToolsSkeleton(
      group,
      devGroupLabel(group),
      group === 'spellbook' ? ICONS.book : ICONS.flask,
      button('icon-btn', ICONS.close, close, bilingual('關閉', 'Close')),
      bilingual(`正在開啟${devGroupLabel(group)}…`, `Opening ${devGroupLabel(group)}…`),
    );
    this.openOverlay(loading, 'sheet devtools-sheet', devGroupLabel(devGroupOf(tab)), true, close);
    this.overlayKind = { kind: 'devtools', tab, fromTitle };
    void ensureDevToolsPack()
      .then(openWith)
      .catch(() => {
        if (reqId !== this.devToolsReqId) return;
        this.toast(bilingual('無法載入工具模組，請稍後再試', 'Could not load tools module. Please try again.'));
        close();
      });
  }

  /**
   * 首頁最上面的 RPG 狀態列：左邊角色（稱號、星數、星塵幣，點了看勳章），
   * 中間功能選單（咒語書、試煉工坊、藥舖、排行榜、班級），右邊語言與帳號。
   */
  private buildHud(resume: Level): HTMLElement {
    const hud = el('nav', 'title-hud');
    hud.setAttribute('aria-label', t('hud.aria'));
    const trackId = trackOf(resume).id;
    const stars = TRACKS.reduce((n, tr) => n + this.game.trackProgress(tr.id).stars, 0);
    const char = button(
      'hud-char',
      `<span class="hud-avatar">${cursorImg(30, 'normal')}</span><span class="hud-char-text"><small>${esc(t('header.trackTitle', { track: trackOf(resume).name }))}</small><b>${esc(tPlayerTitle(this.game.titleFor(trackId)))}</b></span><span class="hud-stats"><span>${ICONS.star}${stars}</span><span><img class="pixel-art coin-icon" src="${STARDUST_COIN}" width="16" height="16" alt="" aria-hidden="true" />${this.rewards.state.coins}</span><span>${ICONS.medal}${this.rewards.state.unlocked.length}/${BADGES.length}</span></span>`,
      () => this.showRewardsModal('badges', true),
      t('hud.charAria'),
    );
    const menu = el('div', 'hud-menu');
    const item = (icon: string, label: string, fn: () => void, cls = '') => button(`hud-item ${cls}`.trim(), `${icon}<span>${esc(label)}</span>`, fn, label);
    menu.append(
      item(ICONS.book, devGroupLabel('spellbook'), () => this.showDevTools('catalog', true), 'spellbook-btn'),
      item(ICONS.flask, devGroupLabel('workshop'), () => this.showDevTools('dry', true), 'workshop-btn'),
      item(ICONS.bag, t('hud.shop'), () => this.showRewardsModal('shop', true), 'shop-btn'),
      ...(cloudEnabled
        ? [
            item(ICONS.trophy, cloudLabel('board'), () => this.showCloud('board'), 'board-btn'),
            item(ICONS.users, cloudLabel('class'), () => this.showCloud('class'), 'class-btn'),
          ]
        : []),
      item(ICONS.restart, bilingual('重新開始', 'Restart'), () => void restartProgress(), 'restart-progress-btn'),
    );
    const right = el('div', 'hud-right');
    const account = this.makeAccountBtn('hud-account');
    right.append(this.makeLangBtn('title-lang'), ...(account ? [account] : []));
    hud.append(char, menu, right);
    return hud;
  }

  private showTitle(): void {
    const card = el('div', 'title-card');
    const hero = el('div', 'title-hero');
    hero.innerHTML = `
      <img class="pixel-art hero-bg" src="${HERO_BANNER}" alt="" aria-hidden="true" fetchpriority="high" decoding="async" />
      <div class="hero-scrim"></div>
      <div class="hero-content">
        <div class="title-pearl">${cursorImg(104, 'normal', 'bob')}</div>
        <h1 class="logo"><span class="logo-en">Shell Quest</span><span class="logo-zh">${esc(t('app.subtitle'))}</span></h1>
        <p class="tagline">${esc(t('app.tagline'))}</p>
      </div>`;
    card.append(hero);
    // 首頁閱讀順序：標題 → 最主要的一步（開始／繼續）→ 選路線 → 其他功能。手機一打開就看得到開始按鈕
    const resume = this.savedCampaignLevel ?? this.game.level;
    const fresh = !Object.keys(this.game.progress.completed).length && !this.game.history.length && !this.game.sandbox;
    // 這一關已經過關：主按鈕直接帶去下一關，不再「繼續」一個做完的關卡
    const upNext = !this.game.sandbox && this.game.completed ? nextLevel(resume.id) : undefined;
    const goTo = upNext ?? resume;
    const goName = `${trackOf(goTo).name} ${levelLabel(goTo)} ${tLevelTitle(goTo)}`;
    card.prepend(this.buildHud(resume));
    const start = el('div', 'title-start');
    const cont = button(
      'btn primary title-go',
      `${ICONS.play}<span>${esc(fresh ? t('app.startPrefix') : upNext ? t('app.nextPrefix') : t('app.continuePrefix'))}${esc(goName)}</span>`,
      () => {
        if (upNext) {
          this.startLevel(upNext);
          return;
        }
        this.closeOverlay(false, hasSeenTour());
        if (this.game.sandbox) this.enterLevel(resume, false);
        else this.maybeStartTour();
        if (!this.tour.active) this.term.focus();
      },
    );
    cont.dataset.autofocus = '';
    const placementBtn = button(
      `btn placement-entry${fresh && !loadPlacement() ? ' suggested' : ''}`,
      `${ICONS.quiz}<span>${esc(fresh ? t('app.placementFresh') : placementLabel())}</span>`,
      () => {
        this.showPlacement();
      },
    );
    start.append(cont);
    // 新玩家：程度測驗緊跟在開始按鈕旁（「已經會一點？」），老玩家收進下面的「更多」
    if (fresh) start.append(placementBtn);
    card.append(start, el('p', 'title-section', esc(t('app.pickTrack'))));
    const cards = el('div', 'track-cards');
    for (const tItem of TRACKS) {
      const p = this.game.trackProgress(tItem.id);
      const ready = p.total > 0;
      const art = TRACK_ART[tItem.id];
      const b = button(
        'track-card',
        `<span class="track-art"><img class="pixel-art" src="${art.src}" alt="" aria-hidden="true" decoding="async" /><span class="track-place">${esc(t(`track.${tItem.id}.place` as I18nKey))}</span></span><span class="track-body"><span class="track-name">${esc(tItem.name)}</span><span class="track-tag">${esc(t(`track.${tItem.id}.tagline` as I18nKey))}</span><span class="track-desc">${esc(t(`track.${tItem.id}.desc` as I18nKey))}</span><span class="track-meta">${ready ? `${t('track.meta', { title: esc(tPlayerTitle(this.game.titleFor(tItem.id))), done: p.done, total: p.total })}${ICONS.star}${p.stars}` : esc(t('track.wip'))}</span><span class="track-go">${esc(ready ? (p.done ? t('track.goContinue') : t('track.goStart')) : t('track.goSoon'))}${ICONS.chevron}</span></span>`,
        () => {
          const lv = this.game.nextInTrack(tItem.id);
          if (lv) this.startLevel(lv);
        },
      );
      b.dataset.track = tItem.id;
      b.disabled = !ready;
      cards.append(b);
    }
    card.append(cards);
    // 其他練習方式；角色、咒語書、商店、排行榜、班級、帳號都在最上面的狀態列
    const actions = el('div', 'title-actions');
    actions.append(
      button('btn', `${ICONS.map}<span>${esc(t('app.levelSelect'))}</span>`, () => {
        this.showLevelSelect(trackOf(resume).id);
      }),
      ...(fresh ? [] : [placementBtn]),
      button('btn', `${ICONS.box}<span>${esc(t('app.sandboxEntry'))}</span>`, () => {
        this.showSandboxPicker();
      }),
      button('btn prologue-replay', `${ICONS.compass}<span>${esc(t('prologue.replay'))}</span>`, () => {
        if (this.overlay) this.prologue.start(this.overlay);
      }),
    );
    card.append(el('p', 'title-section', esc(t('app.moreLabel'))), actions);
    const wrap = el('div', 'title-wrap');
    wrap.append(card);
    this.openOverlay(wrap, 'title-screen', `Shell Quest · ${t('app.subtitle')}`, false);
    this.overlayKind = { kind: 'title' };
    // 序章：首頁重畫時接回原本那一步；第一次進站、還沒任何進度時自動開始
    if (this.overlay) {
      if (this.prologue.active) this.prologue.attach(this.overlay);
      else if (fresh && !hasSeenPrologue()) this.prologue.start(this.overlay);
    }
  }

  /** 雲端：登入與雲端存檔、排行榜、班級（學生加入／導師看全班進度）。關掉回首頁。 */
  private showCloud(tab?: CloudTab): void {
    const close = () => {
      this.cloudView?.dispose();
      this.cloudView = null;
      this.dismiss();
    };
    this.cloudView?.dispose();
    this.cloudView = new CloudView(close, tab);
    this.openOverlay(this.cloudView.root, 'center', cloudLabel(tab ?? 'account'), true, close);
    this.overlayKind = { kind: 'cloud' };
  }

  /** 程度測驗：新玩家先答幾題，看各路線建議從哪一章開始。關掉回首頁。 */
  private showPlacement(): void {
    const close = () => {
      this.placement = null;
      this.backToTitle();
    };
    this.placement = new PlacementView(close, (level) => {
      this.placement = null;
      this.startLevel(level);
    });
    this.openOverlay(this.placement.root, 'center', placementLabel(), true, close);
    this.overlayKind = { kind: 'placement' };
  }

  /** Bash 腳本工坊：原創實作任務，由現有離線 Bash 引擎對多組輸入執行驗證實際輸出。 */
  private showBashLabs(labId?: BashLabId, returnTo: 'none' | 'bash-levels' = 'none'): void {
    const close = () => {
      this.bashLabsView = null;
      if (returnTo === 'bash-levels') this.showLevelSelect('bash');
      else this.dismiss();
    };
    this.bashLabsView = new BashLabsView(close, labId);
    this.openOverlay(this.bashLabsView.root, 'center', bashLabsLabel(), true, close);
    this.overlayKind = { kind: 'bash-labs', returnTo };
  }

  private showLevelSelect(trackId: TrackId): void {
    const viewMode: TalentViewMode = loadLevelViewMode();
    const box = el('div', `modal level-select${viewMode === 'tree' ? ' talent-mode mode-tree' : ''}`);
    const head = el('div', 'modal-head level-select-head');
    const headActions = el('div', 'level-head-actions');
    const modeGroup = el('div', 'level-view-switch');
    modeGroup.setAttribute('role', 'group');
    modeGroup.setAttribute('aria-label', t('talent.modeGroupAria'));
    const switchView = (mode: TalentViewMode) => {
      if (mode === viewMode) return;
      saveLevelViewMode(mode);
      this.showLevelSelect(trackId);
    };
    const treeBtn = button(
      `level-view-btn${viewMode === 'tree' ? ' on' : ''}`,
      `<span>✦ ${esc(t('talent.modeTree'))}</span>`,
      () => switchView('tree'),
    );
    treeBtn.dataset.viewMode = 'tree';
    treeBtn.setAttribute('aria-pressed', String(viewMode === 'tree'));
    const listBtn = button(
      `level-view-btn${viewMode === 'list' ? ' on' : ''}`,
      `<span>☰ ${esc(t('talent.modeList'))}</span>`,
      () => switchView('list'),
    );
    listBtn.dataset.viewMode = 'list';
    listBtn.setAttribute('aria-pressed', String(viewMode === 'list'));
    modeGroup.append(treeBtn, listBtn);
    headActions.append(modeGroup, this.makeLangBtn('ghost sm'), button('icon-btn', ICONS.close, () => this.dismiss(), t('levels.close')));
    head.append(el('h2', '', esc(t('levels.title'))));

    const tabs = el('div', 'track-tabs');
    tabs.setAttribute('role', 'tablist');
    for (const tr of TRACKS) {
      const b = button(`track-tab${tr.id === trackId ? ' on' : ''}`, `${esc(tr.name)}`, () => this.showLevelSelect(tr.id));
      b.dataset.track = tr.id;
      b.setAttribute('role', 'tab');
      b.setAttribute('aria-selected', String(tr.id === trackId));
      tabs.append(b);
    }

    const track = TRACKS.find((t) => t.id === trackId)!;
    const p = this.game.trackProgress(trackId);
    const pct = p.total ? Math.round((p.done / p.total) * 100) : 0;
    const progressEl = el(
      'div',
      'progress-card',
      `<div class="progress-text"><span>${t('levels.progress', { track: esc(track.name), title: esc(tPlayerTitle(this.game.titleFor(trackId))) })}</span><span>${esc(t('levels.doneCount', { done: p.done, total: p.total }))}${ICONS.star} ${p.stars}</span></div><div class="progress-bar" role="progressbar" aria-label="${esc(track.name)} ${bilingual("路線進度", "track progress")}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}"><i style="width:${pct}%"></i></div>`,
    );

    if (viewMode === 'tree') {
      head.append(tabs, progressEl, headActions);
      box.append(head);
      const labProgress = trackId === 'bash' ? loadBashLabProgress() : undefined;
      box.append(
        renderTalentTreeView({
          trackId,
          completed: this.game.progress.completed,
          currentLevelId: this.game.level.id,
          introSeen: hasSeenLinuxIntro(),
          bashLabSolved: labProgress?.solved,
          onSelectLevel: (lv) => this.startLevel(lv),
          onOpenIntro: () => this.showLinuxIntro('unix-levels', 0, true),
          onOpenBashLab: (labId) => this.showBashLabs(labId, 'bash-levels'),
        }),
      );
      this.openOverlay(box, 'sheet', t('levels.title'));
      this.overlayKind = { kind: 'levels', track: trackId };
      return;
    }

    head.append(headActions);
    box.append(head, tabs, progressEl);
    const list = el('div', 'chapter-list');
    // UNIX 路線最前面收納「0-0 Linux 環境介紹」（不計入 61 關、不改動過關判定與星數）
    if (trackId === 'unix') {
      const prepSec = el('section', 'chapter chapter-prep');
      prepSec.dataset.prep = 'unix-0-0';
      prepSec.append(
        el(
          'div',
          'chapter-head',
          `<span class="chapter-no prep-no">0</span><div><h3>${esc(t('intro.chapterTitle'))}<span class="rank" data-rank="行前準備">${esc(t('intro.chapterRank'))}</span></h3><p>${esc(t('intro.chapterSub'))}</p></div><span class="chapter-count">${esc(t('intro.chapterCount'))}</span>`,
        ),
      );
      const prepGrid = el('div', 'level-grid prep-grid');
      const prepBtn = button(
        'level-btn prep-level-btn',
        `<span class="lv-id">${esc(t('intro.levelId'))}</span><span class="lv-title">${esc(t('intro.levelTitle'))}</span><span class="lv-stars lv-prep-tag">${esc(t('intro.levelMeta'))}</span>`,
        () => this.showLinuxIntro('unix-levels', 0, true),
      );
      prepBtn.dataset.introLevel = '0-0';
      prepGrid.append(prepBtn);
      prepSec.append(prepGrid);
      list.append(prepSec);
    }
    // Bash 路線收納原創「腳本工坊」實作任務（不計入 61 關、不改動主線進度）
    if (trackId === 'bash') {
      const labProgress = loadBashLabProgress();
      const solvedN = BASH_LABS.filter((l) => Boolean(labProgress.solved[l.id])).length;
      const labSec = el('section', 'chapter chapter-labs');
      labSec.dataset.bashLabs = 'section';
      labSec.append(
        el(
          'div',
          'chapter-head',
          `<span class="chapter-no lab-no">實</span><div><h3>${esc(bashLabsLabel())}<span class="rank" data-rank="實作">${esc(
            bilingual('多測資驗證', 'Hands-on'),
          )}</span></h3><p>${esc(
            bilingual(
              '親手寫 .sh 腳本，由離線引擎代入多組輸入驗證實際輸出，可反覆修改重試',
              'Write real .sh scripts verified offline across multiple inputs with instant retry',
            ),
          )}</p></div><span class="chapter-count">${solvedN}/${BASH_LABS.length}</span>`,
        ),
      );
      const labGrid = el('div', 'level-grid lab-grid');
      for (const lab of BASH_LABS) {
        const done = Boolean(labProgress.solved[lab.id]);
        const labTitle = getLocale() === 'en' ? lab.title.en : lab.title.zh;
        const b = button(
          `level-btn lab-level-btn${done ? ' cleared' : ''}`,
          `<span class="lv-id">${esc(lab.no)}</span><span class="lv-title">${esc(labTitle)}</span><span class="lv-stars lv-lab-tag">${esc(
            done ? bilingual('✓ 已通過', '✓ Solved') : `${lab.cases.length} ${bilingual('組測資', 'cases')}`,
          )}</span>`,
          () => this.showBashLabs(lab.id, 'bash-levels'),
        );
        b.dataset.bashLabId = lab.id;
        labGrid.append(b);
      }
      labSec.append(labGrid);
      list.append(labSec);
    }
    for (const s of STAGES.filter((x) => x.track === trackId)) {
      const levels = levelsOfStage(s.id);
      const cdone = levels.filter((l) => this.game.progress.completed[l.id]).length;
      const sec = el('section', 'chapter');
      sec.append(
        el(
          'div',
          'chapter-head',
          `<span class="chapter-no">${s.no}</span><div><h3>${esc(tStageTitle(s))}<span class="rank" data-rank="${esc(s.rank)}">${esc(tRank(s.rank))}</span></h3><p>${esc(tStageSubtitle(s))}</p></div><span class="chapter-count">${levels.length ? `${cdone}/${levels.length}` : esc(t('levels.wip'))}</span>`,
        ),
      );
      const grid = el('div', 'level-grid');
      for (const l of levels) {
        const r = this.game.progress.completed[l.id];
        const cur = l.id === this.game.level.id;
        const stars = r ? '★'.repeat(r.stars) + '☆'.repeat(3 - r.stars) : '';
        const b = button(
          `level-btn${r ? ' cleared' : ''}${cur ? ' current' : ''}`,
          `<span class="lv-id">${esc(levelLabel(l))}</span><span class="lv-title">${esc(tLevelTitle(l))}</span><span class="lv-stars" aria-label="${r ? esc(t('levels.starsAria', { n: r.stars })) : esc(t('levels.unfinishedAria'))}">${stars}</span>`,
          () => this.startLevel(l),
        );
        if (cur) b.dataset.autofocus = '';
        grid.append(b);
      }
      if (!levels.length) grid.append(el('p', 'coming', bilingual('這一章還在準備中，敬請期待！', 'This chapter is coming soon.')));
      sec.append(grid);
      list.append(sec);
    }
    box.append(list);
    this.openOverlay(box, 'sheet', t('levels.title'));
    this.overlayKind = { kind: 'levels', track: trackId };
  }

  private buildCompleteCard(oldTitle: string): HTMLElement {
    const { level } = this.game;
    const track = trackOf(level);
    const stars = this.game.stars();
    const par = level.par + this.game.bonusPar;
    const next = nextLevel(level.id);
    const newTitle = tPlayerTitle(this.game.titleFor(track.id));
    const card = el('div', 'term-win-card');
    card.setAttribute('role', 'status');
    card.setAttribute('aria-label', t('win.title'));
    const starsHtml = [0, 1, 2].map((i) => `<span class="${i < stars ? 'on' : ''}">${ICONS.star}</span>`).join('');
    const showSpellZh = getLocale() !== 'en';
    const learnedHtml = level.learned
      .map((c) => {
        const sp = showSpellZh ? spellName(c) : '';
        return `<code>${esc(learnedLabel(c))}${sp ? `｜${esc(sp)}` : ''}</code>`;
      })
      .join('');
    card.innerHTML = `<div class="win-head"><div class="win-avatar">${cursorImg(52, 'happy', 'jump')}</div><div class="win-title-block"><div class="win-kicker">${esc(levelLabel(level))} ${esc(tLevelTitle(level))}</div><div class="win-heading-row"><h2 class="win-title">${esc(next ? t('win.title') : t('win.trackClear'))}</h2><div class="big-stars win-stars" aria-label="${esc(t('levels.starsAria', { n: stars }))}">${starsHtml}</div></div></div></div><p class="complete-stat win-stat">${t('win.stat', { count: this.game.commandCount, par })}${this.game.usedHint ? t('win.usedHint') : ''}</p><p class="star-rule win-rule">${esc(t('win.starRule', { par, par2: par * 2 }))}</p>${newTitle !== oldTitle && newTitle ? `<div class="new-title win-new-title">${t('win.newTitle', { track: esc(track.name), title: esc(newTitle) })}</div>` : ''}${this.renderCompleteRewards()}<p class="outro win-outro">${rich(tLevelOutro(level))}</p><div class="learned win-learned">${learnedHtml}</div>`;
    const actions = el('div', 'win-actions');
    const primary = next
      ? button('btn primary', esc(t('win.nextBtn', { label: levelLabel(next), title: tLevelTitle(next) })), () => this.goNext())
      : button('btn primary', esc(t('win.backMapBtn')), () => this.showLevelSelect(track.id));
    actions.append(
      primary,
      ...(next ? [button('btn', `${ICONS.map}<span>${esc(t('win.mapBtn'))}</span>`, () => this.showLevelSelect(track.id))] : []),
      button('btn ghost', `${ICONS.restart}<span>${esc(t('win.replayBtn'))}</span>`, () => this.restartLevel()),
    );
    card.append(actions);
    return card;
  }

  private showCompleteInline(oldTitle: string): void {
    this.lastWinOldTitle = oldTitle;
    const card = this.buildCompleteCard(oldTitle);
    this.term.printNode('win-card-line', card);
    this.term.focus();
    this.celebrate();
  }

  private closeVim(): void {
    if (!this.vimView) return;
    this.vimView.root.remove();
    this.vimView = null;
    this.term.root.classList.remove('vim-active');
  }

  private openVim(path: string): void {
    this.closeVim();
    const exists = this.game.world.fs.exists(path);
    const isRoot = (this.game.world.user ?? 'apprentice') === 'root';
    const mode = exists ? this.game.world.fs.mode(path) : 0o644;
    const readonly = exists && !isRoot && (mode & 0o200) === 0;
    const protectedOverwrite = exists && isProtectedFor(this.game.world, path, 'overwrite');
    const name = displayPath(path);
    let savedDuringSession = false;

    const view = new VimView(
      {
        path,
        displayName: name,
        content: exists ? (this.game.world.fs.read(path) ?? '') : '',
        isNew: !exists,
        readonly,
        protectedOverwrite,
      },
      {
        onSave: (session) => {
          savedDuringSession = true;
          this.game.world.fs.write(path, session.getText());
          this.refresh();
        },
        onClose: (session) => {
          const saved = savedDuringSession || session.savedOnce;
          const forcedQuit = session.forcedQuit;
          const actions = [...session.actions];
          const content = session.getText();
          this.closeVim();
          if (saved) {
            this.term.print([{ text: bilingual(`（已存檔並離開 vim：${name}）`, `Saved ${name} and exited Vim.`), kind: 'dim' }]);
          } else if (forcedQuit) {
            this.term.print([{ text: bilingual(`（已放棄修改並離開 vim：${name}）`, `Discarded changes to ${name} and exited Vim.`), kind: 'dim' }]);
          } else {
            this.term.print([{ text: bilingual(`（已離開 vim：${name}）`, `Closed ${name} and exited Vim.`), kind: 'dim' }]);
          }
          const res = this.game.applyVim(path, { saved, forcedQuit, content, actions });
          this.afterTurn(res);
          this.term.focus();
        },
      },
    );

    this.vimView = view;
    this.term.root.classList.add('vim-active');
    this.term.root.append(view.root);
    view.focus();
  }

  private openEditor(path: string): void {
    const box = el('div', 'modal editor');
    const content = this.game.world.fs.read(path) ?? '';
    box.innerHTML = `<div class="modal-head"><h2>${bilingual('編輯', 'Edit')} <code>${esc(displayPath(path))}</code></h2></div><p class="editor-tip">${bilingual('改完按「儲存」。這是遊戲提供的簡易編輯器。', 'Select Save when you are finished.')}</p>`;
    const ta = el('textarea', 'editor-text');
    ta.value = content;
    ta.spellcheck = false;
    ta.setAttribute('aria-label', bilingual('檔案內容', 'File contents'));
    ta.dataset.autofocus = '';
    const actions = el('div', 'modal-actions');
    actions.append(
      button('btn primary', bilingual('儲存', 'Save'), () => {
        const text = ta.value === '' || ta.value.endsWith('\n') ? ta.value : ta.value + '\n';
        this.closeOverlay(true);
        const res = this.game.applyEdit(path, text);
        this.term.print([{ text: bilingual(`（已儲存 ${displayPath(path)}）`, `Saved ${displayPath(path)}.`), kind: 'dim' }]);
        this.afterTurn(res);
      }),
      button('btn ghost', bilingual('取消', 'Cancel'), () => this.closeOverlay(true)),
    );
    box.append(ta, actions);
    // Esc／點外面關閉：有改過內容先確認，避免手滑把剛打的字丟掉
    const cancel = () => {
      if (ta.value !== content && !window.confirm(t('editor.discardConfirm'))) {
        ta.focus();
        return;
      }
      this.closeOverlay(true);
    };
    this.openOverlay(box, 'center', bilingual('編輯檔案', 'Edit file'), true, cancel);
  }

  private celebrate(): void {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const host = el('div', 'confetti');
    host.setAttribute('aria-hidden', 'true');
    const colors = ['#ffc857', '#ff6b4a', '#3ee6c4', '#ff7ab6', '#8fb8ff', '#fff4d6'];
    for (let i = 0; i < 60; i++) {
      const p = el('i');
      p.style.left = `${Math.random() * 100}%`;
      p.style.background = colors[i % colors.length];
      p.style.animationDelay = `${Math.random() * 0.4}s`;
      p.style.animationDuration = `${1.6 + Math.random() * 1.2}s`;
      p.style.setProperty('--dx', `${(Math.random() - 0.5) * 160}px`);
      p.style.setProperty('--rot', `${Math.random() * 720 - 360}deg`);
      host.append(p);
    }
    this.shell.append(host);
    window.setTimeout(() => host.remove(), 3200);
  }

  private applyAppearance(): void {
    setActiveFlame(this.rewards.state.flame);
    if (this.rewards.state.theme) this.shell.dataset.theme = this.rewards.state.theme;
    else delete this.shell.dataset.theme;
  }

  private announceBadges(badges: BadgeDef[]): void {
    if (!badges.length) return;
    const names = badges.map((b) => bilingual(`「${b.name}」`, localReward(b).name)).join(bilingual('、', ', '));
    this.term.printHtml('goal-done', `${ICONS.star}<span>${bilingual('解鎖勳章：', 'Badge unlocked: ')}<b>${esc(names)}</b> (+50 ${esc(t('rewards.coins'))})</span>`);
    this.showBadgeBanners(badges);
  }

  /** 動態成就解鎖橫幅（右上角／手機置頂居中，不蓋住終端機、不搶焦點，約 5.5 秒淡出）。 */
  private showBadgeBanners(badges: BadgeDef[]): void {
    badges.forEach((badge, idx) => {
      window.setTimeout(() => {
        const b = localReward(badge);
        const card = el('div', 'ach-toast');
        card.setAttribute('role', 'status');
        card.innerHTML = `<div class="ach-glow" aria-hidden="true"></div><img class="pixel-art ach-icon" src="${b.img}" width="44" height="44" alt="" aria-hidden="true" /><div class="ach-body"><div class="ach-kicker">${ICONS.sparkle}${esc(t('rewards.achKicker'))}<span class="ach-coin">+50 ${esc(t('rewards.coins'))}</span></div><div class="ach-name">${esc(b.name)}</div><div class="ach-desc">${esc(b.desc)}</div></div><div class="ach-actions"></div>`;
        let timer = 0;
        const dismiss = () => {
          window.clearTimeout(timer);
          void popOut(card, { x: 36, scale: 0.96, opacity: 0 }).then(() => card.remove());
          window.setTimeout(() => card.remove(), 800);
        };
        const acts = card.querySelector('.ach-actions')!;
        const hallBtn = button('btn sm primary ach-open', esc(t('rewards.achOpen')), () => {
          dismiss();
          this.showRewardsModal('badges');
        });
        const closeBtn = button('ach-close', ICONS.close, dismiss, t('rewards.achClose'));
        acts.append(hallBtn, closeBtn);
        this.achStack.append(card);
        void popIn(card, { x: 60, scale: 0.92, opacity: 0 });
        timer = window.setTimeout(dismiss, 5500);
      }, idx * 240);
    });
  }

  private renderCompleteRewards(): string {
    const r = this.lastReward;
    if (!r || (r.coinsEarned <= 0 && r.newBadges.length === 0)) return '';
    const coinHtml =
      r.coinsEarned > 0
        ? `<div class="complete-coins"><img class="pixel-art coin-icon" src="${STARDUST_COIN}" width="20" height="20" alt="" aria-hidden="true" />${t('win.coinsEarned', { coins: r.coinsEarned, total: this.rewards.state.coins })}</div>`
        : '';
    const badgesHtml = r.newBadges.length
      ? `<div class="complete-badges">${r.newBadges
          .map((b) => `<span class="complete-badge"><img class="pixel-art" src="${b.img}" width="28" height="28" alt="" aria-hidden="true" /><b>${esc(localReward(b).name)}</b></span>`)
          .join('')}</div>`
      : '';
    return `<div class="complete-reward">${coinHtml}${badgesHtml}</div>`;
  }

  private showRewardsModal(tab: 'badges' | 'shop', fromTitle = false): void {
    const box = el('div', 'modal rewards-modal');
    const close = () => {
      if (fromTitle) this.backToTitle();
      else this.closeOverlay(true);
    };
    const head = el('div', 'modal-head');
    const headRight = el(
      'div',
      'rewards-head-right',
      `<span class="coin-summary"><img class="pixel-art coin-icon" src="${STARDUST_COIN}" width="20" height="20" alt="" aria-hidden="true" /><b>${this.rewards.state.coins}</b> ${esc(t('rewards.coins'))}</span>`,
    );
    headRight.append(this.makeLangBtn('ghost sm'));
    head.append(
      el('h2', '', esc(t('rewards.title'))),
      headRight,
      button('icon-btn', ICONS.close, close, t('rewards.close')),
    );
    box.append(head);

    const tabs = el('div', 'track-tabs rewards-tabs');
    tabs.setAttribute('role', 'tablist');
    const bTab = button(
      `track-tab${tab === 'badges' ? ' on' : ''}`,
      `${ICONS.medal}<span>${esc(t('rewards.tabBadges', { got: this.rewards.state.unlocked.length, total: BADGES.length }))}</span>`,
      () => this.showRewardsModal('badges', fromTitle),
    );
    bTab.setAttribute('role', 'tab');
    bTab.setAttribute('aria-selected', String(tab === 'badges'));
    const sTab = button(
      `track-tab${tab === 'shop' ? ' on' : ''}`,
      `${ICONS.bag}<span>${esc(t('rewards.tabShop'))}</span>`,
      () => this.showRewardsModal('shop', fromTitle),
    );
    sTab.setAttribute('role', 'tab');
    sTab.setAttribute('aria-selected', String(tab === 'shop'));
    tabs.append(bTab, sTab);
    box.append(tabs);

    const body = el('div', 'rewards-body');
    if (tab === 'badges') {
      body.append(
        renderAchievementWall({
          completed: this.game.progress.completed,
          state: this.rewards.state,
          initialFilter: this.badgeWallFilter,
          onFilterChange: (f) => {
            this.badgeWallFilter = f;
          },
          onSelectLevel: (levelId) => {
            const lv = levelById(levelId);
            if (lv) this.startLevel(lv);
          },
          onTryTerminal: () => {
            if (fromTitle) this.startLevel(this.game.level);
            else this.closeOverlay(true);
          },
        }),
      );
    } else {
      body.append(
        el(
          'div',
          'shop-banner',
          `<img class="pixel-art" src="${APOTHECARY_SCENE}" alt="" aria-hidden="true" loading="lazy" decoding="async" /><div class="shop-banner-text"><b>${esc(t('rewards.shopTitle'))}</b><p>${esc(t('rewards.shopDesc'))}</p></div>`,
        ),
      );
      const renderShopGroup = (title: string, items: ShopItem[], resetKind?: 'flame' | 'theme') => {
        const sec = el('section', 'rewards-section');
        const heading = el('div', 'rewards-sec-head');
        heading.append(el('h3', 'rewards-sec-title', esc(title)));
        if (resetKind === 'flame' && this.rewards.state.flame) {
          heading.append(
            button('btn ghost sm', bilingual('恢復預設火焰', 'Restore default flame'), () => {
              this.rewards.equipFlame(null);
              this.applyAppearance();
              this.renderMission();
              this.toast(bilingual('已恢復預設小火精火焰', 'Default flame restored.'));
              this.showRewardsModal('shop', fromTitle);
            }),
          );
        }
        if (resetKind === 'theme' && this.rewards.state.theme) {
          heading.append(
            button('btn ghost sm', bilingual('恢復預設石板', 'Restore default theme'), () => {
              this.rewards.equipTheme(null);
              this.applyAppearance();
              this.toast(bilingual('已恢復預設星夜終端機主題', 'Default terminal theme restored.'));
              this.showRewardsModal('shop', fromTitle);
            }),
          );
        }
        sec.append(heading);

        const grid = el('div', 'shop-grid');
        for (const item of items) {
          const it = localReward(item);
          const owned = this.rewards.state.owned.includes(it.id);
          const count = this.rewards.state.potions[it.id] ?? 0;
          const active =
            (it.kind === 'flame' && this.rewards.state.flame === it.id) ||
            (it.kind === 'theme' && this.rewards.state.theme === it.id);
          const card = el('div', `shop-card${owned || count > 0 ? ' owned' : ''}${active ? ' active' : ''}`);
          card.innerHTML = `<img class="pixel-art shop-img" src="${it.img}" width="56" height="56" alt="" aria-hidden="true" loading="lazy" decoding="async" /><div class="shop-info"><b>${esc(it.name)}</b><p>${esc(it.desc)}</p></div>`;
          const act = el('div', 'shop-actions');
          if (it.kind === 'potion') {
            if (count > 0) act.append(el('span', 'owned-count', bilingual(`持有 ${count} 瓶`, `Owned: ${count}`)));
            const buyBtn = button('btn sm', bilingual(`兌換 ${it.price} 幣`, `Buy · ${it.price} Stardust`), () => {
              const r = this.rewards.buy(it.id);
              if (!r.ok) {
                this.toast(r.reason ?? bilingual('無法兌換', 'Purchase unavailable.'));
                return;
              }
              this.buildHeader();
              this.toast(bilingual(`已兌換「${it.name}」`, `Purchased ${it.name}.`));
              this.showRewardsModal('shop', fromTitle);
            });
            buyBtn.disabled = this.rewards.state.coins < it.price;
            act.append(buyBtn);
            if (count > 0) {
              const useBtn = button('btn primary sm', fromTitle ? bilingual('進關使用', 'Use in a level') : bilingual('立即使用', 'Use now'), () => {
                if (fromTitle) {
                  this.toast(bilingual('進入關卡後就能使用魔法藥水！', 'Enter a level to use the potion.'));
                  return;
                }
                this.applyPotionEffect(it);
              });
              act.append(useBtn);
            }
          } else if (owned) {
            if (active) {
              act.append(el('span', 'equipped-tag', bilingual('套用中', 'Equipped')));
            } else {
              act.append(
                button('btn primary sm', bilingual('立即套用', 'Equip'), () => {
                  if (it.kind === 'flame') this.rewards.equipFlame(it.id);
                  else this.rewards.equipTheme(it.id);
                  this.applyAppearance();
                  this.renderMission();
                  this.toast(bilingual(`已套用「${it.name}」`, `Equipped ${it.name}.`));
                  this.showRewardsModal('shop', fromTitle);
                }),
              );
            }
          } else {
            const buyBtn = button('btn sm', bilingual(`解鎖 ${it.price} 幣`, `Unlock · ${it.price} Stardust`), () => {
              const r = this.rewards.buy(it.id);
              if (!r.ok) {
                this.toast(r.reason ?? bilingual('無法兌換', 'Purchase unavailable.'));
                return;
              }
              this.applyAppearance();
              this.renderMission();
              this.buildHeader();
              this.toast(bilingual(`已解鎖並套用「${it.name}」`, `Unlocked and equipped ${it.name}.`));
              this.showRewardsModal('shop', fromTitle);
            });
            buyBtn.disabled = this.rewards.state.coins < it.price;
            act.append(buyBtn);
          }
          card.append(act);
          grid.append(card);
        }
        sec.append(grid);
        return sec;
      };
      body.append(
        renderShopGroup(bilingual('魔法藥水（消耗品）', 'Potions'), SHOP_ITEMS.filter((i) => i.kind === 'potion')),
        renderShopGroup(bilingual('小火精「游標」火焰外觀（永久）', 'Flame styles'), SHOP_ITEMS.filter((i) => i.kind === 'flame'), 'flame'),
        renderShopGroup(bilingual('符文石板終端機主題（永久）', 'Terminal themes'), SHOP_ITEMS.filter((i) => i.kind === 'theme'), 'theme'),
      );
    }
    box.append(body);
    this.openOverlay(box, 'sheet', t('rewards.title'), true, close);
    this.overlayKind = { kind: 'rewards', tab, fromTitle };
  }

  private applyPotionEffect(it: ShopItem): void {
    if (!this.rewards.usePotion(it.id)) return;
    this.closeOverlay(true);
    if (it.id === 'potion_clarity') {
      this.game.freeHints += 1;
      const message = bilingual('澄澈思路藥水生效：下一次看完整提示不扣星。', 'Clarity Potion active. Your next full hint costs no stars.');
      this.toast(message);
      this.term.print([{ text: message, kind: 'ok' }]);
      this.updateHintButton();
    } else if (it.id === 'potion_grace') {
      this.game.bonusPar += 3;
      const limit = this.game.level.par + this.game.bonusPar;
      const message = bilingual(`微風寬限藥水生效：本關三星步數門檻 +3（目前為 ${limit} 步）。`, `Breeze Potion active. The three-star limit increased by three to ${limit} commands.`);
      this.toast(message);
      this.term.print([{ text: message, kind: 'ok' }]);
    } else if (it.id === 'potion_hourglass') {
      this.restartLevel();
      this.toast(bilingual('時光重整露生效：已還原本關初始狀態！', 'Hourglass Elixir restored the starting state.'));
    } else if (it.id === 'potion_cheat_sheet') {
      const track = trackOf(this.game.level);
      const cmds = [...new Set(levelsOfTrack(track.id).flatMap((l) => l.learned))];
      const lines = [
        { text: bilingual(`=== 游標特調筆記茶：${track.name} 路線咒語速查 ===`, `=== ${track.name} Command Reference ===`), kind: 'info' as const },
        ...cmds.map((c) => {
          const sp = getLocale() === 'en' ? undefined : spellName(c);
          return { text: `  ${learnedLabel(c).padEnd(18)}${sp ? `｜${sp}` : ''}`, kind: 'out' as const };
        }),
        { text: bilingual('提示：輸入 tldr <指令> 可查看詳細用法與範例。', 'Type tldr <command> for usage and examples.'), kind: 'dim' as const },
      ];
      this.term.print(lines);
      this.toast(bilingual('已在終端機印出本路線咒語速查小抄！', 'Command reference printed in the terminal.'));
    }
    this.buildHeader();
  }

  private toast(text: string, icon: 'check' | 'spark' = 'check'): void {
    const mark = icon === 'spark' ? `<span class="toast-spark" aria-hidden="true">${ICONS.sparkle}</span>` : ICONS.check;
    const t = el('div', `toast${icon === 'spark' ? ' clue-toast' : ''}`, `${mark}<span>${esc(text)}</span>`);
    this.toastHost.replaceChildren(t);
    void popIn(t, { scale: 0.85, y: -18, opacity: 0 });
    window.setTimeout(() => {
      void popOut(t, { scale: 0.96, y: -10, opacity: 0 }).then(() => t.remove());
      window.setTimeout(() => t.remove(), 800);
    }, 2200);
  }
}

/** 節點在 root 底下的子元素索引路徑（重畫後用同一條路徑找回對應的捲動容器） */
/** 對話框裡可以拿到焦點的元素（依畫面順序） */
function focusablesIn(root: HTMLElement): HTMLElement[] {
  return [...root.querySelectorAll<HTMLElement>('button, input, textarea, select, [tabindex]')].filter((x) => !(x as HTMLButtonElement).disabled);
}

function pathOf(root: Element, node: Element): number[] {
  const path: number[] = [];
  for (let n: Element | null = node; n && n !== root; n = n.parentElement) {
    if (!n.parentElement) return [];
    path.unshift([...n.parentElement.children].indexOf(n));
  }
  return path;
}

function nodeAt(root: Element, path: number[]): HTMLElement | null {
  let n: Element | undefined = root;
  for (const i of path) n = n?.children[i];
  return (n as HTMLElement | undefined) ?? null;
}

function trapFocus(container: HTMLElement, e: KeyboardEvent): void {
  const items = [...container.querySelectorAll<HTMLElement>('button:not([disabled]), textarea, input, [tabindex="0"]')].filter((x) => x.offsetParent !== null);
  if (!items.length) return;
  const first = items[0];
  const last = items[items.length - 1];
  if (e.shiftKey && document.activeElement === first) {
    e.preventDefault();
    last.focus();
  } else if (!e.shiftKey && document.activeElement === last) {
    e.preventDefault();
    first.focus();
  }
}

export const ALL_LEVEL_COUNT = LEVELS.length;
export const TRACK_LEVELS = (t: TrackId) => levelsOfTrack(t).length;

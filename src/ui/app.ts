/** 整個遊戲畫面：標題畫面（選路線）、關卡選單、任務面板、終端機、資料夾樹、分支圖與各種對話框。 */
import { complete } from '../engine/complete';
import { currentBranch, headId } from '../engine/git';
import { displayPath } from '../engine/path';
import { isProtectedFor } from '../engine/protect';
import { Game, type TurnResult } from '../game/game';
import { LEVELS, STAGES, TRACKS, levelLabel, levelsOfStage, levelsOfTrack, nextLevel, stageOf, trackOf, type Level, type Speaker, type TrackId } from '../game/levels';
import { load, save } from '../game/storage';
import { COMMAND_DOCS, spellName } from '../engine/docs';
import { BADGES, RewardStore, SHOP_ITEMS, badgeProgress, badgeSummary, type BadgeDef, type ShopItem } from '../game/badges';
import { SANDBOX_PRESETS, SANDBOX_SCENARIO_IDS, SANDBOX_TRACK_IDS, type SandboxId } from '../game/sandbox';
import { APOTHECARY_SCENE, HERO_BANNER, ICONS, SCENE_ART, STARDUST_COIN, TRACK_ART, characterImg, cursorImg, noteSvg, pearlSvg, setActiveFlame } from './art';
import { button, el, esc, rich } from './dom';
import { FsTreeView, gitBadges } from './fstree';
import { GraphView } from './graph';
import { Terminal } from './terminal';
import { VarsView } from './vars';
import { OnboardingTour, hasSeenTour } from './tour';
import { VimView } from './vim-view';
import { buildWhyCardHtml } from './why';
import { DockLayout } from './dock';

type Tab = 'mission' | 'tree' | 'graph';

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
  private readonly dock: DockLayout;
  private overlay: HTMLElement | null = null;
  private vimView: VimView | null = null;
  private tab: Tab = 'mission';
  private readonly rewards = new RewardStore();
  private lastReward: { coinsEarned: number; newBadges: BadgeDef[] } | null = null;
  private hintBtn: HTMLButtonElement | null = null;
  /** 上一次畫面顯示的子任務達成狀態（用來找出「新達成」的線索、播動畫） */
  private lastShown: boolean[] = [];
  /** 玩家自己勾選的冒險筆記（只影響畫面，過關仍只看 check） */
  private clueNotes = new Set<number>();
  /** 進入自由沙盒前的正式關卡，離開沙盒時可直接返回 */
  private savedCampaignLevel: Level | null = null;

  constructor(private readonly root: HTMLElement) {
    this.game = new Game();
    this.shell = el('div', 'app');
    this.header = el('header', 'topbar');
    this.stage = el('main', 'stage');
    this.mission = el('aside', 'panel mission');
    this.mission.setAttribute('aria-label', '劇情與冒險筆記');
    this.tabs = el('nav', 'tabs');
    this.tabs.setAttribute('aria-label', '切換畫面');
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
    this.root.append(this.shell);

    this.buildTabs();
    this.term.onSubmit = (cmd) => this.submit(cmd);
    this.term.onCancel = () => this.game.cancelPending();
    this.term.onTab = (value) => complete(this.game.world, value);

    this.applyAppearance();
    this.enterLevel(this.game.level, false, false);
    this.showTitle();
  }

  // ───────────── 版面 ─────────────

  private buildHeader(): void {
    const sandbox = this.game.sandbox;
    const sandboxPreset = sandbox ? SANDBOX_PRESETS[sandbox] : null;
    const level = this.game.level;
    const track = sandboxPreset ? TRACKS.find((t) => t.id === sandboxPreset.track)! : trackOf(level);
    this.header.innerHTML = '';
    const brand = button('brand', `${pearlSvg(30)}<span class="brand-text"><b>Shell Quest</b><small>指令冒險</small></span>`, () => this.showTitle(), '回到標題畫面');
    const pill = sandbox
      ? button(
          'level-pill',
          `${ICONS.map}<span class="pill-text"><small>${sandboxPreset?.category === 'scenario' ? '實戰演練沙盒' : '自由沙盒練習'}</small><b>${esc(sandboxPreset!.title)}</b></span>${ICONS.chevron}`,
          () => this.showSandboxPicker(),
          '切換沙盒路線',
        )
      : button(
          'level-pill',
          `${ICONS.map}<span class="pill-text"><small>${esc(track.name)}・${esc(stageOf(level).title)}</small><b>${esc(levelLabel(level))} ${esc(level.title)}</b></span>${ICONS.chevron}`,
          () => this.showLevelSelect(track.id),
          '開啟關卡選單',
        );
    pill.dataset.track = track.id;
    const right = el('div', 'top-right');
    const coinBtn = button(
      'coin-pill',
      `<img class="pixel-art coin-icon" src="${STARDUST_COIN}" width="18" height="18" alt="" aria-hidden="true" /><b>${this.rewards.state.coins}</b><span class="coin-sep" aria-hidden="true">・</span><span class="coin-label">勳章 </span><span class="coin-badges">${this.rewards.state.unlocked.length}/${BADGES.length}</span>`,
      () => {
        this.showRewardsModal('badges', false);
      },
      '開啟勳章殿堂與星露藥舖',
    );
    const layoutBtn = button('layout-reset', '<span aria-hidden="true">▦</span><span class="layout-reset-text">重設版面</span>', () => {
      this.dock.reset();
      this.toast('版面已恢復預設');
    }, '重設面板版面（可拖曳面板標題列換位置、拖拉分隔線調整大小）');
    layoutBtn.title = '拖曳面板標題列可換位置，拖拉分隔線可調整大小；按這裡恢復預設版面';
    right.append(layoutBtn);
    right.append(coinBtn, el('span', 'player-title', `<small>${esc(track.name)} 稱號</small><b>${esc(this.game.titleFor(track.id))}</b>`));
    this.header.append(brand, pill, right);
  }

  private buildTabs(): void {
    const items: Array<[Tab, string]> = [
      ['mission', '劇情'],
      ['tree', '資料夾'],
      ['graph', '分支圖'],
    ];
    this.tabs.innerHTML = '';
    for (const [id, label] of items) {
      const b = button('tab', esc(label), () => {
        this.setTab(id);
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
    const missionTab = this.tabs.querySelector<HTMLButtonElement>('.tab[data-tab="mission"]');
    if (missionTab) missionTab.textContent = '劇情';
    const treeTab = this.tabs.querySelector<HTMLButtonElement>('.tab[data-tab="tree"]');
    if (treeTab) treeTab.textContent = hasVars ? '資料夾／變數' : '資料夾';
    this.vars.reset();
    this.buildHeader();
    this.renderMission();
    this.term.clear();
    this.term.setContinuation(false);
    this.term.setConfirmMode(false);
    const stage = stageOf(level);
    const track = trackOf(level);
    this.term.printHtml(
      'banner',
      `<div class="banner-chapter">${esc(track.name)} 路線・第 ${stage.no} 章 ${esc(stage.title)}<span class="rank" data-rank="${esc(stage.rank)}">${esc(stage.rank)}</span></div><div class="banner-title">${esc(levelLabel(level))} ${esc(level.title)}</div><div class="banner-tip">先讀左側 <b>STEP 1 劇情</b>認識咒語，再依 <b>STEP 2 冒險筆記</b>在下方 <code>$</code> 旁施法；查範例打 <code>tldr 指令</code>，卡關打 <code>hint</code>。</div>`,
    );
    if (this.game.history.length) {
      this.term.print([{ text: `（已載入這一關的進度：你下過 ${this.game.history.length} 個指令）`, kind: 'dim' }]);
    }
    this.refresh();
    this.setTab('mission');
    if (allowTour) this.maybeStartTour();
  }

  private maybeStartTour(): void {
    if (this.game.sandbox || this.overlay) return;
    if (this.game.level.id.endsWith('-1-1') && !hasSeenTour()) {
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
    const preset = SANDBOX_PRESETS[id];
    const track = preset.track;
    this.shell.dataset.sandbox = 'on';
    this.shell.dataset.track = track;
    const hasVars = preset.vars;
    this.shell.dataset.vars = hasVars ? 'on' : 'off';
    const missionTab = this.tabs.querySelector<HTMLButtonElement>('.tab[data-tab="mission"]');
    if (missionTab) missionTab.textContent = '沙盒';
    const treeTab = this.tabs.querySelector<HTMLButtonElement>('.tab[data-tab="tree"]');
    if (treeTab) treeTab.textContent = hasVars ? '資料夾／變數' : '資料夾';
    this.vars.reset();
    this.buildHeader();
    this.renderSandboxPanel(id);
    this.term.setContinuation(false);
    this.term.setConfirmMode(false);
    this.term.clear();
    const kindLabel = preset.category === 'scenario' ? '實戰演練場景' : '自由沙盒練習模式';
    this.term.printHtml(
      'banner',
      `<div class="banner-chapter">${kindLabel}<span class="rank" data-rank="沙盒">自由探索</span></div><div class="banner-title">${esc(preset.title)}</div><div class="banner-tip">隨意嘗試任何指令——本模式不算星、不給星塵幣、不解鎖勳章；弄亂可隨時按左側「重置場景」。</div>`,
    );
    this.refresh();
    this.setTab('mission');
    this.term.focus();
  }

  private renderSandboxPanel(id: SandboxId): void {
    const preset = SANDBOX_PRESETS[id];
    const track = preset.track;
    this.mission.innerHTML = '';
    this.hintBtn = null;
    const sceneSrc = SCENE_ART[preset.scene];
    const badgeTag = preset.category === 'scenario' ? '實戰演練' : '無目標';
    const head = el(
      'div',
      'mission-head',
      `${sceneSrc ? `<div class="mission-scene"><img class="pixel-art" src="${sceneSrc}" alt="" aria-hidden="true" decoding="async" /></div>` : ''}<div class="chapter-tag">${preset.category === 'scenario' ? '沙盒實戰場景' : '自由沙盒練習'}<span class="rank" data-rank="沙盒">${badgeTag}</span></div><h1 class="level-title">${esc(preset.title)}</h1>`,
    );
    const note = el('p', 'sb-intro', `${rich(preset.intro)}<br><small>本模式純離線運作，不算星、不給星塵幣、不解鎖勳章，也不會影響你的冒險進度。</small>`);

    // 實戰場景建議練習方向（只描述目標，絕不洩漏完整指令）
    let goalsSec: HTMLElement | null = null;
    if (preset.goals?.length) {
      goalsSec = el('section', 'sb-goals');
      goalsSec.innerHTML = `<div class="notes-head"><h2>建議練習方向</h2><span class="notes-count">純目標・自由解法</span></div><ul class="sb-goal-list">${preset.goals.map((g) => `<li>${esc(g)}</li>`).join('')}</ul>`;
    }

    const switcher = el('div', 'sb-switcher');
    const trackRow = el('div', 'sb-tracks');
    trackRow.append(el('span', 'sb-group-lbl', '基礎路線'));
    for (const tid of SANDBOX_TRACK_IDS) {
      const t = TRACKS.find((x) => x.id === tid)!;
      trackRow.append(
        button(`btn sm ${tid === id ? 'primary' : 'ghost'}`, esc(t.name), () => {
          this.enterSandbox(tid);
        }),
      );
    }
    const scenRow = el('div', 'sb-tracks sb-scenarios');
    scenRow.append(el('span', 'sb-group-lbl', '實戰場景'));
    const scenShort: Record<string, string> = {
      webapp: 'Web 部署',
      'docker-deploy': 'Docker 部署',
      'shell-auto': 'Shell 自動化',
      incident: '事故排障',
      'git-team': 'Git 協作',
    };
    for (const sid of SANDBOX_SCENARIO_IDS) {
      scenRow.append(
        button(`btn sm ${sid === id ? 'primary' : 'ghost'}`, esc(scenShort[sid] ?? SANDBOX_PRESETS[sid].title), () => {
          this.enterSandbox(sid);
        }),
      );
    }
    switcher.append(trackRow, scenRow);

    const actions = el('div', 'mission-actions');
    actions.append(
      button('btn ghost', `${ICONS.restart}<span>${preset.category === 'scenario' ? '重置場景' : '重置沙盒世界'}</span>`, () => {
        this.enterSandbox(id);
        this.toast('沙盒場景已重置');
      }),
      button('btn', `${ICONS.map}<span>回到冒險</span>`, () => {
        this.enterLevel(this.savedCampaignLevel ?? LEVELS[0], false);
        this.term.focus();
      }),
    );

    // 咒語說明側欄（純閱讀，顯示 tldr 與範例，絕不自動填入終端機）
    const docsSec = el('section', 'sb-docs');
    docsSec.innerHTML = '<div class="notes-head"><h2>咒語速查手冊</h2><span class="notes-count">純閱讀・請親手輸入</span></div>';
    const list = el('div', 'sb-doc-list');
    const docs = COMMAND_DOCS.filter((d) => d.group === track || (track === 'bash' && d.group === 'unix') || d.group === 'game');
    const seenDocNames = new Set(docs.map((d) => d.name));
    if (preset.extraDocs?.length) {
      for (const ed of preset.extraDocs) {
        if (seenDocNames.has(ed.name)) continue;
        const det = el('details', 'sb-doc');
        const label = ed.spell ? `<code>${esc(ed.name)}</code> <span class="sb-spell">｜${esc(ed.spell)}</span>` : `<code>${esc(ed.name)}</code>`;
        const exHtml = ed.examples.map((e) => `<div class="sb-ex"><small>${esc(e.desc)}</small><code>${esc(e.cmd)}</code></div>`).join('');
        det.innerHTML = `<summary>${label}</summary><div class="sb-doc-body"><p>${esc(ed.desc)}</p>${exHtml}</div>`;
        list.append(det);
      }
    }
    for (const d of docs) {
      const det = el('details', 'sb-doc');
      const label = d.spell ? `<code>${esc(d.name)}</code> <span class="sb-spell">｜${esc(d.spell)}</span>` : `<code>${esc(d.name)}</code>`;
      const exHtml = (d.tldr?.length ? d.tldr : d.example ? [{ desc: d.usage, cmd: d.example }] : [])
        .map((e) => `<div class="sb-ex"><small>${esc(e.desc)}</small><code>${esc(e.cmd)}</code></div>`)
        .join('');
      det.innerHTML = `<summary>${label}</summary><div class="sb-doc-body"><p>${esc(d.desc)}</p>${exHtml}</div>`;
      list.append(det);
    }
    docsSec.append(list);
    this.mission.append(head, note, ...(goalsSec ? [goalsSec] : []), switcher, actions, docsSec);
  }

  private showSandboxPicker(): void {
    const box = el('div', 'modal sb-picker');
    const head = el('div', 'modal-head', '<h2>自由沙盒與實戰場景</h2>');
    head.append(button('icon-btn', ICONS.close, () => this.closeOverlay(true), '關閉'));
    const desc = el('p', 'sb-picker-desc', '純離線自由練習場：無過關限制、不算星、不改冒險存檔，弄亂隨時一鍵重置。');

    const baseHead = el('h3', 'sb-picker-sub', '基礎路線練習場');
    const baseGrid = el('div', 'sb-picker-grid');
    for (const tid of SANDBOX_TRACK_IDS) {
      const p = SANDBOX_PRESETS[tid];
      const b = button('sb-pick-card', `<b>${esc(p.title)}</b><span>${esc(p.subtitle)}</span>`, () => {
        this.enterSandbox(tid);
      });
      b.dataset.sandboxId = tid;
      baseGrid.append(b);
    }

    const scenHead = el('h3', 'sb-picker-sub', '實戰演練場景（模擬真實工程情境）');
    const scenGrid = el('div', 'sb-picker-grid');
    for (const sid of SANDBOX_SCENARIO_IDS) {
      const p = SANDBOX_PRESETS[sid];
      const b = button('sb-pick-card scenario', `<b>${esc(p.title)}</b><span>${esc(p.subtitle)}</span>`, () => {
        this.enterSandbox(sid);
      });
      b.dataset.sandboxId = sid;
      scenGrid.append(b);
    }

    box.append(head, desc, baseHead, baseGrid, scenHead, scenGrid);
    this.openOverlay(box, 'center', '自由沙盒與實戰場景');
  }

  private renderMission(): void {
    const { level } = this.game;
    const stage = stageOf(level);
    const track = trackOf(level);
    this.mission.innerHTML = '';
    const sceneSrc = level.scene ? SCENE_ART[level.scene] : undefined;
    const head = el(
      'div',
      'mission-head',
      `${sceneSrc ? `<div class="mission-scene"><img class="pixel-art" src="${sceneSrc}" alt="" aria-hidden="true" decoding="async" /></div>` : ''}<div class="chapter-tag">${esc(track.name)}・第 ${stage.no} 章 ${esc(stage.title)}<span class="rank" data-rank="${esc(stage.rank)}">${esc(stage.rank)}</span></div><h1 class="level-title"><span class="level-no">${esc(levelLabel(level))}</span>${esc(level.title)}</h1>`,
    );
    // 左側閱讀與遊玩順序導引：① 先讀劇情 → ② 照冒險筆記在終端機施法
    const guide = el(
      'div',
      'flow-guide',
      `<span class="flow-step active"><b>①</b> 先讀劇情找咒語</span><span class="flow-arrow" aria-hidden="true">→</span><button type="button" class="flow-step flow-jump"><b>②</b> 照冒險筆記施法</button>`,
    );
    const story = el('details', 'story');
    story.open = true;
    story.innerHTML = `<summary class="step-head"><span class="step-pill">STEP 1</span><span class="step-title">先讀劇情</span><span class="step-sub">背景與新咒語都在這裡</span></summary>`;
    const list = el('div', 'story-list');
    for (const d of level.story) {
      list.append(el('div', `say say-${d.who}`, `<div class="avatar">${AVATAR[d.who]()}</div><div class="bubble"><div class="who">${SPEAKER_NAME[d.who]}</div><p>${rich(d.text)}</p></div>`));
    }
    story.append(list);
    // 冒險筆記：只顯示劇情式線索（clue），絕不顯示含指令的 objective.text
    const notes = el('section', 'quest-notes');
    notes.setAttribute('aria-labelledby', 'notes-title');
    notes.innerHTML = `<div class="notes-head"><span class="step-pill step-2">STEP 2</span><h2 id="notes-title">冒險筆記</h2><span class="notes-count"></span></div>`;
    guide.querySelector('.flow-jump')?.addEventListener('click', () => {
      notes.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    const ol = el('ol', 'clue-list');
    level.objectives.forEach((o, i) => {
      const li = el('li', 'clue');
      const input = el('input', 'clue-check');
      input.type = 'checkbox';
      input.id = `clue-${i}`;
      input.dataset.i = String(i);
      const row = el(
        'label',
        'clue-row',
        `<span class="clue-mark" aria-hidden="true"></span><span class="clue-text">${o.clue?.trim() ? rich(o.clue.trim()) : '<span class="clue-unknown" aria-label="尚未揭曉的線索">？？？</span>'}</span><span class="clue-tag"></span>`,
      );
      row.htmlFor = input.id;
      li.append(input, row);
      ol.append(li);
    });
    ol.addEventListener('change', (e) => this.onClueToggle(e));
    notes.append(ol, el('p', 'notes-tip', '讀完劇情後，在右側終端機打指令；達成會自動打勾，未達成的也可手動勾當筆記。'));
    const actions = el('div', 'mission-actions mission-sticky');
    this.hintBtn = button('btn hint-btn', '', () => this.showHint());
    actions.append(
      this.hintBtn,
      button('btn ghost', `${ICONS.restart}<span>重新開始</span>`, () => this.restartLevel()),
      button('btn ghost tour-replay-btn', '導覽', () => this.tour.start(), '重看新手互動導覽'),
    );
    const hintBox = el('div', 'hint-box');
    hintBox.hidden = true;
    // 自然閱讀順序：關卡標題 → 步驟導引 → STEP 1 劇情 → STEP 2 冒險筆記 → 提示框 → 固定底部操作列
    this.mission.append(head, guide, story, notes, hintBox, actions);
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
        input.title = verified ? '這條線索已經達成' : '自己勾選或取消，當作冒險筆記（不影響過關判定）';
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
      if (tag) tag.textContent = verified ? '達成' : checked[i] ? '筆記' : '';
    });
    const count = this.mission.querySelector('.notes-count');
    if (count) count.textContent = `${shown.filter(Boolean).length}/${shown.length}`;
    this.lastShown = shown;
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
    const cost = full && !this.game.usedHint ? (this.game.freeHints > 0 ? '免費' : '−1★') : '';
    b.innerHTML = `${ICONS.bulb}<span>${full ? '完整提示' : '提示'}</span>${cost ? `<small class="hint-cost">${cost}</small>` : ''}`;
    b.classList.toggle('full', full);
    b.setAttribute(
      'aria-label',
      full ? `完整提示${cost === '−1★' ? '（看了這關少 1 顆星）' : cost === '免費' ? '（藥水生效，這次不扣星）' : ''}` : '提示（只給方向，不扣星）',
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
    const res = this.game.run(cmd);
    this.term.setContinuation(!!res.incomplete);
    this.term.setConfirmMode(!!this.game.world.pendingRm?.queue.length);
    if (res.incomplete) return;
    if (res.effects.clear) this.term.clear();
    this.term.print(res.lines);
    if (res.effects.hint) {
      if (this.game.sandbox) this.term.print([{ text: '（自由沙盒沒有關卡目標，想查指令範例可輸入 tldr <指令> 或看左側手冊）', kind: 'dim' }]);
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
    this.afterTurn(res);
  }

  private afterTurn(res: Pick<TurnResult, 'completed'>): void {
    // 只用劇情式線索（clue）回饋，絕不顯示含指令的 objective.text
    const shown = this.game.shownDone();
    const newly = shown.flatMap((v, i) => (v && !this.lastShown[i] ? [i] : []));
    if (newly.length) {
      const total = shown.length;
      const count = shown.filter(Boolean).length;
      const clues = newly.map((i) => this.game.level.objectives[i].clue?.trim() ?? '');
      for (const clue of clues) {
        this.term.printHtml(
          'goal-done',
          `<span class="spark" aria-hidden="true">✦</span><span>${clue ? `線索達成：<b>${rich(clue)}</b>` : '王國起了變化……'}（${count}/${total}）</span>`,
        );
      }
      this.pingTab('mission');
      if (!res.completed) {
        const plain = (t: string) => t.replace(/\*\*/g, '');
        this.toast(
          newly.length > 1 ? `一次達成 ${newly.length} 條線索！（${count}/${total}）` : clues[0] ? `線索達成：${plain(clues[0])}` : `王國起了變化……（${count}/${total}）`,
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

  private showHint(): void {
    const text = this.game.nextHint();
    const tag = this.game.lastHintLayer === 2 ? '<b class="hint-tag full">完整提示</b>' : '<b class="hint-tag">方向提示</b>';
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
    this.toast('已重新開始這一關');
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
    this.closeOverlay();
    const same = level.id === this.game.level.id;
    this.enterLevel(level, !same || this.game.completed);
    this.term.focus();
  }

  // ───────────── 對話框 ─────────────

  private openOverlay(node: HTMLElement, className: string, label: string, closable = true): void {
    this.closeOverlay();
    this.tour.close(false);
    const ov = el('div', `overlay ${className}`);
    ov.setAttribute('role', 'dialog');
    ov.setAttribute('aria-modal', 'true');
    ov.setAttribute('aria-label', label);
    ov.append(node);
    ov.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && closable) this.closeOverlay(true);
      if (e.key === 'Tab') trapFocus(ov, e);
    });
    this.shell.append(ov);
    this.overlay = ov;
    this.shell.classList.add('has-overlay');
    ov.scrollTop = 0;
    const first = node.querySelector<HTMLElement>('[data-autofocus]') ?? node.querySelector<HTMLElement>('button, textarea, input');
    first?.focus({ preventScroll: true });
    ov.scrollTop = 0;
  }

  private closeOverlay(focusTerm = false): void {
    this.overlay?.remove();
    this.overlay = null;
    this.shell.classList.remove('has-overlay');
    if (focusTerm) this.focusActiveInput();
  }

  private showTitle(): void {
    const card = el('div', 'title-card');
    const hero = el('div', 'title-hero');
    hero.innerHTML = `
      <img class="pixel-art hero-bg" src="${HERO_BANNER}" alt="" aria-hidden="true" decoding="async" />
      <div class="hero-scrim"></div>
      <div class="hero-content">
        <div class="title-pearl">${cursorImg(104, 'normal', 'bob')}</div>
        <h1 class="logo"><span class="logo-en">Shell Quest</span><span class="logo-zh">指令冒險</span></h1>
        <p class="tagline">在指令王國 Shellandia，用真實終端機咒語從新手練到專家</p>
        <p class="title-story">這裡沒有滑鼠，王國的一磚一瓦全由<b>資料夾與檔案</b>編織而成。<br>帶著小火精「游標」，任選一條路線展開冒險！</p>
      </div>`;
    card.append(hero);
    const cards = el('div', 'track-cards');
    for (const t of TRACKS) {
      const p = this.game.trackProgress(t.id);
      const ready = p.total > 0;
      const art = TRACK_ART[t.id];
      const b = button(
        'track-card',
        `<span class="track-art"><img class="pixel-art" src="${art.src}" alt="" aria-hidden="true" decoding="async" /><span class="track-place">${esc(art.place)}</span></span><span class="track-body"><span class="track-name">${esc(t.name)}</span><span class="track-tag">${esc(t.tagline)}</span><span class="track-desc">${esc(t.desc)}</span><span class="track-meta">${ready ? `稱號：<b>${esc(this.game.titleFor(t.id))}</b>・${p.done}/${p.total} 關・${ICONS.star}${p.stars}` : '關卡製作中'}</span><span class="track-go">${ready ? (p.done ? '繼續' : '開始') : '敬請期待'}${ICONS.chevron}</span></span>`,
        () => {
          const lv = this.game.nextInTrack(t.id);
          if (lv) this.startLevel(lv);
        },
      );
      b.dataset.track = t.id;
      b.disabled = !ready;
      cards.append(b);
    }
    card.append(cards);
    const actions = el('div', 'title-actions');
    const resume = this.savedCampaignLevel ?? this.game.level;
    const cont = button('btn primary', `繼續上次：${esc(trackOf(resume).name)} ${esc(levelLabel(resume))} ${esc(resume.title)}`, () => {
      this.closeOverlay();
      if (this.game.sandbox) this.enterLevel(resume, false);
      else this.maybeStartTour();
      this.term.focus();
    });
    cont.dataset.autofocus = '';
    actions.append(
      cont,
      button('btn', `${ICONS.map}<span>關卡選單</span>`, () => {
        this.showLevelSelect(trackOf(resume).id);
      }),
      button('btn', `<span>自由沙盒練習</span>`, () => {
        this.showSandboxPicker();
      }),
      button(
        'btn',
        `<img class="pixel-art coin-icon" src="${STARDUST_COIN}" width="18" height="18" alt="" aria-hidden="true" /><span>勳章與藥舖（${this.rewards.state.unlocked.length}/${BADGES.length}）</span>`,
        () => {
          this.showRewardsModal('badges', true);
        },
      ),
    );
    card.append(actions);
    const wrap = el('div', 'title-wrap');
    wrap.append(card);
    this.openOverlay(wrap, 'title-screen', 'Shell Quest：指令冒險', false);
  }

  private showLevelSelect(trackId: TrackId): void {
    const box = el('div', 'modal level-select');
    const head = el('div', 'modal-head');
    head.append(el('h2', '', '關卡選單'), button('icon-btn', ICONS.close, () => this.closeOverlay(true), '關閉關卡選單'));
    box.append(head);
    const tabs = el('div', 'track-tabs');
    tabs.setAttribute('role', 'tablist');
    for (const t of TRACKS) {
      const b = button(`track-tab${t.id === trackId ? ' on' : ''}`, `${esc(t.name)}`, () => this.showLevelSelect(t.id));
      b.dataset.track = t.id;
      b.setAttribute('role', 'tab');
      b.setAttribute('aria-selected', String(t.id === trackId));
      tabs.append(b);
    }
    box.append(tabs);
    const track = TRACKS.find((t) => t.id === trackId)!;
    const p = this.game.trackProgress(trackId);
    const pct = p.total ? Math.round((p.done / p.total) * 100) : 0;
    box.append(
      el(
        'div',
        'progress-card',
        `<div class="progress-text"><span>${esc(track.name)} 稱號 <b>${esc(this.game.titleFor(trackId))}</b></span><span>完成 ${p.done}/${p.total} 關・${ICONS.star} ${p.stars}</span></div><div class="progress-bar" role="progressbar" aria-label="${esc(track.name)} 路線進度" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}"><i style="width:${pct}%"></i></div>`,
      ),
    );
    const list = el('div', 'chapter-list');
    for (const s of STAGES.filter((x) => x.track === trackId)) {
      const levels = levelsOfStage(s.id);
      const cdone = levels.filter((l) => this.game.progress.completed[l.id]).length;
      const sec = el('section', 'chapter');
      sec.append(
        el(
          'div',
          'chapter-head',
          `<span class="chapter-no">${s.no}</span><div><h3>${esc(s.title)}<span class="rank" data-rank="${esc(s.rank)}">${esc(s.rank)}</span></h3><p>${esc(s.subtitle)}</p></div><span class="chapter-count">${levels.length ? `${cdone}/${levels.length}` : '製作中'}</span>`,
        ),
      );
      const grid = el('div', 'level-grid');
      for (const l of levels) {
        const r = this.game.progress.completed[l.id];
        const cur = l.id === this.game.level.id;
        const stars = r ? '★'.repeat(r.stars) + '☆'.repeat(3 - r.stars) : '';
        const b = button(
          `level-btn${r ? ' cleared' : ''}${cur ? ' current' : ''}`,
          `<span class="lv-id">${esc(levelLabel(l))}</span><span class="lv-title">${esc(l.title)}</span><span class="lv-stars" aria-label="${r ? `${r.stars} 顆星` : '尚未完成'}">${stars}</span>`,
          () => this.startLevel(l),
        );
        if (cur) b.dataset.autofocus = '';
        grid.append(b);
      }
      if (!levels.length) grid.append(el('p', 'coming', '這一章還在準備中，敬請期待！'));
      sec.append(grid);
      list.append(sec);
    }
    box.append(list);
    this.openOverlay(box, 'sheet', '關卡選單');
  }

  private showCompleteInline(oldTitle: string): void {
    const { level } = this.game;
    const track = trackOf(level);
    const stars = this.game.stars();
    const par = level.par + this.game.bonusPar;
    const next = nextLevel(level.id);
    const newTitle = this.game.titleFor(track.id);
    const card = el('div', 'term-win-card');
    card.setAttribute('role', 'status');
    card.setAttribute('aria-label', '過關');
    const starsHtml = [0, 1, 2].map((i) => `<span class="${i < stars ? 'on' : ''}">${ICONS.star}</span>`).join('');
    const learnedHtml = level.learned
      .map((c) => {
        const sp = spellName(c);
        return `<code>${esc(c)}${sp ? `｜${esc(sp)}` : ''}</code>`;
      })
      .join('');
    card.innerHTML = `<div class="win-head"><div class="win-avatar">${cursorImg(52, 'happy', 'jump')}</div><div class="win-title-block"><div class="win-kicker">${esc(levelLabel(level))} ${esc(level.title)}</div><div class="win-heading-row"><h2 class="win-title">${next ? '過關！' : '路線全破！'}</h2><div class="big-stars win-stars" aria-label="${stars} 顆星">${starsHtml}</div></div></div></div><p class="complete-stat win-stat">你用了 <b>${this.game.commandCount}</b> 個指令（三星目標：${par} 個以內）${this.game.usedHint ? '・看過完整提示 <b>−1★</b>' : ''}</p><p class="star-rule win-rule">星數規則：${par} 個指令內 3 星、${par * 2} 個內 2 星，其餘 1 星；看過「完整提示」少 1 星（最低 1 星），只看「方向提示」不扣星。</p>${newTitle !== oldTitle && newTitle ? `<div class="new-title win-new-title">獲得 ${esc(track.name)} 新稱號：<b>${esc(newTitle)}</b></div>` : ''}${this.renderCompleteRewards()}<p class="outro win-outro">${rich(level.outro)}</p><div class="learned win-learned">${learnedHtml}</div>`;
    const actions = el('div', 'win-actions');
    const primary = next
      ? button('btn primary', `下一關：${esc(levelLabel(next))} ${esc(next.title)}`, () => this.goNext())
      : button('btn primary', '回到關卡選單', () => this.showLevelSelect(track.id));
    actions.append(
      primary,
      ...(next ? [button('btn', '關卡選單', () => this.showLevelSelect(track.id))] : []),
      button('btn ghost', '再玩一次', () => this.restartLevel()),
    );
    card.append(actions);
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
            this.term.print([{ text: `（已存檔並離開 vim：${name}）`, kind: 'dim' }]);
          } else if (forcedQuit) {
            this.term.print([{ text: `（已放棄修改並離開 vim：${name}）`, kind: 'dim' }]);
          } else {
            this.term.print([{ text: `（已離開 vim：${name}）`, kind: 'dim' }]);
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
    box.innerHTML = `<div class="modal-head"><h2>編輯 <code>${esc(displayPath(path))}</code></h2></div><p class="editor-tip">改完按「儲存」。這是遊戲提供的簡易編輯器。</p>`;
    const ta = el('textarea', 'editor-text');
    ta.value = content;
    ta.spellcheck = false;
    ta.setAttribute('aria-label', '檔案內容');
    ta.dataset.autofocus = '';
    const actions = el('div', 'modal-actions');
    actions.append(
      button('btn primary', '儲存', () => {
        const text = ta.value === '' || ta.value.endsWith('\n') ? ta.value : ta.value + '\n';
        this.closeOverlay(true);
        const res = this.game.applyEdit(path, text);
        this.term.print([{ text: `（已儲存 ${displayPath(path)}）`, kind: 'dim' }]);
        this.afterTurn(res);
      }),
      button('btn ghost', '取消', () => this.closeOverlay(true)),
    );
    box.append(ta, actions);
    this.openOverlay(box, 'center', '編輯檔案');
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
    const names = badges.map((b) => `「${b.name}」`).join('、');
    this.term.printHtml('goal-done', `${ICONS.star}<span>解鎖勳章：<b>${esc(names)}</b>（+50 星塵幣）</span>`);
    this.showBadgeBanners(badges);
  }

  /** 動態成就解鎖橫幅（右上角／手機置頂居中，不蓋住終端機、不搶焦點，約 5.5 秒淡出）。 */
  private showBadgeBanners(badges: BadgeDef[]): void {
    badges.forEach((b, idx) => {
      window.setTimeout(() => {
        const card = el('div', 'ach-toast');
        card.setAttribute('role', 'status');
        card.innerHTML = `<div class="ach-glow" aria-hidden="true"></div><img class="pixel-art ach-icon" src="${b.img}" width="44" height="44" alt="" aria-hidden="true" /><div class="ach-body"><div class="ach-kicker">✦ 成就解鎖！<span class="ach-coin">+50 星塵幣</span></div><div class="ach-name">${esc(b.name)}</div><div class="ach-desc">${esc(b.desc)}</div></div><div class="ach-actions"></div>`;
        let timer = 0;
        const dismiss = () => {
          window.clearTimeout(timer);
          card.classList.add('out');
          window.setTimeout(() => card.remove(), 260);
        };
        const acts = card.querySelector('.ach-actions')!;
        const hallBtn = button('btn sm primary ach-open', '前往殿堂', () => {
          dismiss();
          this.showRewardsModal('badges');
        });
        const closeBtn = button('ach-close', '✕', dismiss, '關閉成就通知');
        acts.append(hallBtn, closeBtn);
        this.achStack.append(card);
        timer = window.setTimeout(dismiss, 5500);
      }, idx * 240);
    });
  }

  private renderCompleteRewards(): string {
    const r = this.lastReward;
    this.lastReward = null;
    if (!r || (r.coinsEarned <= 0 && r.newBadges.length === 0)) return '';
    const coinHtml =
      r.coinsEarned > 0
        ? `<div class="complete-coins"><img class="pixel-art coin-icon" src="${STARDUST_COIN}" width="20" height="20" alt="" aria-hidden="true" />獲得 <b>+${r.coinsEarned}</b> 星塵幣（目前共 ${this.rewards.state.coins} 枚）</div>`
        : '';
    const badgesHtml = r.newBadges.length
      ? `<div class="complete-badges">${r.newBadges
          .map((b) => `<span class="complete-badge"><img class="pixel-art" src="${b.img}" width="28" height="28" alt="" aria-hidden="true" /><b>${esc(b.name)}</b></span>`)
          .join('')}</div>`
      : '';
    return `<div class="complete-reward">${coinHtml}${badgesHtml}</div>`;
  }

  private showRewardsModal(tab: 'badges' | 'shop', fromTitle = false): void {
    const box = el('div', 'modal rewards-modal');
    const close = () => {
      if (fromTitle) this.showTitle();
      else this.closeOverlay(true);
    };
    const head = el('div', 'modal-head');
    head.append(
      el('h2', '', '勳章殿堂與星露藥舖'),
      el(
        'div',
        'rewards-head-right',
        `<span class="coin-summary"><img class="pixel-art coin-icon" src="${STARDUST_COIN}" width="20" height="20" alt="" aria-hidden="true" /><b>${this.rewards.state.coins}</b> 星塵幣</span>`,
      ),
      button('icon-btn', ICONS.close, close, '關閉勳章與藥舖'),
    );
    box.append(head);

    const tabs = el('div', 'track-tabs rewards-tabs');
    tabs.setAttribute('role', 'tablist');
    const bTab = button(
      `track-tab${tab === 'badges' ? ' on' : ''}`,
      `勳章殿堂（${this.rewards.state.unlocked.length}/${BADGES.length}）`,
      () => this.showRewardsModal('badges', fromTitle),
    );
    bTab.setAttribute('role', 'tab');
    bTab.setAttribute('aria-selected', String(tab === 'badges'));
    const sTab = button(
      `track-tab${tab === 'shop' ? ' on' : ''}`,
      '星露藥舖（道具與外觀）',
      () => this.showRewardsModal('shop', fromTitle),
    );
    sTab.setAttribute('role', 'tab');
    sTab.setAttribute('aria-selected', String(tab === 'shop'));
    tabs.append(bTab, sTab);
    box.append(tabs);

    const body = el('div', 'rewards-body');
    if (tab === 'badges') {
      const sum = badgeSummary(this.rewards.state.unlocked);
      const summaryEl = el(
        'div',
        'rewards-progress-summary',
        `<div class="rps-main"><div class="rps-row"><b>總成就進度</b><span>${sum.total.current}/${sum.total.target}（${sum.total.pct}%）</span></div><div class="rps-bar" role="progressbar" aria-label="總成就進度" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${sum.total.pct}"><i style="width:${sum.total.pct}%"></i></div></div><div class="rps-subs"><div class="rps-sub"><div class="rps-row"><span>章節通關</span><b>${sum.chapter.current}/${sum.chapter.target}</b></div><div class="rps-bar sm"><i style="width:${sum.chapter.pct}%"></i></div></div><div class="rps-sub"><div class="rps-row"><span>特殊彩蛋</span><b>${sum.special.current}/${sum.special.target}</b></div><div class="rps-bar sm special"><i style="width:${sum.special.pct}%"></i></div></div></div>`,
      );
      body.append(summaryEl);

      const renderGroup = (title: string, list: BadgeDef[]) => {
        const sec = el('section', 'rewards-section');
        const got = list.filter((b) => this.rewards.state.unlocked.includes(b.id)).length;
        sec.append(el('h3', 'rewards-sec-title', `${esc(title)}<span>${got}/${list.length}</span>`));
        const grid = el('div', 'badge-grid');
        for (const b of list) {
          const unlocked = this.rewards.state.unlocked.includes(b.id);
          const prog = !unlocked ? badgeProgress(b.id, this.game.progress.completed, this.rewards.state) : null;
          const pct = prog && prog.target > 0 ? Math.min(100, Math.round((prog.current / prog.target) * 100)) : 0;
          const progHtml = prog
            ? `<div class="badge-prog"><div class="badge-prog-bar"><i style="width:${pct}%"></i></div><span class="badge-prog-lbl">${esc(prog.label)}</span></div>`
            : '';
          grid.append(
            el(
              'div',
              `badge-card${unlocked ? ' unlocked' : ' locked'}`,
              `<img class="pixel-art badge-img" src="${b.img}" width="56" height="56" alt="" aria-hidden="true" decoding="async" /><div class="badge-info"><b>${esc(b.name)}</b><p>${esc(b.desc)}</p>${progHtml}<span class="badge-tag">${unlocked ? '已解鎖' : '未解鎖'}</span></div>`,
            ),
          );
        }
        sec.append(grid);
        return sec;
      };
      body.append(
        renderGroup('章節通關勳章（15 枚）', BADGES.filter((b) => b.group === 'chapter')),
        renderGroup('特殊與彩蛋勳章（9 枚）', BADGES.filter((b) => b.group === 'special')),
      );
    } else {
      body.append(
        el(
          'div',
          'shop-banner',
          `<img class="pixel-art" src="${APOTHECARY_SCENE}" alt="" aria-hidden="true" decoding="async" /><div class="shop-banner-text"><b>星露藥舖</b><p>首次過關 +30、三星 +20、每枚勳章 +50 星塵幣。永久外觀可隨時免費切換！</p></div>`,
        ),
      );
      const renderShopGroup = (title: string, items: ShopItem[], resetKind?: 'flame' | 'theme') => {
        const sec = el('section', 'rewards-section');
        const heading = el('div', 'rewards-sec-head');
        heading.append(el('h3', 'rewards-sec-title', esc(title)));
        if (resetKind === 'flame' && this.rewards.state.flame) {
          heading.append(
            button('btn ghost sm', '恢復預設火焰', () => {
              this.rewards.equipFlame(null);
              this.applyAppearance();
              this.renderMission();
              this.toast('已恢復預設小火精火焰');
              this.showRewardsModal('shop', fromTitle);
            }),
          );
        }
        if (resetKind === 'theme' && this.rewards.state.theme) {
          heading.append(
            button('btn ghost sm', '恢復預設石板', () => {
              this.rewards.equipTheme(null);
              this.applyAppearance();
              this.toast('已恢復預設星夜終端機主題');
              this.showRewardsModal('shop', fromTitle);
            }),
          );
        }
        sec.append(heading);

        const grid = el('div', 'shop-grid');
        for (const it of items) {
          const owned = this.rewards.state.owned.includes(it.id);
          const count = this.rewards.state.potions[it.id] ?? 0;
          const active =
            (it.kind === 'flame' && this.rewards.state.flame === it.id) ||
            (it.kind === 'theme' && this.rewards.state.theme === it.id);
          const card = el('div', `shop-card${owned || count > 0 ? ' owned' : ''}${active ? ' active' : ''}`);
          card.innerHTML = `<img class="pixel-art shop-img" src="${it.img}" width="56" height="56" alt="" aria-hidden="true" decoding="async" /><div class="shop-info"><b>${esc(it.name)}</b><p>${esc(it.desc)}</p></div>`;
          const act = el('div', 'shop-actions');
          if (it.kind === 'potion') {
            if (count > 0) act.append(el('span', 'owned-count', `持有 ${count} 瓶`));
            const buyBtn = button('btn sm', `兌換 ${it.price} 幣`, () => {
              const r = this.rewards.buy(it.id);
              if (!r.ok) {
                this.toast(r.reason ?? '無法兌換');
                return;
              }
              this.buildHeader();
              this.toast(`已兌換「${it.name}」`);
              this.showRewardsModal('shop', fromTitle);
            });
            buyBtn.disabled = this.rewards.state.coins < it.price;
            act.append(buyBtn);
            if (count > 0) {
              const useBtn = button('btn primary sm', fromTitle ? '進關使用' : '立即使用', () => {
                if (fromTitle) {
                  this.toast('進入關卡後就能使用魔法藥水！');
                  return;
                }
                this.applyPotionEffect(it);
              });
              act.append(useBtn);
            }
          } else if (owned) {
            if (active) {
              act.append(el('span', 'equipped-tag', '套用中'));
            } else {
              act.append(
                button('btn primary sm', '立即套用', () => {
                  if (it.kind === 'flame') this.rewards.equipFlame(it.id);
                  else this.rewards.equipTheme(it.id);
                  this.applyAppearance();
                  this.renderMission();
                  this.toast(`已套用「${it.name}」`);
                  this.showRewardsModal('shop', fromTitle);
                }),
              );
            }
          } else {
            const buyBtn = button('btn sm', `解鎖 ${it.price} 幣`, () => {
              const r = this.rewards.buy(it.id);
              if (!r.ok) {
                this.toast(r.reason ?? '無法兌換');
                return;
              }
              this.applyAppearance();
              this.renderMission();
              this.buildHeader();
              this.toast(`已解鎖並套用「${it.name}」`);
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
        renderShopGroup('魔法藥水（消耗品）', SHOP_ITEMS.filter((i) => i.kind === 'potion')),
        renderShopGroup('小火精「游標」火焰外觀（永久）', SHOP_ITEMS.filter((i) => i.kind === 'flame'), 'flame'),
        renderShopGroup('符文石板終端機主題（永久）', SHOP_ITEMS.filter((i) => i.kind === 'theme'), 'theme'),
      );
    }
    box.append(body);
    this.openOverlay(box, 'sheet', '勳章殿堂與星露藥舖');
  }

  private applyPotionEffect(it: ShopItem): void {
    if (!this.rewards.usePotion(it.id)) return;
    this.closeOverlay(true);
    if (it.id === 'potion_clarity') {
      this.game.freeHints += 1;
      this.toast('已喝下澄澈思路藥水：下一次看完整提示不扣星！');
      this.term.print([{ text: '✨ 澄澈思路藥水生效：下一次看完整提示不扣星。', kind: 'ok' }]);
      this.updateHintButton();
    } else if (it.id === 'potion_grace') {
      this.game.bonusPar += 3;
      this.toast(`已喝下微風寬限藥水：本關三星門檻寬限至 ${this.game.level.par + this.game.bonusPar} 步！`);
      this.term.print([{ text: `✨ 微風寬限藥水生效：本關三星步數門檻 +3（目前為 ${this.game.level.par + this.game.bonusPar} 步）。`, kind: 'ok' }]);
    } else if (it.id === 'potion_hourglass') {
      this.restartLevel();
      this.toast('時光重整露生效：已還原本關初始狀態！');
    } else if (it.id === 'potion_cheat_sheet') {
      const track = trackOf(this.game.level);
      const cmds = [...new Set(levelsOfTrack(track.id).flatMap((l) => l.learned))];
      const lines = [
        { text: `=== 游標特調筆記茶：${track.name} 路線咒語速查 ===`, kind: 'info' as const },
        ...cmds.map((c) => {
          const sp = spellName(c);
          return { text: `  ${c.padEnd(18)}${sp ? `｜${sp}` : ''}`, kind: 'out' as const };
        }),
        { text: '提示：輸入 tldr <指令> 可查看詳細用法與範例。', kind: 'dim' as const },
      ];
      this.term.print(lines);
      this.toast('已在終端機印出本路線咒語速查小抄！');
    }
    this.buildHeader();
  }

  private toast(text: string, icon: 'check' | 'spark' = 'check'): void {
    const mark = icon === 'spark' ? '<span class="toast-spark" aria-hidden="true">✦</span>' : ICONS.check;
    const t = el('div', `toast${icon === 'spark' ? ' clue-toast' : ''}`, `${mark}<span>${esc(text)}</span>`);
    this.toastHost.replaceChildren(t);
    window.setTimeout(() => t.classList.add('out'), 2200);
    window.setTimeout(() => t.remove(), 2700);
  }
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

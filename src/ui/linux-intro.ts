/** 第 1 關前的「Linux 環境介紹」（純新手 4 卡片圖文指南，繁中／EN 完整雙語、純離線、不阻擋老手）。 */
import { getLocale, t, type Locale } from '../i18n/locale';
import { ICONS, cursorImg } from './art';
import { button, el, esc } from './dom';

export const LINUX_INTRO_KEY = 'sq_linux_intro_seen';

export interface IntroCardData {
  id: 'prompt' | 'tree' | 'anatomy' | 'tips';
  tabLabel: Record<Locale, string>;
  title: Record<Locale, string>;
  lead: Record<Locale, string>;
}

export const LINUX_INTRO_CARDS: readonly IntroCardData[] = [
  {
    id: 'prompt',
    tabLabel: { 'zh-TW': '1. 提示字元', en: '1. Prompt' },
    title: { 'zh-TW': '認識終端機與提示字元', en: 'Terminal & Prompt' },
    lead: {
      'zh-TW': '終端機是直接跟系統對話的視窗。每一行開頭的「提示字元」都會告訴你現在的身分與位置：',
      en: 'The terminal is where you talk directly to Linux. The prompt at the start of each line tells you who and where you are:',
    },
  },
  {
    id: 'tree',
    tabLabel: { 'zh-TW': '2. 樹狀地圖', en: '2. Tree Map' },
    title: { 'zh-TW': 'Linux 樹狀地圖', en: 'Linux Folder Tree' },
    lead: {
      'zh-TW': 'Linux 沒有 C 槽、D 槽，所有資料夾都長在同一棵從根目錄 `/` 開始的樹底下。記住四個最強捷徑符號：',
      en: 'Linux has no C: or D: drives — everything lives under one root tree `/`. Remember these four essential path shortcuts:',
    },
  },
  {
    id: 'anatomy',
    tabLabel: { 'zh-TW': '3. 指令寫法', en: '3. Commands' },
    title: { 'zh-TW': '指令怎麼寫？', en: 'Command Anatomy' },
    lead: {
      'zh-TW': '幾乎所有 Linux 指令都照「指令 [選項] [參數]」三段排列，中間用空白隔開：',
      en: 'Almost every Linux command follows one three-part pattern separated by spaces: command [options] [arguments].',
    },
  },
  {
    id: 'tips',
    tabLabel: { 'zh-TW': '4. 生存技巧', en: '4. Pro Tips' },
    title: { 'zh-TW': '新手四大生存技巧', en: '4 Beginner Survival Tips' },
    lead: {
      'zh-TW': '真正會用終端機的人都不靠死背，而是善用這四個隨手技巧：',
      en: 'Experienced terminal users never memorize everything — they rely on these four everyday habits:',
    },
  },
];

export function hasSeenLinuxIntro(): boolean {
  try {
    return typeof window !== 'undefined' && window.localStorage?.getItem(LINUX_INTRO_KEY) === '1';
  } catch {
    return false;
  }
}

export function markLinuxIntroSeen(): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(LINUX_INTRO_KEY, '1');
    }
  } catch {
    // 無 localStorage 時靜默略過
  }
}

function renderCardBody(id: IntroCardData['id'], lang: Locale): string {
  const en = lang === 'en';
  if (id === 'prompt') {
    const parts = [
      {
        token: 'apprentice',
        cls: 'tok-user',
        name: en ? 'Username' : '使用者名稱',
        desc: en ? 'Who is currently logged in (in Shellandia, you are the apprentice).' : '你現在的身分（在王國裡是見習學徒）。',
      },
      {
        token: '@shellandia',
        cls: 'tok-host',
        name: en ? 'Hostname' : '主機名稱',
        desc: en ? 'Which computer or server this terminal is connected to.' : '目前連線的電腦或伺服器名稱。',
      },
      {
        token: '~',
        cls: 'tok-path',
        name: en ? 'Current Folder' : '目前資料夾',
        desc: en ? 'Where you are standing right now (~ means your personal home folder).' : '你正站著的位置（~ 代表個人家目錄）。',
      },
      {
        token: '$',
        cls: 'tok-sign',
        name: en ? 'Prompt Symbol' : '提示符號',
        desc: en ? '$ means a regular user; # means root (administrator) mode.' : '$ 代表一般使用者；# 代表系統管理員（root）。',
      },
    ];
    return `
      <div class="li-prompt-demo" aria-label="apprentice@shellandia:~$">
        <span class="li-tok tok-user">apprentice</span><span class="li-tok tok-host">@shellandia</span><span class="li-tok-sep">:</span><span class="li-tok tok-path">~</span><span class="li-tok tok-sign">$</span><span class="li-cursor" aria-hidden="true"></span>
      </div>
      <div class="li-grid two-col">
        ${parts
          .map(
            (p) =>
              `<div class="li-item"><code class="li-badge ${p.cls}">${esc(p.token)}</code><div class="li-item-text"><b>${esc(p.name)}</b><p>${esc(p.desc)}</p></div></div>`,
          )
          .join('')}
      </div>`;
  }

  if (id === 'tree') {
    const symbols = [
      {
        sym: '/',
        name: en ? 'Root Directory' : '根目錄（起點）',
        desc: en ? 'The very top of the whole filesystem tree. Every path starts under /.' : '整棵檔案樹的最頂端，所有資料夾都在它底下。',
      },
      {
        sym: '~',
        name: en ? 'Home Directory' : '家目錄（個人基地）',
        desc: en ? 'Shortcut for /home/apprentice — your personal starting folder.' : '/home/apprentice 的縮寫，你的個人起點與行囊。',
      },
      {
        sym: '.',
        name: en ? 'Current Directory' : '目前位置',
        desc: en ? 'Means "right here" (for example, ./script.sh runs a file here).' : '代表「就在這裡」（例如 ./script.sh 執行眼前腳本）。',
      },
      {
        sym: '..',
        name: en ? 'Parent Directory' : '上一層資料夾',
        desc: en ? 'One step up toward the root — type cd .. to step back out.' : '往上一層退一步，例如打 cd .. 回到外層目錄。',
      },
    ];
    const treeDiagram = en
      ? `/                  ← Root (top of the world)\n├── home/\n│   └── apprentice/  ← ~ (your Home)\n│       └── village/ ← . (Current folder)\n├── etc/           ← System configs\n└── var/log/       ← System logs`
      : `/                  ← 根目錄（世界起點）\n├── home/\n│   └── apprentice/  ← ~（你的家目錄）\n│       └── village/ ← .（目前位置，.. 是上一層）\n├── etc/           ← 系統設定檔\n└── var/log/       ← 系統日誌`;
    return `
      <pre class="li-tree-art" aria-label="${esc(en ? 'Linux folder tree diagram' : 'Linux 樹狀目錄示意圖')}">${esc(treeDiagram)}</pre>
      <div class="li-grid two-col">
        ${symbols
          .map(
            (s) =>
              `<div class="li-item"><code class="li-sym">${esc(s.sym)}</code><div class="li-item-text"><b>${esc(s.name)}</b><p>${esc(s.desc)}</p></div></div>`,
          )
          .join('')}
      </div>`;
  }

  if (id === 'anatomy') {
    const blocks = [
      {
        code: 'ls',
        cls: 'tok-user',
        role: en ? 'Command (Verb)' : '指令（動詞）',
        desc: en ? 'What action you want Linux to perform — here, list directory contents.' : '你想做什麼動作，這裡是「列出清單」。',
      },
      {
        code: '-la',
        cls: 'tok-path',
        role: en ? 'Options / Flags' : '選項（開關）',
        desc: en ? 'Starts with - or -- to tweak behavior (-l details + -a hidden files).' : '通常以 - 或 -- 開頭，微調效果（-l 詳細資訊＋-a 顯示隱藏檔）。',
      },
      {
        code: '/var/log',
        cls: 'tok-host',
        role: en ? 'Argument (Target)' : '參數（對象）',
        desc: en ? 'Which file or folder the command should act on.' : '要操作哪個檔案或資料夾（沒寫時通常預設目前位置）。',
      },
    ];
    const note = en
      ? 'Tip: Spaces separate each part. If a file name contains a space, wrap it in quotes like "my note.txt".'
      : '小提醒：各段之間用空白鍵隔開；如果檔名裡剛好有空白，記得用引號包起來，例如 "my note.txt"。';
    return `
      <div class="li-anatomy-demo" aria-label="ls -la /var/log">
        <span class="li-tok tok-user">ls</span>
        <span class="li-tok tok-path">-la</span>
        <span class="li-tok tok-host">/var/log</span>
      </div>
      <div class="li-grid three-col">
        ${blocks
          .map(
            (b) =>
              `<div class="li-item stacked"><code class="li-badge ${b.cls}">${esc(b.code)}</code><b>${esc(b.role)}</b><p>${esc(b.desc)}</p></div>`,
          )
          .join('')}
      </div>
      <p class="li-note">${esc(note)}</p>`;
  }

  // tips
  const tips = [
    {
      key: 'Aa ≠ aa',
      title: en ? 'Case-Sensitive' : '嚴格區分大小寫',
      desc: en ? 'Readme.txt and readme.txt are two different files in Linux. Commands are almost always lowercase.' : 'Readme.txt 和 readme.txt 在 Linux 是不同檔案，指令幾乎都是小寫。',
    },
    {
      key: 'Tab',
      title: en ? 'Tab Autocomplete' : 'Tab 自動補完',
      desc: en ? 'Type the first few letters of a command or file and press Tab — saves time and prevents typos.' : '打出檔名或指令前幾個字按 Tab，系統自動補齊，省時又不怕拼錯。',
    },
    {
      key: '↑ / ↓',
      title: en ? 'Command History' : '↑ ↓ 叫回歷史指令',
      desc: en ? 'Press Up/Down arrows to recall previous commands, edit a typo, and run again.' : '按上下方向鍵直接叫回剛剛打過的指令，改幾個字就能重跑。',
    },
    {
      key: 'tldr',
      title: en ? 'Built-in Cheat Sheet' : 'tldr 隨身小抄',
      desc: en ? 'Forgot how a command works? Type tldr ls (or any command) for concise, real-world examples.' : '忘記怎麼用？打 tldr 指令（例如 tldr ls）就能看最常用範例，不用死背。',
    },
  ];
  return `
    <div class="li-grid two-col">
      ${tips
        .map(
          (tip) =>
            `<div class="li-item"><kbd class="li-kbd">${esc(tip.key)}</kbd><div class="li-item-text"><b>${esc(tip.title)}</b><p>${esc(tip.desc)}</p></div></div>`,
        )
        .join('')}
    </div>`;
}

export interface LinuxIntroOptions {
  initialStep?: number;
  isFirstStart?: boolean;
  finishLabel?: string;
  onStepChange?: (step: number) => void;
  onFinish?: () => void;
  onClose: () => void;
  onLangToggle?: () => void;
}

export function buildLinuxIntroModal(opts: LinuxIntroOptions): HTMLElement {
  const lang = getLocale();
  let step = Math.max(0, Math.min(LINUX_INTRO_CARDS.length - 1, opts.initialStep ?? 0));
  const box = el('div', 'modal linux-intro-modal');

  const head = el('div', 'modal-head');
  const titleWrap = el(
    'div',
    'li-head-title',
    `${cursorImg(36, 'happy')}<div><h2>${esc(t('intro.title'))}</h2><p class="li-sub">${esc(t('intro.subtitle'))}</p></div>`,
  );
  const headRight = el('div', 'li-head-right');
  if (opts.onLangToggle) {
    const langBtn = button(
      'lang-btn li-lang-btn',
      `<span class="lang-full">${esc(t('app.langDesktop'))}</span><span class="lang-short">${esc(t('app.langCompact'))}</span>`,
      opts.onLangToggle,
      t('app.langToggleAria'),
    );
    headRight.append(langBtn);
  }
  headRight.append(button('icon-btn', ICONS.close, () => {
    markLinuxIntroSeen();
    opts.onClose();
  }, t('intro.closeAria')));
  head.append(titleWrap, headRight);

  const tabBar = el('div', 'li-tabs');
  tabBar.setAttribute('role', 'tablist');
  const contentHost = el('div', 'li-content');
  const foot = el('div', 'li-foot');

  const renderStep = () => {
    opts.onStepChange?.(step);
    const card = LINUX_INTRO_CARDS[step];
    tabBar.innerHTML = '';
    LINUX_INTRO_CARDS.forEach((c, idx) => {
      const b = button(`li-tab${idx === step ? ' on' : ''}`, esc(c.tabLabel[lang]), () => {
        step = idx;
        renderStep();
      });
      b.type = 'button';
      b.setAttribute('role', 'tab');
      b.setAttribute('aria-selected', String(idx === step));
      b.dataset.introTab = c.id;
      tabBar.append(b);
    });

    contentHost.innerHTML = `<div class="li-card" data-card="${esc(card.id)}"><h3>${esc(card.title[lang])}</h3><p class="li-lead">${esc(card.lead[lang])}</p>${renderCardBody(card.id, lang)}</div>`;
    contentHost.scrollTop = 0; // 換卡片從頂端讀起（視窗高度固定，分頁列與上下頁按鈕不動）

    foot.innerHTML = '';
    const dots = el(
      'div',
      'li-dots',
      LINUX_INTRO_CARDS.map((_, i) => `<i class="${i === step ? 'on' : ''}"></i>`).join(''),
    );
    dots.setAttribute('aria-hidden', 'true');
    const nav = el('div', 'li-nav');
    const prevBtn = button('btn ghost sm', esc(t('intro.prev')), () => {
      if (step > 0) {
        step--;
        renderStep();
      }
    });
    prevBtn.disabled = step === 0;
    const isLast = step === LINUX_INTRO_CARDS.length - 1;
    const finalText = opts.finishLabel ?? (opts.isFirstStart ? t('intro.startPlay') : t('intro.doneClose'));
    const nextBtn = button(
      'btn primary sm li-next-btn',
      esc(isLast ? finalText : t('intro.next')),
      () => {
        if (isLast) {
          markLinuxIntroSeen();
          if (opts.onFinish) opts.onFinish();
          else opts.onClose();
        } else {
          step++;
          renderStep();
        }
      },
    );
    nextBtn.dataset.autofocus = '';
    nav.append(prevBtn, nextBtn);
    foot.append(dots, nav);
  };

  renderStep();
  box.append(head, tabBar, contentHost, foot);
  return box;
}

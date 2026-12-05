/** 純新手第 1 關輕量互動導覽（Onboarding Tour）：不鎖死終端機、支援 Esc／直接打字自動收起、手機自適應。 */
import { cursorImg } from './art';
import { button, el, esc } from './dom';

const TOUR_KEY = 'sq_tour_seen';

export interface TourStep {
  selector: string;
  title: string;
  body: string;
  /** 手機版切到哪個頁籤才能看見此區塊（null 表示常駐終端機） */
  mobileTab?: 'mission' | 'tree' | null;
}

export const TOUR_STEPS: TourStep[] = [
  {
    selector: '.story',
    title: '① 先讀 STEP 1 劇情',
    body: '先讀這裡的 NPC 對話！劇情裡藏著要用的咒語名字與線索方向，不需要死背指令。',
    mobileTab: 'mission',
  },
  {
    selector: '.quest-notes',
    title: '② 看 STEP 2 冒險筆記',
    body: '完成每一項目標會自動打勾！你也可以自己點選打勾當備忘筆記，不影響過關判定。',
    mobileTab: 'mission',
  },
  {
    selector: '.term-live',
    title: '③ 在終端機 $ 旁直接輸入',
    body: '在 $ 旁直接打指令按 Enter 施法！打檔名按 Tab 可自動補完，按 ↑↓ 可叫回歷史指令。',
    mobileTab: null,
  },
  {
    selector: '.hint-btn',
    title: '④ 卡關幫手：提示與 tldr',
    body: '卡關隨時按「提示」（第 1 層方向提示不扣星），或在終端機打 tldr 指令 翻隨身咒語小抄！',
    mobileTab: 'mission',
  },
];

export function hasSeenTour(): boolean {
  try {
    return window.localStorage.getItem(TOUR_KEY) === '1';
  } catch {
    return false;
  }
}

export function markTourSeen(): void {
  try {
    window.localStorage.setItem(TOUR_KEY, '1');
  } catch {
    // 無 localStorage（私密瀏覽／沙盒 iframe）時靜默略過
  }
}

export class OnboardingTour {
  private card: HTMLElement | null = null;
  private highlighted: HTMLElement | null = null;
  private step = 0;
  private onKeyBound: ((e: KeyboardEvent) => void) | null = null;

  constructor(
    private readonly host: HTMLElement,
    private readonly onSwitchMobileTab: (tab: 'mission' | 'tree') => void,
  ) {}

  get active(): boolean {
    return this.card !== null;
  }

  start(): void {
    this.close(false);
    this.step = 0;
    this.card = el('aside', 'tour-card');
    this.card.setAttribute('role', 'region');
    this.card.setAttribute('aria-label', '新手互動導覽');
    this.host.append(this.card);

    this.onKeyBound = (e: KeyboardEvent) => {
      if (e.key === 'Escape') this.close(true);
    };
    window.addEventListener('keydown', this.onKeyBound);
    this.render();
  }

  close(markSeen = true): void {
    if (markSeen) markTourSeen();
    if (this.highlighted) {
      this.highlighted.classList.remove('tour-focus');
      this.highlighted = null;
    }
    if (this.card) {
      this.card.remove();
      this.card = null;
    }
    if (this.onKeyBound) {
      window.removeEventListener('keydown', this.onKeyBound);
      this.onKeyBound = null;
    }
  }

  private render(): void {
    if (!this.card) return;
    const s = TOUR_STEPS[this.step];
    if (this.highlighted) {
      this.highlighted.classList.remove('tour-focus');
      this.highlighted = null;
    }
    if (s.mobileTab && window.innerWidth <= 720) {
      this.onSwitchMobileTab(s.mobileTab);
    }
    const target = this.host.querySelector<HTMLElement>(s.selector);
    if (target) {
      target.classList.add('tour-focus');
      this.highlighted = target;
      if (window.innerWidth > 720 || s.mobileTab === 'mission') {
        target.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      }
    }

    const dots = TOUR_STEPS.map((_, i) => `<i class="${i === this.step ? 'on' : ''}"></i>`).join('');
    this.card.innerHTML = `<div class="tour-head">${cursorImg(32, 'happy')}<div class="tour-head-text"><span class="tour-kicker">新手導覽 ${this.step + 1}/${TOUR_STEPS.length}</span><h3>${esc(s.title)}</h3></div></div><p class="tour-body">${esc(s.body)}</p><div class="tour-foot"><div class="tour-dots" aria-hidden="true">${dots}</div><div class="tour-btns"></div></div>`;

    const btns = this.card.querySelector('.tour-btns')!;
    const skipBtn = button('btn ghost sm tour-skip', '略過導覽', () => this.close(true));
    const prevBtn = button('btn ghost sm tour-prev', '上一步', () => {
      if (this.step > 0) {
        this.step--;
        this.render();
      }
    });
    prevBtn.disabled = this.step === 0;
    const isLast = this.step === TOUR_STEPS.length - 1;
    const nextBtn = button('btn primary sm tour-next', isLast ? '開始冒險！' : '下一步', () => {
      if (isLast) this.close(true);
      else {
        this.step++;
        this.render();
      }
    });
    btns.append(skipBtn, prevBtn, nextBtn);
  }
}

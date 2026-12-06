/** 純新手第 1 關輕量互動導覽（Onboarding Tour）：不鎖死終端機、支援 Esc／直接打字自動收起、手機自適應、支援即時雙語切換。 */
import { t, type I18nKey } from '../i18n/locale';
import { cursorImg } from './art';
import { button, el, esc, isMobileLayout } from './dom';
import { Spotlight } from './spotlight';

const TOUR_KEY = 'sq_panel_tour_seen';

export interface TourStep {
  selector: string;
  titleKey: I18nKey;
  bodyKey: I18nKey;
  /** 手機版切到哪個頁籤才能看見此區塊 */
  mobileTab?: 'mission' | 'term' | 'tree' | null;
}

export const TOUR_STEPS: TourStep[] = [
  { selector: '.quest-notes', titleKey: 'tour.s1.title', bodyKey: 'tour.s1.body', mobileTab: 'mission' },
  { selector: '.term-live', titleKey: 'tour.s2.title', bodyKey: 'tour.s2.body', mobileTab: 'term' },
  { selector: '.fs-mode-bar', titleKey: 'tour.s3.title', bodyKey: 'tour.s3.body', mobileTab: 'tree' },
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
  /** 聚光燈：壓暗其他面板、只照亮這一步介紹的區塊（不擋點擊，照到的終端機可以直接打字）。 */
  private spot: Spotlight | null = null;
  private step = 0;
  private onKeyBound: ((e: KeyboardEvent) => void) | null = null;

  constructor(
    private readonly host: HTMLElement,
    private readonly onSwitchMobileTab: (tab: 'mission' | 'term' | 'tree') => void,
  ) {}

  private readonly onResize = () => this.focusStep();

  get active(): boolean {
    return this.card !== null;
  }

  start(): void {
    this.close(false);
    this.host.querySelectorAll('.overlay.leaving').forEach((n) => n.remove());
    this.step = 0;
    this.spot = new Spotlight();
    this.host.append(this.spot.root);
    this.card = el('aside', 'tour-card');
    this.card.setAttribute('role', 'region');
    this.card.setAttribute('aria-label', t('tour.aria'));
    this.host.append(this.card);

    this.onKeyBound = (e: KeyboardEvent) => {
      if (e.key === 'Escape') this.close(true);
    };
    window.addEventListener('keydown', this.onKeyBound);
    window.addEventListener('resize', this.onResize);
    this.render();
  }

  /** 語系切換時重繪進行中的導覽卡片。 */
  refreshLocale(): void {
    if (!this.card) return;
    this.card.setAttribute('aria-label', t('tour.aria'));
    this.render();
  }

  close(markSeen = true): void {
    if (markSeen && this.card) {
      markTourSeen();
      this.onSwitchMobileTab('mission');
    }
    window.removeEventListener('resize', this.onResize);
    this.spot?.destroy();
    this.spot = null;
    if (this.card) {
      this.card.remove();
      this.card = null;
    }
    if (this.onKeyBound) {
      window.removeEventListener('keydown', this.onKeyBound);
      this.onKeyBound = null;
    }
  }

  private focusStep(): void {
    if (!this.card) return;
    const s = TOUR_STEPS[this.step];
    if (s.mobileTab && isMobileLayout()) {
      this.onSwitchMobileTab(s.mobileTab);
    }
    const current = this.step === 0 ? this.host.querySelector<HTMLElement>('.now-goal') : null;
    const target = current?.getClientRects().length ? current : this.host.querySelector<HTMLElement>(s.selector);
    // 手機上終端機分頁整頁就是終端機、不用捲；任務分頁裡的區塊要捲進畫面
    this.spot?.focus(target, !isMobileLayout() || s.mobileTab === 'mission');

  }

  private render(): void {
    if (!this.card) return;
    const s = TOUR_STEPS[this.step];
    this.focusStep();
    const dots = TOUR_STEPS.map((_, i) => `<i class="${i === this.step ? 'on' : ''}"></i>`).join('');
    this.card.innerHTML = `<div class="tour-head">${cursorImg(32, 'happy')}<div class="tour-head-text"><span class="tour-kicker">${esc(t('tour.kicker', { cur: this.step + 1, total: TOUR_STEPS.length }))}</span><h3>${esc(t(s.titleKey))}</h3></div></div><p class="tour-body">${esc(t(s.bodyKey))}</p><div class="tour-foot"><div class="tour-dots" aria-hidden="true">${dots}</div><div class="tour-btns"></div></div>`;

    const btns = this.card.querySelector('.tour-btns')!;
    const skipBtn = button('btn ghost sm tour-skip', esc(t('tour.skip')), () => this.close(true));
    const prevBtn = button('btn ghost sm tour-prev', esc(t('tour.prev')), () => {
      if (this.step > 0) {
        this.step--;
        this.render();
      }
    });
    prevBtn.disabled = this.step === 0;
    const isLast = this.step === TOUR_STEPS.length - 1;
    const nextBtn = button('btn primary sm tour-next', esc(isLast ? t('tour.done') : t('tour.next')), () => {
      if (isLast) this.close(true);
      else {
        this.step++;
        this.render();
      }
    });
    btns.append(skipBtn, prevBtn, nextBtn);
    this.card.dataset.panel = s.mobileTab ?? 'terminal';
    nextBtn.focus({ preventScroll: true });
  }
}

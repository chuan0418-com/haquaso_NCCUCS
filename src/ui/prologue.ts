/**
 * 首次進站互動序章（Prologue）：在首頁上跑 4 步、約 20 秒。
 * ① 王國故事 ② 在小終端機親手打第一個咒語 ls ③ 指出三條路線 ④ 指出開始按鈕與求救方式。
 * 可略過（Esc）、可重看；只在第一次進站、還沒有任何進度時自動出現。結束後接第 1 關既有的面板導覽。
 */
import { t, type I18nKey } from '../i18n/locale';
import { cursorImg } from './art';
import { button, el, esc } from './dom';
import './prologue.css';

const PROLOGUE_KEY = 'sq_prologue_seen';

export interface PrologueStep {
  titleKey: I18nKey;
  bodyKey: I18nKey;
  /** 要在首頁上框起來的元素；沒有就用置中卡片＋暗幕。 */
  spotlight?: string;
  /** 目標比畫面還高（手機上路線卡疊成一長串）時改照這個，免得洞大到整片都亮。 */
  compact?: string;
  /** 這一步有小終端機可以打字。 */
  terminal?: boolean;
}

export const PROLOGUE_STEPS: PrologueStep[] = [
  { titleKey: 'prologue.s1.title', bodyKey: 'prologue.s1.body' },
  { titleKey: 'prologue.s2.title', bodyKey: 'prologue.s2.body', terminal: true },
  { titleKey: 'prologue.s3.title', bodyKey: 'prologue.s3.body', spotlight: '.track-cards', compact: '.track-card' },
  { titleKey: 'prologue.s4.title', bodyKey: 'prologue.s4.body', spotlight: '.title-go' },
];

/** 序章小終端機只認 ls（可帶參數，例如 ls -a）。 */
export function isLsSpell(input: string): boolean {
  return /^ls(\s|$)/.test(input.trim());
}

export interface Box {
  top: number;
  left: number;
  width: number;
  height: number;
}

/**
 * 聚光燈的洞：目標外擴 pad，再裁進畫面（留 margin）。沒有目標就縮成畫面正中央一個點，等於整片暗幕。
 * 目標比畫面高（手機的路線卡）時，洞只開在看得到的那一段。
 */
export function spotBox(target: Box | null, vw: number, vh: number, pad = 8, margin = 4): Box {
  if (!target) return { top: vh / 2, left: vw / 2, width: 0, height: 0 };
  const top = Math.max(margin, target.top - pad);
  const left = Math.max(margin, target.left - pad);
  const bottom = Math.min(vh - margin, target.top + target.height + pad);
  const right = Math.min(vw - margin, target.left + target.width + pad);
  return { top, left, width: Math.max(0, right - left), height: Math.max(0, bottom - top) };
}

export function hasSeenPrologue(): boolean {
  try {
    return window.localStorage.getItem(PROLOGUE_KEY) === '1';
  } catch {
    return false;
  }
}

export function markPrologueSeen(): void {
  try {
    window.localStorage.setItem(PROLOGUE_KEY, '1');
  } catch {
    // 無 localStorage 時略過：最多下次再看一次
  }
}

export class Prologue {
  private root: HTMLElement | null = null;
  private host: HTMLElement | null = null;
  /** 聚光燈：一塊用超大 box-shadow 把四周壓暗的透明框，跨步驟保留，換步驟時滑到新目標。 */
  private spot: HTMLElement | null = null;
  private layer: HTMLElement | null = null;
  private target: HTMLElement | null = null;
  private frame = 0;
  private readonly onViewport = () => {
    if (!this.frame) this.frame = window.requestAnimationFrame(() => this.place());
  };
  private step = 0;
  private cast = false;
  private typing: number | null = null;

  /** onGo：最後一步按「出發」時呼叫（由首頁幫玩家按下開始按鈕）。 */
  constructor(private readonly onGo: () => void) {}

  /** 序章進行中（首頁重畫時節點會暫時被移走，所以不看 isConnected）。 */
  get active(): boolean {
    return this.root !== null;
  }

  start(host: HTMLElement): void {
    this.close(false);
    this.step = 0;
    this.cast = false;
    this.attach(host);
  }

  /** 首頁重畫（切語系、更新內容）後把序章接回新的首頁上，停在原本那一步。 */
  attach(host: HTMLElement): void {
    this.root?.remove();
    this.host = host;
    this.root = el('div', 'prologue');
    this.spot = el('div', 'prologue-spot');
    this.spot.setAttribute('aria-hidden', 'true');
    this.layer = el('div', 'prologue-layer');
    this.root.append(this.spot, this.layer);
    // 首頁會捲動、視窗會變大小：聚光燈跟著目標走
    window.addEventListener('scroll', this.onViewport, true);
    window.addEventListener('resize', this.onViewport);
    this.root.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        this.close(true);
      }
    });
    host.append(this.root);
    this.render(true);
  }

  close(markSeen = true): void {
    if (markSeen) markPrologueSeen();
    this.stopTyping();
    window.removeEventListener('scroll', this.onViewport, true);
    window.removeEventListener('resize', this.onViewport);
    if (this.frame) window.cancelAnimationFrame(this.frame);
    this.frame = 0;
    this.root?.remove();
    this.root = this.spot = this.layer = this.target = null;
    this.host = null;
  }

  /** 把聚光燈的洞對到目前目標（沒有目標就整片暗）。 */
  private place(): void {
    this.frame = 0;
    if (!this.spot) return;
    const r = this.target?.isConnected ? this.target.getBoundingClientRect() : null;
    const b = spotBox(r, window.innerWidth, window.innerHeight);
    Object.assign(this.spot.style, { top: `${b.top}px`, left: `${b.left}px`, width: `${b.width}px`, height: `${b.height}px` });
    this.spot.classList.toggle('open', !!r);
  }

  private stopTyping(): void {
    if (this.typing !== null) window.clearInterval(this.typing);
    this.typing = null;
  }

  private go(step: number): void {
    this.stopTyping();
    this.step = step;
    this.render(true);
  }

  private render(focus: boolean): void {
    const root = this.root;
    const layer = this.layer;
    if (!root || !layer || !this.host) return;
    const s = PROLOGUE_STEPS[this.step];
    const last = this.step === PROLOGUE_STEPS.length - 1;
    let target = s.spotlight ? this.host.querySelector<HTMLElement>(s.spotlight) : null;
    if (target && s.compact && target.getBoundingClientRect().height > window.innerHeight * 0.6) {
      target = this.host.querySelector<HTMLElement>(s.compact) ?? target;
    }
    this.target = target;
    root.classList.toggle('spot', !!target);
    target?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    this.place();

    const dots = PROLOGUE_STEPS.map((_, i) => `<i class="${i === this.step ? 'on' : ''}"></i>`).join('');
    const mood = this.step === 0 ? 'normal' : 'happy';
    layer.innerHTML = `<section class="prologue-card" role="dialog" aria-modal="false" aria-labelledby="prologue-h"><div class="prologue-head">${cursorImg(this.step === 0 ? 56 : 36, mood, this.step === 0 ? 'bob' : '')}<div><span class="prologue-kicker">${esc(t('prologue.kicker', { cur: this.step + 1, total: PROLOGUE_STEPS.length }))}</span><h3 id="prologue-h">${esc(t(s.titleKey))}</h3></div></div><p class="prologue-body">${esc(t(s.bodyKey))}</p><div class="prologue-slot"></div><div class="prologue-foot"><div class="prologue-dots" aria-hidden="true">${dots}</div><div class="prologue-btns"></div></div></section>`;

    if (s.terminal) root.querySelector('.prologue-slot')!.append(this.buildTerminal());

    const btns = root.querySelector('.prologue-btns')!;
    const skip = button('btn ghost sm prologue-skip', esc(t('prologue.skip')), () => this.close(true));
    const prev = button('btn ghost sm', esc(t('prologue.prev')), () => this.go(this.step - 1));
    prev.disabled = this.step === 0;
    const next = button('btn primary sm prologue-next', esc(t(last ? 'prologue.go' : 'prologue.next')), () => {
      if (!last) return this.go(this.step + 1);
      this.close(true);
      this.onGo();
    });
    btns.append(skip, prev, next);
    if (!focus) return;
    const input = root.querySelector<HTMLInputElement>('.prologue-term input');
    (input && !this.cast ? input : next).focus({ preventScroll: true });
  }

  /** 小終端機：打 ls 按 Enter，列出王國的東西；不想打字可以按「幫我施法」。 */
  private buildTerminal(): HTMLElement {
    const box = el('div', 'prologue-term');
    const out = el('div', 'prologue-out');
    out.setAttribute('aria-live', 'polite');
    const form = el('form', 'prologue-line');
    form.innerHTML = '<span class="prologue-ps" aria-hidden="true">apprentice@shellandia:~$</span>';
    const input = document.createElement('input');
    input.type = 'text';
    input.autocomplete = 'off';
    input.spellcheck = false;
    input.setAttribute('autocapitalize', 'off');
    input.setAttribute('aria-label', t('prologue.inputAria'));
    input.placeholder = 'ls';
    form.append(input);
    const auto = button('btn sm prologue-auto', esc(t('prologue.auto')), () => {
      this.stopTyping();
      input.value = '';
      let i = 0;
      this.typing = window.setInterval(() => {
        input.value = 'ls'.slice(0, ++i);
        if (i >= 2) {
          this.stopTyping();
          form.requestSubmit();
        }
      }, 160);
    });
    const showCast = (cmd: string) => {
      out.innerHTML = `<div class="prologue-echo">$ ${esc(cmd)}</div><div class="prologue-ls"><span class="d">castle/</span><span class="d">forest/</span><span class="d">academy/</span><span>map.txt</span></div><div class="prologue-ok">${esc(t('prologue.ok'))}</div>`;
      form.hidden = true;
      auto.remove();
    };
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const cmd = input.value.trim();
      if (!cmd) return;
      if (isLsSpell(cmd)) {
        this.cast = true;
        showCast(cmd);
        this.root?.querySelector<HTMLElement>('.prologue-next')?.focus({ preventScroll: true });
        return;
      }
      out.innerHTML = `<div class="prologue-echo">$ ${esc(cmd)}</div><div class="prologue-miss">${esc(t('prologue.miss'))}</div>`;
      input.value = '';
    });
    box.append(out, form, auto);
    if (this.cast) showCast('ls');
    return box;
  }
}

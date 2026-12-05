/** 程度測驗畫面：一次一題，答完顯示解說，最後顯示各路線程度與建議起點。按 A–D／1–4 作答。 */
import { getLocale, tRank } from '../i18n/locale';
import { tStageTitle } from '../i18n/levels-en';
import { bilingual } from '../i18n/copy';
import { STAGES, TRACKS, levelsOfStage, type Level } from '../game/levels';
import { PLACEMENT_QUESTIONS, PLACEMENT_TRACKS, savePlacement, scorePlacement, type Bi, type PlacementResult } from '../game/placement';
import { button, el, esc, rich } from './dom';
import { ICONS } from './art';

const pick = (b: Bi): string => (getLocale() === 'en' ? b.en : b.zh);
const letter = (i: number): string => String.fromCharCode(65 + i);

export function placementLabel(): string {
  return bilingual('程度測驗', 'Skill Check');
}

export class PlacementView {
  readonly root = el('div', 'modal placement-modal');
  private index = 0;
  private answers: (number | null)[] = [];
  private result: PlacementResult | null = null;
  private shownKey = '';

  constructor(
    private readonly onClose: () => void,
    private readonly onStart: (level: Level) => void,
  ) {
    this.root.addEventListener('keydown', (e) => this.onKey(e));
    this.render();
  }

  render(): void {
    // 同一題按下答案時保留捲動位置（選項不動，解說接在下面）；換題、看結果時回到頂端
    const key = this.result ? 'result' : String(this.index);
    const top = key === this.shownKey ? this.root.scrollTop : 0;
    this.shownKey = key;
    this.root.replaceChildren();
    const head = el('div', 'modal-head', `<h2>${esc(placementLabel())}</h2>`);
    head.append(button('icon-btn', ICONS.close, this.onClose, bilingual('關閉', 'Close')));
    this.root.append(head);
    if (this.result) this.renderResult(this.result);
    else this.renderQuestion();
    this.root.scrollTop = top;
    this.root.querySelector<HTMLElement>('[data-autofocus]')?.focus({ preventScroll: true });
  }

  /** A–D 或 1–4 選答案（Enter 由已聚焦的「下一題」按鈕處理） */
  private onKey(e: KeyboardEvent): void {
    if (this.result || e.ctrlKey || e.metaKey || e.altKey) return;
    const q = PLACEMENT_QUESTIONS[this.index];
    const k = e.key.toLowerCase();
    let i = -1;
    if (k.length === 1 && k >= 'a' && k <= 'z') i = k.charCodeAt(0) - 97;
    else if (/^[1-9]$/.test(k)) i = Number(k) - 1;
    if (i >= 0 && i < q.options.length && this.answers[this.index] == null) {
      e.preventDefault();
      this.choose(i);
    }
  }

  /** 分路線的進度格：答對、答錯、目前、未作答 */
  private stepper(): HTMLElement {
    const box = el('div', 'placement-steps');
    box.setAttribute('aria-label', `${this.index + 1} / ${PLACEMENT_QUESTIONS.length}`);
    for (const tr of PLACEMENT_TRACKS) {
      const name = TRACKS.find((x) => x.id === tr)!.name;
      const cur = PLACEMENT_QUESTIONS[this.index].track === tr;
      const cells = PLACEMENT_QUESTIONS.map((q, i) => ({ q, i }))
        .filter((x) => x.q.track === tr)
        .map(({ q, i }) => {
          const a = this.answers[i];
          const st = a == null ? (i === this.index ? 'now' : '') : a === q.answer ? 'ok' : 'bad';
          return `<i class="${st}"></i>`;
        })
        .join('');
      const g = el('div', `placement-step${cur ? ' on' : ''}`, `<span>${esc(name)}</span><span class="cells" aria-hidden="true">${cells}</span>`);
      g.dataset.track = tr;
      box.append(g);
    }
    return box;
  }

  private renderQuestion(): void {
    const total = PLACEMENT_QUESTIONS.length;
    const q = PLACEMENT_QUESTIONS[this.index];
    const chosen = this.answers[this.index] ?? null;
    const prompt = el('p', 'placement-q', `<span class="placement-count">${this.index + 1} / ${total}</span>${rich(pick(q.q))}`);
    const opts = el('div', 'placement-options');
    opts.setAttribute('role', 'group');
    q.options.forEach((o, i) => {
      let cls = 'placement-opt';
      if (chosen !== null) {
        if (i === q.answer) cls += ' right';
        else if (i === chosen) cls += ' wrong';
      }
      const b = button(cls, `<kbd class="opt-key">${letter(i)}</kbd><span>${rich(pick(o))}</span>`, () => this.choose(i));
      b.disabled = chosen !== null;
      if (chosen === null && i === 0) b.dataset.autofocus = '';
      opts.append(b);
    });
    this.root.append(this.stepper(), prompt, opts);
    if (chosen !== null) {
      const ok = chosen === q.answer;
      const fb = el(
        'div',
        `placement-feedback ${ok ? 'ok' : 'bad'}`,
        `<strong>${esc(ok ? bilingual('正確', 'Correct') : bilingual(`正確答案：${letter(q.answer)}`, `Correct answer: ${letter(q.answer)}`))}</strong>${rich(pick(q.explain))}`,
      );
      fb.setAttribute('role', 'status');
      const last = this.index === total - 1;
      const next = button('btn primary', `<span>${esc(last ? bilingual('查看結果', 'View results') : bilingual('下一題', 'Next'))}</span>${ICONS.chevron}`, () => this.next());
      next.dataset.autofocus = '';
      const actions = el('div', 'modal-actions');
      actions.append(next);
      this.root.append(fb, actions);
    }
  }

  private choose(i: number): void {
    if (this.answers[this.index] != null) return;
    this.answers[this.index] = i;
    this.render();
  }

  private next(): void {
    if (this.index < PLACEMENT_QUESTIONS.length - 1) {
      this.index++;
    } else {
      this.result = scorePlacement(this.answers);
      savePlacement(this.result);
    }
    this.render();
  }

  private restart(): void {
    this.index = 0;
    this.answers = [];
    this.result = null;
    this.render();
  }

  private renderResult(r: PlacementResult): void {
    this.root.append(
      el(
        'div',
        'placement-summary',
        `<span class="placement-score">${r.correct}<small> / ${r.total}</small></span><span class="rank" data-rank="${esc(r.rank)}">${esc(tRank(r.rank))}</span>`,
      ),
    );
    const list = el('div', 'placement-results');
    let first = true;
    for (const tp of r.tracks) {
      const track = TRACKS.find((x) => x.id === tp.track)!;
      const stage = STAGES.find((s) => s.id === tp.stage)!;
      const level = levelsOfStage(stage.id)[0];
      const pct = Math.round((tp.correct / tp.total) * 100);
      const row = el('section', 'placement-row');
      row.dataset.track = tp.track;
      row.append(
        el(
          'div',
          'placement-row-head',
          `<strong>${esc(track.name)}</strong><span class="rank" data-rank="${esc(tp.rank)}">${esc(tRank(tp.rank))}</span><span class="placement-row-score">${tp.correct} / ${tp.total}</span>`,
        ),
        el('div', 'progress-bar', `<i style="width:${pct}%"></i>`),
      );
      const foot = el(
        'div',
        'placement-rec',
        `<span><small>${esc(bilingual('建議起點', 'Suggested start'))}</small>${esc(bilingual(`第 ${stage.no} 章　${tStageTitle(stage)}`, `Ch. ${stage.no} · ${tStageTitle(stage)}`))}</span>`,
      );
      if (level) {
        const go = button('btn', `<span>${esc(bilingual('開始', 'Start'))}</span>${ICONS.chevron}`, () => this.onStart(level));
        go.setAttribute('aria-label', `${track.name} ${bilingual(`第 ${stage.no} 章`, `Chapter ${stage.no}`)}`);
        if (first) go.dataset.autofocus = '';
        first = false;
        foot.append(go);
      }
      row.append(foot);
      list.append(row);
    }
    this.root.append(list);
    const actions = el('div', 'modal-actions');
    actions.append(button('btn', `${ICONS.restart}<span>${esc(bilingual('重新測驗', 'Retake'))}</span>`, () => this.restart()), button('btn', esc(bilingual('返回', 'Back')), this.onClose));
    this.root.append(actions);
  }
}

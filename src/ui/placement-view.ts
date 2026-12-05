/** 程度測驗畫面：一次一題，答完立刻看說明，最後顯示各路線程度與建議起點。 */
import { getLocale, t, tRank } from '../i18n/locale';
import { tStageTitle } from '../i18n/levels-en';
import { bilingual } from '../i18n/copy';
import { STAGES, TRACKS, levelsOfStage, type Level } from '../game/levels';
import { PLACEMENT_QUESTIONS, savePlacement, scorePlacement, type Bi, type PlacementResult } from '../game/placement';
import { button, el, esc, rich } from './dom';
import { ICONS } from './art';

const pick = (b: Bi): string => (getLocale() === 'en' ? b.en : b.zh);

export function placementLabel(): string {
  return bilingual('程度測驗', 'Skill check');
}

export class PlacementView {
  readonly root = el('div', 'modal placement-modal');
  private index = 0;
  private answers: (number | null)[] = [];
  private result: PlacementResult | null = null;

  constructor(
    private readonly onClose: () => void,
    private readonly onStart: (level: Level) => void,
  ) {
    this.render();
  }

  get finished(): boolean {
    return this.result !== null;
  }

  render(): void {
    this.root.replaceChildren();
    const head = el('div', 'modal-head', `<h2>${esc(placementLabel())}</h2>`);
    head.append(button('icon-btn', ICONS.close, this.onClose, bilingual('關閉程度測驗', 'Close skill check')));
    this.root.append(head);
    if (this.result) this.renderResult(this.result);
    else this.renderQuestion();
    const focus = this.root.querySelector<HTMLElement>('[data-autofocus]');
    focus?.focus({ preventScroll: true });
  }

  private renderQuestion(): void {
    const total = PLACEMENT_QUESTIONS.length;
    const q = PLACEMENT_QUESTIONS[this.index];
    const chosen = this.answers[this.index] ?? null;
    const track = TRACKS.find((x) => x.id === q.track)!;
    const pct = Math.round((this.index / total) * 100);
    if (this.index === 0 && chosen === null) {
      this.root.append(
        el(
          'p',
          'placement-intro',
          esc(
            bilingual(
              `${total} 題選擇題，UNIX、Bash、Git 各 ${total / 3} 題，由淺到深。不會就選「不確定」，結果會更準。答完會建議每條路線從哪一章開始。`,
              `${total} multiple-choice questions, ${total / 3} each for UNIX, Bash and Git, from easy to hard. Pick "Not sure" when you don't know; it makes the result more accurate. At the end you'll get a suggested starting chapter for each track.`,
            ),
          ),
        ),
      );
    }
    const meta = el(
      'div',
      'placement-meta',
      `<span class="placement-track" data-track="${q.track}">${esc(track.name)}</span><span>${esc(bilingual(`第 ${this.index + 1} / ${total} 題`, `Question ${this.index + 1} of ${total}`))}</span>`,
    );
    const bar = el(
      'div',
      'progress-bar',
      `<i style="width:${pct}%"></i>`,
    );
    bar.setAttribute('role', 'progressbar');
    bar.setAttribute('aria-label', bilingual('測驗進度', 'Quiz progress'));
    bar.setAttribute('aria-valuemin', '0');
    bar.setAttribute('aria-valuemax', String(total));
    bar.setAttribute('aria-valuenow', String(this.index));
    const prompt = el('p', 'placement-q', rich(pick(q.q)));
    const opts = el('div', 'placement-options');
    opts.setAttribute('role', 'group');
    opts.setAttribute('aria-label', bilingual('選項', 'Choices'));
    q.options.forEach((o, i) => {
      let cls = 'placement-opt';
      if (chosen !== null) {
        if (i === q.answer) cls += ' right';
        else if (i === chosen) cls += ' wrong';
      }
      const b = button(cls, `<span class="opt-key">${String.fromCharCode(65 + i)}</span><span>${rich(pick(o))}</span>`, () => this.choose(i));
      b.disabled = chosen !== null;
      if (chosen === null && i === 0) b.dataset.autofocus = '';
      opts.append(b);
    });
    this.root.append(meta, bar, prompt, opts);
    if (chosen !== null) {
      const ok = chosen === q.answer;
      const fb = el(
        'div',
        `placement-feedback ${ok ? 'ok' : 'bad'}`,
        `<strong>${esc(ok ? bilingual('答對了！', 'Correct!') : bilingual(`答案是 ${String.fromCharCode(65 + q.answer)}。`, `The answer is ${String.fromCharCode(65 + q.answer)}.`))}</strong> ${rich(pick(q.explain))}`,
      );
      fb.setAttribute('role', 'status');
      const last = this.index === total - 1;
      const next = button('btn primary', esc(last ? bilingual('看結果', 'See results') : bilingual('下一題', 'Next question')), () => this.next());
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
        `<span class="placement-score">${r.correct}<small>/${r.total}</small></span><span>${esc(bilingual('整體程度：', 'Overall level: '))}<span class="rank" data-rank="${esc(r.rank)}">${esc(tRank(r.rank))}</span></span>`,
      ),
    );
    const list = el('div', 'placement-results');
    let firstBtn = true;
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
          `<strong>${esc(track.name)}</strong><span class="rank" data-rank="${esc(tp.rank)}">${esc(tRank(tp.rank))}</span><span class="placement-row-score">${tp.correct}/${tp.total}</span>`,
        ),
        el('div', 'progress-bar', `<i style="width:${pct}%"></i>`),
        el(
          'p',
          'placement-rec',
          esc(bilingual(`建議從第 ${stage.no} 章「${tStageTitle(stage)}」開始`, `Suggested start: Chapter ${stage.no} "${tStageTitle(stage)}"`)),
        ),
      );
      if (level) {
        const go = button('btn', `<span>${esc(bilingual(`從第 ${stage.no} 章開始`, `Start Chapter ${stage.no}`))}</span>${ICONS.chevron}`, () => this.onStart(level));
        if (firstBtn) go.dataset.autofocus = '';
        firstBtn = false;
        row.append(go);
      }
      list.append(row);
    }
    this.root.append(list);
    this.root.append(
      el(
        'p',
        'placement-note',
        esc(bilingual(`所有關卡都可以自由選，這只是建議。覺得太簡單或太難，隨時從「${t('app.levelSelect')}」換。`, `Every level stays open; this is only a suggestion. Switch any time from "${t('app.levelSelect')}".`)),
      ),
    );
    const actions = el('div', 'modal-actions');
    actions.append(button('btn', esc(bilingual('重新測驗', 'Retake')), () => this.restart()), button('btn', esc(bilingual('回首頁', 'Back to title')), this.onClose));
    this.root.append(actions);
  }
}

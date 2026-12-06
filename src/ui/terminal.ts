/** 終端機元件：真實行內輸入（直接接在 $ 提示字元旁）、歷史紀錄與 Tab 補完。 */
import type { OutLine, Seg } from '../engine/types';
import { getLocale, t } from '../i18n/locale';
import { el, esc } from './dom';
import { appendBatch, tailForLimit } from './log-batch';

const MAX_LINES = 600;

export interface PromptInfo {
  path: string;
  branch: string | null;
  user?: string;
  host?: string;
}

export class Terminal {
  readonly root: HTMLElement;
  readonly output: HTMLElement;
  readonly input: HTMLInputElement;
  private readonly log: HTMLElement;
  private readonly live: HTMLElement;
  private readonly prompt: HTMLLabelElement;
  private hist: string[] = [];
  private histIdx = -1;
  private draft = '';
  private promptInfo: PromptInfo = { path: '~', branch: null };
  private readonly cancelBtn: HTMLButtonElement;
  private readonly tabKeyBtn: HTMLButtonElement;
  private readonly upKeyBtn: HTMLButtonElement;
  private readonly downKeyBtn: HTMLButtonElement;
  private readonly ctrlCKeyBtn: HTMLButtonElement;
  /** 多行指令還沒打完：提示字元變成 > */
  private continuing = false;
  private confirmMode = false;
  onSubmit: (cmd: string) => void = () => {};
  /** Ctrl+C 或按「取消」時呼叫；回傳 true 代表真的有東西被取消 */
  onCancel: () => boolean = () => false;
  onTab: (value: string) => { value: string; options: string[] } = (v) => ({ value: v, options: [] });
  /** 點終端機標題列的「F1 快速鍵」時呼叫 */
  onShortcuts: () => void = () => {};
  /** 點了輸出裡的指令連結（例如 tldr 索引裡的指令名）時呼叫。 */
  onLink: (name: string, via: 'tldr' | 'man') => void = () => {};

  constructor() {
    this.root = el('section', 'term panel');
    this.root.setAttribute('aria-label', '終端機');
    const bar = el('div', 'panel-bar term-bar', '<span class="dots" aria-hidden="true"><i></i><i></i><i></i></span><span class="panel-title">終端機</span><span class="term-tip"><span class="term-tip-text">Tab 補完・↑↓ 歷史指令・Ctrl+L 清除</span>・<button type="button" class="term-tip-link" title="打開鍵盤快速鍵表">F1 快速鍵</button></span>');
    bar.querySelector('.term-tip-link')?.addEventListener('click', () => this.onShortcuts());
    this.output = el('div', 'term-out');
    this.output.setAttribute('role', 'log');
    this.output.setAttribute('aria-live', 'polite');
    this.output.tabIndex = -1;

    this.log = el('div', 'term-log');
    // 行內輸入列：直接接在最新一行輸出底下、緊貼 $ 旁邊，沒有獨立底部輸入框
    this.live = el('div', 'term-live');
    this.prompt = el('label', 'prompt');
    this.prompt.htmlFor = 'term-input';
    this.input = el('input', 'term-input');
    this.input.id = 'term-input';
    this.input.type = 'text';
    this.input.autocomplete = 'off';
    this.input.spellcheck = false;
    this.input.setAttribute('autocapitalize', 'off');
    this.input.setAttribute('autocorrect', 'off');
    this.input.setAttribute('enterkeyhint', 'send');
    this.input.setAttribute('aria-label', '輸入指令');
    this.cancelBtn = el('button', 'cancel-btn', '取消 (^C)');
    this.cancelBtn.type = 'button';
    this.cancelBtn.hidden = true;
    this.cancelBtn.setAttribute('aria-label', '取消還沒打完的多行指令');
    this.cancelBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.cancel();
      this.focus();
    });
    this.live.append(this.prompt, this.input, this.cancelBtn);
    this.output.append(this.log, this.live);

    // 行動端輔助鍵（僅在 <=720px 透過 CSS 顯示；提供實體鍵盤才有的 Tab 補完與歷史上下鍵，絕不預填解答）
    const mobileKeys = el('div', 'term-mobile-keys');
    mobileKeys.setAttribute('aria-label', '終端機輔助鍵');
    const mkBtn = (label: string, title: string, fn: () => void) => {
      const b = el('button', 'term-key-btn', label);
      b.type = 'button';
      b.title = title;
      b.addEventListener('pointerdown', (e) => e.preventDefault());
      b.addEventListener('click', () => {
        fn();
        this.focus();
      });
      return b;
    };
    this.tabKeyBtn = mkBtn('Tab 補完', '自動補完指令或檔名', () => this.triggerTab());
    this.upKeyBtn = mkBtn('↑', '上一筆歷史指令', () => this.historyPrev());
    this.downKeyBtn = mkBtn('↓', '下一筆歷史指令', () => this.historyNext());
    this.ctrlCKeyBtn = mkBtn('^C', '取消目前輸入', () => this.cancel());
    mobileKeys.append(this.tabKeyBtn, this.upKeyBtn, this.downKeyBtn, this.ctrlCKeyBtn);
    this.root.append(bar, this.output, mobileKeys);
    this.refreshLocale();

    this.input.addEventListener('keydown', (e) => this.onKey(e));
    this.output.addEventListener('click', (e) => {
      const link = (e.target as HTMLElement | null)?.closest<HTMLElement>('[data-tldr]');
      if (link?.dataset.tldr) this.onLink(link.dataset.tldr, link.dataset.via === 'man' ? 'man' : 'tldr');
    });
    this.output.addEventListener('keydown', (e) => {
      const link = (e.target as HTMLElement | null)?.closest<HTMLElement>('[data-tldr]');
      if (!link?.dataset.tldr || (e.key !== 'Enter' && e.key !== ' ')) return;
      e.preventDefault();
      this.onLink(link.dataset.tldr, link.dataset.via === 'man' ? 'man' : 'tldr');
    });
    this.output.addEventListener('mouseup', (e) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest('details, summary, button, a, input')) return;
      if (!window.getSelection()?.toString()) this.focus();
    });
  }

  private submit(): void {
    const cmd = this.input.value;
    this.input.value = '';
    if (cmd.trim()) {
      this.hist.push(cmd);
      if (this.hist.length > 200) this.hist.shift();
      if (this.hist.length === 1) this.updatePlaceholder();
    }
    this.histIdx = -1;
    this.onSubmit(cmd);
    this.scrollBottom();
  }

  private onKey(e: KeyboardEvent): void {
    if (e.isComposing || e.keyCode === 229) return;
    if (e.key === 'Enter') {
      e.preventDefault();
      this.submit();
    } else if (e.key === 'ArrowUp') {
      if (!this.hist.length) return;
      e.preventDefault();
      this.historyPrev();
    } else if (e.key === 'ArrowDown') {
      if (this.histIdx === -1) return;
      e.preventDefault();
      this.historyNext();
    } else if (e.key === 'Tab') {
      e.preventDefault();
      this.triggerTab();
    } else if (e.key === 'l' && e.ctrlKey) {
      e.preventDefault();
      this.clear();
    } else if (e.key === 'c' && e.ctrlKey && this.input.selectionStart === this.input.selectionEnd) {
      e.preventDefault();
      this.cancel();
    }
  }

  /** `!!` 展開後，把剛存的原始輸入換成展開後的指令（↑ 叫回時跟真實 Bash 一樣）。 */
  replaceLastHistory(cmd: string): void {
    if (this.hist.length && cmd.trim()) this.hist[this.hist.length - 1] = cmd;
  }

  private historyPrev(): void {
    if (!this.hist.length) return;
    if (this.histIdx === -1) {
      this.draft = this.input.value;
      this.histIdx = this.hist.length - 1;
    } else this.histIdx = Math.max(0, this.histIdx - 1);
    this.setValue(this.hist[this.histIdx]);
  }

  private historyNext(): void {
    if (this.histIdx === -1) return;
    this.histIdx++;
    if (this.histIdx >= this.hist.length) {
      this.histIdx = -1;
      this.setValue(this.draft);
    } else this.setValue(this.hist[this.histIdx]);
  }

  private triggerTab(): void {
    const res = this.onTab(this.input.value);
    if (res.options.length > 1) {
      this.echo(this.input.value);
      this.print([{ text: res.options.join('  '), kind: 'dim' }]);
    }
    this.setValue(res.value);
  }

  /** 放棄目前這一行（和還沒打完的多行指令） */
  private cancel(): void {
    this.echo(this.input.value + '^C');
    this.input.value = '';
    this.histIdx = -1;
    if (this.onCancel()) this.print([{ text: getLocale() === 'en' ? 'Incomplete command canceled.' : '（已取消還沒打完的指令）', kind: 'dim' }]);
    this.setContinuation(false);
    this.setConfirmMode(false);
  }

  /** 切換語系時更新終端機控制項標籤與提示文字 */
  refreshLocale(): void {
    const en = getLocale() === 'en';
    this.root.setAttribute('aria-label', t('panel.terminal'));
    this.input.setAttribute('aria-label', en ? 'Enter command' : '輸入指令');
    this.cancelBtn.textContent = en ? 'Cancel (^C)' : '取消 (^C)';
    this.cancelBtn.setAttribute('aria-label', en ? 'Cancel current multi-line command' : '取消還沒打完的多行指令');
    this.tabKeyBtn.textContent = en ? 'Tab' : 'Tab 補完';
    this.tabKeyBtn.title = en ? 'Auto-complete command or filename' : '自動補完指令或檔名';
    this.upKeyBtn.title = en ? 'Previous command' : '上一筆歷史指令';
    this.downKeyBtn.title = en ? 'Next command' : '下一筆歷史指令';
    this.ctrlCKeyBtn.title = en ? 'Cancel current input' : '取消目前輸入';
    this.root.querySelector('.term-mobile-keys')?.setAttribute('aria-label', en ? 'Terminal shortcut keys' : '終端機輔助鍵');
    this.setPrompt(this.promptInfo);
    this.updatePlaceholder();
  }

  private updatePlaceholder(): void {
    const en = getLocale() === 'en';
    this.input.placeholder = this.confirmMode
      ? en
        ? 'Type y to confirm, or n / Enter to cancel'
        : '輸入 y 確認刪除，或 n／Enter 取消'
      : this.continuing
        ? en
          ? 'Continue typing next line (done / fi / EOF)'
          : '繼續輸入下一行（done / fi / EOF）'
        : this.hist.length
          ? ''
          : // 還沒下過任何指令：告訴新手這裡就是輸入處、卡住怎麼辦
            en
            ? 'Type a command and press Enter (stuck? type hint)'
            : '輸入指令後按 Enter（不知道打什麼？輸入 hint）';
  }

  /** 切換「繼續輸入」模式：提示字元變成 >，顯示取消按鈕 */
  setContinuation(on: boolean): void {
    if (this.continuing === on) return;
    this.continuing = on;
    this.live.classList.toggle('continuing', on || this.confirmMode);
    this.cancelBtn.hidden = !(on || this.confirmMode);
    this.updatePlaceholder();
    this.prompt.innerHTML = this.promptHtml(this.promptInfo);
    this.scrollBottom();
  }

  /** 切換 rm -i／rm -r 風險確認模式：提示字元變成 (y/n)? */
  setConfirmMode(on: boolean): void {
    if (this.confirmMode === on) return;
    this.confirmMode = on;
    this.live.classList.toggle('continuing', on || this.continuing);
    this.cancelBtn.hidden = !(on || this.continuing);
    this.updatePlaceholder();
    this.prompt.innerHTML = this.promptHtml(this.promptInfo);
    this.scrollBottom();
  }

  setValue(v: string): void {
    this.input.value = v;
    const end = v.length;
    this.input.setSelectionRange(end, end);
  }

  focus(): void {
    this.input.focus({ preventScroll: true });
  }

  setPrompt(info: PromptInfo): void {
    this.promptInfo = info;
    this.prompt.innerHTML = this.promptHtml(info);
  }

  private promptHtml(info: PromptInfo): string {
    if (this.confirmMode) return `<span class="p-cont" title="${getLocale() === 'en' ? 'Type y to confirm or n to cancel' : '輸入 y 確認，n 取消'}">(y/n)?</span>`;
    if (this.continuing) return `<span class="p-cont" title="${getLocale() === 'en' ? 'Continue the command on the next line' : '指令還沒打完，繼續輸入下一行'}">&gt;</span>`;
    const user = info.user ?? 'apprentice';
    const host = info.host ?? 'shellandia';
    const sigil = user === 'root' ? '#' : '$';
    const branch = info.branch ? ` <span class="p-branch">(${esc(info.branch)})</span>` : '';
    return `<span class="p-user">${esc(user)}@${esc(host)}</span><span class="p-sep">:</span><span class="p-path">${esc(info.path)}</span>${branch}<span class="p-dollar">${sigil}</span>`;
  }

  /** 把輸入的指令連同提示字元印出來。 */
  echo(cmd: string): void {
    const row = el('div', 'line cmd-line', `<span class="prompt-copy">${this.promptHtml(this.promptInfo)}</span> <span class="cmd-text">${esc(cmd)}</span>`);
    this.append(row);
  }

  print(lines: OutLine[]): void {
    // \u5148\u5efa\u597d\u6240\u6709\u884c\u518d\u4e00\u6b21\u5beb\u5165\u3001\u53ea\u6372\u52d5\u4e00\u6b21\uff1b\u6bcf\u884c\u5404\u81ea append \u6703\u8b93\u9577\u8f38\u51fa\u6392\u7248\u4e0a\u767e\u6b21
    const rows: HTMLElement[] = [];
    for (const l of tailForLimit(lines, MAX_LINES)) {
      const row = el('div', `line k-${l.kind ?? 'out'}`);
      if (l.segs) row.innerHTML = l.segs.map(segHtml).join('');
      else row.textContent = l.text === '' ? '\u00a0' : l.text;
      rows.push(row);
    }
    if (rows.length === 0) return;
    appendBatch(this.log, rows, MAX_LINES);
    this.scrollBottom();
  }

  /** 插入一段 HTML（劇情、提示之類的訊息框）。 */
  printHtml(className: string, html: string): void {
    this.append(el('div', `line ${className}`, html));
  }

  /** 插入互動式 DOM 卡片（例如行內過關卡片），插入後自動捲到底部。 */
  printNode(className: string, node: HTMLElement): void {
    const wrap = el('div', `line ${className}`);
    wrap.append(node);
    this.append(wrap);
    requestAnimationFrame(() => this.scrollBottom());
  }

  private append(node: HTMLElement): void {
    appendBatch(this.log, [node], MAX_LINES);
    this.scrollBottom();
  }

  private scrollBottom(): void {
    this.output.scrollTop = this.output.scrollHeight;
  }

  clear(): void {
    this.log.innerHTML = '';
    this.scrollBottom();
  }

  snapshot(): string {
    return this.log.innerHTML;
  }

  restore(html: string): void {
    this.log.innerHTML = html;
    this.scrollBottom();
  }
}

/** 一段輸出的 HTML；有 link 的段落變成可點、可用鍵盤 Enter 觸發的指令連結。 */
function segHtml(s: Seg): string {
  const cls = s.cls ? `s-${s.cls}` : '';
  if (s.link) {
    const name = esc(s.link);
    const via = s.via === 'man' ? ' data-via="man"' : '';
    const title = getLocale() === 'en' ? `Help for ${esc(s.text.trim())}` : `看 ${name} 的說明`;
    return `<span class="${cls} s-link" data-tldr="${name}"${via} role="button" tabindex="0" title="${title}">${esc(s.text)}</span>`;
  }
  return s.cls ? `<span class="${cls}">${esc(s.text)}</span>` : esc(s.text);
}

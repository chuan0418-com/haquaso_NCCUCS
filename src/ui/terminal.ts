/** 終端機元件：輸出區、提示字元、輸入框（歷史紀錄、Tab 補完）與快捷指令。 */
import type { OutLine, Seg } from '../engine/types';
import { el, esc } from './dom';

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
  private readonly prompt: HTMLLabelElement;
  private readonly chips: HTMLElement;
  private hist: string[] = [];
  private histIdx = -1;
  private draft = '';
  private promptInfo: PromptInfo = { path: '~', branch: null };
  private readonly form: HTMLElement;
  private readonly cancelBtn: HTMLButtonElement;
  /** 多行指令還沒打完：提示字元變成 > */
  private continuing = false;
  onSubmit: (cmd: string) => void = () => {};
  /** Ctrl+C 或按「取消」時呼叫；回傳 true 代表真的有東西被取消 */
  onCancel: () => boolean = () => false;
  onTab: (value: string) => { value: string; options: string[] } = (v) => ({ value: v, options: [] });

  constructor() {
    this.root = el('section', 'term panel');
    this.root.setAttribute('aria-label', '終端機');
    const bar = el('div', 'panel-bar term-bar', '<span class="dots" aria-hidden="true"><i></i><i></i><i></i></span><span class="panel-title">終端機</span><span class="term-tip">Tab 補完・↑↓ 歷史指令</span>');
    this.output = el('div', 'term-out');
    this.output.setAttribute('role', 'log');
    this.output.setAttribute('aria-live', 'polite');
    this.output.tabIndex = -1;
    // 不用 <form>：平台的沙箱 iframe 可能不允許送出表單，改成自己處理 Enter 和按鈕
    const form = el('div', 'term-form');
    this.form = form;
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
    this.input.placeholder = '在這裡輸入指令，按 Enter 執行';
    const run = el('button', 'run-btn', '執行');
    run.type = 'button';
    this.cancelBtn = el('button', 'cancel-btn', '取消');
    this.cancelBtn.type = 'button';
    this.cancelBtn.hidden = true;
    this.cancelBtn.setAttribute('aria-label', '取消還沒打完的多行指令');
    this.cancelBtn.addEventListener('click', () => {
      this.cancel();
      this.focus();
    });
    form.append(this.prompt, this.input, this.cancelBtn, run);
    this.chips = el('div', 'chips');
    this.chips.setAttribute('aria-label', '常用指令');
    this.root.append(bar, this.output, form, this.chips);

    run.addEventListener('click', () => {
      this.submit();
      this.focus();
    });
    this.input.addEventListener('keydown', (e) => this.onKey(e));
    this.output.addEventListener('mouseup', () => {
      if (!window.getSelection()?.toString()) this.focus();
    });
  }

  private submit(): void {
    const cmd = this.input.value;
    this.input.value = '';
    if (cmd.trim()) {
      this.hist.push(cmd);
      if (this.hist.length > 200) this.hist.shift();
    }
    this.histIdx = -1;
    this.onSubmit(cmd);
  }

  private onKey(e: KeyboardEvent): void {
    if (e.isComposing || e.keyCode === 229) return;
    if (e.key === 'Enter') {
      e.preventDefault();
      this.submit();
    } else if (e.key === 'ArrowUp') {
      if (!this.hist.length) return;
      e.preventDefault();
      if (this.histIdx === -1) {
        this.draft = this.input.value;
        this.histIdx = this.hist.length - 1;
      } else this.histIdx = Math.max(0, this.histIdx - 1);
      this.setValue(this.hist[this.histIdx]);
    } else if (e.key === 'ArrowDown') {
      if (this.histIdx === -1) return;
      e.preventDefault();
      this.histIdx++;
      if (this.histIdx >= this.hist.length) {
        this.histIdx = -1;
        this.setValue(this.draft);
      } else this.setValue(this.hist[this.histIdx]);
    } else if (e.key === 'Tab') {
      e.preventDefault();
      const res = this.onTab(this.input.value);
      if (res.options.length > 1) {
        this.echo(this.input.value);
        this.print([{ text: res.options.join('  '), kind: 'dim' }]);
      }
      this.setValue(res.value);
    } else if (e.key === 'l' && e.ctrlKey) {
      e.preventDefault();
      this.clear();
    } else if (e.key === 'c' && e.ctrlKey && this.input.selectionStart === this.input.selectionEnd) {
      e.preventDefault();
      this.cancel();
    }
  }

  /** 放棄目前這一行（和還沒打完的多行指令） */
  private cancel(): void {
    this.echo(this.input.value + '^C');
    this.input.value = '';
    this.histIdx = -1;
    if (this.onCancel()) this.print([{ text: '（已取消還沒打完的指令）', kind: 'dim' }]);
    this.setContinuation(false);
  }

  /** 切換「繼續輸入」模式：提示字元變成 >，顯示取消按鈕 */
  setContinuation(on: boolean): void {
    if (this.continuing === on) return;
    this.continuing = on;
    this.form.classList.toggle('continuing', on);
    this.cancelBtn.hidden = !on;
    this.input.placeholder = on ? '繼續輸入下一行（例如 done、fi、}）' : '在這裡輸入指令，按 Enter 執行';
    this.prompt.innerHTML = this.promptHtml(this.promptInfo);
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
    if (this.continuing) return '<span class="p-cont" title="指令還沒打完，繼續輸入下一行">&gt;</span>';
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
    for (const l of lines) {
      const row = el('div', `line k-${l.kind ?? 'out'}`);
      if (l.segs) row.innerHTML = l.segs.map((s: Seg) => (s.cls ? `<span class="s-${s.cls}">${esc(s.text)}</span>` : esc(s.text))).join('');
      else row.textContent = l.text === '' ? ' ' : l.text;
      this.append(row);
    }
  }

  /** 插入一段 HTML（劇情、提示之類的訊息框）。 */
  printHtml(className: string, html: string): void {
    this.append(el('div', `line ${className}`, html));
  }

  private append(node: HTMLElement): void {
    this.output.append(node);
    while (this.output.childElementCount > MAX_LINES) this.output.firstElementChild?.remove();
    this.output.scrollTop = this.output.scrollHeight;
  }

  clear(): void {
    this.output.innerHTML = '';
  }

  setChips(cmds: string[], onPick: (cmd: string) => void): void {
    this.chips.innerHTML = '';
    for (const c of cmds) {
      const b = el('button', 'chip');
      b.type = 'button';
      b.textContent = c;
      b.addEventListener('click', () => onPick(c));
      this.chips.append(b);
    }
    this.chips.hidden = cmds.length === 0;
  }

  snapshot(): string {
    return this.output.innerHTML;
  }

  restore(html: string): void {
    this.output.innerHTML = html;
    this.output.scrollTop = this.output.scrollHeight;
  }
}

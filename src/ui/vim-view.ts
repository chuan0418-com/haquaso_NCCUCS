/** 終端機內嵌互動式 Mini-Vim 介面：行號／相對行號、VISUAL 選區與搜尋高亮、模式狀態列、完整中文輸入法（注音 IME）組字預覽與輔助鍵。 */
import { VimSession, type VimMode, type VimOptions, type VimSelection } from '../engine/vim';
import { t } from '../i18n/locale';
import { bilingual } from '../i18n/copy';
import { el, esc } from './dom';

export interface VimViewCallbacks {
  onSave: (session: VimSession) => void;
  onClose: (session: VimSession) => void;
}

const MODE_LABEL: Record<VimMode, string> = {
  NORMAL: '-- NORMAL --',
  INSERT: '-- INSERT --',
  VISUAL: '-- VISUAL --',
  VISUAL_LINE: '-- V-LINE --',
  COMMAND: '-- COMMAND --',
  SEARCH: '-- SEARCH --',
};

const TOUCH_KEYS = [
  ['Esc', 'Escape', '返回 NORMAL 一般模式', 'Return to Normal mode'],
  ['i', 'i', '進入 INSERT 插入模式', 'Enter Insert mode'],
  ['v', 'v', '進入 VISUAL 視覺選取模式', 'Enter Visual selection mode'],
  [':', ':', '進入指令模式（:wq / :q!）', 'Enter Command mode (:wq / :q!)'],
  ['/', '/', '搜尋關鍵字', 'Search the file'],
  ['←', 'ArrowLeft', '左移', 'Move left'],
  ['↓', 'ArrowDown', '下移', 'Move down'],
  ['↑', 'ArrowUp', '上移', 'Move up'],
  ['→', 'ArrowRight', '右移', 'Move right'],
  ['↵', 'Enter', '換行或送出指令', 'Insert a new line or submit the command'],
] as const;

export class VimView {
  readonly root: HTMLElement;
  readonly session: VimSession;
  private readonly editor: HTMLElement;
  private readonly status: HTMLElement;
  private readonly cmdbar: HTMLElement;
  private readonly helpbar: HTMLElement;
  private readonly sink: HTMLInputElement;
  private readonly cb: VimViewCallbacks;
  private composing = false;
  private composingText = '';
  private lastCompEndAt = 0;
  private lastCompData = '';

  constructor(opts: VimOptions, cb: VimViewCallbacks) {
    this.session = new VimSession(opts);
    this.cb = cb;

    this.root = el('div', 'vim-pane');
    this.root.setAttribute('role', 'region');

    this.editor = el('div', 'vim-editor');
    this.status = el('div', 'vim-status');
    this.cmdbar = el('div', 'vim-cmdbar');

    const helpbar = el('div', 'vim-helpbar');
    this.helpbar = helpbar;
    const addHelp = (keyLabel: string, desc: string, triggerKey?: string) => {
      if (triggerKey) {
        const b = el('button', 'vim-help-btn', `<b>${esc(keyLabel)}</b> ${esc(desc)}`);
        b.type = 'button';
        b.addEventListener('pointerdown', (e) => e.preventDefault());
        b.addEventListener('click', (e) => {
          e.stopPropagation();
          this.dispatchKey(triggerKey);
          this.focus();
        });
        helpbar.append(b);
      } else {
        helpbar.append(el('span', '', `<b>${esc(keyLabel)}</b> ${esc(desc)}`));
      }
    };
    addHelp('i', t('vim.help.i'), 'i');
    addHelp('o', t('vim.help.o'), 'o');
    addHelp('Esc', t('vim.help.esc'), 'Escape');
    addHelp('w/b', t('vim.help.wb'));
    addHelp('v', t('vim.help.v'), 'v');
    addHelp('dd', t('vim.help.dd'));
    addHelp('u', t('vim.help.u'), 'u');
    addHelp('Ctrl+r', t('vim.help.redo'), 'Ctrl+r');
    addHelp('/', t('vim.help.search'), '/');
    addHelp(':wq', t('vim.help.wq'));
    addHelp(':q!', t('vim.help.qbang'));

    // 行動端與觸控輔助鍵（只模擬單一按鍵，絕不預填解答）
    const touchKeys = el('div', 'vim-touch-keys');
    const addKey = (label: string, key: string, cls = '') => {
      const b = el('button', `vim-key-btn ${cls}`.trim(), label);
      b.type = 'button';
      b.addEventListener('pointerdown', (e) => e.preventDefault());
      b.addEventListener('click', (e) => {
        e.stopPropagation();
        this.dispatchKey(key);
        this.focus();
      });
      touchKeys.append(b);
    };
    for (const [label, key] of TOUCH_KEYS) addKey(label, key, key === 'Escape' ? 'vim-key-esc' : '');

    // 隱藏鍵盤接收框（跟隨游標定位、字級 16px 防 iOS 放大，完整支援 Windows 注音與各類中文 IME）
    this.sink = el('input', 'vim-sink');
    this.sink.type = 'text';
    this.sink.autocomplete = 'off';
    this.sink.spellcheck = false;
    this.sink.setAttribute('autocapitalize', 'off');
    this.sink.setAttribute('autocorrect', 'off');

    this.root.append(this.editor, this.status, this.cmdbar, helpbar, touchKeys, this.sink);

    this.root.addEventListener('mousedown', (e) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest('button')) return;
      e.preventDefault();
      const rowEl = target?.closest<HTMLElement>('[data-vim-row]');
      if (rowEl) {
        const r = Number(rowEl.dataset.vimRow);
        if (!Number.isNaN(r) && r >= 0 && r < this.session.lines.length) {
          this.session.row = r;
          const len = this.session.lines[r].length;
          this.session.col =
            this.session.mode === 'INSERT'
              ? Math.min(this.session.col, len)
              : len === 0
                ? 0
                : Math.min(this.session.col, len - 1);
          this.render();
        }
      }
      this.focus();
    });

    this.root.addEventListener('click', (e) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest('button')) return;
      this.focus();
    });

    this.sink.addEventListener('compositionstart', () => {
      this.composing = true;
      this.composingText = '';
      this.render();
    });

    this.sink.addEventListener('compositionupdate', (e) => {
      this.composing = true;
      this.composingText = e.data || this.sink.value;
      this.render();
    });

    this.sink.addEventListener('compositionend', (e) => {
      this.composing = false;
      this.composingText = '';
      const committed = e.data || this.sink.value;
      this.lastCompEndAt = performance.now();
      this.lastCompData = committed;
      // 延後清空 sink，避免同步改寫 value 中斷 Windows 微軟新注音的連打組字緩衝
      queueMicrotask(() => {
        if (!this.composing && this.sink.value) this.sink.value = '';
      });
      if (committed) this.dispatchCommittedText(committed);
      else this.render();
    });

    this.sink.addEventListener('input', (ev) => {
      const e = ev as InputEvent;
      if (this.composing || e.isComposing || e.inputType === 'insertCompositionText') {
        this.composingText = this.sink.value || (typeof e.data === 'string' ? e.data : '');
        this.render();
        return;
      }
      const val = this.sink.value;
      this.sink.value = '';
      if (!val) return;
      // 某些瀏覽器會在 compositionend 後立刻再觸發一次同內容的 input，避免重複寫入
      if (
        (e.inputType === 'insertFromComposition' || performance.now() - this.lastCompEndAt < 40) &&
        val === this.lastCompData
      ) {
        this.lastCompData = '';
        return;
      }
      this.lastCompData = '';
      this.dispatchCommittedText(val);
    });

    this.sink.addEventListener('keydown', (e) => this.onKeyDown(e));

    this.refreshLocale();
  }

  refreshLocale(): void {
    const name = this.session.displayName;
    this.root.setAttribute('aria-label', bilingual(`Vim 編輯器：${name}`, `Vim editor: ${name}`));
    this.sink.setAttribute('aria-label', bilingual('Vim 鍵盤輸入', 'Vim keyboard input'));
    const touch = this.root.querySelector('.vim-touch-keys');
    touch?.setAttribute('aria-label', bilingual('Vim 輔助按鍵', 'Vim shortcut keys'));
    touch?.querySelectorAll('button').forEach((key, i) => {
      const [, , zh, en] = TOUCH_KEYS[i];
      key.title = bilingual(zh, en);
    });
    const spans = this.helpbar.children;
    const labels: Array<[string, string]> = [
      ['i', t('vim.help.i')],
      ['o', t('vim.help.o')],
      ['Esc', t('vim.help.esc')],
      ['w/b', t('vim.help.wb')],
      ['v', t('vim.help.v')],
      ['dd', t('vim.help.dd')],
      ['u', t('vim.help.u')],
      ['Ctrl+r', t('vim.help.redo')],
      ['/', t('vim.help.search')],
      [':wq', t('vim.help.wq')],
      [':q!', t('vim.help.qbang')],
    ];
    labels.forEach(([k, d], i) => {
      const node = spans[i] as HTMLElement | undefined;
      if (node) node.innerHTML = `<b>${esc(k)}</b> ${esc(d)}`;
    });
    this.render();
  }

  focus(): void {
    this.sink.focus({ preventScroll: true });
  }

  private onKeyDown(e: KeyboardEvent): void {
    if (this.composing || e.isComposing || e.keyCode === 229 || e.key === 'Process' || e.key === 'Dead') return;
    // 微軟注音按 Enter 確認選字時，部分瀏覽器會在 compositionend 後緊接著送出 Enter keydown
    if (e.key === 'Enter' && performance.now() - this.lastCompEndAt < 50) {
      e.preventDefault();
      return;
    }
    if (e.ctrlKey && !e.metaKey && !e.altKey) {
      const lower = e.key.toLowerCase();
      if (e.key === '[' || lower === 'c') {
        e.preventDefault();
        this.dispatchKey('Escape');
        return;
      }
      if (lower === 'r') {
        e.preventDefault();
        this.dispatchKey('Ctrl+r');
        return;
      }
      return;
    }
    if (e.metaKey || e.altKey) return;

    const special =
      e.key === 'Escape' ||
      e.key === 'Enter' ||
      e.key === 'Backspace' ||
      e.key === 'Delete' ||
      e.key === 'Tab' ||
      e.key === 'ArrowLeft' ||
      e.key === 'ArrowRight' ||
      e.key === 'ArrowUp' ||
      e.key === 'ArrowDown' ||
      e.key === 'Home' ||
      e.key === 'End';

    if (special) {
      e.preventDefault();
      this.dispatchKey(e.key);
      return;
    }

    // NORMAL／VISUAL 模式下直接攔截英文單鍵指令，避免進到 input 框
    const m = this.session.mode;
    if ((m === 'NORMAL' || m === 'VISUAL' || m === 'VISUAL_LINE') && e.key.length === 1 && e.key.charCodeAt(0) < 128) {
      e.preventDefault();
      this.dispatchKey(e.key);
    }
  }

  private dispatchKey(key: string): void {
    const step = this.session.handleKey(key);
    this.afterStep(step.action);
  }

  private dispatchCommittedText(text: string): void {
    // 若在 NORMAL／VISUAL 模式不小心開著中文輸入法，給清楚提示而不是靜默吃掉
    const m = this.session.mode;
    if ((m === 'NORMAL' || m === 'VISUAL' || m === 'VISUAL_LINE') && /[^\x00-\x7f]/.test(text)) {
      this.session.statusMsg = bilingual(
        '目前在指令模式且開著中文輸入法：請先切回英文再按 i／o，或直接點下方「i 插入」按鈕！',
        'Command mode expects English keys. Switch to the English keyboard for i or o, or use the Insert button.',
      );
      this.session.statusIsError = false;
      this.render();
      return;
    }
    const step = this.session.insertText(text);
    this.afterStep(step.action);
  }

  private afterStep(action?: 'save' | 'close' | 'save-close' | 'force-quit'): void {
    this.render();
    if (action === 'save') {
      this.cb.onSave(this.session);
    } else if (action === 'save-close' || action === 'close' || action === 'force-quit') {
      this.cb.onClose(this.session);
    }
  }

  /** 找出該行所有搜尋命中區間（bitmask / boolean 陣列）。 */
  private matchMask(text: string): boolean[] | null {
    const term = this.session.lastSearch;
    if (!this.session.searchHighlight || !term || !text) return null;
    let idx = text.indexOf(term);
    if (idx === -1) return null;
    const mask = new Array<boolean>(text.length).fill(false);
    while (idx !== -1) {
      for (let k = idx; k < idx + term.length && k < text.length; k++) mask[k] = true;
      idx = text.indexOf(term, idx + Math.max(1, term.length));
    }
    return mask;
  }

  /** 取得該行在 VISUAL／VISUAL_LINE 選區內的 [start, end]（含兩端），未選中回傳 null。 */
  private lineSelBounds(sel: VimSelection | null, rowIdx: number, len: number): [number, number] | null {
    if (!sel || rowIdx < sel.startRow || rowIdx > sel.endRow) return null;
    if (sel.linewise) return [0, Math.max(0, len - 1)];
    const start = rowIdx === sel.startRow ? sel.startCol : 0;
    const end = rowIdx === sel.endRow ? sel.endCol : Math.max(0, len - 1);
    return [Math.max(0, start), Math.min(Math.max(0, len - 1), end)];
  }

  private renderLine(text: string, rowIdx: number, sel: VimSelection | null): string {
    const isCur = rowIdx === this.session.row;
    const isInsert = this.session.mode === 'INSERT';
    const selBounds = this.lineSelBounds(sel, rowIdx, text.length);
    const mMask = this.matchMask(text);
    const compHtml = isCur && this.composingText ? `<span class="vim-composing">${esc(this.composingText)}</span>` : '';

    // 空行處理
    if (text.length === 0) {
      if (isCur) {
        if (isInsert) return `${compHtml}<span class="vim-cursor bar" aria-hidden="true"></span>&nbsp;`;
        return selBounds
          ? `${compHtml}<span class="vim-cursor block vim-sel">&nbsp;</span>`
          : `${compHtml}<span class="vim-cursor block">&nbsp;</span>`;
      }
      return selBounds ? '<span class="vim-sel">&nbsp;</span>' : '&nbsp;';
    }

    // 快速路徑：既非游標行、也無選區與搜尋高亮
    if (!isCur && !selBounds && !mMask) {
      return esc(text);
    }

    const cursorPos = isCur
      ? isInsert
        ? Math.max(0, Math.min(text.length, this.session.col))
        : Math.max(0, Math.min(text.length - 1, this.session.col))
      : -1;

    let out = '';
    for (let i = 0; i < text.length; i++) {
      if (isCur && isInsert && i === cursorPos) {
        out += `${compHtml}<span class="vim-cursor bar" aria-hidden="true"></span>`;
      }
      const inSel = selBounds !== null && i >= selBounds[0] && i <= selBounds[1];
      const inMatch = mMask !== null && mMask[i];
      const isBlockCur = isCur && !isInsert && i === cursorPos;
      const ch = esc(text[i]);

      if (isBlockCur) {
        const cls = `vim-cursor block${inSel ? ' vim-sel' : ''}${inMatch ? ' vim-match' : ''}`;
        out += `${compHtml}<span class="${cls}">${ch}</span>`;
      } else if (inSel) {
        out += `<span class="vim-sel${inMatch ? ' vim-match' : ''}">${ch}</span>`;
      } else if (inMatch) {
        out += `<span class="vim-match">${ch}</span>`;
      } else {
        out += ch;
      }
    }

    if (isCur && isInsert && cursorPos === text.length) {
      out += `${compHtml}<span class="vim-cursor bar" aria-hidden="true"></span>`;
    }
    return out;
  }

  private syncSinkPosition(): void {
    const cursorEl =
      this.session.mode === 'COMMAND' || this.session.mode === 'SEARCH'
        ? this.cmdbar.querySelector<HTMLElement>('.vim-cursor')
        : this.editor.querySelector<HTMLElement>('.vim-cursor');
    if (!cursorEl) return;
    const rootRect = this.root.getBoundingClientRect();
    const curRect = cursorEl.getBoundingClientRect();
    if (rootRect.width === 0 || rootRect.height === 0) return;
    const left = Math.max(4, Math.min(rootRect.width - 16, curRect.left - rootRect.left));
    const top = Math.max(4, Math.min(rootRect.height - 24, curRect.top - rootRect.top));
    this.sink.style.left = `${Math.round(left)}px`;
    this.sink.style.top = `${Math.round(top)}px`;
  }

  render(): void {
    const s = this.session;
    const modeSlug = s.mode.toLowerCase().replace('_', '-');
    this.root.dataset.vimMode = modeSlug;
    const sel = s.getSelectionRange();

    const rowsHtml = s.lines
      .map((line, i) => {
        const cur = i === s.row ? ' cur' : '';
        const lineSel = sel && sel.linewise && i >= sel.startRow && i <= sel.endRow ? ' line-sel' : '';
        const gutterNum = s.relativeNumber ? (i === s.row ? i + 1 : Math.abs(i - s.row)) : i + 1;
        return `<div class="vim-line${cur}${lineSel}" data-vim-row="${i}"><span class="vim-gutter${s.relativeNumber && i !== s.row ? ' rel' : ''}">${gutterNum}</span><span class="vim-text">${this.renderLine(line, i, sel)}</span></div>`;
      })
      .join('');
    const tildes = Math.max(0, 6 - s.lines.length);
    const tildeHtml = Array.from(
      { length: tildes },
      () => '<div class="vim-line tilde"><span class="vim-gutter">~</span><span class="vim-text">&nbsp;</span></div>',
    ).join('');
    this.editor.innerHTML = rowsHtml + tildeHtml;

    // 組字中避免呼叫 scrollIntoView 導致瀏覽器重排而關閉 Windows IME 選字窗
    if (!this.composing) {
      const curEl = this.editor.querySelector<HTMLElement>('.vim-line.cur');
      curEl?.scrollIntoView({ block: 'nearest' });
    }

    const flags: string[] = [];
    if (s.dirty) flags.push('[+]');
    if (s.protectedOverwrite) flags.push(t('vim.flag.protected'));
    else if (s.readonly) flags.push(t('vim.flag.readonly'));
    else if (s.isNew && !s.savedOnce) flags.push(t('vim.flag.new'));

    const pendText = s.pendingDisplay;
    const pending = pendText ? `<span class="vim-pending">${esc(pendText)}…</span>` : '';
    const posText = t('vim.pos', { row: s.row + 1, total: s.lines.length, col: s.col + 1 });
    this.status.innerHTML = `<span class="vim-mode m-${modeSlug}">${MODE_LABEL[s.mode]}</span><span class="vim-file">${esc(s.displayName)} ${esc(flags.join(' '))}</span><span class="vim-pos">${pending}${esc(posText)}</span>`;

    const compCmd = this.composingText ? `<span class="vim-composing">${esc(this.composingText)}</span>` : '';
    if (s.mode === 'COMMAND') {
      this.cmdbar.className = 'vim-cmdbar active';
      this.cmdbar.innerHTML = `<span class="vim-cmd-prefix">:</span><span class="vim-cmd-text">${esc(s.cmdBuf)}</span>${compCmd}<span class="vim-cursor block">&nbsp;</span>`;
    } else if (s.mode === 'SEARCH') {
      this.cmdbar.className = 'vim-cmdbar active';
      this.cmdbar.innerHTML = `<span class="vim-cmd-prefix">/</span><span class="vim-cmd-text">${esc(s.cmdBuf)}</span>${compCmd}<span class="vim-cursor block">&nbsp;</span>`;
    } else {
      this.cmdbar.className = s.statusIsError ? 'vim-cmdbar err' : 'vim-cmdbar';
      this.cmdbar.textContent = s.statusMsg || '';
    }

    if (!this.composing) this.syncSinkPosition();
  }
}

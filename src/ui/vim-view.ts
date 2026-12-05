/** 終端機內嵌互動式 Mini-Vim 介面：行號、模式狀態列、中文輸入法支援與手機輔助鍵。 */
import { VimSession, type VimOptions } from '../engine/vim';
import { el, esc } from './dom';

export interface VimViewCallbacks {
  onSave: (session: VimSession) => void;
  onClose: (session: VimSession) => void;
}

const MODE_LABEL: Record<string, string> = {
  NORMAL: '-- NORMAL --',
  INSERT: '-- INSERT --',
  COMMAND: '-- COMMAND --',
  SEARCH: '-- SEARCH --',
};

export class VimView {
  readonly root: HTMLElement;
  readonly session: VimSession;
  private readonly editor: HTMLElement;
  private readonly status: HTMLElement;
  private readonly cmdbar: HTMLElement;
  private readonly sink: HTMLInputElement;
  private readonly cb: VimViewCallbacks;
  private composing = false;

  constructor(opts: VimOptions, cb: VimViewCallbacks) {
    this.session = new VimSession(opts);
    this.cb = cb;

    this.root = el('div', 'vim-pane');
    this.root.setAttribute('role', 'region');
    this.root.setAttribute('aria-label', `Vim 編輯器：${opts.displayName}`);

    this.editor = el('div', 'vim-editor');
    this.status = el('div', 'vim-status');
    this.cmdbar = el('div', 'vim-cmdbar');

    const helpbar = el(
      'div',
      'vim-helpbar',
      '<span><b>i</b> 插入</span><span><b>Esc</b> 返回</span><span><b>dd</b> 刪行</span><span><b>u</b> 復原</span><span><b>/</b> 搜尋</span><span><b>:wq</b> 存檔離開</span><span><b>:q!</b> 放棄離開</span>',
    );

    // 行動端與觸控輔助鍵（只模擬單一按鍵，絕不預填解答）
    const touchKeys = el('div', 'vim-touch-keys');
    touchKeys.setAttribute('aria-label', 'Vim 輔助按鍵');
    const addKey = (label: string, key: string, title: string, cls = '') => {
      const b = el('button', `vim-key-btn ${cls}`.trim(), label);
      b.type = 'button';
      b.title = title;
      b.addEventListener('pointerdown', (e) => e.preventDefault());
      b.addEventListener('click', (e) => {
        e.stopPropagation();
        this.dispatchKey(key);
        this.focus();
      });
      touchKeys.append(b);
    };
    addKey('Esc', 'Escape', '返回 NORMAL 一般模式', 'vim-key-esc');
    addKey(':', ':', '進入指令模式（:wq / :q!）');
    addKey('/', '/', '搜尋關鍵字');
    addKey('←', 'ArrowLeft', '左移');
    addKey('↓', 'ArrowDown', '下移');
    addKey('↑', 'ArrowUp', '上移');
    addKey('→', 'ArrowRight', '右移');
    addKey('↵', 'Enter', '換行或送出指令');

    // 隱藏鍵盤接收框（手機字級 16px 防 iOS 自動放大，完整支援中文輸入法）
    this.sink = el('input', 'vim-sink');
    this.sink.type = 'text';
    this.sink.autocomplete = 'off';
    this.sink.spellcheck = false;
    this.sink.setAttribute('autocapitalize', 'off');
    this.sink.setAttribute('autocorrect', 'off');
    this.sink.setAttribute('aria-label', 'Vim 鍵盤輸入');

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
          this.session.col = this.session.mode === 'INSERT'
            ? Math.min(this.session.col, len)
            : len === 0 ? 0 : Math.min(this.session.col, len - 1);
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
    });

    this.sink.addEventListener('compositionend', () => {
      this.composing = false;
      const val = this.sink.value;
      this.sink.value = '';
      if (val) this.dispatchText(val);
    });

    this.sink.addEventListener('input', () => {
      if (this.composing) return;
      const val = this.sink.value;
      this.sink.value = '';
      if (val) this.dispatchText(val);
    });

    this.sink.addEventListener('keydown', (e) => this.onKeyDown(e));

    this.render();
  }

  focus(): void {
    this.sink.focus({ preventScroll: true });
  }

  private onKeyDown(e: KeyboardEvent): void {
    if (this.composing || e.isComposing || e.keyCode === 229) return;
    if (e.ctrlKey && e.key === '[') {
      e.preventDefault();
      this.dispatchKey('Escape');
      return;
    }
    if (e.ctrlKey || e.metaKey || e.altKey) return;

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

    // NORMAL 模式下直接攔截單鍵指令，避免進到 input 框
    if (this.session.mode === 'NORMAL' && e.key.length === 1) {
      e.preventDefault();
      this.dispatchKey(e.key);
    }
  }

  private dispatchKey(key: string): void {
    const step = this.session.handleKey(key);
    this.afterStep(step.action);
  }

  private dispatchText(text: string): void {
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

  private renderLine(text: string, rowIdx: number): string {
    const isCur = rowIdx === this.session.row;
    const isInsert = this.session.mode === 'INSERT';
    if (!isCur) {
      return text.length ? esc(text) : '&nbsp;';
    }
    const c = this.session.col;
    if (isInsert) {
      const before = esc(text.slice(0, c));
      const after = esc(text.slice(c));
      return `${before}<span class="vim-cursor bar" aria-hidden="true"></span>${after || '&nbsp;'}`;
    }
    if (text.length === 0) {
      return '<span class="vim-cursor block">&nbsp;</span>';
    }
    const pos = Math.max(0, Math.min(text.length - 1, c));
    const before = esc(text.slice(0, pos));
    const ch = esc(text[pos]);
    const after = esc(text.slice(pos + 1));
    return `${before}<span class="vim-cursor block">${ch}</span>${after}`;
  }

  render(): void {
    const s = this.session;
    const rowsHtml = s.lines
      .map((line, i) => {
        const cur = i === s.row ? ' cur' : '';
        return `<div class="vim-line${cur}" data-vim-row="${i}"><span class="vim-gutter">${i + 1}</span><span class="vim-text">${this.renderLine(line, i)}</span></div>`;
      })
      .join('');
    const tildes = Math.max(0, 6 - s.lines.length);
    const tildeHtml = Array.from({ length: tildes }, () => '<div class="vim-line tilde"><span class="vim-gutter">~</span><span class="vim-text">&nbsp;</span></div>').join('');
    this.editor.innerHTML = rowsHtml + tildeHtml;

    const curEl = this.editor.querySelector<HTMLElement>('.vim-line.cur');
    curEl?.scrollIntoView({ block: 'nearest' });

    const flags: string[] = [];
    if (s.dirty) flags.push('[+]');
    if (s.protectedOverwrite) flags.push('[受保護]');
    else if (s.readonly) flags.push('[唯讀]');
    else if (s.isNew && !s.savedOnce) flags.push('[新檔]');

    const pending = s.pendingKey ? `<span class="vim-pending">${esc(s.pendingKey)}…</span>` : '';
    this.status.innerHTML = `<span class="vim-mode m-${s.mode.toLowerCase()}">${MODE_LABEL[s.mode]}</span><span class="vim-file">${esc(s.displayName)} ${esc(flags.join(' '))}</span><span class="vim-pos">${pending}第 ${s.row + 1}/${s.lines.length} 行，第 ${s.col + 1} 欄</span>`;

    if (s.mode === 'COMMAND') {
      this.cmdbar.className = 'vim-cmdbar active';
      this.cmdbar.innerHTML = `<span class="vim-cmd-prefix">:</span><span class="vim-cmd-text">${esc(s.cmdBuf)}</span><span class="vim-cursor block">&nbsp;</span>`;
    } else if (s.mode === 'SEARCH') {
      this.cmdbar.className = 'vim-cmdbar active';
      this.cmdbar.innerHTML = `<span class="vim-cmd-prefix">/</span><span class="vim-cmd-text">${esc(s.cmdBuf)}</span><span class="vim-cursor block">&nbsp;</span>`;
    } else {
      this.cmdbar.className = s.statusIsError ? 'vim-cmdbar err' : 'vim-cmdbar';
      this.cmdbar.textContent = s.statusMsg || '';
    }
  }
}

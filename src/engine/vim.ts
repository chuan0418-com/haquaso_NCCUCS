/** 純引擎 Mini-Vim 狀態機（無 DOM 依賴）：支援 NORMAL／INSERT／COMMAND／SEARCH 與 -c 批次模式。 */
import { engineText } from './language';
import { protectMessage } from './protect';

type VimStatus = { zh: string; en: string };

function statusText(zh: string, en: string): VimStatus {
  return { zh, en };
}

export type VimMode = 'NORMAL' | 'INSERT' | 'COMMAND' | 'SEARCH';

export interface VimOptions {
  path: string;
  displayName: string;
  content: string;
  isNew?: boolean;
  readonly?: boolean;
  protectedOverwrite?: boolean;
}

export interface VimStepResult {
  action?: 'save' | 'close' | 'save-close' | 'force-quit';
}

export interface VimBatchResult {
  ok: boolean;
  saved: boolean;
  forcedQuit: boolean;
  closed: boolean;
  content: string;
  actions: string[];
  message: string;
  isError: boolean;
}

interface Snapshot {
  lines: string[];
  row: number;
  col: number;
}

function splitContent(content: string): string[] {
  if (!content) return [''];
  const normalized = content.replace(/\r\n/g, '\n');
  const trimmed = normalized.endsWith('\n') ? normalized.slice(0, -1) : normalized;
  return trimmed.split('\n');
}

export class VimSession {
  readonly path: string;
  readonly displayName: string;
  readonly isNew: boolean;
  readonly readonly: boolean;
  readonly protectedOverwrite: boolean;

  lines: string[];
  row = 0;
  col = 0;
  mode: VimMode = 'NORMAL';
  cmdBuf = '';
  pendingKey = '';
  yankReg: string[] = [];
  dirty = false;
  savedOnce = false;
  closed = false;
  forcedQuit = false;
  lastSearch = '';
  private status: string | VimStatus = '';

  get statusMsg(): string {
    return typeof this.status === 'string' ? this.status : engineText(this.status.zh, this.status.en);
  }

  set statusMsg(message: string) {
    this.status = message;
  }
  statusIsError = false;
  readonly actions = new Set<string>();

  private undoStack: Snapshot[] = [];
  private savedText: string;

  constructor(opts: VimOptions) {
    this.path = opts.path;
    this.displayName = opts.displayName;
    this.isNew = !!opts.isNew;
    this.readonly = !!opts.readonly;
    this.protectedOverwrite = !!opts.protectedOverwrite;
    this.lines = splitContent(opts.content);
    this.savedText = this.getText();
    if (this.protectedOverwrite) {
      this.status = statusText(`"${this.displayName}" [受保護文物・僅供檢視或 :q! 撤退]`, `"${this.displayName}" [Protected artifact: view only or use :q! to quit]`);
    } else if (this.readonly) {
      this.status = statusText(`"${this.displayName}" [唯讀]`, `"${this.displayName}" [Read-only]`);
    } else if (this.isNew) {
      this.status = statusText(`"${this.displayName}" [新檔案]`, `"${this.displayName}" [New File]`);
    } else {
      this.status = statusText(`"${this.displayName}" ${this.lines.length} 行`, `"${this.displayName}" ${this.lines.length} line(s)`);
    }
  }

  getText(): string {
    if (this.lines.length === 1 && this.lines[0] === '') return '';
    return this.lines.join('\n') + '\n';
  }

  private pushUndo(): void {
    this.undoStack.push({
      lines: [...this.lines],
      row: this.row,
      col: this.col,
    });
    if (this.undoStack.length > 100) this.undoStack.shift();
  }

  private clampNormalCol(): void {
    const len = this.lines[this.row]?.length ?? 0;
    this.col = len === 0 ? 0 : Math.max(0, Math.min(len - 1, this.col));
  }

  private clampInsertCol(): void {
    const len = this.lines[this.row]?.length ?? 0;
    this.col = Math.max(0, Math.min(len, this.col));
  }

  private syncDirty(): void {
    this.dirty = this.getText() !== this.savedText;
  }

  private setMsg(msg: string | VimStatus, isError = false): void {
    this.status = msg;
    this.statusIsError = isError;
  }

  /** INSERT／COMMAND／SEARCH 模式插入一般字元或中文輸入法字串。 */
  insertText(text: string): VimStepResult {
    if (!text) return {};
    if (this.mode === 'INSERT') {
      const line = this.lines[this.row];
      this.lines[this.row] = line.slice(0, this.col) + text + line.slice(this.col);
      this.col += text.length;
      this.dirty = true;
      this.actions.add('insert-text');
      return {};
    }
    if (this.mode === 'COMMAND' || this.mode === 'SEARCH') {
      this.cmdBuf += text;
      return {};
    }
    // NORMAL 模式下如果一次送入多字元（極少見），逐字處理
    let res: VimStepResult = {};
    for (const ch of text) {
      res = this.handleKey(ch);
      if (res.action) break;
    }
    return res;
  }

  /** 處理單一按鍵事件（key 名稱同瀏覽器 KeyboardEvent.key）。 */
  handleKey(key: string): VimStepResult {
    if (this.closed) return {};
    if (this.mode === 'INSERT') return this.handleInsertKey(key);
    if (this.mode === 'COMMAND') return this.handleCommandKey(key);
    if (this.mode === 'SEARCH') return this.handleSearchKey(key);
    return this.handleNormalKey(key);
  }

  private handleNormalKey(key: string): VimStepResult {
    if (key === 'Escape') {
      this.pendingKey = '';
      this.setMsg('');
      return {};
    }

    // 雙鍵組合：gg / dd / yy
    if (this.pendingKey) {
      const combo = this.pendingKey + key;
      this.pendingKey = '';
      if (combo === 'gg') {
        this.row = 0;
        this.col = 0;
        this.actions.add('gg');
        this.actions.add('move');
        return {};
      }
      if (combo === 'dd') {
        this.pushUndo();
        const removed = this.lines[this.row];
        this.yankReg = [removed];
        if (this.lines.length === 1) {
          this.lines[0] = '';
        } else {
          this.lines.splice(this.row, 1);
          if (this.row >= this.lines.length) this.row = this.lines.length - 1;
        }
        this.clampNormalCol();
        this.dirty = true;
        this.actions.add('dd');
        this.setMsg(statusText('已刪除 1 行（按 u 可復原，p 可貼上）', "Deleted 1 line (u to undo, p to paste)"));
        return {};
      }
      if (combo === 'yy') {
        this.yankReg = [this.lines[this.row]];
        this.actions.add('yy');
        this.setMsg(statusText('已複製 1 行（按 p 貼到下一行）', "Copied 1 line (p to paste below)"));
        return {};
      }
      return {};
    }

    switch (key) {
      case 'h':
      case 'ArrowLeft':
        if (this.col > 0) this.col--;
        this.actions.add('move');
        return {};
      case 'l':
      case 'ArrowRight': {
        const max = Math.max(0, this.lines[this.row].length - 1);
        if (this.col < max) this.col++;
        this.actions.add('move');
        return {};
      }
      case 'j':
      case 'ArrowDown':
        if (this.row < this.lines.length - 1) {
          this.row++;
          this.clampNormalCol();
        }
        this.actions.add('move');
        return {};
      case 'k':
      case 'ArrowUp':
        if (this.row > 0) {
          this.row--;
          this.clampNormalCol();
        }
        this.actions.add('move');
        return {};
      case '0':
      case 'Home':
        this.col = 0;
        this.actions.add('move');
        return {};
      case '$':
      case 'End':
        this.col = Math.max(0, this.lines[this.row].length - 1);
        this.actions.add('move');
        return {};
      case 'G':
        this.row = this.lines.length - 1;
        this.col = 0;
        this.actions.add('G');
        this.actions.add('move');
        return {};
      case 'g':
      case 'd':
      case 'y':
        this.pendingKey = key;
        return {};
      case 'x': {
        const line = this.lines[this.row];
        if (line.length > 0) {
          this.pushUndo();
          this.lines[this.row] = line.slice(0, this.col) + line.slice(this.col + 1);
          this.clampNormalCol();
          this.dirty = true;
          this.actions.add('x');
        }
        return {};
      }
      case 'p': {
        if (!this.yankReg.length) {
          this.setMsg(statusText('剪貼簿是空的（先用 yy 複製或 dd 剪下一行）', "Register is empty (use yy to copy or dd to cut a line first)"));
          return {};
        }
        this.pushUndo();
        this.lines.splice(this.row + 1, 0, ...this.yankReg);
        this.row++;
        this.col = 0;
        this.dirty = true;
        this.actions.add('p');
        this.setMsg(statusText(`已貼上 ${this.yankReg.length} 行`, `Pasted ${this.yankReg.length} line(s)`));
        return {};
      }
      case 'u': {
        const prev = this.undoStack.pop();
        if (!prev) {
          this.setMsg(statusText('已經是最早的變更', "Already at oldest change"));
          return {};
        }
        this.lines = prev.lines;
        this.row = prev.row;
        this.col = prev.col;
        this.clampNormalCol();
        this.syncDirty();
        this.actions.add('u');
        this.setMsg(statusText('已復原一步', "Undid one change"));
        return {};
      }
      case 'i':
        this.pushUndo();
        this.mode = 'INSERT';
        this.actions.add('i');
        this.setMsg('');
        return {};
      case 'a':
        this.pushUndo();
        this.mode = 'INSERT';
        if (this.lines[this.row].length > 0) this.col = Math.min(this.lines[this.row].length, this.col + 1);
        this.actions.add('a');
        this.setMsg('');
        return {};
      case 'o':
        this.pushUndo();
        this.lines.splice(this.row + 1, 0, '');
        this.row++;
        this.col = 0;
        this.dirty = true;
        this.mode = 'INSERT';
        this.actions.add('o');
        this.setMsg('');
        return {};
      case 'O':
        this.pushUndo();
        this.lines.splice(this.row, 0, '');
        this.col = 0;
        this.dirty = true;
        this.mode = 'INSERT';
        this.actions.add('O');
        this.setMsg('');
        return {};
      case ':':
        this.mode = 'COMMAND';
        this.cmdBuf = '';
        this.setMsg('');
        return {};
      case '/':
        this.mode = 'SEARCH';
        this.cmdBuf = '';
        this.setMsg('');
        return {};
      case 'n':
        if (this.lastSearch) {
          this.actions.add('n');
          this.searchNext(this.lastSearch);
        } else {
          this.setMsg(statusText('還沒有搜尋關鍵字（先按 / 輸入要找的字）', "No previous search (press / and enter a search term)"));
        }
        return {};
      default:
        return {};
    }
  }

  private handleInsertKey(key: string): VimStepResult {
    if (key === 'Escape') {
      this.mode = 'NORMAL';
      if (this.col > 0) this.col--;
      this.clampNormalCol();
      this.syncDirty();
      return {};
    }
    if (key === 'Enter') {
      const line = this.lines[this.row];
      const before = line.slice(0, this.col);
      const after = line.slice(this.col);
      this.lines[this.row] = before;
      this.lines.splice(this.row + 1, 0, after);
      this.row++;
      this.col = 0;
      this.dirty = true;
      this.actions.add('insert-text');
      return {};
    }
    if (key === 'Backspace') {
      if (this.col > 0) {
        const line = this.lines[this.row];
        this.lines[this.row] = line.slice(0, this.col - 1) + line.slice(this.col);
        this.col--;
        this.dirty = true;
      } else if (this.row > 0) {
        const prevLen = this.lines[this.row - 1].length;
        this.lines[this.row - 1] += this.lines[this.row];
        this.lines.splice(this.row, 1);
        this.row--;
        this.col = prevLen;
        this.dirty = true;
      }
      return {};
    }
    if (key === 'Delete') {
      const line = this.lines[this.row];
      if (this.col < line.length) {
        this.lines[this.row] = line.slice(0, this.col) + line.slice(this.col + 1);
        this.dirty = true;
      } else if (this.row < this.lines.length - 1) {
        this.lines[this.row] += this.lines[this.row + 1];
        this.lines.splice(this.row + 1, 1);
        this.dirty = true;
      }
      return {};
    }
    if (key === 'ArrowLeft') {
      if (this.col > 0) this.col--;
      return {};
    }
    if (key === 'ArrowRight') {
      if (this.col < this.lines[this.row].length) this.col++;
      return {};
    }
    if (key === 'ArrowUp') {
      if (this.row > 0) {
        this.row--;
        this.clampInsertCol();
      }
      return {};
    }
    if (key === 'ArrowDown') {
      if (this.row < this.lines.length - 1) {
        this.row++;
        this.clampInsertCol();
      }
      return {};
    }
    if (key === 'Tab') {
      return this.insertText('  ');
    }
    if (key.length === 1) {
      return this.insertText(key);
    }
    return {};
  }

  private handleSearchKey(key: string): VimStepResult {
    if (key === 'Escape') {
      this.mode = 'NORMAL';
      this.cmdBuf = '';
      return {};
    }
    if (key === 'Backspace') {
      if (this.cmdBuf.length > 0) this.cmdBuf = this.cmdBuf.slice(0, -1);
      else this.mode = 'NORMAL';
      return {};
    }
    if (key === 'Enter') {
      const term = this.cmdBuf;
      this.mode = 'NORMAL';
      this.cmdBuf = '';
      if (term) {
        this.lastSearch = term;
        this.actions.add('/');
        this.searchNext(term);
      }
      return {};
    }
    if (key.length === 1) this.cmdBuf += key;
    return {};
  }

  private handleCommandKey(key: string): VimStepResult {
    if (key === 'Escape') {
      this.mode = 'NORMAL';
      this.cmdBuf = '';
      return {};
    }
    if (key === 'Backspace') {
      if (this.cmdBuf.length > 0) this.cmdBuf = this.cmdBuf.slice(0, -1);
      else this.mode = 'NORMAL';
      return {};
    }
    if (key === 'Enter') {
      const raw = this.cmdBuf.trim();
      this.mode = 'NORMAL';
      this.cmdBuf = '';
      return this.execEx(raw);
    }
    if (key.length === 1) this.cmdBuf += key;
    return {};
  }

  searchNext(term: string): boolean {
    if (!term) return false;
    const total = this.lines.length;
    for (let offset = 0; offset <= total; offset++) {
      const r = (this.row + offset) % total;
      const startCol = offset === 0 ? this.col + 1 : 0;
      const idx = this.lines[r].indexOf(term, startCol);
      if (idx !== -1) {
        this.row = r;
        this.col = idx;
        this.setMsg(statusText(`找到「${term}」（第 ${r + 1} 行，按 n 跳下一個）`, `Found "${term}" (line ${r + 1}; press n for the next match)`));
        return true;
      }
    }
    this.setMsg(statusText(`找不到樣式：${term}`, `Pattern not found: ${term}`), true);
    return false;
  }

  private checkWritable(): boolean {
    if (this.protectedOverwrite) {
      this.setMsg(statusText(
        protectMessage('vim', this.displayName, false, 'overwrite', false),
        protectMessage('vim', this.displayName, false, 'overwrite', true),
      ), true);
      return false;
    }
    if (this.readonly) {
      this.setMsg(statusText(`E45: '${this.displayName}' 為唯讀檔案（無法寫入，請用 :q! 放棄離開）`, `E45: '${this.displayName}' is read-only (use :q! to quit without saving)`), true);
      return false;
    }
    return true;
  }

  /** 執行 Ex 指令（:w、:q、:wq、:q!、:行號、s///、2d、a:文字 等）。 */
  execEx(raw: string): VimStepResult {
    const cmd = raw.trim();
    if (!cmd) return {};

    if (cmd === 'w') {
      if (!this.checkWritable()) return {};
      this.dirty = false;
      this.savedOnce = true;
      this.savedText = this.getText();
      this.actions.add(':w');
      this.setMsg(statusText(`"${this.displayName}" 已寫入（${this.lines.length} 行）`, `"${this.displayName}" written (${this.lines.length} line(s))`));
      return { action: 'save' };
    }

    if (cmd === 'q') {
      if (this.dirty) {
        this.setMsg(statusText('E37: 已修改但尚未存檔（請加上 ! 強制離開，或改用 :wq 存檔離開）', "E37: Unsaved changes (add ! to quit anyway or use :wq to save and quit)"), true);
        return {};
      }
      this.closed = true;
      this.actions.add(':q');
      return { action: 'close' };
    }

    if (cmd === 'q!') {
      this.closed = true;
      this.forcedQuit = true;
      this.actions.add(':q!');
      return { action: 'force-quit' };
    }

    if (cmd === 'wq' || cmd === 'x' || cmd === 'wq!') {
      if (!this.checkWritable()) return {};
      this.dirty = false;
      this.savedOnce = true;
      this.savedText = this.getText();
      this.closed = true;
      this.actions.add(':wq');
      this.setMsg(statusText(`"${this.displayName}" 已寫入並離開`, `"${this.displayName}" written and closed`));
      return { action: 'save-close' };
    }

    // :數字 → 跳至指定行（1-indexed）
    if (/^\d+$/.test(cmd)) {
      const target = Math.max(1, Math.min(this.lines.length, parseInt(cmd, 10)));
      this.row = target - 1;
      this.col = 0;
      this.actions.add('move');
      this.setMsg(statusText(`已跳至第 ${target} 行`, `Moved to line ${target}`));
      return {};
    }

    // /關鍵字（支援 -c '/keyword' 跳行）
    if (cmd.startsWith('/') && cmd.length > 1) {
      const term = cmd.slice(1);
      this.lastSearch = term;
      this.actions.add('/');
      // 從檔首找或往後找，確保批次 -c '/foo' 找得到目前行
      const foundCur = this.lines[this.row].indexOf(term);
      if (foundCur !== -1) {
        this.col = foundCur;
      } else {
        this.searchNext(term);
      }
      return {};
    }

    // 刪除指定行：<num>d 或 dd
    const delMatch = cmd.match(/^(\d+)?d$/);
    if (delMatch || cmd === 'dd') {
      this.pushUndo();
      const idx = delMatch?.[1] ? Math.max(0, Math.min(this.lines.length - 1, parseInt(delMatch[1], 10) - 1)) : this.row;
      this.yankReg = [this.lines[idx]];
      if (this.lines.length === 1) this.lines[0] = '';
      else {
        this.lines.splice(idx, 1);
        this.row = Math.min(idx, this.lines.length - 1);
      }
      this.clampNormalCol();
      this.dirty = true;
      this.actions.add('dd');
      return {};
    }

    // yy / p（批次模式用）
    if (cmd === 'yy') {
      this.yankReg = [this.lines[this.row]];
      this.actions.add('yy');
      return {};
    }
    if (cmd === 'p' && this.yankReg.length) {
      this.pushUndo();
      this.lines.splice(this.row + 1, 0, ...this.yankReg);
      this.row++;
      this.col = 0;
      this.dirty = true;
      this.actions.add('p');
      return {};
    }

    // a:文字（附加至檔尾）、o:文字（於目前行下方插入新行）
    if (cmd.startsWith('a:')) {
      const txt = cmd.slice(2);
      this.pushUndo();
      if (this.lines.length === 1 && this.lines[0] === '') this.lines[0] = txt;
      else this.lines.push(txt);
      this.row = this.lines.length - 1;
      this.col = 0;
      this.dirty = true;
      this.actions.add('i');
      this.actions.add('insert-text');
      return {};
    }
    if (cmd.startsWith('o:')) {
      const txt = cmd.slice(2);
      this.pushUndo();
      this.lines.splice(this.row + 1, 0, txt);
      this.row++;
      this.col = 0;
      this.dirty = true;
      this.actions.add('o');
      this.actions.add('insert-text');
      return {};
    }

    // [% | 行號]s/old/new/[g]
    const subMatch = cmd.match(/^(%|\d+)?s\/([^/]+)\/([^/]*)\/?(g)?$/);
    if (subMatch) {
      const [, range, pat, rep, gFlag] = subMatch;
      this.pushUndo();
      const applyTo = (lineIdx: number) => {
        if (gFlag === 'g') this.lines[lineIdx] = this.lines[lineIdx].split(pat).join(rep);
        else this.lines[lineIdx] = this.lines[lineIdx].replace(pat, rep);
      };
      if (range === '%') {
        for (let i = 0; i < this.lines.length; i++) applyTo(i);
      } else if (range) {
        const idx = Math.max(0, Math.min(this.lines.length - 1, parseInt(range, 10) - 1));
        applyTo(idx);
      } else {
        if (this.lines[this.row].includes(pat)) applyTo(this.row);
        else {
          const hit = this.lines.findIndex((l) => l.includes(pat));
          if (hit !== -1) {
            this.row = hit;
            applyTo(hit);
          }
        }
      }
      this.dirty = true;
      this.actions.add('insert-text');
      return {};
    }

    this.setMsg(statusText(`E492: 不是編輯器指令：${cmd}`, `E492: Not an editor command: ${cmd}`), true);
    return {};
  }
}

/** 非互動批次執行（對應真實 vim -c '...' 參數，方便自動化與關卡回歸測試）。 */
export function runVimBatch(opts: VimOptions, commands: string[]): VimBatchResult {
  const session = new VimSession(opts);
  for (const raw of commands) {
    const clean = raw.startsWith(':') ? raw.slice(1) : raw;
    session.execEx(clean);
    if (session.statusIsError) {
      return {
        ok: false,
        saved: session.savedOnce,
        forcedQuit: session.forcedQuit,
        closed: session.closed,
        content: session.getText(),
        actions: [...session.actions],
        message: session.statusMsg,
        isError: true,
      };
    }
    if (session.closed) break;
  }
  return {
    ok: true,
    saved: session.savedOnce,
    forcedQuit: session.forcedQuit,
    closed: session.closed,
    content: session.getText(),
    actions: [...session.actions],
    message: session.statusMsg,
    isError: false,
  };
}

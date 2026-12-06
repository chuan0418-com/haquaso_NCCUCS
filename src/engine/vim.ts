/** 純引擎 Mini-Vim 狀態機（無 DOM 依賴）：支援 NORMAL／INSERT／VISUAL／VISUAL_LINE／COMMAND／SEARCH、次數前綴、Redo 與 -c 批次模式。 */
import { engineText } from './language';
import { protectMessage } from './protect';

type VimStatus = { zh: string; en: string };

function statusText(zh: string, en: string): VimStatus {
  return { zh, en };
}

export type VimMode = 'NORMAL' | 'INSERT' | 'VISUAL' | 'VISUAL_LINE' | 'COMMAND' | 'SEARCH';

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

export interface VimSelection {
  startRow: number;
  startCol: number;
  endRow: number;
  endCol: number;
  linewise: boolean;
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

/** 區分字元類別：0 空白、1 單字字元（英數底線／漢字）、2 標點符號。 */
function charClass(ch: string): 0 | 1 | 2 {
  if (!ch || /\s/.test(ch)) return 0;
  if (/[\w\u4e00-\u9fff\u3400-\u4dbf]/.test(ch)) return 1;
  return 2;
}

function firstNonBlankCol(line: string): number {
  const m = /\S/.exec(line);
  return m ? m.index : 0;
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
  countBuf = '';
  yankReg: string[] = [];
  yankMode: 'line' | 'char' = 'line';
  visualAnchor: { row: number; col: number } | null = null;
  dirty = false;
  savedOnce = false;
  closed = false;
  forcedQuit = false;
  lastSearch = '';
  searchHighlight = false;
  relativeNumber = false;
  private status: string | VimStatus = '';

  get statusMsg(): string {
    return typeof this.status === 'string' ? this.status : engineText(this.status.zh, this.status.en);
  }

  set statusMsg(message: string) {
    this.status = message;
  }

  /** 狀態列待輸入顯示（含次數前綴與待配對按鍵，例如 3…、2d…）。 */
  get pendingDisplay(): string {
    return this.countBuf + this.pendingKey;
  }

  statusIsError = false;
  readonly actions = new Set<string>();

  private undoStack: Snapshot[] = [];
  private redoStack: Snapshot[] = [];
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
      this.status = statusText(
        `"${this.displayName}" [受保護文物・僅供檢視或 :q! 撤退]`,
        `"${this.displayName}" [Protected artifact: view only or use :q! to quit]`,
      );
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

  /** 取得 VISUAL／VISUAL_LINE 規範化後的選取範圍（含起訖）；非視覺模式回傳 null。 */
  getSelectionRange(): VimSelection | null {
    if ((this.mode !== 'VISUAL' && this.mode !== 'VISUAL_LINE') || !this.visualAnchor) return null;
    const linewise = this.mode === 'VISUAL_LINE';
    const a = this.visualAnchor;
    const b = { row: this.row, col: this.col };
    const forward = a.row < b.row || (a.row === b.row && a.col <= b.col);
    const start = forward ? a : b;
    const end = forward ? b : a;
    if (linewise) {
      const endLen = this.lines[end.row]?.length ?? 0;
      return {
        startRow: start.row,
        startCol: 0,
        endRow: end.row,
        endCol: Math.max(0, endLen - 1),
        linewise: true,
      };
    }
    return {
      startRow: start.row,
      startCol: start.col,
      endRow: end.row,
      endCol: end.col,
      linewise: false,
    };
  }

  private snap(): Snapshot {
    return { lines: [...this.lines], row: this.row, col: this.col };
  }

  private pushUndo(): void {
    this.undoStack.push(this.snap());
    if (this.undoStack.length > 100) this.undoStack.shift();
    this.redoStack = [];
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

  private consumeCount(): number {
    if (!this.countBuf) return 1;
    const n = parseInt(this.countBuf, 10);
    this.countBuf = '';
    return Number.isFinite(n) && n > 0 ? Math.min(500, n) : 1;
  }

  private clearPending(): void {
    this.pendingKey = '';
    this.countBuf = '';
  }

  // ───────────────────── 單字與行內移動 ─────────────────────

  private moveWordForwardOnce(): void {
    let r = this.row;
    let c = this.col;
    const line = this.lines[r];
    if (line.length === 0) {
      if (r < this.lines.length - 1) {
        this.row = r + 1;
        this.col = firstNonBlankCol(this.lines[this.row]);
      }
      return;
    }
    const cls = charClass(line[c]);
    if (cls !== 0) {
      while (c < line.length && charClass(line[c]) === cls) c++;
    }
    while (true) {
      const cur = this.lines[r];
      while (c < cur.length && charClass(cur[c]) === 0) c++;
      if (c < cur.length) {
        this.row = r;
        this.col = c;
        return;
      }
      if (r >= this.lines.length - 1) {
        this.row = r;
        this.col = Math.max(0, cur.length - 1);
        return;
      }
      r++;
      c = 0;
      if (this.lines[r].length === 0) {
        this.row = r;
        this.col = 0;
        return;
      }
    }
  }

  private moveWordBackwardOnce(): void {
    let r = this.row;
    let c = this.col;
    const stepLeft = (): boolean => {
      if (c > 0) {
        c--;
        return true;
      }
      if (r > 0) {
        r--;
        c = Math.max(0, this.lines[r].length - 1);
        return true;
      }
      return false;
    };
    if (!stepLeft()) return;
    while (this.lines[r].length > 0 && charClass(this.lines[r][c]) === 0) {
      if (!stepLeft()) {
        this.row = 0;
        this.col = 0;
        return;
      }
      if (this.lines[r].length === 0) {
        this.row = r;
        this.col = 0;
        return;
      }
    }
    const line = this.lines[r];
    if (line.length === 0) {
      this.row = r;
      this.col = 0;
      return;
    }
    const cls = charClass(line[c]);
    while (c > 0 && charClass(line[c - 1]) === cls) c--;
    this.row = r;
    this.col = c;
  }

  private moveWordEndOnce(): void {
    let r = this.row;
    let c = this.col;
    const stepRight = (): boolean => {
      if (c < this.lines[r].length - 1) {
        c++;
        return true;
      }
      if (r < this.lines.length - 1) {
        r++;
        c = 0;
        return true;
      }
      return false;
    };
    if (!stepRight()) return;
    while (this.lines[r].length === 0 || charClass(this.lines[r][c]) === 0) {
      if (!stepRight()) {
        this.row = r;
        this.col = Math.max(0, this.lines[r].length - 1);
        return;
      }
    }
    const line = this.lines[r];
    const cls = charClass(line[c]);
    while (c < line.length - 1 && charClass(line[c + 1]) === cls) c++;
    this.row = r;
    this.col = c;
  }

  /** 計算同一行從目前游標往後跨越 count 個單字（含空白或不含尾空白）的結束位置（不含）。 */
  private wordSpanEndOnLine(count: number, includeTrailingSpace: boolean): number {
    const line = this.lines[this.row];
    let c = this.col;
    for (let i = 0; i < count && c < line.length; i++) {
      const cls = charClass(line[c]);
      if (cls === 0) {
        while (c < line.length && charClass(line[c]) === 0) c++;
      } else {
        while (c < line.length && charClass(line[c]) === cls) c++;
        if (includeTrailingSpace || i < count - 1) {
          while (c < line.length && charClass(line[c]) === 0) c++;
        }
      }
    }
    return c;
  }

  /** 套用共用移動鍵（NORMAL 與 VISUAL 共用）。回傳 true 表示已處理。 */
  private applyMotion(key: string, count: number): boolean {
    switch (key) {
      case 'h':
      case 'ArrowLeft':
        this.col = Math.max(0, this.col - count);
        this.actions.add('move');
        return true;
      case 'l':
      case 'ArrowRight': {
        const max = Math.max(0, this.lines[this.row].length - 1);
        this.col = Math.min(max, this.col + count);
        this.actions.add('move');
        return true;
      }
      case 'j':
      case 'ArrowDown':
        this.row = Math.min(this.lines.length - 1, this.row + count);
        this.clampNormalCol();
        this.actions.add('move');
        return true;
      case 'k':
      case 'ArrowUp':
        this.row = Math.max(0, this.row - count);
        this.clampNormalCol();
        this.actions.add('move');
        return true;
      case '0':
      case 'Home':
        this.col = 0;
        this.actions.add('move');
        return true;
      case '^':
        this.col = firstNonBlankCol(this.lines[this.row]);
        this.actions.add('move');
        return true;
      case '$':
      case 'End':
        this.col = Math.max(0, this.lines[this.row].length - 1);
        this.actions.add('move');
        return true;
      case 'w':
        for (let i = 0; i < count; i++) this.moveWordForwardOnce();
        this.actions.add('w');
        this.actions.add('move');
        return true;
      case 'b':
        for (let i = 0; i < count; i++) this.moveWordBackwardOnce();
        this.actions.add('b');
        this.actions.add('move');
        return true;
      case 'e':
        for (let i = 0; i < count; i++) this.moveWordEndOnce();
        this.actions.add('e');
        this.actions.add('move');
        return true;
      default:
        return false;
    }
  }

  /** 重做上一步被復原的變更（對應 Ctrl+r）。 */
  redo(): VimStepResult {
    const next = this.redoStack.pop();
    if (!next) {
      this.setMsg(statusText('已經是最新的變更', 'Already at newest change'));
      return {};
    }
    this.undoStack.push(this.snap());
    this.lines = next.lines;
    this.row = next.row;
    this.col = next.col;
    this.clampNormalCol();
    this.syncDirty();
    this.actions.add('redo');
    this.setMsg(statusText('已重做一步', 'Redid one change'));
    return {};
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
    // NORMAL／VISUAL 模式下如果一次送入多字元，逐字處理
    let res: VimStepResult = {};
    for (const ch of text) {
      res = this.handleKey(ch);
      if (res.action) break;
    }
    return res;
  }

  /** 處理單一按鍵事件（key 名稱同瀏覽器 KeyboardEvent.key，另支援 Ctrl+r／Ctrl+c／Ctrl+[）。 */
  handleKey(key: string): VimStepResult {
    if (this.closed) return {};
    if (key === 'Ctrl+c' || key === 'Ctrl+[') key = 'Escape';
    if (this.mode === 'INSERT') return this.handleInsertKey(key);
    if (this.mode === 'COMMAND') return this.handleCommandKey(key);
    if (this.mode === 'SEARCH') return this.handleSearchKey(key);
    if (this.mode === 'VISUAL' || this.mode === 'VISUAL_LINE') return this.handleVisualKey(key);
    return this.handleNormalKey(key);
  }

  private pasteRegister(before: boolean, count: number): void {
    if (!this.yankReg.length) {
      this.setMsg(
        statusText('剪貼簿是空的（先用 yy 複製或 dd 剪下一行）', 'Register is empty (use yy to copy or dd to cut first)'),
      );
      return;
    }
    this.pushUndo();
    if (this.yankMode === 'line') {
      const block: string[] = [];
      for (let i = 0; i < count; i++) block.push(...this.yankReg);
      const insertAt = before ? this.row : this.row + 1;
      this.lines.splice(insertAt, 0, ...block);
      this.row = insertAt;
      this.col = 0;
      this.dirty = true;
      this.actions.add(before ? 'P' : 'p');
      this.setMsg(statusText(`已貼上 ${block.length} 行`, `Pasted ${block.length} line(s)`));
      return;
    }

    // 字元級貼上
    const chunk = this.yankReg.join('\n').repeat(count);
    const line = this.lines[this.row];
    const pos = before ? this.col : line.length === 0 ? 0 : Math.min(line.length, this.col + 1);
    const head = line.slice(0, pos);
    const tail = line.slice(pos);
    const parts = (head + chunk + tail).split('\n');
    this.lines.splice(this.row, 1, ...parts);
    if (parts.length === 1) {
      this.col = Math.max(0, pos + chunk.length - 1);
    } else {
      this.row += parts.length - 1;
      const lastChunk = chunk.split('\n').pop() ?? '';
      this.col = Math.max(0, lastChunk.length - 1);
    }
    this.clampNormalCol();
    this.dirty = true;
    this.actions.add(before ? 'P' : 'p');
    this.setMsg(statusText('已貼上字元內容', 'Pasted text'));
  }

  private handleNormalKey(key: string): VimStepResult {
    if (key === 'Escape') {
      this.clearPending();
      this.setMsg('');
      return {};
    }

    if (key === 'Ctrl+r') {
      const count = this.consumeCount();
      this.pendingKey = '';
      for (let i = 0; i < count; i++) this.redo();
      return {};
    }

    // r<char> 單字元替換（不進 INSERT）
    if (this.pendingKey === 'r') {
      this.pendingKey = '';
      const count = this.consumeCount();
      if (key.length === 1) {
        const line = this.lines[this.row];
        if (line.length > 0 && this.col < line.length) {
          this.pushUndo();
          const replaceCount = Math.min(count, line.length - this.col);
          this.lines[this.row] =
            line.slice(0, this.col) + key.repeat(replaceCount) + line.slice(this.col + replaceCount);
          this.col = Math.min(this.lines[this.row].length - 1, this.col + replaceCount - 1);
          this.dirty = true;
          this.actions.add('r');
        }
      }
      return {};
    }

    // 雙鍵組合：gg / dd / dw / d$ / cw / cc / c$ / yy / yw / ZZ / ZQ
    if (this.pendingKey) {
      const first = this.pendingKey;
      this.pendingKey = '';
      const combo = first + key;
      const hasCount = this.countBuf.length > 0;
      const count = this.consumeCount();

      if (combo === 'gg') {
        this.row = hasCount ? Math.max(0, Math.min(this.lines.length - 1, count - 1)) : 0;
        this.col = 0;
        this.actions.add('gg');
        this.actions.add('move');
        return {};
      }
      if (combo === 'ZZ') {
        return this.execEx('wq');
      }
      if (combo === 'ZQ') {
        return this.execEx('q!');
      }
      if (combo === 'dd') {
        this.pushUndo();
        const delCount = Math.min(count, this.lines.length - this.row);
        const removed = this.lines.slice(this.row, this.row + delCount);
        this.yankReg = removed;
        this.yankMode = 'line';
        if (delCount >= this.lines.length) {
          this.lines = [''];
          this.row = 0;
        } else {
          this.lines.splice(this.row, delCount);
          if (this.row >= this.lines.length) this.row = this.lines.length - 1;
        }
        this.clampNormalCol();
        this.dirty = true;
        this.actions.add('dd');
        this.setMsg(
          statusText(
            `已刪除 ${removed.length} 行（按 u 可復原，p 可貼上）`,
            `Deleted ${removed.length} line(s) (u to undo, p to paste)`,
          ),
        );
        return {};
      }
      if (combo === 'dw') {
        const line = this.lines[this.row];
        if (line.length > 0) {
          const end = this.wordSpanEndOnLine(count, true);
          if (end > this.col) {
            this.pushUndo();
            this.yankReg = [line.slice(this.col, end)];
            this.yankMode = 'char';
            this.lines[this.row] = line.slice(0, this.col) + line.slice(end);
            this.clampNormalCol();
            this.dirty = true;
            this.actions.add('dw');
          }
        }
        return {};
      }
      if (combo === 'd$') {
        return this.deleteToLineEnd(false);
      }
      if (combo === 'cw') {
        const line = this.lines[this.row];
        this.pushUndo();
        if (line.length > 0) {
          const end = this.wordSpanEndOnLine(count, false);
          this.yankReg = [line.slice(this.col, end)];
          this.yankMode = 'char';
          this.lines[this.row] = line.slice(0, this.col) + line.slice(end);
          this.dirty = true;
        }
        this.mode = 'INSERT';
        this.actions.add('cw');
        this.setMsg('');
        return {};
      }
      if (combo === 'cc') {
        this.pushUndo();
        const delCount = Math.min(count, this.lines.length - this.row);
        this.yankReg = this.lines.slice(this.row, this.row + delCount);
        this.yankMode = 'line';
        this.lines.splice(this.row, delCount, '');
        this.col = 0;
        this.dirty = true;
        this.mode = 'INSERT';
        this.actions.add('cc');
        this.setMsg('');
        return {};
      }
      if (combo === 'c$') {
        return this.deleteToLineEnd(true);
      }
      if (combo === 'yy') {
        const copyCount = Math.min(count, this.lines.length - this.row);
        this.yankReg = this.lines.slice(this.row, this.row + copyCount);
        this.yankMode = 'line';
        this.actions.add('yy');
        this.setMsg(
          statusText(`已複製 ${this.yankReg.length} 行（按 p 貼到下一行）`, `Copied ${this.yankReg.length} line(s) (p to paste below)`),
        );
        return {};
      }
      if (combo === 'yw') {
        const line = this.lines[this.row];
        if (line.length > 0) {
          const end = this.wordSpanEndOnLine(count, true);
          this.yankReg = [line.slice(this.col, end)];
          this.yankMode = 'char';
          this.actions.add('yw');
          this.setMsg(statusText('已複製單字（按 p 貼上）', 'Copied word (p to paste)'));
        }
        return {};
      }
      return {};
    }

    // 數字次數前綴（1～9 開頭，後續可接 0～9；單獨按 0 仍跳行首）
    if (/^[1-9]$/.test(key) || (key === '0' && this.countBuf.length > 0)) {
      if (this.countBuf.length < 4) this.countBuf += key;
      return {};
    }

    // 雙鍵操作起手鍵（保留既有次數前綴供組合鍵消費）
    if (key === 'g' || key === 'd' || key === 'y' || key === 'c' || key === 'r' || key === 'Z') {
      this.pendingKey = key;
      return {};
    }

    const hasCount = this.countBuf.length > 0;
    const count = this.consumeCount();

    if (this.applyMotion(key, count)) return {};

    switch (key) {
      case 'G':
        this.row = hasCount ? Math.max(0, Math.min(this.lines.length - 1, count - 1)) : this.lines.length - 1;
        this.col = 0;
        this.actions.add('G');
        this.actions.add('move');
        return {};
      case 'v':
        this.mode = 'VISUAL';
        this.visualAnchor = { row: this.row, col: this.col };
        this.actions.add('v');
        this.setMsg('');
        return {};
      case 'V':
        this.mode = 'VISUAL_LINE';
        this.visualAnchor = { row: this.row, col: this.col };
        this.actions.add('V');
        this.setMsg('');
        return {};
      case 'x': {
        const line = this.lines[this.row];
        if (line.length > 0) {
          this.pushUndo();
          const delN = Math.min(count, line.length - this.col);
          this.yankReg = [line.slice(this.col, this.col + delN)];
          this.yankMode = 'char';
          this.lines[this.row] = line.slice(0, this.col) + line.slice(this.col + delN);
          this.clampNormalCol();
          this.dirty = true;
          this.actions.add('x');
        }
        return {};
      }
      case 'D':
        return this.deleteToLineEnd(false);
      case 'C':
        return this.deleteToLineEnd(true);
      case 'J': {
        if (this.row < this.lines.length - 1) {
          this.pushUndo();
          const joins = Math.min(count, this.lines.length - 1 - this.row);
          for (let i = 0; i < joins; i++) {
            const cur = this.lines[this.row];
            const nxt = this.lines[this.row + 1].trimStart();
            const joinCol = cur.length;
            this.lines[this.row] = cur && nxt ? `${cur} ${nxt}` : cur + nxt;
            this.lines.splice(this.row + 1, 1);
            this.col = Math.max(0, Math.min(this.lines[this.row].length - 1, joinCol));
          }
          this.dirty = true;
          this.actions.add('J');
        }
        return {};
      }
      case 'p':
        this.pasteRegister(false, count);
        return {};
      case 'P':
        this.pasteRegister(true, count);
        return {};
      case 'u': {
        let undone = 0;
        for (let i = 0; i < count; i++) {
          const prev = this.undoStack.pop();
          if (!prev) break;
          this.redoStack.push(this.snap());
          this.lines = prev.lines;
          this.row = prev.row;
          this.col = prev.col;
          undone++;
        }
        if (undone === 0) {
          this.setMsg(statusText('已經是最早的變更', 'Already at oldest change'));
          return {};
        }
        this.clampNormalCol();
        this.syncDirty();
        this.actions.add('u');
        this.setMsg(
          statusText(undone === 1 ? '已復原一步' : `已復原 ${undone} 步`, undone === 1 ? 'Undid one change' : `Undid ${undone} changes`),
        );
        return {};
      }
      case 'i':
        this.pushUndo();
        this.mode = 'INSERT';
        this.actions.add('i');
        this.setMsg('');
        return {};
      case 'I':
        this.pushUndo();
        this.col = firstNonBlankCol(this.lines[this.row]);
        this.mode = 'INSERT';
        this.actions.add('I');
        this.setMsg('');
        return {};
      case 'a':
        this.pushUndo();
        this.mode = 'INSERT';
        if (this.lines[this.row].length > 0) this.col = Math.min(this.lines[this.row].length, this.col + 1);
        this.actions.add('a');
        this.setMsg('');
        return {};
      case 'A':
        this.pushUndo();
        this.col = this.lines[this.row].length;
        this.mode = 'INSERT';
        this.actions.add('A');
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
          this.searchHighlight = true;
          for (let i = 0; i < count; i++) {
            if (!this.searchNext(this.lastSearch)) break;
          }
        } else {
          this.setMsg(
            statusText('還沒有搜尋關鍵字（先按 / 輸入要找的字）', 'No previous search (press / and enter a search term)'),
          );
        }
        return {};
      case 'N':
        if (this.lastSearch) {
          this.actions.add('N');
          this.searchHighlight = true;
          for (let i = 0; i < count; i++) {
            if (!this.searchPrev(this.lastSearch)) break;
          }
        } else {
          this.setMsg(
            statusText('還沒有搜尋關鍵字（先按 / 輸入要找的字）', 'No previous search (press / and enter a search term)'),
          );
        }
        return {};
      default:
        return {};
    }
  }

  private deleteToLineEnd(enterInsert: boolean): VimStepResult {
    const line = this.lines[this.row];
    this.pushUndo();
    if (line.length > 0 && this.col < line.length) {
      this.yankReg = [line.slice(this.col)];
      this.yankMode = 'char';
      this.lines[this.row] = line.slice(0, this.col);
      this.dirty = true;
    }
    if (enterInsert) {
      this.mode = 'INSERT';
      this.actions.add('C');
      this.setMsg('');
    } else {
      this.clampNormalCol();
      this.actions.add('D');
    }
    return {};
  }

  // ───────────────────── VISUAL / VISUAL_LINE 視覺選取模式 ─────────────────────

  private extractSelection(sel: VimSelection): string[] {
    if (sel.linewise) {
      return this.lines.slice(sel.startRow, sel.endRow + 1);
    }
    if (sel.startRow === sel.endRow) {
      const line = this.lines[sel.startRow];
      return [line.slice(sel.startCol, sel.endCol + 1)];
    }
    const out: string[] = [];
    out.push(this.lines[sel.startRow].slice(sel.startCol));
    for (let r = sel.startRow + 1; r < sel.endRow; r++) out.push(this.lines[r]);
    out.push(this.lines[sel.endRow].slice(0, sel.endCol + 1));
    return out;
  }

  private deleteSelection(sel: VimSelection, enterInsert: boolean): void {
    this.pushUndo();
    this.yankReg = this.extractSelection(sel);
    this.yankMode = sel.linewise ? 'line' : 'char';

    if (sel.linewise) {
      const delCount = sel.endRow - sel.startRow + 1;
      if (enterInsert) {
        this.lines.splice(sel.startRow, delCount, '');
        this.row = sel.startRow;
        this.col = 0;
      } else if (delCount >= this.lines.length) {
        this.lines = [''];
        this.row = 0;
        this.col = 0;
      } else {
        this.lines.splice(sel.startRow, delCount);
        this.row = Math.min(sel.startRow, this.lines.length - 1);
        this.clampNormalCol();
      }
    } else {
      const head = this.lines[sel.startRow].slice(0, sel.startCol);
      const tail = this.lines[sel.endRow].slice(sel.endCol + 1);
      this.lines.splice(sel.startRow, sel.endRow - sel.startRow + 1, head + tail);
      this.row = sel.startRow;
      this.col = sel.startCol;
      if (!enterInsert) this.clampNormalCol();
    }

    this.dirty = true;
    this.visualAnchor = null;
    this.clearPending();
    this.mode = enterInsert ? 'INSERT' : 'NORMAL';
  }

  private handleVisualKey(key: string): VimStepResult {
    if (key === 'Escape') {
      this.mode = 'NORMAL';
      this.visualAnchor = null;
      this.clearPending();
      this.setMsg('');
      return {};
    }

    // 雙鍵 gg
    if (this.pendingKey === 'g') {
      this.pendingKey = '';
      const hasCount = this.countBuf.length > 0;
      const count = this.consumeCount();
      if (key === 'g') {
        this.row = hasCount ? Math.max(0, Math.min(this.lines.length - 1, count - 1)) : 0;
        this.col = 0;
        this.actions.add('move');
      }
      return {};
    }

    // 數字前綴（單獨 0 仍回行首）
    if (/^[1-9]$/.test(key) || (key === '0' && this.countBuf.length > 0)) {
      if (this.countBuf.length < 4) this.countBuf += key;
      return {};
    }

    if (key === 'g') {
      this.pendingKey = 'g';
      return {};
    }

    // v ↔ V 流暢切換，或再按同鍵退回 NORMAL
    if (key === 'v') {
      this.clearPending();
      if (this.mode === 'VISUAL') {
        this.mode = 'NORMAL';
        this.visualAnchor = null;
      } else {
        this.mode = 'VISUAL';
      }
      return {};
    }
    if (key === 'V') {
      this.clearPending();
      if (this.mode === 'VISUAL_LINE') {
        this.mode = 'NORMAL';
        this.visualAnchor = null;
      } else {
        this.mode = 'VISUAL_LINE';
      }
      return {};
    }

    const hasCount = this.countBuf.length > 0;
    const count = this.consumeCount();

    if (this.applyMotion(key, count)) return {};
    if (key === 'G') {
      this.row = hasCount ? Math.max(0, Math.min(this.lines.length - 1, count - 1)) : this.lines.length - 1;
      this.col = 0;
      this.actions.add('move');
      return {};
    }

    const sel = this.getSelectionRange();
    if (!sel) return {};

    if (key === 'y') {
      this.yankReg = this.extractSelection(sel);
      this.yankMode = sel.linewise ? 'line' : 'char';
      this.row = sel.startRow;
      this.col = sel.startCol;
      this.mode = 'NORMAL';
      this.visualAnchor = null;
      this.actions.add('visual-y');
      this.setMsg(
        sel.linewise
          ? statusText(`已複製選取的 ${this.yankReg.length} 行`, `Yanked ${this.yankReg.length} selected line(s)`)
          : statusText('已複製選取內容（按 p 貼上）', 'Yanked selection (p to paste)'),
      );
      return {};
    }

    if (key === 'd' || key === 'x') {
      this.deleteSelection(sel, false);
      this.actions.add('visual-d');
      this.setMsg(statusText('已刪除選取內容（按 u 可復原）', 'Deleted selection (u to undo)'));
      return {};
    }

    if (key === 'c') {
      this.deleteSelection(sel, true);
      this.actions.add('visual-c');
      this.setMsg('');
      return {};
    }

    return {};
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
        this.searchHighlight = true;
        this.setMsg(
          statusText(
            `找到「${term}」（第 ${r + 1} 行，按 n 下一個／N 上一個，:noh 關高亮）`,
            `Found "${term}" (line ${r + 1}; n next, N prev, :noh to clear)`,
          ),
        );
        return true;
      }
    }
    this.searchHighlight = false;
    this.setMsg(statusText(`找不到樣式：${term}`, `Pattern not found: ${term}`), true);
    return false;
  }

  searchPrev(term: string): boolean {
    if (!term) return false;
    const total = this.lines.length;
    for (let offset = 0; offset <= total; offset++) {
      const r = (this.row - offset + total * 2) % total;
      const line = this.lines[r];
      const maxCol = offset === 0 ? this.col - 1 : line.length;
      if (maxCol < 0) continue;
      const idx = line.lastIndexOf(term, maxCol);
      if (idx !== -1) {
        this.row = r;
        this.col = idx;
        this.searchHighlight = true;
        this.setMsg(
          statusText(
            `找到「${term}」（第 ${r + 1} 行，按 N 上一個／n 下一個）`,
            `Found "${term}" (line ${r + 1}; N prev, n next)`,
          ),
        );
        return true;
      }
    }
    this.searchHighlight = false;
    this.setMsg(statusText(`找不到樣式：${term}`, `Pattern not found: ${term}`), true);
    return false;
  }

  private checkWritable(): boolean {
    if (this.protectedOverwrite) {
      this.setMsg(
        statusText(
          protectMessage('vim', this.displayName, false, 'overwrite', false),
          protectMessage('vim', this.displayName, false, 'overwrite', true),
        ),
        true,
      );
      return false;
    }
    if (this.readonly) {
      this.setMsg(
        statusText(
          `E45: '${this.displayName}' 為唯讀檔案（無法寫入，請用 :q! 放棄離開）`,
          `E45: '${this.displayName}' is read-only (use :q! to quit without saving)`,
        ),
        true,
      );
      return false;
    }
    return true;
  }

  /** 執行 Ex 指令（:w、:q、:wq、:q!、:noh、:set rnu、:行號、s///、2d、a:文字 等）。 */
  execEx(raw: string): VimStepResult {
    const cmd = raw.trim();
    if (!cmd) return {};

    if (cmd === 'noh' || cmd === 'nohl' || cmd === 'nohlsearch') {
      this.searchHighlight = false;
      this.setMsg(statusText('已關閉搜尋高亮', 'Search highlight cleared'));
      return {};
    }

    if (cmd === 'set rnu' || cmd === 'set relativenumber') {
      this.relativeNumber = true;
      this.setMsg(statusText('已開啟相對行號（:set nornu 關閉）', 'Relative line numbers enabled (:set nornu to disable)'));
      return {};
    }
    if (cmd === 'set nornu' || cmd === 'set norelativenumber') {
      this.relativeNumber = false;
      this.setMsg(statusText('已切換回絕對行號', 'Absolute line numbers enabled'));
      return {};
    }
    if (cmd === 'set rnu!' || cmd === 'set relativenumber!') {
      this.relativeNumber = !this.relativeNumber;
      this.setMsg(
        this.relativeNumber
          ? statusText('已開啟相對行號', 'Relative line numbers enabled')
          : statusText('已切換回絕對行號', 'Absolute line numbers enabled'),
      );
      return {};
    }

    if (cmd === 'w') {
      if (!this.checkWritable()) return {};
      this.dirty = false;
      this.savedOnce = true;
      this.savedText = this.getText();
      this.actions.add(':w');
      this.setMsg(
        statusText(`"${this.displayName}" 已寫入（${this.lines.length} 行）`, `"${this.displayName}" written (${this.lines.length} line(s))`),
      );
      return { action: 'save' };
    }

    if (cmd === 'q') {
      if (this.dirty) {
        this.setMsg(
          statusText(
            'E37: 已修改但尚未存檔（請加上 ! 強制離開，或改用 :wq 存檔離開）',
            'E37: Unsaved changes (add ! to quit anyway or use :wq to save and quit)',
          ),
          true,
        );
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
      const foundCur = this.lines[this.row].indexOf(term);
      if (foundCur !== -1) {
        this.col = foundCur;
        this.searchHighlight = true;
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
      this.yankMode = 'line';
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
      this.yankMode = 'line';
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

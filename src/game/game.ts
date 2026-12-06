/** 一局遊戲的狀態：目前關卡、世界、事件紀錄、目標進度、迷霧和存檔。 */
import { expandHistory } from '../engine/histexpand';
import { HOME, isInside } from '../engine/path';
import { parse, runLine, type RunResult } from '../engine/shell';
import type { GameEvent, World, WorldJSON } from '../engine/types';
import { Vfs } from '../engine/vfs';
import { bilingual } from '../i18n/copy';
import { directionHint, fullHint, rescueHint } from './hints';
import { LEVELS, STAGES, TRACKS, levelById, levelsOfStage, levelsOfTrack, type Level, type TrackId } from './levels';
import { buildLevelProtect, defaultStuckHint } from './protect-rules';
import { sandboxLevelFor, type SandboxId } from './sandbox';
import { load, save } from './storage';

export interface LevelResult {
  stars: number;
  commands: number;
}

export interface Progress {
  completed: Record<string, LevelResult>;
}

interface Snapshot {
  levelId: string;
  world: WorldJSON;
  events: GameEvent[];
  history: string[];
  /** 只記錄執行成功（exit code 0）的指令，避免失敗指令觸發 typed() 目標 */
  okHistory?: string[];
  done: boolean[];
  hintIndex: number;
  /** 看過完整提示（第 2 層）沒有；舊存檔沒有這個欄位時用 hintIndex 推算 */
  usedHint?: boolean;
  /** 已經給過方向提示（第 1 層）的子任務編號 */
  hintDirFor?: number;
  commandCount: number;
  reveal: { dirs: string[]; hidden: string[]; known: string[] };
}

const META_COMMANDS = new Set(['help', 'hint', 'man', 'clear', 'tldr']);

/**
 * 這一行要算幾個指令（三星門檻用）。
 * 用 `;`、`&&`、`||`、換行串起來的每一段各算一個；管線 `|` 和一整段 for／if／while 算一個。
 * 只有整行就是單一個 help／hint／man／clear／tldr 時才不算，避免 `tldr ls; 真正的指令…` 免費。
 */
export function countCommands(text: string): number {
  let ast: ReturnType<typeof parse>;
  try {
    ast = parse(text);
  } catch {
    return 1;
  }
  const n = ast.items.reduce((sum, it) => sum + 1 + it.rest.length, 0);
  const first = /^[^\s;&|()<>]+/.exec(text.trim())?.[0] ?? '';
  if (n === 1 && ast.items[0].first.cmds.length === 1 && META_COMMANDS.has(first)) return 0;
  return n;
}

/** 讀進度存檔並檢查型別：只留下存在的關卡、星數 1～3、指令數為非負整數（存檔可能被手動改壞）。 */
export function loadProgress(): Progress {
  const raw = load<unknown>('progress', null);
  const completed: Record<string, LevelResult> = {};
  const src = raw && typeof raw === 'object' ? (raw as { completed?: unknown }).completed : null;
  if (src && typeof src === 'object') {
    for (const [id, r] of Object.entries(src as Record<string, unknown>)) {
      if (!levelById(id) || !r || typeof r !== 'object') continue;
      const { stars, commands } = r as Record<string, unknown>;
      if (typeof stars !== 'number' || typeof commands !== 'number') continue;
      completed[id] = { stars: Math.min(3, Math.max(1, Math.trunc(stars) || 1)), commands: Math.max(0, Math.trunc(commands) || 0) };
    }
  }
  return { completed };
}

function crashResult(e: unknown): RunResult {
  const msg = e instanceof Error ? e.message : String(e);
  const text = bilingual(`（指令執行時出錯，已停止：${msg}）`, `Command stopped after an error: ${msg}`);
  return { lines: [{ text, kind: 'err' }], events: [], effects: {}, ok: false };
}

export interface TurnResult extends RunResult {
  newlyDone: number[];
  completed: boolean;
  /** 有用到 `!!`／`!$` 歷史展開時，展開後真正執行的指令 */
  expanded?: string;
}

export class Game {
  level!: Level;
  world!: World;
  events: GameEvent[] = [];
  history: string[] = [];
  /** 只記錄執行成功（exit code 0）的指令，供 typed() 家族檢查用 */
  okHistory: string[] = [];
  done: boolean[] = [];
  hintIndex = 0;
  commandCount = 0;
  /** 看過完整提示（第 2 層）：星數少 1 顆，也不算「無提示」 */
  usedHint = false;
  freeHints = 0;
  /** 已經給過方向提示（第 1 層）的子任務編號；再按一次提示才會給完整提示 */
  hintDirFor = -1;
  /** 最近一次提示是第幾層（0＝還沒看過） */
  lastHintLayer: 0 | 1 | 2 = 0;
  bonusPar = 0;
  completed = false;
  /** 自由沙盒模式（非 null 時無目標、不算星、不給幣、不覆寫冒險進度） */
  sandbox: SandboxId | null = null;
  revealDirs = new Set<string>();
  revealHidden = new Set<string>();
  known = new Set<string>();
  /** 還沒打完的多行指令（例如 for 還沒有 done），等下一行再一起執行 */
  pending: string[] = [];
  progress: Progress = loadProgress();

  constructor(levelId?: string) {
    const snap = load<Snapshot | null>('snapshot', null);
    const target = levelId ?? snap?.levelId ?? LEVELS[0].id;
    let restored = false;
    if (snap && snap.levelId === target && levelById(target)) {
      try {
        this.restore(snap);
        restored = true;
      } catch {
        // 存檔壞掉（被手動改過或版本不合）：直接重開這一關，不讓整個遊戲開不起來
      }
    }
    if (!restored) this.start(levelById(target) ?? LEVELS[0]);
  }

  start(level: Level): void {
    this.sandbox = null;
    this.level = level;
    this.world = level.setup();
    this.world.protect = buildLevelProtect(level, this.world);
    this.world.confirmDirRm = true;
    this.events = [];
    this.history = [];
    this.okHistory = [];
    this.done = level.objectives.map(() => false);
    this.hintIndex = 0;
    this.commandCount = 0;
    this.usedHint = false;
    this.freeHints = 0;
    this.hintDirFor = -1;
    this.lastHintLayer = 0;
    this.bonusPar = 0;
    this.completed = false;
    this.pending = [];
    this.revealDirs = new Set();
    this.revealHidden = new Set();
    this.known = new Set([this.world.cwd]);
    if (!level.fog) this.revealDirs.add('*');
    for (const d of level.reveal ?? []) {
      this.revealDirs.add(d);
      this.known.add(d);
    }
    for (const d of level.known ?? []) {
      this.known.add(d);
    }
    this.persist();
  }

  /** 啟動指定路線的自由沙盒練習（不覆寫原本的正式關卡存檔）。 */
  startSandbox(id: SandboxId): void {
    const lv = sandboxLevelFor(id);
    this.sandbox = id;
    this.level = lv;
    this.world = lv.setup();
    this.events = [];
    this.history = [];
    this.okHistory = [];
    this.done = [];
    this.hintIndex = 0;
    this.commandCount = 0;
    this.usedHint = false;
    this.freeHints = 0;
    this.hintDirFor = -1;
    this.lastHintLayer = 0;
    this.bonusPar = 0;
    this.completed = false;
    this.pending = [];
    this.revealDirs = new Set(['*']);
    this.revealHidden = new Set();
    this.known = new Set([this.world.cwd]);
  }

  private restore(s: Snapshot): void {
    this.level = levelById(s.levelId)!;
    this.world = {
      fs: Vfs.from(s.world.fs),
      cwd: s.world.cwd,
      git: s.world.git,
      sh: s.world.sh,
      user: s.world.user,
      userStack: s.world.userStack,
      procs: s.world.procs,
      aptUpdated: s.world.aptUpdated,
      pkgs: s.world.pkgs,
      remotes: s.world.remotes,
      sshHost: s.world.sshHost,
      protect: buildLevelProtect(this.level, this.level.setup()),
      confirmDirRm: true,
    };
    this.pending = [];
    this.events = s.events;
    this.history = s.history;
    this.okHistory = Array.isArray(s.okHistory) ? s.okHistory.filter((x): x is string => typeof x === 'string') : [...s.history];
    this.done = this.level.objectives.map((_, i) => s.done[i] ?? false);
    this.hintIndex = s.hintIndex;
    this.commandCount = s.commandCount;
    this.usedHint = s.usedHint ?? s.hintIndex > 0;
    this.hintDirFor = s.hintDirFor ?? -1;
    this.lastHintLayer = 0;
    this.freeHints = 0;
    this.bonusPar = 0;
    this.completed = false;
    this.revealDirs = new Set(s.reveal.dirs);
    this.revealHidden = new Set(s.reveal.hidden);
    this.known = new Set(s.reveal.known);
  }

  persist(): void {
    if (this.sandbox) return;
    const snap: Snapshot = {
      levelId: this.level.id,
      world: {
        fs: this.world.fs.toJSON(),
        cwd: this.world.cwd,
        git: this.world.git,
        sh: this.world.sh,
        user: this.world.user,
        userStack: this.world.userStack,
        procs: this.world.procs,
        aptUpdated: this.world.aptUpdated,
        pkgs: this.world.pkgs,
        remotes: this.world.remotes,
        sshHost: this.world.sshHost,
      },
      events: this.events.slice(-400),
      history: this.history.slice(-100),
      okHistory: this.okHistory.slice(-100),
      done: this.done,
      hintIndex: this.hintIndex,
      usedHint: this.usedHint,
      hintDirFor: this.hintDirFor,
      commandCount: this.commandCount,
      reveal: { dirs: [...this.revealDirs], hidden: [...this.revealHidden], known: [...this.known] },
    };
    save('snapshot', snap);
  }

  run(input: string): TurnResult {
    const answeringRm = !!this.world.pendingRm?.queue.length;
    if (answeringRm) {
      const res = this.safeRun(input);
      return { ...res, ...this.afterEvents(res.events) };
    }
    const continuing = this.pending.length > 0;
    // 歷史展開：`!!` 叫回上一條指令、`!$` 叫回上一條的最後一個參數（例如 `sudo !!`）
    const hx = expandHistory(input, this.history);
    if (hx.kind === 'error') {
      return { lines: [{ text: hx.message, kind: 'err' }], events: [], effects: {}, ok: false, newlyDone: [], completed: false };
    }
    const expanded = hx.kind === 'ok' ? hx.text : undefined;
    if (expanded !== undefined) input = expanded;
    const text = continuing ? [...this.pending, input].join('\n') : input.trim();
    this.world.history = [...this.history];
    const res = this.safeRun(text);
    if (res.incomplete) {
      this.pending.push(continuing ? input : input.trim());
      return { ...res, newlyDone: [], completed: false, expanded };
    }
    this.pending = [];
    const full = text.trim();
    if (full) {
      this.history.push(full);
      if (res.ok) this.okHistory.push(full);
      this.commandCount += countCommands(full);
    }
    return { ...res, ...this.afterEvents(res.events), expanded };
  }

  /** 執行一行指令；模擬器內部出錯時印成錯誤訊息，不讓畫面卡住沒反應。 */
  private safeRun(text: string): RunResult {
    try {
      return runLine(this.world, text);
    } catch (e) {
      return crashResult(e);
    }
  }

  /** Ctrl+C：放棄還沒打完的多行指令（或 rm -i 確認），回傳原本有沒有東西 */
  cancelPending(): boolean {
    const had = this.pending.length > 0 || !!this.world.pendingRm?.queue.length;
    this.pending = [];
    this.world.pendingRm = undefined;
    return had;
  }

  /** 遊戲內建編輯器存檔。 */
  applyEdit(path: string, content: string): TurnResult {
    try {
      this.world.fs.write(path, content);
    } catch (e) {
      return { ...crashResult(e), newlyDone: [], completed: false };
    }
    const events: GameEvent[] = [{ type: 'write', path, append: false }];
    return { lines: [], events, effects: {}, ok: true, ...this.afterEvents(events) };
  }

  /** 終端機內嵌 Vim 存檔或離開時呼叫：寫入 VFS（若有存檔）並記錄 vim 事件觸發過關判定。 */
  applyVim(path: string, res: { saved: boolean; forcedQuit: boolean; content: string; actions: string[] }): TurnResult {
    const events: GameEvent[] = [];
    if (res.saved) {
      try {
        this.world.fs.write(path, res.content);
      } catch (e) {
        return { ...crashResult(e), newlyDone: [], completed: false };
      }
      events.push({ type: 'write', path, append: false });
    }
    events.push({ type: 'vim', path, saved: res.saved, forcedQuit: res.forcedQuit, actions: res.actions });
    return { lines: [], events, effects: {}, ok: true, ...this.afterEvents(events) };
  }

  private afterEvents(events: GameEvent[]): { newlyDone: number[]; completed: boolean } {
    this.events.push(...events);
    this.applyReveal(events);
    const before = [...this.done];
    this.evaluate();
    const newlyDone = this.done.flatMap((d, i) => (d && !before[i] ? [i] : []));
    let completed = false;
    if (!this.completed && this.allDone()) {
      this.completed = true;
      completed = true;
      this.recordCompletion();
    }
    this.persist();
    return { newlyDone, completed };
  }

  evaluate(): void {
    const state = { world: this.world, events: this.events, history: this.history, okHistory: this.okHistory };
    this.level.objectives.forEach((o, i) => {
      const ok = o.check(state);
      if (o.live) this.done[i] = ok;
      else if (ok) this.done[i] = true;
    });
  }

  allDone(): boolean {
    if (this.sandbox || !this.level.objectives.length) return false;
    return this.done.every(Boolean);
  }

  /** 目前要做的目標（第一個還沒完成的）。 */
  currentObjective(): number {
    const i = this.done.findIndex((d) => !d);
    return i;
  }

  /**
   * 畫面上子任務的打勾狀態。狀態型目標（live）要等前面的目標都完成才顯示為達成，
   * 避免像「回到小屋」這種開場就成立的狀態，一下指令就自動打勾。過關判定仍然只看 done。
   */
  shownDone(): boolean[] {
    return this.level.objectives.map((o, i) => this.done[i] && (!o.live || this.done.slice(0, i).every(Boolean)));
  }

  /** 下一次按「提示」會拿到第幾層：1＝方向（不扣星）、2＝完整提示。 */
  nextHintLayer(): 1 | 2 {
    const state = { world: this.world, events: this.events, history: this.history, okHistory: this.okHistory };
    if (this.level.stuckHint?.(state) || defaultStuckHint(this.level, this.world)) return 1;
    const cur = this.currentObjective();
    if (cur < 0) return 1;
    return this.hintDirFor === cur ? 2 : 1;
  }

  /**
   * 分層提示：同一個子任務第 1 次只給方向（線索＋可以翻的 tldr，不扣星），
   * 第 2 次起才給關卡原本的完整提示（看過這關少 1 顆星；澄澈思路藥水可以抵一次）。
   * 玩家走進無法挽回的狀態時，優先給「重新開始」的補救提示（不扣星）。
   */
  nextHint(): string {
    const stuck =
      this.level.stuckHint?.({ world: this.world, events: this.events, history: this.history, okHistory: this.okHistory }) ??
      defaultStuckHint(this.level, this.world);
    if (stuck) {
      this.lastHintLayer = 1;
      return rescueHint(this.level, stuck);
    }
    const cur = this.currentObjective();
    if (cur < 0) {
      this.lastHintLayer = 1;
      return fullHint(this.level, -1);
    }
    if (this.hintDirFor !== cur) {
      this.hintDirFor = cur;
      this.lastHintLayer = 1;
      this.persist();
      return directionHint(this.level, cur, { usedFull: this.usedHint, free: this.freeHints > 0 });
    }
    if (this.freeHints > 0) this.freeHints--;
    else this.usedHint = true;
    const hints = this.level.hints;
    // 優先給目前目標對應的提示，再按就往後給更多
    const idx = Math.max(Math.min(this.hintIndex, hints.length - 1), Math.min(cur, hints.length - 1));
    this.hintIndex = idx + 1;
    this.lastHintLayer = 2;
    this.persist();
    return fullHint(this.level, idx);
  }

  /** 星數：指令數在目標內 3 星、兩倍內 2 星，其餘 1 星；看過完整提示再少 1 星（最低 1 星）。 */
  stars(): number {
    const par = this.level.par + this.bonusPar;
    let s = this.commandCount <= par ? 3 : this.commandCount <= par * 2 ? 2 : 1;
    if (this.usedHint) s = Math.max(1, s - 1);
    return s;
  }

  private recordCompletion(): void {
    const prev = this.progress.completed[this.level.id];
    const result = { stars: this.stars(), commands: this.commandCount };
    if (!prev || result.stars > prev.stars || (result.stars === prev.stars && result.commands < prev.commands)) {
      this.progress.completed[this.level.id] = result;
    }
    save('progress', this.progress);
  }

  private applyReveal(events: GameEvent[]): void {
    for (const e of events) {
      switch (e.type) {
        case 'ls':
          this.revealDirs.add(e.path);
          if (e.all) this.revealHidden.add(e.path);
          break;
        case 'tree':
          for (const d of this.world.fs.dirs) if (isInside(d, e.path)) this.revealDirs.add(d);
          break;
        case 'cd':
        case 'read':
        case 'write':
        case 'touch':
        case 'mkdir':
        case 'edit':
          this.known.add(e.path);
          break;
        case 'mv':
        case 'cp':
          this.known.add(e.to);
          break;
        default:
          break;
      }
    }
    this.known.add(this.world.cwd);
  }

  isRevealed(dir: string): boolean {
    return this.revealDirs.has('*') || this.revealDirs.has(dir);
  }

  showsHidden(dir: string): boolean {
    return this.revealDirs.has('*') || this.revealHidden.has(dir);
  }

  isKnown(path: string): boolean {
    if (path === HOME || path === '/' || path === '/opt/staracademy' || path === '/srv/whitetower' || path === '/mnt/echomine') return true;
    for (const k of this.known) if (isInside(k, path)) return true;
    return false;
  }

  /** 依這條路線完成的章節數決定稱號。 */
  titleFor(track: TrackId): string {
    const t = TRACKS.find((x) => x.id === track)!;
    let n = 0;
    for (const s of STAGES.filter((x) => x.track === track)) {
      const levels = levelsOfStage(s.id);
      if (levels.length && levels.every((l) => this.progress.completed[l.id])) n++;
      else break;
    }
    return t.titles[Math.min(n, t.titles.length - 1)];
  }

  trackProgress(track: TrackId): { done: number; total: number; stars: number } {
    const levels = levelsOfTrack(track);
    let done = 0;
    let stars = 0;
    for (const l of levels) {
      const r = this.progress.completed[l.id];
      if (r) {
        done++;
        stars += r.stars;
      }
    }
    return { done, total: levels.length, stars };
  }

  /** 這條路線第一個還沒過的關卡。 */
  nextInTrack(track: TrackId): Level | undefined {
    const levels = levelsOfTrack(track);
    return levels.find((l) => !this.progress.completed[l.id]) ?? levels[0];
  }
}

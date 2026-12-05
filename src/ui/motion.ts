/**
 * UI 動畫回饋：用「阻尼彈簧」模擬真實物理（有質量、有慣性、會稍微回彈）。
 *
 * - 每個元素的每個通道（scale／x／y／rotate／opacity）各有一條彈簧，**保留速度**：
 *   動畫做到一半換目標（例如按鈕按下去馬上放開），會順著原本的速度自然反轉，不會跳。
 * - 只寫 CSS 個別屬性 `scale`／`translate`／`rotate`，不碰既有的 `transform`，
 *   所以不會跟懸停、`:active` 或 CSS 動畫互相覆蓋。
 * - 使用者系統設定「減少動態效果」時直接跳到終點，不做動畫。
 */

export interface SpringConfig {
  /** 彈性係數：越大越快、越「硬」 */
  stiffness: number;
  /** 阻尼：越小越會回彈晃動；臨界阻尼 = 2·√(stiffness·mass) */
  damping: number;
  mass?: number;
}

/** 常用手感 */
export const SPRINGS = {
  /** 按下：快、幾乎不回彈 */
  press: { stiffness: 1100, damping: 42 },
  /** 放開：彈回原尺寸並稍微超過一點 */
  release: { stiffness: 560, damping: 15 },
  /** 對話框彈入：明顯但不誇張的回彈 */
  enter: { stiffness: 340, damping: 21 },
  /** 離開：過阻尼、乾淨俐落 */
  exit: { stiffness: 620, damping: 52 },
  /** 搖晃：低阻尼，來回幾下 */
  shake: { stiffness: 900, damping: 11 },
} satisfies Record<string, SpringConfig>;

const REST_DELTA = 0.001;
const REST_SPEED = 0.01;
const SUBSTEP = 1 / 240;

/** 單步積分（半隱式歐拉，數值穩定）。純函式，給測試用。 */
export function stepSpring(x: number, v: number, target: number, cfg: SpringConfig, dt: number): [number, number] {
  const m = cfg.mass ?? 1;
  const a = (-cfg.stiffness * (x - target) - cfg.damping * v) / m;
  const nv = v + a * dt;
  return [x + nv * dt, nv];
}

/** 推進 dt 秒（切成固定小步），回傳新的位置、速度、是否已停下。 */
export function advanceSpring(x: number, v: number, target: number, cfg: SpringConfig, dt: number): { x: number; v: number; done: boolean } {
  let left = Math.min(dt, 1 / 20); // 分頁在背景回來時不要一次跳太遠
  while (left > 1e-9) {
    const h = Math.min(SUBSTEP, left);
    [x, v] = stepSpring(x, v, target, cfg, h);
    left -= h;
  }
  const done = Math.abs(x - target) < REST_DELTA && Math.abs(v) < REST_SPEED;
  return done ? { x: target, v: 0, done } : { x, v, done };
}

export type Channel = 'scale' | 'x' | 'y' | 'rotate' | 'opacity';
type Pose = Partial<Record<Channel, number>>;

const REST: Record<Channel, number> = { scale: 1, x: 0, y: 0, rotate: 0, opacity: 1 };

interface Track {
  x: number;
  v: number;
  target: number;
  cfg: SpringConfig;
  done: boolean;
}

interface ElState {
  tracks: Partial<Record<Channel, Track>>;
  waiters: Array<() => void>;
}

const states = new Map<HTMLElement, ElState>();
let raf = 0;
let last = 0;

export function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function value(st: ElState, ch: Channel): number {
  return st.tracks[ch]?.x ?? REST[ch];
}

function paint(node: HTMLElement, st: ElState): void {
  const s = node.style;
  if (st.tracks.scale) s.scale = `${value(st, 'scale')}`;
  if (st.tracks.x || st.tracks.y) s.translate = `${value(st, 'x').toFixed(2)}px ${value(st, 'y').toFixed(2)}px`;
  if (st.tracks.rotate) s.rotate = `${value(st, 'rotate').toFixed(3)}deg`;
  if (st.tracks.opacity) s.opacity = `${Math.min(1, Math.max(0, value(st, 'opacity')))}`;
}

/** 動畫結束且回到靜止姿勢的通道，把 inline style 清掉，交還給 CSS。 */
function clearAtRest(node: HTMLElement, st: ElState): void {
  const atRest = (ch: Channel) => !st.tracks[ch] || st.tracks[ch]!.x === REST[ch];
  const s = node.style;
  if (atRest('scale')) s.scale = '';
  if (atRest('x') && atRest('y')) s.translate = '';
  if (atRest('rotate')) s.rotate = '';
  if (atRest('opacity')) s.opacity = '';
}

function tick(now: number): void {
  const dt = last ? (now - last) / 1000 : 1 / 60;
  last = now;
  for (const [node, st] of states) {
    let busy = false;
    for (const tr of Object.values(st.tracks)) {
      if (!tr || tr.done) continue;
      const r = advanceSpring(tr.x, tr.v, tr.target, tr.cfg, dt);
      tr.x = r.x;
      tr.v = r.v;
      tr.done = r.done;
      if (!r.done) busy = true;
    }
    paint(node, st);
    if (!busy || !node.isConnected) {
      if (node.isConnected) clearAtRest(node, st);
      states.delete(node);
      st.waiters.splice(0).forEach((f) => f());
    }
  }
  if (states.size) raf = requestAnimationFrame(tick);
  else {
    raf = 0;
    last = 0;
  }
}

/**
 * 讓元素用彈簧動到 `to` 姿勢。`from` 有給就先瞬間跳到那裡（例如彈入前先縮小、透明）。
 * `velocity` 可以給初速度（例如搖晃：給 x 一個衝量）。回傳在停下時 resolve 的 Promise。
 */
export function animate(node: HTMLElement, to: Pose, cfg: SpringConfig, opts: { from?: Pose; velocity?: Pose } = {}): Promise<void> {
  if (prefersReducedMotion() || typeof requestAnimationFrame !== 'function') {
    const st: ElState = { tracks: {}, waiters: [] };
    for (const ch of Object.keys(to) as Channel[]) st.tracks[ch] = { x: to[ch]!, v: 0, target: to[ch]!, cfg, done: true };
    paint(node, st);
    clearAtRest(node, st);
    states.delete(node);
    return Promise.resolve();
  }
  let st = states.get(node);
  if (!st) {
    st = { tracks: {}, waiters: [] };
    states.set(node, st);
  }
  const channels = new Set<Channel>([...(Object.keys(to) as Channel[]), ...(Object.keys(opts.velocity ?? {}) as Channel[])]);
  for (const ch of channels) {
    const prev = st.tracks[ch];
    const x = opts.from?.[ch] ?? prev?.x ?? currentOf(node, ch);
    const v = (prev?.v ?? 0) + (opts.velocity?.[ch] ?? 0);
    st.tracks[ch] = { x, v, target: to[ch] ?? prev?.target ?? REST[ch], cfg, done: false };
  }
  paint(node, st);
  if (!raf) raf = requestAnimationFrame(tick);
  return new Promise((resolve) => st!.waiters.push(resolve));
}

/** 沒有進行中的彈簧時，從 inline style 讀目前值（例如上一段停在縮小狀態）。 */
function currentOf(node: HTMLElement, ch: Channel): number {
  const s = node.style;
  if (ch === 'scale') return parseFloat(s.scale) || 1;
  if (ch === 'rotate') return parseFloat(s.rotate) || 0;
  if (ch === 'opacity') return s.opacity === '' ? 1 : parseFloat(s.opacity);
  const [tx, ty] = (s.translate || '0px 0px').split(/\s+/).map((p) => parseFloat(p) || 0);
  return ch === 'x' ? tx : ty ?? 0;
}

/** 停掉元素的動畫並清掉 inline style。 */
export function stop(node: HTMLElement): void {
  const st = states.get(node);
  states.delete(node);
  node.style.scale = node.style.translate = node.style.rotate = node.style.opacity = '';
  st?.waiters.splice(0).forEach((f) => f());
}

/* ───── 常用效果 ───── */

/** 對話框、卡片彈入：從稍微小一點、低一點、透明，彈到原位。 */
export function popIn(node: HTMLElement, from: Pose = { scale: 0.9, y: 22, opacity: 0 }): Promise<void> {
  node.style.animation = 'none'; // 交給彈簧，關掉原本的 CSS 進場動畫
  return animate(node, { scale: 1, y: 0, opacity: 1 }, SPRINGS.enter, { from });
}

/** 離開：縮小、下沉、淡出（過阻尼，不回彈）。 */
export function popOut(node: HTMLElement, to: Pose = { scale: 0.94, y: 14, opacity: 0 }): Promise<void> {
  return animate(node, to, SPRINGS.exit);
}

/** 左右搖一下（給 x 一個衝量，讓彈簧自己晃回來）：表示「不行」或「出錯」。 */
export function shake(node: HTMLElement, strength = 1): Promise<void> {
  return animate(node, { x: 0 }, SPRINGS.shake, { velocity: { x: 420 * strength } });
}

/** 輕輕彈一下（放大再回來）：表示「好了」「收到」。 */
export function bump(node: HTMLElement, strength = 1): Promise<void> {
  return animate(node, { scale: 1 }, SPRINGS.release, { velocity: { scale: 2.2 * strength } });
}

/* ───── 按鈕按壓回饋 ───── */

const PRESSABLE = 'button, .btn, [role="button"], [role="tab"], summary, .level-card';

function pressTarget(t: EventTarget | null): HTMLElement | null {
  const node = (t as Element | null)?.closest?.(PRESSABLE) as HTMLElement | null;
  if (!node || node.matches(':disabled, [aria-disabled="true"], [data-no-press]')) return null;
  if (node.closest('[data-no-press], .vim-view')) return null;
  return node;
}

/** 越大的元素縮得越少：按下去大約凹 3～4px，小按鈕最多縮 9%。 */
export function pressScale(width: number, height: number): number {
  const size = Math.max(width, height, 1);
  return 1 - Math.min(0.09, 7 / size);
}

function press(node: HTMLElement): void {
  const r = node.getBoundingClientRect();
  animate(node, { scale: pressScale(r.width, r.height) }, SPRINGS.press);
}

function release(node: HTMLElement): void {
  animate(node, { scale: 1 }, SPRINGS.release);
}

/**
 * 在 root 底下的所有按鈕裝上按壓回饋（事件委派，之後新增的按鈕也有）。
 * 滑鼠／觸控：按下縮小、放開彈回；鍵盤 Enter／Space 也一樣。
 */
export function installPressFeedback(root: HTMLElement): void {
  let held: HTMLElement | null = null;
  const up = () => {
    if (held) release(held);
    held = null;
  };
  root.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    const node = pressTarget(e.target);
    if (!node) return;
    held = node;
    press(node);
  });
  window.addEventListener('pointerup', up);
  window.addEventListener('pointercancel', up);
  root.addEventListener('pointerleave', up);
  // 拖曳時（例如分頁標籤拖去停靠）不要一直維持按下的樣子
  root.addEventListener('dragstart', up);

  let keyHeld: HTMLElement | null = null;
  root.addEventListener('keydown', (e) => {
    if (e.repeat || (e.key !== 'Enter' && e.key !== ' ')) return;
    const node = pressTarget(e.target);
    if (!node || node !== e.target) return;
    keyHeld = node;
    press(node);
  });
  root.addEventListener('keyup', (e) => {
    if (keyHeld && (e.key === 'Enter' || e.key === ' ')) {
      release(keyHeld);
      keyHeld = null;
    }
  });
  // Enter 觸發的動作可能把焦點帶走（keyup 送到別處），保險起見也在 blur 時彈回
  root.addEventListener('focusout', (e) => {
    if (keyHeld && e.target === keyHeld) {
      release(keyHeld);
      keyHeld = null;
    }
  });
}

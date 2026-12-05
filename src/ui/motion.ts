/**
 * UI 動畫回饋：動作全部由 CSS 動畫畫出來（見 styles.css「動畫回饋」段的 @keyframes `mo-*`），
 * 這裡只負責加減 class、設定起訖姿勢的 CSS 變數、等動畫結束。
 *
 * - 彈簧手感用 CSS `linear()` 緩動曲線表現（由原本的阻尼彈簧參數取樣而來），會稍微回彈。
 * - 只動 CSS 個別屬性 `scale`／`translate`／`opacity`，不影響版面，旁邊的元素不會被推開。
 * - 「減少動態效果」由 CSS 的 `prefers-reduced-motion` 處理（動畫時間縮成 0）。
 */

/** 起訖姿勢：scale 倍率、x／y 位移（px）、opacity */
export interface Pose {
  scale?: number;
  x?: number;
  y?: number;
  opacity?: number;
}

export const MO_CLASSES = ['mo-in', 'mo-out', 'mo-shake'] as const;
type MoClass = (typeof MO_CLASSES)[number];

/** 會有按壓回饋的元素；分頁不縮放（切分頁時分頁列完全不動） */
export const PRESSABLE = 'button, .btn, [role="button"], summary, .level-card';
export const NO_PRESS = '[role="tab"], .tab, .dt-tab, .li-tab, .track-tab, :disabled, [aria-disabled="true"], [data-no-press], [data-no-press] *, .vim-view *';

function poseVars(node: HTMLElement, pose: Pose | undefined): void {
  const s = node.style;
  for (const k of ['--mo-s', '--mo-x', '--mo-y', '--mo-o']) s.removeProperty(k);
  if (!pose) return;
  if (pose.scale !== undefined) s.setProperty('--mo-s', String(pose.scale));
  if (pose.x !== undefined) s.setProperty('--mo-x', `${pose.x}px`);
  if (pose.y !== undefined) s.setProperty('--mo-y', `${pose.y}px`);
  if (pose.opacity !== undefined) s.setProperty('--mo-o', String(pose.opacity));
}

/** 重新播放一段 CSS 動畫（class 名稱＝@keyframes 名稱），播完 resolve。keep：播完保留最後一格（離場用）。 */
function play(node: HTMLElement, cls: MoClass, keep = false): Promise<void> {
  node.classList.remove(...MO_CLASSES);
  void node.offsetWidth; // 讓同一個 class 可以重播
  node.classList.add(cls);
  return new Promise((resolve) => {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      node.removeEventListener('animationend', onEnd);
      if (!keep && node.classList.contains(cls)) {
        node.classList.remove(cls);
        poseVars(node, undefined);
        if (cls === 'mo-in') node.classList.add('mo-idle');
      }
      resolve();
    };
    const onEnd = (e: AnimationEvent) => {
      if (e.target === node && e.animationName === cls) finish();
    };
    node.addEventListener('animationend', onEnd);
    window.setTimeout(finish, 900); // 保險：分頁在背景、元素被移除時 animationend 不會來
  });
}

/** 對話框、卡片彈入：從 from（預設稍小、偏下、透明）彈到原位。 */
export function popIn(node: HTMLElement, from?: Pose): Promise<void> {
  poseVars(node, from);
  return play(node, 'mo-in');
}

/** 離開：縮小、下沉、淡出到 to，停在最後一格（之後由呼叫端移除元素）。 */
export function popOut(node: HTMLElement, to?: Pose): Promise<void> {
  poseVars(node, to);
  return play(node, 'mo-out', true);
}

/** 左右搖一下：表示「不行」或「出錯」。strength 1 約搖 11px。 */
export function shake(node: HTMLElement, strength = 1): Promise<void> {
  poseVars(node, undefined);
  node.style.setProperty('--mo-shake', String(strength));
  return play(node, 'mo-shake');
}

/* ───── 按鈕按壓回饋 ───── */

function pressTarget(t: EventTarget | null): HTMLElement | null {
  const node = (t as Element | null)?.closest?.(PRESSABLE) as HTMLElement | null;
  if (!node || node.matches(NO_PRESS)) return null;
  return node;
}

function press(node: HTMLElement): void {
  node.classList.remove('mo-release');
  node.classList.add('mo-press');
}

function release(node: HTMLElement): void {
  if (!node.classList.contains('mo-press')) return;
  node.classList.remove('mo-press');
  void node.offsetWidth;
  node.classList.add('mo-release');
  const end = (e: AnimationEvent) => {
    if (e.target !== node || e.animationName !== 'mo-release') return;
    node.classList.remove('mo-release');
    node.removeEventListener('animationend', end);
  };
  node.addEventListener('animationend', end);
}

/**
 * 在 root 底下的所有按鈕裝上按壓回饋（事件委派，之後新增的按鈕也有）。
 * 滑鼠／觸控：按下縮小、放開彈回；鍵盤 Enter／Space 也一樣。縮多少由 CSS 變數 --press-scale 決定。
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
  const keyUp = () => {
    if (keyHeld) release(keyHeld);
    keyHeld = null;
  };
  root.addEventListener('keydown', (e) => {
    if (e.repeat || (e.key !== 'Enter' && e.key !== ' ')) return;
    const node = pressTarget(e.target);
    if (!node || node !== e.target) return;
    keyHeld = node;
    press(node);
  });
  root.addEventListener('keyup', (e) => {
    if (e.key === 'Enter' || e.key === ' ') keyUp();
  });
  // Enter 觸發的動作可能把焦點帶走（keyup 送到別處），保險起見也在 blur 時彈回
  root.addEventListener('focusout', (e) => {
    if (keyHeld && e.target === keyHeld) keyUp();
  });
}

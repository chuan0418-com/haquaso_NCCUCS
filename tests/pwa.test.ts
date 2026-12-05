/** PWA 自動更新時機：在背景或閒置夠久才重新載入，有打到一半的內容就等 */
import { describe, expect, it } from 'vitest';
import { canAutoUpdate, IDLE_UPDATE_MS } from '../src/pwa';

describe('canAutoUpdate', () => {
  it('分頁在背景時立刻更新', () => {
    expect(canAutoUpdate({ hidden: true, idleMs: 0, unsaved: false })).toBe(true);
  });
  it('前景且剛操作過時先不更新', () => {
    expect(canAutoUpdate({ hidden: false, idleMs: 1000, unsaved: false })).toBe(false);
  });
  it('前景閒置夠久就更新', () => {
    expect(canAutoUpdate({ hidden: false, idleMs: IDLE_UPDATE_MS, unsaved: false })).toBe(true);
  });
  it('有打到一半的內容（編輯器開著、輸入框有字）時，背景或閒置都不更新', () => {
    expect(canAutoUpdate({ hidden: true, idleMs: IDLE_UPDATE_MS * 10, unsaved: true })).toBe(false);
  });
});

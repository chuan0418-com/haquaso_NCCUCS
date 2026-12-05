import { describe, expect, it } from 'vitest';
import { SPRINGS, advanceSpring, pressScale, type SpringConfig } from '../src/ui/motion';

/** 從 from 模擬到停下，回傳過程中的最大值、最小值與花了幾秒 */
function run(from: number, to: number, cfg: SpringConfig, v0 = 0) {
  let x = from;
  let v = v0;
  let max = x;
  let min = x;
  let t = 0;
  for (; t < 5; t += 1 / 60) {
    const r = advanceSpring(x, v, to, cfg, 1 / 60);
    x = r.x;
    v = r.v;
    max = Math.max(max, x);
    min = Math.min(min, x);
    if (r.done) break;
  }
  return { x, max, min, t };
}

describe('彈簧物理', () => {
  it('每種手感都會在 1.5 秒內停在目標', () => {
    for (const cfg of Object.values(SPRINGS)) {
      const r = run(0, 1, cfg);
      expect(r.x).toBe(1);
      expect(r.t).toBeLessThan(1.5);
    }
  });

  it('放開按鈕會稍微彈過頭（自然回彈），但不誇張', () => {
    const r = run(0.92, 1, SPRINGS.release);
    expect(r.max).toBeGreaterThan(1.005);
    expect(r.max).toBeLessThan(1.06);
  });

  it('離場是過阻尼：不會超過終點', () => {
    const r = run(1, 0, SPRINGS.exit);
    expect(r.min).toBeGreaterThanOrEqual(-1e-6);
  });

  it('搖晃：只給初速度，會左右來回後回到原位', () => {
    const r = run(0, 0, SPRINGS.shake, 420);
    expect(r.max).toBeGreaterThan(5);
    expect(r.min).toBeLessThan(-1);
    expect(r.x).toBe(0);
  });

  it('保留速度：往下壓到一半放開，會先繼續往下一點再彈回', () => {
    let x = 1;
    let v = 0;
    for (let i = 0; i < 2; i++) ({ x, v } = advanceSpring(x, v, 0.9, SPRINGS.press, 1 / 60));
    const mid = x;
    ({ x } = advanceSpring(x, v, 1, SPRINGS.release, 1 / 240));
    expect(x).toBeLessThan(mid);
  });

  it('分頁從背景回來（dt 很大）也不會爆掉', () => {
    const r = advanceSpring(0, 0, 1, SPRINGS.shake, 10);
    expect(Number.isFinite(r.x)).toBe(true);
    expect(Math.abs(r.x)).toBeLessThan(3);
  });

  it('越大的元素按下去縮得越少', () => {
    expect(pressScale(140, 40)).toBeCloseTo(0.95);
    expect(pressScale(20, 20)).toBeCloseTo(0.91);
    expect(pressScale(400, 120)).toBeGreaterThan(0.98);
  });
});

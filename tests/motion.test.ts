import { describe, expect, it } from 'vitest';
import { MO_CLASSES, NO_PRESS } from '../src/ui/motion';
// @ts-expect-error 專案沒裝 @types/node；vitest 在 Node 裡跑，可以直接讀檔（CSS 用 ?raw 匯入會被 vitest 清空）
import { readFileSync } from 'node:fs';

const read = (rel: string): string => readFileSync(new URL(rel, import.meta.url), 'utf8');
const css = read('../src/styles.css');
const motionSrc = read('../src/ui/motion.ts');

describe('動畫回饋改用 CSS 動畫', () => {
  it('每個 JS 會加上的 class 都有同名的 @keyframes 與套用規則', () => {
    for (const name of [...MO_CLASSES, 'mo-press', 'mo-release']) {
      expect(css).toContain(`@keyframes ${name} `);
      expect(css).toMatch(new RegExp(`\\.${name}\\.${name}\\s*\\{[^}]*animation:\\s*${name}\\b`));
    }
  });

  it('彈簧手感用 linear() 緩動曲線，放開時會稍微回彈超過原尺寸', () => {
    const m = css.match(/--mo-spring-release:\s*linear\(([^)]*)\)/);
    expect(m).not.toBeNull();
    const pts = m![1].split(',').map(Number);
    expect(pts[0]).toBe(0);
    expect(pts.at(-1)).toBe(1);
    expect(Math.max(...pts)).toBeGreaterThan(1.05);
  });

  it('分頁不做按壓縮放（切分頁時分頁列不動）', () => {
    for (const sel of ['[role="tab"]', '.dt-tab', '.li-tab', '.track-tab']) expect(NO_PRESS).toContain(sel);
  });

  it('減少動態效果時動畫時間縮成 0', () => {
    expect(css).toMatch(/prefers-reduced-motion: reduce\)\s*\{\s*\*,[\s\S]*?animation-duration:\s*0\.01ms !important/);
  });

  it('motion.ts 不再自己跑 requestAnimationFrame', () => {
    expect(motionSrc).not.toContain('requestAnimationFrame');
  });
});

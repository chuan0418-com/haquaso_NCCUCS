/** rich() Markdown 轉換測試：確保粗體內含行內程式碼不會漏出原始 **，且全 58 關劇情渲染後皆無殘留 **。 */
import { describe, expect, it } from 'vitest';
import { LEVELS } from '../src/game/levels';
import { rich } from '../src/ui/dom';

describe('rich() Markdown 轉換', () => {
  it('支援粗體包住行內程式碼（**定位術 `pwd`** 與 **`root`**）', () => {
    expect(rich('**定位術 `pwd`**')).toBe('<strong>定位術 <code>pwd</code></strong>');
    expect(rich('最高管理者 **`root`**')).toBe('最高管理者 <strong><code>root</code></strong>');
    expect(rich('指數運算子 `2 ** 3`')).toBe('指數運算子 <code>2 ** 3</code>');
  });

  it('全 58 關劇情、outro 與提示渲染後，程式碼區塊外不得殘留 **', () => {
    const leaks: string[] = [];
    for (const lv of LEVELS) {
      const texts = [...lv.story.map((s) => s.text), lv.outro, ...lv.hints];
      for (const t of texts) {
        const html = rich(t).replace(/<code>[\s\S]*?<\/code>/g, '');
        if (html.includes('**')) leaks.push(`${lv.id}: ${t}`);
      }
    }
    expect(leaks).toEqual([]);
  });
});

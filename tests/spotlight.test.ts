/** 聚光燈（序章與關卡導覽共用）：洞的位置計算。 */
import { describe, expect, it } from 'vitest';
import { clipBox, spotBox } from '../src/ui/spotlight';

describe('聚光燈的洞', () => {
  it('沒有目標：縮成畫面中央一點（整片暗）', () => {
    expect(spotBox(null, 400, 800)).toEqual({ top: 400, left: 200, width: 0, height: 0 });
  });
  it('目標外擴 8px', () => {
    expect(spotBox({ top: 100, left: 50, width: 200, height: 40 }, 1440, 900)).toEqual({ top: 92, left: 42, width: 216, height: 56 });
  });
  it('比畫面大的目標裁進畫面內（留 4px）', () => {
    expect(spotBox({ top: 300, left: 0, width: 390, height: 2000 }, 390, 844)).toEqual({ top: 292, left: 4, width: 382, height: 548 });
  });
  it('目標沒有大小（被收起的分頁）：當作沒有目標', () => {
    expect(spotBox({ top: 0, left: 0, width: 0, height: 0 }, 390, 844)).toEqual({ top: 422, left: 195, width: 0, height: 0 });
  });
  it('目標完全捲出畫面時洞大小為 0，不會變成負值', () => {
    const b = spotBox({ top: -500, left: 10, width: 100, height: 40 }, 390, 844);
    expect(b.width).toBeGreaterThanOrEqual(0);
    expect(b.height).toBe(0);
  });
});

describe('裁進捲動容器', () => {
  it('比面板長的目標只留面板看得到的那段', () => {
    expect(clipBox({ top: 100, left: 10, width: 300, height: 1200 }, [{ top: 120, left: 0, width: 390, height: 280 }])).toEqual({ top: 120, left: 10, width: 300, height: 280 });
  });
  it('多層容器取交集', () => {
    const b = clipBox({ top: 0, left: 0, width: 500, height: 500 }, [{ top: 50, left: 0, width: 500, height: 300 }, { top: 0, left: 100, width: 200, height: 500 }]);
    expect(b).toEqual({ top: 50, left: 100, width: 200, height: 300 });
  });
  it('完全被捲走時大小為 0', () => {
    expect(clipBox({ top: 900, left: 0, width: 100, height: 50 }, [{ top: 0, left: 0, width: 390, height: 844 }])).toMatchObject({ width: 0, height: 0 });
  });
});

import { afterEach, describe, expect, it, vi } from 'vitest';
import { installImageSkeletons, skeleton, skeletonHtml } from '../src/ui/skeleton';

/** 專案沒有 jsdom：用最小的假 document 模擬 createElement。 */
function fakeDocument() {
  const created: Array<{ className: string; innerHTML: string; attrs: Record<string, string>; setAttribute(k: string, v: string): void }> = [];
  const doc = {
    createElement() {
      const node = {
        className: '',
        innerHTML: '',
        attrs: {} as Record<string, string>,
        setAttribute(k: string, v: string) {
          node.attrs[k] = v;
        },
      };
      created.push(node);
      return node;
    },
  };
  return { doc, created };
}

const count = (html: string, cls: string): number =>
  [...html.matchAll(/class="([^"]*)"/g)].filter((m) => m[1].split(' ').includes(cls)).length;

afterEach(() => vi.unstubAllGlobals());

describe('skeleton 載入中骨架', () => {
  it('外框標示 aria-busy、role=status，骨架本身對螢幕閱讀器隱藏', () => {
    vi.stubGlobal('document', fakeDocument().doc);
    const node = skeleton({ kind: 'table', rows: 3, cols: 4, label: '讀取中', className: 'extra' }) as unknown as {
      className: string;
      innerHTML: string;
      attrs: Record<string, string>;
    };
    expect(node.attrs['aria-busy']).toBe('true');
    expect(node.attrs.role).toBe('status');
    expect(node.className).toBe('skeleton skel-table-wrap extra');
    expect(node.innerHTML).toContain('<span class="sr-only">讀取中</span>');
    expect(node.innerHTML).toContain('class="skel-body" aria-hidden="true"');
  });

  it('狀態文字會跳脫 HTML', () => {
    vi.stubGlobal('document', fakeDocument().doc);
    const node = skeleton({ label: '<img src=x onerror=alert(1)>' }) as unknown as { innerHTML: string };
    expect(node.innerHTML).not.toContain('<img');
    expect(node.innerHTML).toContain('&lt;img src=x onerror=alert(1)&gt;');
  });

  it('表格：表頭加 rows 列，每列 cols 格', () => {
    const html = skeletonHtml('table', 3, 5);
    expect(count(html, 'skel-row')).toBe(4);
    expect(count(html, 'skel-head')).toBe(1);
    expect(count(html, 'skel-bar')).toBe(20);
  });

  it('清單、面板、多行文字各自產生對應版型', () => {
    expect(count(skeletonHtml('list', 2, 1), 'skel-item')).toBe(2);
    const panel = skeletonHtml('panel', 4, 1);
    expect(count(panel, 'skel-title')).toBe(1);
    expect(count(panel, 'skel-chip')).toBe(4);
    expect(count(panel, 'skel-line')).toBe(4);
    expect(count(skeletonHtml('lines', 3, 1), 'skel-line')).toBe(3);
  });

  it('行列數有上下限，避免異常參數造成大量 DOM', () => {
    expect(count(skeletonHtml('lines', 9999, 1), 'skel-line')).toBe(12);
    expect(count(skeletonHtml('lines', -5, 1), 'skel-line')).toBe(1);
    expect(count(skeletonHtml('table', 1, 9999), 'skel-bar')).toBe(16);
    expect(count(skeletonHtml('lines', Number.NaN, 1), 'skel-line')).toBeGreaterThanOrEqual(1);
  });

  it('圖片載入或失敗後加上 is-loaded（document 層級 capture 監聽只裝一次）', () => {
    class FakeImg {
      added: string[] = [];
      classList = { add: (c: string) => this.added.push(c) };
    }
    vi.stubGlobal('HTMLImageElement', FakeImg);
    const handlers: Record<string, (e: Event) => void> = {};
    const doc = { addEventListener: vi.fn((type: string, fn: (e: Event) => void, capture: boolean) => ((handlers[type] = fn), expect(capture).toBe(true))) };
    installImageSkeletons(doc as unknown as Document);
    installImageSkeletons(doc as unknown as Document);
    expect(doc.addEventListener).toHaveBeenCalledTimes(2);
    const a = new FakeImg();
    const b = new FakeImg();
    handlers.load({ target: a } as unknown as Event);
    handlers.error({ target: b } as unknown as Event);
    handlers.load({ target: {} } as unknown as Event);
    expect(a.added).toEqual(['is-loaded']);
    expect(b.added).toEqual(['is-loaded']);
  });
});

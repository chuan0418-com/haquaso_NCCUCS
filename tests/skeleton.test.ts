import { afterEach, describe, expect, it, vi } from 'vitest';
// @ts-expect-error 專案沒裝 @types/node；vitest 在 Node 裡跑，可以直接讀檔
import { readFileSync } from 'node:fs';
import { busyShell, devToolsSkeleton, installImageSkeletons, sk, skeleton, skeletonHtml } from '../src/ui/skeleton';

/** 專案沒有 jsdom：最小的假 DOM 節點，足夠驗證骨架外框與內容。 */
interface FakeNode {
  tag: string;
  className: string;
  innerHTML: string;
  attrs: Record<string, string>;
  children: FakeNode[];
  dataset: Record<string, string>;
  setAttribute(k: string, v: string): void;
  append(...n: FakeNode[]): void;
  insertAdjacentHTML(pos: string, html: string): void;
}
function fakeDocument() {
  return {
    createElement(tag: string): FakeNode {
      const node: FakeNode = {
        tag,
        className: '',
        innerHTML: '',
        attrs: {},
        children: [],
        dataset: {},
        setAttribute(k, v) {
          node.attrs[k] = v;
        },
        append(...n) {
          node.children.push(...n);
        },
        insertAdjacentHTML(_pos, html) {
          node.innerHTML += html;
        },
      };
      return node;
    },
  };
}

const count = (html: string, cls: string): number =>
  [...html.matchAll(/class="([^"]*)"/g)].filter((m) => m[1].split(' ').includes(cls)).length;

afterEach(() => vi.unstubAllGlobals());

describe('sk 閃光條', () => {
  it('數字寬度轉 px、百分比照用、高度至少 1px', () => {
    expect(sk(40, 12)).toBe('<span class="skel-bar" style="width:40px;height:12px"></span>');
    expect(sk('60%', 0, { inline: true })).toBe('<span class="skel-bar skel-inl" style="width:60%;height:1px"></span>');
  });
  it('不合法的寬度字串不會被塞進 style（防注入）', () => {
    expect(sk('1px;background:url(x)', 10)).toContain('width:100%;');
    expect(sk('"><img src=x>', 10)).not.toContain('<img');
  });
});

describe('busyShell 忙碌外框', () => {
  it('沿用真實 class、標 aria-busy，骨架 aria-hidden，狀態文字 role=status 且跳脫', () => {
    vi.stubGlobal('document', fakeDocument());
    const node = busyShell('div', 'cloud-table-wrap', '<b>讀取中</b>', '<table class="cloud-table"></table>') as unknown as FakeNode;
    expect(node.className).toBe('cloud-table-wrap skeleton');
    expect(node.attrs['aria-busy']).toBe('true');
    expect(node.innerHTML).toContain('<span class="sr-only" role="status">&lt;b&gt;讀取中&lt;/b&gt;</span>');
    expect(node.innerHTML).toContain('<div class="skel-content" aria-hidden="true"><table class="cloud-table"></table></div>');
  });
});

describe('devToolsSkeleton 照真實版面', () => {
  it('咒語書：外框是 modal devtools，標題與關閉鈕可見，內容有進度條、搜尋、指令卡片', () => {
    const doc = fakeDocument();
    vi.stubGlobal('document', doc);
    const close = doc.createElement('button');
    const node = devToolsSkeleton('spellbook', '咒語書', '<svg></svg>', close as unknown as HTMLElement, '正在開啟咒語書…') as unknown as FakeNode;
    expect(node.className).toBe('modal devtools skeleton');
    expect(node.dataset.group).toBe('spellbook');
    const head = node.children[0];
    expect(head.className).toBe('modal-head');
    expect(head.children[0].innerHTML).toContain('咒語書');
    expect(head.children[1]).toBe(close);
    expect(count(node.innerHTML, 'dt-bar')).toBe(4);
    expect(count(node.innerHTML, 'dt-search')).toBe(1);
    expect(count(node.innerHTML, 'dt-card')).toBe(12);
    expect(count(node.innerHTML, 'dt-input')).toBe(0);
  });
  it('試煉工坊：世界選單、範例膠囊、輸入框、兩顆按鈕', () => {
    const doc = fakeDocument();
    vi.stubGlobal('document', doc);
    const node = devToolsSkeleton('workshop', '試煉工坊', '', doc.createElement('button') as unknown as HTMLElement, 'x') as unknown as FakeNode;
    expect(count(node.innerHTML, 'dt-select')).toBe(1);
    expect(count(node.innerHTML, 'dt-chip')).toBeGreaterThan(5);
    expect(count(node.innerHTML, 'dt-input')).toBe(1);
    expect(count(node.innerHTML, 'btn')).toBe(2);
    expect(count(node.innerHTML, 'dt-card')).toBe(0);
  });
});

describe('通用版型', () => {
  it('表格：表頭加 rows 列，每列 cols 格；清單、多行文字', () => {
    const html = skeletonHtml('table', 3, 5);
    expect(count(html, 'skel-row')).toBe(4);
    expect(count(html, 'skel-head')).toBe(1);
    expect(count(skeletonHtml('list', 2, 1), 'skel-item')).toBe(2);
    expect(count(skeletonHtml('lines', 3, 1), 'skel-line')).toBe(3);
  });
  it('行列數有上下限（含 NaN）', () => {
    expect(count(skeletonHtml('lines', 9999, 1), 'skel-line')).toBe(12);
    expect(count(skeletonHtml('lines', -5, 1), 'skel-line')).toBe(1);
    expect(count(skeletonHtml('lines', Number.NaN, 1), 'skel-line')).toBe(1);
    expect(count(skeletonHtml('table', 1, 9999), 'skel-bar')).toBe(16);
  });
  it('skeleton() 包成忙碌外框', () => {
    vi.stubGlobal('document', fakeDocument());
    const node = skeleton({ kind: 'list', rows: 2, label: 'x', className: 'extra' }) as unknown as FakeNode;
    expect(node.className).toBe('skel-generic extra skeleton');
    expect(count(node.innerHTML, 'skel-item')).toBe(2);
  });
});

describe('installImageSkeletons', () => {
  it('圖片載入或失敗後加上 is-loaded；監聽只裝一次', () => {
    class FakeImg {
      added: string[] = [];
      classList = { add: (c: string) => this.added.push(c) };
    }
    vi.stubGlobal('HTMLImageElement', FakeImg);
    const handlers: Record<string, (e: Event) => void> = {};
    const doc = {
      addEventListener: vi.fn((type: string, fn: (e: Event) => void, capture: boolean) => {
        handlers[type] = fn;
        expect(capture).toBe(true);
      }),
    };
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

describe('開機骨架（index.html）沿用首頁真實 class', () => {
  it('包含 HUD、主視覺、開始按鈕、三張路線卡，且 App 啟動時會整塊換掉', () => {
    const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
    for (const cls of ['title-screen', 'title-hud', 'hud-char', 'hud-menu', 'title-hero', 'logo-en', 'title-start', 'track-cards']) {
      expect(count(html, cls), cls).toBeGreaterThan(0);
    }
    expect(count(html, 'track-card')).toBe(3);
    expect(count(html, 'hud-item')).toBe(3);
    expect(html).toContain('aria-busy="true"');
    const app = readFileSync(new URL('../src/ui/app.ts', import.meta.url), 'utf8');
    expect(app).toContain('this.root.replaceChildren(this.shell)');
  });
});

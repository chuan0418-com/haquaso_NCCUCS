import { describe, expect, it } from 'vitest';
import { appendBatch, tailForLimit, type LogHost } from '../src/ui/log-batch';

/** 假的 log 容器：記錄 append 被呼叫幾次，模擬 DOM 子節點。 */
function fakeHost(initial: number[] = []) {
  const children = [...initial];
  let appendCalls = 0;
  const host: LogHost<number> = {
    append: (...nodes) => {
      appendCalls++;
      children.push(...nodes);
    },
    get childElementCount() {
      return children.length;
    },
    get firstElementChild() {
      return children.length ? { remove: () => void children.shift() } : null;
    },
  };
  return { host, children, calls: () => appendCalls };
}

describe('終端機批次輸出', () => {
  it('多行輸出只寫入一次', () => {
    const f = fakeHost();
    appendBatch(f.host, [1, 2, 3, 4, 5], 600);
    expect(f.calls()).toBe(1);
    expect(f.children).toEqual([1, 2, 3, 4, 5]);
  });

  it('超過上限時裁掉最舊的行', () => {
    const f = fakeHost([1, 2, 3]);
    appendBatch(f.host, [4, 5, 6], 4);
    expect(f.children).toEqual([3, 4, 5, 6]);
  });

  it('空輸出不呼叫 append', () => {
    const f = fakeHost([1]);
    appendBatch(f.host, [], 600);
    expect(f.calls()).toBe(0);
    expect(f.children).toEqual([1]);
  });

  it('輸出本身超過上限時只保留最後幾行', () => {
    const lines = Array.from({ length: 1000 }, (_, i) => i);
    const kept = tailForLimit(lines, 600);
    expect(kept.length).toBe(600);
    expect(kept[0]).toBe(400);
    expect(kept[599]).toBe(999);
    expect(tailForLimit([1, 2], 600)).toEqual([1, 2]);
  });
});

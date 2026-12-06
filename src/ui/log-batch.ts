/**
 * 終端機輸出的批次寫入工具（不碰 document，方便在 node 測試）。
 * 大量輸出（seq 500、cat 大檔、git log）時一次寫入，避免每行都觸發排版。
 */

/** 只需要 Element 的這幾個成員，測試可以用假的物件代替。 */
export interface LogHost<N> {
  append(...nodes: N[]): void;
  readonly childElementCount: number;
  readonly firstElementChild: { remove(): void } | null;
}

/** 輸出比上限還長時，只留最後 max 筆，超出的根本不用建 DOM。 */
export function tailForLimit<T>(items: readonly T[], max: number): readonly T[] {
  return items.length > max ? items.slice(items.length - max) : items;
}

/** 一次寫入多個節點，再把最舊的行裁到 max 行以內。 */
export function appendBatch<N>(host: LogHost<N>, nodes: readonly N[], max: number): void {
  if (nodes.length > 0) host.append(...nodes);
  let extra = host.childElementCount - max;
  while (extra-- > 0) host.firstElementChild?.remove();
}

/**
 * 模擬器的資源上限：避免玩家（不管有意無意）用一行指令把瀏覽器分頁的記憶體吃光或卡死。
 * 例如 `printf "%999999999s"`、迴圈裡 `a=$a$a` 倍增字串、`cat f f > g` 倍增檔案。
 */

/** 單一變數值的最大長度（字元） */
export const MAX_VAR_LEN = 1_000_000;
/** 單一檔案內容的最大長度（字元） */
export const MAX_FILE_LEN = 2_000_000;
/** printf 欄寬／精度上限 */
export const MAX_PRINTF_WIDTH = 10_000;
/** 一次輸入的最大長度（字元） */
export const MAX_INPUT_LEN = 20_000;

/** 超過資源上限時丟出，由 runLine 接住並印成錯誤訊息。 */
export class ResourceLimit extends Error {}

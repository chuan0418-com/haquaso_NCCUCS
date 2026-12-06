/**
 * 模擬器的資源上限：避免玩家（不管有意無意）用一行指令把瀏覽器分頁的記憶體吃光或卡死。
 * 例如 `printf "%999999999s"`、迴圈裡 `a=$a$a` 倍增字串、`cat f f > g` 倍增檔案。
 */

/** 單一變數值的最大長度（字元） */
export const MAX_VAR_LEN = 1_000_000;
/** 單一陣列最多幾個元素 */
export const MAX_ARRAY_ITEMS = 10_000;
/** 單一檔案內容的最大長度（字元） */
export const MAX_FILE_LEN = 2_000_000;
/** 整個虛擬檔案系統所有檔案內容加起來的上限（字元）：存檔要把整個世界轉成字串，太大會失敗 */
export const MAX_TOTAL_FS_LEN = 20_000_000;
/** printf 欄寬／精度上限 */
export const MAX_PRINTF_WIDTH = 10_000;
/** 一次輸入的最大長度（字元） */
export const MAX_INPUT_LEN = 20_000;
/** `${x//樣式/取代}` 樣式含 * 時，字串的最大長度（每個位置都要往後掃一次，太長會很慢） */
export const MAX_PATTERN_SUBJECT = 5_000;
/** 大括號展開 {a,b}{1..9}… 最多產生幾個字 */
export const MAX_BRACE_WORDS = 100_000;

/** 超過資源上限時丟出，由 runLine 接住並印成錯誤訊息。 */
export class ResourceLimit extends Error {}

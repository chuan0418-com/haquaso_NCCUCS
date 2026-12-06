/**
 * 清除本機紀錄：手動登出、手動「重新開始進度」時用。
 * - 清掉遊戲存檔（進度、關卡快照、勳章與星塵幣、測驗、試煉工坊、已學指令、導覽已看過…）
 * - 保留介面偏好：語言、面板版面
 * - keepSession：重新開始進度但仍保持登入時保留雲端登入資訊
 */
import { clearAll, restoreAll, type StorageBackup } from './storage';

/** 介面偏好，不算「紀錄」；extra-meta 是雲端同步的版本記錄（留著，清除才會同步成「已清除」，登出時由 cloud.logout 刪除） */
const KEEP_PREFS = ['dockLayout.v2', 'extra-meta'];
/** 雲端登入資訊（cloud/service.ts） */
const SESSION_KEYS = ['cloud-session', 'cloud-name'];
/** 沒走 storage.ts、直接寫 localStorage 的「看過了」旗標（語言 sq_locale 保留） */
export const RAW_FLAG_KEYS = ['sq_prologue_seen', 'sq_panel_tour_seen', 'sq_linux_intro_seen'];

export interface LocalBackup {
  store: StorageBackup;
  flags: Map<string, string>;
}

/** 清除本機紀錄，回傳備份（雲端歸零失敗時用 restoreLocalRecords 放回去）。 */
export function clearLocalRecords(opts: { keepSession?: boolean } = {}): LocalBackup {
  const store = clearAll([...KEEP_PREFS, ...(opts.keepSession ? SESSION_KEYS : [])]);
  const flags = new Map<string, string>();
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      for (const k of RAW_FLAG_KEYS) {
        const v = window.localStorage.getItem(k);
        if (v !== null) flags.set(k, v);
        window.localStorage.removeItem(k);
      }
    }
  } catch {
    /* 無 localStorage 時略過 */
  }
  return { store, flags };
}

export function restoreLocalRecords(backup: LocalBackup): void {
  restoreAll(backup.store);
  try {
    for (const [k, v] of backup.flags) window.localStorage.setItem(k, v);
  } catch {
    /* 忽略 */
  }
}

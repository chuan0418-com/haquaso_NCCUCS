/** 關卡檔案與地點保護工具：檢查路徑是否受保護，以及產生互動確認訊息。 */
import { basename, dirname, isInside, join } from './path';
import type { PendingRmItem, World } from './types';
import type { Vfs } from './vfs';

export type ProtectAction = 'remove' | 'move' | 'overwrite';

/**
 * 判斷目標路徑是否受到保護：
 * - remove / move：只要目標本身受保護，或其子孫路徑有任何受保護項目，一律拒絕（防止 rm -r 上層資料夾繞過）。
 * - overwrite：目標檔案本身在保護清單內時拒絕（避免 > / cp / mv / sed -i 覆蓋重要文物）。
 */
export function isProtectedFor(world: World, targetPath: string, action: ProtectAction): boolean {
  const list = world.protect?.[action];
  if (!list || !list.length) return false;
  // 透過符號連結也要擋：先算出真正會被動到的路徑，再拿原路徑和真實路徑一起比對。
  // overwrite 會寫進連結指向的檔案，所以整條路徑都解析；
  // remove／move 只動連結本身，所以只解析上層資料夾（rm 連結不會刪到目標）。
  const candidates = new Set([targetPath]);
  const fs = world.fs;
  if (fs?.symlinks?.size) {
    if (action === 'overwrite') candidates.add(fs.resolveLink(targetPath));
    else if (targetPath !== '/') candidates.add(join(fs.resolveLink(dirname(targetPath)), basename(targetPath)));
  }
  if (action === 'overwrite') return [...candidates].some((t) => list.includes(t));
  return [...candidates].some((t) => list.some((p) => p === t || isInside(p, t)));
}

/** 劇情語氣的拒絕訊息（明確標示原因，不洩漏過關指令）。 */
export function protectMessage(cmd: string, label: string, isDir: boolean, action: ProtectAction): string {
  if (action === 'remove') {
    return isDir
      ? `${cmd}: 無法刪除 '${label}'：這裡是王國的重要地點，消散術無法抹去它（只可刪除你自己建立的檔案或資料夾）`
      : `${cmd}: 無法刪除 '${label}'：這是王國的重要文物，消散術對它無效`;
  }
  if (action === 'move') {
    return isDir
      ? `${cmd}: 無法搬移 '${label}'：這裡是王國的重要地點，不能隨意搬走`
      : `${cmd}: 無法搬移 '${label}'：這是王國的重要文物，不能隨意搬走`;
  }
  return `${cmd}: 無法覆寫 '${label}'：這是王國的重要文物，不能直接覆蓋它的內容`;
}

/** 計算資料夾底下的所有子孫項目數量（檔案與子資料夾）。 */
export function countDescendants(fs: Vfs, dir: string): number {
  let n = 0;
  for (const f of fs.files.keys()) {
    if (f !== dir && isInside(f, dir)) n++;
  }
  for (const d of fs.dirs) {
    if (d !== dir && isInside(d, dir)) n++;
  }
  return n;
}

/** 產生 rm -i 或 rm -r 風險確認的詢問提示行。 */
export function rmPromptText(item: PendingRmItem, reason: 'interactive' | 'dir'): string {
  if (reason === 'dir') {
    return `⚠ 風險提醒：'${item.label}' 是非空資料夾（內含 ${item.childCount} 個項目），真實系統中 rm -r 刪除後無法復原！確定要整個刪除嗎？(y/n)`;
  }
  if (item.isDir) {
    const detail = item.childCount > 0 ? `（內含 ${item.childCount} 個項目）` : '（空資料夾）';
    return `rm: 確定要刪除資料夾 '${item.label}'${detail} 嗎？(y/n)`;
  }
  return `rm: 確定要刪除一般檔案 '${item.label}' 嗎？(y/n)`;
}

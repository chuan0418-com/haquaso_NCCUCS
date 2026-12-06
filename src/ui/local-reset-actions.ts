/**
 * 「登出並清除本機紀錄」與「重新開始進度」：確認 → （雲端）上傳／歸零 → 清本機 → 重新載入。
 * confirm／notify／reload 可換掉（測試用）。
 */
import { cloud } from '../cloud/service';
import { clearLocalRecords, restoreLocalRecords } from '../game/local-reset';
import { bilingual } from '../i18n/copy';

export interface ResetDeps {
  confirm: (msg: string) => boolean;
  notify: (msg: string) => void;
  reload: () => void;
}

const browserDeps = (): ResetDeps => ({
  confirm: (m) => window.confirm(m),
  notify: (m) => window.alert(m),
  reload: () => window.location.reload(),
});

/** 手動登出：先上傳一次，再清掉這台裝置上的紀錄並重新載入。回傳 false 表示使用者取消。 */
export async function signOutAndClear(deps: ResetDeps = browserDeps()): Promise<boolean> {
  const ok = await cloud.flushBeforeSignOut();
  if (
    !ok &&
    !deps.confirm(
      bilingual(
        '雲端同步失敗，這台裝置上還沒上傳的進度在登出後會被清除、無法復原。仍要登出嗎？',
        'Cloud sync failed. Progress not yet uploaded from this device will be erased when you sign out and cannot be recovered. Sign out anyway?',
      ),
    )
  ) {
    return false;
  }
  cloud.logout();
  clearLocalRecords();
  deps.reload();
  return true;
}

/** 重新開始進度：清掉本機紀錄；有登入時雲端進度也一起歸零（否則下次同步會合併回來）。回傳 false 表示取消或雲端歸零失敗（已還原）。 */
export async function restartProgress(deps: ResetDeps = browserDeps()): Promise<boolean> {
  const msg = cloud.signedIn
    ? bilingual(
        '確定要從頭開始嗎？所有關卡進度、星星、勳章與星塵幣都會清除，雲端帳號裡的進度也會一起歸零，無法復原。',
        'Start over from scratch? All level progress, stars, badges and stardust will be erased, including the progress saved to your cloud account. This cannot be undone.',
      )
    : bilingual(
        '確定要從頭開始嗎？這台裝置上的關卡進度、星星、勳章與星塵幣都會清除，無法復原。',
        'Start over from scratch? Level progress, stars, badges and stardust on this device will be erased. This cannot be undone.',
      );
  if (!deps.confirm(msg)) return false;
  const backup = clearLocalRecords({ keepSession: true });
  if (cloud.signedIn) {
    // 本機已清空，上傳會把雲端進度、排行榜、班級摘要一起歸零
    await cloud.push();
    if (cloud.syncState === 'error') {
      // 雲端沒歸零就不能只清本機（下次同步會合併回來），整個還原並告知
      restoreLocalRecords(backup);
      deps.notify(
        bilingual(
          '雲端同步失敗，進度沒有重設，所有紀錄都還在。請確認網路與登入狀態後再試一次。',
          'Cloud sync failed, so nothing was reset—all your progress is still here. Check your connection and sign-in, then try again.',
        ),
      );
      return false;
    }
  }
  deps.reload();
  return true;
}

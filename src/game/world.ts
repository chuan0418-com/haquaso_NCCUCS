/** 指令王國 Shellandia：三條路線共用的虛擬檔案系統（對應真實 Linux 目錄階層）。 */
import { HOME } from '../engine/path';
import type { World } from '../engine/types';
import { buildVfs } from '../engine/vfs';

export const STAR_ACADEMY = '/opt/staracademy';
export const WHITE_TOWER = '/srv/whitetower';

export const ROYAL_NOTICE = `致新任咒語學徒：
霧語森林近日出現異常迷霧，請至霧語村完成基礎試煉，取得巡林許可。
—— 守望隊長布蘭
`;

export const MOON_SEAL = `【月光通行章】序號：SH-019
持有者可自由進出霧語村與守望塔外圍。
`;

// Seed both languages once so switching the interface never rewrites a player's files.
export function bilingualDocument(zh: string, en: string): string {
  return `${zh}\n--- English ---\n${en}\n`;
}

export function shellandiaFiles(): Record<string, string | null> {
  return {
    'satchel/guide.txt': bilingualDocument('歡迎來到指令王國 Shellandia！\n忘記咒語時隨時輸入 tldr <指令名> 看隨身小抄，或輸入 hint 詢問游標。\n', "Welcome to Shellandia! Use tldr <command> for quick spell examples, or type hint to ask Cursor for help."),
    'village/royal_notice.txt': bilingualDocument(ROYAL_NOTICE, "To the new apprentice:\nAn unusual fog has settled over Mistwood. Complete the trials in Mistwood Village to earn your forest patrol permit.\n— Captain Bran"),
    'village/fountain.txt': bilingualDocument('村口噴泉正冒著微光，水面上映出「~ 代表家目錄」幾個字。\n', "The fountain glimmers. Its reflection shows that ~ stands for your home directory."),
    'village/empty_lot/': null,
    'mistwood/lantern_path/signpost.txt': bilingualDocument('往內走是耳語樹洞（hollow），小心別迷路！\n', "Whispering Hollow lies ahead (hollow). Keep to the path!"),
    'mistwood/lantern_path/hollow/moss.txt': bilingualDocument('這是一團軟綿綿的螢光青苔，下面好像壓著什麼……試試 ls -a？\n', "Something is tucked under the glowing moss. Try ls -a to reveal hidden files."),
    'mistwood/lantern_path/hollow/.moon_seal.txt': bilingualDocument(MOON_SEAL, "Moon Seal · Serial SH-019\nThe bearer may enter Mistwood Village and the grounds around the Watchtower."),
  };
}

export function shellandiaWorld(extra: Record<string, string | null> = {}, cwd = HOME, baseRoot = HOME): World {
  const fs = buildVfs(baseRoot, baseRoot === HOME ? { ...shellandiaFiles(), ...extra } : extra);
  return { fs, cwd, git: null };
}

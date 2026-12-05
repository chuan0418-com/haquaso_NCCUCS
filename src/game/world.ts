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

export function shellandiaFiles(): Record<string, string | null> {
  return {
    'satchel/guide.txt': '歡迎來到指令王國 Shellandia！\n忘記咒語時隨時輸入 tldr <指令名> 看隨身小抄，或輸入 hint 詢問游標。\n',
    'village/royal_notice.txt': ROYAL_NOTICE,
    'village/fountain.txt': '村口噴泉正冒著微光，水面上映出「~ 代表家目錄」幾個字。\n',
    'village/empty_lot/': null,
    'mistwood/lantern_path/signpost.txt': '往內走是耳語樹洞（hollow），小心別迷路！\n',
    'mistwood/lantern_path/hollow/moss.txt': '這是一團軟綿綿的螢光青苔，下面好像壓著什麼……試試 ls -a？\n',
    'mistwood/lantern_path/hollow/.moon_seal.txt': MOON_SEAL,
  };
}

export function shellandiaWorld(extra: Record<string, string | null> = {}, cwd = HOME, baseRoot = HOME): World {
  const fs = buildVfs(baseRoot, baseRoot === HOME ? { ...shellandiaFiles(), ...extra } : extra);
  return { fs, cwd, git: null };
}

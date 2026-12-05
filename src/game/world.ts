/** 阿嬤的電腦：所有章節共用的虛擬檔案系統。每一關從這裡出發，再加上該關需要的變化。 */
import { HOME } from '../engine/path';
import type { World } from '../engine/types';
import { buildVfs } from '../engine/vfs';

export const NOTE = `乖孫：
阿嬤年輕時是工程師，退休後才在夜市開了這間珍奶攤。
攤位的祕方、點單紀錄和收銀系統，全都在這台電腦裡。
這台電腦沒有滑鼠，只能打字下指令。
學會終端機，你就能接手這個攤位。
第一個任務：祕方藏在 storage 裡，去找找看吧。
—— 阿嬤
`;

export const SECRET_RECIPE = `【阿嬤的珍奶祕方】
茶底：阿薩姆紅茶，泡 8 分鐘
糖：黑糖，自己熬
珍珠：煮 30 分鐘，燜 15 分鐘
祕訣：珍珠起鍋後泡在黑糖裡
`;

export function grandmaFiles(): Record<string, string | null> {
  return {
    'readme.txt': '歡迎來到阿嬤的電腦！\n不知道要打什麼的時候，輸入 help。\n',
    'stall/note.txt': NOTE,
    'stall/menu.txt': '珍珠奶茶 55\n紅茶拿鐵 50\n冬瓜檸檬 45\n',
    'stall/storage/cups.txt': '大杯 120 個\n中杯 80 個\n',
    'stall/storage/straws.txt': '粗吸管 3 包\n細吸管 1 包\n',
    'stall/storage/boxes/tape.txt': '膠帶 2 捲\n',
    'stall/storage/boxes/old-box/.secret-recipe.txt': SECRET_RECIPE,
    'stall/storage/boxes/old-box/photo.txt': '（一張泛黃的照片：年輕的阿嬤坐在一台大電腦前面）\n',
    'stall/kitchen/tea-final.txt': '紅茶：泡 5 分鐘\n',
    'stall/kitchen/tea-final-v2.txt': '紅茶：泡 6 分鐘\n',
    'stall/kitchen/tea-final-final.txt': '紅茶：泡 8 分鐘\n',
    'downloads/': null,
  };
}

export function grandmaComputer(extra: Record<string, string | null> = {}, cwd = HOME): World {
  const fs = buildVfs(HOME, { ...grandmaFiles(), ...extra });
  return { fs, cwd, git: null };
}

// 手動清掉 dist（npm run clean）。
// 注意：清完請等一下再 build。Vite 8 在 Windows 上，資料夾剛刪掉就馬上重建，偶爾會整個當掉，
// 所以 npm run build 不會自動清空，而是用固定檔名直接覆蓋。
import { rmSync } from 'node:fs';

rmSync(new URL('../dist', import.meta.url), { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });

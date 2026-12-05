// PWA：建置時產生 sw.js，把這次建置的所有檔案列進預先快取清單，
// 第一次連線開啟後整個遊戲（含圖片、擴充關卡包）就能離線玩。
// 快取名稱帶 buildId，新版上線後舊快取會自動清掉。
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');

/** 列出資料夾底下所有檔案（相對路徑、正斜線） */
function listFiles(dir, base = dir) {
  let out = [];
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) out = out.concat(listFiles(full, base));
    else out.push(relative(base, full).split(sep).join('/'));
  }
  return out;
}

/** @param {string} buildId @returns {import('vite').Plugin} */
export function serviceWorker(buildId) {
  return {
    name: 'pwa-service-worker',
    apply: 'build',
    enforce: 'post',
    generateBundle(_options, bundle) {
      const urls = new Set(['./', 'index.html']);
      for (const file of listFiles(join(root, 'public'))) {
        if (file !== 'sw.js') urls.add(file);
      }
      for (const [file, chunk] of Object.entries(bundle)) {
        if (file.endsWith('.map')) continue;
        urls.add(file);
        if (file === 'index.html' && chunk.type === 'asset') {
          // index.html 裡的 js／css 帶 ?v= 版本參數，要用一模一樣的網址快取
          for (const m of String(chunk.source).matchAll(/(?:src|href)="(?:\.\/)?([^"]+\?v=[^"]+)"/g)) urls.add(m[1]);
        }
      }
      const template = readFileSync(join(here, 'sw-template.js'), 'utf8');
      this.emitFile({
        type: 'asset',
        fileName: 'sw.js',
        source: template
          .replace('__CACHE_VERSION__', buildId)
          .replace('__PRECACHE_URLS__', JSON.stringify([...urls].sort(), null, 2)),
      });
    },
  };
}

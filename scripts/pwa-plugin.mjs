// PWA：建置時產生 sw.js，把核心首屏資源與其餘離線資源分層預先快取：
// 1. PRECACHE（install 階段立即快取）：HTML、主程式、樣式、首頁必看圖片（快速完成安裝、不搶首屏頻寬）。
// 2. DEFERRED_PRECACHE（activate 後背景分批快取）：其餘全部圖片（含所有場景／勳章／道具／橫幅）、擴充包與按需分包，
//    保留 100% 完整離線遊玩能力，同時避免首屏一次發出 70+ 條並發請求。
// 3. 去除重複的無 ?v= 版本 app.js／style.css，避免雙倍下載。
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');

/** 首屏必載的圖片（install 階段優先預快取，其餘圖片在 activate 後背景分批快取） */
const CORE_IMAGES = new Set([
  'assets/images/banners/hero_banner.webp',
  'assets/images/tracks/track_unix.webp',
  'assets/images/tracks/track_bash.webp',
  'assets/images/tracks/track_git.webp',
  'assets/images/characters/cursor_normal.webp',
  'assets/images/items/stardust_coin.webp',
  'assets/images/items/app_icon.webp',
]);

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
      const core = new Set(['./', 'index.html', 'manifest.webmanifest']);
      const deferred = new Set();

      // 掃描 index.html 內帶 ?v= 版本參數的實際網址（主腳本與樣式）
      const versionedFiles = new Set();
      const htmlChunk = bundle['index.html'];
      if (htmlChunk && htmlChunk.type === 'asset') {
        for (const m of String(htmlChunk.source).matchAll(/(?:src|href)="(?:\.\/)?([^"]+\?v=[^"]+)"/g)) {
          core.add(m[1]);
          versionedFiles.add(m[1].split('?')[0]);
        }
      }

      // 打包產物：主包已在 core（帶 ?v=），按需分包以相同 ?v= 放進 deferred 背景預快取
      for (const file of Object.keys(bundle)) {
        if (file.endsWith('.map') || file === 'index.html' || file === 'sw.js') continue;
        if (versionedFiles.has(file)) continue;
        if (file.startsWith('assets/chunk-') && file.endsWith('.js')) {
          deferred.add(`${file}?v=${buildId}`);
        } else {
          core.add(file);
        }
      }

      // public/ 靜態資源：首頁主圖進 core，其餘全部（包含所有圖片與擴充包）進 deferred
      for (const file of listFiles(join(root, 'public'))) {
        if (file === 'sw.js' || core.has(file)) continue;
        if (CORE_IMAGES.has(file)) core.add(file);
        else deferred.add(file);
      }

      const template = readFileSync(join(here, 'sw-template.js'), 'utf8');
      this.emitFile({
        type: 'asset',
        fileName: 'sw.js',
        source: template
          .replace('__CACHE_VERSION__', buildId)
          .replace('__PRECACHE_URLS__', JSON.stringify([...core].sort(), null, 2))
          .replace('__DEFERRED_PRECACHE_URLS__', JSON.stringify([...deferred].sort(), null, 2)),
      });
    },
  };
}

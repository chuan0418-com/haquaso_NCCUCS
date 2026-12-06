import { defineConfig, type Plugin } from 'vite';
import { lazyChunks } from './scripts/lazy-chunks-plugin.mjs';
import { serviceWorker } from './scripts/pwa-plugin.mjs';

const BUILD_ID = Date.now().toString(36);

/**
 * 平台的預覽可能放在沙箱 iframe 裡，也可能直接用 file:// 開啟。
 * 模組腳本（type="module"）在這兩種情況都會因為 CORS 被擋，
 * 所以打包成一般的 defer 腳本、拿掉 crossorigin，並加上版本參數避免瀏覽器用到舊檔。
 */
function classicScript(): Plugin {
  return {
    name: 'classic-script',
    apply: 'build',
    enforce: 'post',
    transformIndexHtml: {
      order: 'post',
      handler(html) {
        return html
          .replace(/<script type="module" crossorigin src="([^"]+)"/g, `<script defer src="$1?v=${BUILD_ID}"`)
          .replace(/<link rel="stylesheet" crossorigin href="([^"]+)"/g, `<link rel="stylesheet" href="$1?v=${BUILD_ID}"`)
          .replace(/ crossorigin(?=[\s>])/g, '');
      },
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [classicScript(), lazyChunks(), serviceWorker(BUILD_ID)],
  build: {
    outDir: 'dist',
    // 不清空、用固定檔名直接覆蓋：Vite 8 在 Windows 上刪掉資料夾後馬上重建，偶爾會整個當掉
    emptyOutDir: false,
    target: 'es2020',
    modulePreload: false,
    cssCodeSplit: false,
    rolldownOptions: {
      output: {
        format: 'iife',
        entryFileNames: 'assets/app.js',
        assetFileNames: 'assets/[name][extname]',
      },
    },
  },
});

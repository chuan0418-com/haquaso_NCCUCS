/**
 * Classic IIFE 按需分包建置外掛（相容 file://、沙箱 iframe 與 HTTP(S)）。
 *
 * 1. 主包 app.js 建置時，把 en-inline.ts 與 devtools-inline.ts 換成 null 空殼，
 *    讓 61 關英文長文／提示與整套 DevTools（cmdexplain／dryrun／devtools-view）退出首屏。
 * 2. 接著用 Vite 程式化建置兩個獨立的 classic IIFE 分包：
 *    - assets/chunk-en.js（純英文關卡劇情與提示資料）
 *    - assets/chunk-devtools.js（透過 globalThis.__SQ_HOST__ 橋接核心引擎，零重複打包）
 * 3. 兩個分包都會 emit 進主 bundle，供 pwa-plugin.mjs 自動納入 Service Worker 離線快取。
 */
import { join, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';

const here = fileURLToPath(new URL('.', import.meta.url));
const root = join(here, '..');

const norm = (p) => p.split(sep).join('/');

const INLINE_STUBS = new Map([
  [norm(join(root, 'src/lazy/en-inline.ts')), 'export const INLINE_EN_PACK = null;\n'],
  [norm(join(root, 'src/lazy/devtools-inline.ts')), 'export const INLINE_DEVTOOLS_PACK = null;\n'],
]);

/** chunk-devtools.js 橋接到主程式 globalThis.__SQ_HOST__ 的共享核心模組清單 */
const HOST_BRIDGES = [
  { file: 'src/engine/diff.ts', key: 'diff', exports: ['countChanges'] },
  { file: 'src/engine/docs.ts', key: 'docs', exports: ['COMMAND_DOCS'] },
  { file: 'src/engine/git.ts', key: 'git', exports: ['ancestors', 'currentBranch', 'headId'] },
  { file: 'src/engine/path.ts', key: 'path', exports: ['displayPath', 'join'] },
  { file: 'src/engine/shell.ts', key: 'shell', exports: ['runLine'] },
  { file: 'src/game/sandbox.ts', key: 'sandbox', exports: ['SANDBOX_PRESETS'] },
  { file: 'src/game/storage.ts', key: 'storage', exports: ['load', 'save'] },
  { file: 'src/game/world.ts', key: 'world', exports: ['WHITE_TOWER', 'shellandiaWorld'] },
  { file: 'src/i18n/locale.ts', key: 'locale', exports: ['getLocale'] },
  { file: 'src/i18n/sandbox-en.ts', key: 'sandboxEn', exports: ['sandboxEnglishReference'] },
  { file: 'src/ui/art.ts', key: 'art', exports: ['ICONS'] },
  { file: 'src/ui/dom.ts', key: 'dom', exports: ['button', 'el', 'esc'] },
];

const BRIDGE_BY_PATH = new Map(HOST_BRIDGES.map((b) => [norm(join(root, b.file)), b]));

function hostBridgePlugin() {
  return {
    name: 'sq-host-bridge',
    enforce: 'pre',
    async resolveId(source, importer) {
      if (!importer || source.startsWith('\0')) return null;
      const resolved = await this.resolve(source, importer, { skipSelf: true });
      if (!resolved) return null;
      const hit = BRIDGE_BY_PATH.get(norm(resolved.id));
      if (!hit) return null;
      return `\0sq-host:${hit.key}`;
    },
    load(id) {
      if (!id.startsWith('\0sq-host:')) return null;
      const key = id.slice('\0sq-host:'.length);
      const spec = HOST_BRIDGES.find((b) => b.key === key);
      if (!spec) return null;
      return `const _m = globalThis.__SQ_HOST__.${spec.key};\nexport const { ${spec.exports.join(', ')} } = _m;\n`;
    },
  };
}

async function buildClassicIife(entryRel, name, extraPlugins = []) {
  const result = await build({
    root,
    configFile: false,
    logLevel: 'warn',
    plugins: extraPlugins,
    build: {
      write: false,
      emptyOutDir: false,
      target: 'es2020',
      minify: true,
      sourcemap: false,
      lib: {
        entry: join(root, entryRel),
        name,
        formats: ['iife'],
        fileName: () => `${name}.js`,
      },
      rolldownOptions: {
        output: {
          extend: true,
        },
      },
    },
  });
  const outputs = Array.isArray(result) ? result : [result];
  for (const out of outputs) {
    if ('output' in out) {
      const chunk = out.output.find((o) => o.type === 'chunk');
      if (chunk) return chunk.code;
    }
  }
  throw new Error(`Failed to build lazy chunk: ${entryRel}`);
}

/** @returns {import('vite').Plugin} */
export function lazyChunks() {
  return {
    name: 'sq-lazy-chunks',
    apply: 'build',
    enforce: 'pre',
    async resolveId(source, importer) {
      if (!importer || source.startsWith('\0')) return null;
      const resolved = await this.resolve(source, importer, { skipSelf: true });
      if (!resolved) return null;
      const key = norm(resolved.id);
      if (INLINE_STUBS.has(key)) return `\0sq-stub:${key}`;
      return null;
    },
    load(id) {
      if (!id.startsWith('\0sq-stub:')) return null;
      return INLINE_STUBS.get(id.slice('\0sq-stub:'.length)) ?? null;
    },
    async generateBundle() {
      const [enCode, devCode] = await Promise.all([
        buildClassicIife('src/lazy/chunk-en-entry.ts', 'sqChunkEn'),
        buildClassicIife('src/lazy/chunk-devtools-entry.ts', 'sqChunkDevtools', [hostBridgePlugin()]),
      ]);
      this.emitFile({ type: 'asset', fileName: 'assets/chunk-en.js', source: enCode });
      this.emitFile({ type: 'asset', fileName: 'assets/chunk-devtools.js', source: devCode });
    },
  };
}

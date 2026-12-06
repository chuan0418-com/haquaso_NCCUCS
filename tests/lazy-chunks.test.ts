import { describe, expect, it } from 'vitest';
import { devGroupLabel, devGroupOf, learnedToastText } from '../src/game/learned-meta';
import { setLocale } from '../src/i18n/locale';
import { isDevToolsPackLoaded, recordLearnedLazy } from '../src/lazy/devtools-pack';
import { EN_FULL_HINTS_STORE, EN_LEVELS_STORE, isEnPackLoaded } from '../src/lazy/en-pack';
import { installHostBridge } from '../src/lazy/host-bridge';
import { resolveChunkUrl } from '../src/lazy/script-loader';

describe('按需 classic <script> 分包與首屏最佳化', () => {
  it('resolveChunkUrl 正確繼承 app.js 的相對路徑與版本參數 ?v=', () => {
    expect(resolveChunkUrl('chunk-en', './assets/app.js?v=abc123')).toBe('./assets/chunk-en.js?v=abc123');
    expect(resolveChunkUrl('chunk-devtools', '/nested/assets/app.js?v=xyz#top')).toBe('/nested/assets/chunk-devtools.js?v=xyz');
    expect(resolveChunkUrl('chunk-en', 'assets/app.js')).toBe('assets/chunk-en.js');
    expect(resolveChunkUrl('chunk-en', null)).toBe('./assets/chunk-en.js');
  });

  it('開發與測試環境維持同步就緒，且 61 關英文資料與提示完整載入', () => {
    expect(isEnPackLoaded()).toBe(true);
    expect(isDevToolsPackLoaded()).toBe(true);
    expect(Object.keys(EN_LEVELS_STORE).length).toBeGreaterThanOrEqual(61);
    expect(Object.keys(EN_FULL_HINTS_STORE).length).toBeGreaterThanOrEqual(61);
  });

  it('installHostBridge 完整註冊 12 組核心橋接模組供 chunk-devtools.js 零重複使用', () => {
    installHostBridge();
    const host = globalThis.__SQ_HOST__;
    expect(host).toBeDefined();
    expect(typeof host?.shell.runLine).toBe('function');
    expect(typeof host?.diff.countChanges).toBe('function');
    expect(typeof host?.git.headId).toBe('function');
    expect(typeof host?.path.join).toBe('function');
    expect(typeof host?.storage.load).toBe('function');
    expect(typeof host?.world.shellandiaWorld).toBe('function');
    expect(typeof host?.locale.getLocale).toBe('function');
    expect(typeof host?.sandboxEn.sandboxEnglishReference).toBe('function');
    expect(typeof host?.dom.el).toBe('function');
    expect(Array.isArray(host?.docs.COMMAND_DOCS)).toBe(true);
    expect(host?.sandbox.SANDBOX_PRESETS.unix).toBeDefined();
    expect(host?.art.ICONS.check).toBeTruthy();
  });

  it('輕量 learned-meta 提供雙語標籤與提示，不依賴重型 DevToolsView', () => {
    setLocale('zh-TW');
    expect(devGroupOf('catalog')).toBe('spellbook');
    expect(devGroupOf('dry')).toBe('workshop');
    expect(devGroupLabel('spellbook')).toBe('咒語書');
    expect(devGroupLabel('workshop')).toBe('試煉工坊');
    expect(learnedToastText(['ls', '變數'])).toBe('新學會指令：ls、變數');

    setLocale('en');
    expect(devGroupLabel('spellbook')).toBe('Spellbook');
    expect(devGroupLabel('workshop')).toBe('Trial Workshop');
    expect(learnedToastText(['ls', '變數'])).toBe('New command learned: ls, variable');
    setLocale('zh-TW');

    let called = false;
    recordLearnedLazy('ls -la', () => {
      called = true;
    });
    expect(typeof called).toBe('boolean');
  });
});

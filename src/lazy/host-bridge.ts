/**
 * 共享核心模組橋接表：讓延遲載入的 classic IIFE 分包（如 chunk-devtools.js）
 * 直接複用主程式 app.js 裡已載入的引擎與工具函式，避免任何程式碼重複打包。
 */
import { countChanges } from '../engine/diff';
import { COMMAND_DOCS } from '../engine/docs';
import { ancestors, currentBranch, headId } from '../engine/git';
import { displayPath, join } from '../engine/path';
import { runLine } from '../engine/shell';
import { SANDBOX_PRESETS } from '../game/sandbox';
import { load, save } from '../game/storage';
import { WHITE_TOWER, shellandiaWorld } from '../game/world';
import { getLocale } from '../i18n/locale';
import { sandboxEnglishReference } from '../i18n/sandbox-en';
import { ICONS } from '../ui/art';
import { button, el, esc } from '../ui/dom';

export interface SqHostBridge {
  diff: { countChanges: typeof countChanges };
  docs: { COMMAND_DOCS: typeof COMMAND_DOCS };
  git: { ancestors: typeof ancestors; currentBranch: typeof currentBranch; headId: typeof headId };
  path: { displayPath: typeof displayPath; join: typeof join };
  shell: { runLine: typeof runLine };
  sandbox: { SANDBOX_PRESETS: typeof SANDBOX_PRESETS };
  storage: { load: typeof load; save: typeof save };
  world: { WHITE_TOWER: typeof WHITE_TOWER; shellandiaWorld: typeof shellandiaWorld };
  locale: { getLocale: typeof getLocale };
  sandboxEn: { sandboxEnglishReference: typeof sandboxEnglishReference };
  art: { ICONS: typeof ICONS };
  dom: { button: typeof button; el: typeof el; esc: typeof esc };
}

declare global {
  // eslint-disable-next-line no-var
  var __SQ_HOST__: SqHostBridge | undefined;
}

let installed = false;

export function installHostBridge(): void {
  if (installed) return;
  installed = true;
  globalThis.__SQ_HOST__ = {
    diff: { countChanges },
    docs: { COMMAND_DOCS },
    git: { ancestors, currentBranch, headId },
    path: { displayPath, join },
    shell: { runLine },
    sandbox: { SANDBOX_PRESETS },
    storage: { load, save },
    world: { WHITE_TOWER, shellandiaWorld },
    locale: { getLocale },
    sandboxEn: { sandboxEnglishReference },
    art: { ICONS },
    dom: { button, el, esc },
  };
}

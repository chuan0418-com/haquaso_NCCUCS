/**
 * QA：關卡完整性檢核。
 * 驗證目前所有關卡（包含未來改為 JSON 載入後的關卡）：
 * 1. 每一關的標準解法都能實際過關且不超過標準步數（par），每一步都不出現「找不到指令」。
 * 2. 每一關提示（hints）、快捷指令（quick）、學習項目（learned）提到的指令都在模擬器裡有支援。
 */
import { describe, expect, it } from 'vitest';
import { HOME } from '../src/engine/path';
import { KNOWN_COMMANDS, runLine } from '../src/engine/shell';
import type { World } from '../src/engine/types';
import { buildVfs } from '../src/engine/vfs';
import { Game } from '../src/game/game';
import { LEVELS, type Level } from '../src/game/levels';

const KNOWN_SET = new Set(KNOWN_COMMANDS);

/** 檢查單一指令名稱（或 git 子指令）是否被模擬器實際支援。 */
function isCommandSupported(cmd: string, gitSub?: string): boolean {
  if (!KNOWN_SET.has(cmd)) return false;
  if (cmd !== 'git' || !gitSub) return true;
  if (gitSub === 'init' || gitSub === 'help' || gitSub === 'version' || gitSub === '--version' || gitSub === '--help' || gitSub === '-h') {
    return true;
  }
  // 用暫時儲存庫探測 runGit，避免寫死子指令白名單而在未來新增指令時漏檢
  const w: World = { fs: buildVfs(HOME, { 'a.txt': 'x\n' }), cwd: HOME, git: null };
  runLine(w, 'git init');
  const r = runLine(w, `git ${gitSub}`);
  const errText = r.lines.map((l) => l.text).join('\n');
  return !errText.includes('不是 git 指令');
}

/** 從一行指令文字擷取各段（管線、&&、; 分隔）的指令名稱與 git 子指令。 */
function extractFromCommandLine(line: string): Array<{ cmd: string; gitSub?: string; raw: string }> {
  const results: Array<{ cmd: string; gitSub?: string; raw: string }> = [];
  // 去掉引號內字串避免把字串參數誤當分隔符
  const stripped = line.replace(/"[^"]*"|'[^']*'/g, '""');
  for (const part of stripped.split(/\||&&|;/)) {
    const tokens = part.trim().split(/\s+/).filter(Boolean);
    if (!tokens.length) continue;
    const cmd = tokens[0];
    if (!/^[a-zA-Z][a-zA-Z0-9_-]*$/.test(cmd)) continue;
    if (cmd === 'git') {
      const sub = tokens[1] && !tokens[1].startsWith('-') ? tokens[1] : undefined;
      results.push({ cmd, gitSub: sub, raw: part.trim() });
    } else {
      results.push({ cmd, raw: part.trim() });
    }
  }
  return results;
}

/** 從中文提示文字裡找出「反引號指令」、「git <子指令>」與「輸入／用 <指令>」提到的指令。 */
function extractFromHint(hint: string): Array<{ cmd: string; gitSub?: string; raw: string }> {
  const found: Array<{ cmd: string; gitSub?: string; raw: string }> = [];
  // 1. 反引號包起來的片段，例如 `git restore --staged file`
  for (const m of hint.matchAll(/`([^`]+)`/g)) {
    const snippet = m[1].trim();
    if (/^[a-zA-Z]/.test(snippet)) found.push(...extractFromCommandLine(snippet));
  }
  // 2. 明確出現的 git <subcommand>
  for (const m of hint.matchAll(/\bgit\s+([a-z][a-z-]*)\b/g)) {
    found.push({ cmd: 'git', gitSub: m[1], raw: m[0] });
  }
  // 3. 「輸入 <cmd>」或「用 <cmd>」後接的英文指令名（排除檔名如 .env / note.txt）
  for (const m of hint.matchAll(/(?:輸入|執行|改用|先用|再用|用)\s+([a-z][a-z0-9_-]*)(?![a-zA-Z0-9_.-])/g)) {
    const word = m[1];
    if (word === 'git') continue; // 已由規則 2 處理
    found.push({ cmd: word, raw: m[0] });
  }
  return found;
}

function checkLevelCommands(level: Level): string[] {
  const unsupported: string[] = [];
  const check = (source: string, refs: Array<{ cmd: string; gitSub?: string; raw: string }>) => {
    for (const ref of refs) {
      if (!isCommandSupported(ref.cmd, ref.gitSub)) {
        const label = ref.gitSub ? `${ref.cmd} ${ref.gitSub}` : ref.cmd;
        unsupported.push(`[${source}] 不支援「${label}」（原文：${ref.raw}）`);
      }
    }
  };

  for (const cmd of level.solution) check('solution', extractFromCommandLine(cmd));
  for (const cmd of level.quick) check('quick', extractFromCommandLine(cmd));
  for (const item of level.learned) {
    if (/^[a-zA-Z]/.test(item)) check('learned', extractFromCommandLine(item));
  }
  for (const [i, hint] of level.hints.entries()) {
    check(`hints[${i}]`, extractFromHint(hint));
  }
  return unsupported;
}

describe('QA 關卡檢核：標準解法與提示指令一致性', () => {
  it('至少有一關以上可檢查', () => {
    expect(LEVELS.length).toBeGreaterThan(0);
  });

  for (const level of LEVELS) {
    describe(`${level.id} ${level.title}`, () => {
      it('標準解法每步皆有效，且能在 par 步內實際過關', () => {
        expect(level.solution.length).toBeGreaterThan(0);
        expect(level.solution.length).toBeLessThanOrEqual(level.par);

        const game = new Game(level.id);
        game.start(level);
        game.evaluate();
        expect(game.allDone()).toBe(false);

        let completed = false;
        for (let i = 0; i < level.solution.length; i++) {
          const cmd = level.solution[i];
          const next = level.solution[i + 1] ?? '';
          const res = game.run(cmd);
          const errText = res.lines.filter((l) => l.kind === 'err').map((l) => l.text).join('\n');
          expect(errText, `指令「${cmd}」回報未知指令`).not.toContain('找不到指令');
          expect(errText, `指令「${cmd}」回報未知 git 子指令`).not.toContain('不是 git 指令');
          expect(res.incomplete, `指令「${cmd}」語法未完成`).toBeFalsy();
          // 教學關（例如 bash-1-3）可能刻意執行失敗指令再立刻用 $? 觀察結束碼
          const checksExitCodeNext = /\$\{?\?\}?/.test(next);
          if (!checksExitCodeNext) {
            expect(res.ok, `標準解法步驟「${cmd}」執行失敗：${errText}`).toBe(true);
          }
          if (res.completed) completed = true;
        }

        const unfinished = level.objectives.filter((_, i) => !game.done[i]).map((o) => o.text);
        expect(unfinished).toEqual([]);
        expect(game.allDone()).toBe(true);
        expect(completed).toBe(true);
      });

      it('提示、快捷按鈕、學習清單與解法提到的指令在模擬器裡都有支援', () => {
        expect(level.hints.length).toBeGreaterThanOrEqual(level.objectives.length);
        expect(checkLevelCommands(level)).toEqual([]);
      });
    });
  }
});

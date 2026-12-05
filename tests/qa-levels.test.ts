/**
 * QA：關卡完整性檢核。
 * 驗證目前所有關卡（包含未來改為 JSON 載入後的關卡）：
 * 1. 每一關的標準解法都能實際過關且不超過標準步數（par），每一步都不出現「找不到指令」。
 *    解法裡刻意示範的失敗步驟（例如先 cat 看到 Permission denied、先 merge 製造衝突、先驗證失敗再修正）
 *    只有在後面真的有補救步驟時才允許失敗。
 * 2. 每一關提示（hints）、快捷指令（quick）、學習項目（learned）提到的指令都在模擬器裡有支援；
 *    關卡自己定義的別名、函式與 PATH 裡的自訂工具也算支援。
 */
import { describe, expect, it } from 'vitest';
import { HOME, join } from '../src/engine/path';
import { KNOWN_COMMANDS, runLine } from '../src/engine/shell';
import type { World } from '../src/engine/types';
import { buildVfs } from '../src/engine/vfs';
import { Game } from '../src/game/game';
import { LEVELS, type Level } from '../src/game/levels';

const KNOWN_SET = new Set(KNOWN_COMMANDS);

/** Bash 保留字：出現在指令開頭時，真正的指令在後面（或整段是迴圈／條件的標頭）。 */
const PREFIX_KEYWORDS = new Set(['if', 'then', 'else', 'elif', 'do', 'while', 'until', '!', 'time']);
const HEADER_KEYWORDS = new Set(['for', 'case', 'select', 'function', 'in', 'done', 'fi', 'esac']);

type Ref = { cmd: string; gitSub?: string; raw: string };

/** 檢查單一指令名稱（或 git 子指令）是否被模擬器實際支援。 */
function isCommandSupported(cmd: string, gitSub: string | undefined, dynamicNames: Set<string>): boolean {
  if (dynamicNames.has(cmd) && !gitSub) return true;
  if (!KNOWN_SET.has(cmd)) return false;
  if (cmd !== 'git' || !gitSub) return true;
  return isGitSubSupported(gitSub);
}

function isGitSubSupported(gitSub: string): boolean {
  if (['init', 'help', 'version', '--version', '--help', '-h'].includes(gitSub)) return true;
  // 用暫時儲存庫探測 runGit，避免寫死子指令白名單而在未來新增指令時漏檢
  const w: World = { fs: buildVfs(HOME, { 'a.txt': 'x\n' }), cwd: HOME, git: null };
  runLine(w, 'git init');
  const r = runLine(w, `git ${gitSub}`);
  const errText = r.lines.map((l) => l.text).join('\n');
  return !errText.includes('不是 git 指令');
}

/** 從一行（或多行）指令文字擷取各段的指令名稱與 git 子指令。 */
function extractFromCommandLine(text: string): Ref[] {
  const results: Ref[] = [];
  // 這裡文件（<<）的內容是資料，不是指令：只看第一行
  const firstLineOnly = /<<-?\s*['"]?\w+/.test(text) ? text.split('\n')[0] : text;
  for (const rawLine of firstLineOnly.split('\n')) {
    // 去掉引號內字串與函式定義的 name() 寫法，避免把字串或函式名稱誤當指令
    const stripped = rawLine
      .replace(/"[^"]*"|'[^']*'/g, '""')
      .replace(/\b[A-Za-z_][\w-]*\s*\(\)/g, ' ');
    for (const part of stripped.split(/\|\||&&|\||;|\$\(|`|\(|\)|\{|\}/)) {
      const tokens = part.trim().split(/\s+/).filter(Boolean);
      // 跳過開頭的變數指派（A=1 cmd）與 if／while／do 這類前置保留字
      while (tokens.length && (/^[A-Za-z_][A-Za-z0-9_]*\+?=/.test(tokens[0]) || PREFIX_KEYWORDS.has(tokens[0]))) tokens.shift();
      if (!tokens.length || HEADER_KEYWORDS.has(tokens[0])) continue;
      const cmd = tokens[0];
      // 指令名稱都是小寫開頭；大寫開頭的是概念（PATH、PID、Regex），. / [ $ 開頭的是路徑、條件或變數
      if (!/^[a-z][a-z0-9_.+-]*$/.test(cmd)) continue;
      if (cmd === 'git') {
        const sub = tokens[1] && !tokens[1].startsWith('-') ? tokens[1] : undefined;
        results.push({ cmd, gitSub: sub, raw: part.trim() });
      } else {
        results.push({ cmd, raw: part.trim() });
      }
    }
  }
  return results;
}

/** 從中文提示文字裡找出「反引號指令」、「git <子指令>」與「輸入／用 <指令>」提到的指令。 */
function extractFromHint(hint: string): Ref[] {
  const found: Ref[] = [];
  // 1. 反引號包起來的片段，例如 `git restore --staged file`
  for (const m of hint.matchAll(/`([^`]+)`/g)) {
    const snippet = m[1].trim();
    if (/^[a-zA-Z]/.test(snippet)) found.push(...extractFromCommandLine(snippet));
  }
  // 2. 明確出現的 git <subcommand>
  for (const m of hint.matchAll(/\bgit\s+([a-z][a-z-]*)\b/g)) {
    found.push({ cmd: 'git', gitSub: m[1], raw: m[0] });
  }
  // 3. 「輸入 <cmd>」「用 <cmd>」「打 <cmd>」後接的英文指令名。
  //    排除檔名與參照（.env、main~7、HEAD^、origin/main），以及「不要用 reset」這類否定句
  for (const m of hint.matchAll(/(不要|別|不用|不能|避免)?(?:輸入|執行|改用|先用|再用|用|再打|打)\s+([a-z][a-z0-9_-]*)(?![a-zA-Z0-9_.~^/@:-])/g)) {
    if (m[1]) continue;
    const word = m[2];
    if (word === 'git') continue; // 已由規則 2 處理
    if (PREFIX_KEYWORDS.has(word) || HEADER_KEYWORDS.has(word)) continue; // 「輸入 if [ ... ]」「輸入 for f in ...」
    found.push({ cmd: word, raw: m[0] });
  }
  return found;
}

/** 照解法玩完之後，關卡自己定義出來的別名、函式與 PATH 裡可執行的自訂工具。 */
function dynamicNamesOf(game: Game): Set<string> {
  const names = new Set<string>();
  const w = game.world;
  for (const k of Object.keys(w.sh?.aliases ?? {})) names.add(k);
  for (const k of Object.keys(w.sh?.funcs ?? {})) names.add(k);
  for (const dir of (w.sh?.vars.PATH ?? '').split(':').filter(Boolean)) {
    if (!w.fs.isDir(dir)) continue;
    for (const e of w.fs.children(dir)) {
      if (!e.dir && w.fs.can(join(dir, e.name), 'x', w.user)) names.add(e.name);
    }
  }
  return names;
}

function checkLevelCommands(level: Level, dynamicNames: Set<string>): string[] {
  const unsupported: string[] = [];
  const isGitLevel = level.stage.startsWith('git');
  const check = (source: string, refs: Ref[]) => {
    for (const ref of refs) {
      if (isCommandSupported(ref.cmd, ref.gitSub, dynamicNames)) continue;
      // Git 關卡的提示常寫「用 reset」「用 rebase」，指的是 git 子指令
      if (isGitLevel && !ref.gitSub && source.startsWith('hints') && isGitSubSupported(ref.cmd)) continue;
      const label = ref.gitSub ? `${ref.cmd} ${ref.gitSub}` : ref.cmd;
      unsupported.push(`[${source}] 不支援「${label}」（原文：${ref.raw}）`);
    }
  };

  for (const cmd of level.solution) check('solution', extractFromCommandLine(cmd));
  for (const cmd of level.quick) check('quick', extractFromCommandLine(cmd));
  // 學習清單是標籤（例如「awk {print $1, $3}」「awk 條件篩選」），只檢查開頭的指令名稱
  for (const item of level.learned) {
    if (/^[a-z]/.test(item)) check('learned', extractFromCommandLine(item).slice(0, 1));
  }
  for (const [i, hint] of level.hints.entries()) check(`hints[${i}]`, extractFromHint(hint));
  return unsupported;
}

/**
 * 解法裡刻意失敗的步驟是不是「示範」：後面要有對應的補救。
 * - 下一步立刻用 $? 觀察結束碼（bash-1-3、bash-3-3）
 * - 同一個指令（或前面加 sudo）稍後重跑並成功（先看到 Permission denied、先驗證失敗再修正）
 * - git 合併／cherry-pick／revert 產生衝突，後面有 git commit 或 --continue 收尾
 */
function isDemonstratedFailure(solution: string[], i: number, outText: string): boolean {
  const cmd = solution[i];
  const later = solution.slice(i + 1);
  if (/\$\{?\?\}?/.test(later[0] ?? '')) return true;
  if (later.some((c) => c === cmd || c === `sudo ${cmd}`)) return true;
  if (/^git\s/.test(cmd) && outText.includes('衝突') && later.some((c) => /^git (commit|merge --continue|rebase --continue|cherry-pick --continue|revert --continue)/.test(c))) {
    return true;
  }
  return false;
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
          const res = game.run(cmd);
          const allText = res.lines.map((l) => l.text).join('\n');
          const errText = res.lines.filter((l) => l.kind === 'err').map((l) => l.text).join('\n');
          expect(errText, `指令「${cmd}」回報未知指令`).not.toContain('找不到指令');
          expect(errText, `指令「${cmd}」回報未知 git 子指令`).not.toContain('不是 git 指令');
          expect(res.incomplete, `指令「${cmd}」語法未完成`).toBeFalsy();
          if (!res.ok) {
            expect(isDemonstratedFailure(level.solution, i, allText), `標準解法步驟「${cmd}」執行失敗，且後面沒有補救步驟：${errText}`).toBe(true);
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
        const game = new Game(level.id);
        game.start(level);
        for (const cmd of level.solution) game.run(cmd);
        expect(checkLevelCommands(level, dynamicNamesOf(game))).toEqual([]);
      });
    });
  }
});

describe('QA 關卡檢核：檢核規則本身', () => {
  it('會抓出拼錯或不存在的指令，不會把關鍵字、變數與概念當成指令', () => {
    const names = (s: string) => extractFromCommandLine(s).map((r) => (r.gitSub ? `${r.cmd} ${r.gitSub}` : r.cmd));
    expect(names('if [ -f a ]; then echo ok; else echo no; fi')).toEqual(['echo', 'echo']);
    expect(names('for f in *.txt; do cat "$f"; done')).toEqual(['cat']);
    expect(names('N=3; while [ $N -gt 0 ]; do N=$((N - 1)); done')).toEqual([]);
    expect(names('brew() { echo "$1"; }')).toEqual(['echo']);
    expect(names('ERR=$(grep -c FAIL "$f" || true)')).toEqual(['grep', 'true']);
    expect(names('PATH')).toEqual([]);
    expect(names("cat << 'EOF' > a.sh\nnotacommand here\nEOF")).toEqual(['cat']);
    expect(names('git log --oneline | head -3')).toEqual(['git log', 'head']);
    const refs = extractFromHint('不要用 reset！先用 main~7，再輸入 lss 試試');
    expect(refs.map((r) => r.cmd)).toEqual(['lss']);
    expect(isCommandSupported('lss', undefined, new Set())).toBe(false);
    expect(isCommandSupported('ll', undefined, new Set(['ll']))).toBe(true);
  });

  it('只有後面有補救步驟時，失敗步驟才算刻意示範', () => {
    expect(isDemonstratedFailure(['cat a.txt', 'chmod +r a.txt', 'cat a.txt'], 0, '')).toBe(true);
    expect(isDemonstratedFailure(['cat /root/x', 'sudo cat /root/x'], 0, '')).toBe(true);
    expect(isDemonstratedFailure(['./run.sh', 'echo $?'], 0, '')).toBe(true);
    expect(isDemonstratedFailure(['git merge f', 'git add .', 'git commit -m m'], 0, '衝突（內容）')).toBe(true);
    expect(isDemonstratedFailure(['cat nope.txt', 'ls'], 0, '')).toBe(false);
    expect(isDemonstratedFailure(['git merge f', 'git log'], 0, '衝突')).toBe(false);
  });
});

import { afterEach, describe, expect, it } from 'vitest';
import { explainError } from '../src/engine/explain';
import { HOME, join } from '../src/engine/path';
import { runLine } from '../src/engine/shell';
import type { World } from '../src/engine/types';
import { buildVfs } from '../src/engine/vfs';
import { VimSession } from '../src/engine/vim';
import { Game } from '../src/game/game';
import { LEVELS } from '../src/game/levels';
import { getLocale, setLocale } from '../src/i18n/locale';

const defaultLocale = getLocale();
const han = /\p{Script=Han}/u;

afterEach(() => setLocale(defaultLocale));

function makeWorld(files: Record<string, string> = {}): World {
  return { fs: buildVfs(HOME, files), cwd: HOME, git: null };
}

function output(world: World, input: string): string {
  return runLine(world, input).lines.map(({ text }) => text).join('\n');
}

describe('engine locale', () => {
  const cases = [
    { setup: '', input: 'nosuchcmd', status: 127, zh: '找不到指令', en: 'command not found', title: 'Command not found' },
    { setup: '', input: 'echo "unfinished', status: undefined, zh: '引號沒有成對', en: 'Unclosed quote', title: 'Unclosed quote' },
    { setup: 'set -u', input: 'echo "$MISSING"', status: 1, zh: '變數沒有設定', en: 'unbound variable', title: 'Variable is unset' },
    { setup: '', input: 'git status', status: 128, zh: '不是 Git 儲存庫', en: 'not a git repository', title: 'There is no Git repository' },
    { setup: 'git init', input: 'git commit -m sample', status: 1, zh: '沒有加入任何變更到提交', en: 'no changes added to commit', title: 'Changes are not staged' },
    { setup: '', input: 'docker run -p invalid nginx:alpine', status: 125, zh: '無效的埠號映射', en: 'Invalid port mapping' },
    { setup: '', input: 'curl -s http://unavailable.invalid', status: 6, zh: '無法連線', en: 'Could not connect', title: 'URL unavailable' },
    { setup: '', input: 'check_yaml invalid.yml', status: 1, zh: 'YAML 驗證失敗', en: 'YAML validation failed', title: 'Invalid YAML' },
  ];

  it.each(cases)('localizes $input and keeps the same exit status', ({ setup, input, status, zh, en, title }) => {
    const files = { 'invalid.yml': 'name:test\n' };
    const reports = (['zh-TW', 'en'] as const).map((locale) => {
      setLocale(locale);
      const world = makeWorld(files);
      if (setup) runLine(world, setup);
      const result = runLine(world, input);
      expect(result.ok).toBe(false);
      const stderr = result.lines.map((line) => line.text).join('\n');
      if (status === undefined) {
        expect(result.incomplete).toBeFalsy();
      }
      expect(world.sh?.status).toBe(status);
      const explanation = title ? explainError({ input, stderr, exitCode: status ?? 1, cwd: HOME }) : null;
      return { stderr, explanation, events: result.events };
    });

    expect(reports[0].stderr).toContain(zh);
    expect(reports[1].stderr).toContain(en);
    expect(reports[1].stderr).not.toMatch(han);
    expect(reports[1].events).toEqual(reports[0].events);
    if (title) {
      expect(reports[0].explanation?.title).toMatch(han);
      expect(reports[1].explanation?.title).toContain(title);
      expect(Object.values(reports[1].explanation!).join(' ')).not.toMatch(han);

      // A locale switch can leave an older diagnostic in terminal history.
      const older = explainError({ input, stderr: reports[0].stderr, exitCode: status ?? 1, cwd: HOME });
      expect(older).toEqual(reports[1].explanation);
    }
  });

  it('explains an empty commit when the terminal only passes stderr', () => {
    setLocale('en');
    const world = makeWorld();
    runLine(world, 'git init');
    const input = 'git commit -m sample';
    const result = runLine(world, input);
    const stderr = result.lines.filter(({ kind }) => kind === 'err' || kind === 'warn').map(({ text }) => text).join('\n');
    expect(stderr).toBe('');
    expect(explainError({ input, stderr, exitCode: world.sh!.status, cwd: HOME })?.title).toBe('Nothing staged to commit');
  });

  it('preserves file names, file content, shell data, and Git messages', () => {
    setLocale('en');
    const world = makeWorld({ '玩家.txt': '找不到指令\n' });
    expect(output(world, 'echo "找不到指令"')).toBe('找不到指令');
    expect(output(world, 'cat 玩家.txt')).toBe('找不到指令');
    expect(output(world, 'head -1 玩家.txt | wc -l')).toMatch(/^\s*1\s*$/);
    expect(output(world, 'git init')).toContain('Initialized empty Git repository');
    expect(output(world, 'git add 玩家.txt')).toContain('Staged: 玩家.txt');
    expect(output(world, 'git commit -m "不支援的選項"')).toContain('不支援的選項');
    expect(output(world, 'git log --oneline')).toContain('不支援的選項');
    expect(world.fs.read(join(HOME, '玩家.txt'))).toBe('找不到指令\n');
  });

  it('localizes warnings without echoing credentials or removing protected files', () => {
    setLocale('en');
    const world = makeWorld({ 'artifact.txt': 'original\n' });
    world.protect = { remove: [join(HOME, 'artifact.txt')], move: [], overwrite: [] };
    const blocked = output(world, 'rm artifact.txt');
    expect(blocked).toContain('protected artifact');
    expect(explainError({ input: 'rm artifact.txt', stderr: blocked, exitCode: 1, cwd: HOME })?.title).toContain('protected');
    const password = 'galaxy-kettle';
    const input = `curl -u learner:${password} http://localhost`;
    const warning = output(world, input);
    expect(warning).toContain('Security warning');
    expect(warning).not.toContain(password);
    expect(explainError({ input, stderr: warning, exitCode: 1, cwd: HOME })?.title).toContain('credentials');
    expect(world.fs.read(join(HOME, 'artifact.txt'))).toBe('original\n');
  });

  it('keeps simulated Docker traffic offline and preserves command output across locales', () => {
    const exercise = (locale: 'zh-TW' | 'en') => {
      setLocale(locale);
      const world = makeWorld();
      expect(runLine(world, 'docker run -d --name web -p 8080:80 nginx:alpine').ok).toBe(true);
      const body = output(world, 'curl -s http://localhost:8080/health');
      const logs = output(world, 'docker logs web');
      expect(logs).toContain('GET /health');
      return { body, logs };
    };
    expect(exercise('en')).toEqual(exercise('zh-TW'));
  });

  it('renders an open Vim session in the selected language', () => {
    setLocale('zh-TW');
    const vim = new VimSession({ path: '/玩家.txt', displayName: '玩家.txt', content: '第一行\n第二行\n', readonly: true });
    expect(vim.statusMsg).toContain('[唯讀]');
    setLocale('en');
    expect(vim.statusMsg).toBe('"玩家.txt" [Read-only]');
    vim.handleKey(':');
    vim.insertText('w');
    vim.handleKey('Enter');
    expect(vim.statusMsg).toContain("E45: '玩家.txt' is read-only");
    expect(vim.lines).toEqual(['第一行', '第二行']);
    setLocale('zh-TW');
    expect(vim.statusMsg).toContain('為唯讀檔案');
  });

  it.each(LEVELS.map((level) => [level.id, level] as const))(
    'preserves reference-solution outcomes in %s across locales',
    (_id, level) => {
      const replay = (locale: 'zh-TW' | 'en') => {
        setLocale(locale);
        const game = new Game(level.id);
        game.start(level);
        return level.solution.map((command) => {
          const { ok, incomplete, completed, newlyDone } = game.run(command);
          return { ok, incomplete, completed, newlyDone };
        });
      };
      const zh = replay('zh-TW');
      expect(zh.some((step) => step.completed)).toBe(true);
      expect(replay('en')).toEqual(zh);
    },
  );
});

import { afterEach, describe, expect, it } from 'vitest';
import extraScenariosPack from '../public/packs/extra-scenarios.json';
import { complete } from '../src/engine/complete';
import { lintYaml } from '../src/engine/extra-commands';
import { HOME } from '../src/engine/path';
import { runLine } from '../src/engine/shell';
import type { World } from '../src/engine/types';
import { buildVfs } from '../src/engine/vfs';
import { parseDynamicPack } from '../src/game/content-loader';
import { setLocale } from '../src/i18n/locale';

function makeWorld(files: Record<string, string>): World {
  const fs = buildVfs('/', files);
  return { fs, cwd: HOME, git: null };
}

function outText(res: ReturnType<typeof runLine>): string {
  return res.lines.map((l) => l.text).join('\n');
}

function exitCode(w: World): number {
  return Number(runLine(w, 'echo $?').lines[0]?.text);
}

afterEach(() => {
  setLocale('zh-TW');
});

describe('yamllint 離線 YAML 語法檢查指令', () => {
  it('合法 YAML（含巢狀、清單、URL、引號冒號、多行區塊與多文件）回傳退出碼 0（繁中／EN）', () => {
    const validYaml = [
      '---',
      'name: ShellQuest CI',
      'url: https://beacon.shellandia/api',
      'services:',
      '  web:',
      '    image: nginx:alpine',
      '    ports:',
      '      - "8080:80"',
      '    steps:',
      '      - name: Checkout',
      '        run: echo "ok"',
      '      - name: Test',
      '        run: |',
      '          npm test',
      '          echo done',
      '',
    ].join('\n');
    const w = makeWorld({ 'home/apprentice/good.yml': validYaml });

    setLocale('zh-TW');
    const zh = runLine(w, 'yamllint good.yml');
    expect(zh.ok).toBe(true);
    expect(exitCode(w)).toBe(0);
    expect(outText(zh)).toContain('通過');

    setLocale('en');
    const en = runLine(w, 'yamllint good.yml');
    expect(en.ok).toBe(true);
    expect(exitCode(w)).toBe(0);
    expect(outText(en)).toContain('YAML syntax OK');
  });

  it("偵測 Tab 字元縮排並回報行號與 syntax error: found character '\\t'", () => {
    const bad = 'jobs:\n\tbuild: true\n';
    const w = makeWorld({ 'home/apprentice/tab.yml': bad });

    setLocale('zh-TW');
    const zh = runLine(w, 'yamllint tab.yml');
    expect(zh.ok).toBe(false);
    expect(exitCode(w)).toBe(1);
    expect(outText(zh)).toContain('2:1');
    expect(outText(zh)).toContain("syntax error: found character '\\t'");

    setLocale('en');
    const en = runLine(w, 'yamllint tab.yml');
    expect(en.ok).toBe(false);
    expect(exitCode(w)).toBe(1);
    expect(outText(en)).toContain("syntax error: found character '\\t'");
  });

  it('偵測鍵值冒號後缺空白（如 port:8080）與未閉合單／雙引號', () => {
    const bad = [
      'server:',
      '  port:8080',
      '  greeting: "hello world',
      "  tag: 'v1.0",
      '',
    ].join('\n');
    const w = makeWorld({ 'home/apprentice/syntax.yml': bad });

    const res = runLine(w, 'yamllint syntax.yml');
    expect(res.ok).toBe(false);
    expect(exitCode(w)).toBe(1);
    const text = outText(res);
    expect(text).toContain('2:');
    expect(text).toContain('colons');
    expect(text).toContain('3:');
    expect(text).toContain('4:');
    expect(text).toContain('quoted-strings');
  });

  it('偵測奇數縮排與縮排層級錯亂', () => {
    const bad = [
      'services:',
      '   api:',
      '      port: 3000',
      'name: app',
      '  stray: true',
      '',
    ].join('\n');
    const lint = lintYaml(bad);
    expect(lint.ok).toBe(false);
    expect(lint.issues.some((i) => i.line === 2 && i.rule === 'indentation')).toBe(true);
    expect(lint.issues.some((i) => i.line === 5 && i.rule === 'indentation')).toBe(true);
  });

  it('偵測同層重複 key，但允許不同清單項目出現相同鍵名', () => {
    const dup = [
      'env:',
      '  NODE_ENV: production',
      '  PORT: 8080',
      '  NODE_ENV: staging',
      '',
    ].join('\n');
    const w = makeWorld({ 'home/apprentice/dup.yml': dup });

    setLocale('zh-TW');
    const zh = runLine(w, 'yamllint dup.yml');
    expect(zh.ok).toBe(false);
    expect(exitCode(w)).toBe(1);
    expect(outText(zh)).toContain('4:');
    expect(outText(zh)).toContain('key-duplicates');

    setLocale('en');
    const en = runLine(w, 'yamllint dup.yml');
    expect(en.ok).toBe(false);
    expect(exitCode(w)).toBe(1);
    expect(outText(en)).toContain('duplication of key "NODE_ENV"');
  });

  it('空檔案印出警告（預設退出碼 0；加 --strict 退出碼 1）', () => {
    const w = makeWorld({ 'home/apprentice/empty.yml': '# only a comment\n\n' });

    const normal = runLine(w, 'yamllint empty.yml');
    expect(normal.ok).toBe(true);
    expect(exitCode(w)).toBe(0);
    expect(outText(normal)).toContain('warning');
    expect(outText(normal)).toContain('empty-file');

    const strict = runLine(w, 'yamllint --strict empty.yml');
    expect(strict.ok).toBe(false);
    expect(exitCode(w)).toBe(1);
    expect(outText(strict)).toContain('empty-file');
  });

  it('支援一次檢查多個檔案與驗證示範擴充包的損壞 CI YAML', () => {
    const parsed = parseDynamicPack(JSON.stringify(extraScenariosPack));
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;

    const sc = parsed.pack.scenarios[0];
    const w = makeWorld({
      ...sc.files,
      'home/apprentice/ci-lab/clean.yml': 'name: ok\nversion: 1\n',
    });
    w.cwd = sc.startDir;

    const res = runLine(w, 'yamllint clean.yml .github/workflows/ci.yml');
    expect(res.ok).toBe(false);
    expect(exitCode(w)).toBe(1);
    const txt = outText(res);
    expect(txt).toContain('clean.yml');
    expect(txt).toContain('.github/workflows/ci.yml');
    expect(txt).toContain("syntax error: found character '\\t'");
    expect(txt).toContain('colons');
    expect(txt).toContain('quoted-strings');
  });

  it('提供 tldr / man 文件說明與 Tab 自動補完', () => {
    const w = makeWorld({ 'home/apprentice/config.yml': 'a: 1\n' });

    const tldr = runLine(w, 'tldr yamllint');
    expect(tldr.ok).toBe(true);
    expect(outText(tldr)).toContain('yamllint');

    const man = runLine(w, 'man yamllint');
    expect(man.ok).toBe(true);
    expect(outText(man)).toContain('yamllint');

    expect(complete(w, 'yaml').value).toBe('yamllint ');
    expect(complete(w, 'yamllint --st').value).toBe('yamllint --strict ');
  });
});

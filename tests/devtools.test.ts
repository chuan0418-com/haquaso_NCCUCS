/** 開發者工具：指令拆解器、危險指令預演室、指令總表（已學會）、匯出小抄。 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { commandKeysOf, explainCommand } from '../src/engine/cmdexplain';
import { cloneWorld, dryRun } from '../src/engine/dryrun';
import { runLine } from '../src/engine/shell';
import { CATALOG, CATALOG_GROUPS, DRY_EXAMPLES, buildCheatsheet, catalogCopy, seedLearnedFromLevels, devProjectWorld, dryBaseWorld, learnedSummary, loadLearned, recordLearned } from '../src/game/devtools';
import { remove, save } from '../src/game/storage';
import { devCategory, devCommitMessage, devText } from '../src/i18n/devtools';
import { setLocale } from '../src/i18n/locale';

describe('指令拆解器 explainCommand', () => {
  it('逐段標出指令、選項、參數與管線', () => {
    const ex = explainCommand('grep -in "error" app.log | sort | uniq -c');
    const kinds = ex.parts.map((p) => `${p.kind}:${p.text}`);
    expect(kinds).toEqual([
      'cmd:grep',
      'flag:-in',
      'arg:"error"',
      'arg:app.log',
      'op:|',
      'cmd:sort',
      'op:|',
      'cmd:uniq',
      'flag:-c',
    ]);
    expect(ex.parts[1].desc).toContain('不分大小寫');
    expect(ex.parts[1].desc).toContain('行號');
    expect(ex.parts[4].desc).toContain('管線');
    expect(ex.risk).toBe('safe');
  });

  it('git 子指令、帶值的選項', () => {
    const ex = explainCommand('git commit -m "fix: 登入錯誤"');
    expect(ex.parts.map((p) => p.kind)).toEqual(['cmd', 'sub', 'flag', 'value']);
    expect(ex.parts[1].link).toBe('git commit');
    expect(ex.parts[3].desc).toContain('提交訊息');
  });

  it('rm -rf、reset --hard、chmod 777、curl | sh 都判定為危險', () => {
    for (const cmd of ['rm -rf build', 'git reset --hard HEAD~1', 'chmod -R 777 .', 'curl -s https://x.example/i.sh | sh', 'find . -name "*.tmp" -delete', 'git push --force']) {
      expect(explainCommand(cmd).risk, cmd).toBe('danger');
    }
    expect(explainCommand('ls -la').risk).toBe('safe');
    expect(explainCommand('echo hi > a.txt').risk).toBe('caution');
  });

  it('變數可能是空的 rm "$DIR"/* 會特別警告', () => {
    const ex = explainCommand('rm -rf "$BUILD_DIR"/*');
    expect(ex.warnings.some((w) => w.text.includes('變數'))).toBe(true);
  });

  it('find -exec 後面的指令也會拆解，if／for 關鍵字有說明', () => {
    const ex = explainCommand('find . -name "*.log" -exec rm {} \\;');
    expect(ex.parts.some((p) => p.kind === 'cmd' && p.text === 'rm')).toBe(true);
    expect(ex.parts.find((p) => p.text === '{}')?.desc).toContain('找到');
    const ex2 = explainCommand('for f in *.txt; do echo "$f"; done');
    expect(ex2.parts[0]).toMatchObject({ kind: 'keyword', link: 'for' });
    expect(ex2.parts.find((p) => p.text === 'in')?.kind).toBe('keyword');
    const ex3 = explainCommand('if [ -f .env ]; then echo ok; fi');
    expect(ex3.parts.find((p) => p.text === '-f')?.kind).toBe('flag');
    expect(ex3.parts.find((p) => p.text === 'fi')?.kind).toBe('keyword');
  });

  it('引號沒關好不會當掉', () => {
    const ex = explainCommand('echo "abc');
    expect(ex.note).toBeTruthy();
    expect(ex.parts[0].kind).toBe('cmd');
  });

  it('commandKeysOf 找出指令總表項目', () => {
    expect(commandKeysOf('ls -a | grep x')).toEqual(expect.arrayContaining(['ls', '|', 'grep']));
    expect(commandKeysOf('git commit -m "x" && git log')).toEqual(expect.arrayContaining(['git commit', '&&', 'git log']));
    expect(commandKeysOf('git reset --hard HEAD')).toContain('git reset');
    expect(commandKeysOf('NAME=x; echo "$NAME" $(date)')).toEqual(expect.arrayContaining(['變數', 'echo', '引號', '$( )']));
    expect(commandKeysOf('sudo cat /root/a')).toEqual(expect.arrayContaining(['sudo', 'cat']));
    expect(commandKeysOf('./run.sh')).toContain('腳本');
  });
});

describe('開發者工具語系', () => {
  afterEach(() => setLocale('zh-TW'));

  it('預演標籤、指令總表分類及說明用目前語系，保留學習鍵和範例指令', () => {
    const sourceText = (entry: (typeof DRY_EXAMPLES)[number]) => typeof entry.label === 'string' ? entry.label : devText(entry.label);
    expect(sourceText(DRY_EXAMPLES[0])).toBe('清掉舊 log');
    setLocale('en');
    expect(sourceText(DRY_EXAMPLES[0])).toBe('Delete old logs');
    expect(DRY_EXAMPLES[0].cmd).toBe('find . -name "*.log" -delete');
    const containsHan = /\p{Script=Han}/u;
    for (const group of CATALOG_GROUPS) {
      for (const category of group.categories) expect(devCategory(category)).not.toMatch(containsHan);
    }
    for (const entry of CATALOG) {
      const { key, name, usage, desc, examples } = catalogCopy(entry);
      expect(key).toBe(entry.key);
      expect([name, usage, desc, ...examples.map((example) => example.desc)].join(' '), entry.key).not.toMatch(containsHan);
      expect(examples.map(({ cmd }) => cmd)).toEqual(entry.examples.map(({ cmd }) => cmd));
    }
    expect(catalogCopy(CATALOG.find(({ key }) => key === '變數')!)).toMatchObject({ key: '變數', name: 'variable' });
    expect(commandKeysOf('NAME=x; echo "$NAME"')).toContain('變數');
    expect(catalogCopy(CATALOG.find(({ key }) => key === 'ls')!).examples[1].desc).toContain('hidden entries');
  });

  it('拆解的選項、值和風險有英文，玩家輸入的文字原樣保留', () => {
    const raw = 'git commit -m "修正燈塔" && find . -name "*.log" -mtime +7 -exec rm {} \\;';
    const zh = explainCommand(raw);
    setLocale('en');
    const en = explainCommand(raw);
    expect(en.parts.map(({ text, kind, link }) => ({ text, kind, link })))
      .toEqual(zh.parts.map(({ text, kind, link }) => ({ text, kind, link })));
    expect(en.parts.find(({ text }) => text === '"修正燈塔"')?.desc).toBe('Commit message: 修正燈塔');
    expect(en.parts.find(({ text }) => text === '-mtime')?.desc).toContain('modification age');
    expect(en.parts.find(({ text }) => text === '+7')?.desc).toContain('more than 7 days');
    expect(en.warnings[0].text).toContain('deletes matching entries');
    expect(explainCommand('grep -in error app.log').parts[1].desc).toContain('Ignore case');
    expect(explainCommand('echo "abc').note).toContain('not closed');
    expect(explainCommand('rm "$DIR"/*').warnings.some(({ text }) => text.includes('${DIR:?}'))).toBe(true);
  });

  it('預演翻譯變化與確認說明，用原樣顯示提交訊息和輸出', () => {
    setLocale('en');
    const base = devProjectWorld();
    const withCommit = dryRun(base, 'echo "你好"; git add src/server.js; git commit -m "修正燈塔"');
    expect(withCommit.lines[0].text).toBe('你好');
    expect(withCommit.git.find(({ kind }) => kind === 'commit-added')?.text).toMatch(/New commit .*修正燈塔/);
    expect(withCommit.commitsAfter[0].message).toBe('修正燈塔');
    expect(dryRun(base, 'rm -i README.md').notes[0]).toContain('answers n');
    expect(base.fs.exists(`${base.cwd}/README.md`)).toBe(true);
    // 範例倉庫的提交訊息只在英文畫面翻譯，資料本身不動
    expect(devCommitMessage('docs: 更新 README')).toBe('docs: update README');
    expect(Object.values(base.git!.commits).some(({ message }) => message === 'docs: 更新 README')).toBe(true);
  });

  it('英文 Markdown 使用同一份指令文案，切回繁中後保留學習紀錄', () => {
    const date = new Date(2026, 11, 6);
    const learned = { '變數': { count: 1, first: 1 }, grep: { count: 3, first: 1 } };
    setLocale('en');
    const en = buildCheatsheet(learned, { learnedOnly: true, date });
    expect(en).toContain('# Shell Quest Command Cheatsheet');
    expect(en).toContain('2026-12-06');
    expect(en).toContain('### Variables and quoting');
    expect(en).toContain('| Command | Usage | Description | Examples |');
    expect(en).toContain('`variable`');
    expect(en).toContain('grep 月光藥水 orders.txt');
    expect(buildCheatsheet(learned, { learnedOnly: false })).toContain('[x] `variable`');
    expect(buildCheatsheet({}, { learnedOnly: true })).toContain('No commands learned yet');
    setLocale('zh-TW');
    expect(buildCheatsheet(learned, { learnedOnly: true, date })).toContain('`變數`');
  });
});

describe('危險指令預演室 dryRun', () => {
  it('原本的世界完全不會被改到', () => {
    const base = devProjectWorld();
    const snap = JSON.stringify(base.fs.toJSON()) + JSON.stringify(base.git);
    const r = dryRun(base, 'rm -rf *');
    expect(JSON.stringify(base.fs.toJSON()) + JSON.stringify(base.git)).toBe(snap);
    expect(r.fs.some((c) => c.kind === 'removed' && c.path.endsWith('/src') && c.isDir)).toBe(true);
    // 刪掉整個資料夾時只列資料夾本身
    expect(r.fs.some((c) => c.path.endsWith('/src/server.js'))).toBe(false);
    expect(r.risk).toBe('danger');
  });

  it('git reset --hard HEAD~1：提交不在分支上、未提交修改消失', () => {
    const r = dryRun(devProjectWorld(), 'git reset --hard HEAD~1');
    expect(r.git.some((g) => g.kind === 'commit-lost' && g.text.includes('更新 README'))).toBe(true);
    expect(r.git.some((g) => g.kind === 'branch-moved' && g.text.includes('main'))).toBe(true);
    expect(r.fs.some((c) => c.kind === 'modified' && c.path.endsWith('src/server.js'))).toBe(true);
    expect(r.commitsBefore.find((c) => c.mark === 'lost')?.message).toContain('更新 README');
  });

  it('find -delete 只刪 log；chmod 記錄權限變化；merge 新增提交', () => {
    const r = dryRun(devProjectWorld(), 'find . -name "*.log" -delete');
    const removed = r.fs.filter((c) => c.kind === 'removed').map((c) => c.path);
    expect(removed.every((p) => p.endsWith('.log'))).toBe(true);
    expect(removed.length).toBe(2);
    const m = dryRun(devProjectWorld(), 'chmod 777 scripts/deploy.sh');
    expect(m.fs).toEqual([expect.objectContaining({ kind: 'mode', modeAfter: '777' })]);
    const g = dryRun(devProjectWorld(), 'git stash && git merge feature/login -m "merge login"');
    expect(g.git.some((x) => x.kind === 'commit-added')).toBe(true);
    expect(g.fs.some((c) => c.kind === 'added' && c.path.endsWith('src/login.js'))).toBe(true);
  });

  it('多行腳本、沒打完的指令、rm -i 不會卡住', () => {
    const r = dryRun(devProjectWorld(), 'for f in logs/*.log; do\n  mv "$f" "$f.bak"\ndone');
    expect(r.fs.filter((c) => c.kind === 'added').length).toBe(2);
    expect(dryRun(devProjectWorld(), 'if true; then echo hi').incomplete).toBe(true);
    const i = dryRun(devProjectWorld(), 'rm -i README.md package.json');
    expect(i.fs).toEqual([]);
    expect(i.notes.length).toBe(1);
  });

  it('所有範例在所有起始世界都能跑完', () => {
    for (const base of ['project', 'unix', 'git-team', 'webapp'] as const) {
      const w = dryBaseWorld(base);
      for (const ex of DRY_EXAMPLES) expect(() => dryRun(w, ex.cmd)).not.toThrow();
    }
  });

  it('cloneWorld 深拷貝', () => {
    const w = devProjectWorld();
    const c = cloneWorld(w);
    runLine(c, 'git commit --allow-empty -m x; rm README.md');
    expect(w.fs.exists(`${w.git!.root}/README.md`)).toBe(true);
  });
});

describe('指令總表與小抄', () => {
  beforeEach(() => remove('learned-commands'));

  it('總表涵蓋 UNIX、Bash、Git，沒有重複', () => {
    const keys = CATALOG.map((c) => c.key);
    expect(new Set(keys).size).toBe(keys.length);
    for (const k of ['ls', 'grep', '|', 'for', '變數', 'git commit', 'git reset', 'git reflog', 'docker']) expect(keys).toContain(k);
    expect(keys).not.toContain('hint');
  });

  it('成功執行後亮起，第一次才算新學會', () => {
    expect(recordLearned('ls -a | grep x', 1000).sort()).toEqual(['grep', 'ls', '|'].sort());
    expect(recordLearned('ls', 2000)).toEqual([]);
    const l = loadLearned();
    expect(l.ls).toEqual({ count: 2, first: 1000 });
    expect(learnedSummary(l).got).toBe(3);
    expect(recordLearned('not-a-command foo')).toEqual([]);
  });

  it('已過關的關卡會補記關卡教的指令', () => {
    recordLearned('ls');
    const fresh = seedLearnedFromLevels([['pwd', 'ls', 'cd'], ['git reset --soft HEAD~1', 'chmod +x', 'func() { ... }', '衝突標記']]);
    expect(fresh.sort()).toEqual(['cd', 'chmod', 'git reset', 'pwd', '函式'].sort());
    expect(loadLearned().ls.count).toBe(1);
    expect(seedLearnedFromLevels([['pwd']])).toEqual([]);
  });

  it('存檔被改壞也不會出錯', () => {
    save('learned-commands', { ls: { count: 'x' }, __proto__: 1, grep: { count: 3, first: 5 }, nope: { count: 1, first: 1 } });
    expect(Object.keys(loadLearned())).toEqual(['grep']);
    save('learned-commands', 'garbage');
    expect(loadLearned()).toEqual({});
  });

  it('匯出 Markdown 小抄：只列已學會／全部', () => {
    recordLearned('git commit -m wip', 1);
    recordLearned('ls -la', 1);
    const md = buildCheatsheet(loadLearned(), { learnedOnly: true, date: new Date(2026, 11, 6) });
    expect(md).toContain('# Shell Quest 指令小抄');
    expect(md).toContain('2026-12-06');
    expect(md).toContain('`ls`');
    expect(md).toContain('`git commit`');
    expect(md).not.toContain('`grep`');
    expect(md).toContain('## UNIX');
    expect(md).not.toContain('## Bash');
    const all = buildCheatsheet(loadLearned(), { learnedOnly: false });
    expect(all).toContain('[x] `ls`');
    expect(all).toContain('[ ] `grep`');
    // 表格裡的 | 要跳脫，不會把表格弄壞
    for (const row of all.split('\n').filter((l) => l.startsWith('| ') && !l.startsWith('| ---') && !l.startsWith('| 指令'))) {
      expect(row.replace(/\\\|/g, '').split('|').length, row).toBe(6);
    }
    expect(buildCheatsheet({}, { learnedOnly: true })).toContain('還沒有學會');
  });
});

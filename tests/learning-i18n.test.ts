import { afterEach, describe, expect, it } from 'vitest';
import { Game } from '../src/game/game';
import { LEVELS } from '../src/game/levels';
import { FULL_HINTS_EN, RESCUE_HINTS_EN } from '../src/i18n/learning-hints-en';
import { setLocale } from '../src/i18n/locale';

afterEach(() => setLocale('zh-TW'));

function freshLevel(id: string): Game {
  const game = new Game(id);
  game.start(game.level);
  return game;
}

describe('English walkthroughs', () => {
  it('displays every English full hint in the same order as the original', () => {
    const game = new Game();
    expect(Object.keys(FULL_HINTS_EN).sort()).toEqual(LEVELS.map(({ id }) => id).sort());
    setLocale('en');
    for (const level of LEVELS) {
      const english = FULL_HINTS_EN[level.id];
      expect(english, level.id).toHaveLength(level.hints.length);
      game.start(level);
      const direction = game.nextHint();
      expect(direction, level.id).toContain('Current clue:');
      expect(direction, level.id).not.toMatch(/\p{Script=Han}/u);
      expect(game.nextHintLayer()).toBe(2);
      for (const [index, original] of level.hints.entries()) {
        const text = game.nextHint();
        expect(text, level.id).toBe(english?.[index]);
        expect(text, level.id).not.toBe(original);
      }
    }
  });

  it('keeps the hint tier, progress and player-written data when the language changes', () => {
    const game = freshLevel('bash-1-1');
    game.run('HERO=Apprentice');
    expect(game.nextHintLayer()).toBe(1);
    expect(game.nextHint()).toContain('目前的線索');
    setLocale('en');
    expect(game.nextHintLayer()).toBe(2);
    expect(game.nextHint()).toContain('SPELL=fireball');
    expect(game.done[0]).toBe(true);
    expect(game.world.sh?.vars.HERO).toBe('Apprentice');
    expect(game.commandCount).toBe(1);
    expect(game.usedHint).toBe(true);
    game.run('SPELL=fireball');
    game.run('echo "$HERO cast $SPELL"');
    expect(game.allDone()).toBe(true);
    expect(game.nextHint()).toBe('All clues completed!');
    setLocale('zh-TW');
    expect(game.nextHint()).toBe('所有線索都達成了！');
  });

  it('directs English Bash learners to documented names without expanding shell syntax', () => {
    const game = freshLevel('bash-1-1');
    setLocale('en');
    expect(game.nextHint()).toContain('tldr variable');
    expect(game.run('tldr variable').ok).toBe(true);
  });

  it.each([
    { id: 'unix-1-4', missing: '/home/apprentice/village/warehouse/kingdom_map.txt' },
    { id: 'unix-3-3', missing: '/tmp/mine_blueprint.txt' },
    { id: 'git-3-4', missing: '/srv/whitetower/chronicle/.env' },
  ])('shows recovery for $id in either language without charging a star', ({ id, missing }) => {
    const game = freshLevel(id);
    game.world.fs.remove(missing);
    expect(game.nextHint()).toContain('重新開始');
    setLocale('en');
    expect(game.nextHintLayer()).toBe(1);
    expect(game.nextHint()).toBe(RESCUE_HINTS_EN[id]);
    expect(game.hintIndex).toBe(0);
    expect(game.usedHint).toBe(false);
  });

  it.each([
    ['git-1-3', 'rough_doodle.txt'],
    ['git-1-4', '.env'],
  ])('shows recovery when %s commits the wrong file', (id, file) => {
    const game = freshLevel(id);
    expect(game.run(`git add ${file}`).ok).toBe(true);
    expect(game.run('git commit -m "Practice recovery"').ok).toBe(true);
    setLocale('en');
    expect(game.nextHintLayer()).toBe(1);
    expect(game.nextHint()).toBe(RESCUE_HINTS_EN[id]);
    expect(game.usedHint).toBe(false);
  });

  it.each([
    {
      id: 'unix-1-3',
      commands: ['cd empty_lot', 'mkdir potion_shed', 'cd potion_shed', 'touch ledger.txt', 'echo "Stardew grass: 3 bundles" > supply.txt', 'cat supply.txt'],
    },
    {
      id: 'unix-2-4',
      commands: ['grep ALERT patrol.log > report.txt', 'echo "Unusual gate scan suspect: shadow_cloak" >> report.txt', 'cat report.txt'],
    },
    {
      id: 'bash-1-2',
      commands: ['ITEM="Moonlight Potion"', 'PRICE=50', 'echo "$ITEM costs $PRICE Stardust Coins" > shop_sign.txt', "echo 'The price variable is $PRICE' > note.txt", 'cat shop_sign.txt', 'cat note.txt'],
    },
    {
      id: 'bash-1-3',
      commands: ['cat pantry/crystal.txt', 'echo $?', 'cat pantry/phoenix_ash.txt', 'echo $?', 'cd pantry && echo "Pantry opened"', 'cat phoenix_ash.txt || echo "Phoenix ash" >> missing.txt'],
    },
    {
      id: 'bash-1-4',
      commands: ['cat orders.txt', "COUNT=$(grep -Ei '月光藥水|Moonlight Potion' orders.txt | wc -l)", 'echo $((COUNT * 50))', 'echo "Moonlight Potion: $COUNT bottles; total $((COUNT * 50)) Stardust Coins" > daily_report.txt'],
    },
    {
      id: 'bash-2-3',
      commands: ['ls', 'for f in *.scroll; do echo "[Passed the Star Sigil review]" >> "$f"; done', 'grep Passed *.scroll'],
    },
    {
      id: 'bash-3-1',
      commands: ['brew() { echo "Brewing $2 bottles of $1"; }', 'brew "Moonlight Potion" 3', 'brew "Stardew Tea" 5 > brew_log.txt'],
    },
    {
      id: 'git-1-2',
      commands: ['echo "Second edict: Sweep Dawn Dew Camp every morning." >> edict.txt', 'git diff', 'git add edict.txt', 'git commit -m "Add the Dawn Dew Camp rule"', 'git log --oneline'],
    },
    {
      id: 'git-2-1',
      commands: ['git branch', 'git switch -c feat-lantern', 'echo "Wall lanterns: dim after midnight" > lantern_rule.txt', 'git add lantern_rule.txt', 'git commit -m "Try dim lanterns after midnight"', 'git switch main', 'cat lantern_rule.txt'],
    },
    {
      id: 'git-2-3',
      commands: ['git merge feat-festival', 'cat banner.txt', 'echo "Starlight Festival starts at 19:30 with fireworks" > banner.txt', 'git add banner.txt', 'git commit -m "Resolve festival start time conflict"'],
    },
  ])('accepts English input taught by the walkthrough for $id', ({ id, commands }) => {
    setLocale('en');
    const game = freshLevel(id);
    for (const command of commands) game.run(command);
    expect(game.allDone()).toBe(true);
  });
});

describe('Bilingual practice documents', () => {
  const readmes = {
    unix: ['/home/apprentice/README.txt'],
    bash: ['/opt/staracademy/sandbox/README.txt'],
    git: ['/srv/whitetower/sandbox/README.txt'],
    webapp: ['/home/apprentice/README.txt', '/srv/webapp/README.md'],
    'docker-deploy': ['/home/apprentice/README.txt', '/srv/docker-app/README.md'],
    'shell-auto': ['/home/apprentice/README.txt', '/workspace/README.txt'],
    incident: ['/home/apprentice/README.txt'],
    'git-team': ['/srv/whitetower/team-repo/README.md'],
  } as const;

  it.each(Object.entries(readmes))('ships English and Traditional Chinese in %s', (id, paths) => {
    const game = new Game();
    game.startSandbox(id as keyof typeof readmes);
    setLocale('en');
    for (const path of paths) {
      const result = game.run(`cat ${path}`);
      expect(result.ok, path).toBe(true);
      const [zh, en] = result.lines.map((line) => line.text).join('\n').split('--- English ---');
      expect(zh).toMatch(/\p{Script=Han}/u);
      expect(en).toMatch(/[a-z]{3,}/i);
      expect(en).not.toMatch(/\p{Script=Han}/u);
    }
    if (game.world.git) expect(game.run('git status --porcelain').ok).toBe(true);
  });

  it('preserves renamed and edited sandbox files after a language switch', () => {
    const game = new Game();
    game.startSandbox('bash');
    const cwd = game.world.cwd;
    expect(game.run('mv README.txt journal.txt').ok).toBe(true);
    expect(game.run('echo "我的備忘" >> journal.txt').ok).toBe(true);
    const saved = game.world.fs.toJSON();
    setLocale('en');
    expect(game.world.cwd).toBe(cwd);
    expect(game.world.fs.toJSON()).toEqual(saved);
    expect(game.run('cat journal.txt').lines.some((line) => line.text === '我的備忘')).toBe(true);
  });

  it('lets an English learner read the kingdom notice and clear the first level', () => {
    setLocale('en');
    const game = freshLevel('unix-1-1');
    for (const command of ['pwd', 'ls', 'cd village']) game.run(command);
    const result = game.run('cat royal_notice.txt');
    expect(result.lines.some((line) => line.text.includes('Captain Bran'))).toBe(true);
    expect(result.completed).toBe(true);
  });
});

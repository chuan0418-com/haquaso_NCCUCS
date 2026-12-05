import { describe, expect, it } from 'vitest';
import { Game } from '../src/game/game';
import { LEVELS, STAGES, levelById } from '../src/game/levels';

function play(id: string, cmds: string[]): Game {
  const game = new Game(id);
  game.start(levelById(id)!);
  for (const c of cmds) game.run(c);
  return game;
}

describe('關卡資料', () => {
  it('關卡編號不重複，章節都存在', () => {
    const ids = LEVELS.map((l) => l.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const l of LEVELS) {
      expect(STAGES.some((s) => s.id === l.stage)).toBe(true);
      expect(l.id.startsWith(l.stage + '-')).toBe(true);
    }
  });
});

describe('走錯路不會誤判過關', () => {
  it('git-1-2：把試做的薄荷一起提交不算', () => {
    const game = play('git-1-2', ['git status', 'git add .', 'git commit -m "全部"', 'git log']);
    expect(game.done[2]).toBe(false);
    expect(game.allDone()).toBe(false);
  });

  it('git-1-3：用一個 > 把菜單蓋掉不算', () => {
    const game = play('git-1-3', ['echo "芋頭鮮奶 60" > menu.txt']);
    expect(game.done[0]).toBe(false);
  });

  it('git-1-4：.env 進過存檔就不算，而且提示會叫玩家重新開始', () => {
    const game = play('git-1-4', ['ls -a', 'git add .', 'git commit -m "全部"', 'echo ".env" > .gitignore', 'git status', 'git add .gitignore', 'git commit -m "忽略"']);
    expect(game.done[3]).toBe(false);
    expect(game.nextHint()).toContain('重新開始');
  });

  it('--help：ls、grep、git commit 顯示說明，echo 照印字面', () => {
    const game = play('unix-1-1', []);
    const lsHelp = game.run('ls --help');
    expect(lsHelp.lines.map((l) => l.text).join('\n')).toContain('用法');
    const grepHelp = game.run('grep --help');
    expect(grepHelp.lines.map((l) => l.text).join('\n')).toContain('grep');
    const gitCommitHelp = game.run('git commit --help');
    expect(gitCommitHelp.lines.map((l) => l.text).join('\n')).toContain('git commit');
    const echoHelp = game.run('echo --help');
    expect(echoHelp.lines.map((l) => l.text)).toEqual(['--help']);
  });

  it('bash-1-1：= 兩邊有空格不算設定變數', () => {
    const game = play('bash-1-1', ['echo 你好', 'SHOP = 阿嬤珍奶']);
    expect(game.done[1]).toBe(false);
  });

  it('bash-1-2：沒加引號的 DRINK=珍珠 奶茶 不算', () => {
    const game = play('bash-1-2', ['DRINK=珍珠 奶茶']);
    expect(game.done[0]).toBe(false);
  });

  it('bash-1-3：只用分號不算學會 && 和 ||', () => {
    const game = play('bash-1-3', ['cd stall; echo 開店囉', 'echo 黑糖 >> shopping.txt']);
    expect(game.done[2]).toBe(false);
    expect(game.done[3]).toBe(false);
  });

  it('bash-1-4：杯數算錯不算', () => {
    const game = play('bash-1-4', ['cat orders.txt', 'CUPS=$(wc -l < orders.txt)', 'echo $((CUPS * 55))']);
    expect(game.done[1]).toBe(false);
    expect(game.done[2]).toBe(false);
  });

  it('多行指令：還沒打完不算一個指令，打完才執行', () => {
    const game = play('bash-1-1', []);
    expect(game.run('for t in 紅茶 綠茶').incomplete).toBe(true);
    expect(game.run('do').incomplete).toBe(true);
    expect(game.run('  echo $t').incomplete).toBe(true);
    const res = game.run('done');
    expect(res.lines.map((l) => l.text)).toEqual(['紅茶', '綠茶']);
    expect(game.commandCount).toBe(1);
    expect(game.history).toEqual(['for t in 紅茶 綠茶\ndo\n  echo $t\ndone']);
  });

  it('變數會存進存檔，重新載入還在', () => {
    const game = play('bash-1-1', ['SHOP=阿嬤珍奶']);
    const again = new Game('bash-1-1');
    expect(again.world.sh?.vars.SHOP).toBe('阿嬤珍奶');
    expect(game.world.sh?.vars.SHOP).toBe('阿嬤珍奶');
  });

  it('git-1-1：在家目錄 git init 也能繼續玩', () => {
    const game = play('git-1-1', ['git init', 'cd recipes', 'git add milk-tea.txt', 'git commit -m "第一版"']);
    expect(game.allDone()).toBe(true);
  });
});

describe('每一關都能照參考解法過關', () => {
  for (const level of LEVELS) {
    it(`${level.id} ${level.title}`, () => {
      const game = new Game(level.id);
      game.start(level);
      let completed = false;
      for (const cmd of level.solution) {
        const res = game.run(cmd);
        if (res.completed) completed = true;
      }
      const missing = level.objectives.filter((_, i) => !game.done[i]).map((o) => o.text);
      expect(missing).toEqual([]);
      expect(completed).toBe(true);
      expect(level.solution.length).toBeLessThanOrEqual(level.par);
    });

    it(`${level.id} 一開始不會直接過關`, () => {
      const game = new Game(level.id);
      game.start(level);
      game.evaluate();
      expect(game.allDone()).toBe(false);
    });

    it(`${level.id} 每個目標都有提示`, () => {
      expect(level.hints.length).toBeGreaterThanOrEqual(level.objectives.length);
    });
  }
});

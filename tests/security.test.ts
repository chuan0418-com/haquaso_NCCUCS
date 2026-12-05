/** 資安檢查修補的回歸測試：ReDoS、資源上限、例外不外漏、存檔驗證、指令計數、typed() 防假造、符號連結繞過保護。 */
import { beforeEach, describe, expect, it } from 'vitest';
import { hasNestedQuantifier, userRegExp } from '../src/engine/regex';
import { sanitizeRewards } from '../src/game/badges';
import { codeView } from '../src/game/checks';
import { Game, countCommands, loadProgress } from '../src/game/game';
import { LEVELS } from '../src/game/levels';
import { remove, save } from '../src/game/storage';

const text = (r: { lines: Array<{ text?: string; segs?: Array<{ text: string }> }> }) =>
  r.lines.map((l) => l.text ?? (l.segs ?? []).map((s) => s.text).join('')).join('\n');

function fresh(levelId: string): Game {
  remove('snapshot');
  return new Game(levelId);
}

beforeEach(() => {
  remove('snapshot');
  remove('progress');
});

describe('ReDoS：玩家的正規表示式', () => {
  it('偵測「量詞套量詞」', () => {
    for (const p of ['(a+)+', '(a*)*$', '((ab)+)+', '(a{2,})+', '(?:x+)*', '(a|b+)+', '(\\w+\\s?)+$', '((a)+b)*']) {
      expect(hasNestedQuantifier(p), p).toBe(true);
    }
    for (const p of ['(ab)+', 'a+b*', '[(a+)]+', '\\(a+\\)+', '^SPELL-[0-9]{3}', '(cat|dog)+', '(a{3})+', 'ERROR|WARN', '^\\[([0-9]+)\\]']) {
      expect(hasNestedQuantifier(p), p).toBe(false);
    }
    expect(() => userRegExp('(a+)+$')).toThrow();
    expect(() => userRegExp('x'.repeat(501))).toThrow();
  });

  it('grep／sed／awk／[[ =~ ]] 碰到危險寫法會立刻回錯誤，不會卡住', () => {
    const g = fresh('bash-1-1');
    const evil = 'echo aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa!';
    const t0 = Date.now();
    for (const cmd of [
      `${evil} | grep -E "(a+)+$"`,
      `${evil} | grep "\\(a*\\)*$"`,
      `${evil} | sed -E "s/(a+)+$/x/"`,
      `[[ aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa! =~ (a+)+$ ]]`,
    ]) {
      const r = g.run(cmd);
      expect(r.ok, cmd).toBe(false);
    }
    // awk 的正規表示式錯誤一律當成「沒有符合」：不印東西、立刻結束
    expect(text(g.run(`${evil} | awk '/(a+)+$/'`))).toBe('');
    expect(Date.now() - t0).toBeLessThan(2000);
    expect(text(g.run(`${evil} | grep -E "(a+)+$"`))).toContain('重複裡面又有重複');
  });

  it('一般正規表示式照常可用', () => {
    const g = fresh('bash-1-1');
    expect(text(g.run('printf "SPELL-123\\nspell-9\\n" | grep -E "^SPELL-[0-9]{3}"'))).toBe('SPELL-123');
    expect(text(g.run('echo hello | sed -E "s/(l+)o/X/"'))).toBe('heX');
  });
});

describe('資源上限：超大字串不會讓分頁當掉', () => {
  it('printf 超大欄寬', () => {
    const r = fresh('bash-1-1').run('printf "%999999999s" x');
    expect(r.ok).toBe(false);
    expect(text(r)).toContain('欄寬太大');
  });

  it('迴圈倍增變數', () => {
    const r = fresh('bash-1-1').run('a=x; for i in $(seq 1 40); do a=$a$a; done; echo ${#a}');
    expect(r.ok).toBe(false);
    expect(text(r)).toContain('太長');
  });

  it('迴圈倍增檔案', () => {
    const r = fresh('bash-1-1').run('echo xxxxxxxxxx > f; for i in $(seq 1 40); do cat f f > g; mv g f; done');
    expect(r.ok).toBe(false);
    expect(text(r)).toContain('太大');
  });

  it('一次輸入太長', () => {
    const r = fresh('bash-1-1').run('echo ' + 'x'.repeat(30_000));
    expect(r.ok).toBe(false);
    expect(text(r)).toContain('太長');
  });

  it('模擬器內部出錯時 Game.run 不丟例外，改成錯誤訊息', () => {
    const g = fresh('bash-1-1');
    g.world.fs.children = () => {
      throw new TypeError('boom');
    };
    let r: ReturnType<Game['run']> | undefined;
    expect(() => (r = g.run('ls'))).not.toThrow();
    expect(r!.ok).toBe(false);
    expect(text(r!)).toContain('出錯');
  });
});

describe('存檔驗證', () => {
  it('壞掉的關卡存檔不會讓遊戲開不起來', () => {
    save('snapshot', { levelId: 'unix-1-1', world: null });
    const g = new Game('unix-1-1');
    expect(g.level.id).toBe('unix-1-1');
    expect(g.run('pwd').ok).toBe(true);
  });

  it('獎勵存檔：coins 被改成 HTML 會變回數字，不存在的勳章／商品被丟掉', () => {
    const s = sanitizeRewards({
      coins: '<img src=x onerror=alert(1)>',
      unlocked: ['badge_unix_1', 'fake_badge', 42],
      owned: ['flame_aurora', 'nope'],
      flame: 'flame_royal',
      theme: '<script>',
      potions: { potion_clarity: 2, nope: 5, potion_grace: 'x' },
    });
    expect(s.coins).toBe(0);
    expect(s.unlocked).toEqual(['badge_unix_1']);
    expect(s.owned).toEqual(['flame_aurora']);
    expect(s.flame).toBeNull();
    expect(s.theme).toBeNull();
    expect(s.potions).toEqual({ potion_clarity: 2 });
    expect(sanitizeRewards(null).coins).toBe(0);
    expect(sanitizeRewards({ coins: 12.7 }).coins).toBe(12);
  });

  it('進度存檔：只留存在的關卡與合理的星數', () => {
    save('progress', { completed: { 'unix-1-1': { stars: 99, commands: -3 }, 'no-such': { stars: 3, commands: 1 }, 'unix-1-2': { stars: '<b>', commands: 1 } } });
    expect(loadProgress()).toEqual({ completed: { 'unix-1-1': { stars: 3, commands: 0 } } });
    save('progress', 'garbage');
    expect(loadProgress()).toEqual({ completed: {} });
  });
});

describe('指令計數（三星門檻）', () => {
  it('用 ; && || 串起來的每一段各算一個；管線與整段迴圈算一個', () => {
    expect(countCommands('ls')).toBe(1);
    expect(countCommands('cd a && ls || pwd')).toBe(3);
    expect(countCommands('ls; pwd; cd ~')).toBe(3);
    expect(countCommands('cat a | grep x | wc -l')).toBe(1);
    expect(countCommands('for f in *.txt; do echo $f; cat $f; done')).toBe(1);
    expect(countCommands('# 只是註解')).toBe(0);
  });

  it('help／tldr 等說明指令只有單獨使用才免計數', () => {
    expect(countCommands('tldr ls')).toBe(0);
    expect(countCommands('clear')).toBe(0);
    expect(countCommands('tldr ls; ls -a; cd ~')).toBe(3);
    expect(countCommands('help; ls')).toBe(2);
  });

  it('所有關卡的參考解法仍能三星過關', () => {
    for (const lv of LEVELS) {
      const g = fresh(lv.id);
      for (const c of lv.solution) g.run(c);
      expect(g.completed, lv.id).toBe(true);
      expect(g.stars(), `${lv.id}：${g.commandCount} 個指令，三星門檻 ${lv.par}`).toBe(3);
    }
  });
});

describe('typed() 不能用文字假造過關', () => {
  it('codeView 去掉註解、echo 參數與 here-doc 內文，保留 $變數與導向', () => {
    expect(codeView('# grep redmist patrol.log').trim()).toBe('');
    expect(codeView('echo "grep redmist patrol.log"')).toBe('echo');
    expect(codeView('ls; echo grep redmist patrol.log > /dev/null')).toBe('ls ; echo > /dev/null');
    expect(codeView('echo "勇者 $HERO 施放 ${SPELL}" >> a.txt')).toBe('echo $HERO ${SPELL} >> a.txt');
    expect(codeView(': grep x patrol.log')).toBe(':');
    expect(codeView('cat <<EOF\ngrep x patrol.log\nEOF\nls')).toBe('cat << EOF \n ls');
    expect(codeView('if [ -f a ]; then echo "歡迎入場"; fi', true)).toContain('歡迎入場');
    expect(codeView('grep "a;b" f.txt | wc -l')).toBe('grep "a;b" f.txt | wc -l');
  });

  it('bash-2-2：用註解或 echo 假造 MANA／if／elif 不會過關', () => {
    for (const fake of ['# MANA=35 MANA=90 if elif -ge 80 -ge 50', 'echo "MANA=35 MANA=90 if elif -ge 80 -ge 50" > /dev/null', ': MANA=35 MANA=90 if elif -ge 80 -ge 50']) {
      const g = fresh('bash-2-2');
      g.run(fake);
      g.run('echo 充沛 > mana_status.txt');
      expect(g.completed, fake).toBe(false);
    }
  });

  it('unix 文字偵探：echo 出 grep 指令不算下過 grep', () => {
    const lv = LEVELS.find((l) => l.solution.some((c) => /grep[^\n]*redmist[^\n]*patrol\.log/.test(c)))!;
    const g = fresh(lv.id);
    for (const c of lv.solution) g.run(`echo ${JSON.stringify(c)}`);
    expect(g.completed).toBe(false);
  });
});

describe('符號連結不能繞過文物保護', () => {
  const NOTICE = '/home/apprentice/village/royal_notice.txt';
  for (const cmd of [
    'ln -s ~/village/royal_notice.txt x; echo HACK > x',
    'ln -s ~/village/royal_notice.txt x; echo HACK >> x',
    'ln -s ~/village/royal_notice.txt x; sed -i s/./H/g x',
    'ln -s ~/village x; echo H > x/royal_notice.txt',
    'ln -s ~/village x; rm x/royal_notice.txt',
    'ln -s ~/village x; mv x/royal_notice.txt /tmp/',
  ]) {
    it(cmd, () => {
      const g = fresh('unix-2-1');
      const before = g.world.fs.read(NOTICE);
      g.run(cmd);
      expect(g.world.fs.read(NOTICE)).toBe(before);
    });
  }

  it('刪掉自己建的連結本身仍然可以（不會動到目標）', () => {
    const g = fresh('unix-2-1');
    g.run('ln -s ~/village/royal_notice.txt x');
    expect(g.run('rm x').ok).toBe(true);
    expect(g.world.fs.exists('/home/apprentice/x')).toBe(false);
    expect(g.world.fs.isFile(NOTICE)).toBe(true);
  });
});

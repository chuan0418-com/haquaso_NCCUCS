import { describe, expect, it } from 'vitest';
import { Game } from '../src/game/game';
import { directionHint, tldrTopicFor, topicOf } from '../src/game/hints';
import { LEVELS, levelById, type Level } from '../src/game/levels';

/** 冒險筆記的線索（clue）是給玩家看的劇情句：不能直接寫出指令、選項、路徑或檔名。 */
const FORBIDDEN: Array<[string, RegExp]> = [
  ['反引號', /[`｀]/],
  ['選項 --', /--/],
  ['路徑斜線', /[/\\]/],
  ['Shell 符號（$ | < > & ~ * =）', /[$|<>&~*=]/],
  ['檔名（例如 notice.txt）', /[A-Za-z0-9_-]+\.[A-Za-z]{1,5}\b/],
  ['點開頭的隱藏檔（例如 .env）', /(^|[^A-Za-z0-9_.])\.[A-Za-z]/],
];

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** 這一關參考解法裡用到的指令名（例如 cd、grep、git）。 */
function commandWords(level: Level): string[] {
  const words = new Set<string>();
  for (const line of level.solution) {
    for (const seg of line.split(/&&|\|\||[|;]/)) {
      const w = seg.trim().split(/\s+/)[0];
      if (/^[a-z][a-z0-9_-]*$/.test(w)) words.add(w);
    }
  }
  return [...words];
}

function fresh(id: string): Game {
  const g = new Game(id);
  g.start(levelById(id)!);
  return g;
}

describe('冒險筆記線索（clue）不洩漏指令', () => {
  for (const level of LEVELS) {
    it(`${level.id} 的線索沒有指令、路徑或檔名`, () => {
      const words = commandWords(level);
      for (const o of level.objectives) {
        if (o.clue === undefined) continue;
        const clue = o.clue.replace(/\*\*/g, '');
        expect(clue.trim().length, `${level.id} 有空白的 clue`).toBeGreaterThan(0);
        for (const [name, re] of FORBIDDEN) expect(re.test(clue), `${level.id}「${o.clue}」含有${name}`).toBe(false);
        for (const w of words) {
          const re = new RegExp(`(^|[^A-Za-z0-9_-])${escapeRe(w)}($|[^A-Za-z0-9_-])`);
          expect(re.test(clue), `${level.id}「${o.clue}」直接寫出指令 ${w}`).toBe(false);
        }
      }
    });
  }
});

describe('第 1 層提示（方向）不會洩漏完整解答', () => {
  for (const level of LEVELS) {
    it(`${level.id} 的方向提示只有線索和 tldr 指令名`, () => {
      // 帶參數的完整指令（例如 cd village）不能出現在方向提示裡
      const full = level.solution.map((c) => c.trim()).filter((c) => /\s/.test(c));
      for (let i = 0; i < level.objectives.length; i++) {
        const text = directionHint(level, i, { usedFull: false, free: false });
        for (const c of full) expect(text.includes(c), `${level.id} 第 ${i + 1} 個方向提示含完整解答「${c}」`).toBe(false);
        const topic = tldrTopicFor(level, i);
        if (topic && !topic.startsWith('$')) expect(/\s/.test(topic), `${level.id} 的 tldr 主題「${topic}」帶了參數`).toBe(false);
      }
    });
  }

  it('tldr 主題只取指令名：Git 只到 git、變數指派對應「變數」小抄', () => {
    expect(topicOf('cd village')).toBe('cd');
    expect(topicOf('git stash pop')).toBe('git');
    expect(topicOf('HERO=見習法師')).toBe('變數');
    expect(topicOf('./run.sh')).toBe('腳本');
    expect(topicOf('~')).toBeNull();
    expect(tldrTopicFor(levelById('unix-1-1')!, 0)).toBe('pwd');
    expect(tldrTopicFor(levelById('unix-1-2')!, 3)).toBe('cd');
  });
});

describe('分層提示與星數', () => {
  it('第 1 次按提示只給方向、不扣星；第 2 次才給完整提示並少 1 顆星', () => {
    const g = fresh('unix-1-1');
    const level = g.level;
    expect(g.nextHintLayer()).toBe(1);
    const first = g.nextHint();
    expect(g.lastHintLayer).toBe(1);
    expect(g.usedHint).toBe(false);
    expect(first).toContain('tldr pwd');
    expect(first).not.toContain(level.hints[0]);
    expect(g.nextHintLayer()).toBe(2);
    const second = g.nextHint();
    expect(g.lastHintLayer).toBe(2);
    expect(second).toBe(level.hints[0]);
    expect(g.usedHint).toBe(true);
    let completed = false;
    for (const c of level.solution) completed = g.run(c).completed || completed;
    expect(completed).toBe(true);
    expect(g.commandCount).toBeLessThanOrEqual(level.par);
    expect(g.stars()).toBe(2);
  });

  it('只看方向提示的關卡照樣可以拿 3 星', () => {
    const g = fresh('unix-1-1');
    g.nextHint();
    for (const c of g.level.solution) g.run(c);
    expect(g.usedHint).toBe(false);
    expect(g.stars()).toBe(3);
  });

  it('完成一個子任務後，下一個子任務又從方向提示開始', () => {
    const g = fresh('unix-1-1');
    g.nextHint();
    g.nextHint();
    g.run('pwd');
    expect(g.nextHintLayer()).toBe(1);
    expect(g.nextHint()).toContain('tldr ls');
    expect(g.lastHintLayer).toBe(1);
  });

  it('提示層級和扣星狀態會存進存檔', () => {
    const g = fresh('unix-1-1');
    g.nextHint();
    const again = new Game('unix-1-1');
    expect(again.nextHintLayer()).toBe(2);
    expect(again.usedHint).toBe(false);
    again.nextHint();
    expect(new Game('unix-1-1').usedHint).toBe(true);
  });
});

describe('冒險筆記的打勾狀態', () => {
  it('狀態型目標要等前面的目標都完成才顯示打勾（unix-1-2 開場就在小屋）', () => {
    const g = fresh('unix-1-2');
    g.run('ls');
    expect(g.done[3]).toBe(true);
    expect(g.shownDone()[3]).toBe(false);
    for (const c of g.level.solution) g.run(c);
    expect(g.shownDone().every(Boolean)).toBe(true);
    expect(g.allDone()).toBe(true);
  });

  it('每一關照參考解法走完，冒險筆記全部打勾', () => {
    for (const level of LEVELS) {
      const g = fresh(level.id);
      for (const c of level.solution) g.run(c);
      expect(g.shownDone().every(Boolean), level.id).toBe(true);
    }
  });
});

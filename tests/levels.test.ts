import { describe, expect, it } from 'vitest';
import { Game } from '../src/game/game';
import { LEVELS } from '../src/game/levels';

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

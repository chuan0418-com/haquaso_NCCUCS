/** 程度測驗：題庫完整性與計分／建議起點。 */
import { describe, expect, it } from 'vitest';
import { STAGES, levelsOfStage } from '../src/game/levels';
import { PLACEMENT_QUESTIONS, PLACEMENT_TRACKS, scorePlacement } from '../src/game/placement';

const allRight = () => PLACEMENT_QUESTIONS.map((q) => q.answer);
const allUnsure = () => PLACEMENT_QUESTIONS.map((q) => q.options.length - 1);

describe('程度測驗題庫', () => {
  it('三條路線各 4 題，答案在範圍內且不是「不確定」', () => {
    for (const tr of PLACEMENT_TRACKS) expect(PLACEMENT_QUESTIONS.filter((q) => q.track === tr)).toHaveLength(4);
    for (const q of PLACEMENT_QUESTIONS) {
      expect(q.answer).toBeGreaterThanOrEqual(0);
      expect(q.answer).toBeLessThan(q.options.length - 1);
      for (const b of [q.q, q.explain, ...q.options]) {
        expect(b.zh.trim()).not.toBe('');
        expect(b.en.trim()).not.toBe('');
      }
    }
    expect(new Set(PLACEMENT_QUESTIONS.map((q) => q.id)).size).toBe(PLACEMENT_QUESTIONS.length);
  });

  it('正確答案不會全擠在同一個位置', () => {
    expect(new Set(PLACEMENT_QUESTIONS.map((q) => q.answer)).size).toBeGreaterThan(1);
  });
});

describe('scorePlacement', () => {
  it('全對：每條路線都是專家，建議章節存在且有關卡', () => {
    const r = scorePlacement(allRight());
    expect(r.correct).toBe(12);
    expect(r.rank).toBe('專家');
    for (const tp of r.tracks) {
      expect(tp.rank).toBe('專家');
      const stage = STAGES.find((s) => s.id === tp.stage)!;
      expect(stage.track).toBe(tp.track);
      expect(levelsOfStage(stage.id).length).toBeGreaterThan(0);
    }
  });

  it('全選不確定或沒作答：每條路線從第 1 章開始', () => {
    for (const ans of [allUnsure(), []]) {
      const r = scorePlacement(ans);
      expect(r.correct).toBe(0);
      expect(r.rank).toBe('新手');
      expect(r.tracks.map((x) => x.stage)).toEqual(['unix-1', 'bash-1', 'git-1']);
    }
  });

  it('只會 UNIX 前兩題、Git 全對：各路線分開建議', () => {
    const ans: (number | null)[] = allUnsure();
    const unix = PLACEMENT_QUESTIONS.map((q, i) => ({ q, i })).filter((x) => x.q.track === 'unix');
    ans[unix[0].i] = unix[0].q.answer;
    ans[unix[1].i] = unix[1].q.answer;
    PLACEMENT_QUESTIONS.forEach((q, i) => {
      if (q.track === 'git') ans[i] = q.answer;
    });
    const r = scorePlacement(ans);
    const by = Object.fromEntries(r.tracks.map((x) => [x.track, x]));
    expect(by.unix.correct).toBe(2);
    expect(by.unix.rank).toBe('進階');
    expect(by.unix.stage).toBe('unix-3');
    expect(by.bash.stage).toBe('bash-1');
    expect(by.git.stage).toBe('git-4');
    expect(r.correct).toBe(6);
  });

  it('每個可能的答對數都對應到存在的章節', () => {
    for (const tr of PLACEMENT_TRACKS) {
      const idx = PLACEMENT_QUESTIONS.map((q, i) => ({ q, i })).filter((x) => x.q.track === tr);
      for (let k = 0; k <= idx.length; k++) {
        const ans: (number | null)[] = allUnsure();
        idx.slice(0, k).forEach(({ q, i }) => (ans[i] = q.answer));
        const tp = scorePlacement(ans).tracks.find((x) => x.track === tr)!;
        expect(tp.correct).toBe(k);
        expect(STAGES.some((s) => s.id === tp.stage && s.track === tr)).toBe(true);
      }
    }
  });
});

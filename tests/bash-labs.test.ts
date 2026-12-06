import { describe, expect, it } from 'vitest';
import {
  BASH_LABS,
  bashLabById,
  loadBashLabProgress,
  recordBashLabAttempt,
  resetBashLabDraft,
  runBashLab,
  saveBashLabDraft,
} from '../src/game/bash-labs';
import { LEVELS, STAGES } from '../src/game/levels';

describe('Bash 路線原創實作任務（腳本工坊）', () => {
  it('至少包含 2 道原創雙語任務、無 Terminus 禁詞，且保留既有 15 章 61 關', () => {
    expect(BASH_LABS.length).toBeGreaterThanOrEqual(2);
    expect(STAGES.length).toBe(15);
    expect(LEVELS.length).toBe(61);

    const forbidden = ['Spell Casting Academy', 'WesternForest', 'NorthernMeadow', 'WelcomeLetter'];
    for (const lab of BASH_LABS) {
      expect(lab.title.zh.trim().length).toBeGreaterThan(0);
      expect(lab.title.en.trim().length).toBeGreaterThan(0);
      expect(lab.story.zh.trim().length).toBeGreaterThan(0);
      expect(lab.story.en.trim().length).toBeGreaterThan(0);
      expect(lab.cases.length).toBeGreaterThanOrEqual(4);
      const blob = [
        lab.title.zh,
        lab.title.en,
        lab.story.zh,
        lab.story.en,
        ...lab.spec.flatMap((s) => [s.zh, s.en]),
        ...lab.hints.flatMap((h) => [h.zh, h.en]),
      ].join('\n');
      for (const word of forbidden) {
        expect(blob).not.toContain(word);
      }
    }
  });

  describe('LAB 1：魔力晶石分級卷軸（grade_crystal.sh）', () => {
    const lab = bashLabById('mana-grade');

    it('預設範本會呈現部分通過與部分失敗，方便玩家修改重試', () => {
      const res = runBashLab(lab, lab.starter);
      expect(res.allPassed).toBe(false);
      expect(res.passedCount).toBe(2);
      expect(res.totalCount).toBe(6);
      expect(res.cases.some((c) => c.passed)).toBe(true);
      expect(res.cases.some((c) => !c.passed)).toBe(true);
    });

    it('等價解 A：標準 if / elif / else 搭配 -ge 全部通過', () => {
      const script = [
        '#!/usr/bin/env bash',
        'score="$1"',
        'if [ "$score" -ge 80 ]; then',
        '  echo "HIGH"',
        'elif [ "$score" -ge 50 ]; then',
        '  echo "MID"',
        'else',
        '  echo "LOW"',
        'fi',
      ].join('\n');
      const res = runBashLab(lab, script);
      expect(res.allPassed).toBe(true);
      expect(res.passedCount).toBe(6);
    });

    it('等價解 B：算術條件 (( ... )) 搭配 printf 全部通過', () => {
      const script = [
        '#!/usr/bin/env bash',
        'if (( $1 >= 80 )); then',
        '  printf "HIGH\\n"',
        'elif (( $1 >= 50 )); then',
        '  printf "MID\\n"',
        'else',
        '  printf "LOW\\n"',
        'fi',
      ].join('\n');
      const res = runBashLab(lab, script);
      expect(res.allPassed).toBe(true);
    });

    it('等價解 C：反向順序（-lt 50 / -lt 80）全部通過', () => {
      const script = [
        'if [ "$1" -lt 50 ]; then',
        '  echo LOW',
        'elif [ "$1" -lt 80 ]; then',
        '  echo MID',
        'else',
        '  echo HIGH',
        'fi',
      ].join('\n');
      const res = runBashLab(lab, script);
      expect(res.allPassed).toBe(true);
    });

    it('寫死單一輸出 echo HIGH 會失敗', () => {
      const res = runBashLab(lab, 'echo HIGH');
      expect(res.allPassed).toBe(false);
      expect(res.passedCount).toBe(2);
    });

    it('邊界條件錯誤（> 80 漏掉 80）會在邊界測資失敗', () => {
      const script = [
        'if [ "$1" -gt 80 ]; then echo HIGH',
        'elif [ "$1" -ge 50 ]; then echo MID',
        'else echo LOW',
        'fi',
      ].join('\n');
      const res = runBashLab(lab, script);
      expect(res.allPassed).toBe(false);
      const b80 = res.cases.find((c) => c.id === 'boundary-80');
      expect(b80?.passed).toBe(false);
      expect(b80?.actual).toBe('MID');
    });
  });

  describe('LAB 2：守望塔警報統計卷軸（count_alerts.sh）', () => {
    const lab = bashLabById('log-summary');

    it('等價解 A：grep -c 全部通過（含 0 筆警報日誌）', () => {
      const script = [
        '#!/usr/bin/env bash',
        'e=$(grep -c "ERROR" "$1")',
        'w=$(grep -c "WARN" "$1")',
        'echo "ERROR=$e"',
        'echo "WARN=$w"',
      ].join('\n');
      const res = runBashLab(lab, script);
      expect(res.allPassed).toBe(true);
      expect(res.passedCount).toBe(4);
    });

    it('等價解 B：grep | wc -l 搭配算術去空白全部通過', () => {
      const script = [
        '#!/usr/bin/env bash',
        'e=$(( $(grep "ERROR" "$1" | wc -l) + 0 ))',
        'w=$(( $(grep "WARN" "$1" | wc -l) + 0 ))',
        'printf "ERROR=%d\\nWARN=%d\\n" "$e" "$w"',
      ].join('\n');
      const res = runBashLab(lab, script);
      expect(res.allPassed).toBe(true);
    });

    it('等價解 C：while read 搭配 case 逐行統計全部通過', () => {
      const script = [
        '#!/usr/bin/env bash',
        'e=0',
        'w=0',
        'while read line; do',
        '  case "$line" in',
        '    *ERROR*) e=$((e + 1)) ;;',
        '    *WARN*) w=$((w + 1)) ;;',
        '  esac',
        'done < "$1"',
        'echo "ERROR=$e"',
        'echo "WARN=$w"',
      ].join('\n');
      const res = runBashLab(lab, script);
      expect(res.allPassed).toBe(true);
    });

    it('寫死第一組日誌結果會在其他測資失敗', () => {
      const res = runBashLab(lab, 'echo "ERROR=2"\necho "WARN=1"');
      expect(res.allPassed).toBe(false);
      expect(res.passedCount).toBe(1);
    });

    it('寫死檔名而非使用 $1 會在其他哨站日誌失敗', () => {
      const script = [
        'e=$(grep -c "ERROR" logs/tower_north.log)',
        'w=$(grep -c "WARN" logs/tower_north.log)',
        'echo "ERROR=$e"',
        'echo "WARN=$w"',
      ].join('\n');
      const res = runBashLab(lab, script);
      expect(res.allPassed).toBe(false);
      expect(res.passedCount).toBe(1);
    });
  });

  describe('LAB 3：補給清單總和卷軸（tally_supply.sh）', () => {
    const lab = bashLabById('supply-total');

    it('等價解 A：for n in "$@" 搭配 $(( )) 全部通過', () => {
      const script = [
        '#!/usr/bin/env bash',
        'total=0',
        'for n in "$@"; do',
        '  total=$((total + n))',
        'done',
        'echo "TOTAL=$total"',
      ].join('\n');
      const res = runBashLab(lab, script);
      expect(res.allPassed).toBe(true);
      expect(res.passedCount).toBe(5);
    });

    it('等價解 B：while [ $# -gt 0 ] 搭配 shift 全部通過', () => {
      const script = [
        '#!/usr/bin/env bash',
        'sum=0',
        'while [ $# -gt 0 ]; do',
        '  sum=$((sum + $1))',
        '  shift',
        'done',
        'echo "TOTAL=$sum"',
      ].join('\n');
      const res = runBashLab(lab, script);
      expect(res.allPassed).toBe(true);
    });

    it('等價解 C：(( total += n )) 搭配 printf 全部通過', () => {
      const script = [
        'total=0',
        'for x in "$@"; do',
        '  (( total += x ))',
        'done',
        'printf "TOTAL=%d\\n" "$total"',
      ].join('\n');
      const res = runBashLab(lab, script);
      expect(res.allPassed).toBe(true);
    });

    it('寫死輸出 echo TOTAL=60 會失敗', () => {
      const res = runBashLab(lab, 'echo "TOTAL=60"');
      expect(res.allPassed).toBe(false);
      expect(res.passedCount).toBe(1);
    });

    it('只寫死加總前三個參數（$1+$2+$3）會在 5 筆與空參數失敗', () => {
      const res = runBashLab(lab, 'echo "TOTAL=$(( ${1:-0} + ${2:-0} + ${3:-0} ))"');
      expect(res.allPassed).toBe(false);
      expect(res.cases.find((c) => c.id === 'five-crates')?.passed).toBe(false);
    });
  });

  describe('空腳本、語法未閉合與草稿重試持久化', () => {
    const lab = bashLabById('mana-grade');

    it('純註解或空腳本全部失敗並回報明確訊息', () => {
      const res = runBashLab(lab, '#!/usr/bin/env bash\n# empty\n');
      expect(res.allPassed).toBe(false);
      expect(res.passedCount).toBe(0);
      expect(res.cases[0].stderr.length).toBeGreaterThan(0);
    });

    it('語法未閉合（缺 fi）回報失敗且不拋出例外', () => {
      const res = runBashLab(lab, 'if [ "$1" -ge 80 ]; then\n  echo HIGH');
      expect(res.allPassed).toBe(false);
      expect(res.passedCount).toBe(0);
      expect(res.cases[0].exitCode).not.toBe(0);
    });

    it('支援草稿保存、過關紀錄與重設範本', () => {
      saveBashLabDraft('mana-grade', 'echo MID');
      expect(loadBashLabProgress().drafts['mana-grade']).toBe('echo MID');
      recordBashLabAttempt('mana-grade', true);
      expect(loadBashLabProgress().solved['mana-grade']?.attempts).toBeGreaterThanOrEqual(1);
      const reset = resetBashLabDraft('mana-grade');
      expect(reset).toBe(lab.starter);
      expect(loadBashLabProgress().drafts['mana-grade']).toBeUndefined();
    });
  });
});

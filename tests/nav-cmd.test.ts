import { describe, expect, it } from 'vitest';
import { parseNavCommand } from '../src/game/nav-cmd';

describe('parseNavCommand（過關後終端機快捷導覽）', () => {
  it('過關狀態下輸入 next（含大小寫與前後空白）回傳 next', () => {
    expect(parseNavCommand('next', { completed: true, sandbox: false, pending: false })).toEqual({ kind: 'next' });
    expect(parseNavCommand('  NEXT  ', { completed: true, sandbox: false, pending: false })).toEqual({ kind: 'next' });
    expect(parseNavCommand('Next', { completed: true, sandbox: false, pending: false })).toEqual({ kind: 'next' });
  });

  it('尚未過關時輸入 next 回傳 not-completed，不直接跳關', () => {
    expect(parseNavCommand('next', { completed: false, sandbox: false, pending: false })).toEqual({ kind: 'not-completed' });
    expect(parseNavCommand('  Next ', { completed: false, sandbox: false, pending: false })).toEqual({ kind: 'not-completed' });
  });

  it('過關狀態下支援 replay 與 map，未過關時不攔截', () => {
    expect(parseNavCommand('replay', { completed: true, sandbox: false, pending: false })).toEqual({ kind: 'replay' });
    expect(parseNavCommand('MAP', { completed: true, sandbox: false, pending: false })).toEqual({ kind: 'map' });
    expect(parseNavCommand('replay', { completed: false, sandbox: false, pending: false })).toBeNull();
    expect(parseNavCommand('map', { completed: false, sandbox: false, pending: false })).toBeNull();
  });

  it('過關後輸入其他指令（如 ls、pwd）回傳 null，讓玩家繼續自由探索', () => {
    expect(parseNavCommand('ls -la', { completed: true, sandbox: false, pending: false })).toBeNull();
    expect(parseNavCommand('pwd', { completed: true, sandbox: false, pending: false })).toBeNull();
    expect(parseNavCommand('next --help', { completed: true, sandbox: false, pending: false })).toBeNull();
  });

  it('多行續打／確認中（pending）或自由沙盒模式不攔截', () => {
    expect(parseNavCommand('next', { completed: true, sandbox: false, pending: true })).toBeNull();
    expect(parseNavCommand('next', { completed: false, sandbox: true, pending: false })).toBeNull();
    expect(parseNavCommand('replay', { completed: true, sandbox: true, pending: false })).toBeNull();
  });
});

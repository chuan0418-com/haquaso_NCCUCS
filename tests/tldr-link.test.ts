import { describe, expect, it } from 'vitest';
import { findTldrDoc, tldrLines } from '../src/engine/commands';

describe('tldr 指令名可點擊', () => {
  it('索引裡每個指令名都帶 link，而且都找得到小抄', () => {
    const { out, err } = tldrLines('');
    expect(err).toHaveLength(0);
    const links = out.flatMap((l) => l.segs ?? []).filter((s) => s.link).map((s) => s.link as string);
    expect(links).toEqual(expect.arrayContaining(['ls', 'grep', '變數', '$?', 'git commit', 'git merge']));
    expect(links.length).toBeGreaterThanOrEqual(38);
    for (const n of links) expect(findTldrDoc(n), n).toBeDefined();
  });

  it('索引行的文字和原本一樣（連結只是加標記）', () => {
    const { out } = tldrLines('');
    expect(out[1].text).toBe('  UNIX：pwd  ls  cd  cat  mkdir  touch  echo  cp  mv  rm  grep  head  tail  wc  chmod  vim');
  });

  it('tldr git／tldr bash 的清單也能點', () => {
    for (const g of ['git', 'bash']) {
      const links = tldrLines(g).out.flatMap((l) => l.segs ?? []).filter((s) => s.link);
      expect(links.length).toBeGreaterThan(3);
      for (const s of links) expect(tldrLines(s.link as string).err).toHaveLength(0);
    }
  });

  it('點了連結看到的就是 tldr <指令> 的說明', () => {
    const { out, err } = tldrLines('git commit');
    expect(err).toHaveLength(0);
    expect(out[0].text).toContain('git commit');
    expect(out.some((l) => l.text.includes('$ '))).toBe(true);
  });

  it('找不到的名稱回傳錯誤', () => {
    expect(tldrLines('no-such-cmd').err).toHaveLength(1);
  });
});

describe('help 與 man 的指令也可以點', () => {
  it('help 每一行的用法都連到 man 說明，而且都查得到', async () => {
    const { manLines } = await import('../src/engine/commands');
    const { COMMAND_DOCS } = await import('../src/engine/docs');
    for (const g of ['git', 'bash']) {
      const links = manLines(g).out.flatMap((l) => l.segs ?? []).filter((s) => s.link);
      expect(links.length).toBe(COMMAND_DOCS.filter((d) => d.group === g).length);
      for (const s of links) {
        expect(s.via).toBe('man');
        expect(manLines(s.link as string).err, s.link).toHaveLength(0);
      }
    }
  });

  it('help 清單每一行的用法都可以點，數量等於所有指令', async () => {
    const { COMMANDS } = await import('../src/engine/commands');
    const { COMMAND_DOCS } = await import('../src/engine/docs');
    const ctx = { out: [], err: [], effects: {}, events: [] } as unknown as Parameters<typeof COMMANDS.help>[0];
    COMMANDS.help(ctx, []);
    const links = ctx.out.flatMap((l) => l.segs ?? []).filter((s) => s.link);
    expect(links.length).toBe(COMMAND_DOCS.filter((d) => ['unix', 'bash', 'git', 'game'].includes(d.group)).length);
    expect(links.every((s) => s.via === 'man')).toBe(true);
  });

  it('所有指令的 man 頁都查得到，最後一行可以點去看 tldr', async () => {
    const { manLines } = await import('../src/engine/commands');
    const { COMMAND_DOCS } = await import('../src/engine/docs');
    for (const d of COMMAND_DOCS) {
      const r = manLines(d.name);
      expect(r.err, d.name).toHaveLength(0);
      const last = r.out[r.out.length - 1].segs?.find((s) => s.link);
      expect(last?.via ?? 'tldr').toBe('tldr');
      expect(tldrLines(last?.link as string).err, d.name).toHaveLength(0);
    }
  });
});

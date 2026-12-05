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

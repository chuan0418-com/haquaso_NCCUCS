/** 第二輪資安修補的回歸測試：萬用字元回溯卡死、大括號展開爆量、遞迴過深、原型鍵、權限繞過、偽造 tar、檔案系統總量。 */
import { beforeEach, describe, expect, it } from 'vitest';
import { explainError } from '../src/engine/explain';
import { compileGlob, compileIgnoreGlob } from '../src/engine/glob';
import { Game } from '../src/game/game';
import { remove } from '../src/game/storage';

const text = (r: { lines: Array<{ text?: string; segs?: Array<{ text: string }> }> }) =>
  r.lines.map((l) => l.text ?? (l.segs ?? []).map((s) => s.text).join('')).join('\n');

function sandbox(): Game {
  remove('snapshot');
  const g = new Game('bash-1-1');
  g.startSandbox('bash');
  return g;
}

/** unix-3-1 的世界有 /root（700、root 擁有）和 /etc/kingdom.conf（root 擁有） */
function kingdom(): Game {
  remove('snapshot');
  return new Game('unix-3-1');
}

const ROOT_FILE = '/root/royal_edict.txt';
const A = 'a'.repeat(300);
const EVIL = '*a'.repeat(20) + '*b';

beforeEach(() => remove('snapshot'));

describe('萬用字元比對不會回溯卡死', () => {
  it('[[ ]]、case、${x%…}、${x//…}、ls 碰到 *a*a*a…b 都立刻結束', () => {
    const g = sandbox();
    const t0 = Date.now();
    expect(text(g.run(`[[ ${A} == ${EVIL} ]] && echo y || echo n`))).toBe('n');
    expect(text(g.run(`case ${A} in ${EVIL}) echo y;; *) echo n;; esac`))).toBe('n');
    expect(text(g.run(`x=${A}; echo \${x%${EVIL}}`))).toBe(A);
    expect(text(g.run(`x=${A}; echo \${x//${EVIL}/Z}`))).toBe(A);
    g.run(`touch ${A.slice(0, 200)}`);
    g.run(`ls ${EVIL}`);
    expect(Date.now() - t0).toBeLessThan(2000);
  });

  it('.gitignore 的病態樣式也不會卡住', () => {
    const g = sandbox();
    const t0 = Date.now();
    g.run(`mkdir r; cd r; git init -q; touch ${A.slice(0, 200)}; echo '${'**a'.repeat(15)}**b' > .gitignore`);
    g.run('git status --short');
    expect(Date.now() - t0).toBeLessThan(2000);
  });

  it('萬用字元的意思跟以前一樣', () => {
    const g = sandbox();
    expect(text(g.run('x=abc/def.txt; echo ${x%.txt} ${x##*/} ${x#*/} ${x%%/*} ${x//[aeiou]/_} ${x/d?f/X}'))).toBe(
      'abc/def def.txt def.txt abc _bc/d_f.txt abc/X.txt',
    );
    expect(text(g.run('[[ x.TXT == *.[Tt][Xx][Tt] ]] && echo ok'))).toBe('ok');
    expect(text(g.run('case 5 in [[:digit:]]) echo dig;; esac'))).toBe('dig');
    expect(text(g.run('[[ "a*b" == a\\*b ]] && echo lit'))).toBe('lit');

    const g1 = compileGlob('*.txt', false);
    expect(g1.test('a.txt')).toBe(true);
    expect(g1.test('dir/a.txt')).toBe(false);
    expect(compileGlob('*.txt', true).test('dir/a.txt')).toBe(true);
    expect(compileGlob('[!a]?', false).test('bc')).toBe(true);
    expect(compileGlob('[!a]?', false).test('ac')).toBe(false);
    expect(() => compileGlob('[[:__proto__:]]', true).test('x')).not.toThrow();
    expect(compileGlob('[[:constructor:]]', true).test('x')).toBe(false);

    expect(compileIgnoreGlob('*.log').test('a.log')).toBe(true);
    expect(compileIgnoreGlob('*.log').test('d/a.log')).toBe(false);
    expect(compileIgnoreGlob('**/x').test('a/b/x')).toBe(true);
    expect(compileIgnoreGlob('a/**/z').test('a/b/c/z')).toBe(true);
  });
});

describe('展開與遞迴的上限', () => {
  it('大括號展開爆量會停下來，正常用法不受影響', () => {
    const g = sandbox();
    const r = g.run(`echo ${'{a,b}'.repeat(28)} | wc -c`);
    expect(r.ok).toBe(false);
    expect(text(r)).toContain('大括號展開');
    expect(text(g.run('echo {1..3}{x,y}'))).toBe('1x 1y 2x 2y 3x 3y');
  });

  it('自己 source 自己、eval 自己、括號太多層：說明原因而不是當掉', () => {
    for (const cmd of ['echo "source f" > f; source f', `f='eval "$f"'; eval "$f"`, '('.repeat(6000) + 'echo hi' + ')'.repeat(6000)]) {
      const r = sandbox().run(cmd);
      expect(r.ok).toBe(false);
      expect(text(r)).toMatch(/巢狀太深|太長/);
    }
  });

  it('整個檔案系統有總量上限，超過後遊戲照常可用', () => {
    remove('snapshot');
    const g = new Game('unix-2-1');
    g.run('a=xxxxxxxxxxxxxxxx; for i in $(seq 1 15); do a=$a$a; done; printf "%s" "$a$a$a" > f');
    const r = g.run('for i in $(seq 1 400); do cp f f$i; done');
    expect(r.ok).toBe(false);
    expect(text(r)).toContain('儲存空間滿了');
    expect(g.world.fs.totalSize()).toBeLessThanOrEqual(20_000_000);
    expect(() => g.run('pwd')).not.toThrow();
    expect(g.run('pwd').ok).toBe(true);
  });
});

describe('__proto__、constructor 這類名稱', () => {
  it('當指令名稱時不會印出 [object Object] 或函式原始碼', () => {
    const g = sandbox();
    for (const n of ['__proto__', 'constructor', 'toString']) {
      expect(text(g.run(n))).not.toMatch(/\[object|native code|function /);
    }
  });

  it('「為什麼錯？」分析不會因為原型名稱當機', () => {
    for (const n of ['__proto__', 'constructor', 'toString', 'hasOwnProperty']) {
      expect(() => explainError({ input: n, stderr: `${n}: command not found`, exitCode: 127, cwd: '/home/player' })).not.toThrow();
    }
  });
});

describe('權限不能繞過', () => {
  it('chmod：不是擁有者就不能改（sudo 可以；自己的檔案照常可以）', () => {
    const g = kingdom();
    expect(g.run(`chmod 777 ${ROOT_FILE}`).ok).toBe(false);
    expect(g.run('chmod 666 /etc/kingdom.conf').ok).toBe(false);
    expect(g.run('echo HACK > /etc/kingdom.conf').ok).toBe(false);
    expect(g.world.fs.read('/etc/kingdom.conf')).not.toContain('HACK');
    expect(g.run('sudo chmod 640 /etc/kingdom.conf').ok).toBe(true);
    expect(g.run('touch ~/mine.sh; chmod +x ~/mine.sh').ok).toBe(true);
  });

  it('cp／tar 不能讀出沒有權限的檔案', () => {
    const g = kingdom();
    expect(g.run(`cp ${ROOT_FILE} ~/stolen`).ok).toBe(false);
    expect(g.world.fs.exists('/home/apprentice/stolen')).toBe(false);
    expect(g.run('tar -cf ~/r.tar /root').ok).toBe(false);
    expect(g.world.fs.exists('/home/apprentice/r.tar')).toBe(false);
    expect(g.run(`sudo cp ${ROOT_FILE} /tmp/copy.txt`).ok).toBe(true);
  });

  it('mkdir／ln／ssh-keygen／mv 不能在沒有寫入權限的資料夾建東西', () => {
    const g = kingdom();
    for (const cmd of ['mkdir /root/d', 'mkdir -p /root/a/b', 'ln -s ~ /root/l', "ssh-keygen -t ed25519 -f /root/k -N ''", 'touch ~/m; mv ~/m /root/']) {
      expect(g.run(cmd).ok, cmd).toBe(false);
    }
    for (const p of ['/root/d', '/root/a', '/root/l', '/root/k', '/root/k.pub', '/root/m']) expect(g.world.fs.exists(p), p).toBe(false);
    // 預設位置照常可以產生金鑰
    expect(g.run("ssh-keygen -t ed25519 -N ''").ok).toBe(true);
    expect(g.world.fs.isFile('/home/apprentice/.ssh/id_ed25519')).toBe(true);
  });

  it('ssh-keygen 不會把既有資料夾改成 700', () => {
    const g = kingdom();
    g.run('mkdir ~/keys');
    const before = g.world.fs.mode('/home/apprentice/keys');
    g.run("ssh-keygen -f ~/keys/k -N ''");
    expect(g.world.fs.mode('/home/apprentice/keys')).toBe(before);
  });

  it('偽造的 tar 不能寫進 /root，也不能放奇怪的內容', () => {
    const tar = (data: unknown) => `printf '%s' '__SHELLQUEST_TAR_V1__\n${JSON.stringify(data)}' > evil.tar`;
    const cases: Array<[unknown, string]> = [
      [{ dirs: [], files: { [ROOT_FILE]: 'HACK' } }, 'tar -xf evil.tar -C /'],
      [{ dirs: [], files: { '../../../root/royal_edict.txt': 'HACK' } }, 'tar -xf evil.tar'],
      [{ dirs: [], files: { '/root/planted': 'HACK' } }, 'tar -xf evil.tar -C /'],
      [{ dirs: ['/root/d'], files: {} }, 'tar -xf evil.tar -C /'],
      [{ dirs: [], files: { x: 42 } }, 'tar -xf evil.tar'],
      [{ dirs: 5, files: null }, 'tar -xf evil.tar'],
    ];
    for (const [data, cmd] of cases) {
      const g = kingdom();
      g.run('cd ~');
      g.run(tar(data));
      const r = g.run(cmd);
      expect(r.ok, JSON.stringify(data)).toBe(false);
      expect(g.world.fs.read(ROOT_FILE)).not.toContain('HACK');
      expect(g.world.fs.exists('/root/planted')).toBe(false);
      expect(g.world.fs.exists('/root/d')).toBe(false);
      expect(g.world.fs.exists('/home/apprentice/x')).toBe(false);
    }
  });

  it('正常的 tar 打包解包照常可用', () => {
    const g = kingdom();
    g.run('cd ~; mkdir pack; echo hi > pack/a.txt; tar -cf p.tar pack; mkdir out');
    expect(g.run('tar -xf p.tar -C out').ok).toBe(true);
    expect(g.world.fs.read('/home/apprentice/out/pack/a.txt')).toBe('hi\n');
  });
});

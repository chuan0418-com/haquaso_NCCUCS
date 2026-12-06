import { describe, expect, it } from 'vitest';
import { HOME } from '../src/engine/path';
import { runLine } from '../src/engine/shell';
import type { World } from '../src/engine/types';
import { buildVfs } from '../src/engine/vfs';

function world(): World {
  return { fs: buildVfs(HOME, { 'a.txt': 'x\n', 'dir/': null }), cwd: HOME, git: null };
}
const out = (w: World, cmd: string) => runLine(w, cmd).lines.map((l) => l.text).join('\n');
const run = (cmd: string) => out(world(), cmd);

describe('一般陣列', () => {
  it('建立、取元素、長度、全部元素', () => {
    const w = world();
    runLine(w, 'fruits=(蘋果 香蕉 "芭 樂")');
    expect(out(w, 'echo ${fruits[0]} ${fruits[2]}')).toBe('蘋果 芭 樂');
    expect(out(w, 'echo ${#fruits[@]}')).toBe('3');
    expect(out(w, 'echo ${fruits[@]}')).toBe('蘋果 香蕉 芭 樂');
    expect(out(w, 'echo $fruits')).toBe('蘋果');
    expect(out(w, 'echo ${fruits[-1]}')).toBe('芭 樂');
    expect(out(w, 'echo ${#fruits[1]}')).toBe('2');
  });

  it('"${arr[@]}" 每個元素各是一個字，for 迴圈不會被空白拆開', () => {
    const w = world();
    runLine(w, 'items=("月光 藥水" 火把)');
    expect(out(w, 'for x in "${items[@]}"; do echo "[$x]"; done')).toBe('[月光 藥水]\n[火把]');
    expect(out(w, 'for x in ${items[@]}; do echo "[$x]"; done')).toBe('[月光]\n[藥水]\n[火把]');
    expect(out(w, 'printf "<%s>" "${items[*]}"; echo')).toBe('<月光 藥水 火把>');
  });

  it('arr[i]=v、arr+=(…)、索引用變數和算式、索引列表', () => {
    const w = world();
    runLine(w, 'a=(x y)');
    runLine(w, 'a+=(z)');
    runLine(w, 'i=1; a[$i]=Y; a[i+4]=far');
    expect(out(w, 'echo ${a[@]}')).toBe('x Y z far');
    expect(out(w, 'echo ${!a[@]}')).toBe('0 1 2 5');
    runLine(w, 'a+=(next)');
    expect(out(w, 'echo ${!a[@]}')).toBe('0 1 2 5 6');
    runLine(w, 'a[0]+=!');
    expect(out(w, 'echo ${a[0]}')).toBe('x!');
  });

  it('跨行的陣列、空陣列、unset 元素與整個陣列', () => {
    const w = world();
    runLine(w, 'list=(\n  one\n  two\n)');
    expect(out(w, 'echo ${#list[@]}')).toBe('2');
    runLine(w, "unset 'list[0]'");
    expect(out(w, 'echo ${list[@]} ${#list[@]}')).toBe('two 1');
    runLine(w, 'unset list');
    expect(out(w, 'echo "[${list[@]}]" ${#list[@]}')).toBe('[] 0');
    runLine(w, 'e=()');
    expect(out(w, 'for x in "${e[@]}"; do echo hit; done; echo done')).toBe('done');
  });

  it('陣列元素可以用一般的變數處理', () => {
    const w = world();
    runLine(w, 'files=(photo.tar.gz notes.md)');
    expect(out(w, 'echo ${files[0]%%.*} ${files[1]^^} ${files[5]:-無}')).toBe('photo NOTES.MD 無');
  });

  it('命令替換和萬用字元填陣列', () => {
    const w = world();
    runLine(w, 'touch b.txt; txts=(*.txt); lines=($(printf "1\\n2\\n3"))');
    expect(out(w, 'echo ${txts[@]}')).toBe('a.txt b.txt');
    expect(out(w, 'echo ${#lines[@]}')).toBe('3');
  });

  it('子 shell 改陣列不影響外面', () => {
    const w = world();
    runLine(w, 'a=(1 2)');
    runLine(w, '( a[0]=changed; a+=(3) )');
    expect(out(w, 'echo ${a[@]}')).toBe('1 2');
  });

  it('declare -p 印出陣列', () => {
    const w = world();
    runLine(w, 'a=(x "y z")');
    expect(out(w, 'declare -p a')).toBe('declare -a a=([0]="x" [1]="y z")');
  });

  it('錯誤寫法給提示', () => {
    expect(runLine(world(), 'a=(x y').incomplete).toBe(true);
  });
});

describe('關聯陣列', () => {
  it('declare -A、[鍵]=值、取值、列出鍵', () => {
    const w = world();
    runLine(w, 'declare -A color');
    runLine(w, 'color[apple]=紅; color[banana]=黃');
    runLine(w, 'k=apple');
    expect(out(w, 'echo ${color[$k]} ${color[banana]}')).toBe('紅 黃');
    expect(out(w, 'echo ${#color[@]}')).toBe('2');
    expect(out(w, 'echo ${!color[@]}')).toBe('apple banana');
    runLine(w, 'color=([grape]=紫 ["star fruit"]=綠)');
    expect(out(w, 'echo ${!color[@]}')).toBe('grape star fruit');
    expect(out(w, 'echo "${color[star fruit]}"')).toBe('綠');
  });

  it('__proto__ 當鍵也只是普通的鍵', () => {
    const w = world();
    runLine(w, 'declare -A m; m[__proto__]=x; m[constructor]=y');
    expect(out(w, 'echo ${m[__proto__]} ${m[constructor]} ${#m[@]}')).toBe('x y 2');
    expect(({} as Record<string, unknown>).x).toBeUndefined();
  });

  it('關聯陣列沒寫鍵會提示', () => {
    expect(run('declare -A m; m=(a b)')).toContain('[鍵]=值');
  });
});

describe('間接展開 ${!name}', () => {
  it('用變數的值當變數名稱', () => {
    const w = world();
    runLine(w, 'drink=珍奶; pick=drink');
    expect(out(w, 'echo ${!pick}')).toBe('珍奶');
    runLine(w, 'arr=(a b c); ref="arr[2]"');
    expect(out(w, 'echo ${!ref}')).toBe('c');
    runLine(w, 'bad="x y"');
    expect(run('bad="x y"; echo ${!bad}')).toContain('間接展開');
  });
});

describe('別名細節', () => {
  it('type 和 command -v 認得別名', () => {
    const w = world();
    runLine(w, "alias ll='ls -la'");
    expect(out(w, 'type ll')).toContain("'ls -la'");
    expect(out(w, 'command -v ll')).toBe("alias ll='ls -la'");
    expect(out(w, 'command -v ls')).toBe('/usr/bin/ls');
    expect(runLine(w, 'command -v nope').ok).toBe(false);
  });

  it('\\名稱、引號、command 會跳過別名', () => {
    const w = world();
    runLine(w, "alias echo='echo 別名'");
    expect(out(w, 'echo hi')).toBe('別名 hi');
    expect(out(w, '\\echo hi')).toBe('hi');
    expect(out(w, "'echo' hi")).toBe('hi');
    expect(out(w, 'command echo hi')).toBe('hi');
  });

  it('command 也跳過同名函式', () => {
    const w = world();
    runLine(w, 'pwd() { echo 假的; }');
    expect(out(w, 'pwd')).toBe('假的');
    expect(out(w, 'command pwd')).toBe(HOME);
  });

  it("alias ls='ls -F' 可以用", () => {
    const w = world();
    runLine(w, "alias ls='ls -F'; touch run.sh; chmod +x run.sh");
    expect(out(w, 'ls | cat')).toBe('a.txt\ndir/\nrun.sh*');
  });
});

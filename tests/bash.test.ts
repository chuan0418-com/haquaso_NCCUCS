import { describe, expect, it } from 'vitest';
import { HOME } from '../src/engine/path';
import { runLine } from '../src/engine/shell';
import type { GameEvent, World } from '../src/engine/types';
import { buildVfs } from '../src/engine/vfs';

function world(): World {
  return {
    fs: buildVfs(HOME, {
      'a.txt': '蘋果\n香蕉\n珍珠奶茶\n',
      'b.txt': '紅茶\n珍珠\n',
      'dir/inner.txt': 'hello\n',
      'empty/': null,
    }),
    cwd: HOME,
    git: null,
  };
}

const out = (w: World, cmd: string) => runLine(w, cmd).lines.map((l) => l.text).join('\n');
const run = (cmd: string) => out(world(), cmd);
const events = (w: World, cmd: string) => runLine(w, cmd).events;
const has = (evs: GameEvent[], pred: (e: GameEvent) => boolean) => evs.some(pred);

describe('變數與引號', () => {
  it('設定變數、用 $ 取值，下一個指令還記得', () => {
    const w = world();
    runLine(w, 'SHOP=阿嬤珍奶');
    expect(out(w, 'echo $SHOP')).toBe('阿嬤珍奶');
    expect(out(w, 'echo "${SHOP}好喝"')).toBe('阿嬤珍奶好喝');
  });

  it('= 兩邊有空格會提醒', () => {
    expect(run('SHOP = 阿嬤')).toContain('SHOP=阿嬤');
  });

  it('單引號原樣、雙引號展開、沒有引號會被拆開', () => {
    const w = world();
    runLine(w, 'DRINK="珍珠   奶茶"');
    expect(out(w, "echo '$DRINK'")).toBe('$DRINK');
    expect(out(w, 'echo "$DRINK"')).toBe('珍珠   奶茶');
    expect(out(w, 'echo $DRINK')).toBe('珍珠 奶茶');
    expect(out(w, `echo "a" 'b'"c" \\$HOME`)).toBe('a bc $HOME');
  });

  it('+= 接在後面', () => {
    expect(run('X=1; X+=2; echo $X')).toBe('12');
  });

  it('${} 的變化：預設值、長度、去頭去尾、取代、大小寫、切片', () => {
    expect(run('echo ${NOPE:-預設}')).toBe('預設');
    expect(run('S=珍珠; echo ${#S}')).toBe('2');
    expect(run('F=menu.txt; echo ${F%.txt} ${F##*.}')).toBe('menu txt');
    expect(run('S=珍珠奶茶; echo ${S/珍珠/椰果}')).toBe('椰果奶茶');
    expect(run('S=abc; echo ${S^^}')).toBe('ABC');
    expect(run('S=abcdef; echo ${S:1:2} ${S: -2}')).toBe('bc ef');
  });

  it('沒設定的變數是空字串；~ 是家目錄', () => {
    expect(run('echo "[$NOPE]"')).toBe('[]');
    expect(run('echo ~')).toBe(HOME);
  });

  it('變數事件：設定與取值', () => {
    const w = world();
    expect(has(events(w, 'PRICE=55'), (e) => e.type === 'var' && e.name === 'PRICE' && e.value === '55')).toBe(true);
    expect(has(events(w, 'echo $PRICE'), (e) => e.type === 'expand' && e.name === 'PRICE')).toBe(true);
  });

  it('預設的環境變數', () => {
    expect(run('echo $USER $HOME')).toBe(`apprentice ${HOME}`);
  });
});

describe('結束狀態與 && ||', () => {
  it('$? 是上一個指令的結束狀態', () => {
    expect(run('ls nope; echo $?').split('\n').pop()).toBe('2');
    expect(run('true; echo $?')).toBe('0');
    expect(run('false; echo $?')).toBe('1');
  });

  it('|| 失敗才做，&& 成功才做', () => {
    expect(run('false || echo 備案')).toBe('備案');
    expect(run('true || echo 不會')).toBe('');
    expect(run('true && echo 好')).toBe('好');
    expect(run('cd nope 2>/dev/null && echo 不會 || echo 去不了')).toBe('去不了');
  });

  it('! 反轉結果', () => {
    expect(run('! false && echo 反過來')).toBe('反過來');
  });
});

describe('展開', () => {
  it('$( ) 指令替換和反引號', () => {
    expect(run('echo "今天 $(echo 晴天)"')).toBe('今天 晴天');
    expect(run('echo `echo hi`')).toBe('hi');
    expect(run('N=$(cat b.txt | wc -l); echo $N')).toBe('2');
    expect(run('echo "$(echo "內層")"')).toBe('內層');
  });

  it('$(( )) 和 (( )) 算術', () => {
    expect(run('echo $((55 * 3))')).toBe('165');
    expect(run('n=1; n=$((n + 1)); echo $n')).toBe('2');
    expect(run('n=0; ((n++)); ((n += 5)); echo $n')).toBe('6');
    expect(run('echo $(( (2 + 3) * 4 % 7 ))')).toBe('6');
    expect(run('echo $((1 / 0))')).toContain('不能除以 0');
  });

  it('大括號展開', () => {
    expect(run('echo {1..3}')).toBe('1 2 3');
    expect(run('echo a{b,c}')).toBe('ab ac');
    expect(run('echo {a..c}')).toBe('a b c');
  });

  it('萬用字元：沒有符合就保留原樣、有引號不展開', () => {
    expect(run('echo *.txt')).toBe('a.txt b.txt');
    expect(run('echo *.zzz')).toBe('*.zzz');
    expect(run('echo "*.txt"')).toBe('*.txt');
    expect(run('echo ?.txt')).toBe('a.txt b.txt');
  });
});

describe('內建指令', () => {
  it('echo -n 不換行、-e 認得 \\n \\t', () => {
    expect(run('echo -n 珍珠; echo 奶茶')).toBe('珍珠奶茶');
    expect(run('echo -e "a\\tb\\nc"')).toBe('a\tb\nc');
  });

  it('printf 格式', () => {
    expect(run('printf "%s 一杯 %d 元\\n" 奶茶 55')).toBe('奶茶 一杯 55 元');
    expect(run('printf "%05.1f|%-4s|%3d\\n" 3.14159 ab 7')).toBe('003.1|ab  |  7');
    expect(run('printf "%s\\n" a b c')).toBe('a\nb\nc');
  });

  it('test 和 [ ]：檔案、字串、數字', () => {
    expect(run('[ -f a.txt ] && echo 有')).toBe('有');
    expect(run('[ -d a.txt ] || echo 不是資料夾')).toBe('不是資料夾');
    expect(run('test 3 -gt 2 && echo 大')).toBe('大');
    expect(run('x=y; [ "$x" = "y" ] && echo 一樣')).toBe('一樣');
    expect(run('[ -z "" ] && echo 空的')).toBe('空的');
    expect(run('[ abc -eq 1 ]; echo $?')).toContain('需要整數');
  });

  it('[ ] 少了空格會提醒', () => {
    expect(run('[3 -gt 2]')).toContain('[ 的後面要空一格');
    expect(run('[ 3 -gt 2]')).toContain('少了結尾的 ]');
  });

  it('[[ ]]：萬用字元、正規表示式、&&', () => {
    expect(run('f=menu.txt; [[ $f == *.txt ]] && echo 文字檔')).toBe('文字檔');
    expect(run('[[ abc =~ ^a ]] && echo 對')).toBe('對');
    expect(run('[[ -f a.txt && -d dir ]] && echo 都有')).toBe('都有');
    expect(run('n=5; [[ $n -gt 3 ]] && echo 大於')).toBe('大於');
  });

  it('read 從管線或檔案一次讀一行', () => {
    expect(run('echo 阿嬤 珍奶 | { read who what; echo "$what/$who"; }')).toBe('珍奶/阿嬤');
    expect(run('while read l; do echo "* $l"; done < b.txt')).toBe('* 紅茶\n* 珍珠');
    expect(run('cat b.txt | while read l; do echo "-$l"; done')).toBe('-紅茶\n-珍珠');
    expect(run('read name')).toContain('沒辦法停下來等你打字');
  });

  it('export 讓變數出現在 env', () => {
    expect(run('export SHOP=阿嬤; env | grep SHOP')).toBe('SHOP=阿嬤');
    expect(run('SHOP=阿嬤; env | grep -c SHOP')).toBe('0');
  });

  it('unset 刪掉變數', () => {
    expect(run('X=1; unset X; echo "[$X]"')).toBe('[]');
  });

  it('cd - 回到上一個資料夾', () => {
    const w = world();
    runLine(w, 'cd dir');
    expect(out(w, 'cd -')).toBe(HOME);
    expect(w.cwd).toBe(HOME);
  });

  it('type 分辨內建指令、程式、關鍵字、函式', () => {
    expect(run('type cd')).toContain('內建');
    expect(run('type ls')).toContain('/usr/bin/ls');
    expect(run('type if')).toContain('關鍵字');
    expect(run('hi() { echo hi; }; type hi')).toContain('函式');
  });

  it('seq', () => {
    expect(run('seq 3')).toBe('1\n2\n3');
    expect(run('seq -s , 1 2 7')).toBe('1,3,5,7');
  });

  it('basename 和 dirname', () => {
    expect(run('basename /home/you/menu.txt .txt')).toBe('menu');
    expect(run('dirname /home/you/menu.txt')).toBe('/home/you');
  });

  it('eval 和 let', () => {
    expect(run('cmd="echo 嗨"; eval $cmd')).toBe('嗨');
    expect(run('let x=3*4; echo $x')).toBe('12');
  });

  it('打錯字會建議', () => {
    expect(run('ehco 你好')).toContain('echo');
  });
});

describe('重新導向', () => {
  it('2> 和 2>/dev/null', () => {
    const w = world();
    expect(out(w, 'ls nope 2> err.txt')).toBe('');
    expect(w.fs.read(HOME + '/err.txt')).toContain('nope');
    expect(out(w, 'ls nope 2>/dev/null; echo $?')).toBe('2');
  });

  it('2>&1 和 &>', () => {
    const w = world();
    expect(out(w, 'ls nope 2>&1 | wc -l')).toBe('1');
    runLine(w, 'ls nope a.txt &> all.txt');
    expect(w.fs.read(HOME + '/all.txt')).toContain('a.txt');
    expect(w.fs.read(HOME + '/all.txt')).toContain('nope');
  });

  it('< 從檔案讀', () => {
    expect(run('wc -l < a.txt')).toBe('3');
  });

  it('<< 這裡文件（Heredoc）支援單引號原樣、變數展開與多行續打；<<< 提醒替代做法', () => {
    const w = world();
    expect(runLine(w, 'cat << EOF').incomplete).toBe(true);
    runLine(w, "cat << 'EOF' > script.sh\n#!/bin/bash\necho \"$1\"\nEOF");
    expect(w.fs.read(HOME + '/script.sh')).toBe('#!/bin/bash\necho "$1"\n');
    runLine(w, 'NAME=游標');
    expect(out(w, 'cat << EOF\n嗨 $NAME\nEOF')).toBe('嗨 游標');
    expect(run('cat <<< hi')).toContain('不支援');
  });
});

describe('流程控制', () => {
  it('if / elif / else', () => {
    const script = (n: number) => `n=${n}; if [ $n -gt 50 ]; then echo 大杯; elif [ $n -gt 30 ]; then echo 中杯; else echo 小杯; fi`;
    expect(run(script(60))).toBe('大杯');
    expect(run(script(40))).toBe('中杯');
    expect(run(script(10))).toBe('小杯');
  });

  it('for 清單、萬用字元、(( ))', () => {
    expect(run('for t in 紅茶 綠茶; do echo "$t 一杯"; done')).toBe('紅茶 一杯\n綠茶 一杯');
    expect(run('for f in *.txt; do echo $f; done')).toBe('a.txt\nb.txt');
    expect(run('for ((i=0; i<3; i++)); do echo $i; done')).toBe('0\n1\n2');
  });

  it('while 和 until', () => {
    expect(run('n=1; while [ $n -le 3 ]; do echo $n; n=$((n+1)); done')).toBe('1\n2\n3');
    expect(run('n=3; until [ $n -eq 0 ]; do echo $n; ((n--)); done')).toBe('3\n2\n1');
  });

  it('break 和 continue', () => {
    expect(run('for i in 1 2 3 4; do if [ $i -eq 3 ]; then break; fi; echo $i; done')).toBe('1\n2');
    expect(run('for i in 1 2 3; do if [ $i -eq 2 ]; then continue; fi; echo $i; done')).toBe('1\n3');
  });

  it('case', () => {
    const c = (v: string) => `case ${v} in 紅*) echo 紅 ;; 奶*|綠*) echo 奶綠 ;; *) echo 其他 ;; esac`;
    expect(run(c('奶茶'))).toBe('奶綠');
    expect(run(c('紅茶'))).toBe('紅');
    expect(run(c('咖啡'))).toBe('其他');
  });

  it('無窮迴圈會被停下來', () => {
    const r = runLine(world(), 'while true; do :; done');
    expect(r.ok).toBe(false);
    expect(r.lines.map((l) => l.text).join('')).toContain('無窮迴圈');
  });

  it('多行輸入：還沒打完時回報 incomplete，引號沒關是錯誤', () => {
    const w = world();
    expect(runLine(w, 'for i in 1 2; do').incomplete).toBe(true);
    expect(runLine(w, 'if true; then echo hi').incomplete).toBe(true);
    expect(runLine(w, 'hi() {').incomplete).toBe(true);
    expect(runLine(w, 'echo "abc').incomplete).toBeFalsy();
    expect(out(w, 'for i in 1 2\ndo\n  echo $i\ndone')).toBe('1\n2');
  });

  it('{ } 群組和 ( ) 子 shell', () => {
    expect(run('{ echo a; echo b; } | wc -l')).toBe('2');
    const w = world();
    runLine(w, '(cd dir; X=1)');
    expect(w.cwd).toBe(HOME);
    expect(out(w, 'echo "[$X]"')).toBe('[]');
  });
});

describe('函式', () => {
  it('定義、呼叫、參數', () => {
    expect(run('hi() { echo "你好 $1"; }; hi 阿嬤')).toBe('你好 阿嬤');
    expect(run('function count { echo $#; }; count a b c')).toBe('3');
  });

  it('"$@" 保留每個參數', () => {
    expect(run('f() { for a in "$@"; do echo "[$a]"; done; }; f "a b" c')).toBe('[a b]\n[c]');
  });

  it('return 設定結束狀態、local 不影響外面', () => {
    expect(run('f() { return 3; }; f; echo $?')).toBe('3');
    expect(run('x=0; f() { local x=1; echo $x; }; f; echo $x')).toBe('1\n0');
  });

  it('shift 把參數往前移', () => {
    expect(run('f() { shift; echo $1; }; f a b')).toBe('b');
  });

  it('函式定義會記住，呼叫有事件', () => {
    const w = world();
    runLine(w, 'greet() { echo 歡迎光臨; }');
    const r = runLine(w, 'greet');
    expect(r.lines.map((l) => l.text)).toEqual(['歡迎光臨']);
    expect(has(r.events, (e) => e.type === 'call' && e.name === 'greet')).toBe(true);
  });
});

describe('腳本與權限', () => {
  it('沒有執行權限不能用 ./ 執行，chmod +x 之後可以', () => {
    const w = world();
    runLine(w, `echo 'echo "開店囉 $1"' > open.sh`);
    const denied = runLine(w, './open.sh 阿嬤');
    expect(denied.ok).toBe(false);
    expect(denied.lines.map((l) => l.text).join('\n')).toContain('chmod +x');
    expect(has(denied.events, (e) => e.type === 'script' && e.code === 126)).toBe(true);
    runLine(w, 'chmod +x open.sh');
    const r = runLine(w, './open.sh 阿嬤');
    expect(r.lines.map((l) => l.text)).toEqual(['開店囉 阿嬤']);
    expect(has(r.events, (e) => e.type === 'script' && e.via === 'exec' && e.code === 0)).toBe(true);
  });

  it('bash 檔名 不需要執行權限；忘了 ./ 會提醒', () => {
    const w = world();
    w.fs.write(HOME + '/hi.sh', '#!/bin/bash\n# 打招呼\necho "hi $#"\n');
    expect(out(w, 'bash hi.sh a b')).toBe('hi 2');
    expect(out(w, 'hi.sh')).toContain('./hi.sh');
  });

  it('腳本的變數和 cd 不會留下來，source 會', () => {
    const w = world();
    w.fs.write(HOME + '/set.sh', 'X=42\ncd dir\n');
    runLine(w, 'bash set.sh');
    expect(out(w, 'echo "[$X]"')).toBe('[]');
    expect(w.cwd).toBe(HOME);
    runLine(w, 'source set.sh');
    expect(out(w, 'echo $X')).toBe('42');
    expect(w.cwd).toBe(HOME + '/dir');
  });

  it('只有 export 的變數會傳給腳本', () => {
    const w = world();
    w.fs.write(HOME + '/show.sh', 'echo "[$SHOP][$T]"\n');
    expect(out(w, 'export SHOP=阿嬤; T=1; bash show.sh')).toBe('[阿嬤][]');
    expect(out(w, 'T=2 bash show.sh')).toBe('[阿嬤][2]');
  });

  it('exit 結束腳本並設定 $?；set -e 遇到錯誤就停', () => {
    const w = world();
    w.fs.write(HOME + '/ex.sh', 'echo a\nexit 3\necho b\n');
    expect(out(w, 'bash ex.sh; echo $?')).toBe('a\n3');
    w.fs.write(HOME + '/e.sh', 'set -e\nfalse\necho 不該出現\n');
    expect(out(w, 'bash e.sh; echo $?')).toBe('1');
  });

  it('腳本語法錯誤會說第幾行', () => {
    const w = world();
    w.fs.write(HOME + '/bad.sh', 'if true; then\n  echo hi\n');
    expect(out(w, 'bash bad.sh')).toMatch(/bad\.sh：第 \d+ 行：.*fi/);
  });

  it('bash -c 和腳本參數', () => {
    expect(run(`bash -c 'echo $1-$2' x 甲 乙`)).toBe('甲-乙');
    expect(run(`bash -c 'exit 4'; echo $?`)).toBe('4');
  });

  it('chmod：+x、數字、ls -l 顯示權限', () => {
    const w = world();
    runLine(w, 'chmod +x a.txt');
    expect(out(w, 'ls -l a.txt')).toMatch(/^-rwxr-xr-x/);
    runLine(w, 'chmod 600 a.txt');
    expect(out(w, 'ls -l a.txt')).toMatch(/^-rw-------/);
    runLine(w, 'chmod go+r,u-w a.txt');
    expect(out(w, 'ls -l a.txt')).toMatch(/^-r--r--r--/);
    expect(runLine(w, 'chmod abc a.txt').ok).toBe(false);
    expect(has(events(w, 'chmod 644 a.txt'), (e) => e.type === 'chmod' && e.mode === 0o644)).toBe(true);
  });

  it('沒有讀取權限不能 cat，唯讀檔不能 >', () => {
    const w = world();
    runLine(w, 'chmod u-r a.txt');
    expect(out(w, 'cat a.txt')).toContain('權限不足');
    runLine(w, 'chmod 444 b.txt');
    expect(out(w, 'echo x > b.txt')).toContain('唯讀');
    expect(w.fs.read(HOME + '/b.txt')).toBe('紅茶\n珍珠\n');
  });

  it('搬移和複製保留權限', () => {
    const w = world();
    runLine(w, 'chmod +x a.txt; mv a.txt run.sh; cp run.sh run2.sh');
    expect(w.fs.can(HOME + '/run.sh', 'x')).toBe(true);
    expect(w.fs.can(HOME + '/run2.sh', 'x')).toBe(true);
  });
});

describe('Bash QA 回歸測試（QA-B01～B10）', () => {
  it('QA-B01：算術展開 &&、||、?: 短路求值不執行死分支', () => {
    expect(run('echo $((0 && 1/0))')).toBe('0');
    expect(run('echo $((1 || 1/0))')).toBe('1');
    expect(run('echo $((1 ? 10 : 1/0))')).toBe('10');
    expect(run('n=0; echo $((0 && ++n)) $n')).toBe('0 0');
    expect(run('n=0; echo $((1 || ++n)) $n')).toBe('1 0');
  });

  it('QA-B02：export -n 取消匯出；local x 未指派時為未定義', () => {
    expect(run('export EX=1; export -n EX; printenv EX; echo $?')).toBe('1');
    expect(run('x=outer; f() { local x; echo "${x-UNSET}"; }; f; echo "$x"')).toBe('UNSET\nouter');
  });

  it('QA-B03：set -e 腳本內 && 左側失敗不中止；頂層子 shell 內 set -e 生效', () => {
    const w = world();
    w.fs.write(HOME + '/e_and.sh', 'set -e\nfalse && echo no\necho survived\n');
    expect(out(w, 'bash e_and.sh')).toBe('survived');
    expect(out(w, '( set -e; false; echo nope )')).toBe('');
  });

  it('QA-B04：管線左側的 cd 與變數指派不洩漏到外層 shell', () => {
    const w = world();
    runLine(w, 'cd dir | cat');
    expect(w.cwd).toBe(HOME);
    expect(out(w, 'LEAK=99 | true; echo "[$LEAK]"')).toBe('[]');
  });

  it('QA-B05：指令前暫時指派支援 += 且重複指派還原順序正確', () => {
    expect(run('X=1; X+=2 bash -c \'echo "$X"\'; echo "$X"')).toBe('12\n1');
    expect(run('Y=old; Y=a Y=b true; echo "$Y"')).toBe('old');
  });

  it('QA-B06：未加引號的變數在模式位置保留萬用字元，有引號時照字面比對', () => {
    expect(run('pat="*.txt"; [[ menu.txt == $pat ]] && echo hit')).toBe('hit');
    expect(run('pat="*.txt"; [[ menu.txt == "$pat" ]] && echo hit || echo miss')).toBe('miss');
    expect(run('pat="*.txt"; case menu.txt in $pat) echo hit ;; esac')).toBe('hit');
    expect(run('p="*."; f="a.b.txt"; echo "${f#$p}"')).toBe('b.txt');
  });

  it('QA-B07：[[ ]] 的 &&／|| 短路求值不展開未執行的分支', () => {
    const w = world();
    runLine(w, '[[ 1 == 2 && $(touch should_not_exist.txt) == "" ]]');
    expect(w.fs.exists(HOME + '/should_not_exist.txt')).toBe(false);
    runLine(w, '[[ 1 == 1 || $(touch should_not_exist2.txt) == "" ]]');
    expect(w.fs.exists(HOME + '/should_not_exist2.txt')).toBe(false);
  });

  it('QA-B08：exit 與 return 給非數字參數會報錯並回傳 2', () => {
    const w = world();
    const r1 = runLine(w, "bash -c 'exit abc'");
    expect(r1.ok).toBe(false);
    expect(w.sh?.status).toBe(2);
    expect(out(w, 'f() { return abc; }; f; echo $?')).toContain('2');
  });

  it('QA-B09：輸入重新導向 < /dev/null 正常提供空輸入', () => {
    const w = world();
    const r = runLine(w, 'cat < /dev/null');
    expect(r.ok).toBe(true);
    expect(r.lines).toEqual([]);
  });

  it('QA-B10：chmod -R 遞迴套用到資料夾內檔案', () => {
    const w = world();
    expect(w.fs.can(HOME + '/dir/inner.txt', 'x')).toBe(false);
    expect(runLine(w, 'chmod -R +x dir').ok).toBe(true);
    expect(w.fs.can(HOME + '/dir', 'x')).toBe(true);
    expect(w.fs.can(HOME + '/dir/inner.txt', 'x')).toBe(true);
  });
});

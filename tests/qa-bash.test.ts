/**
 * QA：Bash 直譯器行為測試。
 * 標準是真實 GNU Bash 5.x 的行為（展開規則、結束碼、作用域與流程控制）；
 * 錯誤訊息是中文，只比對意思與結束碼。
 * 還沒修好的差異以 it.skip 標記並寫上 QA-B 編號；QA-B01～B10 已在 1f82b60 修好，轉為正式測試。
 */
import { describe, expect, it } from 'vitest';
import { HOME } from '../src/engine/path';
import { runLine } from '../src/engine/shell';
import type { World } from '../src/engine/types';
import { buildVfs } from '../src/engine/vfs';

function world(): World {
  return {
    fs: buildVfs(HOME, {
      'a.txt': '蘋果\n香蕉\n珍珠奶茶\n',
      'b.txt': '紅茶\n珍珠\n',
      'c.md': '# 標題\n',
      'dir/inner.txt': 'hello\n',
      'empty/': null,
    }),
    cwd: HOME,
    git: null,
  };
}

const run = (w: World, cmd: string) => runLine(w, cmd);
const out = (w: World, cmd: string) =>
  runLine(w, cmd)
    .lines.filter((l) => l.kind !== 'err' && l.kind !== 'dim' && l.kind !== 'hint')
    .map((l) => l.text)
    .join('\n');
const errs = (w: World, cmd: string) =>
  runLine(w, cmd)
    .lines.filter((l) => l.kind === 'err')
    .map((l) => l.text)
    .join('\n');

describe('變數指派與展開', () => {
  it('一般指派、連續指派、+= 附加、unset 與 export', () => {
    const w = world();
    expect(out(w, 'A=1 B=$A; echo "$A:$B"')).toBe('1:1');
    expect(out(w, 'A+=00; echo $A')).toBe('100');
    expect(out(w, 'unset A; echo "[$A]"')).toBe('[]');
    expect(out(w, 'export EX=hi; env | grep EX')).toBe('EX=hi');
    expect(out(w, 'LOCAL_ONLY=1; printenv LOCAL_ONLY; echo $?')).toBe('1');
  });

  it('暫時環境變數不影響同列已展開的參數，且執行完會還原', () => {
    const w = world();
    w.fs.write(`${HOME}/show.sh`, 'echo "$X"\n');
    expect(out(w, 'X=old; X=tmp echo "$X"')).toBe('old');
    expect(out(w, 'X=tmp bash show.sh')).toBe('tmp');
    expect(out(w, 'echo "$X"')).toBe('old');
  });

  it(':- 與 -、:= 與 =、:+ 與 +、:? 區分未設定與空字串', () => {
    const w = world();
    expect(out(w, 'EMPTY=""; echo "${EMPTY:-def}" "${EMPTY-def}"')).toBe('def ');
    expect(out(w, 'echo "${UNSET:-def}" "${UNSET-def}"')).toBe('def def');
    expect(out(w, 'EMPTY=""; echo "${EMPTY:+alt}" "${EMPTY+alt}"')).toBe(' alt');
    expect(out(w, 'echo "${NEW:=42}:$NEW"')).toBe('42:42');
    const r = run(w, 'echo "${MISSING:?缺少變數}"');
    expect(r.ok).toBe(false);
    expect(r.lines.map((l) => l.text).join('\n')).toContain('缺少變數');
  });

  it('字串長度、去頭去尾（最短/最長）、取代（單次/全部）、大小寫與切片', () => {
    const w = world();
    expect(out(w, 'S="a.b.c"; echo "${#S}" "${S#*.}" "${S##*.}" "${S%.*}" "${S%%.*}"')).toBe('5 b.c c a.b a');
    expect(out(w, 'S="banana"; echo "${S/a/o}" "${S//a/o}"')).toBe('bonana bonono');
    expect(out(w, 'S="hello"; echo "${S^}" "${S^^}"')).toBe('Hello HELLO');
    expect(out(w, 'S="HELLO"; echo "${S,}" "${S,,}"')).toBe('hELLO hello');
    expect(out(w, 'S="abcdef"; echo "${S:2}" "${S:2:2}" "${S: -2}" "${S:1:-1}"')).toBe('cdef cd ef bcde');
  });

  it('set -u 存取未定義變數報錯，但有預設值語法時不報錯', () => {
    const w = world();
    w.fs.write(`${HOME}/u.sh`, 'set -u\necho "${NOPE:-ok}"\necho "$NOPE"\n');
    const r = run(w, 'bash u.sh');
    expect(r.ok).toBe(false);
    expect(r.lines.map((l) => l.text).join('\n')).toContain('ok');
  });

  it('預設環境變數與 PWD / OLDPWD 追蹤', () => {
    const w = world();
    // $USER 要和 whoami 一致，$HOME 要是 /home/<使用者>
    const user = out(w, 'whoami');
    expect(HOME).toBe(`/home/${user}`);
    expect(out(w, 'echo "$HOME|$USER|$PWD"')).toBe(`${HOME}|${user}|${HOME}`);
    expect(out(w, 'cd dir; echo "$PWD|$OLDPWD"')).toBe(`${HOME}/dir|${HOME}`);
    expect(out(w, 'cd -')).toBe(HOME);
  });

  it('export -n 應取消匯出；local x（不給等號）應保持未定義而非空字串', () => {
    // QA-B02（1f82b60 已修好；原問題）：export -n 把 -n 濾掉後反而照常匯出；local x 預設設成 '' 而非未定義
    const w = world();
    expect(out(w, 'export EX=1; export -n EX; printenv EX; echo $?')).toBe('1');
    expect(out(w, 'x=outer; f() { local x; echo "${x-UNSET}"; }; f')).toBe('UNSET');
  });

  it('指令前暫時指派應支援 +=，且同變數多次暫時指派應正確還原原值', () => {
    // QA-B05（1f82b60 已修好；原問題）：runSimple 暫時指派忽略 a.append，且 finally 順向還原導致重複變數蓋掉舊值
    const w = world();
    expect(out(w, 'X=1; X+=2 bash -c \'echo "$X"\'')).toBe('12');
    expect(out(w, 'Y=old; Y=a Y=b true; echo "$Y"')).toBe('old');
  });
});

describe('單引號、雙引號與跳脫', () => {
  it('單引號原封不動、雙引號展開變數與指令替換、雙引號只跳脫特定字元', () => {
    const w = world();
    run(w, 'V="a   b"');
    expect(out(w, "echo '$V $(echo hi) $((1+1))'")).toBe('$V $(echo hi) $((1+1))');
    expect(out(w, 'echo "$V"')).toBe('a   b');
    expect(out(w, 'echo $V')).toBe('a b');
    expect(out(w, 'echo "\\$V \\"hi\\" \\\\ \\n"')).toBe('$V "hi" \\ \\n');
  });

  it('空引號保留空參數、# 在詞首為註解但在詞中保留字面', () => {
    const w = world();
    expect(out(w, 'f() { echo "$#"; }; f "" ""')).toBe('2');
    expect(out(w, 'echo hi # 這是註解')).toBe('hi');
    expect(out(w, 'echo foo#bar')).toBe('foo#bar');
  });

  it('大括號展開（逗號與範圍、補零、遞減）在引號內不展開', () => {
    const w = world();
    expect(out(w, 'echo {3..1}')).toBe('3 2 1');
    expect(out(w, 'echo {01..03}')).toBe('01 02 03');
    expect(out(w, 'echo "{1..3}"')).toBe('{1..3}');
    expect(out(w, 'echo pre-{a,b}-post')).toBe('pre-a-post pre-b-post');
  });
});

describe('指令替換與算術展開', () => {
  it('$(...) 去掉尾端換行但保留中間換行，且變數與 cd 隔離在子 shell', () => {
    const w = world();
    expect(out(w, 'X=$(printf "a\\nb\\n\\n"); echo "$X"')).toBe('a\nb');
    expect(out(w, 'X=1; Y=$(X=99; cd dir; pwd); echo "$X|$PWD|$Y"')).toBe(`1|${HOME}|${HOME}/dir`);
  });

  it('純賦值帶有失敗的指令替換時，$? 反映指令替換的結束碼', () => {
    const w = world();
    expect(out(w, 'X=$(false); echo $?')).toBe('1');
    expect(out(w, 'X=$(exit 7); echo $?')).toBe('7');
    expect(out(w, 'X=$(false) Y=$(true); echo $?')).toBe('0');
  });

  it('$(( )) 優先順序、整數截斷除法、次方、位元、前置/後置遞增與 (( )) 結束碼', () => {
    const w = world();
    expect(out(w, 'echo $((2 + 3 * 4)) $((-7 / 2)) $((2 ** 3 ** 2))')).toBe('14 -3 512');
    expect(out(w, 'n=5; echo $((n++)) $((++n)) $n')).toBe('5 7 7');
    expect(out(w, '(( 0 )); echo $?')).toBe('1');
    expect(out(w, '(( 5 > 3 )); echo $?')).toBe('0');
    expect(run(w, 'echo $((10 / 0))').ok).toBe(false);
    expect(run(w, 'echo $((2 ** -1))').ok).toBe(false);
  });

  it('算術 && / || / ?: 應短路求值，不執行死分支', () => {
    // QA-B01（1f82b60 已修好；原問題）：Arith 的 binary() 與 assign() 先求值兩側，導致 0 && 1/0 除以 0 報錯且有副作用
    const w = world();
    expect(out(w, 'echo $((0 && 1/0))')).toBe('0');
    expect(out(w, 'echo $((1 || 1/0))')).toBe('1');
    expect(out(w, 'echo $((1 ? 10 : 1/0))')).toBe('10');
    expect(out(w, 'n=0; echo $((0 && ++n)) $n')).toBe('0 0');
  });
});

describe('條件判斷、流程控制與迴圈', () => {
  it('test / [ ] 支援檔案、字串、整數與 -a/-o/! 組合', () => {
    const w = world();
    expect(out(w, '[ -f a.txt -a -d dir ] && echo ok')).toBe('ok');
    expect(out(w, '[ -f nope -o -s a.txt ] && echo ok')).toBe('ok');
    expect(out(w, '[ ! -s nope ] && echo ok')).toBe('ok');
    expect(out(w, 'test 10 -ge 10 && test -2 -lt 0 && echo ok')).toBe('ok');
    expect(out(w, '[ "a" != "b" ] && echo ok')).toBe('ok');
    expect(run(w, '[ abc -eq 1 ]').ok).toBe(false);
  });

  it('[[ ]] 支援萬用字元、正規表示式、&&/||/! 且未引號空變數不報錯', () => {
    const w = world();
    expect(out(w, 'EMPTY=""; [[ $EMPTY == "" ]] && echo ok')).toBe('ok');
    expect(out(w, '[[ "order-42" =~ ^order-[0-9]+$ ]] && echo ok')).toBe('ok');
    expect(out(w, '[[ ! -d a.txt && -r a.txt ]] && echo ok')).toBe('ok');
    expect(out(w, 'pat="*.txt"; [[ "menu.txt" == "$pat" ]] || echo literal')).toBe('literal');
  });

  it('if 沒命中且無 else、空 for 迴圈、未命中的 case 結束碼皆為 0', () => {
    const w = world();
    expect(out(w, 'false; if false; then echo x; fi; echo $?')).toBe('0');
    expect(out(w, 'false; for x in ; do echo $x; done; echo $?')).toBe('0');
    expect(out(w, 'false; case z in a) echo a ;; esac; echo $?')).toBe('0');
  });

  it('省略 in 的 for 遍歷位置參數、C 風格 for 搭配 continue 仍執行步進、break 2 跳出雙層迴圈', () => {
    const w = world();
    expect(out(w, 'f() { for x; do echo "[$x]"; done; }; f "a b" c')).toBe('[a b]\n[c]');
    expect(out(w, 'for ((i=0; i<4; i++)); do if ((i==2)); then continue; fi; echo $i; done')).toBe('0\n1\n3');
    expect(out(w, 'for i in 1 2; do for j in a b; do echo "$i$j"; if [ "$j" = a ]; then break 2; fi; done; done')).toBe('1a');
  });

  it('未加引號的變數在 [[ == ]]、case、${x#pat} 應作為萬用字元比對', () => {
    // QA-B06（1f82b60 已修好；原問題）：expandPattern 呼叫 fields(w, io, false) 時 !split 把未引號變數的萬用字元全部跳脫
    const w = world();
    expect(out(w, 'pat="*.txt"; [[ menu.txt == $pat ]] && echo hit')).toBe('hit');
    expect(out(w, 'pat="*.txt"; case menu.txt in $pat) echo hit ;; esac')).toBe('hit');
    expect(out(w, 'p="*."; f="a.b.txt"; echo "${f#$p}"')).toBe('b.txt');
  });

  it('[[ ]] 裡的 && / || 應短路求值，不展開右側指令替換', () => {
    // QA-B07（1f82b60 已修好；原問題）：evalCond 一開始就展開全部 items，左側為假時右側 $() 仍會執行
    const w = world();
    run(w, '[[ 1 == 2 && $(touch should_not_exist.txt) == "" ]]');
    expect(w.fs.exists(`${HOME}/should_not_exist.txt`)).toBe(false);
  });
});

describe('函式、腳本、重新導向與結束碼', () => {
  it('"$@" 在 0 參數時展開成 0 個參數；shift 超界回傳非 0', () => {
    const w = world();
    expect(out(w, 'f() { n=0; for a in "$@"; do ((n++)); done; echo $n; }; f')).toBe('0');
    expect(out(w, 'f() { shift 2; echo $?; }; f only_one')).toBe('1');
  });

  it('函式過深遞迴會安全中止且回報錯誤', () => {
    const w = world();
    const r = run(w, 'boom() { boom; }; boom');
    expect(r.ok).toBe(false);
    expect(errs(w, 'boom')).toContain('太多層');
  });

  it('重新導向順序：> file 2>&1 與 2>&1 > file、純重新導向建檔與多檔重新導向', () => {
    const w = world();
    run(w, 'ls nope a.txt > both.txt 2>&1');
    expect(w.fs.read(`${HOME}/both.txt`)).toContain('a.txt');
    expect(w.fs.read(`${HOME}/both.txt`)).toContain('nope');

    const r = run(w, 'ls nope a.txt 2>&1 > only_out.txt');
    expect(w.fs.read(`${HOME}/only_out.txt`)).toBe('a.txt\n');
    expect(r.lines.map((l) => l.text).join('\n')).toContain('nope');

    run(w, '> empty_new.txt');
    expect(w.fs.read(`${HOME}/empty_new.txt`)).toBe('');

    run(w, 'echo hi > first.txt > second.txt');
    expect(w.fs.read(`${HOME}/first.txt`)).toBe('');
    expect(w.fs.read(`${HOME}/second.txt`)).toBe('hi\n');
  });

  it('source 與 . 可傳遞位置參數並保留對外層變數與 cwd 的修改', () => {
    const w = world();
    w.fs.write(`${HOME}/cfg.sh`, 'GOT="$1-$2"\ncd dir\n');
    expect(out(w, '. cfg.sh 甲 乙; echo "$GOT|$PWD"')).toBe(`甲-乙|${HOME}/dir`);
  });

  it('&& / || 鏈結與 ! 反轉結束碼，管線取最後一個指令的結束碼', () => {
    const w = world();
    expect(out(w, 'false || true && echo yes')).toBe('yes');
    expect(out(w, 'true && false || echo fallback')).toBe('fallback');
    expect(out(w, '! true; echo $?')).toBe('1');
    expect(out(w, '! false; echo $?')).toBe('0');
    expect(out(w, 'false | true; echo $?')).toBe('0');
    expect(out(w, 'true | false; echo $?')).toBe('1');
  });

  it('set -e 腳本裡 &&/|| 左側失敗不應中止腳本；子 shell 內 set -e 也應生效', () => {
    // QA-B03（1f82b60 已修好；原問題）：runList 在 runAndOr 回傳 1 後觸發 errexit；且頂層子 shell 的 scriptDepth 為 0
    const w = world();
    w.fs.write(`${HOME}/e_and.sh`, 'set -e\nfalse && echo no\necho survived\n');
    expect(out(w, 'bash e_and.sh')).toBe('survived');
    expect(out(w, '( set -e; false; echo nope )')).toBe('');
  });

  it('管線左側的 cd 與變數指派不應洩漏到外層 shell', () => {
    // QA-B04（1f82b60 已修好；原問題）：runPipe 未將管線各段隔離在子 shell 中
    const w = world();
    run(w, 'cd dir | cat');
    expect(w.cwd).toBe(HOME);
    expect(out(w, 'LEAK=99 | true; echo "[$LEAK]"')).toBe('[]');
  });

  it('exit / return 給非數字參數應報錯且回傳非 0（不可因 NaN & 255 變成 0）', () => {
    // QA-B08（1f82b60 已修好；原問題）：Number("abc") & 255 在 JS 中等於 0，導致 exit abc / return abc 誤判成功
    const w = world();
    expect(run(w, "bash -c 'exit abc'").ok).toBe(false);
    expect(out(w, 'f() { return abc; }; f; echo $?')).not.toBe('0');
  });

  it('< /dev/null 應提供空輸入並成功', () => {
    // QA-B09（1f82b60 已修好；原問題）：withRedirs 的 < 輸入導向未特例處理 /dev/null
    const w = world();
    const r = run(w, 'cat < /dev/null');
    expect(r.ok).toBe(true);
    expect(r.lines).toHaveLength(0);
  });

  it('chmod -R 應遞迴套用到子檔案權限', () => {
    // QA-B10（1f82b60 已修好；原問題）：commands.ts 的 chmod 直接過濾掉 -R，不會遞迴修改資料夾內容
    const w = world();
    run(w, 'chmod -R +x dir');
    expect(w.fs.can(`${HOME}/dir/inner.txt`, 'x')).toBe(true);
  });
});

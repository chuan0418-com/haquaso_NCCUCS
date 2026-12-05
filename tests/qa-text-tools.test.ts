/**
 * QA：中後段文字工具（find、xargs、sed、awk、jq、curl 離線模擬）行為測試。
 * 標準是真實 GNU findutils／GNU sed／GNU awk（gawk）／jq 1.7／curl 的行為；錯誤訊息是中文，只比對意思與結束碼。
 * 還沒修好的差異以 it.skip 標記並寫上 QA-U 編號（接續第一批的 QA-U01～U11）。
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { HOME } from '../src/engine/path';
import { runLine } from '../src/engine/shell';
import type { World } from '../src/engine/types';
import { buildVfs } from '../src/engine/vfs';

const STATUS = {
  kingdom: 'Shellandia',
  beacons: [
    { name: 'north_spire', status: 'ok', mana: 92 },
    { name: 'mist_beacon', status: 'warning', mana: 28 },
    { name: 'echo_tower', status: 'warning', mana: 15 },
  ],
};
const API = 'http://beacon.shellandia/api/status';

function world(): World {
  return {
    fs: buildVfs(HOME, {
      'notes.txt': 'apple banana apple\ncherry\n# comment\nold value\n',
      'data.csv': 'name,score\nalice,90\nbob,72\ncarol,85\n',
      'scores.txt': 'alice 90 A\nbob 72 C\ncarol 85 B\n',
      'logs/app.log': 'INFO start\nERROR boom\n',
      'logs/error.log': 'ERROR disk\n',
      'logs/old/archive.log': 'old\n',
      'logs/readme.txt': 'logs here\n',
      'status.json': JSON.stringify(STATUS),
      'list.json': '[{"name":"a","v":1},{"name":"b","v":2}]',
      'supply/potion.txt': 'heal\n',
      'empty/': null,
    }),
    cwd: HOME,
    git: null,
  };
}

const run = (w: World, cmd: string) => runLine(w, cmd);
/** 標準輸出（去掉錯誤、灰色說明與提示行） */
const out = (w: World, cmd: string) =>
  runLine(w, cmd)
    .lines.filter((l) => l.kind !== 'err' && l.kind !== 'dim' && l.kind !== 'hint')
    .map((l) => l.text)
    .join('\n');
const lines = (w: World, cmd: string) => out(w, cmd).split('\n').filter(Boolean);
const sorted = (w: World, cmd: string) => lines(w, cmd).sort();
const status = (w: World) => w.sh?.status;
const NOENT = '沒有這個檔案或資料夾';

describe('find：依名稱與類型尋找', () => {
  it('-name 會遞迴搜尋所有子資料夾，路徑以起點開頭', () => {
    const w = world();
    expect(sorted(w, "find . -name '*.log'")).toEqual(['./logs/app.log', './logs/error.log', './logs/old/archive.log']);
    expect(sorted(w, "find logs -name '*.log'")).toEqual(['logs/app.log', 'logs/error.log', 'logs/old/archive.log']);
  });

  it('-type d／-type f 與 -iname 不分大小寫', () => {
    const w = world();
    expect(sorted(w, 'find logs -type d')).toEqual(['logs', 'logs/old']);
    expect(sorted(w, "find . -type f -name 'n*'")).toEqual(['./notes.txt']);
    expect(sorted(w, "find . -iname '*.LOG'")).toEqual(['./logs/app.log', './logs/error.log', './logs/old/archive.log']);
  });

  it('起點不存在：No such file or directory，結束碼非 0', () => {
    const w = world();
    const r = run(w, 'find nope');
    expect(r.ok).toBe(false);
    expect(r.lines.map((l) => l.text).join('\n')).toContain(NOENT);
  });

  it('-exec cmd {} \\; 逐一執行，-exec cmd {} + 一次帶入全部', () => {
    const w = world();
    expect(out(w, "find logs -name '*.log' -exec cat {} \\;").split('\n').sort()).toEqual(['ERROR boom', 'ERROR disk', 'INFO start', 'old']);
    const batch = lines(w, "find logs -name '*.log' -exec echo {} +");
    expect(batch).toHaveLength(1);
    expect(batch[0].split(' ').sort()).toEqual(['logs/app.log', 'logs/error.log', 'logs/old/archive.log']);
  });

  it('find 的結果可以接管線計數', () => {
    const w = world();
    expect(out(w, "find . -name '*.log' | wc -l")).toBe('3');
  });

  it.skip('-type l 只列出符號連結', () => {
    // QA-U12（未修）：-type 只認得 f、d，給 l 時直接忽略條件，會把所有檔案和資料夾全部列出來
    // GNU find：find . -type l → ./lnk.txt
    const w = world();
    run(w, 'ln -s notes.txt lnk.txt');
    expect(lines(w, 'find . -type l')).toEqual(['./lnk.txt']);
  });

  it.skip('常用選項 -print、-maxdepth、! / -not、-delete', () => {
    // QA-U39（未修，低）：目前一律回「不支援的選項」；-print 是預設動作、-maxdepth 很常見，教材與網路範例大量使用
    const w = world();
    expect(lines(w, "find logs -name '*.txt' -print")).toEqual(['logs/readme.txt']);
    expect(sorted(w, 'find logs -maxdepth 1 -type f')).toEqual(['logs/app.log', 'logs/error.log', 'logs/readme.txt']);
    expect(lines(w, "find logs ! -name '*.log' -type f")).toEqual(['logs/readme.txt']);
    expect(lines(w, "find logs -not -name '*.log' -type f")).toEqual(['logs/readme.txt']);
    expect(run(w, "find logs -name '*.log' -delete").ok).toBe(true);
    expect(lines(w, 'find logs -type f')).toEqual(['logs/readme.txt']);
  });
});

describe('xargs：把輸入變成參數', () => {
  it('把 stdin 的每個字當成參數交給後面的指令', () => {
    const w = world();
    const r = out(w, 'echo notes.txt scores.txt | xargs wc -l');
    expect(r).toMatch(/4\s+notes\.txt/);
    expect(r).toMatch(/3\s+scores\.txt/);
    expect(out(w, "find logs -name '*.log' | xargs cat").split('\n').sort()).toEqual(['ERROR boom', 'ERROR disk', 'INFO start', 'old']);
  });

  it('沒給指令時預設是 echo', () => {
    const w = world();
    expect(out(w, "echo 'a b c' | xargs")).toBe('a b c');
  });

  it('find | xargs rm 會真的刪掉檔案', () => {
    const w = world();
    expect(run(w, "find logs -name '*.log' | xargs rm").ok).toBe(true);
    expect(lines(w, 'find logs -type f')).toEqual(['logs/readme.txt']);
  });

  it.skip('-n 1 每次只帶一個參數；-I {} 把每一行代入指定位置', () => {
    // QA-U37（未修）：xargs 不解析自己的選項，-n／-I 會被當成指令名稱而出現「找不到指令：-n」
    // GNU xargs：printf 'x\ny\n' | xargs -n 1 echo → x、y 各一行；xargs -I {} echo file:{} → 每行各執行一次
    const w = world();
    expect(out(w, "printf 'x\\ny\\n' | xargs -n 1 echo")).toBe('x\ny');
    expect(out(w, "printf 'a.txt\\nb.txt\\n' | xargs -I {} echo file:{}")).toBe('file:a.txt\nfile:b.txt');
    run(w, "printf 'notes.txt\\nscores.txt\\n' | xargs -I {} cp {} empty/");
    expect(w.fs.isFile(`${HOME}/empty/notes.txt`)).toBe(true);
    expect(w.fs.isFile(`${HOME}/empty/scores.txt`)).toBe(true);
  });
});

describe('sed：串流編輯', () => {
  it("s/舊/新/ 每行只換第一個，加 g 全部換", () => {
    const w = world();
    expect(lines(w, "sed 's/apple/APPLE/' notes.txt")[0]).toBe('APPLE banana apple');
    expect(lines(w, "sed 's/apple/APPLE/g' notes.txt")[0]).toBe('APPLE banana APPLE');
  });

  it('/樣式/d 刪除符合的行，分隔符號可以換成 #', () => {
    const w = world();
    expect(lines(w, "sed '/^#/d' notes.txt")).toEqual(['apple banana apple', 'cherry', 'old value']);
    expect(lines(w, "sed 's#old#new#' notes.txt")[3]).toBe('new value');
  });

  it('-i 直接改檔案而且不印出內容；-e 可以串多條規則', () => {
    const w = world();
    expect(out(w, "sed -i 's/old/new/' notes.txt")).toBe('');
    expect(w.fs.read(`${HOME}/notes.txt`)).toBe('apple banana apple\ncherry\n# comment\nnew value\n');
    expect(lines(w, "sed -e 's/apple/A/' -e 's/cherry/C/' notes.txt").slice(0, 2)).toEqual(['A banana apple', 'C']);
  });

  it('沒有任何檔案時讀 stdin；替換字串裡的 $1 只是普通文字', () => {
    const w = world();
    expect(out(w, "echo hello | sed 's/l/L/g'")).toBe('heLLo');
    expect(out(w, "echo 'cost $5' | sed 's/\\$5/$1/'")).toBe('cost $1');
  });

  it('檔案不存在：失敗並說明', () => {
    const w = world();
    const r = run(w, "sed 's/a/b/' nofile.txt");
    expect(r.ok).toBe(false);
    expect(r.lines.map((l) => l.text).join('\n')).toContain(NOENT);
  });

  it.skip('替換字串的 & 代表整段符合文字、\\1 \\2 代表群組、\\& 是字面的 &', () => {
    // QA-U13（未修）：替換字串直接丟給 JS String.replace，& 與 \1 被當成普通文字，反而 $1 會被當成群組
    // GNU sed：echo 'item 42' | sed 's/[0-9][0-9]*/<&>/' → item <42>
    const w = world();
    expect(out(w, "echo 'item 42' | sed 's/[0-9][0-9]*/<&>/'")).toBe('item <42>');
    expect(out(w, "echo 'ab@cd' | sed -E 's/([a-z]+)@([a-z]+)/\\2:\\1/'")).toBe('cd:ab');
    expect(out(w, "echo 'ab@cd' | sed 's/\\([a-z]*\\)@\\([a-z]*\\)/\\2:\\1/'")).toBe('cd:ab');
    expect(out(w, "echo 'x' | sed 's/x/a\\&b/'")).toBe('a&b');
    expect(out(w, "echo 'ab' | sed -E 's/(a)b/[$1]/'")).toBe('[$1]');
  });

  it.skip('樣式或替換字串裡的 ; 不是規則分隔', () => {
    // QA-U14（未修）：parseSedScript 先用 ; 切開整段腳本，s/;/,/g 會被切成 s/ 與 /,/g 而報語法錯誤
    const w = world();
    expect(out(w, "echo 'a;b;c' | sed 's/;/,/g'")).toBe('a,b,c');
    expect(out(w, "echo 'a,b' | sed 's/,/;/'")).toBe('a;b');
  });

  it.skip('不加 -E 時是基本正規表示式（BRE）；s///2 只換第 2 個', () => {
    // QA-U15（未修，低）：樣式直接當 JS 正規表示式，( ) { } + 的意義和 GNU sed BRE 相反；數字旗標被忽略
    // GNU sed：( ) 是字面括號、\+ 是一個以上、{3} 是字面文字，要 -E 才是群組與次數
    const w = world();
    expect(out(w, "echo 'f(x)' | sed 's/(x)/[y]/'")).toBe('f[y]');
    expect(out(w, "echo 'aaa+' | sed 's/a\\+/X/'")).toBe('X+');
    expect(out(w, "echo 'SPELL-104' | sed 's/[0-9]{3}/N/'")).toBe('SPELL-104');
    expect(out(w, "echo 'SPELL-104' | sed -E 's/[0-9]{3}/N/'")).toBe('SPELL-N');
    expect(out(w, "echo hello | sed 's/l/L/2'")).toBe('helLo');
  });

  it.skip('行號位址：-n 2p 只印第 2 行、2d 刪第 2 行', () => {
    // QA-U40（未修，低）：目前只支援 s/// 與 /樣式/d，行號位址與 p 指令都回「目前支援…」
    const w = world();
    expect(out(w, "sed -n '2p' notes.txt")).toBe('cherry');
    expect(lines(w, "sed '2d' notes.txt")).toEqual(['apple banana apple', '# comment', 'old value']);
  });
});

describe('awk：分欄處理', () => {
  it('$1、$3 取欄位，逗號輸出空白；-F 指定分隔符號', () => {
    const w = world();
    expect(lines(w, "awk '{print $1}' scores.txt")).toEqual(['alice', 'bob', 'carol']);
    expect(lines(w, "awk '{print $1, $3}' scores.txt")).toEqual(['alice A', 'bob C', 'carol B']);
    expect(lines(w, "awk -F, '{print $2}' data.csv")).toEqual(['score', '90', '72', '85']);
    expect(lines(w, "awk '{print NF}' scores.txt")).toEqual(['3', '3', '3']);
  });

  it('條件篩選、/樣式/、NR 與 END 加總', () => {
    const w = world();
    expect(lines(w, "awk '$2 > 80' scores.txt")).toEqual(['alice 90 A', 'carol 85 B']);
    expect(lines(w, "awk '$2 >= 85 {print $1}' scores.txt")).toEqual(['alice', 'carol']);
    expect(out(w, "awk '/bob/ {print $2}' scores.txt")).toBe('72');
    expect(out(w, "awk -F, 'NR>1 {sum += $2} END {print sum}' data.csv")).toBe('247');
    expect(out(w, "awk 'END {print NR}' scores.txt")).toBe('3');
  });

  it.skip('字串串接：$1 "-" $2、NR": "$0', () => {
    // QA-U16（未修）：print 只認得單一運算式，串接會印出空白行；$1 "-" $2 更被當成減法印出 0（安靜地算錯）
    const w = world();
    expect(lines(w, `awk '{print $1 "-" $2}' scores.txt`)).toEqual(['alice-90', 'bob-72', 'carol-85']);
    expect(lines(w, `awk '{print NR": "$1}' scores.txt`)).toEqual(['1: alice', '2: bob', '3: carol']);
  });

  it.skip('$NF 是最後一欄', () => {
    // QA-U17（未修）：欄位只認得 $數字，$NF 印出空白；awk '{print $NF}' 是最常見的用法之一
    const w = world();
    expect(lines(w, "awk '{print $NF}' scores.txt")).toEqual(['A', 'C', 'B']);
    expect(lines(w, "awk '{print $(NF-1)}' scores.txt")).toEqual(['90', '72', '85']);
  });

  it.skip('條件裡的 && 與 ||', () => {
    // QA-U18（未修）：條件只切第一個比較運算子，$2 > 70 && $2 < 90 變成「$2 > '70 && ...'」，三行全部通過（安靜地算錯）
    const w = world();
    expect(lines(w, "awk '$2 > 70 && $2 < 90 {print $1}' scores.txt")).toEqual(['bob', 'carol']);
    expect(lines(w, "awk '$2 < 75 || $2 > 88 {print $1}' scores.txt")).toEqual(['alice', 'bob']);
  });

  it.skip('算術先乘除後加減，括號優先', () => {
    // QA-U19（未修）：運算式從第一個運算子切開，$2 * 2 + 1 被算成 $2 * (2 + 1)，alice 得到 270 而不是 181
    const w = world();
    expect(lines(w, "awk '{print $2 * 2 + 1}' scores.txt")).toEqual(['181', '145', '171']);
    expect(lines(w, "awk '{print ($2 + 10) * 2}' scores.txt")).toEqual(['200', '164', '190']);
  });

  it.skip('printf 與 length() 這類內建函式', () => {
    // QA-U20（未修）：printf 整句被安靜地略過（沒有輸出也沒有錯誤）；length($1) 印出空白
    const w = world();
    expect(lines(w, `awk '{printf "%s:%s\\n", $1, $2}' scores.txt`)).toEqual(['alice:90', 'bob:72', 'carol:85']);
    expect(lines(w, "awk '{print length($1)}' scores.txt")).toEqual(['5', '3', '5']);
  });

  it.skip('~ / !~ 比對與 !/樣式/ 反向篩選', () => {
    // QA-U21（未修）：條件不支援 ~、!~ 與 !，三種寫法都安靜地一行都不印
    const w = world();
    expect(lines(w, "awk '$1 ~ /^a/' scores.txt")).toEqual(['alice 90 A']);
    expect(lines(w, "awk '$1 !~ /o/ {print $1}' scores.txt")).toEqual(['alice']);
    expect(lines(w, "awk '!/bob/' scores.txt")).toEqual(['alice 90 A', 'carol 85 B']);
  });

  it.skip('-v 傳入變數；BEGIN 裡設定 FS', () => {
    // QA-U22（未修）：-v 被當成程式、t=80 被當成檔名而報錯；BEGIN {FS=","} 設了也不會用來切欄位
    const w = world();
    expect(lines(w, "awk -v t=80 '$2 > t {print $1}' scores.txt")).toEqual(['alice', 'carol']);
    expect(lines(w, `awk 'BEGIN {FS=","} NR>1 {print $1}' data.csv`)).toEqual(['alice', 'bob', 'carol']);
  });

  it.skip('小數照 awk 預設格式（%.6g）輸出', () => {
    // QA-U23（未修，低）：直接用 JS 的數字字串，10/3 印出 3.3333333333333335
    const w = world();
    expect(out(w, "awk 'END {print 10/3}' scores.txt")).toBe('3.33333');
    expect(out(w, "awk '{s += $2} END {print s/NR}' scores.txt")).toBe('82.3333');
  });
});

describe('jq：JSON 查詢', () => {
  it('取欄位：字串預設帶引號，-r 輸出原始字串；數字照原樣', () => {
    const w = world();
    expect(out(w, "jq '.kingdom' status.json")).toBe('"Shellandia"');
    expect(out(w, "jq -r '.kingdom' status.json")).toBe('Shellandia');
    expect(out(w, "jq '.beacons[0].name' status.json")).toBe('"north_spire"');
    expect(out(w, "jq -r '.beacons[0].mana' status.json")).toBe('92');
    expect(out(w, "jq '.missing' status.json")).toBe('null');
  });

  it('陣列展開、length、keys、select 篩選', () => {
    const w = world();
    expect(lines(w, "jq '.beacons[].name' status.json")).toEqual(['"north_spire"', '"mist_beacon"', '"echo_tower"']);
    expect(out(w, "jq '.beacons | length' status.json")).toBe('3');
    expect(out(w, "jq -c 'keys' status.json")).toBe('["beacons","kingdom"]');
    expect(lines(w, `jq -r '.beacons[] | select(.status == "warning") | .name' status.json`)).toEqual(['mist_beacon', 'echo_tower']);
    expect(lines(w, "jq -r '.beacons[] | select(.mana < 30) | .name' status.json")).toEqual(['mist_beacon', 'echo_tower']);
  });

  it('預設以 2 格縮排美化輸出，-c 壓成一行', () => {
    const w = world();
    expect(out(w, 'jq . list.json')).toBe('[\n  {\n    "name": "a",\n    "v": 1\n  },\n  {\n    "name": "b",\n    "v": 2\n  }\n]');
    expect(out(w, "jq -c '.beacons[0]' status.json")).toBe('{"name":"north_spire","status":"ok","mana":92}');
  });

  it('輸入不是合法 JSON：失敗', () => {
    const w = world();
    const r = run(w, "echo '{bad' | jq .");
    expect(r.ok).toBe(false);
  });

  it.skip('.[0] 取最上層陣列元素、.[-1] 取最後一個', () => {
    // QA-U24（未修）：路徑只接受 .欄位 開頭，.[0]、.[1].name、.[-1] 都回「不支援的篩選語法」
    const w = world();
    expect(out(w, "jq '.[0].name' list.json")).toBe('"a"');
    expect(out(w, "jq -r '.[1].name' list.json")).toBe('b');
    expect(out(w, "jq -r '.beacons[-1].name' status.json")).toBe('echo_tower');
  });

  it.skip('對陣列取 .欄位 要報錯，不能安靜地回 null', () => {
    // QA-U25（未修）：jq 1.7：jq '.name' list.json → jq: error: Cannot index array with "name"（結束碼 5）
    // 模擬器回 null，玩家會以為欄位不存在，學不到「先用 .[] 展開陣列」
    const w = world();
    const r = run(w, "jq '.name' list.json");
    expect(r.ok).toBe(false);
  });

  it.skip('常用函式：map、[ ] 收集、and、字串插值、{欄位} 建物件', () => {
    // QA-U26（未修，低）：以下寫法目前都回「不支援的篩選語法」
    const w = world();
    expect(out(w, "jq -c '.beacons | map(.name)' status.json")).toBe('["north_spire","mist_beacon","echo_tower"]');
    expect(out(w, "jq -c '[.beacons[] | .mana]' status.json")).toBe('[92,28,15]');
    expect(lines(w, `jq -r '.beacons[] | select(.mana < 20 and .status == "warning") | .name' status.json`)).toEqual(['echo_tower']);
    expect(lines(w, `jq -r '.beacons[] | "\\(.name)=\\(.mana)"' status.json`)).toEqual(['north_spire=92', 'mist_beacon=28', 'echo_tower=15']);
    expect(out(w, "jq -c '.beacons[0] | {name, mana}' status.json")).toBe('{"name":"north_spire","mana":92}');
  });
});

describe('curl：離線模擬', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('王國內網端點回傳 JSON，可以直接接 jq', () => {
    const w = world();
    const body = out(w, `curl -s ${API}`);
    expect(JSON.parse(body).kingdom).toBe('Shellandia');
    expect(status(w)).toBe(0);
    expect(out(w, `curl -s ${API} | jq -r '.kingdom'`)).toBe('Shellandia');
    expect(out(w, `curl -s ${API} | jq '.beacons | length'`)).toBe('4');
  });

  it('GET／POST、-X、-H、-d 都只在本機模擬，不會發出真的網路請求', () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(() => {
      throw new Error('curl 不應該真的連網');
    });
    const xhr = vi.fn();
    vi.stubGlobal('XMLHttpRequest', xhr);
    const w = world();
    expect(run(w, `curl -s ${API}`).ok).toBe(true);
    expect(run(w, `curl -s -X POST -H 'Content-Type: application/json' -d '{"a":1}' ${API}`).ok).toBe(true);
    const outside = run(w, 'curl https://example.com');
    expect(outside.ok).toBe(false);
    expect(status(w)).toBe(6); // curl: (6) Could not resolve host
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(xhr).not.toHaveBeenCalled();
  });

  it('沒給網址：用法錯誤，結束碼 2', () => {
    const w = world();
    expect(run(w, 'curl').ok).toBe(false);
    expect(status(w)).toBe(2);
  });

  it.skip('-o 檔名把內容存檔、-O 用網址最後一段當檔名，畫面不印內容', () => {
    // QA-U27（未修）：-o 後面的檔名被當成網址（curl: (6) 無法連線至 'out.json'）；
    // 網址在前時 -o 被忽略、內容照印在畫面上且沒有存檔；-O 也只是印出來
    const w = world();
    expect(out(w, `curl -s -o out.json ${API}`)).toBe('');
    expect(status(w)).toBe(0);
    expect(JSON.parse(w.fs.read(`${HOME}/out.json`) ?? '{}').kingdom).toBe('Shellandia');
    expect(out(w, `curl -s ${API} -o out2.json`)).toBe('');
    expect(w.fs.isFile(`${HOME}/out2.json`)).toBe(true);
    expect(out(w, `curl -sO ${API}`)).toBe('');
    expect(w.fs.isFile(`${HOME}/status`)).toBe(true);
  });

  it.skip('長選項 --request、--header、--data 會吃掉後面的值；-fsSL 也要安靜', () => {
    // QA-U28（未修）：長選項的值被當成網址，例如 curl --request GET <網址> → 無法連線至 'GET'；
    // -fsSL 沒有被當成靜音，仍印出進度列
    const w = world();
    const r1 = run(w, `curl -s --request GET ${API}`);
    expect(r1.ok).toBe(true);
    expect(run(w, `curl -s --header 'Accept: application/json' ${API}`).ok).toBe(true);
    expect(run(w, `curl -s --data '{"a":1}' ${API}`).ok).toBe(true);
    const quiet = run(w, `curl -fsSL ${API}`);
    expect(quiet.lines.map((l) => l.text).join('\n')).not.toContain('% Total');
  });
});

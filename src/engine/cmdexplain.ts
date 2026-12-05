/**
 * 指令拆解器：把一行指令切成「指令、子指令、選項、參數、運算子、導向」，逐段說明它在做什麼，
 * 並找出危險寫法（rm -rf、git reset --hard、chmod 777、curl | sh…）。
 * 純靜態分析，不會執行任何東西。預演室（dryrun.ts）、指令總表（catalog.ts）共用這裡的切詞。
 */
import { COMMAND_DOCS, type CommandDoc } from './docs';

export type Risk = 'safe' | 'caution' | 'danger';

export type PartKind = 'cmd' | 'sub' | 'flag' | 'value' | 'arg' | 'op' | 'redirect' | 'assign' | 'keyword' | 'prefix' | 'comment';

export interface ExplainPart {
  text: string;
  kind: PartKind;
  desc: string;
  /** 對應 COMMAND_DOCS 的名稱，可點去看說明 */
  link?: string;
}

export interface ExplainWarning {
  level: Exclude<Risk, 'safe'>;
  text: string;
}

export interface Explanation {
  parts: ExplainPart[];
  warnings: ExplainWarning[];
  risk: Risk;
  /** 引號沒關好之類的切詞問題（仍會盡量拆解） */
  note?: string;
}

// ───────────── 切詞 ─────────────

export type LexTok = { t: 'word'; v: string } | { t: 'op'; v: string } | { t: 'comment'; v: string };

const OPS = ['2>&1', '&>>', '&>', '2>>', '2>', '>>', '||', '&&', '>', '<', '|', ';', '&', '\n'];

/** 簡易切詞：保留引號原樣（給人看），運算子獨立成一個詞。不會丟例外。 */
export function lex(src: string): { toks: LexTok[]; unclosed: boolean } {
  const toks: LexTok[] = [];
  let i = 0;
  let unclosed = false;
  const n = src.length;
  while (i < n) {
    const c = src[i];
    if (c === ' ' || c === '\t' || c === '\r') {
      i++;
      continue;
    }
    if (c === '\\' && src[i + 1] === '\n') {
      i += 2;
      continue;
    }
    if (c === '#') {
      const end = src.indexOf('\n', i);
      toks.push({ t: 'comment', v: src.slice(i, end < 0 ? n : end) });
      i = end < 0 ? n : end;
      continue;
    }
    const op = OPS.find((o) => src.startsWith(o, i));
    if (op) {
      toks.push({ t: 'op', v: op });
      i += op.length;
      continue;
    }
    // 一個詞：一直讀到沒被引號包住的空白或運算子
    let w = '';
    while (i < n) {
      const ch = src[i];
      if (ch === ' ' || ch === '\t' || ch === '\r' || ch === '\n') break;
      if (OPS.some((o) => o !== '\n' && src.startsWith(o, i)) && !(ch === '2' && w !== '')) break;
      if (ch === '\\') {
        w += src.slice(i, i + 2);
        i += 2;
        continue;
      }
      if (ch === "'" || ch === '"') {
        const end = findQuoteEnd(src, i);
        if (end < 0) {
          unclosed = true;
          w += src.slice(i);
          i = n;
          break;
        }
        w += src.slice(i, end + 1);
        i = end + 1;
        continue;
      }
      if (ch === '$' && src[i + 1] === '(') {
        const end = findParenEnd(src, i + 1);
        if (end < 0) {
          unclosed = true;
          w += src.slice(i);
          i = n;
          break;
        }
        w += src.slice(i, end + 1);
        i = end + 1;
        continue;
      }
      if (ch === '`') {
        const end = src.indexOf('`', i + 1);
        if (end < 0) {
          unclosed = true;
          w += src.slice(i);
          i = n;
          break;
        }
        w += src.slice(i, end + 1);
        i = end + 1;
        continue;
      }
      w += ch;
      i++;
    }
    if (w) toks.push({ t: 'word', v: w });
  }
  return { toks, unclosed };
}

function findQuoteEnd(src: string, start: number): number {
  const q = src[start];
  for (let i = start + 1; i < src.length; i++) {
    if (q === '"' && src[i] === '\\') {
      i++;
      continue;
    }
    if (src[i] === q) return i;
  }
  return -1;
}

function findParenEnd(src: string, open: number): number {
  let depth = 0;
  for (let i = open; i < src.length; i++) {
    const c = src[i];
    if (c === "'" || c === '"') {
      const e = findQuoteEnd(src, i);
      if (e < 0) return -1;
      i = e;
      continue;
    }
    if (c === '(') depth++;
    else if (c === ')') {
      depth--;
      if (depth === 0) return i;
    }
  }
  return -1;
}

/** 去掉外層引號（給規則比對用，例如 rm -rf "/"）。 */
function unquote(w: string): string {
  if (w.length >= 2 && (w[0] === '"' || w[0] === "'") && w[w.length - 1] === w[0]) return w.slice(1, -1);
  return w;
}

// ───────────── 說明資料 ─────────────

const OP_DESC: Record<string, string> = {
  '|': '管線：把左邊指令的輸出，直接當成右邊指令的輸入',
  '||': '「否則」：左邊失敗（結束碼不是 0）才執行右邊',
  '&&': '「而且」：左邊成功（結束碼 0）才執行右邊',
  ';': '分隔：不管左邊成功或失敗，接著執行右邊',
  '\n': '換行：下一個指令',
  '&': '背景執行：不等它跑完，馬上可以打下一個指令',
  '>': '輸出導向（覆寫）：把輸出寫進檔案，原本內容整個被蓋掉',
  '>>': '輸出導向（附加）：把輸出接在檔案最後面',
  '<': '輸入導向：從檔案讀資料當作指令的輸入',
  '2>': '錯誤導向：把錯誤訊息（stderr）寫進檔案',
  '2>>': '錯誤導向（附加）：把錯誤訊息接在檔案最後面',
  '2>&1': '把錯誤訊息併到一般輸出，一起導向或接管線',
  '&>': '一般輸出和錯誤訊息一起寫進檔案（覆寫）',
  '&>>': '一般輸出和錯誤訊息一起接在檔案最後面',
};

const KEYWORD_DESC: Record<string, [string, string?]> = {
  if: ['條件判斷開始：後面的指令成功才執行 then 區塊', 'if'],
  then: ['條件成立時要做的事', 'if'],
  elif: ['否則如果：前面條件不成立時再判斷一次', 'if'],
  else: ['以上條件都不成立時要做的事', 'if'],
  fi: ['條件判斷結束（if 倒過來寫）', 'if'],
  for: ['迴圈：對清單裡每一項重複做一樣的事', 'for'],
  in: ['後面接要逐一處理的清單', 'for'],
  do: ['迴圈內容開始', 'for'],
  done: ['迴圈內容結束', 'for'],
  while: ['條件成立就一直重複', 'while'],
  until: ['條件「不」成立就一直重複', 'while'],
  case: ['依值比對多種情況', 'case'],
  esac: ['case 結束（case 倒過來寫）', 'case'],
  function: ['定義函式', '函式'],
  '{': ['程式區塊開始'],
  '}': ['程式區塊結束'],
  '[': ['測試條件開始（等同 test 指令），常見 -f 檔案存在、-d 資料夾存在、= 字串相等'],
  ']': ['測試條件結束'],
  '[[': ['Bash 加強版測試條件開始'],
  ']]': ['Bash 加強版測試條件結束'],
  '!': ['反轉結果：成功變失敗、失敗變成功'],
};

/** 會吃掉下一個詞當值的選項。 */
const TAKES_VALUE: Record<string, string[]> = {
  git: ['-m', '-C', '-b', '-c', '-B', '--message', '--author', '-n'],
  head: ['-n', '-c'],
  tail: ['-n', '-c'],
  grep: ['-e', '-f', '-A', '-B', '-C', '-m'],
  sort: ['-k', '-t', '-o'],
  cut: ['-d', '-f', '-c'],
  awk: ['-F', '-v'],
  sed: ['-e'],
  find: ['-name', '-iname', '-type', '-mtime', '-size', '-path', '-maxdepth', '-mindepth', '-user', '-perm', '-newer'],
  tar: ['-f', '-C'],
  curl: ['-o', '-X', '-H', '-d', '-u', '-m', '--max-time', '--retry', '--data', '--header', '--request', '--output', '-A'],
  docker: ['-p', '--name', '-e', '-v', '-f', '-t', '-w', '--env', '--publish', '--volume', '--network'],
  xargs: ['-n', '-I', '-P'],
  ssh: ['-p', '-i', '-L', '-R'],
  scp: ['-P', '-i'],
  'ssh-keygen': ['-t', '-b', '-C', '-f', '-N'],
  kill: ['-s'],
  chown: [],
  du: ['-d', '--max-depth'],
  jq: ['--arg'],
  read: ['-p', '-t', '-n'],
};

const F = (o: Record<string, string>) => o;

/** 常見選項的說明（key：指令或「git 子指令」）。 */
const FLAG_DESC: Record<string, Record<string, string>> = {
  ls: F({ '-a': '連 . 開頭的隱藏檔也列出', '-l': '詳細清單：權限、擁有者、大小、時間', '-h': '大小用 K、M、G 顯示', '-R': '連子資料夾一起列出', '-t': '依修改時間排序', '-r': '反過來排序', '-S': '依檔案大小排序', '-1': '一行一個' }),
  rm: F({ '-r': '遞迴：連資料夾和裡面所有東西一起刪', '-R': '遞迴：連資料夾和裡面所有東西一起刪', '-f': '強制：不詢問、檔案不存在也不報錯', '-i': '每刪一個都先問你', '-v': '顯示刪了哪些', '-d': '刪除空資料夾' }),
  cp: F({ '-r': '遞迴：複製整個資料夾', '-R': '遞迴：複製整個資料夾', '-i': '要覆蓋時先問你', '-v': '顯示複製了哪些', '-p': '保留權限與時間', '-a': '封存模式：遞迴並保留所有屬性', '-n': '不覆蓋已存在的檔案' }),
  mv: F({ '-i': '要覆蓋時先問你', '-f': '直接覆蓋不詢問', '-n': '不覆蓋已存在的檔案', '-v': '顯示搬了哪些' }),
  mkdir: F({ '-p': '連中間缺少的資料夾一起建立，已存在也不報錯', '-v': '顯示建立了哪些' }),
  grep: F({ '-i': '不分大小寫', '-n': '顯示行號', '-v': '反向：只留「不符合」的行', '-r': '遞迴搜尋整個資料夾', '-R': '遞迴搜尋整個資料夾', '-c': '只顯示符合的行數', '-l': '只列出有符合的檔名', '-E': '使用延伸正規表示式（+ ? | 不用跳脫）', '-o': '只印出符合的那一段', '-w': '整個字相符才算', '-e': '指定要找的樣式', '-A': '多印符合行之後幾行', '-B': '多印符合行之前幾行', '-C': '前後各多印幾行', '-F': '把樣式當純文字，不當正規表示式', '-q': '安靜模式：不印東西，只用結束碼回報有沒有找到' }),
  head: F({ '-n': '印出前幾行', '-c': '印出前幾個位元組' }),
  tail: F({ '-n': '印出最後幾行', '-f': '持續追蹤：檔案有新內容就繼續印（看 log 常用）', '-c': '印出最後幾個位元組' }),
  wc: F({ '-l': '只算行數', '-w': '只算字數', '-c': '只算位元組數', '-m': '只算字元數' }),
  sort: F({ '-n': '依數字大小排序（不是字典順序）', '-r': '由大到小反向排序', '-u': '排序並去掉重複', '-k': '指定依第幾欄排序', '-t': '指定欄位分隔字元', '-h': '看得懂 2K、1G 這種大小' }),
  uniq: F({ '-c': '在每行前面加上出現次數', '-d': '只印重複出現的行', '-u': '只印出現一次的行', '-i': '不分大小寫' }),
  chmod: F({ '-R': '遞迴：資料夾裡所有東西一起改', '+x': '加上執行權限', '-x': '拿掉執行權限', 'u+x': '擁有者加上執行權限', '+r': '加上讀取權限', '-w': '拿掉寫入權限', 'go-rwx': '同群組與其他人拿掉所有權限' }),
  chown: F({ '-R': '遞迴：資料夾裡所有東西一起改擁有者' }),
  find: F({ '-name': '依檔名比對（可用 * 萬用字元）', '-iname': '依檔名比對，不分大小寫', '-type': '依類型篩選：f 檔案、d 資料夾、l 連結', '-mtime': '依修改天數篩選（-7 是 7 天內）', '-size': '依大小篩選（+10M 是大於 10MB）', '-exec': '對每個找到的東西執行後面的指令，{} 代表找到的路徑，\\; 結尾', '-delete': '直接刪除找到的東西（不會詢問）', '-maxdepth': '最多往下找幾層', '-print': '印出找到的路徑', '-empty': '只找空檔案或空資料夾', '-path': '依完整路徑比對', '-not': '反向條件', '-o': '或（任一條件成立）' }),
  sed: F({ '-i': '直接修改原檔案（不會另存備份）', '-n': '預設不印，只印 p 指定的行', '-E': '使用延伸正規表示式', '-r': '使用延伸正規表示式', '-e': '加一段編輯腳本' }),
  awk: F({ '-F': '指定欄位分隔字元（預設是空白）', '-v': '先設定一個變數' }),
  tar: F({ '-c': '建立封存檔', '-x': '解開封存檔', '-t': '列出封存檔內容', '-z': '用 gzip 壓縮或解壓（.tar.gz）', '-v': '顯示處理了哪些檔案', '-f': '指定封存檔名稱', '-C': '切換到指定資料夾再處理', '-j': '用 bzip2 壓縮' }),
  ln: F({ '-s': '建立符號連結（捷徑），不是硬連結', '-f': '目標已存在就直接覆蓋' }),
  ps: F({ aux: '列出所有使用者的所有程序（BSD 寫法）', '-e': '列出所有程序', '-f': '完整格式', '-ef': '完整格式列出所有程序', '-u': '只看某個使用者的程序' }),
  kill: F({ '-9': '強制終止（SIGKILL）：程序沒有機會收尾、存檔', '-15': '請程序正常結束（SIGTERM，預設）', '-KILL': '強制終止（SIGKILL）', '-TERM': '請程序正常結束（SIGTERM）', '-l': '列出所有訊號' }),
  du: F({ '-s': '只顯示總計', '-h': '大小用 K、M、G 顯示', '-sh': '只顯示總計，大小用 K、M、G 顯示', '-a': '連檔案也列出' }),
  df: F({ '-h': '大小用 K、M、G 顯示', '-T': '顯示檔案系統類型' }),
  uname: F({ '-a': '顯示所有系統資訊', '-r': '核心版本', '-m': '硬體架構' }),
  xargs: F({ '-n': '每次最多帶幾個參數', '-I': '指定取代字串，例如 -I {}', '-0': '用 NUL 分隔（配合 find -print0）', '-P': '同時跑幾個' }),
  curl: F({ '-s': '安靜模式：不顯示進度', '-S': '安靜模式下仍顯示錯誤', '-v': '顯示完整請求與回應標頭（除錯用）', '-o': '把回應存成檔案', '-O': '用網址的檔名存檔', '-X': '指定 HTTP 方法（GET、POST…）', '-H': '加一個請求標頭', '-d': '送出資料（預設用 POST）', '-L': '跟著轉址走', '-i': '輸出包含回應標頭', '-I': '只抓標頭（HEAD）', '-m': '最多等幾秒就放棄', '--max-time': '最多等幾秒就放棄', '--retry': '失敗時重試幾次', '-u': '帳號:密碼（會留在指令歷史裡，要小心）', '-f': '伺服器回錯誤碼時直接失敗', '-k': '不檢查 HTTPS 憑證（不安全）' }),
  echo: F({ '-n': '最後不換行', '-e': '解讀 \\n、\\t 這類跳脫字元' }),
  cat: F({ '-n': '每行前面加行號', '-A': '顯示看不見的字元' }),
  tree: F({ '-a': '連隱藏檔也顯示', '-L': '最多顯示幾層', '-d': '只顯示資料夾' }),
  history: F({ '-c': '清除指令歷史' }),
  touch: F({ '-c': '檔案不存在時不要建立' }),
  jq: F({ '-r': '輸出純文字（去掉字串的引號）', '-c': '每筆輸出成一行', '.': '原樣漂亮印出整份 JSON' }),
  ssh: F({ '-p': '指定連接埠', '-i': '指定私鑰檔', '-v': '顯示連線除錯訊息' }),
  'ssh-keygen': F({ '-t': '金鑰類型（建議 ed25519）', '-C': '註解（通常放 email）', '-f': '金鑰存檔位置', '-b': '金鑰長度' }),
  read: F({ '-p': '先顯示提示文字', '-r': '不把反斜線當跳脫字元', '-s': '輸入時不顯示（密碼用）' }),
  sudo: F({ '-u': '以指定使用者身分執行', '-i': '開一個 root 的登入 shell' }),
  apt: F({ '-y': '所有詢問都自動回答 yes' }),
  docker: F({ '-d': '在背景執行', '-p': '連接埠對應：主機埠:容器埠', '--name': '替容器取名字', '-e': '設定環境變數', '-it': '互動模式並配置終端機', '--rm': '容器停止後自動刪除', '-v': '掛載資料夾或磁碟區', '-a': '連停止的也列出', '-f': '強制（例如刪除執行中的容器）', '-t': '替映像檔加標籤（名稱:版本）' }),
  'git add': F({ '.': '目前資料夾底下所有變更', '-A': '整個專案所有變更（含刪除）', '-p': '一段一段挑要加入哪些修改', '-u': '只加入已追蹤檔案的變更' }),
  'git commit': F({ '-m': '直接在後面寫提交訊息', '-a': '自動把已追蹤檔案的修改一起加入（新檔案不會）', '--amend': '修改上一個提交（會改寫歷史）', '-am': '自動加入已追蹤檔案的修改並寫提交訊息' }),
  'git log': F({ '--oneline': '每個提交一行', '--graph': '畫出分支圖', '--all': '所有分支都列出', '-p': '連每次的修改內容一起顯示', '--stat': '顯示每次改了哪些檔案', '-n': '只顯示最近幾筆' }),
  'git diff': F({ '--staged': '比較暫存區和上一個提交（即將提交的內容）', '--cached': '比較暫存區和上一個提交（即將提交的內容）', '--stat': '只顯示改了哪些檔案、幾行' }),
  'git status': F({ '-s': '精簡格式', '--short': '精簡格式' }),
  'git branch': F({ '-d': '刪除已合併的分支', '-D': '強制刪除分支（沒合併也刪）', '-a': '連遠端分支也列出', '-m': '重新命名分支', '-v': '顯示每個分支最新的提交' }),
  'git checkout': F({ '-b': '建立新分支並切過去', '--': '後面接檔案：把檔案還原成上次提交的樣子（會丟掉修改）', '.': '目前資料夾底下所有檔案' }),
  'git switch': F({ '-c': '建立新分支並切過去', '-': '切回上一個分支' }),
  'git merge': F({ '--no-ff': '一定建立合併提交（保留分支形狀）', '--abort': '放棄這次合併，回到合併前', '--squash': '把對方分支所有修改壓成一份，等你自己提交', '--continue': '解完衝突後繼續' }),
  'git rebase': F({ '-i': '互動模式：可以重排、合併、改寫提交', '--continue': '解完衝突後繼續', '--abort': '放棄這次 rebase，回到開始前', '--onto': '把提交接到指定的新基底' }),
  'git reset': F({ '--soft': '只移動分支指標，修改保留在暫存區', '--mixed': '移動分支指標並清空暫存區，修改保留在工作區（預設）', '--hard': '移動分支指標並丟棄所有未提交的修改（無法復原）', 'HEAD~1': '上一個提交', 'HEAD': '目前的提交' }),
  'git revert': F({ '--no-edit': '直接用預設訊息', 'HEAD': '目前的提交' }),
  'git stash': F({ pop: '把最近一次收起來的修改拿回來並從清單刪除', apply: '把收起來的修改拿回來但保留在清單', list: '列出所有收起來的修改', drop: '丟掉一筆收起來的修改', '-u': '連未追蹤的新檔案一起收' }),
  'git push': F({ '--force': '強制推送：用你的歷史覆蓋遠端（別人的提交可能消失）', '-f': '強制推送：用你的歷史覆蓋遠端（別人的提交可能消失）', '--force-with-lease': '比較安全的強制推送：遠端有別人的新提交時會拒絕', '-u': '設定上游分支，以後直接 git push 就好', '--tags': '一起推送標籤' }),
  'git clean': F({ '-f': '真的刪除（沒加不會刪）', '-d': '連未追蹤的資料夾一起刪', '-n': '只列出會刪哪些，不真的刪（預演）', '-x': '連 .gitignore 忽略的檔案也刪' }),
  'git restore': F({ '--staged': '把檔案從暫存區拿出來（修改還在）', '--source': '從指定提交還原', '.': '目前資料夾底下所有檔案（會丟掉修改）' }),
  'git cherry-pick': F({ '--continue': '解完衝突後繼續', '--abort': '放棄這次挑選' }),
  'git bisect': F({ start: '開始二分搜尋', good: '標記這個提交沒問題', bad: '標記這個提交有問題', reset: '結束搜尋，回到原本的位置' }),
  'git show': F({ '--stat': '只顯示改了哪些檔案' }),
  'git config': F({ '--global': '設定套用到你所有的專案', '--list': '列出所有設定' }),
  'git tag': F({ '-a': '建立附註標籤', '-m': '標籤說明', '-d': '刪除標籤' }),
  'git rm': F({ '--cached': '只從 Git 移除追蹤，檔案留在電腦上（誤 commit 金鑰常用）', '-r': '遞迴移除資料夾' }),
};

const GIT_SUB_DESC: Record<string, string> = {
  push: '把本機提交推送到遠端倉庫',
  pull: '從遠端抓新提交並合併進目前分支',
  fetch: '從遠端抓新提交（不合併）',
  clone: '複製一整個遠端倉庫到本機',
  remote: '管理遠端倉庫位址',
  reset: '把分支指標移到指定提交（--hard 會丟掉未提交的修改）',
  revert: '新增一個「反向」提交來抵銷某次修改，不改寫歷史',
  stash: '把還沒提交的修改先收起來，工作區變乾淨',
  'cherry-pick': '把別的分支上的某個提交複製一份過來',
  reflog: '列出 HEAD 走過的每一步，救回「消失」的提交',
  bisect: '用二分搜尋找出是哪個提交弄壞的',
  tag: '替某個提交貼上版本標籤',
  show: '顯示某個提交的內容與修改',
  rm: '刪除檔案並記錄到下次提交',
  mv: '搬移或改名檔案並記錄到下次提交',
  config: '設定 Git（名字、email、預設行為）',
  clean: '刪除沒有被 Git 追蹤的檔案',
};

const DOCKER_SUB_DESC: Record<string, string> = {
  run: '用映像檔建立並啟動一個容器',
  build: '依 Dockerfile 建立映像檔',
  ps: '列出容器',
  images: '列出映像檔',
  logs: '看容器的輸出紀錄',
  exec: '在執行中的容器裡跑指令',
  stop: '停止容器',
  rm: '刪除容器',
  rmi: '刪除映像檔',
  compose: '依 docker-compose.yml 一次管理多個服務',
  pull: '下載映像檔',
};

export function docFor(name: string): CommandDoc | undefined {
  const lower = name.toLowerCase();
  return COMMAND_DOCS.find((d) => d.name.toLowerCase() === lower || d.aliases?.some((a) => a.toLowerCase() === lower));
}

/** 指令本身沒收錄在 COMMAND_DOCS 時的簡短說明。 */
const EXTRA_CMD_DESC: Record<string, string> = {
  test: '測試條件（檔案存在、字串相等、數字比大小）',
  true: '什麼都不做，永遠成功',
  false: '什麼都不做，永遠失敗',
  exit: '結束目前的 shell 或腳本',
  cut: '切出每一行的某幾欄或某幾個字',
  tr: '逐字替換或刪除字元',
  tee: '一邊輸出到畫面，一邊寫進檔案',
  diff: '比較兩個檔案哪裡不同',
  basename: '取出路徑最後的檔名',
  dirname: '取出路徑的資料夾部分',
  date: '顯示日期時間',
  env: '列出環境變數',
  gzip: '壓縮檔案（變成 .gz）',
  gunzip: '解壓 .gz 檔案',
  unalias: '取消別名',
  dd: '逐位元組複製磁碟或檔案（寫錯目標會毀掉整顆硬碟）',
  mkfs: '格式化磁碟（資料全部清空）',
  shutdown: '關機',
  reboot: '重新開機',
  bash: '用 Bash 執行腳本或開一個新的 shell',
  sh: '用 sh 執行腳本或開一個新的 shell',
  'docker-compose': '依 docker-compose.yml 一次管理多個服務',
  nano: '簡易文字編輯器',
  less: '一頁一頁看檔案',
  set: '設定 shell 選項（例如 set -e 出錯就停）',
  unset: '刪除變數',
  wget: '從網址下載檔案',
  make: '依 Makefile 建置專案',
  npm: 'Node.js 套件管理工具',
  python: '執行 Python',
  python3: '執行 Python 3',
  node: '執行 Node.js',
};

function argDesc(word: string): string {
  const w = unquote(word);
  if (word.startsWith("'")) return `文字（單引號：裡面的 $ 和 * 都不會被展開）`;
  if (word.startsWith('"')) return /\$/.test(w) ? '文字（雙引號：裡面的 $變數 會被換成值，但空白不會拆開）' : '文字（雙引號包住，空白不會被拆開）';
  if (/^\$\(\(/.test(w)) return '算術展開：算出數學結果';
  if (/^\$\(/.test(w) || w.startsWith('`')) return '命令代換：先執行裡面的指令，用它的輸出取代這一段';
  if (/^\$\?$/.test(w)) return '上一個指令的結束碼（0 代表成功）';
  if (/^\$[0-9#@*]$/.test(w)) return '腳本或函式收到的參數（$1 第一個、$# 個數、$@ 全部）';
  if (/^\$\{?[A-Za-z_]/.test(w)) return `變數 ${w.replace(/^\$\{?([A-Za-z_][A-Za-z0-9_]*).*$/, '$1')} 的值（沒加雙引號時，值裡的空白會被拆開）`;
  if (w === '{}') return '找到的每一個路徑會填進這裡（find -exec／xargs -I）';
  if (w === '\\;' || w === "';'") return 'find -exec 要執行的指令到這裡結束';
  if (w === '+') return 'find -exec：把找到的路徑一次全部交給指令';
  if (w === '~' || w.startsWith('~/')) return '路徑：~ 是你的家目錄';
  if (w === '.') return '路徑：目前所在的資料夾';
  if (w === '..') return '路徑：上一層資料夾';
  if (w === '/') return '路徑：整個系統的根目錄（最上層）';
  if (/[*?]/.test(w) || /\[.+\]/.test(w)) return '萬用字元：shell 會先把它換成所有符合的檔名';
  if (/^\{.*,.*\}$/.test(w) || /\{[^}]*,[^}]*\}/.test(w)) return '大括號展開：一次產生多個字串';
  if (/^https?:\/\//.test(w)) return '網址';
  if (/^[A-Za-z0-9._-]+@[A-Za-z0-9.-]+(:.*)?$/.test(w)) return '遠端主機（使用者@主機）';
  if (/^\d+:\d+$/.test(w)) return '連接埠對應（主機:容器）';
  if (/^[0-7]{3,4}$/.test(w)) return `權限數字：${permWords(w)}`;
  if (/^[ugoa]*[+-=][rwxX]+$/.test(w)) return '權限符號：u 擁有者、g 群組、o 其他人；+ 加上、- 拿掉；r 讀、w 寫、x 執行';
  if (/^HEAD(~\d*|\^+)?$/.test(w) || /^HEAD@\{\d+\}$/.test(w)) return 'Git 提交位置：HEAD 是目前的提交，~N 往前數 N 個，@{N} 是 reflog 第 N 步';
  if (/^[0-9a-f]{7,40}$/.test(w)) return 'Git 提交編號（hash）';
  if (w.includes('/') || /\.[A-Za-z0-9]{1,6}$/.test(w)) return '路徑或檔名';
  if (/^-?\d+$/.test(w)) return '數字';
  return '參數（要處理的對象：檔名、文字、名稱…）';
}

function permWords(m: string): string {
  const d = m.slice(-3).split('').map(Number);
  const one = (n: number) => (n & 4 ? 'r' : '-') + (n & 2 ? 'w' : '-') + (n & 1 ? 'x' : '-');
  return `擁有者 ${one(d[0])}、群組 ${one(d[1])}、其他人 ${one(d[2])}`;
}

function flagDescFor(key: string, cmd: string, flag: string): string | undefined {
  return FLAG_DESC[key]?.[flag] ?? FLAG_DESC[cmd]?.[flag];
}

/** 把 -rf 這種合在一起的短選項拆開說明。 */
function describeFlag(key: string, cmd: string, flag: string): string {
  const direct = flagDescFor(key, cmd, flag);
  if (direct) return direct;
  const eq = flag.indexOf('=');
  if (flag.startsWith('--') && eq > 0) {
    const d = flagDescFor(key, cmd, flag.slice(0, eq));
    if (d) return `${d}（值：${flag.slice(eq + 1)}）`;
  }
  if (/^-[A-Za-z]{2,}$/.test(flag)) {
    const each = flag
      .slice(1)
      .split('')
      .map((ch) => {
        const d = flagDescFor(key, cmd, `-${ch}`);
        return d ? `-${ch} ${d}` : `-${ch}`;
      });
    if (each.some((s) => s.length > 2)) return each.join('；');
  }
  return '選項：調整指令的行為（可用 man 查詳細用法）';
}

// ───────────── 拆解 ─────────────

interface Simple {
  /** 指令名（已去掉 sudo、變數設定） */
  cmd: string;
  /** git／docker 的子指令 */
  sub?: string;
  words: string[];
  sudo: boolean;
  /** 這一段的導向（> 檔名） */
  redirects: Array<{ op: string; target: string }>;
  /** 接在這段之後的運算子 */
  next?: string;
}

const PREFIXES = new Set(['sudo', 'time', 'nohup', 'exec', 'env', 'command']);

/** 把一行拆成說明片段，並找出風險。 */
export function explainCommand(src: string): Explanation {
  const { toks, unclosed } = lex(src);
  const parts: ExplainPart[] = [];
  const simples: Simple[] = [];
  let i = 0;
  let cur: Simple | null = null;
  let expectCmd = true;
  let cmdKey = '';
  let cmdName = '';
  let valueFor = '';
  let gitNeedSub = false;
  let dockerNeedSub = false;

  const startSimple = (name: string, sudo: boolean) => {
    cur = { cmd: name, words: [], sudo, redirects: [] };
    simples.push(cur);
  };

  let pendingSudo = false;
  while (i < toks.length) {
    const tk = toks[i];
    if (tk.t === 'comment') {
      parts.push({ text: tk.v, kind: 'comment', desc: '註解：# 後面的字不會執行，寫給人看的' });
      i++;
      continue;
    }
    if (tk.t === 'op') {
      if (['>', '>>', '<', '2>', '2>>', '&>', '&>>'].includes(tk.v)) {
        const target = toks[i + 1]?.t === 'word' ? toks[i + 1].v : '';
        parts.push({ text: tk.v, kind: 'redirect', desc: OP_DESC[tk.v] });
        if (target) {
          parts.push({ text: target, kind: 'arg', desc: tk.v === '<' ? '要讀進來的檔案' : target === '/dev/null' ? '/dev/null：黑洞，寫進去的東西直接丟掉' : '要寫入的檔案' });
          if (cur) (cur as Simple).redirects.push({ op: tk.v, target });
          i += 2;
        } else i++;
        continue;
      }
      if (tk.v === '2>&1') {
        parts.push({ text: tk.v, kind: 'redirect', desc: OP_DESC[tk.v] });
        i++;
        continue;
      }
      if (tk.v === '\n' && parts.length && parts[parts.length - 1].text === '\n') {
        i++;
        continue;
      }
      if (tk.v !== '\n') parts.push({ text: tk.v, kind: 'op', desc: OP_DESC[tk.v] ?? '運算子', link: tk.v === '|' ? '|' : tk.v === '&&' || tk.v === '||' ? '&&' : undefined });
      if (cur) (cur as Simple).next = tk.v;
      cur = null;
      expectCmd = true;
      valueFor = '';
      gitNeedSub = dockerNeedSub = false;
      pendingSudo = false;
      i++;
      continue;
    }
    const w = tk.v;
    if (expectCmd) {
      if (/^[A-Za-z_][A-Za-z0-9_]*=/.test(w)) {
        const name = w.slice(0, w.indexOf('='));
        parts.push({ text: w, kind: 'assign', desc: `設定變數 ${name}（等號兩邊不能有空白）`, link: '變數' });
        i++;
        continue;
      }
      if (KEYWORD_DESC[w]) {
        const [desc, link] = KEYWORD_DESC[w];
        parts.push({ text: w, kind: 'keyword', desc, link });
        if (w === 'for' || w === 'case') {
          // for 變數 in … ／ case 值 in：下一個詞是變數名或值
          const nx = toks[i + 1];
          if (nx?.t === 'word') {
            parts.push({ text: nx.v, kind: 'arg', desc: w === 'for' ? '迴圈變數：每一輪會被設成清單裡的下一項' : '要比對的值' });
            i += 2;
            expectCmd = false;
            cmdKey = cmdName = '';
            continue;
          }
        }
        if (w === 'in') expectCmd = false;
        if (w === '[' || w === '[[') {
          expectCmd = false;
          cmdName = cmdKey = 'test';
          startSimple('test', pendingSudo);
        }
        if (w === 'function') {
          const nx = toks[i + 1];
          if (nx?.t === 'word') {
            parts.push({ text: nx.v, kind: 'arg', desc: '函式名稱' });
            i++;
          }
        }
        i++;
        continue;
      }
      if (/^[A-Za-z_][A-Za-z0-9_-]*\(\)$/.test(w) || (toks[i + 1]?.t === 'word' && toks[i + 1].v === '()')) {
        parts.push({ text: w, kind: 'keyword', desc: '定義函式：之後可以像指令一樣呼叫它', link: '函式' });
        i += w.endsWith('()') ? 1 : 2;
        continue;
      }
      if (PREFIXES.has(w)) {
        const d = docFor(w);
        parts.push({
          text: w,
          kind: 'prefix',
          desc: w === 'sudo' ? '用最高權限（root）執行後面的指令：做錯事時沒有任何權限保護' : w === 'time' ? '計時：跑完後顯示花了多久' : w === 'nohup' ? '登出後讓指令繼續跑' : w === 'env' ? '用指定的環境變數執行後面的指令' : '直接執行後面的指令',
          link: d?.name,
        });
        if (w === 'sudo') pendingSudo = true;
        i++;
        continue;
      }
      // 指令本身
      const name = unquote(w);
      expectCmd = false;
      cmdName = name;
      cmdKey = name;
      startSimple(name, pendingSudo);
      const d = docFor(name);
      let desc: string;
      if (/^\.?\.?\//.test(name) || name.endsWith('.sh')) desc = '執行這個腳本或程式（需要執行權限 x）';
      else desc = d ? `${d.desc}${d.spell ? `（${d.spell}）` : ''}` : (EXTRA_CMD_DESC[name] ?? '指令（本遊戲沒有收錄說明，可試試 man）');
      parts.push({ text: w, kind: 'cmd', desc, link: d?.name ?? (/^\.?\.?\//.test(name) || name.endsWith('.sh') ? '腳本' : undefined) });
      gitNeedSub = name === 'git';
      dockerNeedSub = name === 'docker';
      i++;
      continue;
    }
    // 指令後面的詞
    const s = cur as Simple | null;
    if (valueFor) {
      parts.push({ text: w, kind: 'value', desc: valueDesc(cmdKey, valueFor, w) });
      s?.words.push(w);
      valueFor = '';
      i++;
      continue;
    }
    if (gitNeedSub && !w.startsWith('-')) {
      const sub = unquote(w);
      const d = docFor(`git ${sub}`);
      parts.push({ text: w, kind: 'sub', desc: d?.desc ?? GIT_SUB_DESC[sub] ?? 'Git 子指令', link: d?.name });
      cmdKey = `git ${sub}`;
      if (s) s.sub = sub;
      gitNeedSub = false;
      i++;
      continue;
    }
    if (dockerNeedSub && !w.startsWith('-')) {
      const sub = unquote(w);
      parts.push({ text: w, kind: 'sub', desc: DOCKER_SUB_DESC[sub] ?? 'Docker 子指令', link: 'docker' });
      if (s) s.sub = sub;
      dockerNeedSub = false;
      i++;
      continue;
    }
    if (w === 'in' || w === ']' || w === ']]') {
      parts.push({ text: w, kind: 'keyword', desc: KEYWORD_DESC[w][0], link: KEYWORD_DESC[w][1] });
      i++;
      continue;
    }
    s?.words.push(w);
    if (cmdName === 'find' && (w === '-exec' || w === '-execdir' || w === '-ok')) {
      parts.push({ text: w, kind: 'flag', desc: describeFlag(cmdKey, cmdName, '-exec') });
      expectCmd = true;
      i++;
      continue;
    }
    const isFlag = /^-{1,2}[A-Za-z0-9]/.test(w) || (cmdName === 'chmod' && /^[ugoa]*[+-=][rwxX]+$/.test(w)) || (cmdName === 'ps' && w === 'aux');
    if (isFlag) {
      parts.push({ text: w, kind: 'flag', desc: describeFlag(cmdKey, cmdName, w) });
      const takes = TAKES_VALUE[cmdName]?.includes(w);
      if (takes) valueFor = w;
      i++;
      continue;
    }
    const keyed = FLAG_DESC[cmdKey]?.[w];
    if (keyed) {
      parts.push({ text: w, kind: 'arg', desc: keyed });
      i++;
      continue;
    }
    parts.push({ text: w, kind: 'arg', desc: sedAwkDesc(cmdName, w, s) ?? argDesc(w) });
    i++;
  }

  const warnings = findRisks(simples, src);
  const risk: Risk = warnings.some((w) => w.level === 'danger') ? 'danger' : warnings.length ? 'caution' : 'safe';
  const res: Explanation = { parts, warnings, risk };
  if (unclosed) res.note = '有引號或 $( 沒有關好，拆解結果可能不完整';
  return res;
}

function valueDesc(cmdKey: string, flag: string, w: string): string {
  if ((cmdKey === 'git commit' || cmdKey === 'git tag') && flag === '-m') return `提交訊息：${unquote(w)}`;
  if (flag === '-n' && /^\d+$/.test(w)) return `數量：${w}`;
  if (flag === '-name' || flag === '-iname') return `要找的檔名樣式（記得加引號，避免 shell 先展開 *）`;
  if (flag === '-type') return ({ f: '一般檔案', d: '資料夾', l: '符號連結' } as Record<string, string>)[w] ?? '類型';
  if (flag === '-p' && /^\d+:\d+$/.test(w)) return '連接埠對應（主機:容器）';
  if (flag === '-mtime') return /^\+/.test(w) ? `超過 ${w.slice(1)} 天沒改過` : /^-/.test(w) ? `${w.slice(1)} 天內改過` : `剛好 ${w} 天前改過`;
  if (flag === '-size') return `大小條件：${w}（+ 大於、- 小於；k、M、G 是單位）`;
  if (flag === '-F') return `欄位分隔字元：${unquote(w)}`;
  if (flag === '-b' || flag === '-c') return `分支名稱：${unquote(w)}`;
  return `給 ${flag} 的值`;
}

function sedAwkDesc(cmd: string, w: string, s: Simple | null): string | undefined {
  const first = s ? s.words.filter((x) => !x.startsWith('-')).length === 1 : false;
  if (!first) return undefined;
  const v = unquote(w);
  if (cmd === 'sed' && /^s(.).*\1.*\1[gIp0-9]*$/.test(v)) return `取代規則：s/要找的/換成/（結尾 g 代表每一處都換）`;
  if (cmd === 'sed' && /^\/.*\/d$/.test(v)) return '刪除符合樣式的行';
  if (cmd === 'awk') return 'awk 程式：$1、$2 是第幾欄，NR 是第幾行，{ } 裡是要做的事';
  if (cmd === 'grep') return `要找的樣式：${v}（可以是正規表示式）`;
  if (cmd === 'jq') return `JSON 查詢：. 代表整份資料，.key 取欄位，.[] 展開陣列`;
  return undefined;
}

// ───────────── 風險規則 ─────────────

function hasFlag(words: string[], letter: string, long?: string): boolean {
  return words.some((w) => (w.startsWith('-') && !w.startsWith('--') && w.slice(1).includes(letter)) || (long !== undefined && w === long));
}

function targets(words: string[]): string[] {
  return words.filter((w) => !w.startsWith('-')).map((w) => w.replace(/["']/g, ''));
}

function findRisks(simples: Simple[], src: string): ExplainWarning[] {
  const out: ExplainWarning[] = [];
  const add = (level: 'caution' | 'danger', text: string) => {
    if (!out.some((w) => w.text === text)) out.push({ level, text });
  };
  simples.forEach((s, idx) => {
    const { cmd, words } = s;
    const prev = simples[idx - 1];
    if (cmd === 'rm') {
      const rec = hasFlag(words, 'r') || hasFlag(words, 'R') || words.includes('--recursive');
      const force = hasFlag(words, 'f') || words.includes('--force');
      const tg = targets(words);
      if (tg.some((t) => t === '/' || t === '/*' || t === '~' || t === '~/' || t === '~/*' || t === '$HOME' || t === '.' || t === '..' || t === '*' || t === './*')) {
        add('danger', `rm 的目標是「${tg.find((t) => ['/', '/*', '~', '~/', '~/*', '$HOME', '.', '..', '*', './*'].includes(t))}」：會刪掉一大片，甚至整個家目錄或系統`);
      }
      if (tg.some((t) => /^\$\{?[A-Za-z_]/.test(t) && /\/\*?$/.test(t)) || tg.some((t) => /^\$\{?[A-Za-z_][A-Za-z0-9_]*\}?\//.test(t))) {
        add('danger', '路徑用到變數：變數如果是空的，$DIR/ 會變成 /，等於刪根目錄（可用 ${DIR:?} 防呆）');
      }
      if (rec && force) add('danger', 'rm -rf：連資料夾整個刪掉、不詢問，刪了不會進資源回收筒，無法復原');
      else if (rec) add('caution', 'rm -r 會連資料夾裡所有東西一起刪除');
      else add('caution', 'rm 刪除的檔案不會進資源回收筒');
    }
    if (cmd === 'chmod') {
      if (words.some((w) => /^0?777$/.test(w) || w === 'a+rwx' || w === 'ugo+rwx')) add('danger', 'chmod 777：任何人都能讀、寫、執行，等於把門鎖拆掉');
      if (hasFlag(words, 'R')) add('caution', 'chmod -R 會改到資料夾裡的每一個檔案');
    }
    if (cmd === 'chown' && hasFlag(words, 'R')) add('caution', 'chown -R 會改到資料夾裡每一個檔案的擁有者');
    if (cmd === 'dd' || cmd === 'mkfs' || cmd.startsWith('mkfs.')) add('danger', `${cmd} 會直接覆寫磁碟，寫錯目標會毀掉整顆硬碟的資料`);
    if (cmd === 'shutdown' || cmd === 'reboot') add('caution', `${cmd} 會讓整台機器停下來，伺服器上的服務都會中斷`);
    if (cmd === 'kill' && words.some((w) => w === '-9' || w === '-KILL' || w === '-SIGKILL')) add('caution', 'kill -9 強制終止：程序沒機會存檔收尾，先試試不加 -9');
    if (cmd === 'sed' && hasFlag(words, 'i')) add('caution', 'sed -i 直接改寫原檔，建議先不加 -i 看輸出對不對');
    if (cmd === 'mv' && !hasFlag(words, 'i') && !hasFlag(words, 'n')) add('caution', 'mv 遇到同名檔案會直接覆蓋，加 -i 會先詢問');
    if (cmd === 'find' && (words.includes('-delete') || (words.includes('-exec') && /-exec\s+rm\b/.test(src)))) add('danger', 'find 搭配刪除：會刪掉所有符合的東西，建議先把 -delete 換成 -print 看清單');
    if (cmd === 'xargs' && words.some((w) => w === 'rm')) add('danger', 'xargs rm：前面清單裡的每一項都會被刪掉，先單獨跑前半段確認清單');
    if ((cmd === 'sh' || cmd === 'bash' || cmd === 'zsh') && prev && prev.next === '|' && (prev.cmd === 'curl' || prev.cmd === 'wget')) {
      add('danger', '從網路下載後直接丟給 shell 執行：沒看過內容就執行別人的程式，等於把電腦交給對方');
    }
    if (s.sudo) add('caution', 'sudo 用最高權限執行：打錯一個字也不會有權限擋住你');
    if (cmd === 'curl' && words.some((w) => w === '-k' || w === '--insecure')) add('caution', 'curl -k 不檢查 HTTPS 憑證，可能連到假冒的伺服器');
    if (cmd === 'curl' && words.some((w) => w === '-u')) add('caution', 'curl -u 帳號:密碼 會留在指令歷史裡，建議改用環境變數或設定檔');
    for (const r of s.redirects) {
      if (r.op === '>' && r.target !== '/dev/null') add('caution', `> 會把 ${r.target} 原本的內容整個蓋掉；想接在後面要用 >>`);
      if ((r.op === '>' || r.op === '>>') && /^\/(etc|bin|usr|boot|dev\/sd)/.test(unquote(r.target))) add('danger', `寫入系統檔 ${r.target}：寫錯可能讓系統開不了機`);
    }
    if (cmd === 'git') {
      const sub = s.sub ?? '';
      if (sub === 'reset' && words.includes('--hard')) add('danger', 'git reset --hard：所有還沒提交的修改會直接消失，被跳過的提交只剩 reflog 找得回來');
      if (sub === 'push' && words.some((w) => w === '--force' || w === '-f' || (/^-[A-Za-z]+$/.test(w) && w.includes('f')))) add('danger', 'git push --force：用你的歷史覆蓋遠端，隊友的提交可能消失（改用 --force-with-lease 比較安全）');
      if (sub === 'clean' && hasFlag(words, 'f')) add('danger', 'git clean -f：刪除所有沒被 Git 追蹤的檔案（新寫還沒 add 的也會不見），先用 -n 預演');
      if ((sub === 'checkout' && (words.includes('--') || words.includes('.'))) || (sub === 'restore' && !words.includes('--staged'))) add('caution', '這會把檔案還原成上次提交的樣子，還沒提交的修改會丟掉');
      if (sub === 'rebase') add('caution', 'rebase 會改寫提交歷史：已經推上去、別人在用的分支不要 rebase');
      if (sub === 'commit' && words.includes('--amend')) add('caution', '--amend 會改寫上一個提交：已經推上去的提交不要改');
      if (sub === 'branch' && words.includes('-D')) add('caution', 'git branch -D 強制刪除還沒合併的分支，上面的提交可能找不回來');
      if (sub === 'stash' && (words.includes('drop') || words.includes('clear'))) add('caution', '丟掉收起來的修改後就很難找回');
      if (sub === 'add' && (words.includes('.') || words.includes('-A') || words.includes('--all'))) add('caution', 'git add . 會把所有檔案加進去，先確認 .gitignore 有擋住 .env 和金鑰');
    }
    if (cmd === 'docker' && s.sub === 'rm' && hasFlag(words, 'f')) add('caution', 'docker rm -f 會直接停掉並刪除執行中的容器');
  });
  if (/:\(\)\s*\{\s*:\s*\|\s*:\s*&\s*\}\s*;\s*:/.test(src)) add('danger', '這是 fork bomb：會無限複製自己，把電腦資源吃光當機');
  return out;
}

// ───────────── 已學會指令（指令總表用） ─────────────

/**
 * 找出一行指令用到哪些「指令總表」項目（例如 ls、git commit、|、for、變數）。
 * 名稱對應 COMMAND_DOCS 或 catalog.ts 補充的 git 子指令。
 */
export function commandKeysOf(src: string): string[] {
  const keys = new Set<string>();
  const ex = explainCommand(src);
  for (const p of ex.parts) {
    if (p.kind === 'cmd' || p.kind === 'prefix') {
      const d = docFor(unquote(p.text));
      if (d) keys.add(d.name);
      else if (p.link === '腳本') keys.add('腳本');
      else keys.add(unquote(p.text));
    } else if (p.kind === 'sub' && p.link?.startsWith('git ')) keys.add(p.link);
    else if (p.kind === 'sub' && p.link === undefined && GIT_SUB_DESC[unquote(p.text)]) keys.add(`git ${unquote(p.text)}`);
    else if (p.kind === 'op' && p.text === '|') keys.add('|');
    else if (p.kind === 'op' && (p.text === '&&' || p.text === '||')) keys.add('&&');
    else if (p.kind === 'assign') keys.add('變數');
    else if (p.kind === 'keyword' && p.link) keys.add(p.link === '腳本' ? '腳本' : p.link);
    if (p.kind !== 'comment') {
      if (/\$\(\(/.test(p.text)) keys.add('$(( ))');
      else if (/\$\(|`/.test(p.text)) keys.add('$( )');
      if (/\$\?/.test(p.text)) keys.add('$?');
      if ((p.kind === 'arg' || p.kind === 'value') && /^['"]/.test(p.text)) keys.add('引號');
      if ((p.kind === 'arg' || p.kind === 'value') && /\$\{?[A-Za-z_]/.test(p.text) && !/^'/.test(p.text)) keys.add('變數');
    }
  }
  if ([...keys].some((k) => k === 'bash' || k === 'sh') && /\.sh\b/.test(src)) keys.add('腳本');
  return [...keys];
}

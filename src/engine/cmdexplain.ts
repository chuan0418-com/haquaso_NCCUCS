/**
 * 指令拆解器：把一行指令切成「指令、子指令、選項、參數、運算子、導向」，逐段說明它在做什麼，
 * 並找出危險寫法（rm -rf、git reset --hard、chmod 777、curl | sh…）。
 * 純靜態分析，不會執行任何東西。預演室（dryrun.ts）、指令總表（catalog.ts）共用這裡的切詞。
 */
import { devReferenceDescription, devText, type DevCopy } from '../i18n/devtools';
import { getLocale } from '../i18n/locale';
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

const OP_DESC: Record<string, DevCopy> = {
  '|': ['管線：把左邊指令的輸出，直接當成右邊指令的輸入', "Pipe output from the command on the left into the command on the right."],
  '||': ['「否則」：左邊失敗（結束碼不是 0）才執行右邊', "Run the right-hand command only if the left-hand command fails (nonzero exit status)."],
  '&&': ['「而且」：左邊成功（結束碼 0）才執行右邊', "Run the right-hand command only if the left-hand command succeeds (exit status 0)."],
  ';': ['分隔：不管左邊成功或失敗，接著執行右邊', "Run the next command regardless of the previous command’s exit status."],
  '\n': ['換行：下一個指令', "Newline: start the next command."],
  '&': ['背景執行：不等它跑完，馬上可以打下一個指令', "Run in the background and return to the prompt immediately."],
  '>': ['輸出導向（覆寫）：把輸出寫進檔案，原本內容整個被蓋掉', "Write output to a file, replacing its existing contents."],
  '>>': ['輸出導向（附加）：把輸出接在檔案最後面', "Append output to the end of a file."],
  '<': ['輸入導向：從檔案讀資料當作指令的輸入', "Read input for the command from a file."],
  '2>': ['錯誤導向：把錯誤訊息（stderr）寫進檔案', "Write standard error (stderr) to a file."],
  '2>>': ['錯誤導向（附加）：把錯誤訊息接在檔案最後面', "Append standard error to a file."],
  '2>&1': ['把錯誤訊息併到一般輸出，一起導向或接管線', "Send standard error to the same destination as standard output."],
  '&>': ['一般輸出和錯誤訊息一起寫進檔案（覆寫）', "Write both standard output and standard error to a file, replacing its contents."],
  '&>>': ['一般輸出和錯誤訊息一起接在檔案最後面', "Append both standard output and standard error to a file."],
};

const KEYWORD_DESC: Record<string, [DevCopy, string?]> = {
  if: [['條件判斷開始：後面的指令成功才執行 then 區塊', "Start a conditional. Run the then block if the following command succeeds."], 'if'],
  then: [['條件成立時要做的事', "Start the block for a successful condition."], 'if'],
  elif: [['否則如果：前面條件不成立時再判斷一次', "Test another condition if the preceding conditions failed."], 'if'],
  else: [['以上條件都不成立時要做的事', "Run this block when none of the preceding conditions succeeds."], 'if'],
  fi: [['條件判斷結束（if 倒過來寫）', "End the if statement."], 'if'],
  for: [['迴圈：對清單裡每一項重複做一樣的事', "Repeat the same steps for each item in a list."], 'for'],
  in: [['後面接要逐一處理的清單', "Introduce the list of items to process."], 'for'],
  do: [['迴圈內容開始', "Start the loop body."], 'for'],
  done: [['迴圈內容結束', "End the loop body."], 'for'],
  while: [['條件成立就一直重複', "Repeat while the condition succeeds."], 'while'],
  until: [['條件「不」成立就一直重複', "Repeat until the condition succeeds."], 'while'],
  case: [['依值比對多種情況', "Match a value against several patterns."], 'case'],
  esac: [['case 結束（case 倒過來寫）', "End the case statement."], 'case'],
  function: [['定義函式', "Define a function."], '函式'],
  '{': [['程式區塊開始', "Start a command group."]],
  '}': [['程式區塊結束', "End a command group."]],
  '[': [['測試條件開始（等同 test 指令），常見 -f 檔案存在、-d 資料夾存在、= 字串相等', "Start a test. For example, -f checks for a file, -d checks for a directory, and = compares strings."]],
  ']': [['測試條件結束', "End the test."]],
  '[[': [['Bash 加強版測試條件開始', "Start a Bash conditional expression."]],
  ']]': [['Bash 加強版測試條件結束', "End the Bash conditional expression."]],
  '!': [['反轉結果：成功變失敗、失敗變成功', "Invert the result: success becomes failure and failure becomes success."]],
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

/** 常見選項的說明（key：指令或「git 子指令」）。 */
const FLAG_DESC: Record<string, Record<string, DevCopy>> = {
  ls: {
    '-a': ['連 . 開頭的隱藏檔也列出', "Include hidden entries that start with a dot."],
    '-l': ['詳細清單：權限、擁有者、大小、時間', "Show details: permissions, owner, size, and time."],
    '-h': ['大小用 K、M、G 顯示', "Show sizes in units such as K, M, and G."],
    '-R': ['連子資料夾一起列出', "List subdirectories recursively."],
    '-t': ['依修改時間排序', "Sort by modification time."],
    '-r': ['反過來排序', "Reverse the sort order."],
    '-S': ['依檔案大小排序', "Sort by file size."],
    '-1': ['一行一個', "Show one entry per line."],
    '-F': ['在名稱後面加記號：資料夾 /、可執行檔 *、捷徑 @', "Append a marker: / for directories, * for executables, @ for symlinks."],
  },
  rm: {
    '-r': ['遞迴：連資料夾和裡面所有東西一起刪', "Remove directories and their contents recursively."],
    '-R': ['遞迴：連資料夾和裡面所有東西一起刪', "Remove directories and their contents recursively."],
    '-f': ['強制：不詢問、檔案不存在也不報錯', "Force removal without prompting or reporting missing files."],
    '-i': ['每刪一個都先問你', "Prompt before removing each item."],
    '-v': ['顯示刪了哪些', "Show each item removed."],
    '-d': ['刪除空資料夾', "Remove empty directories."],
  },
  cp: {
    '-r': ['遞迴：複製整個資料夾', "Copy a whole directory recursively."],
    '-R': ['遞迴：複製整個資料夾', "Copy a whole directory recursively."],
    '-i': ['要覆蓋時先問你', "Ask before overwriting."],
    '-v': ['顯示複製了哪些', "Show each item copied."],
    '-p': ['保留權限與時間', "Preserve permissions and timestamps."],
    '-a': ['封存模式：遞迴並保留所有屬性', "Copy recursively and preserve attributes in archive mode."],
    '-n': ['不覆蓋已存在的檔案', "Skip existing files."],
  },
  mv: {
    '-i': ['要覆蓋時先問你', "Ask before overwriting."],
    '-f': ['直接覆蓋不詢問', "Overwrite without prompting."],
    '-n': ['不覆蓋已存在的檔案', "Skip existing files."],
    '-v': ['顯示搬了哪些', "Show each item moved."],
  },
  mkdir: {
    '-p': ['連中間缺少的資料夾一起建立，已存在也不報錯', "Create missing parent directories and allow existing directories."],
    '-v': ['顯示建立了哪些', "Show each directory created."],
  },
  grep: {
    '-i': ['不分大小寫', "Ignore case."],
    '-n': ['顯示行號', "Show line numbers."],
    '-v': ['反向：只留「不符合」的行', "Keep only lines that do not match."],
    '-r': ['遞迴搜尋整個資料夾', "Search directories recursively."],
    '-R': ['遞迴搜尋整個資料夾', "Search directories recursively."],
    '-c': ['只顯示符合的行數', "Print only the number of matching lines."],
    '-l': ['只列出有符合的檔名', "List only names of files with matches."],
    '-E': ['使用延伸正規表示式（+ ? | 不用跳脫）', "Use extended regular expressions, where +, ?, and pipe need no escaping."],
    '-o': ['只印出符合的那一段', "Print only the matched text."],
    '-w': ['整個字相符才算', "Match whole words only."],
    '-e': ['指定要找的樣式', "Specify a pattern to search for."],
    '-A': ['多印符合行之後幾行', "Print this many lines after each match."],
    '-B': ['多印符合行之前幾行', "Print this many lines before each match."],
    '-C': ['前後各多印幾行', "Print this many lines on both sides of each match."],
    '-F': ['把樣式當純文字，不當正規表示式', "Treat the pattern as literal text."],
    '-q': ['安靜模式：不印東西，只用結束碼回報有沒有找到', "Suppress output and report whether a match was found via the exit status."],
  },
  head: {
    '-n': ['印出前幾行', "Print the first several lines."],
    '-c': ['印出前幾個位元組', "Print the first several bytes."],
  },
  tail: {
    '-n': ['印出最後幾行', "Print the last several lines."],
    '-f': ['持續追蹤：檔案有新內容就繼續印（看 log 常用）', "Keep printing new content as the file grows. Useful for logs."],
    '-c': ['印出最後幾個位元組', "Print the last several bytes."],
  },
  wc: {
    '-l': ['只算行數', "Count lines only."],
    '-w': ['只算字數', "Count words only."],
    '-c': ['只算位元組數', "Count bytes only."],
    '-m': ['只算字元數', "Count characters only."],
  },
  sort: {
    '-n': ['依數字大小排序（不是字典順序）', "Sort numerically instead of alphabetically."],
    '-r': ['由大到小反向排序', "Reverse the result order."],
    '-u': ['排序並去掉重複', "Sort and remove duplicates."],
    '-k': ['指定依第幾欄排序', "Sort by the specified field."],
    '-t': ['指定欄位分隔字元', "Set the field separator."],
    '-h': ['看得懂 2K、1G 這種大小', "Sort human-readable sizes such as 2K and 1G."],
  },
  uniq: {
    '-c': ['在每行前面加上出現次數', "Prefix each line with its occurrence count."],
    '-d': ['只印重複出現的行', "Print only repeated lines."],
    '-u': ['只印出現一次的行', "Print only lines that occur once."],
    '-i': ['不分大小寫', "Ignore case."],
  },
  chmod: {
    '-R': ['遞迴：資料夾裡所有東西一起改', "Change permissions recursively."],
    '+x': ['加上執行權限', "Add execute permission."],
    '-x': ['拿掉執行權限', "Remove execute permission."],
    'u+x': ['擁有者加上執行權限', "Add execute permission for the owner."],
    '+r': ['加上讀取權限', "Add read permission."],
    '-w': ['拿掉寫入權限', "Remove write permission."],
    'go-rwx': ['同群組與其他人拿掉所有權限', "Remove all permissions for the group and others."],
  },
  chown: {
    '-R': ['遞迴：資料夾裡所有東西一起改擁有者', "Change ownership recursively."],
  },
  find: {
    '-name': ['依檔名比對（可用 * 萬用字元）', "Match a filename pattern. The * wildcard is allowed."],
    '-iname': ['依檔名比對，不分大小寫', "Match a filename pattern without regard to case."],
    '-type': ['依類型篩選：f 檔案、d 資料夾、l 連結', "Filter by type: f for file, d for directory, l for symlink."],
    '-mtime': ['依修改天數篩選（-7 是 7 天內）', "Filter by modification age in days. -7 means within seven days."],
    '-size': ['依大小篩選（+10M 是大於 10MB）', "Filter by size. +10M means larger than 10 MiB."],
    '-exec': ['對每個找到的東西執行後面的指令，{} 代表找到的路徑，\\; 結尾', "Run a command for each matching path. {} is the path, and \\; ends the command."],
    '-delete': ['直接刪除找到的東西（不會詢問）', "Delete the matching entries without prompting."],
    '-maxdepth': ['最多往下找幾層', "Limit how many directory levels to search."],
    '-print': ['印出找到的路徑', "Print matching paths."],
    '-empty': ['只找空檔案或空資料夾', "Match only empty files and directories."],
    '-path': ['依完整路徑比對', "Match a full path pattern."],
    '-not': ['反向條件', "Negate the condition."],
    '-o': ['或（任一條件成立）', "Match if either condition holds."],
  },
  sed: {
    '-i': ['直接修改原檔案（不會另存備份）', "Edit the file in place without making a backup."],
    '-n': ['預設不印，只印 p 指定的行', "Suppress automatic printing. Print only with commands such as p."],
    '-E': ['使用延伸正規表示式', "Use extended regular expressions."],
    '-r': ['使用延伸正規表示式', "Use extended regular expressions."],
    '-e': ['加一段編輯腳本', "Add an editing expression."],
  },
  awk: {
    '-F': ['指定欄位分隔字元（預設是空白）', "Set the field separator. The default separates fields at whitespace."],
    '-v': ['先設定一個變數', "Set a variable before processing the input."],
  },
  tar: {
    '-c': ['建立封存檔', "Create an archive."],
    '-x': ['解開封存檔', "Extract an archive."],
    '-t': ['列出封存檔內容', "List archive contents."],
    '-z': ['用 gzip 壓縮或解壓（.tar.gz）', "Use gzip compression (.tar.gz)."],
    '-v': ['顯示處理了哪些檔案', "Show the files processed."],
    '-f': ['指定封存檔名稱', "Specify the archive filename."],
    '-C': ['切換到指定資料夾再處理', "Change to the specified directory before processing."],
    '-j': ['用 bzip2 壓縮', "Use bzip2 compression."],
  },
  ln: {
    '-s': ['建立符號連結（捷徑），不是硬連結', "Create a symbolic link rather than a hard link."],
    '-f': ['目標已存在就直接覆蓋', "Replace an existing destination."],
  },
  ps: {
    aux: ['列出所有使用者的所有程序（BSD 寫法）', "List processes for all users using BSD-style options."],
    '-e': ['列出所有程序', "List all processes."],
    '-f': ['完整格式', "Use full-format output."],
    '-ef': ['完整格式列出所有程序', "List all processes in full format."],
    '-u': ['只看某個使用者的程序', "Show processes for the specified user."],
  },
  kill: {
    '-9': ['強制終止（SIGKILL）：程序沒有機會收尾、存檔', "Force termination with SIGKILL. The process cannot clean up or save files."],
    '-15': ['請程序正常結束（SIGTERM，預設）', "Request a normal shutdown with SIGTERM, the default."],
    '-KILL': ['強制終止（SIGKILL）', "Force termination with SIGKILL."],
    '-TERM': ['請程序正常結束（SIGTERM）', "Request a normal shutdown with SIGTERM."],
    '-l': ['列出所有訊號', "List available signals."],
  },
  du: {
    '-s': ['只顯示總計', "Show a single total for each argument."],
    '-h': ['大小用 K、M、G 顯示', "Show sizes in units such as K, M, and G."],
    '-sh': ['只顯示總計，大小用 K、M、G 顯示', "Show totals in units such as K, M, and G."],
    '-a': ['連檔案也列出', "Include individual files."],
  },
  df: {
    '-h': ['大小用 K、M、G 顯示', "Show sizes in units such as K, M, and G."],
    '-T': ['顯示檔案系統類型', "Show the filesystem type."],
  },
  uname: {
    '-a': ['顯示所有系統資訊', "Print all system information."],
    '-r': ['核心版本', "Show the kernel release."],
    '-m': ['硬體架構', "Show the hardware architecture."],
  },
  xargs: {
    '-n': ['每次最多帶幾個參數', "Limit the number of arguments per invocation."],
    '-I': ['指定取代字串，例如 -I {}', "Specify a replacement token, for example -I {}."],
    '-0': ['用 NUL 分隔（配合 find -print0）', "Read NUL-delimited input, for example from find -print0."],
    '-P': ['同時跑幾個', "Run this many processes concurrently."],
  },
  curl: {
    '-s': ['安靜模式：不顯示進度', "Hide the progress meter."],
    '-S': ['安靜模式下仍顯示錯誤', "Show errors even in silent mode."],
    '-v': ['顯示完整請求與回應標頭（除錯用）', "Show request and response headers for debugging."],
    '-o': ['把回應存成檔案', "Save the response to a file."],
    '-O': ['用網址的檔名存檔', "Save using the filename from the URL."],
    '-X': ['指定 HTTP 方法（GET、POST…）', "Choose an HTTP method such as GET or POST."],
    '-H': ['加一個請求標頭', "Add a request header."],
    '-d': ['送出資料（預設用 POST）', "Send request data, using POST by default."],
    '-L': ['跟著轉址走', "Follow redirects."],
    '-i': ['輸出包含回應標頭', "Include response headers in the output."],
    '-I': ['只抓標頭（HEAD）', "Request headers only using HEAD."],
    '-m': ['最多等幾秒就放棄', "Give up after this many seconds."],
    '--max-time': ['最多等幾秒就放棄', "Give up after this many seconds."],
    '--retry': ['失敗時重試幾次', "Retry failed requests this many times."],
    '-u': ['帳號:密碼（會留在指令歷史裡，要小心）', "Supply a user and password. They may be saved in shell history."],
    '-f': ['伺服器回錯誤碼時直接失敗', "Fail when the server returns an HTTP error status."],
    '-k': ['不檢查 HTTPS 憑證（不安全）', "Skip HTTPS certificate verification, which is unsafe."],
  },
  echo: {
    '-n': ['最後不換行', "Do not print a trailing newline."],
    '-e': ['解讀 \\n、\\t 這類跳脫字元', "Interpret escape sequences such as \\n and \\t."],
  },
  cat: {
    '-n': ['每行前面加行號', "Number the output lines."],
    '-A': ['顯示看不見的字元', "Make invisible characters visible."],
  },
  tree: {
    '-a': ['連隱藏檔也顯示', "Include hidden entries."],
    '-L': ['最多顯示幾層', "Limit the depth shown."],
    '-d': ['只顯示資料夾', "Show directories only."],
  },
  history: {
    '-c': ['清除指令歷史', "Clear command history."],
  },
  touch: {
    '-c': ['檔案不存在時不要建立', "Do not create a missing file."],
  },
  jq: {
    '-r': ['輸出純文字（去掉字串的引號）', "Print strings without JSON quotation marks."],
    '-c': ['每筆輸出成一行', "Print each result as one compact line."],
    '.': ['原樣漂亮印出整份 JSON', "Pretty-print the complete JSON input."],
  },
  ssh: {
    '-p': ['指定連接埠', "Specify the connection port."],
    '-i': ['指定私鑰檔', "Specify the private-key file."],
    '-v': ['顯示連線除錯訊息', "Show connection debugging output."],
  },
  'ssh-keygen': {
    '-t': ['金鑰類型（建議 ed25519）', "Choose a key type, such as ed25519."],
    '-C': ['註解（通常放 email）', "Set a comment, often an email address."],
    '-f': ['金鑰存檔位置', "Specify the output key file."],
    '-b': ['金鑰長度', "Set the key length."],
  },
  read: {
    '-p': ['先顯示提示文字', "Show a prompt before reading input."],
    '-r': ['不把反斜線當跳脫字元', "Read backslashes literally."],
    '-s': ['輸入時不顯示（密碼用）', "Do not echo input, as when reading a password."],
  },
  sudo: {
    '-u': ['以指定使用者身分執行', "Run as the specified user."],
    '-i': ['開一個 root 的登入 shell', "Open a root login shell."],
  },
  apt: {
    '-y': ['所有詢問都自動回答 yes', "Automatically answer yes to prompts."],
  },
  docker: {
    '-d': ['在背景執行', "Run the container in the background."],
    '-p': ['連接埠對應：主機埠:容器埠', "Publish a host port to a container port."],
    '--name': ['替容器取名字', "Set the container name."],
    '-e': ['設定環境變數', "Set an environment variable."],
    '-it': ['互動模式並配置終端機', "Keep input open and allocate a terminal."],
    '--rm': ['容器停止後自動刪除', "Remove the container automatically when it stops."],
    '-v': ['掛載資料夾或磁碟區', "Mount a directory or volume."],
    '-a': ['連停止的也列出', "Include stopped containers."],
    '-f': ['強制（例如刪除執行中的容器）', "Force an action, such as removing a running container."],
    '-t': ['替映像檔加標籤（名稱:版本）', "Tag an image with a name and version."],
  },
  'git add': {
    '.': ['目前資料夾底下所有變更', "Stage changes under the current directory."],
    '-A': ['整個專案所有變更（含刪除）', "Stage all changes, including deletions, throughout the repository."],
    '-p': ['一段一段挑要加入哪些修改', "Choose which chunks to stage interactively."],
    '-u': ['只加入已追蹤檔案的變更', "Stage changes to tracked files only."],
  },
  'git commit': {
    '-m': ['直接在後面寫提交訊息', "Supply the commit message on the command line."],
    '-a': ['自動把已追蹤檔案的修改一起加入（新檔案不會）', "Automatically stage changes to tracked files. New untracked files are excluded."],
    '--amend': ['修改上一個提交（會改寫歷史）', "Replace the previous commit, rewriting history."],
    '-am': ['自動加入已追蹤檔案的修改並寫提交訊息', "Stage changes to tracked files and supply a commit message."],
  },
  'git log': {
    '--oneline': ['每個提交一行', "Show one line per commit."],
    '--graph': ['畫出分支圖', "Draw the branch graph."],
    '--all': ['所有分支都列出', "Include all references."],
    '-p': ['連每次的修改內容一起顯示', "Show the patch for each commit."],
    '--stat': ['顯示每次改了哪些檔案', "Show which files each commit changed."],
    '-n': ['只顯示最近幾筆', "Limit the number of commits shown."],
  },
  'git diff': {
    '--staged': ['比較暫存區和上一個提交（即將提交的內容）', "Compare the staging area with the previous commit."],
    '--cached': ['比較暫存區和上一個提交（即將提交的內容）', "Compare the staging area with the previous commit."],
    '--stat': ['只顯示改了哪些檔案、幾行', "Summarize changed files and line counts."],
  },
  'git status': {
    '-s': ['精簡格式', "Use concise output."],
    '--short': ['精簡格式', "Use concise output."],
  },
  'git branch': {
    '-d': ['刪除已合併的分支', "Delete a merged branch."],
    '-D': ['強制刪除分支（沒合併也刪）', "Force-delete a branch even if it has not been merged."],
    '-a': ['連遠端分支也列出', "Include remote branches."],
    '-m': ['重新命名分支', "Rename a branch."],
    '-v': ['顯示每個分支最新的提交', "Show the tip commit of each branch."],
  },
  'git checkout': {
    '-b': ['建立新分支並切過去', "Create and switch to a new branch."],
    '--': ['後面接檔案：把檔案還原成上次提交的樣子（會丟掉修改）', "Treat following arguments as paths and restore them, discarding their edits."],
    '.': ['目前資料夾底下所有檔案', "All files under the current directory."],
  },
  'git switch': {
    '-c': ['建立新分支並切過去', "Create and switch to a new branch."],
    '-': ['切回上一個分支', "Switch back to the previous branch."],
  },
  'git merge': {
    '--no-ff': ['一定建立合併提交（保留分支形狀）', "Always create a merge commit to preserve the branch structure."],
    '--abort': ['放棄這次合併，回到合併前', "Abort the merge and return to the previous state."],
    '--squash': ['把對方分支所有修改壓成一份，等你自己提交', "Combine the changes for you to commit as one new commit."],
    '--continue': ['解完衝突後繼續', "Continue after resolving conflicts."],
  },
  'git rebase': {
    '-i': ['互動模式：可以重排、合併、改寫提交', "Interactively reorder, combine, or rewrite commits."],
    '--continue': ['解完衝突後繼續', "Continue after resolving conflicts."],
    '--abort': ['放棄這次 rebase，回到開始前', "Abort the rebase and return to the previous state."],
    '--onto': ['把提交接到指定的新基底', "Replay commits onto a specified new base."],
  },
  'git reset': {
    '--soft': ['只移動分支指標，修改保留在暫存區', "Move the branch tip and keep changes staged."],
    '--mixed': ['移動分支指標並清空暫存區，修改保留在工作區（預設）', "Move the branch tip and reset the index, keeping changes in the working tree. This is the default."],
    '--hard': ['移動分支指標並丟棄所有未提交的修改（無法復原）', "Move the branch tip and discard uncommitted tracked changes."],
    'HEAD~1': ['上一個提交', "The previous commit."],
    'HEAD': ['目前的提交', "The current commit."],
  },
  'git revert': {
    '--no-edit': ['直接用預設訊息', "Use the default message without opening an editor."],
    'HEAD': ['目前的提交', "The current commit."],
  },
  'git stash': {
    pop: ['把最近一次收起來的修改拿回來並從清單刪除', "Apply the most recent stash and remove it from the list."],
    apply: ['把收起來的修改拿回來但保留在清單', "Apply the stash and keep it in the list."],
    list: ['列出所有收起來的修改', "List stashed changes."],
    drop: ['丟掉一筆收起來的修改', "Discard a stash entry."],
    '-u': ['連未追蹤的新檔案一起收', "Include new untracked files."],
  },
  'git push': {
    '--force': ['強制推送：用你的歷史覆蓋遠端（別人的提交可能消失）', "Force-push local history over the remote, which can discard others’ commits."],
    '-f': ['強制推送：用你的歷史覆蓋遠端（別人的提交可能消失）', "Force-push local history over the remote, which can discard others’ commits."],
    '--force-with-lease': ['比較安全的強制推送：遠端有別人的新提交時會拒絕', "Refuse to overwrite the remote if it changed unexpectedly."],
    '-u': ['設定上游分支，以後直接 git push 就好', "Set the upstream branch for future pushes."],
    '--tags': ['一起推送標籤', "Push tags along with the other refs."],
  },
  'git clean': {
    '-f': ['真的刪除（沒加不會刪）', "Remove matching files. Without this flag, no removal takes place in the standard configuration."],
    '-d': ['連未追蹤的資料夾一起刪', "Include untracked directories."],
    '-n': ['只列出會刪哪些，不真的刪（預演）', "Preview the files that would be removed."],
    '-x': ['連 .gitignore 忽略的檔案也刪', "Also remove files ignored by .gitignore."],
  },
  'git restore': {
    '--staged': ['把檔案從暫存區拿出來（修改還在）', "Unstage files while keeping their working-tree changes."],
    '--source': ['從指定提交還原', "Restore from the specified commit."],
    '.': ['目前資料夾底下所有檔案（會丟掉修改）', "All files under the current directory. Uncommitted edits can be lost."],
  },
  'git cherry-pick': {
    '--continue': ['解完衝突後繼續', "Continue after resolving conflicts."],
    '--abort': ['放棄這次挑選', "Abort the cherry-pick."],
  },
  'git bisect': {
    start: ['開始二分搜尋', "Start a binary search."],
    good: ['標記這個提交沒問題', "Mark this commit as good."],
    bad: ['標記這個提交有問題', "Mark this commit as bad."],
    reset: ['結束搜尋，回到原本的位置', "End the search and return to the starting position."],
  },
  'git show': {
    '--stat': ['只顯示改了哪些檔案', "Summarize which files were changed."],
  },
  'git config': {
    '--global': ['設定套用到你所有的專案', "Apply settings to your user account across all repositories."],
    '--list': ['列出所有設定', "List configuration settings."],
  },
  'git tag': {
    '-a': ['建立附註標籤', "Create an annotated tag."],
    '-m': ['標籤說明', "Supply the tag annotation."],
    '-d': ['刪除標籤', "Delete a tag."],
  },
  'git rm': {
    '--cached': ['只從 Git 移除追蹤，檔案留在電腦上（誤 commit 金鑰常用）', "Stop tracking a file while keeping its working copy on disk."],
    '-r': ['遞迴移除資料夾', "Remove directories recursively."],
  },
};

const GIT_SUB_DESC: Record<string, DevCopy> = {
  push: ['把本機提交推送到遠端倉庫', "Push local commits to a remote repository."],
  pull: ['從遠端抓新提交並合併進目前分支', "Fetch changes from a remote and integrate them into the current branch."],
  fetch: ['從遠端抓新提交（不合併）', "Fetch remote commits without merging them."],
  clone: ['複製一整個遠端倉庫到本機', "Clone a remote repository locally."],
  remote: ['管理遠端倉庫位址', "Manage remote repository addresses."],
  reset: ['把分支指標移到指定提交（--hard 會丟掉未提交的修改）', "Move the branch tip to a commit. --hard discards uncommitted tracked changes."],
  revert: ['新增一個「反向」提交來抵銷某次修改，不改寫歷史', "Create a new commit that reverses a change without rewriting history."],
  stash: ['把還沒提交的修改先收起來，工作區變乾淨', "Set uncommitted changes aside to clean the working tree."],
  'cherry-pick': ['把別的分支上的某個提交複製一份過來', "Apply a specific commit from another branch to this one."],
  reflog: ['列出 HEAD 走過的每一步，救回「消失」的提交', "List recent HEAD updates to recover a lost commit."],
  bisect: ['用二分搜尋找出是哪個提交弄壞的', "Use binary search to find the commit that introduced a problem."],
  tag: ['替某個提交貼上版本標籤', "Tag a commit as a version or milestone."],
  show: ['顯示某個提交的內容與修改', "Show a commit message and its changes."],
  rm: ['刪除檔案並記錄到下次提交', "Remove a tracked file and stage its deletion."],
  mv: ['搬移或改名檔案並記錄到下次提交', "Move or rename a file and stage the change."],
  config: ['設定 Git（名字、email、預設行為）', "Configure Git settings such as your name and email."],
  clean: ['刪除沒有被 Git 追蹤的檔案', "Remove untracked files."],
};

const DOCKER_SUB_DESC: Record<string, DevCopy> = {
  run: ['用映像檔建立並啟動一個容器', "Create and start a container from an image."],
  build: ['依 Dockerfile 建立映像檔', "Build an image from a Dockerfile."],
  ps: ['列出容器', "List containers."],
  images: ['列出映像檔', "List images."],
  logs: ['看容器的輸出紀錄', "Show a container’s output logs."],
  exec: ['在執行中的容器裡跑指令', "Run a command in a running container."],
  stop: ['停止容器', "Stop a container."],
  rm: ['刪除容器', "Remove a container."],
  rmi: ['刪除映像檔', "Remove an image."],
  compose: ['依 docker-compose.yml 一次管理多個服務', "Manage multiple services together with docker-compose.yml."],
  pull: ['下載映像檔', "Download an image."],
};

export function docFor(name: string): CommandDoc | undefined {
  const lower = name.toLowerCase();
  return COMMAND_DOCS.find((d) => d.name.toLowerCase() === lower || d.aliases?.some((a) => a.toLowerCase() === lower));
}

/** 指令本身沒收錄在 COMMAND_DOCS 時的簡短說明。 */
const EXTRA_CMD_DESC: Record<string, DevCopy> = {
  test: ['測試條件（檔案存在、字串相等、數字比大小）', "Test a condition, such as file existence, string equality, or numeric comparison."],
  true: ['什麼都不做，永遠成功', "Do nothing and always succeed."],
  false: ['什麼都不做，永遠失敗', "Do nothing and always fail."],
  exit: ['結束目前的 shell 或腳本', "Exit the current shell or script."],
  cut: ['切出每一行的某幾欄或某幾個字', "Select fields or characters from each line."],
  tr: ['逐字替換或刪除字元', "Translate or delete individual characters."],
  tee: ['一邊輸出到畫面，一邊寫進檔案', "Print output and write a copy to a file."],
  diff: ['比較兩個檔案哪裡不同', "Compare two files and show their differences."],
  basename: ['取出路徑最後的檔名', "Print the final filename component of a path."],
  dirname: ['取出路徑的資料夾部分', "Print the directory component of a path."],
  date: ['顯示日期時間', "Print the date and time."],
  env: ['列出環境變數', "List environment variables."],
  gzip: ['壓縮檔案（變成 .gz）', "Compress files into .gz format."],
  gunzip: ['解壓 .gz 檔案', "Decompress .gz files."],
  unalias: ['取消別名', "Remove an alias."],
  dd: ['逐位元組複製磁碟或檔案（寫錯目標會毀掉整顆硬碟）', "Copy raw bytes between files or devices. Choosing the wrong target can destroy disk data."],
  mkfs: ['格式化磁碟（資料全部清空）', "Format a disk and erase its data."],
  shutdown: ['關機', "Shut down the machine."],
  reboot: ['重新開機', "Restart the machine."],
  bash: ['用 Bash 執行腳本或開一個新的 shell', "Run a script in Bash or start a new shell."],
  sh: ['用 sh 執行腳本或開一個新的 shell', "Run a script in sh or start a new shell."],
  'docker-compose': ['依 docker-compose.yml 一次管理多個服務', "Manage multiple services together with docker-compose.yml."],
  nano: ['簡易文字編輯器', "Open a simple text editor."],
  less: ['一頁一頁看檔案', "View a file one screen at a time."],
  set: ['設定 shell 選項（例如 set -e 出錯就停）', "Set shell options. For example, set -e exits on certain failures."],
  unset: ['刪除變數', "Unset a variable."],
  wget: ['從網址下載檔案', "Download a file from a URL."],
  make: ['依 Makefile 建置專案', "Build a project using its Makefile."],
  npm: ['Node.js 套件管理工具', "Manage Node.js packages."],
  python: ['執行 Python', "Run Python."],
  python3: ['執行 Python 3', "Run Python 3."],
  node: ['執行 Node.js', "Run Node.js."],
};

function argDesc(word: string): string {
  const w = unquote(word);
  if (word.startsWith("'")) return devText([`文字（單引號：裡面的 $ 和 * 都不會被展開）`, "Single-quoted text. $ and * are treated literally."]);
  if (word.startsWith('"')) return /\$/.test(w) ? devText(['文字（雙引號：裡面的 $變數 會被換成值，但空白不會拆開）', "Double-quoted text. Variables expand, and whitespace stays in the same argument."]) : devText(['文字（雙引號包住，空白不會被拆開）', "Double-quoted text. Whitespace stays in the same argument."]);
  if (/^\$\(\(/.test(w)) return devText(['算術展開：算出數學結果', "Arithmetic expansion: evaluate a mathematical expression."]);
  if (/^\$\(/.test(w) || w.startsWith('`')) return devText(['命令代換：先執行裡面的指令，用它的輸出取代這一段', "Command substitution: run the inner command and substitute its output."]);
  if (/^\$\?$/.test(w)) return devText(['上一個指令的結束碼（0 代表成功）', "Exit status of the previous command (0 means success)."]);
  if (/^\$[0-9#@*]$/.test(w)) return devText(['腳本或函式收到的參數（$1 第一個、$# 個數、$@ 全部）', "Script or function arguments: $1 is the first, $# is the count, and $@ is all arguments."]);
  if (/^\$\{?[A-Za-z_]/.test(w)) return devText([`變數 ${w.replace(/^\$\{?([A-Za-z_][A-Za-z0-9_]*).*$/, '$1')} 的值（沒加雙引號時，值裡的空白會被拆開）`, `Expand variable ${w.replace(/^\$\{?([A-Za-z_][A-Za-z0-9_]*).*$/, '$1')}. Unquoted expansions can be split on whitespace.`]);
  if (w === '{}') return devText(['找到的每一個路徑會填進這裡（find -exec／xargs -I）', "Each matching path is substituted here (find -exec or xargs -I)."]);
  if (w === '\\;' || w === "';'") return devText(['find -exec 要執行的指令到這裡結束', "End the command passed to find -exec."]);
  if (w === '+') return devText(['find -exec：把找到的路徑一次全部交給指令', "Pass matching paths to the find -exec command in batches."]);
  if (w === '~' || w.startsWith('~/')) return devText(['路徑：~ 是你的家目錄', "Path: ~ is your home directory."]);
  if (w === '.') return devText(['路徑：目前所在的資料夾', "Path: the current directory."]);
  if (w === '..') return devText(['路徑：上一層資料夾', "Path: the parent directory."]);
  if (w === '/') return devText(['路徑：整個系統的根目錄（最上層）', "Path: the root of the filesystem."]);
  if (/[*?]/.test(w) || /\[.+\]/.test(w)) return devText(['萬用字元：shell 會先把它換成所有符合的檔名', "Wildcard: the shell expands it to matching filenames."]);
  if (/^\{.*,.*\}$/.test(w) || /\{[^}]*,[^}]*\}/.test(w)) return devText(['大括號展開：一次產生多個字串', "Brace expansion: generate multiple strings."]);
  if (/^https?:\/\//.test(w)) return devText(['網址', "URL."]);
  if (/^[A-Za-z0-9._-]+@[A-Za-z0-9.-]+(:.*)?$/.test(w)) return devText(['遠端主機（使用者@主機）', "Remote host (user@host)."]);
  if (/^\d+:\d+$/.test(w)) return devText(['連接埠對應（主機:容器）', "Port mapping (host:container)."]);
  if (/^[0-7]{3,4}$/.test(w)) return devText([`權限數字：${permWords(w)}`, `Numeric permissions: ${permWords(w)}`]);
  if (/^[ugoa]*[+-=][rwxX]+$/.test(w)) return devText(['權限符號：u 擁有者、g 群組、o 其他人；+ 加上、- 拿掉；r 讀、w 寫、x 執行', "Symbolic mode: u is the owner, g is the group, and o is others. + adds and - removes permissions. r is read, w is write, and x is execute."]);
  if (/^HEAD(~\d*|\^+)?$/.test(w) || /^HEAD@\{\d+\}$/.test(w)) return devText(['Git 提交位置：HEAD 是目前的提交，~N 往前數 N 個，@{N} 是 reflog 第 N 步', "Git revision: HEAD is the current commit, ~N follows N first parents, and @{N} selects a reflog entry."]);
  if (/^[0-9a-f]{7,40}$/.test(w)) return devText(['Git 提交編號（hash）', "Git commit ID (hash)."]);
  if (w.includes('/') || /\.[A-Za-z0-9]{1,6}$/.test(w)) return devText(['路徑或檔名', "Path or filename."]);
  if (/^-?\d+$/.test(w)) return devText(['數字', "Number."]);
  return devText(['參數（要處理的對象：檔名、文字、名稱…）', "Argument, such as a filename, text, or a name."]);
}

function permWords(m: string): string {
  const d = m.slice(-3).split('').map(Number);
  const one = (n: number) => (n & 4 ? 'r' : '-') + (n & 2 ? 'w' : '-') + (n & 1 ? 'x' : '-');
  return devText([`擁有者 ${one(d[0])}、群組 ${one(d[1])}、其他人 ${one(d[2])}`, `owner ${one(d[0])}, group ${one(d[1])}, others ${one(d[2])}`]);
}

function flagDescFor(key: string, cmd: string, flag: string): string | undefined {
  const from = (group: string) => Object.hasOwn(FLAG_DESC, group) && Object.hasOwn(FLAG_DESC[group], flag) ? FLAG_DESC[group][flag] : undefined;
  const copy = from(key) ?? from(cmd);
  return copy && devText(copy);
}

/** 把 -rf 這種合在一起的短選項拆開說明。 */
function describeFlag(key: string, cmd: string, flag: string): string {
  const direct = flagDescFor(key, cmd, flag);
  if (direct) return direct;
  const eq = flag.indexOf('=');
  if (flag.startsWith('--') && eq > 0) {
    const d = flagDescFor(key, cmd, flag.slice(0, eq));
    if (d) return devText([`${d}（值：${flag.slice(eq + 1)}）`, `${d} (value: ${flag.slice(eq + 1)})`]);
  }
  if (/^-[A-Za-z]{2,}$/.test(flag)) {
    const each = flag
      .slice(1)
      .split('')
      .map((ch) => {
        const d = flagDescFor(key, cmd, `-${ch}`);
        return d ? `-${ch} ${d}` : `-${ch}`;
      });
    if (each.some((s) => s.length > 2)) return each.join(devText(['；', '; ']));
  }
  return devText(['選項：調整指令的行為（可用 man 查詳細用法）', "Option: changes how the command runs. See man for details."]);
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
      parts.push({ text: tk.v, kind: 'comment', desc: devText(['註解：# 後面的字不會執行，寫給人看的', "Comment: the shell does not execute the text after #."]) });
      i++;
      continue;
    }
    if (tk.t === 'op') {
      if (['>', '>>', '<', '2>', '2>>', '&>', '&>>'].includes(tk.v)) {
        const target = toks[i + 1]?.t === 'word' ? toks[i + 1].v : '';
        parts.push({ text: tk.v, kind: 'redirect', desc: devText(OP_DESC[tk.v]) });
        if (target) {
          parts.push({ text: target, kind: 'arg', desc: tk.v === '<' ? devText(['要讀進來的檔案', "Read input from this file."]) : target === '/dev/null' ? devText(['/dev/null：黑洞，寫進去的東西直接丟掉', "/dev/null discards anything written to it."]) : devText(['要寫入的檔案', "Write output to this file."]) });
          if (cur) (cur as Simple).redirects.push({ op: tk.v, target });
          i += 2;
        } else i++;
        continue;
      }
      if (tk.v === '2>&1') {
        parts.push({ text: tk.v, kind: 'redirect', desc: devText(OP_DESC[tk.v]) });
        i++;
        continue;
      }
      if (tk.v === '\n' && parts.length && parts[parts.length - 1].text === '\n') {
        i++;
        continue;
      }
      if (tk.v !== '\n') parts.push({ text: tk.v, kind: 'op', desc: devText(OP_DESC[tk.v] ?? ['運算子', 'Operator.']), link: tk.v === '|' ? '|' : tk.v === '&&' || tk.v === '||' ? '&&' : undefined });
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
        parts.push({ text: w, kind: 'assign', desc: devText([`設定變數 ${name}（等號兩邊不能有空白）`, `Assign variable ${name}. Leave no spaces around =.`]), link: '變數' });
        i++;
        continue;
      }
      if (Object.hasOwn(KEYWORD_DESC, w)) {
        const [desc, link] = KEYWORD_DESC[w];
        parts.push({ text: w, kind: 'keyword', desc: devText(desc), link });
        if (w === 'for' || w === 'case') {
          // for 變數 in … ／ case 值 in：下一個詞是變數名或值
          const nx = toks[i + 1];
          if (nx?.t === 'word') {
            parts.push({ text: nx.v, kind: 'arg', desc: w === 'for' ? devText(['迴圈變數：每一輪會被設成清單裡的下一項', "Loop variable: receives the next item on each pass."]) : devText(['要比對的值', "Value to match against patterns."]) });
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
            parts.push({ text: nx.v, kind: 'arg', desc: devText(['函式名稱', "Function name."]) });
            i++;
          }
        }
        i++;
        continue;
      }
      if (/^[A-Za-z_][A-Za-z0-9_-]*\(\)$/.test(w) || (toks[i + 1]?.t === 'word' && toks[i + 1].v === '()')) {
        parts.push({ text: w, kind: 'keyword', desc: devText(['定義函式：之後可以像指令一樣呼叫它', "Define a function that can be called like a command."]), link: '函式' });
        i += w.endsWith('()') ? 1 : 2;
        continue;
      }
      if (PREFIXES.has(w)) {
        const d = docFor(w);
        parts.push({
          text: w,
          kind: 'prefix',
          desc: w === 'sudo' ? devText(['用最高權限（root）執行後面的指令：做錯事時沒有任何權限保護', "Run the next command with root privileges. Ordinary permission checks will not protect you from mistakes."]) : w === 'time' ? devText(['計時：跑完後顯示花了多久', "Time the command and report how long it took."]) : w === 'nohup' ? devText(['登出後讓指令繼續跑', "Keep the command running after logout."]) : w === 'env' ? devText(['用指定的環境變數執行後面的指令', "Run the next command with the specified environment."]) : devText(['直接執行後面的指令', "Execute the next command directly."]),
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
      if (/^\.?\.?\//.test(name) || name.endsWith('.sh')) desc = devText(['執行這個腳本或程式（需要執行權限 x）', "Run this script or program. Execute permission (x) is required."]);
      else if (d) desc = getLocale() === 'en' ? devReferenceDescription(d.name, d.desc) : `${d.desc}${d.spell ? `（${d.spell}）` : ''}`;
      else if (Object.hasOwn(EXTRA_CMD_DESC, name)) desc = devText(EXTRA_CMD_DESC[name]);
      else desc = devText(['指令（本遊戲沒有收錄說明，可試試 man）', 'Command. There is no built-in explanation for it. Try man for details.']);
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
      parts.push({ text: w, kind: 'sub', desc: d ? devReferenceDescription(d.name, d.desc) : devText(Object.hasOwn(GIT_SUB_DESC, sub) ? GIT_SUB_DESC[sub] : ['Git 子指令', 'Git subcommand.']), link: d?.name });
      cmdKey = `git ${sub}`;
      if (s) s.sub = sub;
      gitNeedSub = false;
      i++;
      continue;
    }
    if (dockerNeedSub && !w.startsWith('-')) {
      const sub = unquote(w);
      parts.push({ text: w, kind: 'sub', desc: devText(Object.hasOwn(DOCKER_SUB_DESC, sub) ? DOCKER_SUB_DESC[sub] : ['Docker 子指令', 'Docker subcommand.']), link: 'docker' });
      if (s) s.sub = sub;
      dockerNeedSub = false;
      i++;
      continue;
    }
    if (w === 'in' || w === ']' || w === ']]') {
      parts.push({ text: w, kind: 'keyword', desc: devText(KEYWORD_DESC[w][0]), link: KEYWORD_DESC[w][1] });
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
    const keyed = flagDescFor(cmdKey, cmdKey, w);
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
  if (unclosed) res.note = devText(['有引號或 $( 沒有關好，拆解結果可能不完整', "A quote or $( is not closed. The explanation may be incomplete."]);
  return res;
}

function valueDesc(cmdKey: string, flag: string, w: string): string {
  if ((cmdKey === 'git commit' || cmdKey === 'git tag') && flag === '-m') return devText([`提交訊息：${unquote(w)}`, `Commit message: ${unquote(w)}`]);
  if (flag === '-n' && /^\d+$/.test(w)) return devText([`數量：${w}`, `Count: ${w}`]);
  if (flag === '-name' || flag === '-iname') return devText([`要找的檔名樣式（記得加引號，避免 shell 先展開 *）`, "Filename pattern to match. Quote it to stop the shell from expanding * first."]);
  if (flag === '-type') {
    const types = new Map<string, DevCopy>([['f', ['一般檔案', 'Regular file']], ['d', ['資料夾', 'Directory']], ['l', ['符號連結', 'Symbolic link']]]);
    return devText(types.get(w) ?? ['類型', 'File type']);
  }
  if (flag === '-p' && /^\d+:\d+$/.test(w)) return devText(['連接埠對應（主機:容器）', "Port mapping (host:container)."]);
  if (flag === '-mtime') return /^\+/.test(w) ? devText([`超過 ${w.slice(1)} 天沒改過`, `Modified more than ${w.slice(1)} days ago.`]) : /^-/.test(w) ? devText([`${w.slice(1)} 天內改過`, `Modified within ${w.slice(1)} days.`]) : devText([`剛好 ${w} 天前改過`, `Modification age in whole days: ${w}.`]);
  if (flag === '-size') return devText([`大小條件：${w}（+ 大於、- 小於；k、M、G 是單位）`, `Size filter: ${w} (+ for greater than, - for less than, k/M/G for units).`]);
  if (flag === '-F') return devText([`欄位分隔字元：${unquote(w)}`, `Field separator: ${unquote(w)}`]);
  if (flag === '-b' || flag === '-c') return devText([`分支名稱：${unquote(w)}`, `Branch name: ${unquote(w)}`]);
  return devText([`給 ${flag} 的值`, `Value for ${flag}`]);
}

function sedAwkDesc(cmd: string, w: string, s: Simple | null): string | undefined {
  const first = s ? s.words.filter((x) => !x.startsWith('-')).length === 1 : false;
  if (!first) return undefined;
  const v = unquote(w);
  if (cmd === 'sed' && /^s(.).*\1.*\1[gIp0-9]*$/.test(v)) return devText([`取代規則：s/要找的/換成/（結尾 g 代表每一處都換）`, "Substitution: s/pattern/replacement/. A trailing g replaces every match on a line."]);
  if (cmd === 'sed' && /^\/.*\/d$/.test(v)) return devText(['刪除符合樣式的行', "Delete lines that match the pattern."]);
  if (cmd === 'awk') return devText(['awk 程式：$1、$2 是第幾欄，NR 是第幾行，{ } 裡是要做的事', "awk program: $1 and $2 are fields, NR is the record number, and { } contains the actions."]);
  if (cmd === 'grep') return devText([`要找的樣式：${v}（可以是正規表示式）`, `Search pattern: ${v} (may be a regular expression).`]);
  if (cmd === 'jq') return devText([`JSON 查詢：. 代表整份資料，.key 取欄位，.[] 展開陣列`, "JSON query: . is the input, .key selects a field, and .[] iterates over the elements."]);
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
      const broadTarget = tg.find((t) => ['/', '/*', '~', '~/', '~/*', '$HOME', '.', '..', '*', './*'].includes(t));
      if (broadTarget) add('danger', devText([
        `rm 的目標是「${broadTarget}」：會刪掉一大片，甚至整個家目錄或系統`,
        `The rm target ${broadTarget} can match many files, including your home directory or the filesystem root.`,
      ]));
      if (tg.some((t) => /^\$\{?[A-Za-z_]/.test(t) && /\/\*?$/.test(t)) || tg.some((t) => /^\$\{?[A-Za-z_][A-Za-z0-9_]*\}?\//.test(t))) {
        add('danger', devText([
          '路徑用到變數：變數如果是空的，$DIR/ 會變成 /，等於刪根目錄（可用 ${DIR:?} 防呆）',
          'The path contains a variable. If it is empty, $DIR/ becomes /, so removal can target the root directory. ${DIR:?} rejects an empty value.',
        ]));
      }
      if (rec && force) add('danger', devText(['rm -rf：連資料夾整個刪掉、不詢問，刪了不會進資源回收筒，無法復原', "rm -rf removes directories and their contents without prompting or sending files to the trash."]));
      else if (rec) add('caution', devText(['rm -r 會連資料夾裡所有東西一起刪除', "rm -r recursively removes the contents of directories."]));
      else add('caution', devText(['rm 刪除的檔案不會進資源回收筒', "rm removes files without sending them to the trash."]));
    }
    if (cmd === 'chmod') {
      if (words.some((w) => /^0?777$/.test(w) || w === 'a+rwx' || w === 'ugo+rwx')) add('danger', devText(['chmod 777：任何人都能讀、寫、執行，等於把門鎖拆掉', "chmod 777 grants read, write, and execute permission to everyone."]));
      if (hasFlag(words, 'R')) add('caution', devText(['chmod -R 會改到資料夾裡的每一個檔案', "chmod -R changes permissions throughout the directory."]));
    }
    if (cmd === 'chown' && hasFlag(words, 'R')) add('caution', devText(['chown -R 會改到資料夾裡每一個檔案的擁有者', "chown -R changes ownership throughout the directory."]));
    if (cmd === 'dd' || cmd === 'mkfs' || cmd.startsWith('mkfs.')) add('danger', devText([`${cmd} 會直接覆寫磁碟，寫錯目標會毀掉整顆硬碟的資料`, `${cmd} can overwrite disk data. Choosing the wrong target can destroy its contents.`]));
    if (cmd === 'shutdown' || cmd === 'reboot') add('caution', devText([`${cmd} 會讓整台機器停下來，伺服器上的服務都會中斷`, `${cmd} stops the machine and interrupts its services.`]));
    if (cmd === 'kill' && words.some((w) => w === '-9' || w === '-KILL' || w === '-SIGKILL')) add('caution', devText(['kill -9 強制終止：程序沒機會存檔收尾，先試試不加 -9', "kill -9 terminates the process immediately. It cannot clean up or save files. Try without -9 first."]));
    if (cmd === 'sed' && hasFlag(words, 'i')) add('caution', devText(['sed -i 直接改寫原檔，建議先不加 -i 看輸出對不對', "sed -i modifies files in place. Run without -i first to preview the output."]));
    if (cmd === 'mv' && !hasFlag(words, 'i') && !hasFlag(words, 'n')) add('caution', devText(['mv 遇到同名檔案會直接覆蓋，加 -i 會先詢問', "mv can overwrite a destination file. Add -i to ask first."]));
    if (cmd === 'find' && (words.includes('-delete') || (words.includes('-exec') && /-exec\s+rm\b/.test(src)))) add('danger', devText(['find 搭配刪除：會刪掉所有符合的東西，建議先把 -delete 換成 -print 看清單', "This use of find deletes matching entries. Preview the matches with -print before deleting."]));
    if (cmd === 'xargs' && words.some((w) => w === 'rm')) add('danger', devText(['xargs rm：前面清單裡的每一項都會被刪掉，先單獨跑前半段確認清單', "xargs rm can delete every item in the input. Run the first part on its own to check the list."]));
    if ((cmd === 'sh' || cmd === 'bash' || cmd === 'zsh') && prev && prev.next === '|' && (prev.cmd === 'curl' || prev.cmd === 'wget')) {
      add('danger', devText(['從網路下載後直接丟給 shell 執行：沒看過內容就執行別人的程式，等於把電腦交給對方', "Piping a download to a shell runs remote code without reviewing its contents."]));
    }
    if (s.sudo) add('caution', devText(['sudo 用最高權限執行：打錯一個字也不會有權限擋住你', "sudo runs with elevated privileges. Ordinary permission checks may not catch mistakes."]));
    if (cmd === 'curl' && words.some((w) => w === '-k' || w === '--insecure')) add('caution', devText(['curl -k 不檢查 HTTPS 憑證，可能連到假冒的伺服器', "curl -k skips HTTPS certificate verification and can connect to an impostor server."]));
    if (cmd === 'curl' && words.some((w) => w === '-u')) add('caution', devText(['curl -u 帳號:密碼 會留在指令歷史裡，建議改用環境變數或設定檔', "Credentials passed to curl -u may be saved in shell history. Consider a configuration file or environment variable."]));
    for (const r of s.redirects) {
      if (r.op === '>' && r.target !== '/dev/null') add('caution', devText([`> 會把 ${r.target} 原本的內容整個蓋掉；想接在後面要用 >>`, `> overwrites ${r.target}. Use >> to append instead.`]));
      if ((r.op === '>' || r.op === '>>') && /^\/(etc|bin|usr|boot|dev\/sd)/.test(unquote(r.target))) add('danger', devText([`寫入系統檔 ${r.target}：寫錯可能讓系統開不了機`, `Writing to the system path ${r.target} could prevent the system from booting.`]));
    }
    if (cmd === 'git') {
      const sub = s.sub ?? '';
      if (sub === 'reset' && words.includes('--hard')) add('danger', devText(['git reset --hard：所有還沒提交的修改會直接消失，被跳過的提交只剩 reflog 找得回來', "git reset --hard discards uncommitted tracked changes. Use the reflog to look for commits no longer on this branch."]));
      if (sub === 'push' && words.some((w) => w === '--force' || w === '-f' || (/^-[A-Za-z]+$/.test(w) && w.includes('f')))) add('danger', devText(['git push --force：用你的歷史覆蓋遠端，隊友的提交可能消失（改用 --force-with-lease 比較安全）', "git push --force can overwrite teammates’ commits. --force-with-lease provides an additional check."]));
      if (sub === 'clean' && hasFlag(words, 'f')) add('danger', devText(['git clean -f：刪除所有沒被 Git 追蹤的檔案（新寫還沒 add 的也會不見），先用 -n 預演', "git clean -f removes untracked files, including new work. Preview the removal with -n first."]));
      if ((sub === 'checkout' && (words.includes('--') || words.includes('.'))) || (sub === 'restore' && !words.includes('--staged'))) add('caution', devText(['這會把檔案還原成上次提交的樣子，還沒提交的修改會丟掉', "Restoring these files can discard uncommitted working-tree edits."]));
      if (sub === 'rebase') add('caution', devText(['rebase 會改寫提交歷史：已經推上去、別人在用的分支不要 rebase', "Rebase rewrites history. Avoid rebasing commits others are already using."]));
      if (sub === 'commit' && words.includes('--amend')) add('caution', devText(['--amend 會改寫上一個提交：已經推上去的提交不要改', "--amend replaces the latest commit. Avoid amending commits already pushed for others to use."]));
      if (sub === 'branch' && words.includes('-D')) add('caution', devText(['git branch -D 強制刪除還沒合併的分支，上面的提交可能找不回來', "git branch -D can delete an unmerged branch, making its commits difficult to recover."]));
      if (sub === 'stash' && (words.includes('drop') || words.includes('clear'))) add('caution', devText(['丟掉收起來的修改後就很難找回', "Discarding stashed changes can make them difficult to recover."]));
      if (sub === 'add' && (words.includes('.') || words.includes('-A') || words.includes('--all'))) add('caution', devText(['git add . 會把所有檔案加進去，先確認 .gitignore 有擋住 .env 和金鑰', "git add . stages eligible changes under the current directory. Check that .gitignore covers .env and key files."]));
    }
    if (cmd === 'docker' && s.sub === 'rm' && hasFlag(words, 'f')) add('caution', devText(['docker rm -f 會直接停掉並刪除執行中的容器', "docker rm -f stops and removes a running container."]));
  });
  if (/:\(\)\s*\{\s*:\s*\|\s*:\s*&\s*\}\s*;\s*:/.test(src)) add('danger', devText(['這是 fork bomb：會無限複製自己，把電腦資源吃光當機', "This is a fork bomb. It spawns processes repeatedly and can exhaust system resources."]));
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

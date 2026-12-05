/** 指令失敗時的「為什麼錯？」錯誤分析引擎：提供具體技術解釋、背後原理與排查方向，不暴雷過關解答。 */
import { GIT_SUBCOMMANDS, UNIX_COMMANDS, WINDOWS_ALIASES, suggest } from './docs';

export interface ExplainInput {
  input: string;
  stderr: string;
  exitCode: number;
  cwd: string;
  levelId?: string;
  knownPaths?: string[];
  /** 可選：目前 Shell 的環境與區域變數表，用來偵測未定義或空值變數展開。 */
  env?: Record<string, string>;
}

export interface ErrorExplanation {
  title: string;
  why: string;
  /** 簡短點出背後的作業系統／Shell／Git 技術原理（1～2 句）。 */
  concept?: string;
  tryNext?: string;
}

export type ExplainResult = ErrorExplanation;

/** 常見不讀取標準輸入（stdin）的指令：接在 `|` 右側通常會忽略資料或因缺參數失敗。 */
const NON_STDIN_COMMANDS = new Set([
  'cd', 'mkdir', 'rmdir', 'touch', 'cp', 'mv', 'rm', 'ls', 'pwd', 'chmod', 'chown',
]);

/** 只能由目前 Shell 行程自己執行的內建指令，無法透過 `sudo` 子行程生效。 */
const SHELL_ONLY_BUILTINS = new Set([
  'cd', 'export', 'unset', 'local', 'alias', 'unalias', 'source', '.',
  'read', 'shift', 'return', 'exit', 'set', 'break', 'continue', 'eval',
]);

/** 內建常見環境／特殊變數：沒有放進 `ctx.env` 時不要誤判為未定義。 */
const IMPLICIT_VARS = new Set(['HOME', 'PWD', 'PATH', 'USER', 'SHELL', 'IFS', 'OLDPWD']);

function firstWord(input: string): string {
  return input.trim().split(/\s+/)[0] ?? '';
}

function secondWord(input: string): string {
  return input.trim().split(/\s+/)[1] ?? '';
}

/** 偵測輸入是否有未閉合的單引號或雙引號（略過雙引號外／內的反斜線跳脫）。 */
function hasUnclosedQuote(input: string): "'" | '"' | null {
  let quote: "'" | '"' | null = null;
  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (ch === '\\' && quote !== "'") {
      i++;
      continue;
    }
    if (quote) {
      if (ch === quote) quote = null;
    } else if (ch === "'" || ch === '"') {
      quote = ch;
    }
  }
  return quote;
}

/** 偵測流程控制是否漏寫結尾關鍵字（fi / done）。 */
function missingBlockCloser(input: string, stderr: string): 'fi' | 'done' | null {
  if (/缺少\s*fi|沒有對應的\s*fi|unexpected end of file.*fi/i.test(stderr)) return 'fi';
  if (/缺少\s*done|沒有對應的\s*done|unexpected end of file.*done/i.test(stderr)) return 'done';
  if (/(^|[;\n])\s*if\b/.test(input) && !/\bfi\b/.test(input)) return 'fi';
  if (/(^|[;\n])\s*(for|while|until)\b/.test(input) && !/\bdone\b/.test(input)) return 'done';
  return null;
}

/** 找出輸入中會被 Shell 展開的 `$VAR`／`${VAR}`（避開單引號與 `\$` 跳脫）。 */
function extractExpandedVars(input: string): Array<{ name: string; quoted: boolean }> {
  const vars: Array<{ name: string; quoted: boolean }> = [];
  let quote: "'" | '"' | null = null;
  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (ch === '\\' && quote !== "'") {
      i++;
      continue;
    }
    if (quote === "'") {
      if (ch === "'") quote = null;
      continue;
    }
    if (ch === "'" || ch === '"') {
      quote = quote === ch ? null : ch;
      continue;
    }
    if (ch === '$') {
      if (input.startsWith('$(', i)) continue;
      if (input[i + 1] === '{') {
        const m = /^\$\{([A-Za-z_][A-Za-z0-9_]*)/.exec(input.slice(i));
        if (m) {
          vars.push({ name: m[1], quoted: quote === '"' });
          i += m[0].length - 1;
        }
      } else {
        const m = /^\$([A-Za-z_][A-Za-z0-9_]*)/.exec(input.slice(i));
        if (m) {
          vars.push({ name: m[1], quoted: quote === '"' });
          i += m[0].length - 1;
        }
      }
    }
  }
  return vars;
}

/** 判斷輸入是否包含引號外的輸出重導向 `>` 或 `>>`。 */
function hasOutputRedir(input: string): boolean {
  let quote: "'" | '"' | null = null;
  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (ch === '\\' && quote !== "'") {
      i++;
      continue;
    }
    if (quote) {
      if (ch === quote) quote = null;
      continue;
    }
    if (ch === "'" || ch === '"') {
      quote = ch;
      continue;
    }
    if (ch === '>') return true;
  }
  return false;
}

/** 找出管線 `|` 後方接的不吃 stdin 指令（避開引號與 `||`）。 */
function findNonStdinPipeTarget(input: string): string | null {
  let quote: "'" | '"' | null = null;
  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (ch === '\\' && quote !== "'") {
      i++;
      continue;
    }
    if (quote) {
      if (ch === quote) quote = null;
      continue;
    }
    if (ch === "'" || ch === '"') {
      quote = ch;
      continue;
    }
    if (ch === '|') {
      if (input[i + 1] === '|') {
        i++;
        continue;
      }
      const rhs = input.slice(i + 1).trim();
      const rhsCmd = rhs.split(/\s+/)[0]?.toLowerCase() ?? '';
      if (rhsCmd && NON_STDIN_COMMANDS.has(rhsCmd)) return rhsCmd;
    }
  }
  return null;
}

/** 取得 `sudo` 實際想執行的子指令名稱（略過 `-u <user>` 等選項）。 */
function extractSudoSubcmd(input: string): string {
  const parts = input.trim().split(/\s+/).slice(1);
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i];
    if (p === '-u' && i + 1 < parts.length) {
      i++;
      continue;
    }
    if (p.startsWith('-')) continue;
    return p;
  }
  return '';
}

/** 從輸入或錯誤訊息擷取第一個像路徑的參數，只用來判斷是否為絕對路徑（`/` 開頭）。 */
function isAbsoluteTarget(input: string): boolean {
  const tokens = input.trim().split(/\s+/).slice(1);
  for (const t of tokens) {
    if (!t || t.startsWith('-') || /^[|><;&]/.test(t)) continue;
    return t.replace(/^['"]|['"]$/g, '').startsWith('/');
  }
  return false;
}

export function explainError(ctx: ExplainInput): ErrorExplanation | null {
  const input = ctx.input.trim();
  const stderr = ctx.stderr.trim();
  if (!input || (ctx.exitCode === 0 && !stderr)) return null;

  const cmd = firstWord(input);
  const lower = cmd.toLowerCase();

  // 0. 關卡保護攔截（優先保留防誤刪提示）
  if (/王國的重要文物|王國的重要地點|那可是整個家目錄/.test(stderr)) {
    return {
      title: '這個檔案或地點受到王國保護',
      why: '關卡預設的劇情卷軸與地點資料夾不能隨意刪除、搬走或覆寫，以免破壞冒險場景；但你自己新建的檔案或資料夾可以自由操作。',
      concept: '這是遊戲關卡的防卡關保護機制，避免誤刪劇情必備檔案；在「自由沙盒練習」模式則無此限制且可隨時重置。',
      tryNext: '先看看左側 STEP 1 劇情與 STEP 2 冒險筆記，確認真正需要操作的目標；如果想自由練習 rm／rm -r，可以切換到「自由沙盒練習」。',
    };
  }

  // 0.5 資安防呆攔截（疑似真實憑證或外部連線）
  if (/資安提醒：偵測到/.test(stderr)) {
    return {
      title: '已攔截疑似真實敏感資訊或外部連線',
      why: '指令裡夾帶了疑似真實的 API 金鑰、明文密碼或非教學外部主機，為保護你的資安已阻止執行並將紀錄遮罩為 `[REDACTED]`。',
      concept: '實務開發中不應把密碼或金鑰直接寫在指令列（會留在 `history` 與系統程序清單中），應改用環境變數、`.env` 檔或金鑰管理工具。',
      tryNext: '改用教學用假資料或本遊戲內建端點（如 `beacon.shellandia`、`localhost`）再練習一次。',
    };
  }

  // 1. sudo 搭配 Shell 內建指令（例如 sudo cd /root）
  if (lower === 'sudo') {
    const sub = extractSudoSubcmd(input);
    if ((sub && SHELL_ONLY_BUILTINS.has(sub)) || /是 shell 內建指令/.test(stderr)) {
      const name = sub || 'cd';
      return {
        title: `sudo 不能用來執行 Shell 內建指令「${name}」`,
        why: `「${name}」不是系統裡的獨立執行檔，而是 Shell 自己內建的功能，所以 sudo 找不到它、也無法幫你執行。`,
        concept: 'sudo 會啟動一個新的子行程以 root 身分執行外部程式；子行程就算改變了自己的目錄或變數，結束後也無法影響外層原本的 Shell。',
        tryNext: '改用 sudo 直接執行外部指令（例如 sudo ls 或 sudo cat），或輸入 tldr sudo 複習正確用法。',
      };
    }
    // 2. sudo 搭配輸出重導向寫入受限目錄（例如 sudo echo hi > /root/x.txt）
    if (hasOutputRedir(input) && /Permission denied|權限不足/i.test(stderr)) {
      return {
        title: 'sudo 後面的「>」重導向仍是一般使用者身分',
        why: '在執行 sudo 之前，外層一般身分的 Shell 就先嘗試打開重導向目標檔案，因此被系統以權限不足擋下。',
        concept: 'Shell 解析一行指令時，會先在目前行程開啟 `>`／`>>` 目標檔案，才啟動指令；所以 sudo 只會提權它後面的指令本身，不會提權重導向。',
        tryNext: '在真實 Linux 中若要以 root 寫檔，通常會改用管線搭配 `sudo tee`（例如 `echo ... | sudo tee 檔案`）。',
      };
    }
  }

  // 3. 流程控制漏寫 fi / done
  const missingCloser = missingBlockCloser(input, stderr);
  if (missingCloser && (/語法錯誤|沒有對應的|缺少|unexpected end of file|未預期/i.test(stderr) || ctx.exitCode === 2)) {
    return {
      title: `流程控制區塊少了結尾關鍵字 ${missingCloser}`,
      why: `這段 Bash 語法開了條件或迴圈區塊，卻在結尾漏寫對應的 \`${missingCloser}\`，導致 Shell 一直等待區塊結束。`,
      concept: 'Bash 不用大括號 `{ }` 包住流程區塊，而是用成對關鍵字收尾：`if` 配 `fi`、`for`／`while`／`until` 配 `done`。',
      tryNext: `確認結尾有補上 \`${missingCloser}\`，並且前面有換行或分號 \`;\` 隔開。`,
    };
  }

  // 4. 引號沒關閉或括號／關鍵字不對稱
  const unclosedQuote = hasUnclosedQuote(input);
  if (unclosedQuote || /沒有對應的|引號|語法錯誤|unterminated|unclosed quote/i.test(stderr)) {
    return {
      title: '引號或語法沒有成對閉合',
      why: unclosedQuote
        ? `你開了一個 ${unclosedQuote === "'" ? '單引號' : '雙引號'}（\`${unclosedQuote}\`）卻沒有寫上結尾引號，Shell 無法判斷這段文字在哪裡結束。`
        : 'Shell 在解析這行指令時發現引號、括號或流程控制關鍵字沒有成對收尾。',
      concept: '在 Shell 中，單引號 `\'...\'` 會把內容完全當作純字面（不展開 `$變數`），雙引號 `"..."` 則保留空白同時允許 `$變數` 與 `$(...)` 展開；兩者都必須成對出現。',
      tryNext: '檢查單引號 \' \'、雙引號 " " 與括號是否成雙成對，以及關鍵字前後是否留有空白或分號。',
    };
  }

  // 5. Bash 變數等號兩邊多了空格（含 VAR = val 與 VAR= val）
  if (
    /^[A-Za-z_][A-Za-z0-9_]*\s+=\s*/.test(input) ||
    /^[A-Za-z_][A-Za-z0-9_]*=\s+\S/.test(input) ||
    /等號兩邊|兩邊不能有空格/.test(stderr)
  ) {
    return {
      title: '設定變數時「=」兩邊不能留空白',
      why: '在 Bash 裡只要等號前後出現空白，Shell 就會把前面的名稱當成「要執行的指令」去尋找，而不是變數賦值。',
      concept: 'Shell 以空白字元切分每個詞彙（token）；只有緊連著寫的 `NAME=value` 才會被語法分析器辨識為變數賦值。',
      tryNext: '把等號前後的空白都去掉（例如 `變數=值`）；如果值裡面本身有空白，再用雙引號包住值。',
    };
  }

  // 6. [ ] 條件測試少了空白（開頭或結尾）
  if (
    /(^|[\s;])\[[^\s\[]/.test(input) ||
    /[^\s\]]\](\s|;|$)/.test(input) ||
    /\[ 的後面要空一格|缺少 \]/.test(stderr)
  ) {
    return {
      title: '條件方括號 [ ] 內側必須留空白',
      why: '你把 `[` 或 `]` 跟裡面的條件黏在一起寫了，Shell 把整串字當成一個不存在的指令或參數名稱。',
      concept: '在 Bash 裡 `[` 其實是一支獨立指令（等同於 `test`），而 `]` 是它要求的最後一個參數，所以 `[` 後面與 `]` 前面都必須用空白隔開。',
      tryNext: '確認 `[` 後面與 `]` 前面各留一格空白（例如 `[ -f 檔名 ]`），並可用 `tldr if` 複習條件寫法。',
    };
  }

  // 7. 變數未定義／空值展開／未加引號導致分詞錯誤
  const expandedVars = extractExpandedVars(input);
  const explicitUnset = /變數沒有設定|set -u|unbound variable|重新導向的目標不明確|變數是空的/i.test(stderr);
  const missingEnvVars = ctx.env
    ? expandedVars.filter((v) => {
        if (Object.prototype.hasOwnProperty.call(ctx.env!, v.name)) {
          return ctx.env![v.name] === '';
        }
        return !IMPLICIT_VARS.has(v.name);
      })
    : [];
  const unquotedArgErr =
    expandedVars.some((v) => !v.quoted) &&
    /too many arguments|unary operator expected|binary operator expected|參數過多|需要運算元|缺少運算元|右邊少了東西/i.test(stderr);

  if (explicitUnset || missingEnvVars.length > 0 || unquotedArgErr) {
    if (unquotedArgErr && !explicitUnset && missingEnvVars.length === 0) {
      return {
        title: '變數未加雙引號導致參數拆散或遺失',
        why: '沒有用雙引號包住的 `$變數` 在展開後，若內容含有空白會被拆成多個參數，若為空字串則會整格消失，讓條件判斷出錯。',
        concept: 'Shell 在展開未加引號的 `$VAR` 後會接著做詞彙切分（word splitting）；加上雙引號 `"$VAR"` 可保留空白並確保它永遠佔有一個參數位置。',
        tryNext: '把 `$變數` 改成 `"$變數"`，並可用 `echo "$變數"` 先確認裡面的實際內容。',
      };
    }
    const sampleName = missingEnvVars[0]?.name ?? expandedVars[0]?.name;
    const varLabel = sampleName ? `\`$${sampleName}\`` : '該變數';
    return {
      title: '變數尚未定義或展開為空字串',
      why: `你用到的 ${varLabel} 目前沒有設定（或值為空），Shell 展開後變成空字串，導致指令缺少參數、找不到路徑或觸發 \`set -u\` 保護。`,
      concept: 'Shell 會在執行指令前先把 `$VAR` 替換成變數值；未定義的變數預設會靜默展開成空字串，且單引號 `\'$VAR\'` 不會展開、雙引號 `"$VAR"` 才會展開。',
      tryNext: '先用 `echo "$變數名"` 或 `env` 檢查變數有沒有設定、名稱大小寫是否一致，再確認是否漏了賦值或 `export`。',
    };
  }

  // 8. Windows 指令誤用
  if (WINDOWS_ALIASES[lower]) {
    const unixEq = WINDOWS_ALIASES[lower];
    return {
      title: `「${cmd}」是 Windows 指令`,
      why: `指令王國採用 UNIX／Linux 語法，這裡沒有 Windows 命令提示字元的 \`${cmd}\` 指令。`,
      concept: 'Windows CMD 與 UNIX／Linux Shell 屬於不同系統家族，雖然概念對應（例如列出檔案、清畫面），但指令名稱與選項格式不同。',
      tryNext: `試著改用對應的 UNIX 咒語 \`${unixEq}\`，或用 \`tldr ${unixEq.split(' ')[0]}\` 看用法。`,
    };
  }

  // 9. Git 子指令大小寫或拼字錯誤
  if (lower === 'git' && /不是 git 指令|is not a git command/i.test(stderr)) {
    const sub = secondWord(input);
    const subLower = sub.toLowerCase();
    if (sub && sub !== subLower && GIT_SUBCOMMANDS.includes(subLower)) {
      return {
        title: 'Git 子指令要使用小寫英文字母',
        why: `你輸入了大寫的 \`${sub}\`，但 Git 與 UNIX 一樣嚴格區分大小寫，不會把大寫子指令當成合法命令。`,
        concept: 'Git 採用「主指令＋小寫子指令」的架構（如 `git status`、`git commit`），所有內建子指令都是全小寫。',
        tryNext: `改用小寫的 \`git ${subLower}\` 再試一次。`,
      };
    }
    const gitGuess = sub ? suggest(sub, GIT_SUBCOMMANDS) : null;
    return {
      title: `Git 不認得「${sub || cmd}」這個子指令`,
      why: 'Git 找不到對應的子指令名稱，通常是字母拼錯或順序打反。',
      concept: '每個 Git 操作都由 `git` 加上固定子指令名稱組成，打錯字母就無法派發到對應功能。',
      tryNext: gitGuess
        ? `你是不是想輸入 \`git ${gitGuess}\`？也可以輸入 \`git help\` 查看所有支援的 Git 子指令。`
        : '輸入 `git help` 或 `tldr git` 查看支援的 Git 子指令清單。',
    };
  }

  // 10. 一般指令大小寫錯或找不到指令（PATH 與退出碼 127）
  if (/找不到指令|command not found/i.test(stderr)) {
    if (cmd !== lower && UNIX_COMMANDS.includes(lower)) {
      return {
        title: '指令要使用小寫英文字母',
        why: `UNIX／Linux 嚴格區分大小寫，輸入大寫的 \`${cmd}\` 不會被認成小寫系統指令。`,
        concept: '在 UNIX 檔案系統與 Shell 裡，`LS` 與 `ls` 是完全不同的名稱；標準系統指令一律為小寫。',
        tryNext: `改用小寫的 \`${lower}\` 再試一次。`,
      };
    }
    const guess = suggest(cmd, UNIX_COMMANDS);
    return {
      title: `石板不認得「${cmd}」這個指令`,
      why: 'Shell 在所有內建指令與 `$PATH` 搜尋路徑中都找不到這個名稱，可能是拼字錯誤、工具未安裝，或自訂工具還沒加入 `PATH`。',
      concept: '當你輸入指令時，Shell 會依序搜尋 `$PATH` 環境變數列出的資料夾（如 `/bin`、`/usr/bin`）；若完全找不到，固定回傳退出碼 `127`（command not found）。',
      tryNext: guess
        ? `你是不是想輸入 \`${guess}\`？也可以輸入 \`help\`、\`tldr\` 或檢查 \`echo $PATH\`。`
        : '輸入 `help` 看看所有可用指令，或用 `tldr` 翻閱常用咒語小抄。',
    };
  }

  // 11. 權限不足（Permission denied / 唯讀目錄 / /root / .sh +x）
  if (/Permission denied|權限不足|Operation not permitted|無法開啟鎖定檔/i.test(stderr)) {
    if (/\/root\b|chown|apt/.test(input) || /國王王璽|加上 sudo/.test(stderr)) {
      return {
        title: '需要系統最高權限（sudo）',
        why: '這個操作存取了最高管理者 `root` 的專屬區域（如 `/root`），或涉及變更擁有者／安裝系統套件，普通學徒身分無法直接執行。',
        concept: 'Linux 採最小權限原則：`/root` 預設權限為 `700`（`drwx------`），只有 `root`（UID 0）能進出；`chmod` 改的是檔案權限位元，而 `sudo` 則是暫時借用最高管理者身分執行單一指令。',
        tryNext: '思考是否需要在指令前加上 `sudo` 提權（小技巧：`sudo !!` 會把上一條指令借 root 權限重唸一次），或輸入 `tldr sudo` 複習用法。',
      };
    }
    if (/\.sh\b|不能執行/.test(input + stderr)) {
      return {
        title: '卷軸還沒有執行權限（x）',
        why: '新建的 `.sh` 腳本預設只有讀寫權限（`rw-`），少了執行權限（`x`），所以系統拒絕直接用 `./` 啟動它。',
        concept: 'Linux 不靠副檔名決定能不能執行，而是看權限位元裡的 `x`（execute）；只有加上 `x`，核心才會允許直接執行該檔案。',
        tryNext: '先用 `ls -l` 檢查權限欄，再用 `chmod` 補上執行權限（`tldr chmod`）。',
      };
    }
    if (/無法在這個資料夾建立檔案|cannot touch|無法建立/i.test(stderr)) {
      return {
        title: '目標資料夾目前是唯讀狀態（缺少 w 權限）',
        why: '雖然你想新建檔案，但上層資料夾沒有開放寫入權限（`w`），因此系統禁止在裡面新增或刪除項目。',
        concept: '在 Linux 裡，新增、刪除或更名檔案改變的是「目錄內容清單」，所以需要的是上層資料夾的寫入（`w`）與進入（`x`）權限，而不只是檔案本身。',
        tryNext: '先用 `ls -ld` 或 `ls -l` 檢查資料夾權限，再視情況用 `chmod` 開放寫入權限或換到可寫目錄。',
      };
    }
    return {
      title: '檔案權限不足（Permission denied）',
      why: '目前使用者的身分對這個檔案或資料夾缺少對應的讀取（`r`）、寫入（`w`）或執行／進入（`x`）權限，被系統擋下。',
      concept: 'Linux 把每個檔案的權限分成「擁有者（owner）／群組（group）／其他人（others）」三組，每組各控管 `r`（讀）、`w`（寫）、`x`（執行檔案或進入目錄）；用 `ls -l` 觀察，`chmod` 改權限位元，`sudo` 則是臨時切換成最高權限。',
      tryNext: '先用 `ls -l` 看看權限欄少了 `r`、`w` 還是 `x`，再決定要用 `chmod` 調整權限或以 `sudo` 執行。',
    };
  }

  // 12. 符號連結失效（Dangling Symlink）
  if (/符號連結|symlink|dangling|斷裂|Too many levels of symbolic links/i.test(stderr)) {
    return {
      title: '符號連結（Symbolic Link）指向失效或循環',
      why: '這道符號連結指向的原始目標不存在、已被搬走，或是連結彼此互指形成循環，導致無法讀取。',
      concept: '符號連結只存了一段「目標路徑文字」，並不會複製檔案內容；一旦本尊被刪除或改名，連結就會變成斷裂連結（dangling symlink）。',
      tryNext: '用 `ls -l` 看看箭頭 `->` 指向哪裡，確認該目標路徑是否真的存在。',
    };
  }

  // 13. 檔案或資料夾不存在
  if (/沒有這個檔案或資料夾|找不到這個檔案|找不到壓縮檔|No such file or directory/i.test(stderr)) {
    const isAbs = isAbsoluteTarget(input);
    const hasHiddenHint = (ctx.knownPaths ?? []).some((p) => p.split('/').pop()?.startsWith('.'));
    return {
      title: '找不到指定的檔案或路徑',
      why: isAbs
        ? `你給的是以 \`/\` 開頭的絕對路徑，系統從根目錄 \`/\` 往下找卻找不到目標，可能是路徑拼錯、大小寫不同，或指向了失效的符號連結。`
        : `你給的是相對路徑，系統從你目前所在的 \`${ctx.cwd}\` 往下找卻找不到目標，可能是檔名拼錯、大小寫不同，或目前位置不對。`,
      concept: 'Linux 路徑嚴格區分大小寫：`/` 開頭是從根目錄算起的「絕對路徑」，否則都是從目前位置（`pwd`）算起的「相對路徑」；點開頭（`.`）的隱藏檔預設不會出現在 `ls` 裡。',
      tryNext: hasHiddenHint
        ? '先用 `pwd` 確認位置，再用 `ls` 或 `ls -a`（連點開頭的隱藏檔一起看）確認確切名稱，打字時也可按 Tab 自動補完。'
        : '先用 `pwd` 確認目前所在資料夾，再用 `ls` 確認裡面的確切檔名（注意大小寫）。',
    };
  }

  // 14. 資料夾與檔案類型混用
  if (/是資料夾|Is a directory/i.test(stderr) && /^(cat|rm|cp|head|tail|grep|edit)\b/.test(input)) {
    const needR = /^(rm|cp|grep)\b/.test(input);
    return {
      title: '目標是一個資料夾，不是一般檔案',
      why: needR
        ? `\`${cmd}\` 預設只處理單一檔案，直接對資料夾施放會被拒絕，必須加上遞迴選項才能連同裡面內容一起處理。`
        : `\`${cmd}\` 是用來讀寫純文字檔案內容的，不能直接把整個資料夾當成檔案來讀。`,
      concept: '在 UNIX 裡，一般檔案存的是位元組內容，資料夾則是存放子項目清單的容器；要對整棵資料夾樹操作通常要明確加上遞迴旗標 `-r`。',
      tryNext: needR ? `輸入 \`tldr ${cmd}\` 看看遞迴選項（\`-r\`）怎麼加。` : '想看資料夾裡有哪些項目請用 `ls`，想走進去請用 `cd`。',
    };
  }

  if (/不是資料夾|Not a directory/i.test(stderr)) {
    const isCd = lower === 'cd';
    return {
      title: isCd ? 'cd 只能走進資料夾，不能走進檔案' : '路徑裡把一般檔案當成資料夾穿過了',
      why: isCd
        ? '你對一份檔案施放了 `cd`，但目前工作目錄只能切換到資料夾，不能停在一般檔案上。'
        : '路徑中間有一層其實是一般檔案（或結尾多打了 `/`），沒辦法再往下展開子路徑。',
      concept: '`cd` 改變的是目前行程的工作目錄（working directory），目標必須是目錄節點；讀取檔案內容要改用 `cat`、`head` 或 `tail`。',
      tryNext: '用 `ls` 確認目標是資料夾（結尾有 `/`）還是一般檔案；要看檔案內容請用 `cat`。',
    };
  }

  // 15. Git 核心概念錯誤
  if (lower === 'git') {
    if (/不是 Git 儲存庫|not a git repository/i.test(stderr)) {
      return {
        title: '這裡還沒有啟用 Git 儲存庫',
        why: '從目前資料夾一路往上層找都找不到 `.git` 隱藏目錄，所以 Git 無法讀取或寫入版本歷史。',
        concept: 'Git 把所有提交歷史、分支與設定都存在專案根目錄的 `.git` 隱藏資料夾裡；只要不在含有 `.git` 的目錄樹下，大多數 Git 指令都無法執行。',
        tryNext: '先用 `pwd` 確認是不是還沒 `cd` 到正確的專案資料夾，或思考是否需要先用 `git init` 初始化。',
      };
    }
    if (/detached HEAD|分離 HEAD|分離頭指標|游離 HEAD|HEAD detached/i.test(stderr)) {
      return {
        title: '目前處於游離 HEAD（detached HEAD）狀態',
        why: '`HEAD` 現在直接指在某一筆歷史提交上，並不屬於任何分支；如果在這裡直接提交，切回其他分支後新提交很容易變成孤兒。',
        concept: '平時 `HEAD` 會指向一個分支名稱（例如 `main`），提交時分支會跟著往前移動；直接 checkout 到特定 commit 雜湊碼時，`HEAD` 就會脫離分支進入 detached HEAD。',
        tryNext: '先用 `git status` 或 `git branch` 確認位置，決定要 `git switch` 回既有分支，還是開一條新分支保存改動。',
      };
    }
    if (/衝突|CONFLICT|<<<<<<<|正在合併|正在重定基底/i.test(stderr)) {
      return {
        title: '發生合併衝突（Merge Conflict），尚未解決',
        why: '兩條分支改到了同一份檔案的相同段落，Git 無法替你決定該保留哪一邊，因此暫停並寫入衝突標記。',
        concept: '發生衝突時，Git 會在檔案裡插入 `<<<<<<<`（目前分支）、`=======`（分隔線）、`>>>>>>>`（另一分支）標記；必須手動整理乾淨並 `git add` 標記為已解決，才能繼續完成合併。',
        tryNext: '用 `git status` 看衝突檔名、`cat` 檢查衝突標記、改乾淨後 `git add` 再繼續提交或 `--continue`。',
      };
    }
    if (/尚未加入|未追蹤|untracked|not staged for commit|忘了.*git add/i.test(stderr)) {
      return {
        title: '修改還沒放進暫存區（忘了 git add）',
        why: '你雖然已經改了工作區的檔案，但還沒用 `git add` 放進暫存區，所以 `git commit` 看不到這次改動。',
        concept: 'Git 採用三層模型：工作區（Working Directory）→ 暫存區（Staging Area，由 `git add` 放入）→ 歷史紀錄（Repository，由 `git commit` 封存）；這讓你每次都能精準挑選要提交的改動。',
        tryNext: '先用 `git status` 看哪些檔案還沒暫存，再用 `git add` 放進暫存區後重新 `git commit`。',
      };
    }
    if (/沒有可提交|暫存區是空的|沒有任何變更|沒有要提交|nothing to commit/i.test(stderr)) {
      return {
        title: '暫存區裡沒有可提交的變更',
        why: '`git commit` 只會封存已經放進暫存區的改動；目前暫存區是空的，可能是還沒改檔案，或是改完忘了先 `git add`。',
        concept: 'Git 把「編輯檔案」和「決定這次要提交什麼」分成工作區 → 暫存區（`git add`）→ 歷史紀錄（`git commit`）三步，避免把未完成的修改誤存進歷史。',
        tryNext: '先執行 `git status` 確認工作區與暫存區狀態，把要封存的檔案 `git add` 後再 `git commit`。',
      };
    }
    if (/會被切換動作蓋掉|還沒提交的修改|overwritten by checkout/i.test(stderr)) {
      return {
        title: '工作區有尚未封存的修改',
        why: '直接切換分支或合併會覆蓋你目前改到一半的檔案，所以 Git 主動擋下這個動作保護你的進度。',
        concept: '切換分支會把工作區檔案換成目標分支的快照；若有未提交的本地修改與目標分支衝突，必須先封存或暫存起來。',
        tryNext: '先用 `git status` 看看改了什麼：可以選擇 `git commit` 存檔，或用 `git stash` 暫時收進行囊。',
      };
    }
    if (/不認得的參考|不認得的提交|不是有效的|unknown revision|pathspec|did not match/i.test(stderr)) {
      return {
        title: '找不到這個分支名稱或提交代碼',
        why: '你指定的分支、標籤或 commit 雜湊碼在目前儲存庫裡不存在，可能是拼錯字或還沒建立。',
        concept: 'Git 的分支與標籤都是指向某個 commit 的參考指標（ref），名稱同樣區分大小寫。',
        tryNext: '用 `git branch` 看分支清單、`git log --oneline` 或 `git reflog` 確認正確名稱與代碼。',
      };
    }
  }

  // 16. 管線 `|` 後面接了不吃標準輸入（stdin）的指令
  const badPipeCmd = findNonStdinPipeTarget(input);
  if (badPipeCmd) {
    return {
      title: `管線「|」後方的 ${badPipeCmd} 不會讀取標準輸入`,
      why: `你把前一道指令的輸出用 \`|\` 接給 \`${badPipeCmd}\`，但 \`${badPipeCmd}\` 只看命令列參數、不讀標準輸入，所以資料沒傳進去或直接報缺參數。`,
      concept: '管線 `|` 會把左邊的標準輸出（`stdout`）接到右邊的標準輸入（`stdin`）；只有像 `grep`、`wc`、`sort`、`sed`、`awk`、`jq` 這類過濾器會讀 `stdin`，檔案操作指令要靠 `xargs` 把資料轉成參數。',
      tryNext: '想把前面印出的結果轉成參數交給下一個指令，可以改用 `xargs`（`tldr xargs`），或分成兩行執行。',
    };
  }

  // 17. 重新導向格式錯誤（> 覆蓋 vs >> 附加）
  if (hasOutputRedir(input) && /重新導向|redirect|檔名|目標/i.test(stderr)) {
    return {
      title: '重新導向格式或目標檔名不完整',
      why: '輸出重導向符號（`>` 或 `>>`）後面缺少有效的目標檔名，Shell 不知道要把輸出寫到哪裡。',
      concept: '`>` 會清空並覆寫整個目標檔案，`>>` 則是保留舊內容並附加在檔案末尾；兩者後面都必須接上一個明確的檔案路徑。',
      tryNext: '確認 `>` 或 `>>` 右邊有寫上目標檔名，並依需求選擇覆蓋（`>`）或追加（`>>`）。',
    };
  }

  // 18. 不支援或拼錯選項旗標（短選項 vs 長選項）
  if (/不支援的選項|invalid option|unrecognized option/i.test(stderr)) {
    return {
      title: '使用了不支援的參數選項',
      why: `\`${cmd}\` 不認得你傳入的選項旗標，可能是字母拼錯、大小寫不對，或少打／多打了連字號 \`-\`。`,
      concept: 'UNIX 指令常見兩種選項：單連字號短選項（如 `-a`、`-l`，通常可合併成 `-la`）與雙連字號長選項（如 `--all`）；用錯格式會被參數解析器拒絕。',
      tryNext: `輸入 \`tldr ${cmd}\` 或 \`man ${cmd}\` 查看支援的選項格式。`,
    };
  }

  // 19. YAML 格式驗證失敗
  if (/YAML 驗證失敗/.test(stderr)) {
    return {
      title: 'YAML 縮排或格式還沒完全對齊',
      why: '這份 YAML 設定檔含有不合法的縮排、Tab 字元或冒號格式，導致解析器無法辨識階層結構。',
      concept: 'YAML 靠「純空白縮排」表達巢狀階層：禁止使用 Tab、鍵名冒號後必須空一格，同一層的鍵值與清單項目必須對齊相同空白數。',
      tryNext: '對照上方標出的行號逐行檢查縮排與冒號空白，修改後再驗證一次。',
    };
  }

  // 20. 離線 curl 錯誤（逾時 28、連線被拒 7、503 暫時故障、無法解析 6）
  if (lower === 'curl') {
    if (/Operation timed out|curl: \(28\)/i.test(stderr)) {
      return {
        title: 'curl 請求超過逾時上限（退出碼 28）',
        why: '目標端點的回應時間超過了你用 `-m`／`--max-time` 設定的秒數上限，所以 `curl` 主動中斷連線。',
        concept: '網路呼叫加上逾時（timeout）可避免程式無限卡住；`curl` 逾時固定回傳退出碼 `28`，可加 `-v` 觀察延遲或適度調高 `-m` 秒數。',
        tryNext: '改用較大的 `-m` 秒數重試，或加 `-v` 觀察模擬延遲拆解。',
      };
    }
    if (/Connection refused|curl: \(7\)/i.test(stderr)) {
      return {
        title: '本機埠號沒有服務在監聽（Connection refused）',
        why: '目標主機與埠號拒絕連線，代表目前沒有容器或服務正在監聽這個埠號。',
        concept: '退出碼 `7` 表示 TCP 連線被目標端直接拒絕，常見原因是服務還沒啟動、已停止，或 `-p 主機埠:容器埠` 映射錯埠號。',
        tryNext: '先用 `docker ps` 檢查容器是否在執行以及 `PORTS` 映射是否正確。',
      };
    }
    if (/503 Service Unavailable|curl: \(22\)/i.test(stderr)) {
      return {
        title: '伺服器暫時無法提供服務（HTTP 503）',
        why: '遠端端點回傳了暫時性的 `503` 錯誤，單次請求失敗。',
        concept: 'HTTP `5xx`（特別是 `503`）多半是暫時性過載或重啟中；搭配 `curl --retry <次數>` 可在短暫故障時自動重試恢復。',
        tryNext: '試著加上 `--retry 2`（或更多次）讓 `curl` 自動重試。',
      };
    }
    if (/無法連線/.test(stderr)) {
      return {
        title: '連不到這個網址（純離線模式）',
        why: '找不到對應的虛擬法塔端點，可能是主機名稱、協定或路徑拼錯。',
        concept: '這個遊戲運行在純離線沙盒環境，不會發送真實外部網路請求，只回應王國內部預先註冊的端點與本機模擬 Docker 容器。',
        tryNext: '檢查網址拼字、協定與路徑是否和劇情提示一致。',
      };
    }
  }

  // 21. 缺少必要參數
  if (/少了指令|要給|請提供|請指定|用法：|missing.*operand/i.test(stderr)) {
    return {
      title: '指令缺少必要參數或格式不完整',
      why: `\`${cmd}\` 還缺少必要的對象參數（例如目標檔案、搜尋關鍵字或來源與目的地），因此無法執行。`,
      concept: '大部分 UNIX 指令遵循「`指令 [選項] 參數…`」結構，缺少必要位置參數時會立刻結束並印出用法提示。',
      tryNext: `輸入 \`tldr ${cmd}\` 查看最常用的精簡範例。`,
    };
  }

  return null;
}

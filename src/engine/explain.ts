/** 指令失敗時的「為什麼錯？」錯誤分析引擎：只解釋原因與排查方向，不直接吐出過關解答。 */
import { UNIX_COMMANDS, WINDOWS_ALIASES, suggest } from './docs';

export interface ExplainInput {
  input: string;
  stderr: string;
  exitCode: number;
  cwd: string;
  levelId?: string;
  knownPaths?: string[];
}

export interface ErrorExplanation {
  title: string;
  why: string;
  tryNext?: string;
}

function firstWord(input: string): string {
  return input.trim().split(/\s+/)[0] ?? '';
}

export function explainError(ctx: ExplainInput): ErrorExplanation | null {
  const input = ctx.input.trim();
  const stderr = ctx.stderr.trim();
  if (!input || (ctx.exitCode === 0 && !stderr)) return null;

  const cmd = firstWord(input);
  const lower = cmd.toLowerCase();

  // 1. 引號沒關閉或括號／關鍵字不對稱
  if (/沒有對應的|引號|語法錯誤/.test(stderr)) {
    return {
      title: '語法或引號沒有配對好',
      why: 'Shell 在解析這行指令時發現括號、引號或流程控制關鍵字（例如 if/fi、for/done）沒有成對收尾。',
      tryNext: '檢查單引號 \' \'、雙引號 " " 是否成雙成對，以及關鍵字前後是否留有空白或分號。',
    };
  }

  // 2. Bash 變數等號兩邊多了空格
  if (/^[A-Za-z_][A-Za-z0-9_]*\s+=\s*/.test(input) || /等號兩邊|兩邊不能有空格/.test(stderr)) {
    return {
      title: '設定變數時「=」兩邊不能留空白',
      why: '在 Bash 裡只要有空白，Shell 就會把第一個字當成「指令名稱」而不是變數賦值。',
      tryNext: '把等號前後的空白都去掉（例如 變數=值）；如果值裡面有空白，再用引號包起來。',
    };
  }

  // 3. [ ] 條件測試少了空白
  if (/^\s*\[[^\s\[]/.test(input) || /\[ 的後面要空一格|缺少 \]/.test(stderr)) {
    return {
      title: '條件方括號 [ ] 內側必須留空白',
      why: '在 Bash 裡 [ 其實是一個獨立指令，如果和條件黏在一起，Shell 會找不到這個指令。',
      tryNext: '確認 [ 後面與 ] 前面都有一格空白，並用 tldr if 查看條件寫法。',
    };
  }

  // 4. Windows 指令誤用
  if (WINDOWS_ALIASES[lower]) {
    const unixEq = WINDOWS_ALIASES[lower];
    return {
      title: `「${cmd}」是 Windows 指令`,
      why: `指令王國採用 UNIX／Linux 語法，這裡沒有 Windows 的 ${cmd} 指令。`,
      tryNext: `試著改用對應的 UNIX 咒語 ${unixEq}，或用 tldr ${unixEq.split(' ')[0]} 看用法。`,
    };
  }

  // 5. 指令打錯字或大小寫問題
  if (/找不到指令|不是 git 指令/.test(stderr)) {
    if (cmd !== lower && UNIX_COMMANDS.includes(lower)) {
      return {
        title: '指令要使用小寫英文字母',
        why: 'UNIX／Linux 嚴格區分大小寫，大寫指令名稱不會被認成系統咒語。',
        tryNext: `改用小寫的 ${lower} 再試一次。`,
      };
    }
    const guess = suggest(cmd, UNIX_COMMANDS);
    return {
      title: `石板不認得「${cmd}」這個指令`,
      why: '可能是拼字漏字、順序打反，或是這個工具還沒安裝／不在 PATH 路徑裡。',
      tryNext: guess
        ? `你是不是想輸入 ${guess}？也可以輸入 help 或 tldr 查看支援的指令。`
        : '輸入 help 看看所有可用指令，或用 tldr 翻閱常用咒語小抄。',
    };
  }

  // 6. 權限不足（含 sudo、/root、chmod +r/+x）或王國重要文物保護
  if (/王國的重要文物|王國的重要地點|那可是整個家目錄/.test(stderr)) {
    return {
      title: '這個檔案或地點受到王國保護',
      why: '關卡預設的劇情卷軸與地點資料夾不能隨意刪除、搬走或覆寫，以免破壞冒險場景；但你自己新建的檔案或資料夾可以自由操作。',
      tryNext: '先看看左側 STEP 1 劇情與 STEP 2 冒險筆記，確認真正需要操作的目標；如果想自由練習 rm／rm -r，可以切換到「自由沙盒練習」。',
    };
  }
  if (/Permission denied|權限不足|Operation not permitted|無法開啟鎖定檔/.test(stderr)) {
    if (/\/root\b|chown|apt/.test(input) || /國王王璽|加上 sudo/.test(stderr)) {
      return {
        title: '需要系統最高權限（sudo）',
        why: '這個操作涉及系統核心目錄（如 /root）、變更擁有者或安裝系統套件，普通學徒身分無法直接執行。',
        tryNext: '思考看看是否該在指令前借用王璽（sudo），或輸入 tldr sudo 複習用法。',
      };
    }
    if (/\.sh\b|不能執行/.test(input + stderr)) {
      return {
        title: '卷軸還沒有執行權限（x）',
        why: '新建的 .sh 腳本預設只有讀寫權限（rw-），必須加上執行權限才能直接用 ./ 啟動。',
        tryNext: '先用 ls -l 檢查權限欄，再用 chmod 補上執行權限（tldr chmod）。',
      };
    }
    return {
      title: '檔案權限不足（Permission denied）',
      why: '這個檔案或資料夾目前的讀寫權限被封印了，目前身分無法直接存取。',
      tryNext: '先用 ls -l 看看權限是少了 r、w 還是 x，再用 chmod 解封。',
    };
  }

  // 7. 檔案或資料夾不存在
  if (/沒有這個檔案或資料夾|找不到這個檔案|找不到壓縮檔/.test(stderr)) {
    const hasHiddenHint = (ctx.knownPaths ?? []).some((p) => p.startsWith('.'));
    return {
      title: '找不到指定的檔案或路徑',
      why: '可能是檔名拼錯、大小寫不同，或是你目前所在的資料夾不對（相對路徑是從目前位置開始找）。',
      tryNext: hasHiddenHint
        ? '先用 pwd 確認位置，再用 ls 或 ls -a（連隱藏檔一起看）確認正確名稱。'
        : '先用 pwd 確認目前所在資料夾，再用 ls 確認裡面的確切檔名。',
    };
  }

  // 8. 資料夾與檔案類型混用
  if (/是資料夾/.test(stderr) && /^(cat|rm|cp|head|tail|grep|edit)\b/.test(input)) {
    const needR = /^(rm|cp|grep)\b/.test(input);
    return {
      title: '目標是一個資料夾，不是一般檔案',
      why: needR
        ? `${cmd} 預設只處理單一檔案，如果要處理整個資料夾必須加上遞迴選項。`
        : `${cmd} 用來讀寫檔案內容，不能直接對資料夾使用。`,
      tryNext: needR ? `輸入 tldr ${cmd} 看看遞迴選項（-r）怎麼加。` : '想看資料夾裡有什麼請用 ls，想走進去請用 cd。',
    };
  }

  if (/不是資料夾/.test(stderr)) {
    return {
      title: '路徑裡把檔案當成資料夾了',
      why: '只能 cd 進資料夾，或把檔案搬進已存在的資料夾裡，無法穿過一般檔案。',
      tryNext: '用 ls 確認目標是資料夾（結尾有 /）還是一般檔案；要看檔案內容請用 cat。',
    };
  }

  // 9. Git 常見錯誤
  if (lower === 'git') {
    if (/不是 Git 儲存庫/.test(stderr)) {
      return {
        title: '這裡還沒有啟用 Git 時之書',
        why: '目前所在資料夾（與上層目錄）沒有 .git 儲存庫，Git 指令無法運作。',
        tryNext: '確認是不是還沒 cd 到正確的專案資料夾，或需要先用 git init 初始化。',
      };
    }
    if (/衝突|CONFLICT|正在合併|正在重定基底/.test(stderr)) {
      return {
        title: '有尚未解決的時間線衝突',
        why: '兩個分支改了同一份檔案的相同位置，Git 需要你先手動決定保留內容，才能繼續下一步。',
        tryNext: '用 git status 看衝突檔名、cat 檢查衝突標記、改乾淨後 git add 再繼續提交或 continue。',
      };
    }
    if (/沒有可提交|暫存區是空的|沒有任何變更|沒有要提交/.test(stderr)) {
      return {
        title: '暫存區裡還沒有要封存的改動',
        why: 'git commit 只會封存已經放進暫存區的修改；修改檔案後必須先 git add。',
        tryNext: '先執行 git status 確認檔案狀態，把要存的檔案放進暫存區再 commit。',
      };
    }
    if (/會被切換動作蓋掉|還沒提交的修改/.test(stderr)) {
      return {
        title: '工作區有尚未封存的修改',
        why: '直接切換分支或合併可能會覆蓋你改到一半的內容，所以 Git 先幫你擋下來。',
        tryNext: '先用 git status 看看改了什麼：可以選擇 commit 存檔，或用 git stash 暫時收進行囊。',
      };
    }
    if (/不認得的參考|不認得的提交|不是有效的/.test(stderr)) {
      return {
        title: '找不到這個分支名稱或提交代碼',
        why: '指定的分支還沒建立，或 commit 雜湊碼拼錯了。',
        tryNext: '用 git branch 看分支清單、git log --oneline 或 git reflog 確認正確代碼。',
      };
    }
  }

  // 10. 不支援或拼錯選項旗標
  if (/不支援的選項/.test(stderr)) {
    return {
      title: '使用了不支援的參數選項',
      why: '這個選項旗標可能拼錯，或不屬於這個指令支援的參數。',
      tryNext: `輸入 tldr ${cmd} 或 man ${cmd} 查看正確的選項用法。`,
    };
  }

  // 11. YAML 格式驗證失敗
  if (/YAML 驗證失敗/.test(stderr)) {
    return {
      title: 'YAML 縮排或格式還沒完全對齊',
      why: 'YAML 非常嚴格：禁止使用 Tab、冒號後必須空一格、同層鍵值與清單項目必須使用相同空白格數。',
      tryNext: '對照上方標出的行號逐行檢查縮排與冒號空白，修改後再驗證一次。',
    };
  }

  // 12. 離線 curl 網址錯誤
  if (lower === 'curl' && /無法連線/.test(stderr)) {
    return {
      title: '連不到這個網址（純離線模式）',
      why: '遊戲執行在純離線環境，只開放王國內部的虛擬法塔端點，不會連到外部網路。',
      tryNext: '檢查網址是否拼錯，確認主機名稱與路徑是否和劇情提示一致。',
    };
  }

  // 13. 管線、重新導向或參數不足
  if (/重新導向|少了指令|要給|請提供|請指定|用法：/.test(stderr)) {
    return {
      title: '指令缺少必要參數或格式不完整',
      why: '這道咒語需要指定目標檔案、關鍵字或來源／目的地才能執行。',
      tryNext: `輸入 tldr ${cmd} 查看最常用的精簡範例。`,
    };
  }

  return null;
}

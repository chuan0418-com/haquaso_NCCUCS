/** 錯誤分析引擎 explainError（深度技術解析＋concept 原理）與防暴雷過濾單元測試。 */
import { describe, expect, it } from 'vitest';
import { explainError } from '../src/engine/explain';
import { sanitizeTryNext } from '../src/ui/why';
import { levelById } from '../src/game/levels';

const HOME = '/home/apprentice';

describe('explainError 錯誤分析引擎', () => {
  it('指令成功、空白輸入或無法辨識的錯誤回傳 null', () => {
    expect(explainError({ input: 'ls', stderr: '', exitCode: 0, cwd: HOME })).toBeNull();
    expect(explainError({ input: '   ', stderr: '', exitCode: 1, cwd: HOME })).toBeNull();
    expect(explainError({ input: 'custom_op', stderr: '完全未知的隨機錯誤訊息 XYZ', exitCode: 1, cwd: HOME })).toBeNull();
  });

  it('辨識大寫指令、拼字錯誤（PATH 與退出碼 127）與 Windows 指令', () => {
    const upper = explainError({ input: 'LS', stderr: 'bash: 找不到指令：LS', exitCode: 127, cwd: HOME });
    expect(upper?.title).toContain('小寫');
    expect(upper?.concept).toContain('ls');

    const typo = explainError({ input: 'sl', stderr: 'bash: 找不到指令：sl', exitCode: 127, cwd: HOME });
    expect(typo?.title).toContain('不認得');
    expect(typo?.tryNext).toContain('ls');
    expect(typo?.concept).toContain('PATH');
    expect(typo?.concept).toContain('127');

    const gitTypo = explainError({ input: 'gti status', stderr: 'bash: command not found: gti', exitCode: 127, cwd: HOME });
    expect(gitTypo?.tryNext).toContain('git');

    const win = explainError({ input: 'dir', stderr: 'bash: dir：這是 Windows 的指令', exitCode: 127, cwd: HOME });
    expect(win?.title).toContain('Windows');
    expect(win?.tryNext).toContain('ls');
    expect(win?.concept).toBeTruthy();
  });

  it('辨識變數未定義、空值展開（含 env 檢查、set -u、單雙引號原理）與未加引號分詞錯誤', () => {
    const undefByEnv = explainError({
      input: 'cat $TARGET',
      stderr: 'cat: 要告訴我看哪個檔案',
      exitCode: 1,
      cwd: HOME,
      env: { USER: 'apprentice' },
    });
    expect(undefByEnv?.title).toContain('變數');
    expect(undefByEnv?.why).toContain('$TARGET');
    expect(undefByEnv?.concept).toContain('單引號');
    expect(undefByEnv?.concept).toContain('雙引號');
    expect(undefByEnv?.tryNext).toContain('echo');
    expect(undefByEnv?.tryNext).toContain('env');

    const emptyByEnv = explainError({
      input: 'cd $DEST',
      stderr: 'cd: 沒有這個檔案或資料夾',
      exitCode: 1,
      cwd: HOME,
      env: { DEST: '' },
    });
    expect(emptyByEnv?.title).toContain('空字串');

    const setU = explainError({
      input: 'echo $UNSET_VAR',
      stderr: 'bash: UNSET_VAR：變數沒有設定（set -u）',
      exitCode: 1,
      cwd: HOME,
    });
    expect(setU?.title).toContain('變數');
    expect(setU?.concept).toContain('空字串');

    const unquotedSplit = explainError({
      input: '[ $NAME = hero ]',
      stderr: 'bash: [: too many arguments',
      exitCode: 2,
      cwd: HOME,
      env: { NAME: 'star mage' },
    });
    expect(unquotedSplit?.title).toContain('雙引號');
    expect(unquotedSplit?.concept).toContain('切分');
    expect(unquotedSplit?.tryNext).toContain('"$變數"');
  });

  it('辨識 Bash 等號空白、[ ] 少空白、引號未閉合與 fi/done 漏寫', () => {
    const eq = explainError({
      input: 'HERO = 法師',
      stderr: 'bash: HERO：找不到指令。設定變數時，= 的兩邊不能有空格',
      exitCode: 127,
      cwd: '/opt/staracademy',
    });
    expect(eq?.title).toContain('=');
    expect(eq?.concept).toContain('空白');

    const eqRight = explainError({
      input: 'HERO= 法師',
      stderr: 'bash: 找不到指令：法師',
      exitCode: 127,
      cwd: '/opt/staracademy',
    });
    expect(eqRight?.title).toContain('=');

    const br = explainError({
      input: 'if [-f a.txt]; then echo ok; fi',
      stderr: 'bash: [-f：找不到指令。[ 的後面要空一格',
      exitCode: 127,
      cwd: '/opt/staracademy',
    });
    expect(br?.title).toContain('[ ]');
    expect(br?.concept).toContain('test');

    const brRight = explainError({
      input: '[ -f a.txt]',
      stderr: 'bash: [: 缺少 ]',
      exitCode: 2,
      cwd: '/opt/staracademy',
    });
    expect(brRight?.title).toContain('[ ]');

    const quote = explainError({
      input: 'echo "hello',
      stderr: 'bash: 雙引號沒有對應的結尾',
      exitCode: 2,
      cwd: HOME,
    });
    expect(quote?.title).toContain('引號');
    expect(quote?.concept).toContain('單引號');
    expect(quote?.concept).toContain('雙引號');

    const noFi = explainError({
      input: 'if [ -f a.txt ]; then echo ok',
      stderr: 'bash: 語法錯誤：缺少 fi',
      exitCode: 2,
      cwd: '/opt/staracademy',
    });
    expect(noFi?.title).toContain('fi');
    expect(noFi?.concept).toContain('done');
  });

  it('辨識權限不足（rwx／擁有者／群組／其他人、chmod vs sudo、唯讀目錄、/root、sudo cd 與 sudo 重導向）', () => {
    const perm = explainError({
      input: 'cat sealed.txt',
      stderr: 'cat: sealed.txt：Permission denied',
      exitCode: 1,
      cwd: HOME,
    });
    expect(perm?.title).toContain('權限');
    expect(perm?.concept).toContain('擁有者');
    expect(perm?.concept).toContain('chmod');
    expect(perm?.concept).toContain('sudo');
    expect(perm?.tryNext).toContain('chmod');

    const roDir = explainError({
      input: 'touch dir/new.txt',
      stderr: "touch: 無法建立 'dir/new.txt'：Permission denied（權限不足）",
      exitCode: 1,
      cwd: HOME,
    });
    expect(roDir?.title).toContain('唯讀');
    expect(roDir?.concept).toContain('上層資料夾');

    const sudoRoot = explainError({
      input: 'cat /root/royal_edict.txt',
      stderr: 'cat: /root/royal_edict.txt：Permission denied',
      exitCode: 1,
      cwd: HOME,
    });
    expect(sudoRoot?.title).toContain('sudo');
    expect(sudoRoot?.concept).toContain('700');

    const execSh = explainError({
      input: './run.sh',
      stderr: 'bash: ./run.sh：Permission denied（不能執行）',
      exitCode: 126,
      cwd: HOME,
    });
    expect(execSh?.title).toContain('執行權限');
    expect(execSh?.concept).toContain('x');

    const sudoCd = explainError({
      input: 'sudo cd /root',
      stderr: 'sudo: cd: command not found（cd 是 shell 內建指令，不能用 sudo 執行）',
      exitCode: 1,
      cwd: HOME,
    });
    expect(sudoCd?.title).toContain('內建指令');
    expect(sudoCd?.concept).toContain('子行程');

    const sudoRedir = explainError({
      input: 'sudo echo hi > /root/x.txt',
      stderr: 'bash: /root/x.txt：Permission denied（權限不足，無法在這個資料夾建立檔案）',
      exitCode: 1,
      cwd: HOME,
    });
    expect(sudoRedir?.title).toContain('重導向');
    expect(sudoRedir?.why).toContain('外層');
    expect(sudoRedir?.tryNext).toContain('sudo tee');
  });

  it('辨識路徑不存在（相對／絕對路徑、隱藏檔）、符號連結失效與資料夾／檔案類型誤用', () => {
    const missRel = explainError({
      input: 'cat nope.txt',
      stderr: 'cat: nope.txt：沒有這個檔案或資料夾',
      exitCode: 1,
      cwd: HOME,
      knownPaths: ['.moon_seal.txt'],
    });
    expect(missRel?.title).toContain('找不到');
    expect(missRel?.why).toContain('相對路徑');
    expect(missRel?.concept).toContain('絕對路徑');
    expect(missRel?.tryNext).toContain('ls -a');
    expect(missRel?.tryNext).not.toContain('.moon_seal.txt');

    const missAbs = explainError({
      input: 'cat /etc/nope.conf',
      stderr: 'cat: /etc/nope.conf：No such file or directory',
      exitCode: 1,
      cwd: HOME,
    });
    expect(missAbs?.why).toContain('絕對路徑');

    const badLink = explainError({
      input: 'cat broken_link',
      stderr: 'cat: broken_link：符號連結指向的目標已斷裂',
      exitCode: 1,
      cwd: HOME,
    });
    expect(badLink?.title).toContain('符號連結');
    expect(badLink?.concept).toContain('斷裂');

    const dirRm = explainError({
      input: 'rm old_dir',
      stderr: "rm: 無法刪除 'old_dir'：是資料夾（要刪整個資料夾請加 -r）",
      exitCode: 1,
      cwd: HOME,
    });
    expect(dirRm?.tryNext).toContain('-r');
    expect(dirRm?.concept).toContain('-r');

    const catDir = explainError({
      input: 'cat village',
      stderr: 'cat: village：是資料夾',
      exitCode: 1,
      cwd: HOME,
    });
    expect(catDir?.title).toContain('資料夾');

    const cdFile = explainError({
      input: 'cd note.txt',
      stderr: 'cd: note.txt：不是資料夾（想看內容請用 cat）',
      exitCode: 1,
      cwd: HOME,
    });
    expect(cdFile?.title).toContain('cd');
    expect(cdFile?.concept).toContain('working directory');
  });

  it('辨識選項格式錯誤、缺少參數、管線不吃 stdin 與重導向格式錯誤', () => {
    const badOpt = explainError({
      input: 'ls --unknown',
      stderr: "ls: 不支援的選項 '--unknown'",
      exitCode: 2,
      cwd: HOME,
    });
    expect(badOpt?.title).toContain('選項');
    expect(badOpt?.concept).toContain('--all');

    const badPipe = explainError({
      input: 'echo village | cd',
      stderr: 'cd: 要給資料夾',
      exitCode: 1,
      cwd: HOME,
    });
    expect(badPipe?.title).toContain('管線');
    expect(badPipe?.concept).toContain('stdin');
    expect(badPipe?.tryNext).toContain('xargs');

    const badRedir = explainError({
      input: 'echo hi >',
      stderr: 'bash: 重新導向後面要給檔名',
      exitCode: 2,
      cwd: HOME,
    });
    expect(badRedir?.title).toContain('重新導向');
    expect(badRedir?.concept).toContain('>>');

    const missingArg = explainError({
      input: 'grep',
      stderr: 'grep: 要給關鍵字',
      exitCode: 2,
      cwd: HOME,
    });
    expect(missingArg?.title).toContain('參數');
    expect(missingArg?.concept).toBeTruthy();
  });

  it('辨識 Git 核心概念錯誤（非 repo、三層模型／忘記 git add、衝突標記、detached HEAD、子指令拼錯）', () => {
    const notGit = explainError({
      input: 'git status',
      stderr: 'fatal: 這裡不是 Git 儲存庫',
      exitCode: 128,
      cwd: '/srv/whitetower',
    });
    expect(notGit?.title).toContain('Git');
    expect(notGit?.concept).toContain('.git');

    const forgotAdd = explainError({
      input: 'git commit -m "hi"',
      stderr: '工作區有尚未加入暫存區的檔案，請先 git add',
      exitCode: 1,
      cwd: '/srv/whitetower/chronicle',
    });
    expect(forgotAdd?.title).toContain('git add');
    expect(forgotAdd?.concept).toContain('三層模型');

    const emptyCommit = explainError({
      input: 'git commit -m "hi"',
      stderr: '沒有可提交的變更（暫存區是空的）',
      exitCode: 1,
      cwd: '/srv/whitetower/chronicle',
    });
    expect(emptyCommit?.tryNext).toContain('git status');
    expect(emptyCommit?.concept).toContain('暫存區');

    const conflict = explainError({
      input: 'git merge feat',
      stderr: 'CONFLICT (content): Merge conflict in gate.txt',
      exitCode: 1,
      cwd: '/srv/whitetower/chronicle',
    });
    expect(conflict?.title).toContain('衝突');
    expect(conflict?.concept).toContain('<<<<<<<');

    const detached = explainError({
      input: 'git commit -m "fix"',
      stderr: 'You are in detached HEAD state',
      exitCode: 1,
      cwd: '/srv/whitetower/chronicle',
    });
    expect(detached?.title).toContain('detached HEAD');
    expect(detached?.concept).toContain('HEAD');

    const subTypo = explainError({
      input: 'git stauts',
      stderr: "git: 'stauts' 不是 git 指令",
      exitCode: 1,
      cwd: '/srv/whitetower/chronicle',
    });
    expect(subTypo?.tryNext).toContain('git status');
  });

  it('保留關卡保護攔截、YAML 驗證失敗與離線 curl 提示', () => {
    const prot = explainError({
      input: 'rm royal_notice.txt',
      stderr: 'rm: royal_notice.txt 是王國的重要文物，消散術對它無效',
      exitCode: 1,
      cwd: HOME,
    });
    expect(prot?.title).toContain('保護');
    expect(prot?.concept).toContain('沙盒');

    const yaml = explainError({
      input: 'check_yaml ritual.yml',
      stderr: 'YAML 驗證失敗（共有 2 處格式問題）',
      exitCode: 1,
      cwd: '/opt/staracademy/spire',
    });
    expect(yaml?.title).toContain('YAML');
    expect(yaml?.concept).toContain('Tab');

    const curl = explainError({
      input: 'curl https://example.com',
      stderr: "curl: (6) 無法連線至 'https://example.com'",
      exitCode: 6,
      cwd: HOME,
    });
    expect(curl?.title).toContain('離線');
    expect(curl?.concept).toContain('沙盒');
  });

  it('sanitizeTryNext 會過濾包含關卡完整指令解答的建議', () => {
    const lv = levelById('unix-1-1')!;
    expect(sanitizeTryNext('你可以先輸入 ls 看看', lv)).toBe('你可以先輸入 ls 看看');
    expect(sanitizeTryNext('直接打 cd village 進去吧', lv)).toBeUndefined();
  });
});

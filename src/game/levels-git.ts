/** Git 路線：白塔城堡・時之書（開啟時之書 → 平行時間線與衝突 → 時光補救術 → 時光編織大師）。 */
import { currentBranch, headId, treeOf } from '../engine/git';
import { isIgnored, parseIgnore } from '../engine/ignore';
import { join } from '../engine/path';
import { runLine } from '../engine/shell';
import type { World } from '../engine/types';
import { anyCommitHas, commitCount, ev, evSeq, gitOk, headFile, readNamed, repo } from './checks';
import type { CheckState, Level } from './levels';
import { WHITE_TOWER, shellandiaWorld } from './world';

const CHRONICLE = join(WHITE_TOWER, 'chronicle');

const EDICT_V1 = '雪蘭迪亞法典第一條：凡施放消散術者，須先確認目標名稱。\n';
const ROSTER = '值班名單：布蘭、艾琳、巴爾多\n';
const FESTIVAL = '星光祭典流程：19:00 點燈、20:00 煙火咒語表演\n';
const DOODLE = '下午茶點心草稿：蜂蜜鬆餅？還是蘋果派？\n';

function chronicleWorld(extra: Record<string, string | null> = {}): World {
  return shellandiaWorld(
    {
      'chronicle/edict.txt': EDICT_V1,
      'chronicle/roster.txt': ROSTER,
      ...extra,
    },
    CHRONICLE,
    WHITE_TOWER,
  );
}

type Step = string | ((w: World) => void);

function scripted(steps: Step[]): World {
  const w = chronicleWorld();
  for (const s of steps) {
    if (typeof s === 'string') {
      const r = runLine(w, s);
      if (!r.ok) throw new Error(`關卡初始化失敗：${s}\n${r.lines.map((l) => l.text).join('\n')}`);
    } else s(w);
  }
  return w;
}

const put = (rel: string, content: string) => (w: World) => w.fs.write(join(CHRONICLE, rel), content);

/** 指定分支最新提交裡某個檔案的內容（不必先切到該分支）。 */
function branchFile(s: CheckState, branch: string, name: string): string | undefined {
  const g = repo(s);
  if (!g) return undefined;
  const id = g.branches[branch];
  if (!id) return undefined;
  const tree = treeOf(g, id);
  const p = Object.keys(tree).find((k) => k === name || k.endsWith('/' + name));
  return p === undefined ? undefined : tree[p];
}

const FIRST: Step[] = ['git init', 'git add edict.txt', 'git commit -m "封存第一條法典"'];
const SECOND: Step[] = [...FIRST, 'echo "第二條：每日黎明清掃晨露營地。" >> edict.txt', 'git add edict.txt', 'git commit -m "新增晨露營地清掃條文"'];

const LANTERN_OLD = '城牆燈火：夜間全亮\n';
const LANTERN_NEW = '城牆燈火：午夜後改為節能微光\n';
const THIRD: Step[] = [...SECOND, put('lantern_rule.txt', LANTERN_OLD), 'git add lantern_rule.txt', 'git commit -m "封存城牆燈火條文"'];


export const GIT_LEVELS: Level[] = [
  {
    id: 'git-1-1',
    stage: 'git-1',
    title: '封存第一個時刻',
    scene: 'whitetower',
    story: [
      { who: 'baldo', text: '歡迎來到白塔城堡！我是首席史官巴爾多。看看桌上這些草稿——`spellbook_v1.txt`、`spellbook_final.txt`、`spellbook_final_really.txt`……改壞了根本找不到哪一份才對！' },
      { who: 'cursor', text: '這就是為什麼白塔要用**時之書（Git）**！只要用 `git init` 開啟時之書，以後同一個檔案每次改完，蓋上火漆印就能存成一個「時刻」，永遠不怕改壞！' },
      { who: 'baldo', text: '封存分成兩步：先把要保存的卷軸擺上封存台（`git add`），再正式封存並寫下紀錄（`git commit -m "說明"`）。開始你的第一頁歷史吧！' },
    ],
    objectives: [
      { text: '用 `git init` 在史料桌開啟一本新的時之書', check: (s) => repo(s) !== null },
      { text: '用 `git status` 翻閱現況，看看哪些卷軸還沒被追蹤', check: (s) => ev(s, 'git', (e) => e.sub === 'status' && e.ok) },
      { text: '用 `git add edict.txt` 把王國法典擺上封存台', check: (s) => ev(s, 'git', (e) => e.sub === 'add' && e.ok) },
      { text: '用 `git commit -m "封存第一條法典"` 蓋下第一個時間火漆印', check: (s) => commitCount(s) >= 1 && headFile(s, 'edict.txt') !== undefined },
    ],
    hints: [
      '輸入 git init，這會在目前資料夾建立隱藏的 .git 時之書核心。',
      '輸入 git status，看看目前有哪些未追蹤的卷軸。',
      '輸入 git add edict.txt，把王國法典放到封存台（暫存區）。',
      '輸入 git commit -m "封存第一條法典"，-m 後面寫下這個版本的紀錄說明。',
    ],
    setup: () => chronicleWorld(),
    fog: true,
    reveal: [WHITE_TOWER, CHRONICLE],
    par: 4,
    learned: ['git init', 'git status', 'git add', 'git commit'],
    outro: '看右邊的分支圖！第一個光點亮起來了——這就是你的第一次 `commit`（封存時刻）。以後再也不用存一堆 `final_v2_final` 檔名啦！',
    solution: ['git init', 'git status', 'git add edict.txt', 'git commit -m "封存第一條法典"'],
    quick: ['git init', 'git status', 'git add edict.txt', 'git commit -m "封存第一條法典"'],
  },
  {
    id: 'git-1-2',
    stage: 'git-1',
    title: '改寫法典與比對差異',
    scene: 'whitetower',
    story: [
      { who: 'king', text: '巴爾多、見習生，替朕在法典裡加一條新規定：「每日黎明清掃晨露營地」。' },
      { who: 'cursor', text: '改完檔案後先別急著封存！用**比對差異 `git diff`** 看一眼紅紅綠綠的變動，就像寄信前先檢查有沒有寫錯字。' },
      { who: 'baldo', text: '封存完成後，再用**翻閱史冊 `git log --oneline`** 欣賞一下你親手寫下的兩頁歷史吧！' },
    ],
    objectives: [
      {
        text: '用 `echo "第二條：每日黎明清掃晨露營地。" >> edict.txt` 在法典末尾續寫新條文（用兩個 `>>` 才不會蓋掉第一條）',
        check: (s) => {
          const c = s.world.fs.read(join(CHRONICLE, 'edict.txt')) ?? '';
          return c.includes('第一條') && c.includes('晨露營地');
        },
        live: true,
      },
      {
        text: '用 `git diff` 比對剛剛新增了哪一行',
        check: (s) => evSeq(s, (e) => e.type === 'write' && e.path.endsWith('/edict.txt'), gitOk('diff')),
      },
      {
        text: '用 `git add edict.txt` 和 `git commit -m "新增晨露營地清掃條文"` 封存第二個時刻',
        check: (s) => commitCount(s) >= 2 && !!headFile(s, 'edict.txt')?.includes('晨露營地') && !!headFile(s, 'edict.txt')?.includes('第一條'),
        live: true,
      },
      {
        text: '用 `git log --oneline` 翻閱簡潔版史冊',
        check: (s) => evSeq(s, gitOk('commit'), gitOk('log')),
      },
    ],
    hints: [
      '輸入 echo "第二條：每日黎明清掃晨露營地。" >> edict.txt。如果不小心只打了一個 > 蓋掉第一條，用 git restore edict.txt 就能救回來！',
      '輸入 git diff，綠色 + 開頭的就是剛新增的那一行。',
      '依序輸入 git add edict.txt 與 git commit -m "新增晨露營地清掃條文"。',
      '最後輸入 git log --oneline 看看你的兩頁歷史紀錄。',
    ],
    setup: () => scripted(FIRST),
    fog: true,
    reveal: [WHITE_TOWER, CHRONICLE],
    par: 5,
    learned: ['>>', 'git diff', 'git log'],
    outro: '這就是最經典的日常節奏：**改檔 → `git diff` 檢查 → `git add` 挑進來 → `git commit` 封存**！右邊的分支圖也長出第二顆時間節點囉。',
    solution: [
      'echo "第二條：每日黎明清掃晨露營地。" >> edict.txt',
      'git diff',
      'git add edict.txt',
      'git commit -m "新增晨露營地清掃條文"',
      'git log --oneline',
    ],
    quick: [
      'echo "第二條：每日黎明清掃晨露營地。" >> edict.txt',
      'git diff',
      'git add edict.txt',
      'git commit -m "新增晨露營地清掃條文"',
      'git log --oneline',
    ],
  },
  {
    id: 'git-1-3',
    stage: 'git-1',
    title: '挑選要封存的卷軸',
    scene: 'whitetower',
    story: [
      { who: 'baldo', text: '見習生，桌上同時多了兩份新文件：`festival_plan.txt`（星光祭計畫，已經定案）和 `rough_doodle.txt`（我隨手塗鴉的下午茶清單，還沒寫好）。' },
      { who: 'cursor', text: '很多人剛學 Git 時會好奇：為什麼一定要先 `git add` 再 `git commit`，不能合在一起嗎？' },
      { who: 'baldo', text: '因為**封存台（暫存區）**讓你能精準挑選！這回我們只把定案的 `festival_plan.txt` 封存起來，把還沒寫完的塗鴉留在工作桌上。' },
    ],
    objectives: [
      { text: '用 `git status` 確認桌上有哪兩份未追蹤的卷軸', check: (s) => ev(s, 'git', (e) => e.sub === 'status' && e.ok) },
      { text: '只把 `festival_plan.txt` 放上封存台（`git add festival_plan.txt`）', check: (s) => ev(s, 'git', (e) => e.sub === 'add' && e.ok) },
      {
        text: '用 `git commit -m "封存星光祭典流程"` 只封存定案計畫（`rough_doodle.txt` 不能被封存且仍留在桌上）',
        check: (s) =>
          headFile(s, 'festival_plan.txt') !== undefined &&
          !anyCommitHas(s, 'rough_doodle.txt') &&
          s.world.fs.isFile(join(CHRONICLE, 'rough_doodle.txt')),
        live: true,
      },
      {
        text: '封存後再用 `git status` 確認 `rough_doodle.txt` 依然安全留在桌上',
        check: (s) => evSeq(s, gitOk('commit'), gitOk('status')),
      },
    ],
    hints: [
      '先輸入 git status 看看兩份未追蹤的新卷軸。',
      '輸入 git add festival_plan.txt（不要用 git add .，否則會把塗鴉也加進去；如果不小心加了，可用 git restore --staged rough_doodle.txt 移出來）。',
      '輸入 git commit -m "封存星光祭典流程"。',
      '最後再輸入一次 git status 確認 rough_doodle.txt 還在未追蹤清單裡。',
    ],
    stuckHint: (s) =>
      anyCommitHas(s, 'rough_doodle.txt')
        ? '你已經把下午茶塗鴉 rough_doodle.txt 封存進時之書了！請按「重新開始」，只對 festival_plan.txt 執行 git add 和 git commit。'
        : null,
    setup: () => scripted([...SECOND, put('festival_plan.txt', FESTIVAL), put('rough_doodle.txt', DOODLE)]),
    fog: true,
    reveal: [WHITE_TOWER, CHRONICLE],
    par: 4,
    learned: ['git status', 'git add', 'git commit'],
    outro: '這就是暫存區的優雅之處！一次只封存「同一件相關的改動」，史冊才會乾淨好讀——以後要找問題或回溯時，你會感謝現在細心的自己！',
    solution: ['git status', 'git add festival_plan.txt', 'git commit -m "封存星光祭典流程"', 'git status'],
    quick: ['git status', 'git add festival_plan.txt', 'git commit -m "封存星光祭典流程"', 'git status'],
  },
  {
    id: 'git-1-4',
    stage: 'git-1',
    title: '王室密鑰絕不能寫進時之書',
    scene: 'whitetower',
    story: [
      { who: 'king', text: '差點忘了提醒！朕把國王寶庫的通關密鑰放在隱藏袋 `.env` 裡，就在史料桌上——那個**絕對不能**封存進時之書，不然王國公開史冊一印出來，全大陸都看光光了！' },
      { who: 'cursor', text: '這招超重要！先用真視術 `ls -a` 確認隱藏的 `.env` 在哪，再寫一張**隱匿清單 `.gitignore`**，把 `.env` 填進去，時之書就會自動對它視而不見！' },
      { who: 'baldo', text: '設好隱匿清單後，請把 `.gitignore` 和今天的新公告 `guild_log.txt` 一起安全封存吧！' },
    ],
    objectives: [
      { text: '用 `ls -a` 找出藏在桌上的隱藏檔 `.env`', check: (s) => ev(s, 'ls', (e) => e.all && e.path === CHRONICLE) },
      {
        text: '用 `echo ".env" > .gitignore` 建立隱匿清單',
        check: (s) => isIgnored(parseIgnore(s.world.fs.read(join(CHRONICLE, '.gitignore')) ?? ''), '.env'),
      },
      {
        text: '用 `git status` 確認 `.env` 已經從未追蹤清單消失',
        check: (s) => evSeq(s, (e) => e.type === 'write' && e.path.endsWith('/.gitignore'), gitOk('status')),
      },
      {
        text: '把 `.gitignore` 與 `guild_log.txt` 封存進時之書（`.env` 不能出現在任何 commit 裡）',
        check: (s) => headFile(s, '.gitignore') !== undefined && headFile(s, 'guild_log.txt') !== undefined && !anyCommitHas(s, '.env'),
        live: true,
      },
    ],
    hints: [
      '輸入 ls -a，-a 會連點開頭的隱藏檔 .env 一起列出來。',
      '輸入 echo ".env" > .gitignore 建立隱匿清單。',
      '輸入 git status 確認 .env 已經不在未追蹤清單裡了。',
      '輸入 git add .gitignore guild_log.txt，再輸入 git commit -m "加入隱匿清單與王國公告"。',
    ],
    stuckHint: (s) =>
      anyCommitHas(s, '.env')
        ? '你已經不小心把 .env 封存進時之書裡了！密鑰一旦提交就會留在歷史紀錄中，請按「重新開始」，先建立 .gitignore 再 git add 和 git commit。'
        : null,
    setup: () =>
      scripted([
        ...SECOND,
        put('.env', '# 遊戲模擬用假密鑰，切勿提交真實金鑰\nROYAL_VAULT_KEY=demo-shellandia-0000\n'),
        put('guild_log.txt', '今日王國和平無事，霧語森林通行正常。\n'),
      ]),
    fog: true,
    reveal: [WHITE_TOWER, CHRONICLE],
    par: 5,
    learned: ['ls -a', '.gitignore', 'git add'],
    outro: '`.gitignore` 是每個公開專案必備的「隱匿清單」：密鑰、密碼、`node_modules` 都要放進去。記住：密鑰一旦提交進歷史，之後刪檔也還看得到——第 3 章會教你怎麼搶救！',
    solution: ['ls -a', 'echo ".env" > .gitignore', 'git status', 'git add .gitignore guild_log.txt', 'git commit -m "加入隱匿清單與王國公告"'],
    quick: ['ls -a', 'echo ".env" > .gitignore', 'git status', 'git add .', 'git commit -m "加入隱匿清單與王國公告"'],
  },
  {
    id: 'git-2-1',
    stage: 'git-2',
    title: '開啟平行時間線',
    scene: 'whitetower',
    story: [
      { who: 'baldo', text: '學院想在王國法典裡測試一條「夜間燈火減半」的實驗條文，但還沒確定會不會讓霧氣變濃——絕對不能直接改在正式主線 `main` 上！' },
      { who: 'cursor', text: '這正是時之書最強大的能力：**開啟平行時間線（Branch 分支）**！用 `git switch -c feat-lantern`（或傳統寫法 `git checkout -b feat-lantern`），就能從現在這刻分出一條全新時間線！' },
      { who: 'baldo', text: '在平行時間線裡怎麼實驗、怎麼封存，都不會弄亂 `main` 主史冊。去試試看，順便盯著右邊的分支圖變化喔！' },
    ],
    objectives: [
      { text: '用 `git branch` 確認目前只有 `main` 一條時間線', check: (s) => ev(s, 'git', (e) => e.sub === 'branch' && e.ok) },
      { text: '用 `git switch -c feat-lantern` 開啟平行時間線 `feat-lantern`', check: (s) => !!repo(s)?.branches['feat-lantern'] },
      { text: '在 `feat-lantern` 上把 `lantern_rule.txt` 改成節能微光並封存', check: (s) => !!branchFile(s, 'feat-lantern', 'lantern_rule.txt')?.includes('節能微光') },
      {
        text: '用 `git switch main` 切回主線，再用 `cat lantern_rule.txt` 確認主線仍是「夜間全亮」',
        check: (s) => {
          const g = repo(s);
          return !!g && currentBranch(g) === 'main' && !!headFile(s, 'lantern_rule.txt')?.includes('夜間全亮') && evSeq(s, gitOk('switch', (a) => a.includes('main')), readNamed('lantern_rule.txt'));
        },
        live: true,
      },
    ],
    hints: [
      '先輸入 git branch，看看目前站在哪一條時間線上（前面有 * 號）。',
      '輸入 git switch -c feat-lantern，建立並立刻切換到新的平行時間線。',
      '用 echo "城牆燈火：午夜後改為節能微光" > lantern_rule.txt 改寫條文，再 git add 與 git commit。',
      '輸入 git switch main 切回主線，再 cat lantern_rule.txt，你會發現主線完全沒被動到。',
    ],
    setup: () => scripted(THIRD),
    fog: true,
    reveal: [WHITE_TOWER, CHRONICLE],
    par: 7,
    learned: ['git branch', 'git switch -c', 'git switch'],
    outro: '在 `feat-lantern` 改好的新點子，切回 `main` 竟然瞬間恢復原狀——以後做新功能或實驗，一律先開一條分支就對了！',
    solution: ['git branch', 'git switch -c feat-lantern', 'echo "城牆燈火：午夜後改為節能微光" > lantern_rule.txt', 'git add lantern_rule.txt', 'git commit -m "測試夜間節能燈火"', 'git switch main', 'cat lantern_rule.txt'],
    quick: ['git branch', 'git switch -c feat-lantern', 'echo "城牆燈火：午夜後改為節能微光" > lantern_rule.txt', 'git add .', 'git commit -m "測試夜間節能燈火"', 'git switch main', 'cat lantern_rule.txt'],
  },
  {
    id: 'git-2-2',
    stage: 'git-2',
    title: '時間線融合',
    scene: 'whitetower',
    story: [
      { who: 'bran', text: '回報史官！衛兵們昨晚試用 `feat-lantern` 的節能燈火法典，霧氣沒變濃還省了一半星油，國王批准正式併回 `main` 主線！' },
      { who: 'cursor', text: '把別條時間線的成果拉回現在站著的線，就要施放**時間線融合 `git merge`**！口訣：**先站到要「接收」的那條線（`main`），再唸 `git merge 來源分支`**！' },
      { who: 'baldo', text: '融合完成後，順手用 `git branch -d feat-lantern` 把功成身退的支線收好，史料桌才會保持清爽！' },
    ],
    objectives: [
      { text: '用 `git branch` 確認自己正站在 `main` 主線上', check: (s) => ev(s, 'git', (e) => e.sub === 'branch' && e.ok) && (() => { const g = repo(s); return !!g && currentBranch(g) === 'main'; })() },
      { text: '用 `git merge feat-lantern` 將節能燈火時間線融合進 `main`', check: (s) => ev(s, 'git', (e) => e.sub === 'merge' && e.ok) },
      { text: '用 `cat lantern_rule.txt` 確認主線已更新成節能微光', check: (s) => !!headFile(s, 'lantern_rule.txt')?.includes('節能微光'), live: true },
      { text: '用 `git branch -d feat-lantern` 刪除已融合完畢的舊分支', check: (s) => !!repo(s) && repo(s)!.branches['feat-lantern'] === undefined },
    ],
    hints: [
      '輸入 git branch，確認 * 號在 main 前面。',
      '輸入 git merge feat-lantern，把支線成果併進來（這次會是快轉合併）。',
      '輸入 cat lantern_rule.txt，看看主線的條文已經變成節能微光。',
      '輸入 git branch -d feat-lantern，收掉已經沒用的舊支線。',
    ],
    setup: () => scripted([...THIRD, 'git switch -c feat-lantern', put('lantern_rule.txt', LANTERN_NEW), 'git add lantern_rule.txt', 'git commit -m "測試夜間節能燈火"', 'git switch main']),
    fog: true,
    reveal: [WHITE_TOWER, CHRONICLE],
    par: 4,
    learned: ['git merge', 'git branch -d'],
    outro: '分支圖上 `main` 指標順滑地往前一跳就接上去了（這叫 Fast-Forward 快轉合併）。那萬一兩條時間線同時改了同一行怎麼辦？下一關馬上遇得到！',
    solution: ['git branch', 'git merge feat-lantern', 'cat lantern_rule.txt', 'git branch -d feat-lantern'],
    quick: ['git branch', 'git merge feat-lantern', 'cat lantern_rule.txt', 'git branch -d feat-lantern'],
  },
  {
    id: 'git-2-3',
    stage: 'git-2',
    title: '親手化解時間線衝突',
    scene: 'whitetower',
    story: [
      { who: 'baldo', text: '大事不好！主線 `main` 和支線 `feat-festival` 竟然**同時修改了 `banner.txt` 的同一行**——一邊寫「星光祭 19:00 開場」，一邊寫「星光祭 20:00 開場（附煙火）」！' },
      { who: 'cursor', text: '這時候執行 `git merge` 會跳出 **`CONFLICT`（時間線衝突）**！別怕，衝突不是壞掉了，只是時之書很有禮貌地問你：「這兩句打架了，請你決定最後要留哪一句？」' },
      { who: 'cursor', text: '用 `cat banner.txt` 會看到 `<<<<<<< HEAD`、`=======`、`>>>>>>> feat-festival` 三條標記線。把標記清掉、寫入最終定案，再 `git add` 跟 `git commit` 就化解囉！' },
    ],
    objectives: [
      { text: '用 `git merge feat-festival` 嘗試融合，觸發時間線衝突', check: (s) => ev(s, 'git', (e) => e.sub === 'merge' && e.args.some((a) => a.includes('feat-festival'))) },
      { text: '用 `cat banner.txt` 觀察衝突標記（`<<<<<<<`、`=======`、`>>>>>>>`）', check: (s) => evSeq(s, (e) => e.type === 'git' && e.sub === 'merge', readNamed('banner.txt')) },
      {
        text: '把最終協調版寫回 `banner.txt`（含 `19:30` 與 `煙火`，且不留任何衝突標記），再 `git add` 與 `git commit` 完成合併',
        check: (s) => {
          const c = headFile(s, 'banner.txt') ?? '';
          const g = repo(s);
          const id = g && headId(g);
          return c.includes('19:30') && c.includes('煙火') && !c.includes('<<<<<<<') && !c.includes('>>>>>>>') && !!g && !!id && g.commits[id].parents.length > 1;
        },
        live: true,
      },
    ],
    hints: [
      '先輸入 git merge feat-festival，讓衝突發生，這是正常的。',
      '輸入 cat banner.txt，看看時之書插進去的三條衝突標記。',
      '用 echo "星光祭 19:30 開場（附煙火）" > banner.txt 寫入最終定案，標記就全被蓋掉了。',
      '最後輸入 git add banner.txt 與 git commit -m "解決星光祭開場時間衝突"，完成三方合併。',
    ],
    setup: () =>
      scripted([
        ...THIRD,
        put('banner.txt', '星光祭 19:00 開場\n'),
        'git add banner.txt',
        'git commit -m "封存星光祭開場時間"',
        'git switch -c feat-festival',
        put('banner.txt', '星光祭 20:00 開場（附煙火）\n'),
        'git add banner.txt',
        'git commit -m "調整星光祭開場時間"',
        'git switch main',
        put('banner.txt', '星光祭 19:00 開場（王國正式公告）\n'),
        'git add banner.txt',
        'git commit -m "主線更新開場公告"',
      ]),
    fog: true,
    reveal: [WHITE_TOWER, CHRONICLE],
    par: 5,
    learned: ['git merge', '衝突標記', 'git add', 'git commit'],
    outro: '太穩健了！新手最怕的 Merge Conflict 被你輕鬆拆解——記住：衝突只是請你當裁判，把標記線清乾淨、`add`、`commit`，時間線就重歸平靜！',
    solution: ['git merge feat-festival', 'cat banner.txt', 'echo "星光祭 19:30 開場（附煙火）" > banner.txt', 'git add banner.txt', 'git commit -m "解決星光祭開場時間衝突"'],
    quick: ['git merge feat-festival', 'cat banner.txt', 'echo "星光祭 19:30 開場（附煙火）" > banner.txt', 'git add .', 'git commit -m "解決星光祭開場時間衝突"'],
  },
  {
    id: 'git-2-4',
    stage: 'git-2',
    title: '把半成品收進時光行囊',
    scene: 'whitetower',
    story: [
      { who: 'bran', text: '緊急通報！你正在 `feat-new-map` 畫新地圖畫到一半（還沒寫完、不想隨便封存半成品），但 `main` 主線的城門通告寫錯字，必須立刻切回去改！' },
      { who: 'cursor', text: '工作桌上還有沒封存的半成品，硬切時間線很容易撞車！快唸**時光行囊 `git stash`**——它會把你改到一半的草稿咻一聲收進魔法行囊，讓桌面瞬間變乾淨！' },
      { who: 'cursor', text: '等你切回 `main` 修完通告並封存好，再跳回 `feat-new-map` 唸一聲 **`git stash pop`**，剛才寫到一半的草稿就原封不動拿出來繼續寫啦！' },
    ],
    objectives: [
      { text: '用 `git stash` 把 `feat-new-map` 上改到一半的 `map_draft.txt` 收進時光行囊', check: (s) => ev(s, 'git', (e) => e.sub === 'stash' && e.ok && !e.args.includes('pop')) },
      { text: '用 `git switch main` 切回主線，把 `gate_notice.txt` 修正為 `06:00 - 23:00` 並封存', check: (s) => !!branchFile(s, 'main', 'gate_notice.txt')?.includes('23:00') },
      {
        text: '用 `git switch feat-new-map` 回到開發時間線，再 `git stash pop` 取回半成品草稿',
        check: (s) => {
          const g = repo(s);
          return !!g && currentBranch(g) === 'feat-new-map' && g.stash.length === 0 && !!s.world.fs.read(join(CHRONICLE, 'map_draft.txt'))?.includes('寫到一半');
        },
        live: true,
      },
      { text: '曾執行 `git stash pop` 把草稿拿回來', check: (s) => ev(s, 'git', (e) => e.sub === 'stash' && e.ok && e.args.includes('pop')) },
    ],
    hints: [
      '先輸入 git stash，把還沒寫完的地圖草稿收進行囊，工作桌立刻變乾淨。',
      '輸入 git switch main，用 echo "城門開放時間：06:00 - 23:00" > gate_notice.txt 修正通告，再 git add 與 git commit。',
      '輸入 git switch feat-new-map 回到原本的開發時間線。',
      '最後輸入 git stash pop，把剛才的半成品草稿原封不動拿回來。',
    ],
    setup: () => {
      const w = scripted([
        ...THIRD,
        put('gate_notice.txt', '城門開放時間：06:00 - 22:00（誤植：請改為 23:00）\n'),
        'git add gate_notice.txt',
        'git commit -m "封存城門通告"',
        'git switch -c feat-new-map',
        put('map_draft.txt', '新礦坑草稿：第三層入口\n'),
        'git add map_draft.txt',
        'git commit -m "開始繪製新礦坑地圖"',
      ]);
      w.fs.write(join(CHRONICLE, 'map_draft.txt'), '新礦坑草稿：第三層入口（寫到一半……）\n');
      return w;
    },
    fog: true,
    reveal: [WHITE_TOWER, CHRONICLE],
    par: 7,
    learned: ['git stash', 'git stash pop'],
    outro: '收起草稿 → 救火 → 取回草稿無縫續寫！你已經完全駕馭平行時間線，榮登白塔「分支達人」！',
    solution: ['git stash', 'git switch main', 'echo "城門開放時間：06:00 - 23:00" > gate_notice.txt', 'git add gate_notice.txt', 'git commit -m "修正城門關閉時間"', 'git switch feat-new-map', 'git stash pop'],
    quick: ['git stash', 'git switch main', 'echo "城門開放時間：06:00 - 23:00" > gate_notice.txt', 'git add .', 'git commit -m "修正城門關閉時間"', 'git switch feat-new-map', 'git stash pop'],
  },
];

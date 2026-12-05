/** Git 路線：白塔城堡・時之書（開啟時之書 → 平行時間線與衝突 → 時光補救術 → 時光編織大師）。 */
import { currentBranch, headId, isAncestor, treeOf } from '../engine/git';
import { isIgnored, parseIgnore } from '../engine/ignore';
import { join } from '../engine/path';
import { runLine } from '../engine/shell';
import type { World } from '../engine/types';
import { anyCommitHas, commitCount, ev, evSeq, gitOk, headFile, indexFile, readNamed, repo } from './checks';
import type { CheckState, Level } from './levels';
import { WHITE_TOWER, bilingualDocument, shellandiaWorld } from './world';

const CHRONICLE = join(WHITE_TOWER, 'chronicle');

const EDICT_V1 = '雪蘭迪亞法典第一條：凡施放消散術者，須先確認目標名稱。 / Article One: Check the target name before casting the removal spell.\n';
const ROSTER = '值班名單：布蘭、艾琳、巴爾多 / Watch roster: Bran, Elin, and Baldo.\n';
const FESTIVAL = bilingualDocument('星光祭典流程：19:00 點燈、20:00 煙火咒語表演\n', 'Starlight Festival schedule: light the lanterns at 19:00 and cast the fireworks spell at 20:00.');
const DOODLE = bilingualDocument('下午茶點心草稿：蜂蜜鬆餅？還是蘋果派？\n', 'Afternoon tea doodle: honey pancakes or apple pie?');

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

const LANTERN_OLD = '城牆燈火：夜間全亮 / Wall lanterns: Keep them fully lit at night.\n';
const LANTERN_NEW = '城牆燈火：午夜後改為節能微光 / Wall lanterns: Dim them after midnight to save energy.\n';
const THIRD: Step[] = [...SECOND, put('lantern_rule.txt', LANTERN_OLD), 'git add lantern_rule.txt', 'git commit -m "封存城牆燈火條文"'];


export const GIT_LEVELS: Level[] = [
  {
    id: 'git-1-1',
    stage: 'git-1',
    title: '封存第一個時刻',
    scene: 'whitetower',
    story: [
      { who: 'baldo', text: '歡迎來到白塔城堡！我是首席史官巴爾多。瞧桌上散落的舊草稿——第一版、最終版、真正最終版……一改壞就再也找不回原本的模樣！' },
      { who: 'cursor', text: '這就是白塔需要**時之書（Git）**的原因！在史料桌上施放**開書術 `git init`**，這間書房就會誕生活頁史冊；隨時用**現況查驗 `git status`**，就能看清哪些卷軸還沒被收錄。' },
      { who: 'baldo', text: '封存一頁歷史分兩步：先用**擺台術 `git add 卷軸`** 把要保存的卷軸放到封存台，再用**封存術 `git commit -m "說明"`** 蓋下火漆印並寫明事由。' },
      { who: 'baldo', text: '開工吧！先在這張史料桌開啟時之書、翻看現況，然後把王國法典放上封存台，親手封存你的第一頁歷史！' },
    ],
    objectives: [
      { text: '用 `git init` 在史料桌開啟一本新的時之書', clue: '在史料桌開啟一本新的時之書', check: (s) => repo(s) !== null },
      { text: '用 `git status` 翻閱現況，看看哪些卷軸還沒被追蹤', clue: '翻閱史料桌目前的追蹤現況', check: (s) => ev(s, 'git', (e) => e.sub === 'status' && e.ok) },
      { text: '用 `git add edict.txt` 把王國法典擺上封存台', clue: '把王國法典擺上封存台', check: (s) => ev(s, 'git', (e) => e.sub === 'add' && e.ok) },
      { text: '用 `git commit -m "封存第一條法典"` 蓋下第一個時間火漆印', clue: '蓋下第一個時間火漆印', check: (s) => commitCount(s) >= 1 && headFile(s, 'edict.txt') !== undefined },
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
      { who: 'king', text: '巴爾多、見習生，替朕在王國法典末尾添上一條新規定：「第二條：每日黎明清掃晨露營地。」——別把第一條給蓋掉了！' },
      { who: 'cursor', text: '想在既有卷軸尾巴續寫，記得用兩個箭頭的續寫導向 `>>`。寫完先別急著封存，施放**比對差異 `git diff`** 看一眼紅綠變動，確認沒寫錯字！' },
      { who: 'baldo', text: '確認無誤後就擺上封存台並蓋下第二枚火漆印，最後用**翻閱史冊 `git log --oneline`** 欣賞一下你親手寫下的兩頁簡潔歷史吧！' },
    ],
    objectives: [
      {
        text: '用 `echo "第二條：每日黎明清掃晨露營地。" >> edict.txt` 在法典末尾續寫新條文（用兩個 `>>` 才不會蓋掉第一條）',
        clue: '在法典末尾續寫新條文',
        check: (s) => {
          const c = s.world.fs.read(join(CHRONICLE, 'edict.txt')) ?? '';
          return c.includes('第一條') && /晨露營地|dawn\s*dew/i.test(c);
        },
        live: true,
      },
      {
        text: '用 `git diff` 比對剛剛新增了哪一行',
        clue: '比對剛才新增的文字變動',
        check: (s) => evSeq(s, (e) => e.type === 'write' && e.path.endsWith('/edict.txt'), gitOk('diff')),
      },
      {
        text: '用 `git add edict.txt` 和 `git commit -m "新增晨露營地清掃條文"` 封存第二個時刻',
        clue: '把更新後的法典封存起來',
        check: (s) => commitCount(s) >= 2 && /晨露營地|dawn\s*dew/i.test(headFile(s, 'edict.txt') ?? '') && !!headFile(s, 'edict.txt')?.includes('第一條'),
        live: true,
      },
      {
        text: '用 `git log --oneline` 翻閱簡潔版史冊',
        clue: '翻閱簡潔版的王國史冊',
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
      { who: 'baldo', text: '見習生，史料桌上剛剛多了兩份新卷軸：一份是已經定案的星光祭典計畫，另一份是我隨手塗鴉的下午茶點心草稿，還沒決定要吃鬆餅還是蘋果派呢。' },
      { who: 'cursor', text: '很多人剛學時之書會好奇：為什麼一定要先擺上封存台，再正式封存，不能一次打包嗎？' },
      { who: 'baldo', text: '因為**封存台（暫存區）**讓你能精準挑選！先翻看現況認出那兩份未追蹤卷軸，只把定案的星光祭典計畫擺上台封存，把下午茶塗鴉留在桌上，封存完再確認一次它還在原地！' },
    ],
    objectives: [
      { text: '用 `git status` 確認桌上有哪兩份未追蹤的卷軸', clue: '檢視桌上兩份未追蹤的卷軸', check: (s) => ev(s, 'git', (e) => e.sub === 'status' && e.ok) },
      { text: '只把 `festival_plan.txt` 放上封存台（`git add festival_plan.txt`）', clue: '只把星光祭計畫擺上封存台', check: (s) => ev(s, 'git', (e) => e.sub === 'add' && e.ok) },
      {
        text: '用 `git commit -m "封存星光祭典流程"` 只封存定案計畫（`rough_doodle.txt` 不能被封存且仍留在桌上）',
        clue: '只封存定案計畫而不收塗鴉',
        check: (s) =>
          headFile(s, 'festival_plan.txt') !== undefined &&
          !anyCommitHas(s, 'rough_doodle.txt') &&
          s.world.fs.isFile(join(CHRONICLE, 'rough_doodle.txt')),
        live: true,
      },
      {
        text: '封存後再用 `git status` 確認 `rough_doodle.txt` 依然安全留在桌上',
        clue: '確認塗鴉依然安全留在桌上',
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
      { who: 'king', text: '差點忘了叮嚀！朕把國王寶庫的通關密鑰藏在史料桌上的隱藏袋裡——那個**絕對不能**封存進時之書，否則公開史冊一印出來，全大陸都看光了！' },
      { who: 'cursor', text: '先用真視術加上顯示隱藏檔的參數找出那個點開頭的密鑰袋！接著寫一張**隱匿清單 `.gitignore`**，把密鑰袋的名字寫進去，時之書就會自動對它視而不見！' },
      { who: 'baldo', text: '寫好隱匿清單後，先翻看現況確認密鑰袋已從未追蹤清單消失，再把隱匿清單和今天的新公告一起安全封存吧！' },
    ],
    objectives: [
      { text: '用 `ls -a` 找出藏在桌上的隱藏檔 `.env`', clue: '找出藏在桌上的隱藏密鑰袋', check: (s) => ev(s, 'ls', (e) => e.all && e.path === CHRONICLE) },
      {
        text: '用 `echo ".env" > .gitignore` 建立隱匿清單',
        clue: '寫下隱匿清單藏起密鑰袋',
        check: (s) => isIgnored(parseIgnore(s.world.fs.read(join(CHRONICLE, '.gitignore')) ?? ''), '.env'),
      },
      {
        text: '用 `git status` 確認 `.env` 已經從未追蹤清單消失',
        clue: '確認密鑰袋已不再被追蹤',
        check: (s) => evSeq(s, (e) => e.type === 'write' && e.path.endsWith('/.gitignore'), gitOk('status')),
      },
      {
        text: '把 `.gitignore` 與 `guild_log.txt` 封存進時之書（`.env` 不能出現在任何 commit 裡）',
        clue: '安全封存隱匿清單與新公告',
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
        put('guild_log.txt', bilingualDocument('今日王國和平無事，霧語森林通行正常。\n', 'The kingdom is quiet today, and the roads through Mistwood are open.')),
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
      { who: 'baldo', text: '星符學院想在王國法典試一條「夜間改為節能微光」的燈火新制，但還沒確認會不會讓霧氣變濃——絕對不能直接改在正式主線 `main` 上！' },
      { who: 'cursor', text: '這正是時之書最強大的魔法：**平行時間線（分支 Branch）**！用 **`git branch`** 可看目前有哪些時間線，用**分岔開線 `git switch -c 支線名`** 就能立刻分出一條全新時間線！' },
      { who: 'baldo', text: '先查看現有時間線，再開一條名為 `feat-lantern` 的平行支線；在支線上把城牆燈火條文改成「午夜後改為節能微光」並封存。最後切回主線讀讀同一份條文，親眼見證主線完全沒被驚動！' },
    ],
    objectives: [
      { text: '用 `git branch` 確認目前只有 `main` 一條時間線', clue: '確認目前有哪些時間線', check: (s) => ev(s, 'git', (e) => e.sub === 'branch' && e.ok) },
      { text: '用 `git switch -c feat-lantern` 開啟平行時間線 `feat-lantern`', clue: '開啟節能燈火的平行時間線', check: (s) => !!repo(s)?.branches['feat-lantern'] },
      { text: '在 `feat-lantern` 上把 `lantern_rule.txt` 改成節能微光並封存', clue: '在支線改寫燈火條文並封存', check: (s) => /節能微光|dim|low[\s-]*power|eco/i.test(branchFile(s, 'feat-lantern', 'lantern_rule.txt') ?? '') },
      {
        text: '用 `git switch main` 切回主線，再用 `cat lantern_rule.txt` 確認主線仍是「夜間全亮」',
        clue: '切回主線確認條文維持原狀',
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
      { who: 'bran', text: '回報史官！衛兵們昨晚試用了 `feat-lantern` 支線的節能燈火法典，霧氣沒變濃還省了一半星油，國王批准正式併回 `main` 主線！' },
      { who: 'cursor', text: '要把別條時間線的成果拉回現在站著的線，就要施放**時間線融合 `git merge 來源支線`**！口訣：**先站到要接收的主線上，再唸融合咒語**。' },
      { who: 'baldo', text: '先確認自己正站在主線上，把節能燈火支線融合進來，讀一遍燈火條文驗收成果；最後用 **`git branch -d 支線名`** 把功成身退的舊支線收好，史料桌才會清爽！' },
    ],
    objectives: [
      { text: '用 `git branch` 確認自己正站在 `main` 主線上', clue: '確認自己正站在主線上', check: (s) => ev(s, 'git', (e) => e.sub === 'branch' && e.ok) && (() => { const g = repo(s); return !!g && currentBranch(g) === 'main'; })() },
      { text: '用 `git merge feat-lantern` 將節能燈火時間線融合進 `main`', clue: '將節能燈火支線融合回主線', check: (s) => ev(s, 'git', (e) => e.sub === 'merge' && e.ok) },
      { text: '用 `cat lantern_rule.txt` 確認主線已更新成節能微光', clue: '確認主線已換成節能微光', check: (s) => !!headFile(s, 'lantern_rule.txt')?.includes('節能微光'), live: true },
      { text: '用 `git branch -d feat-lantern` 刪除已融合完畢的舊分支', clue: '收掉已經融合完畢的舊支線', check: (s) => !!repo(s) && repo(s)!.branches['feat-lantern'] === undefined },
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
      { who: 'baldo', text: '大事不妙！主線 `main` 和支線 `feat-festival` 竟然**同時改了星光祭旗幟卷軸的同一行**——一邊寫 19:00 開場，一邊寫 20:00 開場附煙火！' },
      { who: 'cursor', text: '這時候施放融合術會跳出 **`CONFLICT`（時間線衝突）**！別慌，衝突不是壞掉了，只是時之書禮貌地請你當裁判，決定最後要留下哪一句！' },
      { who: 'cursor', text: '先嘗試把 `feat-festival` 併回主線、再讀開旗幟卷軸看看三條衝突標記。阿爾文國王拍板折衷成「19:30 開場（附煙火）」——把標記全清掉、寫入這版定案，再擺台封存就化解啦！' },
    ],
    objectives: [
      { text: '用 `git merge feat-festival` 嘗試融合，觸發時間線衝突', clue: '嘗試融合星光祭支線引發衝突', check: (s) => ev(s, 'git', (e) => e.sub === 'merge' && e.args.some((a) => a.includes('feat-festival'))) },
      { text: '用 `cat banner.txt` 觀察衝突標記（`<<<<<<<`、`=======`、`>>>>>>>`）', clue: '翻開旗幟卷軸查看衝突標記', check: (s) => evSeq(s, (e) => e.type === 'git' && e.sub === 'merge', readNamed('banner.txt')) },
      {
        text: '把最終協調版寫回 `banner.txt`（含 `19:30` 與 `煙火`，且不留任何衝突標記），再 `git add` 與 `git commit` 完成合併',
        clue: '寫入折衷定案並完成合併封存',
        check: (s) => {
          const c = headFile(s, 'banner.txt') ?? '';
          const g = repo(s);
          const id = g && headId(g);
          return c.includes('19:30') && /煙火|fireworks?/i.test(c) && !c.includes('<<<<<<<') && !c.includes('>>>>>>>') && !!g && !!id && g.commits[id].parents.length > 1;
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
      { who: 'bran', text: '緊急通報！你正在 `feat-new-map` 支線畫新礦坑地圖畫到一半、還沒準備好封存，但 `main` 主線的城門通告把關閉時間誤植成 22:00，必須立刻切回去改成 `06:00 - 23:00`！' },
      { who: 'cursor', text: '工作桌上留著半成品，硬切時間線很容易撞車！快施放**時光行囊 `git stash`** 把草稿暫時收起來，桌面立刻乾乾淨淨！' },
      { who: 'cursor', text: '收進時光行囊後，切回主線修好城門通告並封存，再跳回原本的開發支線施放**取出行囊 `git stash pop`**，把剛才畫到一半的地圖原封不動拿回來繼續寫！' },
    ],
    objectives: [
      { text: '用 `git stash` 把 `feat-new-map` 上改到一半的 `map_draft.txt` 收進時光行囊', clue: '把改到一半的地圖收進行囊', check: (s) => ev(s, 'git', (e) => e.sub === 'stash' && e.ok && !e.args.includes('pop')) },
      {
        text: '用 `git switch main` 切回主線，把 `gate_notice.txt` 修正為 `06:00 - 23:00` 並封存',
        clue: '切回主線修好城門通告並封存',
        check: (s) => {
          const content = branchFile(s, 'main', 'gate_notice.txt') ?? '';
          return content.includes('23:00') && !content.includes('誤植') && !content.includes('22:00');
        },
      },
      {
        text: '用 `git switch feat-new-map` 回到開發時間線，再 `git stash pop` 取回半成品草稿',
        clue: '回到開發支線並準備取回草稿',
        check: (s) => {
          const g = repo(s);
          return !!g && currentBranch(g) === 'feat-new-map' && g.stash.length === 0 && !!s.world.fs.read(join(CHRONICLE, 'map_draft.txt'))?.includes('寫到一半');
        },
        live: true,
      },
      { text: '曾執行 `git stash pop` 把草稿拿回來', clue: '從時光行囊拿回原來的草稿', check: (s) => ev(s, 'git', (e) => e.sub === 'stash' && e.ok && e.args.includes('pop')) },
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
  // ───── 第 3 章：時光修補術——補救與密鑰危機救援 ─────
  {
    id: 'git-3-1',
    stage: 'git-3',
    title: '抹去草稿與撤下封存台',
    scene: 'whitetower',
    story: [
      { who: 'baldo', text: '哎呀，白塔的巡邏貓剛剛踩過鍵盤！桌上那份王國法典被亂打成火星文，而且你不小心還把一份寫壞的測試筆記擺上了封存台（幸好還沒蓋火漆印）！' },
      { who: 'cursor', text: '還沒封存的失誤都超好救！施放**抹去草稿 `git restore 卷軸`**，能把工作區改壞的卷軸瞬間救回上次封存的模樣；想把誤擺上封存台的卷軸撤回桌面而不刪檔，就加上 `--staged`！' },
      { who: 'baldo', text: '先翻看現況分清楚哪份在工作區改壞、哪份卡在封存台；把法典救回原樣、把誤放的筆記撤下封存台，最後讀一遍法典確認貓掌印都擦乾淨了吧！' },
    ],
    objectives: [
      { text: '用 `git status` 看清楚目前哪份改壞在工作區、哪份卡在封存台', clue: '看清工作區與封存台的災情', check: (s) => ev(s, 'git', (e) => e.sub === 'status' && e.ok) },
      {
        text: '用 `git restore edict.txt` 把法典還原成貓咪還沒踩過的版本',
        clue: '把被貓踩壞的法典救回原樣',
        check: (s) => (s.world.fs.read(join(CHRONICLE, 'edict.txt')) ?? '').includes('保持冷靜') && !(s.world.fs.read(join(CHRONICLE, 'edict.txt')) ?? '').includes('asdf'),
        live: true,
      },
      {
        text: '用 `git restore --staged draft_bad.txt` 把誤加的筆記從封存台撤回工作區（檔案本身保留）',
        clue: '把誤放的筆記撤下封存台',
        check: (s) => indexFile(s, 'draft_bad.txt') === undefined && s.world.fs.isFile(join(CHRONICLE, 'draft_bad.txt')),
        live: true,
      },
      { text: '用 `cat edict.txt` 確認法典已經恢復整齊', clue: '驗收恢復整齊的王國法典', check: (s) => evSeq(s, gitOk('restore'), readNamed('edict.txt')) },
    ],
    hints: [
      '先輸入 git status，看看哪個檔案在暫存區（綠色），哪個在工作區被改壞（紅色）。',
      '輸入 git restore edict.txt，立刻把工作區被貓踩壞的法典救回上一次封存的模樣。',
      '輸入 git restore --staged draft_bad.txt，把誤放上封存台的筆記撤回工作區。',
      '最後輸入 cat edict.txt 驗收還原後的乾淨法典。',
    ],
    setup: () => {
      const w = scripted([
        put('edict.txt', '雪蘭迪亞法典第一條：保持冷靜。\n'),
        'git init',
        'git add edict.txt',
        'git commit -m "封存第一條法典"',
        put('draft_bad.txt', '不小心加錯的測試筆記\n'),
        'git add draft_bad.txt',
      ]);
      w.fs.write(join(CHRONICLE, 'edict.txt'), 'asdfghjkl 貓咪踩過鍵盤！\n');
      return w;
    },
    fog: true,
    reveal: [WHITE_TOWER, CHRONICLE],
    par: 5,
    learned: ['git restore', 'git restore --staged'],
    outro: '呼，一秒把貓掌印擦得乾乾淨淨！記住：`git restore` 救的是「還沒封存」的失誤——接下來我們來學已經封存下去怎麼倒帶！',
    solution: ['git status', 'git restore edict.txt', 'git restore --staged draft_bad.txt', 'cat edict.txt', 'git status'],
    quick: ['git status', 'git restore edict.txt', 'git restore --staged draft_bad.txt', 'cat edict.txt'],
  },
  {
    id: 'git-3-2',
    stage: 'git-3',
    title: '指針倒帶：reset --soft',
    scene: 'whitetower',
    story: [
      { who: 'baldo', text: '這回你剛蓋完一頁火漆印（幸好還沒推給隊友），才發現封存說明不小心打成亂碼，而且藥典還漏寫了一味「月光露」！' },
      { who: 'cursor', text: '本機還沒公開的失誤，可以用**指針倒帶 `git reset`** 退回上一刻 `HEAD~1`！力道要選溫柔的 **`--soft`**——只把時間指針退回一格，你寫好的改動全留在封存台等你補齊。' },
      { who: 'cursor', text: '另一個 **`--hard`** 則是強力抹除，會連桌面改動一起清空，千萬別用錯！先翻看簡潔史冊認出那筆寫歪的紀錄，溫柔倒帶一格、在藥典末尾補上「月光露」，換成正式說明重新封存，最後再翻一次史冊確認乾淨俐落！' },
    ],
    objectives: [
      { text: '用 `git log --oneline` 觀察剛剛那筆訊息寫歪的 commit', clue: '查看剛才寫歪的那一頁史冊', check: (s) => ev(s, 'git', (e) => e.sub === 'log' && e.ok) },
      { text: '用 `git reset --soft HEAD~1` 溫柔倒帶回上一刻，同時保留改動', clue: '溫柔倒帶一格並保留改動', check: (s) => ev(s, 'git', (e) => e.sub === 'reset' && e.ok && e.args.includes('--soft')) },
      {
        text: '補上「月光露」並用正式訊息（不含 `asdf`）重新封存，總 commit 數維持 2 筆',
        clue: '補齊月光露並以正式說明封存',
        check: (s) => {
          const g = repo(s);
          const id = g && headId(g);
          const c = headFile(s, 'herbs.txt') ?? '';
          return !!g && !!id && commitCount(s) === 2 && !g.commits[id].message.includes('asdf') && c.includes('星露草') && c.includes('藍螢花') && /月光露|moon\s*dew/i.test(c);
        },
        live: true,
      },
      { text: '用 `git log --oneline` 確認史冊變得乾淨俐落', clue: '再次翻閱確認史冊乾淨俐落', check: (s) => evSeq(s, gitOk('reset'), gitOk('commit'), gitOk('log')) },
    ],
    hints: [
      '先輸入 git log --oneline 看看兩筆提交，接著用 git reset --soft HEAD~1 溫柔退回一格。',
      '用 echo "月光露" >> herbs.txt 補上漏掉的藥草（注意是 >> 追加）。',
      '輸入 git add herbs.txt 與 git commit -m "新增藍螢花與月光露" 重新封存。',
      '最後再打一次 git log --oneline 確認兩筆歷史都整齊乾淨。',
    ],
    setup: () =>
      scripted([
        put('herbs.txt', '星露草\n'),
        'git init',
        'git add herbs.txt',
        'git commit -m "建立王國藥典"',
        'echo "藍螢花" >> herbs.txt',
        'git add herbs.txt',
        'git commit -m "asdf 亂寫"',
      ]),
    fog: true,
    reveal: [WHITE_TOWER, CHRONICLE],
    par: 6,
    learned: ['git reset --soft HEAD~1'],
    outro: '溫柔倒帶成功！切記一條鐵律：`git reset` 只適合用在**還沒推送給隊友的本機歷史**；要是歷史已經推上公用主線，就要用下一關的 `git revert`！',
    solution: ['git log --oneline', 'git reset --soft HEAD~1', 'echo "月光露" >> herbs.txt', 'git add herbs.txt', 'git commit -m "新增藍螢花與月光露"', 'git log --oneline'],
    quick: ['git log --oneline', 'git reset --soft HEAD~1', 'echo "月光露" >> herbs.txt', 'git add herbs.txt', 'git commit -m "新增藍螢花與月光露"', 'git log --oneline'],
  },
  {
    id: 'git-3-3',
    stage: 'git-3',
    title: '團隊協作的安全倒轉：git revert',
    scene: 'whitetower',
    story: [
      { who: 'king', text: '糟糕！昨天已經公布給全王國隊友的公開史冊裡，最新一頁竟然寫著「城門稅率改為 999%」，市民全都圍在白塔下抗議了！' },
      { who: 'cursor', text: '已經公開給大家共享的歷史，絕對不能用 `reset` 偷改過去，否則隊友的時間線會全部撞爛！這時候一定要施放**逆轉新頁 `git revert 目標時刻`**（最新一刻叫 `HEAD`）！' },
      { who: 'baldo', text: '先翻看史冊並讀一遍稅率卷軸確認災情，再用逆轉新頁自動寫下抵銷錯誤的新一頁封存，讓稅率安全回到 5%，最後再讀一遍稅率卷軸與史冊驗收吧！' },
    ],
    objectives: [
      { text: '用 `git log --oneline` 與 `cat tax.txt` 確認錯誤稅率已經寫進公開歷史', clue: '確認昏庸稅率已寫進公開史冊', check: (s) => ev(s, 'git', (e) => e.sub === 'log' && e.ok) && ev(s, 'read', (e) => e.path.endsWith('/tax.txt')) },
      { text: '用 `git revert HEAD` 產生一筆新的「逆轉時刻」，把稅率安全恢復回 `5%`', clue: '用逆轉新頁安全抵銷錯誤稅率', check: (s) => ev(s, 'git', (e) => e.sub === 'revert' && e.ok) },
      {
        text: '確認總 commit 數 ≥ 3，且 `tax.txt` 恢復成 `5%`（不含 `999%`）',
        clue: '讓公開史冊的稅率回到正常',
        check: (s) => {
          const c = headFile(s, 'tax.txt') ?? '';
          return commitCount(s) >= 3 && c.includes('5%') && !c.includes('999%');
        },
        live: true,
      },
      { text: '用 `cat tax.txt` 與 `git log --oneline` 驗收逆轉後的公開史冊', clue: '驗收恢復後的稅率與新史頁', check: (s) => evSeq(s, gitOk('revert'), readNamed('tax.txt')) && evSeq(s, gitOk('revert'), gitOk('log')) },
    ],
    hints: [
      '先輸入 git log --oneline 和 cat tax.txt 確認目前稅率是錯的 999%。',
      '不要用 reset！直接輸入 git revert HEAD，自動建立一筆抵銷錯誤的新 commit。',
      '再輸入 cat tax.txt 確認稅率已經恢復回 5%。',
      '最後輸入 git log --oneline，確認共保留 3 筆清楚的歷史紀錄。',
    ],
    setup: () =>
      scripted([
        put('tax.txt', '王國城門稅率：5%\n'),
        'git init',
        'git add tax.txt',
        'git commit -m "正常稅率 5%"',
        put('tax.txt', '王國城門稅率：999%\n'),
        'git add tax.txt',
        'git commit -m "誤改稅率為 999%"',
      ]),
    fog: true,
    reveal: [WHITE_TOWER, CHRONICLE],
    par: 5,
    learned: ['git revert HEAD'],
    outro: '市民終於息怒了！記住這個黃金口訣：**本機私房草稿還沒推，可用 `reset`；推上公開分支大家共享，一律用 `revert`！**',
    solution: ['git log --oneline', 'cat tax.txt', 'git revert HEAD', 'cat tax.txt', 'git log --oneline'],
    quick: ['git log --oneline', 'cat tax.txt', 'git revert HEAD', 'cat tax.txt', 'git log --oneline'],
  },
  {
    id: 'git-3-4',
    stage: 'git-3',
    title: '火燒白塔！搶救誤封存的王室密鑰',
    scene: 'whitetower',
    story: [
      { who: 'baldo', text: '火燒白塔啦！！剛才有位實習生忘了建隱匿清單，一股腦把國王的機密袋連同公會筆記一起封存進最新一筆本機紀錄裡——萬幸還沒推送上公開白塔！' },
      { who: 'cursor', text: '千萬記得：**單純刪掉密鑰袋再封存一頁是沒用的**，舊史頁裡密鑰還是會留下痕跡！而且現實中只要密鑰真的推出去，第一秒就得立刻吊銷換新！' },
      { who: 'king', text: '趁還沒推出去，趕緊施放溫柔倒帶退回那一刻、把密鑰袋撤下封存台（保留本機檔案別刪掉！），補寫隱匿清單藏起密鑰袋，再把隱匿清單與公會筆記安全重新封存！' },
    ],
    objectives: [
      { text: '用 `git reset --soft HEAD~1` 退回還沒推送的錯誤 commit', clue: '溫柔退回誤收密鑰的那一刻', check: (s) => ev(s, 'git', (e) => e.sub === 'reset' && e.ok && e.args.includes('--soft')) },
      { text: '用 `git restore --staged .env` 把 `.env` 從封存台撤下來（保留本機檔案）', clue: '把密鑰袋撤下封存台不刪檔', check: (s) => ev(s, 'git', (e) => e.sub === 'restore' && e.ok && e.args.includes('--staged')) },
      {
        text: '建立 `.gitignore` 忽略 `.env`，把 `.gitignore` 與 `guild_note.txt` 重新提交',
        clue: '補上隱匿清單並重新安全封存',
        check: (s) => headFile(s, '.gitignore') !== undefined && headFile(s, 'guild_note.txt') !== undefined && isIgnored(parseIgnore(s.world.fs.read(join(CHRONICLE, '.gitignore')) ?? ''), '.env'),
        live: true,
      },
      {
        text: '所有 Git 歷史 commit 都不含 `.env`，且本機工作區仍保留 `.env`',
        clue: '確認歷史清白且本機密鑰仍在',
        check: (s) => !anyCommitHas(s, '.env') && s.world.fs.isFile(join(CHRONICLE, '.env')),
        live: true,
      },
    ],
    hints: [
      '先用 git log --oneline 或 git show --stat HEAD 確認最新一筆 commit 誤收了 .env，接著打 git reset --soft HEAD~1。',
      '輸入 git restore --staged .env 把 .env 移出暫存區（千萬不要刪掉本機 .env）。',
      '輸入 echo ".env" > .gitignore 建立隱匿清單。',
      '輸入 git add .gitignore guild_note.txt 與 git commit -m "補上隱匿清單並安全封存公會筆記"。',
    ],
    stuckHint: (s) => (!s.world.fs.isFile(join(CHRONICLE, '.env')) ? '本機的 .env 被刪掉了！按「重新開始」再救一次，記得用 git restore --staged .env 撤出暫存區而不刪檔。' : null),
    setup: () =>
      scripted([
        ...FIRST,
        put('guild_note.txt', bilingualDocument('公會晨會紀錄：守望塔巡邏排班表\n', 'Guild morning meeting: patrol roster for the Watchtower.')),
        put('.env', '# 遊戲模擬機密（假資料）\nROYAL_SECRET=demo-leaked-key-777\n'),
        'git add guild_note.txt .env',
        'git commit -m "誤把 .env 一起封存進來了"',
      ]),
    fog: true,
    reveal: [WHITE_TOWER, CHRONICLE],
    par: 6,
    learned: ['git reset --soft', 'git restore --staged', '.gitignore'],
    outro: '干預及時，密鑰一滴都沒外流！你正式獲頒「救火隊長」稱號——每次推送到 GitHub／GitLab 前，永遠先打一次 `git status` 檢查有沒有密鑰混進去！',
    solution: ['git log --oneline', 'git reset --soft HEAD~1', 'git restore --staged .env', 'echo ".env" > .gitignore', 'git add .gitignore guild_note.txt', 'git commit -m "補上隱匿清單並安全封存公會筆記"'],
    quick: ['git log --oneline', 'git reset --soft HEAD~1', 'git restore --staged .env', 'echo ".env" > .gitignore', 'git add .', 'git commit -m "安全封存公會筆記"'],
  },
  // ───── 第 4 章：大史官秘技——專家時空操控 ─────
  {
    id: 'git-4-1',
    stage: 'git-4',
    title: '讓時間線筆直如星軌：git rebase',
    scene: 'whitetower',
    story: [
      { who: 'baldo', text: '你在 `feat-star-clock` 支線打造星象鐘的這段期間，主線 `main` 又往前推進了兩頁。想讓時間線不留分岔菱形、像星軌一樣拉成筆直一條線，就得請出**時間線重編 `git rebase 目標支線`**！' },
      { who: 'cursor', text: '重編會把你目前這條支線的起點「整根搬家」，重新接到主線最新那一頁的尾巴後面！切記同樣只對還沒推給隊友的私有支線施放喔。' },
      { who: 'baldo', text: '先加上 `--all` 翻閱全部分支史冊看看分岔模樣，接著把星象鐘支線重接到主線尾巴，最後再翻一次史冊，欣賞拉成直線的完美星軌吧！' },
    ],
    objectives: [
      { text: '用 `git log --oneline --all` 觀察目前 `feat-star-clock` 與 `main` 的分岔狀態', clue: '觀察星象鐘與主線的分岔模樣', check: (s) => ev(s, 'git', (e) => e.sub === 'log' && e.ok) },
      { text: '在 `feat-star-clock` 上執行 `git rebase main`，把基底重接到最新主線之後', clue: '把星象鐘支線重接到最新主線', check: (s) => ev(s, 'git', (e) => e.sub === 'rebase' && e.ok) },
      {
        text: '`feat-star-clock` 以最新 `main` 為直系祖先（無 merge 節點），且保有 `star_clock.txt`',
        clue: '確認時間線筆直且星象鐘仍在',
        check: (s) => {
          const g = repo(s);
          const m = g?.branches.main;
          const f = g?.branches['feat-star-clock'];
          return !!g && !!m && !!f && isAncestor(g, m, f) && g.commits[f].parents.length === 1 && headFile(s, 'star_clock.txt') !== undefined;
        },
        live: true,
      },
      { text: '用 `git log --oneline` 確認整條時間線筆直無分岔', clue: '翻閱重編後的筆直史冊', check: (s) => evSeq(s, gitOk('rebase'), gitOk('log')) },
    ],
    hints: [
      '先輸入 git log --oneline --all 看看目前兩條分支分岔的模樣。',
      '確認自己站在 feat-star-clock 分支，輸入 git rebase main。',
      '重接完成後，右邊分支圖會立刻變成筆直的一條線。',
      '最後輸入 git log --oneline 驗收筆直的提交歷史！',
    ],
    setup: () =>
      scripted([
        ...FIRST,
        'git switch -c feat-star-clock',
        put('star_clock.txt', '星象鐘刻度：十二星辰運轉模組\n'),
        'git add star_clock.txt',
        'git commit -m "新增星象鐘模組"',
        'git switch main',
        put('bell.txt', '白塔鐘樓：整點報時\n'),
        'git add bell.txt',
        'git commit -m "更新鐘樓報時"',
        put('gate.txt', '白塔大門：星紋加密鎖\n'),
        'git add gate.txt',
        'git commit -m "更新大門鎖定"',
        'git switch feat-star-clock',
      ]),
    fog: true,
    reveal: [WHITE_TOWER, CHRONICLE],
    par: 3,
    learned: ['git rebase'],
    outro: '簡直像尺畫出來一樣筆直！強迫症史官看了身心舒暢——以後提交 PR 前用 `rebase` 整理自己這條分支，團隊審查起來最舒服！',
    solution: ['git log --oneline --all', 'git rebase main', 'git log --oneline'],
    quick: ['git log --oneline --all', 'git rebase main', 'git log --oneline'],
  },
  {
    id: 'git-4-2',
    stage: 'git-4',
    title: '星辰擷取：git cherry-pick',
    scene: 'whitetower',
    story: [
      { who: 'bran', text: '救命！實驗支線 `exp-magic` 上面有三頁紀錄，其中只有中間那一頁修好了護城河漏水，前後兩頁都是把河染成紫色、放彩虹魚的怪實驗，絕對不能帶回主線！' },
      { who: 'cursor', text: '這時候不能整條融合，要使出像摘星星一樣精準的**星辰擷取 `git cherry-pick 時刻代碼`**！先翻看實驗支線的簡潔史冊，找到修護城河那一頁的代碼（或用相對位置 `支線~1`）。' },
      { who: 'bran', text: '請你留在主線 `main` 上，只摘下修補漏水那一頁，最後讀一遍護城河狀態卷軸，確認漏水已經封補、也沒夾帶任何怪實驗！' },
    ],
    objectives: [
      { text: '用 `git log --oneline exp-magic` 找出 `fix: 修復護城河漏水` 的 commit 代碼', clue: '翻找實驗支線裡修漏水那一頁', check: (s) => ev(s, 'git', (e) => e.sub === 'log' && e.ok && e.args.includes('exp-magic')) },
      { text: '留在 `main` 分支施放 `git cherry-pick` 只摘取修漏水那一筆', clue: '只把修漏水那一頁摘回主線', check: (s) => ev(s, 'git', (e) => e.sub === 'cherry-pick' && e.ok) },
      {
        text: '`main` 的 `moat.txt` 已變成 `SEALED`，且未夾帶 `fish.txt` 或紫色河水',
        clue: '確認護城河封補且未夾帶實驗',
        check: (s) => {
          const g = repo(s);
          return !!g && currentBranch(g) === 'main' && !!headFile(s, 'moat.txt')?.includes('SEALED') && headFile(s, 'fish.txt') === undefined && !headFile(s, 'color.txt')?.includes('紫色');
        },
        live: true,
      },
      { text: '用 `cat moat.txt` 確認護城河已成功封補', clue: '查驗護城河已正式標記封補', check: (s) => evSeq(s, gitOk('cherry-pick'), readNamed('moat.txt')) },
    ],
    hints: [
      '先輸入 git log --oneline exp-magic，找到「fix: 修復護城河漏水」那一行的 7 碼雜湊（也剛好是 exp-magic~1）。',
      '確認自己站在 main，輸入 git cherry-pick <那一筆雜湊>（或 git cherry-pick exp-magic~1）。',
      '注意不要用 git merge exp-magic，否則會把紫色河水與彩虹魚也帶進來。',
      '最後輸入 cat moat.txt 驗證狀態變成 MOAT_STATUS=SEALED！',
    ],
    setup: () =>
      scripted([
        put('moat.txt', 'MOAT_STATUS=LEAKING\n'),
        put('color.txt', 'MOAT_COLOR=clear\n'),
        'git init',
        'git add moat.txt color.txt',
        'git commit -m "建立護城河紀錄"',
        'git switch -c exp-magic',
        put('color.txt', 'MOAT_COLOR=紫色實驗\n'),
        'git add color.txt',
        'git commit -m "實驗：把護城河染成紫色"',
        put('moat.txt', 'MOAT_STATUS=SEALED\n'),
        'git add moat.txt',
        'git commit -m "fix: 修復護城河漏水"',
        put('fish.txt', '彩虹魚 x 99\n'),
        'git add fish.txt',
        'git commit -m "實驗：在河裡放彩虹魚"',
        'git switch main',
      ]),
    fog: true,
    reveal: [WHITE_TOWER, CHRONICLE],
    par: 3,
    learned: ['git log <分支>', 'git cherry-pick'],
    outro: '精準摘下修漏水那一頁，完全沒把紫色河水跟彩虹魚帶進主線！`cherry-pick` 在線上緊急修補（Hotfix）時超級救命！',
    solution: ['git log --oneline exp-magic', 'git cherry-pick exp-magic~1', 'cat moat.txt'],
    quick: ['git log --oneline exp-magic', 'git cherry-pick exp-magic~1', 'cat moat.txt'],
  },
  {
    id: 'git-4-3',
    stage: 'git-4',
    title: '二分追兇：git bisect',
    scene: 'whitetower',
    story: [
      { who: 'elin', text: '白塔的守護法陣在第 1 頁歷史時能量還是滿格 100，到了最新第 8 頁卻跌成 0！一頁一頁翻太慢了，快用資工系最強的**二分追兇 `git bisect`**！' },
      { who: 'cursor', text: '用法像猜數字：先 `start` 啟動追兇，告訴時之書現在是壞的（`bad`）、最早第 1 頁是好的（`good`，可從史冊查代碼或寫 `main~7`），它就會自動跳到正中間那一頁給你驗貨！' },
      { who: 'cursor', text: '每次讀開守護法陣卷軸檢查能量：100 就回報 `good`，0 就回報 `bad`。只要三步就能抓出把法陣弄壞的真兇，鎖定後別忘了用 `reset` 結束追兇回到主線！' },
    ],
    objectives: [
      { text: '用 `git bisect start`、`git bisect bad` 與 `git bisect good <最早commit>` 啟動二分追兇', clue: '標出好壞界線啟動二分追兇', check: (s) => ev(s, 'git', (e) => e.sub === 'bisect' && e.ok && e.args[0] === 'start') && ev(s, 'git', (e) => e.sub === 'bisect' && e.ok && e.args[0] === 'good') },
      { text: '反覆檢查 `cat shield.txt` 並回報 good／bad，讓時之書鎖定第一個壞掉的 commit（調整法陣迴路參數）', clue: '逐次檢驗法陣能量鎖定真兇', check: (s) => ev(s, 'extra', (e) => e.name === 'bisect-found' && e.args[1]?.includes('法陣迴路')) },
      {
        text: '用 `git bisect reset` 結束追兇並安全回到 `main` 分支',
        clue: '結束追兇並安全歸位回主線',
        check: (s) => {
          const g = repo(s);
          return !!g && g.bisect === null && currentBranch(g) === 'main' && evSeq(s, (e) => e.type === 'extra' && e.name === 'bisect-found', gitOk('bisect', (a) => a[0] === 'reset'));
        },
        live: true,
      },
    ],
    hints: [
      '先輸入 git log --oneline 找到最下面第 1 筆 commit 的雜湊碼（或用 main~7）。',
      '依序執行：git bisect start → git bisect bad → git bisect good main~7（或貼上第 1 筆的 7 碼雜湊）。',
      '每次自動跳到中間版本時，打 cat shield.txt：看到 POWER=100 就打 git bisect good，看到 POWER=0 就打 git bisect bad。',
      '看到時之書宣布找到「第一個壞掉的提交」後，輸入 git bisect reset 回到 main！',
    ],
    setup: () =>
      scripted([
        put('shield.txt', 'POWER=100\n'),
        'git init',
        'git add shield.txt',
        'git commit -m "C1: 初始化守護法陣"',
        put('note1.txt', '微調魔晶角度\n'),
        'git add note1.txt',
        'git commit -m "C2: 微調魔晶角度"',
        put('note2.txt', '清潔符文溝槽\n'),
        'git add note2.txt',
        'git commit -m "C3: 清潔符文溝槽"',
        put('note3.txt', '校準星光稜鏡\n'),
        'git add note3.txt',
        'git commit -m "C4: 校準星光稜鏡"',
        put('shield.txt', 'POWER=0\n'),
        'git add shield.txt',
        'git commit -m "C5: 調整法陣迴路參數"',
        put('note4.txt', '更換燈油\n'),
        'git add note4.txt',
        'git commit -m "C6: 更換燈油"',
        put('note5.txt', '例行塔頂巡檢\n'),
        'git add note5.txt',
        'git commit -m "C7: 例行塔頂巡檢"',
        put('note6.txt', '記錄夜間風速\n'),
        'git add note6.txt',
        'git commit -m "C8: 記錄夜間風速"',
      ]),
    fog: true,
    reveal: [WHITE_TOWER, CHRONICLE],
    par: 12,
    learned: ['git bisect start', 'git bisect bad/good', 'git bisect reset'],
    outro: '三步就鎖定第 5 頁真兇！這就是二分搜尋演算法跟版本控制的夢幻聯動，就算有一千筆歷史也只要十步就抓到陳年 Bug！',
    solution: [
      'git log --oneline',
      'git bisect start',
      'git bisect bad',
      'git bisect good main~7',
      'cat shield.txt',
      'git bisect bad',
      'cat shield.txt',
      'git bisect good',
      'cat shield.txt',
      'git bisect good',
      'git bisect reset',
    ],
    quick: ['git log --oneline', 'git bisect start', 'git bisect bad', 'git bisect good main~7', 'cat shield.txt', 'git bisect bad', 'git bisect good', 'git bisect reset'],
  },
  {
    id: 'git-4-4',
    stage: 'git-4',
    title: '時光殘影：git reflog 撈回遺失時刻',
    scene: 'whitetower',
    story: [
      { who: 'baldo', text: '天、天塌下來了！！剛才大掃除時我不小心對主線施放了強力倒帶，結果把剛簽好的王國和平條約從表面史冊裡整個抹掉了！！' },
      { who: 'cursor', text: '史官別哭！在時之書裡，只要曾經封存過的時刻，就算從主史冊消失，都會留在隱藏的**時光殘影 `git reflog`** 裡——它忠實記下了時間指針每一次跳躍的足跡！' },
      { who: 'cursor', text: '先翻一眼簡潔史冊確認條約確實不見了，再展開時光殘影找出和平條約那一刻的殘影代碼（像 `HEAD@{1}` 或短雜湊），用強力倒帶跳回那個殘影，最後親眼讀一遍失而復得的和平條約吧！' },
    ],
    objectives: [
      { text: '先用 `git log --oneline` 確認和平條約確實從表面史冊消失了', clue: '確認和平條約已從表面史冊消失', check: (s) => ev(s, 'git', (e) => e.sub === 'log' && e.ok) },
      { text: '施放時光殘影 `git reflog`，找出「封存王國和平條約」那一刻的代碼', clue: '翻開時光殘影找回消失的足跡', check: (s) => ev(s, 'git', (e) => e.sub === 'reflog' && e.ok) },
      {
        text: '用 `git reset --hard HEAD@{1}`（或該筆雜湊）救回 `peace_treaty.txt`',
        clue: '把和平條約從時空裂縫撈回來',
        check: (s) => !!headFile(s, 'peace_treaty.txt')?.includes('永久和平'),
        live: true,
      },
      { text: '用 `cat peace_treaty.txt` 親眼見證失而復得的和平條約', clue: '親眼查驗失而復得的和平條約', check: (s) => evSeq(s, gitOk('reset'), readNamed('peace_treaty.txt')) },
    ],
    hints: [
      '先輸入 git log --oneline，你會發現只剩下第 1 筆提交，和平條約不見了。',
      '輸入 git reflog，找到旁邊寫著「封存王國和平條約」的那一行代碼（通常是 HEAD@{1} 或最左邊 7 碼雜湊）。',
      '輸入 git reset --hard HEAD@{1}（或 git reset --hard <7碼雜湊>）把時間線撈回來！',
      '最後輸入 cat peace_treaty.txt 驗證和平條約重現！',
    ],
    setup: () =>
      scripted([
        ...FIRST,
        put('peace_treaty.txt', bilingualDocument('【雪蘭迪亞和平條約】\n雪蘭迪亞與霧語森林締結永久和平！\n', 'Shellandia Peace Treaty\nShellandia and Mistwood have agreed to lasting peace.')),
        'git add peace_treaty.txt',
        'git commit -m "封存王國和平條約"',
        'git reset --hard HEAD~1',
      ]),
    fog: true,
    reveal: [WHITE_TOWER, CHRONICLE],
    par: 4,
    learned: ['git reflog', 'git reset --hard HEAD@{1}'],
    outro: '和平條約失而復得！記住這句讓全天下開發者安心的話：**只要 commit 過，在 `reflog` 面前幾乎沒有真正救不回來的歷史！**恭喜你通關白塔城堡全部 16 關試煉，榮獲「**Git 宗師**」稱號！',
    solution: ['git log --oneline', 'git reflog', 'git reset --hard HEAD@{1}', 'cat peace_treaty.txt'],
    quick: ['git log --oneline', 'git reflog', 'git reset --hard HEAD@{1}', 'cat peace_treaty.txt'],
  },
];

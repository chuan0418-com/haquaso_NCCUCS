/** UNIX 指令（外部程式）：ls、cd、cat、grep…每個指令都是 (ctx, args) => 結束狀態。解析與流程控制交給 bash.ts。 */
import { COMMAND_DOCS, suggest } from './docs';
import { exampleLabel, localCommandDoc, referenceName } from '../i18n/command-reference';
import { bilingual } from '../i18n/copy';
import { EXTRA_COMMANDS } from './extra-commands';
import { runGit } from './gitcmd';
import { HOME, basename, dirname, displayPath, isInside, join, relativePath, relativeTo, resolvePath } from './path';
import { countDescendants, isProtectedFor, protectMessage, rmPromptText } from './protect';
import type { Ctx, OutLine, PendingRmItem, Seg } from './types';
import { line, segs } from './types';
import { UnsafeRegex, userRegExp } from './regex';
import { runVimBatch } from './vim';
export type Cmd = (ctx: Ctx & { tty: boolean }, args: string[]) => number;

interface Flags {
  flags: Set<string>;
  rest: string[];
  bad: string | null;
}

export function parseFlags(args: string[], allowed: string): Flags {
  const flags = new Set<string>();
  const rest: string[] = [];
  let bad: string | null = null;
  let done = false;
  for (const a of args) {
    if (!done && a === '--') {
      done = true;
      continue;
    }
    if (!done && a.startsWith('-') && a.length > 1 && !/^-\d+$/.test(a)) {
      for (const f of a.slice(1)) {
        if (allowed.includes(f)) flags.add(f.toLowerCase() === 'r' ? 'r' : f);
        else bad ??= f;
      }
      continue;
    }
    rest.push(a);
  }
  return { flags, rest, bad };
}

export function badFlag(ctx: Ctx, cmd: string, f: string): number {
  ctx.err.push(line(bilingual(`${cmd}: 不支援的選項 -- '${f}'（輸入 man ${cmd} 看用法）`, `${cmd}: unsupported option -- '${f}' (see man ${cmd})`), 'err'));
  return 2;
}

export function contentLines(text: string): string[] {
  if (text === '') return [];
  return (text.endsWith('\n') ? text.slice(0, -1) : text).split('\n');
}

function byteSize(text: string): number {
  return new TextEncoder().encode(text).length;
}

/** 0o755 → drwxr-xr-x */
export function permString(mode: number, dir: boolean): string {
  const chars = 'rwxrwxrwx';
  let s = dir ? 'd' : '-';
  for (let i = 0; i < 9; i++) s += mode & (1 << (8 - i)) ? chars[i] : '-';
  return s;
}

/** chmod 的權限寫法：755、+x、u+x、go-w、a=r、u+x,g-w；看不懂回傳 null */
export function applyMode(mode: number, spec: string, dir: boolean): number | null {
  if (/^[0-7]{3,4}$/.test(spec)) return parseInt(spec, 8) & 0o777;
  let m = mode;
  for (const clause of spec.split(',')) {
    const c = /^([ugoa]*)([-+=])([rwxX]*)$/.exec(clause);
    if (!c) return null;
    const who = c[1] && !c[1].includes('a') ? c[1] : 'ugo';
    let bits = 0;
    for (const p of c[3]) bits |= p === 'r' ? 4 : p === 'w' ? 2 : p === 'x' || (p === 'X' && (dir || (m & 0o111) !== 0)) ? 1 : 0;
    for (const w of new Set(who)) {
      const shift = w === 'u' ? 6 : w === 'g' ? 3 : 0;
      if (c[2] === '+') m |= bits << shift;
      else if (c[2] === '-') m &= ~(bits << shift);
      else m = (m & ~(7 << shift)) | (bits << shift);
    }
  }
  return m;
}


/** 用指令名、別名或省略 git 前綴（`tldr commit`）找 tldr 小抄。 */
export function findTldrDoc(raw: string): (typeof COMMAND_DOCS)[number] | undefined {
  const lower = raw.trim().toLowerCase();
  if (!lower) return undefined;
  return COMMAND_DOCS.find(
    (d) =>
      d.name.toLowerCase() === lower ||
      d.aliases?.some((a) => a.toLowerCase() === lower) ||
      d.name.toLowerCase() === `git ${lower}`,
  );
}

/** 一串以兩個空白隔開的指令名，每個找得到小抄的都變成可點的連結。 */
function tldrLinkList(names: string[]): Seg[] {
  const out: Seg[] = [];
  names.forEach((n, i) => {
    if (i) out.push({ text: '  ', cls: 'cmd-name' });
    out.push(findTldrDoc(n) ? { text: referenceName(n), cls: 'cmd-name', link: n } : { text: referenceName(n), cls: 'cmd-name' });
  });
  return out;
}

/** help、man git／bash 清單的一行：用法可以點，點了顯示 man 說明。 */
function docListLine(d: (typeof COMMAND_DOCS)[number], width: number): OutLine {
  const doc = localCommandDoc(d);
  const pad = ' '.repeat(Math.max(1, width - doc.usage.length));
  return segs({ text: '  ', cls: 'cmd-name' }, { text: doc.usage, cls: 'cmd-name', link: d.name, via: 'man' }, { text: pad, cls: 'cmd-name' }, { text: doc.desc, cls: 'dim' });
}

/** man 的輸出（終端機指令和點擊連結共用）。找不到時 err 有內容；查到單一指令時 doc 有值。 */
export function manLines(input: string): { out: OutLine[]; err: OutLine[]; doc?: (typeof COMMAND_DOCS)[number] } {
  const out: OutLine[] = [];
  const err: OutLine[] = [];
  const name = input.trim();
  if (!name) {
    err.push(line(bilingual('man: 要查哪個指令？例如：man ls', 'man: Specify a command, for example: man ls'), 'err'));
    return { out, err };
  }
  if (name === 'git' || name === 'bash') {
    out.push(line(name === 'git'
      ? bilingual('git：版本控制工具。這個遊戲支援：（點指令可看說明）', 'Git version control. Select a command to open its manual.')
      : bilingual('bash：你正在用的 shell。這個遊戲支援這些語法：（點語法可看說明）', 'Bash shell. Select a topic to open its manual.'), 'info'));
    for (const d of COMMAND_DOCS.filter((x) => x.group === name)) out.push(docListLine(d, 30));
    return { out, err };
  }
  const doc = COMMAND_DOCS.find((d) => d.name === name || d.aliases?.includes(name) || (d.name === `git ${name.replace(/^git\s+/, '')}` && name.startsWith('git')));
  if (!doc) {
    err.push(line(bilingual(`man: 找不到 ${name} 的說明（輸入 help 看所有指令）`, `man: No manual entry for ${name}. Type help to list commands.`), 'err'));
    return { out, err };
  }
  const localized = localCommandDoc(doc);
  out.push(segs({ text: bilingual('名稱　', 'Name: '), cls: 'dim' }, { text: localized.name, cls: 'cmd-name' }));
  out.push(segs({ text: bilingual('用法　', 'Usage: '), cls: 'dim' }, { text: localized.usage }));
  out.push(segs({ text: bilingual('說明　', 'Description: '), cls: 'dim' }, { text: localized.desc }));
  if (doc.example) out.push(segs({ text: bilingual('範例　', 'Example: '), cls: 'dim' }, { text: doc.example, cls: 'ok' }));
  out.push(segs({ text: '   ', cls: 'dim' }, { text: bilingual(`看更多範例：tldr ${doc.name}`, `More examples: tldr ${localized.name}`), cls: 'cmd-name', link: doc.name }));
  return { out, err, doc };
}

/** tldr 的輸出（終端機指令和點擊連結共用）。找不到時 err 有內容。 */
export function tldrLines(input: string): { out: OutLine[]; err: OutLine[] } {
  const out: OutLine[] = [];
  const err: OutLine[] = [];
  const raw = input.trim();
  if (!raw) {
    out.push(line(bilingual('【隨身咒語小抄 tldr】輸入 tldr <指令名> 看精簡範例，例如：tldr ls、tldr grep、tldr git commit（也可以直接點下面的指令名）', 'Quick reference: type tldr <command> or select a command below.'), 'info'));
    out.push(segs({ text: '  UNIX：', cls: 'dim' }, ...tldrLinkList(['pwd', 'ls', 'cd', 'cat', 'mkdir', 'touch', 'echo', 'cp', 'mv', 'rm', 'grep', 'head', 'tail', 'wc', 'chmod', 'vim'])));
    out.push(segs({ text: '  Bash：', cls: 'dim' }, ...tldrLinkList(['變數', '引號', '$?', '&&', '$()', '$(())', 'if', 'for', 'while', 'case', '函式', '腳本', 'export'])));
    out.push(segs({ text: '  Git ：', cls: 'dim' }, ...tldrLinkList(['git init', 'git status', 'git add', 'git commit', 'git diff', 'git log', 'git branch', 'git switch', 'git merge'])));
    return { out, err };
  }
  const lower = raw.toLowerCase();
  if (lower === 'git' || lower === 'bash') {
    out.push(line(lower === 'git' ? bilingual('【tldr git｜白塔時之書常用咒語】', 'Git quick reference') : bilingual('【tldr bash｜星符學院卷軸常用語法】', 'Bash quick reference'), 'info'));
    for (const d of COMMAND_DOCS.filter((x) => x.group === lower)) {
      const localized = localCommandDoc(d);
      const title = localized.spell ? `${localized.name}｜${localized.spell}` : localized.name;
      const pad = ' '.repeat(Math.max(0, 24 - title.length));
      out.push(segs({ text: '  ', cls: 'cmd-name' }, { text: title, cls: 'cmd-name', link: d.name }, { text: pad, cls: 'cmd-name' }, { text: localized.desc, cls: 'dim' }));
    }
    out.push(line(lower === 'git'
      ? bilingual('想看單一指令範例請打：tldr git commit（或直接點上面的指令名）', 'Select a Git command above or try: tldr git commit')
      : bilingual('想看單一語法範例請打：tldr for（或直接點上面的語法名）', 'Select a Bash topic above or try: tldr for'), 'dim'));
    return { out, err };
  }
  const doc = findTldrDoc(raw);
  if (!doc) {
    const names = COMMAND_DOCS.map((d) => d.name);
    const guess = suggest(raw, names);
    err.push(line(bilingual(
      `tldr: 找不到「${raw}」的小抄。${guess ? `你是不是要查 tldr ${guess}？` : '輸入 tldr 可列出所有常用指令。'}`,
      `tldr: No entry for "${raw}". ${guess ? `Try tldr ${referenceName(guess)}.` : 'Type tldr to list topics.'}`,
    ), 'err'));
    return { out, err };
  }
  const localized = localCommandDoc(doc);
  const heading = localized.spell ? `${localized.name}｜${localized.spell}` : localized.name;
  out.push(segs({ text: `【${heading}】 `, cls: 'cmd-name' }, { text: localized.desc }));
  const examples = doc.tldr?.length ? doc.tldr : doc.example ? [{ desc: doc.usage, cmd: doc.example }] : [];
  for (const [index, ex] of examples.entries()) {
    out.push(segs({ text: `  - ${exampleLabel(ex.desc, index)}`, cls: 'dim' }));
    out.push(segs({ text: `    $ ${ex.cmd}`, cls: 'ok' }));
  }
  return { out, err };
}

export const COMMANDS: Record<string, Cmd> = {
  pwd(ctx) {
    ctx.out.push(line(ctx.world.cwd));
    ctx.events.push({ type: 'pwd' });
    return 0;
  },

  ls(ctx, args) {
    const { flags, rest, bad } = parseFlags(args, 'alh1F');
    if (bad) return badFlag(ctx, 'ls', bad);
    const { fs, cwd } = ctx.world;
    const classify = flags.has('F');
    const all = flags.has('a');
    const long = flags.has('l');
    const targets = rest.length ? rest : ['.'];
    let code = 0;
    const fileHits: Array<{ name: string; path: string }> = [];
    const dirHits: Array<{ label: string; path: string }> = [];
    for (const t of targets) {
      if (fs.notDirInPath(cwd, t)) {
        ctx.err.push(line(bilingual(`ls: 無法存取 '${t}'：不是資料夾`, `ls: cannot access '${t}': Not a directory`), 'err'));
        code = 2;
        continue;
      }
      const p = resolvePath(cwd, t);
      if (p !== '/' && !fs.can(dirname(p), 'x', ctx.world.user)) {
        ctx.err.push(line(bilingual(`ls: 無法存取 '${t}'：Permission denied（權限不足）`, `ls: cannot access '${t}': Permission denied`), 'err'));
        code = 2;
        continue;
      }
      if (!fs.exists(p)) {
        ctx.err.push(line(bilingual(`ls: 無法存取 '${t}'：沒有這個檔案或資料夾`, `ls: cannot access '${t}': No such file or directory`), 'err'));
        code = 2;
      } else if (fs.isSymlink(p) && (long || !fs.isDir(p))) fileHits.push({ name: t, path: p });
      else if (fs.isFile(p)) fileHits.push({ name: t, path: p });
      else dirHits.push({ label: t, path: p });
    }
    const cls = (e: { name: string; path: string; dir: boolean; symlink?: string }) =>
      e.symlink ? 'info' : e.dir ? 'dir' : e.name.startsWith('.') ? 'hidden' : fs.can(e.path, 'x', ctx.world.user) ? 'exec' : 'file';
    const render = (entries: Array<{ name: string; path: string; dir: boolean; symlink?: string }>) => {
      if (long) {
        for (const e of entries) {
          const sym = e.symlink ?? fs.readlink(e.path);
          const size = e.dir ? '-' : sym ? String(sym.length) : String(byteSize(fs.read(e.path) ?? ''));
          const perm = sym ? 'lrwxrwxrwx' : permString(fs.mode(e.path), e.dir);
          const owner = fs.owner(e.path);
          const ownerCol = owner !== 'apprentice' ? `${owner}  ` : '';
          const label = sym ? `${e.name} -> ${sym}` : e.dir ? e.name + '/' : e.name;
          ctx.out.push(segs({ text: `${perm}  ${ownerCol}${size.padStart(4)}  `, cls: 'dim' }, { text: label, cls: cls({ ...e, symlink: sym }) }));
        }
        return;
      }
      // -F：資料夾加 /、可執行檔加 *、捷徑加 @（終端機畫面本來就會幫資料夾加 /）
      const mark = (e: { name: string; path: string; dir: boolean; symlink?: string }) =>
        e.dir ? (classify || ctx.tty ? '/' : '') : !classify ? '' : (e.symlink ?? fs.readlink(e.path)) ? '@' : fs.can(e.path, 'x', ctx.world.user) ? '*' : '';
      if (!ctx.tty) {
        for (const e of entries) ctx.out.push(line(e.name + mark(e)));
        return;
      }
      if (!entries.length) return;
      const parts: Seg[] = [];
      entries.forEach((e, i) => {
        if (i) parts.push({ text: '  ' });
        parts.push({ text: e.name + mark(e), cls: cls(e) });
      });
      ctx.out.push(segs(...parts));
    };
    if (fileHits.length) {
      for (const f of fileHits) ctx.events.push({ type: 'ls', path: f.path, all, long });
      render(fileHits.map((f) => ({ ...f, dir: false, symlink: fs.readlink(f.path) })));
    }
    dirHits.forEach((d, i) => {
      if (!fs.can(d.path, 'r', ctx.world.user)) {
        ctx.err.push(line(bilingual(`ls: 無法開啟資料夾 '${d.label}'：Permission denied（權限不足）`, `ls: cannot open directory '${d.label}': Permission denied`), 'err'));
        code = 2;
        return;
      }
      ctx.events.push({ type: 'ls', path: d.path, all, long });
      if (targets.length > 1) {
        if (i || fileHits.length) ctx.out.push(line(''));
        ctx.out.push(line(`${d.label}:`));
      }
      let entries = fs.children(d.path).filter((e) => all || !e.name.startsWith('.'));
      if (all) entries = [{ name: '.', path: d.path, dir: true }, { name: '..', path: dirname(d.path), dir: true }, ...entries];
      if (!entries.length && ctx.tty) ctx.out.push(line(bilingual('（這個資料夾是空的）', "(This directory is empty.)"), 'dim'));
      render(entries);
    });
    return code;
  },

  cd(ctx, args) {
    if (args.length > 1) {
      ctx.err.push(line(bilingual('cd: 參數太多，一次只能去一個地方', "cd: too many arguments; specify one directory"), 'err'));
      return 1;
    }
    const t = args[0] ?? HOME;
    if (t === '-') {
      ctx.err.push(line(bilingual('cd: 這個遊戲不支援 cd -，請直接寫出要去的資料夾', "cd: cd - is unavailable in this simulation; specify a directory"), 'err'));
      return 1;
    }
    if (ctx.world.fs.notDirInPath(ctx.world.cwd, t)) {
      ctx.err.push(line(bilingual(`cd: ${t}：不是資料夾`, `cd: ${t}: Not a directory`), 'err'));
      return 1;
    }
    const p = resolvePath(ctx.world.cwd, t);
    if (!ctx.world.fs.exists(p)) {
      ctx.err.push(line(bilingual(`cd: ${t}：沒有這個檔案或資料夾`, `cd: ${t}: No such file or directory`), 'err'));
      return 1;
    }
    if (!ctx.world.fs.isDir(p)) {
      ctx.err.push(line(bilingual(`cd: ${t}：不是資料夾（想看內容請用 cat）`, `cd: ${t}: Not a directory (use cat to read the file)`), 'err'));
      return 1;
    }
    if (!ctx.world.fs.can(p, 'x', ctx.world.user)) {
      ctx.err.push(line(bilingual(`cd: ${t}：Permission denied（權限不足）`, `cd: ${t}: Permission denied`), 'err'));
      return 1;
    }
    ctx.world.cwd = p;
    ctx.events.push({ type: 'cd', path: p });
    return 0;
  },

  cat(ctx, args) {
    const { fs, cwd } = ctx.world;
    if (!args.length) {
      if (ctx.stdin !== null) {
        for (const l of contentLines(ctx.stdin)) ctx.out.push(line(l));
        return 0;
      }
      ctx.err.push(line(bilingual('cat: 要告訴我看哪個檔案，例如：cat note.txt', "cat: specify a file, for example: cat note.txt"), 'err'));
      return 1;
    }
    let code = 0;
    for (const t of args) {
      if (fs.notDirInPath(cwd, t)) {
        ctx.err.push(line(bilingual(`cat: ${t}：不是資料夾`, `cat: ${t}: Not a directory`), 'err'));
        code = 1;
        continue;
      }
      const p = resolvePath(cwd, t);
      if (fs.isDir(p)) {
        ctx.err.push(line(bilingual(`cat: ${t}：是資料夾（用 ls ${t} 看裡面有什麼）`, `cat: ${t}: Is a directory (use ls ${t} to list its contents)`), 'err'));
        code = 1;
      } else if (!fs.isFile(p)) {
        ctx.err.push(line(bilingual(`cat: ${t}：沒有這個檔案或資料夾`, `cat: ${t}: No such file or directory`), 'err'));
        code = 1;
      } else if (!fs.can(p, 'r', ctx.world.user)) {
        ctx.err.push(line(bilingual(`cat: ${t}：Permission denied（權限不足，用 ls -l 查看權限或改用 sudo）`, `cat: ${t}: Permission denied (check with ls -l or use sudo when authorized)`), 'err'));
        ctx.events.push({ type: 'extra', name: 'perm-denied', args: [p], ok: false });
        code = 1;
      } else {
        for (const l of contentLines(fs.read(p)!)) ctx.out.push(conflictLine(l));
        ctx.events.push({ type: 'read', path: p });
      }
    }
    return code;
  },

  mkdir(ctx, args) {
    const { flags, rest, bad } = parseFlags(args, 'p');
    if (bad) return badFlag(ctx, 'mkdir', bad);
    if (!rest.length) {
      ctx.err.push(line(bilingual('mkdir: 要給資料夾名稱，例如：mkdir recipes', "mkdir: specify a directory, for example: mkdir recipes"), 'err'));
      return 1;
    }
    const { fs, cwd } = ctx.world;
    let code = 0;
    for (const t of rest) {
      if (fs.notDirInPath(cwd, t)) {
        ctx.err.push(line(bilingual(`mkdir: 無法建立資料夾 '${t}'：不是資料夾`, `mkdir: cannot create directory '${t}': Not a directory`), 'err'));
        code = 1;
        continue;
      }
      const p = resolvePath(cwd, t);
      if (fs.exists(p)) {
        if (flags.has('p') && fs.isDir(p)) continue;
        ctx.err.push(line(bilingual(`mkdir: 無法建立資料夾 '${t}'：已經有同名的${fs.isDir(p) ? '資料夾' : '檔案'}`, `mkdir: cannot create directory '${t}': File exists`), 'err'));
        code = 1;
        continue;
      }
      if (!flags.has('p') && !fs.isDir(dirname(p))) {
        ctx.err.push(line(bilingual(`mkdir: 無法建立資料夾 '${t}'：上層資料夾不存在（可以加 -p 一起建立）`, `mkdir: cannot create directory '${t}': Parent directory does not exist (use -p to create it)`), 'err'));
        code = 1;
        continue;
      }
      // 跟 touch 一樣要有權限：最近一層已存在的上層資料夾要能寫
      let anc = dirname(p);
      while (anc !== '/' && !fs.exists(anc)) anc = dirname(anc);
      if (fs.isDir(anc) && !fs.can(anc, 'w', ctx.world.user)) {
        ctx.err.push(line(bilingual(`mkdir: 無法建立資料夾 '${t}'：Permission denied（權限不足）`, `mkdir: cannot create directory '${t}': Permission denied`), 'err'));
        code = 1;
        continue;
      }
      if (!fs.mkdirp(p)) {
        ctx.err.push(line(bilingual(`mkdir: 無法建立資料夾 '${t}'：上層路徑不是資料夾`, `mkdir: cannot create directory '${t}': Parent path is not a directory`), 'err'));
        code = 1;
        continue;
      }
      ctx.events.push({ type: 'mkdir', path: p });
    }
    return code;
  },

  touch(ctx, args) {
    if (!args.length) {
      ctx.err.push(line(bilingual('touch: 要給檔名，例如：touch menu.txt', "touch: specify a file, for example: touch menu.txt"), 'err'));
      return 1;
    }
    const { fs, cwd } = ctx.world;
    let code = 0;
    for (const t of args) {
      if (fs.notDirInPath(cwd, t)) {
        ctx.err.push(line(bilingual(`touch: 無法建立 '${t}'：不是資料夾`, `touch: cannot create '${t}': Not a directory`), 'err'));
        code = 1;
        continue;
      }
      const p = resolvePath(cwd, t);
      if (fs.exists(p)) continue;
      if (!fs.isDir(dirname(p))) {
        ctx.err.push(line(bilingual(`touch: 無法建立 '${t}'：上層資料夾不存在`, `touch: cannot create '${t}': Parent directory does not exist`), 'err'));
        code = 1;
        continue;
      }
      if (!fs.can(dirname(p), 'w', ctx.world.user)) {
        ctx.err.push(line(bilingual(`touch: 無法建立 '${t}'：Permission denied（權限不足）`, `touch: cannot create '${t}': Permission denied`), 'err'));
        code = 1;
        continue;
      }
      fs.write(p, '');
      ctx.events.push({ type: 'touch', path: p });
    }
    return code;
  },

  chmod(ctx, args) {
    const { fs, cwd } = ctx.world;
    const recursive = args.some((a) => a === '-R' || a === '--recursive');
    const rest = args.filter((a) => !['-R', '--recursive', '-v', '-c', '-f', '--'].includes(a));
    if (rest.length < 2) {
      ctx.err.push(line(bilingual('chmod: 用法：chmod 權限 檔案，例如：chmod +x run.sh（加上執行權限）、chmod 600 .env', "chmod: specify a mode and a file, for example: chmod +x run.sh or chmod 600 .env"), 'err'));
      return 1;
    }
    const [spec, ...targets] = rest;
    let code = 0;
    const user = ctx.world.user ?? 'apprentice';
    const applyOne = (path: string, isDir: boolean): boolean => {
      // 跟真的 UNIX 一樣：只有擁有者或 root 能改權限，不然 chmod 666 別人的檔案就能偷改
      if (user !== 'root' && fs.owner(fs.resolveLink(path)) !== user) {
        ctx.err.push(line(bilingual(`chmod: 無法變更 '${displayPath(path)}' 的權限：Operation not permitted（只有擁有者或 root 可以改，需要的話在前面加 sudo）`, `chmod: cannot change permissions on '${displayPath(path)}': Operation not permitted (only the owner or root can change them)`), 'err'));
        return false;
      }
      const m = applyMode(fs.mode(path), spec, isDir);
      if (m === null) {
        ctx.err.push(line(bilingual(`chmod: 看不懂權限 '${spec}'。可以寫 +x、u+x、go-w、a=r，或三個數字像 755、644`, `chmod: invalid mode '${spec}'; use forms such as +x, u+x, go-w, a=r, 755, or 644`), 'err'));
        return false;
      }
      fs.setMode(path, m);
      ctx.events.push({ type: 'chmod', path, mode: m });
      return true;
    };
    const walk = (dir: string): boolean => {
      for (const e of fs.children(dir)) {
        if (!applyOne(e.path, e.dir)) return false;
        if (e.dir && !walk(e.path)) return false;
      }
      return true;
    };
    for (const t of targets) {
      const p = resolvePath(cwd, t);
      if (!fs.exists(p)) {
        ctx.err.push(line(bilingual(`chmod: 無法存取 '${t}'：沒有這個檔案或資料夾`, `chmod: cannot access '${t}': No such file or directory`), 'err'));
        code = 1;
        continue;
      }
      if (!applyOne(p, fs.isDir(p))) return 1;
      if (recursive && fs.isDir(p) && !walk(p)) return 1;
    }
    return code;
  },

  rm(ctx, args) {
    const { flags, rest, bad } = parseFlags(args, 'rRfi');
    if (bad) return badFlag(ctx, 'rm', bad);
    if (!rest.length) {
      ctx.err.push(line(bilingual('rm: 要給要刪除的檔案，例如：rm old.txt', "rm: specify a file, for example: rm old.txt"), 'err'));
      return 1;
    }
    const { fs } = ctx.world;
    const interactive = flags.has('i');
    const force = flags.has('f');
    const pending: PendingRmItem[] = [];
    let pendingReason: 'interactive' | 'dir' = interactive ? 'interactive' : 'dir';
    let code = 0;
    for (const t of rest) {
      const p = resolvePath(ctx.world.cwd, t);
      if (isInside(HOME, p)) {
        ctx.err.push(line(bilingual(`rm: 為了安全，遊戲不讓你刪除 '${t}'（那可是整個家目錄！）`, `rm: cannot remove '${t}': The simulation protects the home directory`), 'err'));
        code = 1;
        continue;
      }
      if (!fs.exists(p)) {
        if (!force) {
          ctx.err.push(line(bilingual(`rm: 無法刪除 '${t}'：沒有這個檔案或資料夾`, `rm: cannot remove '${t}': No such file or directory`), 'err'));
          code = 1;
        }
        continue;
      }
      const isDir = fs.isDir(p);
      if (isDir && !flags.has('r')) {
        ctx.err.push(line(bilingual(`rm: 無法刪除 '${t}'：是資料夾（刪資料夾要用 rm -r）`, `rm: cannot remove '${t}': Is a directory (recursive removal uses rm -r)`), 'err'));
        code = 1;
        continue;
      }
      if (isProtectedFor(ctx.world, p, 'remove')) {
        ctx.err.push(line(protectMessage('rm', t, isDir, 'remove'), 'err'));
        code = 1;
        continue;
      }
      const childCount = isDir ? countDescendants(fs, p) : 0;
      if (interactive) {
        pendingReason = 'interactive';
        pending.push({ label: t, path: p, isDir, childCount });
        continue;
      }
      if (isDir && childCount > 0 && !force) {
        if (ctx.world.confirmDirRm) {
          pending.push({ label: t, path: p, isDir, childCount });
          continue;
        }
        ctx.err.push(line(bilingual(`風險提醒：'${t}' 內含 ${childCount} 個項目，真實系統中 rm -r 刪除後無法復原（建議加 -i 確認）`, `Warning: '${t}' contains ${childCount} entries. On a real system rm -r is irreversible. Use -i to review each deletion.`), 'warn'));
      }
      if (isInside(ctx.world.cwd, p)) {
        ctx.world.cwd = dirname(p);
        const cwd = displayPath(ctx.world.cwd);
        ctx.err.push(line(bilingual(`（你原本所在的資料夾被刪掉了，已經退回 ${cwd}）`, `The previous directory was removed. Now in ${cwd}.`), 'dim'));
      }
      fs.remove(p);
      ctx.events.push({ type: 'rm', path: p });
    }
    if (pending.length) {
      ctx.world.pendingRm = { queue: pending, reason: pendingReason };
      ctx.out.push(line(rmPromptText(pending[0], pendingReason), 'warn'));
    }
    return code;
  },

  mv(ctx, args) {
    const { rest, bad } = parseFlags(args, 'fiv');
    if (bad) return badFlag(ctx, 'mv', bad);
    return moveOrCopy(ctx, rest, 'mv', false);
  },

  cp(ctx, args) {
    const { flags, rest, bad } = parseFlags(args, 'rRfiv');
    if (bad) return badFlag(ctx, 'cp', bad);
    return moveOrCopy(ctx, rest, 'cp', flags.has('r'));
  },

  grep(ctx, args) {
    const { flags, rest, bad } = parseFlags(args, 'inrRvcE');
    if (bad) return badFlag(ctx, 'grep', bad);
    const pattern = rest[0];
    if (pattern === undefined) {
      ctx.err.push(line(bilingual('grep: 要給關鍵字，例如：grep 月光藥水 orders.txt', "grep: specify a pattern, for example: grep NOTE spells.txt"), 'err'));
      return 2;
    }
    const { fs, cwd } = ctx.world;
    const ignore = flags.has('i');
    let regex: RegExp | null = null;
    try {
      const src = flags.has('E') ? pattern : breToJsRegex(pattern);
      regex = userRegExp(src, ignore ? 'i' : '');
    } catch (e) {
      ctx.err.push(line(e instanceof UnsafeRegex ? `grep: ${e.message}` : bilingual(`grep: 無效的正規表示式 '${pattern}'`, `grep: Invalid regular expression '${pattern}'`), 'err'));
      return 2;
    }
    const matches = (s: string) => regex!.test(s);
    let files = rest.slice(1);
    const sources: Array<{ name: string | null; text: string }> = [];
    let code = 0;
    const piped = !files.length && ctx.stdin !== null;
    if (piped) sources.push({ name: null, text: ctx.stdin! });
    else {
      if (!files.length) {
        if (!flags.has('r')) {
          ctx.err.push(line(bilingual('grep: 要指定在哪裡找，例如：grep 月光藥水 orders.txt，或 grep -r 密鑰 .', "grep: specify a file or pipe in input, for example: grep NOTE spells.txt"), 'err'));
          return 2;
        }
        files = ['.'];
      }
      const list: string[] = [];
      for (const f of files) {
        const p = resolvePath(cwd, f);
        if (fs.isDir(p)) {
          if (!flags.has('r')) {
            ctx.err.push(line(bilingual(`grep: ${f}：是資料夾（要搜尋整個資料夾請加 -r）`, `grep: ${f}: Is a directory (use -r to search recursively)`), 'err'));
            code = 2;
            continue;
          }
          if (!fs.can(p, 'r', ctx.world.user)) {
            ctx.err.push(line(bilingual(`grep: ${f}：Permission denied（權限不足）`, `grep: ${f}: Permission denied`), 'err'));
            code = 2;
            continue;
          }
          for (const file of [...fs.files.keys()].filter((x) => isInside(x, p) && !x.includes('/.git/')).sort()) {
            if (fs.can(file, 'r', ctx.world.user)) list.push(file);
          }
        } else if (fs.isFile(p)) {
          if (!fs.can(p, 'r', ctx.world.user)) {
            ctx.err.push(line(bilingual(`grep: ${f}：Permission denied（權限不足）`, `grep: ${f}: Permission denied`), 'err'));
            code = 2;
            continue;
          }
          list.push(p);
        } else {
          ctx.err.push(line(bilingual(`grep: ${f}：沒有這個檔案或資料夾`, `grep: ${f}: No such file or directory`), 'err'));
          code = 2;
        }
      }
      const showName = list.length > 1 || flags.has('r');
      for (const p of list) sources.push({ name: showName ? relativePath(cwd, p) : null, text: fs.read(p) ?? '' });
    }
    let hits = 0;
    for (const src of sources) {
      let count = 0;
      contentLines(src.text).forEach((l, idx) => {
        if (matches(l) === flags.has('v')) return;
        count++;
        hits++;
        if (flags.has('c')) return;
        const parts: Seg[] = [];
        if (src.name) parts.push({ text: src.name, cls: 'grep-file' }, { text: ':', cls: 'dim' });
        if (flags.has('n')) parts.push({ text: String(idx + 1), cls: 'grep-num' }, { text: ':', cls: 'dim' });
        parts.push(...highlight(l, flags.has('v') ? '' : pattern, ignore));
        ctx.out.push(segs(...parts));
      });
      if (flags.has('c')) ctx.out.push(line(src.name ? `${src.name}:${count}` : String(count)));
    }
    if (code) return code;
    ctx.events.push({ type: 'grep', pattern, piped, hits });
    return hits ? 0 : 1;
  },

  head(ctx, args) {
    return headTail(ctx, args, 'head');
  },

  tail(ctx, args) {
    return headTail(ctx, args, 'tail');
  },

  wc(ctx, args) {
    const { flags, rest, bad } = parseFlags(args, 'lwc');
    if (bad) return badFlag(ctx, 'wc', bad);
    const sources: Array<{ name: string | null; text: string }> = [];
    if (!rest.length) {
      if (ctx.stdin === null) {
        ctx.err.push(line(bilingual('wc: 要給檔案，或接在 | 後面，例如：cat orders.txt | wc -l', "wc: specify a file or pipe in input, for example: cat orders.txt | wc -l"), 'err'));
        return 1;
      }
      sources.push({ name: null, text: ctx.stdin });
    }
    let code = 0;
    for (const f of rest) {
      const p = resolvePath(ctx.world.cwd, f);
      if (!ctx.world.fs.isFile(p)) {
        ctx.err.push(line(bilingual(`wc: ${f}：${ctx.world.fs.isDir(p) ? '是資料夾' : '沒有這個檔案或資料夾'}`, `wc: ${f}: ${ctx.world.fs.isDir(p) ? 'Is a directory' : 'No such file or directory'}`), 'err'));
        code = 1;
        continue;
      }
      if (!ctx.world.fs.can(p, 'r', ctx.world.user)) {
        ctx.err.push(line(bilingual(`wc: ${f}：Permission denied（權限不足）`, `wc: ${f}: Permission denied`), 'err'));
        code = 1;
        continue;
      }
      sources.push({ name: f, text: ctx.world.fs.read(p)! });
    }
    for (const s of sources) {
      const nl = (s.text.match(/\n/g) ?? []).length;
      const words = s.text.split(/\s+/).filter(Boolean).length;
      const chars = byteSize(s.text);
      const nums: number[] = [];
      const any = flags.size > 0;
      if (!any || flags.has('l')) nums.push(nl);
      if (!any || flags.has('w')) nums.push(words);
      if (!any || flags.has('c')) nums.push(chars);
      ctx.out.push(line(nums.join(' ') + (s.name ? ` ${s.name}` : '')));
    }
    return code;
  },

  sort(ctx, args) {
    const { flags, rest, bad } = parseFlags(args, 'nru');
    if (bad) return badFlag(ctx, 'sort', bad);
    const sources: Array<{ name: string | null; text: string }> = [];
    if (!rest.length) {
      if (ctx.stdin === null) {
        ctx.err.push(line(bilingual('sort: 要給檔案，或接在 | 後面，例如：sort names.txt', "sort: specify a file or pipe in input, for example: sort names.txt"), 'err'));
        return 1;
      }
      sources.push({ name: null, text: ctx.stdin });
    } else {
      let code = 0;
      for (const f of rest) {
        const p = resolvePath(ctx.world.cwd, f);
        if (!ctx.world.fs.isFile(p)) {
          ctx.err.push(line(bilingual(`sort: ${f}：${ctx.world.fs.isDir(p) ? '是資料夾' : '沒有這個檔案或資料夾'}`, `sort: ${f}: ${ctx.world.fs.isDir(p) ? 'Is a directory' : 'No such file or directory'}`), 'err'));
          code = 1;
          continue;
        }
        if (!ctx.world.fs.can(p, 'r', ctx.world.user)) {
          ctx.err.push(line(bilingual(`sort: ${f}：Permission denied（權限不足）`, `sort: ${f}: Permission denied`), 'err'));
          code = 1;
          continue;
        }
        sources.push({ name: f, text: ctx.world.fs.read(p)! });
      }
      if (code) return code;
    }
    const cmp = flags.has('n')
      ? (a: string, b: string) => (Number.parseFloat(a) || 0) - (Number.parseFloat(b) || 0) || (a < b ? -1 : a > b ? 1 : 0)
      : (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
    for (const s of sources) {
      let lines = [...contentLines(s.text)].sort(cmp);
      if (flags.has('r')) lines.reverse();
      if (flags.has('u')) lines = [...new Set(lines)];
      for (const l of lines) ctx.out.push(line(l));
    }
    return 0;
  },

  uniq(ctx, args) {
    const { flags, rest, bad } = parseFlags(args, 'cdui');
    if (bad) return badFlag(ctx, 'uniq', bad);
    const sources: Array<{ name: string | null; text: string }> = [];
    if (!rest.length) {
      if (ctx.stdin === null) {
        ctx.err.push(line(bilingual('uniq: 要給檔案，或接在 | 後面，例如：sort names.txt | uniq', "uniq: specify a file or pipe in input, for example: sort names.txt | uniq"), 'err'));
        return 1;
      }
      sources.push({ name: null, text: ctx.stdin });
    } else {
      let code = 0;
      for (const f of rest) {
        const p = resolvePath(ctx.world.cwd, f);
        if (!ctx.world.fs.isFile(p)) {
          ctx.err.push(line(bilingual(`uniq: ${f}：${ctx.world.fs.isDir(p) ? '是資料夾' : '沒有這個檔案或資料夾'}`, `uniq: ${f}: ${ctx.world.fs.isDir(p) ? 'Is a directory' : 'No such file or directory'}`), 'err'));
          code = 1;
          continue;
        }
        if (!ctx.world.fs.can(p, 'r', ctx.world.user)) {
          ctx.err.push(line(bilingual(`uniq: ${f}：Permission denied（權限不足）`, `uniq: ${f}: Permission denied`), 'err'));
          code = 1;
          continue;
        }
        sources.push({ name: f, text: ctx.world.fs.read(p)! });
      }
      if (code) return code;
    }
    for (const s of sources) {
      const groups: Array<{ line: string; count: number }> = [];
      for (const l of contentLines(s.text)) {
        const last = groups[groups.length - 1];
        const same = last && (flags.has('i') ? last.line.toLowerCase() === l.toLowerCase() : last.line === l);
        if (same) last.count++;
        else groups.push({ line: l, count: 1 });
      }
      for (const g of groups) {
        if (flags.has('d') && g.count < 2) continue;
        if (flags.has('u') && g.count > 1) continue;
        ctx.out.push(flags.has('c') ? line(`${String(g.count).padStart(7)} ${g.line}`) : line(g.line));
      }
    }
    return 0;
  },

  tree(ctx, args) {
    const { flags, rest, bad } = parseFlags(args, 'a');
    if (bad) return badFlag(ctx, 'tree', bad);
    const { fs, cwd } = ctx.world;
    const t = rest[0] ?? '.';
    const p = resolvePath(cwd, t);
    if (!fs.isDir(p)) {
      ctx.err.push(line(bilingual(`tree: ${t}：${fs.isFile(p) ? '不是資料夾' : '沒有這個資料夾'}`, `tree: ${t}: ${fs.isFile(p) ? 'Not a directory' : 'No such directory'}`), 'err'));
      return 1;
    }
    if (!fs.can(p, 'r', ctx.world.user)) {
      ctx.err.push(line(bilingual(`tree: ${t}：Permission denied（權限不足）`, `tree: ${t}: Permission denied`), 'err'));
      return 1;
    }
    let dirs = 0;
    let files = 0;
    ctx.out.push(segs({ text: t, cls: 'dir' }));
    const walk = (dir: string, prefix: string) => {
      const entries = fs.children(dir).filter((e) => flags.has('a') || !e.name.startsWith('.'));
      entries.forEach((e, i) => {
        const last = i === entries.length - 1;
        if (e.dir && !fs.can(e.path, 'r', ctx.world.user)) {
          ctx.out.push(segs({ text: prefix + (last ? '└── ' : '├── '), cls: 'dim' }, { text: `${e.name}/ [Permission denied]`, cls: 'err' }));
          dirs++;
          return;
        }
        ctx.out.push(segs({ text: prefix + (last ? '└── ' : '├── '), cls: 'dim' }, { text: e.dir ? e.name + '/' : e.name, cls: e.dir ? 'dir' : 'file' }));
        if (e.dir) {
          dirs++;
          if (e.name !== '.git') walk(e.path, prefix + (last ? '    ' : '│   '));
        } else files++;
      });
    };
    walk(p, '');
    ctx.out.push(line(''));
    ctx.out.push(line(bilingual(`${dirs} 個資料夾，${files} 個檔案`, `Directories: ${dirs}, files: ${files}`), 'dim'));
    ctx.events.push({ type: 'tree', path: p });
    return 0;
  },

  clear(ctx) {
    ctx.effects.clear = true;
    return 0;
  },

  help(ctx, args) {
    const group = args[0] === 'git' || args[0] === 'bash' || args[0] === 'unix' ? args[0] : null;
    const titles = {
      unix: bilingual('UNIX 指令', 'UNIX commands'),
      bash: bilingual('Bash 語法', 'Bash syntax'),
      git: bilingual('Git 指令', 'Git commands'),
      game: bilingual('遊戲指令', 'Game commands'),
    };
    if (!group) ctx.out.push(line(bilingual('只看一類可以輸入 help unix、help bash 或 help git', 'Type help unix, help bash, or help git to filter the list.'), 'dim'));
    for (const g of ['unix', 'bash', 'git', 'game'] as const) {
      if (group && g !== group) continue;
      ctx.out.push(line(`【${titles[g]}】`, 'info'));
      for (const d of COMMAND_DOCS.filter((x) => x.group === g)) {
        ctx.out.push(docListLine(d, 26));
      }
    }
    ctx.out.push(line(bilingual('想看單一指令的說明，直接點上面的指令，或輸入 man 指令，例如：man ls', 'Select a command or type man <command>, for example: man ls.'), 'hint'));
    ctx.effects.help = true;
    return 0;
  },

  man(ctx, args) {
    const name = args.join(' ').trim();
    const r = manLines(name);
    ctx.out.push(...r.out);
    ctx.err.push(...r.err);
    if (r.err.length) return 1;
    if (r.doc) ctx.events.push({ type: 'extra', name: 'man', args: [name], ok: true });
    return 0;
  },

  tldr(ctx, args) {
    ctx.effects.tldr = true;
    const r = tldrLines(args.join(' '));
    ctx.out.push(...r.out);
    ctx.err.push(...r.err);
    return r.err.length ? 1 : 0;
  },

  hint(ctx) {
    ctx.effects.hint = true;
    return 0;
  },

  edit(ctx, args) {
    const t = args[0];
    if (!t) {
      ctx.err.push(line(bilingual('edit: 要編輯哪個檔案？例如：edit menu.txt', "edit: specify a file, for example: edit menu.txt"), 'err'));
      return 1;
    }
    const p = resolvePath(ctx.world.cwd, t);
    if (ctx.world.fs.isDir(p)) {
      ctx.err.push(line(bilingual(`edit: ${t}：是資料夾`, `edit: ${t}: Is a directory`), 'err'));
      return 1;
    }
    if (!ctx.world.fs.isDir(dirname(p))) {
      ctx.err.push(line(bilingual(`edit: ${t}：上層資料夾不存在`, `edit: ${t}: Parent directory does not exist`), 'err'));
      return 1;
    }
    if (ctx.world.fs.exists(p) && isProtectedFor(ctx.world, p, 'overwrite')) {
      ctx.err.push(line(protectMessage('edit', t, false, 'overwrite'), 'err'));
      return 1;
    }
    ctx.effects.edit = p;
    ctx.events.push({ type: 'edit', path: p });
    return 0;
  },

  whoami(ctx) {
    const u = ctx.world.user ?? 'apprentice';
    ctx.out.push(line(u));
    const desc =
      u === 'root'
        ? bilingual('（阿爾文國王最高權限身分）', ' (King Alwin, the superuser)')
        : u === 'guard'
          ? bilingual('（守望塔衛兵身分）', ' (Watchtower guard)')
          : bilingual('（指令王國 Shellandia 的見習咒語學徒）', ' (Apprentice of Shellandia)');
    ctx.out.push(line(desc, 'dim'));
    return 0;
  },

  git(ctx, args) {
    return runGit(ctx, args);
  },

  ...EXTRA_COMMANDS,
};

COMMANDS['apt-get'] = EXTRA_COMMANDS.apt;
COMMANDS.gunzip = (ctx, args) => EXTRA_COMMANDS.gzip(ctx, ['-d', ...args]);

COMMANDS.vim = (ctx, args) => {
  const batchCmds: string[] = [];
  let target: string | undefined;
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === '-c' && i + 1 < args.length) {
      batchCmds.push(args[++i]);
    } else if (a.startsWith('-c') && a.length > 2) {
      batchCmds.push(a.slice(2));
    } else if (a.startsWith('-') && a !== '-') {
      continue;
    } else if (!target) {
      target = a;
    }
  }
  if (!target) {
    ctx.err.push(line(bilingual('vim: 要開啟哪個檔案？例如：vim scroll.txt', "vim: specify a file, for example: vim scroll.txt"), 'err'));
    return 1;
  }
  const p = resolvePath(ctx.world.cwd, target);
  if (ctx.world.fs.isDir(p)) {
    ctx.err.push(line(bilingual(`vim: ${target}：是資料夾`, `vim: ${target}: Is a directory`), 'err'));
    return 1;
  }
  if (!ctx.world.fs.isDir(dirname(p))) {
    ctx.err.push(line(bilingual(`vim: ${target}：上層資料夾不存在`, `vim: ${target}: Parent directory does not exist`), 'err'));
    return 1;
  }
  const exists = ctx.world.fs.exists(p);
  const protectedOverwrite = exists && isProtectedFor(ctx.world, p, 'overwrite');
  const isRoot = (ctx.world.user ?? 'apprentice') === 'root';
  const mode = exists ? ctx.world.fs.mode(p) : 0o644;
  const readonly = exists && !isRoot && (mode & 0o200) === 0;

  if (batchCmds.length > 0) {
    const res = runVimBatch(
      {
        path: p,
        displayName: target,
        content: exists ? (ctx.world.fs.read(p) ?? '') : '',
        isNew: !exists,
        readonly,
        protectedOverwrite,
      },
      batchCmds,
    );
    if (!res.ok) {
      ctx.err.push(line(res.message || bilingual('vim: 執行失敗', 'vim: command failed'), 'err'));
      return 1;
    }
    if (res.saved) {
      ctx.world.fs.write(p, res.content);
      ctx.events.push({ type: 'write', path: p, append: false });
    }
    ctx.events.push({ type: 'vim', path: p, saved: res.saved, forcedQuit: res.forcedQuit, actions: res.actions });
    if (res.message) ctx.out.push(line(res.message, 'dim'));
    return 0;
  }

  ctx.effects.vim = p;
  return 0;
};
COMMANDS.vi = COMMANDS.vim;

for (const editor of ['nano', 'code', 'emacs', 'notepad']) {
  COMMANDS[editor] = (ctx, args) => {
    ctx.err.push(line(bilingual(`這個遊戲支援 vim 符文刻台或 edit 編輯視窗${args[0] ? `，已先幫你用 edit ${args[0]} 開啟` : '，例如：vim scroll.txt 或 edit menu.txt'}`, `Use vim or edit to open a file${args[0] ? `. Opened ${args[0]} with edit.` : ', for example: vim scroll.txt or edit menu.txt.'}`), 'hint'));
    return args[0] ? COMMANDS.edit(ctx, args) : 1;
  };
}

function headTail(ctx: Ctx, args: string[], name: 'head' | 'tail'): number {
  let n = 10;
  const rest: string[] = [];
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === '-n') n = Number(args[++i]);
    else if (/^-\d+$/.test(a)) n = Number(a.slice(1));
    else if (/^-n\d+$/.test(a)) n = Number(a.slice(2));
    else rest.push(a);
  }
  if (!Number.isFinite(n) || n < 0) {
    ctx.err.push(line(bilingual(`${name}: 行數要是正整數，例如：${name} -n 3 orders.txt`, `${name}: line count must be a positive integer, for example: ${name} -n 3 orders.txt`), 'err'));
    return 1;
  }
  let text: string | null = null;
  if (rest.length) {
    const p = resolvePath(ctx.world.cwd, rest[0]);
    if (!ctx.world.fs.isFile(p)) {
      ctx.err.push(line(bilingual(`${name}: ${rest[0]}：${ctx.world.fs.isDir(p) ? '是資料夾' : '沒有這個檔案或資料夾'}`, `${name}: ${rest[0]}: ${ctx.world.fs.isDir(p) ? 'Is a directory' : 'No such file or directory'}`), 'err'));
      return 1;
    }
    if (!ctx.world.fs.can(p, 'r', ctx.world.user)) {
      ctx.err.push(line(bilingual(`${name}: ${rest[0]}：Permission denied（權限不足）`, `${name}: ${rest[0]}: Permission denied`), 'err'));
      return 1;
    }
    text = ctx.world.fs.read(p)!;
    ctx.events.push({ type: 'read', path: p });
  } else text = ctx.stdin;
  if (text === null) {
    ctx.err.push(line(bilingual(`${name}: 要給檔案，例如：${name} -n 3 orders.txt`, `${name}: specify a file, for example: ${name} -n 3 orders.txt`), 'err'));
    return 1;
  }
  const all = contentLines(text);
  const pick = name === 'head' ? all.slice(0, n) : all.slice(Math.max(0, all.length - n));
  for (const l of pick) ctx.out.push(line(l));
  return 0;
}

function moveOrCopy(ctx: Ctx, rest: string[], name: 'mv' | 'cp', recursive: boolean): number {
  const verb = name === 'mv' ? '搬移' : '複製';
  const enVerb = name === 'mv' ? 'move' : 'copy';
  if (rest.length < 2) {
    ctx.err.push(line(bilingual(`${name}: 要給來源和目的地，例如：${name} tea.txt recipes/`, `${name}: specify a source and destination, for example: ${name} tea.txt recipes/`), 'err'));
    return 1;
  }
  const { fs } = ctx.world;
  const dst = rest[rest.length - 1];
  const dstPath = resolvePath(ctx.world.cwd, dst);
  const srcs = rest.slice(0, -1);
  if (fs.notDirInPath(ctx.world.cwd, dst) || (dst.endsWith('/') && dst !== '/' && !fs.isDir(dstPath))) {
    ctx.err.push(line(bilingual(`${name}: 無法${verb}到 '${dst}'：不是資料夾`, `${name}: cannot ${enVerb} to '${dst}': Not a directory`), 'err'));
    return 1;
  }
  if (srcs.length > 1 && !fs.isDir(dstPath)) {
    ctx.err.push(line(bilingual(`${name}: 一次${verb}好幾個時，目的地 '${dst}' 必須是已經存在的資料夾`, `${name}: destination '${dst}' must be an existing directory for multiple sources`), 'err'));
    return 1;
  }
  let code = 0;
  for (const src of srcs) {
    const sp = resolvePath(ctx.world.cwd, src);
    if (!fs.exists(sp)) {
      ctx.err.push(line(bilingual(`${name}: 無法${verb} '${src}'：沒有這個檔案或資料夾`, `${name}: cannot ${enVerb} '${src}': No such file or directory`), 'err'));
      code = 1;
      continue;
    }
    if (name === 'cp' && fs.isDir(sp) && !recursive) {
      ctx.err.push(line(bilingual(`cp: 略過資料夾 '${src}'（複製資料夾要加 -r）`, `cp: skipping directory '${src}' (use -r to copy directories)`), 'err'));
      code = 1;
      continue;
    }
    if (isInside(HOME, sp)) {
      ctx.err.push(line(bilingual(`${name}: 為了安全，遊戲不讓你${verb}整個家目錄`, `${name}: the simulation does not allow you to ${enVerb} the entire home directory`), 'err'));
      code = 1;
      continue;
    }
    if (name === 'mv' && isProtectedFor(ctx.world, sp, 'move')) {
      ctx.err.push(line(protectMessage('mv', src, fs.isDir(sp), 'move'), 'err'));
      code = 1;
      continue;
    }
    const target = fs.isDir(dstPath) ? join(dstPath, basename(sp)) : dstPath;
    if (target === sp) {
      ctx.err.push(line(bilingual(`${name}: '${src}' 和 '${dst}' 是同一個檔案`, `${name}: '${src}' and '${dst}' are the same file`), 'err'));
      code = 1;
      continue;
    }
    if (fs.isDir(sp) && isInside(target, sp)) {
      ctx.err.push(line(bilingual(`${name}: 不能把 '${src}' ${verb}到它自己裡面`, `${name}: cannot ${enVerb} '${src}' into itself`), 'err'));
      code = 1;
      continue;
    }
    if (!fs.isDir(dirname(target))) {
      ctx.err.push(line(bilingual(`${name}: 無法${verb}到 '${dst}'：上層資料夾不存在`, `${name}: cannot ${enVerb} to '${dst}': Parent directory does not exist`), 'err'));
      code = 1;
      continue;
    }
    // 權限：cp 要能讀來源（資料夾就是裡面每個檔案）；mv 要能改來源所在的資料夾；
    // 目的地：cp 蓋掉既有檔案要能寫那個檔案，其他情況要能寫目的地資料夾
    const user = ctx.world.user;
    if (name === 'cp') {
      const sources = fs.isDir(sp) ? [sp, ...[...fs.files.keys()].filter((f) => isInside(f, sp))] : [sp];
      const unreadable = sources.find((f) => !fs.can(f, 'r', user));
      if (unreadable) {
        ctx.err.push(line(bilingual(`cp: 無法開啟 '${displayPath(unreadable)}' 讀取：Permission denied（權限不足）`, `cp: cannot read '${displayPath(unreadable)}': Permission denied`), 'err'));
        code = 1;
        continue;
      }
    } else if (!fs.can(dirname(sp), 'w', user)) {
      ctx.err.push(line(bilingual(`mv: 無法搬移 '${src}'：Permission denied（來源所在的資料夾沒有寫入權限）`, `mv: cannot move '${src}': Permission denied (the source directory is not writable)`), 'err'));
      code = 1;
      continue;
    }
    const overwriteFile = name === 'cp' && fs.isFile(target);
    if (overwriteFile ? !fs.can(target, 'w', user) : !fs.can(dirname(target), 'w', user)) {
      ctx.err.push(line(bilingual(`${name}: 無法${verb}到 '${displayPath(target)}'：Permission denied（權限不足）`, `${name}: cannot ${enVerb} to '${displayPath(target)}': Permission denied`), 'err'));
      code = 1;
      continue;
    }
    if (fs.exists(target)) {
      if (fs.isDir(target) || fs.isDir(sp)) {
        ctx.err.push(line(bilingual(`${name}: 無法${verb}：'${displayPath(target)}' 已經存在`, `${name}: cannot ${enVerb}: '${displayPath(target)}' already exists`), 'err'));
        code = 1;
        continue;
      }
      if (isProtectedFor(ctx.world, target, 'overwrite')) {
        ctx.err.push(line(protectMessage(name, displayPath(target), false, 'overwrite'), 'err'));
        code = 1;
        continue;
      }
      fs.remove(target);
    }
    if (name === 'mv') {
      fs.move(sp, target);
      if (isInside(ctx.world.cwd, sp)) ctx.world.cwd = join(target, relativeTo(sp, ctx.world.cwd));
      const git = ctx.world.git;
      if (git && isInside(git.root, sp)) git.root = join(target, relativeTo(sp, git.root));
      ctx.events.push({ type: 'mv', from: sp, to: target });
    } else {
      fs.copy(sp, target);
      ctx.events.push({ type: 'cp', from: sp, to: target });
    }
  }
  return code;
}

/** 將 POSIX 基本正規表示式（BRE）轉成 JS RegExp 字串：未跳脫的 (){}+?| 視為字面，\+ \? \| \( \) \{ \} 視為運算子。 */
function breToJsRegex(pat: string): string {
  let out = '';
  let inClass = false;
  for (let i = 0; i < pat.length; i++) {
    const ch = pat[i];
    if (inClass) {
      out += ch;
      if (ch === '\\' && i + 1 < pat.length) {
        out += pat[++i];
      } else if (ch === ']') {
        inClass = false;
      }
      continue;
    }
    if (ch === '[') {
      inClass = true;
      out += ch;
      if (pat[i + 1] === '^') out += pat[++i];
      if (pat[i + 1] === ']') out += pat[++i];
      continue;
    }
    if (ch === '\\' && i + 1 < pat.length) {
      const next = pat[++i];
      if ('(){}+?|'.includes(next)) out += next;
      else out += '\\' + next;
      continue;
    }
    if ('(){}+?|'.includes(ch)) out += '\\' + ch;
    else out += ch;
  }
  return out;
}

function highlight(text: string, pattern: string, ignore: boolean): Seg[] {
  if (!pattern) return [{ text }];
  const parts: Seg[] = [];
  const hay = ignore ? text.toLowerCase() : text;
  const needle = ignore ? pattern.toLowerCase() : pattern;
  let i = 0;
  while (i <= text.length) {
    const j = hay.indexOf(needle, i);
    if (j < 0) break;
    if (j > i) parts.push({ text: text.slice(i, j) });
    parts.push({ text: text.slice(j, j + pattern.length), cls: 'match' });
    i = j + pattern.length;
  }
  if (i < text.length) parts.push({ text: text.slice(i) });
  return parts;
}

function conflictLine(l: string): OutLine {
  if (/^(<<<<<<< |=======$|>>>>>>> )/.test(l)) return line(l, 'warn');
  return line(l);
}

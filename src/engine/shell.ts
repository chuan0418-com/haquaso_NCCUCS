/** 模擬的 UNIX shell：解析指令列（引號、管線、>、>>、&&、;、萬用字元）並執行指令。 */
import { COMMAND_DOCS, UNIX_COMMANDS, WINDOWS_ALIASES, suggest } from './docs';
import { runGit, syncGitDir } from './gitcmd';
import { HOME, basename, dirname, displayPath, isInside, join, relativePath, relativeTo, resolvePath } from './path';
import type { Ctx, Effects, GameEvent, OutLine, Seg, World } from './types';
import { line, segs } from './types';

interface Token {
  text: string;
  quoted: boolean;
  glob: boolean;
  op?: '|' | '>' | '>>' | '&&' | ';';
}

interface SimpleCmd {
  argv: Token[];
  redirect: { append: boolean; target: string } | null;
}

interface Chain {
  pipeline: SimpleCmd[];
  next: '&&' | ';' | null;
}

const OPEN_QUOTES: Record<string, string> = { '"': '"', "'": "'", '“': '”', '”': '”', '‘': '’', '’': '’', '„': '“' };

export function tokenize(input: string): Token[] | { error: string } {
  const tokens: Token[] = [];
  let cur: Token | null = null;
  const push = () => {
    if (cur) tokens.push(cur);
    cur = null;
  };
  const word = (): Token => (cur ??= { text: '', quoted: false, glob: false });
  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (/\s|　/.test(ch)) {
      push();
      continue;
    }
    const close = OPEN_QUOTES[ch];
    if (close) {
      const w = word();
      w.quoted = true;
      let j = i + 1;
      let buf = '';
      while (j < input.length && input[j] !== close && !(close === '”' && input[j] === '“')) {
        if (ch === '"' && input[j] === '\\' && j + 1 < input.length) {
          buf += input[j + 1];
          j += 2;
          continue;
        }
        buf += input[j++];
      }
      if (j >= input.length) return { error: '引號沒有成對，請檢查 " 或 \' 有沒有關起來' };
      w.text += buf;
      i = j;
      continue;
    }
    if (ch === '\\' && i + 1 < input.length) {
      word().text += input[++i];
      continue;
    }
    if (ch === '|') {
      push();
      if (input[i + 1] === '|') return { error: '這個遊戲不支援 ||，可以用 && 或 ;' };
      tokens.push({ text: '|', quoted: false, glob: false, op: '|' });
      continue;
    }
    if (ch === '>') {
      push();
      if (input[i + 1] === '>') {
        i++;
        tokens.push({ text: '>>', quoted: false, glob: false, op: '>>' });
      } else tokens.push({ text: '>', quoted: false, glob: false, op: '>' });
      continue;
    }
    if (ch === '&') {
      push();
      if (input[i + 1] === '&') {
        i++;
        tokens.push({ text: '&&', quoted: false, glob: false, op: '&&' });
        continue;
      }
      return { error: '這個遊戲不支援背景執行（&）' };
    }
    if (ch === ';') {
      push();
      tokens.push({ text: ';', quoted: false, glob: false, op: ';' });
      continue;
    }
    if (ch === '<') return { error: '這個遊戲不支援 < 輸入導向，可以改用 cat 檔案 | 指令' };
    const w = word();
    w.text += ch;
    if (ch === '*' || ch === '?') w.glob = true;
  }
  push();
  return tokens;
}

function parse(tokens: Token[]): Chain[] | { error: string } {
  const chains: Chain[] = [];
  let pipeline: SimpleCmd[] = [];
  let cmd: SimpleCmd = { argv: [], redirect: null };
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    if (!t.op) {
      cmd.argv.push(t);
      continue;
    }
    if (t.op === '>' || t.op === '>>') {
      const target = tokens[i + 1];
      if (!target || target.op) return { error: `${t.op} 後面要接檔名，例如 echo 你好 ${t.op} hello.txt` };
      cmd.redirect = { append: t.op === '>>', target: target.text };
      i++;
      continue;
    }
    if (!cmd.argv.length) return { error: `${t.op} 前面少了指令` };
    pipeline.push(cmd);
    cmd = { argv: [], redirect: null };
    if (t.op === '|') continue;
    chains.push({ pipeline, next: t.op });
    pipeline = [];
  }
  if (cmd.argv.length) pipeline.push(cmd);
  else if (cmd.redirect) return { error: '少了指令' };
  else if (pipeline.length) return { error: '| 後面少了指令' };
  if (pipeline.length) chains.push({ pipeline, next: null });
  return chains;
}

function globToRegex(seg: string): RegExp {
  const re = seg.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.');
  return new RegExp(`^${re}$`);
}

function expandGlob(world: World, pattern: string): string[] {
  let display: string[] = [];
  let abs = world.cwd;
  let rooted = '';
  let rest = pattern;
  if (pattern.startsWith('/')) {
    abs = '/';
    rooted = '/';
    rest = pattern.slice(1);
  } else if (pattern === '~' || pattern.startsWith('~/')) {
    abs = HOME;
    rooted = '~/';
    rest = pattern.slice(2);
  }
  const segments = rest.split('/').filter(Boolean);
  let partials: Array<{ display: string[]; abs: string }> = [{ display, abs }];
  for (const seg of segments) {
    const next: typeof partials = [];
    for (const p of partials) {
      if (seg.includes('*') || seg.includes('?')) {
        if (!world.fs.isDir(p.abs)) continue;
        const re = globToRegex(seg);
        for (const e of world.fs.children(p.abs)) {
          if (e.name.startsWith('.') && !seg.startsWith('.')) continue;
          if (re.test(e.name)) next.push({ display: [...p.display, e.name], abs: e.path });
        }
      } else next.push({ display: [...p.display, seg], abs: join(p.abs, seg) });
    }
    partials = next;
  }
  const hits = partials.filter((p) => world.fs.exists(p.abs)).map((p) => rooted + p.display.join('/'));
  return hits.length ? hits.sort() : [pattern];
}

export interface RunResult {
  lines: OutLine[];
  events: GameEvent[];
  effects: Effects;
  ok: boolean;
}

/** 執行使用者輸入的一整行。 */
export function runLine(world: World, input: string): RunResult {
  const result: RunResult = { lines: [], events: [], effects: {}, ok: true };
  const trimmed = input.trim();
  if (!trimmed) return result;
  const tokens = tokenize(trimmed);
  if ('error' in tokens) {
    result.lines.push(line(tokens.error, 'err'));
    result.ok = false;
    return result;
  }
  const chains = parse(tokens);
  if ('error' in chains) {
    result.lines.push(line(chains.error, 'err'));
    result.ok = false;
    return result;
  }
  let lastCode = 0;
  for (let c = 0; c < chains.length; c++) {
    const { pipeline } = chains[c];
    if (c > 0 && chains[c - 1].next === '&&' && lastCode !== 0) break;
    if (pipeline.length > 1) result.events.push({ type: 'pipe', commands: pipeline.map((p) => p.argv[0]?.text ?? '') });
    let stdin: string | null = null;
    for (let i = 0; i < pipeline.length; i++) {
      const cmd = pipeline[i];
      const isLast = i === pipeline.length - 1;
      const argv: string[] = [];
      for (const t of cmd.argv) {
        if (t.glob && !t.quoted) argv.push(...expandGlob(world, t.text));
        else argv.push(t.text);
      }
      const ctx: Ctx & { tty: boolean } = {
        world,
        stdin,
        out: [],
        err: [],
        events: result.events,
        effects: result.effects,
        tty: isLast && !cmd.redirect,
      };
      lastCode = exec(ctx, argv);
      result.lines.push(...ctx.err);
      const text = ctx.out.map((l) => l.text).join('\n') + (ctx.out.length ? '\n' : '');
      if (cmd.redirect) {
        if (!redirect(world, cmd.redirect.target, text, cmd.redirect.append, result)) lastCode = 1;
        stdin = '';
      } else if (isLast) result.lines.push(...ctx.out);
      else stdin = text;
    }
  }
  syncGitDir(world);
  result.ok = lastCode === 0;
  return result;
}

function redirect(world: World, target: string, text: string, append: boolean, result: RunResult): boolean {
  const p = resolvePath(world.cwd, target);
  if (world.fs.isDir(p)) {
    result.lines.push(line(`bash: ${target}：是資料夾，不能寫入`, 'err'));
    return false;
  }
  if (!world.fs.isDir(dirname(p))) {
    result.lines.push(line(`bash: ${target}：沒有這個檔案或資料夾（上層資料夾不存在）`, 'err'));
    return false;
  }
  if (world.git && isInside(p, join(world.git.root, '.git'))) {
    result.lines.push(line(`bash: ${target}：.git 裡的檔案由 Git 管理，這個遊戲不讓你直接改`, 'err'));
    return false;
  }
  const before = append ? (world.fs.read(p) ?? '') : '';
  world.fs.write(p, before + text);
  result.events.push({ type: 'write', path: p, append });
  return true;
}

type Cmd = (ctx: Ctx & { tty: boolean }, args: string[]) => number;

interface Flags {
  flags: Set<string>;
  rest: string[];
  bad: string | null;
}

function parseFlags(args: string[], allowed: string): Flags {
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

function badFlag(ctx: Ctx, cmd: string, f: string): number {
  ctx.err.push(line(`${cmd}: 不支援的選項 -- '${f}'（輸入 man ${cmd} 看用法）`, 'err'));
  return 2;
}

function contentLines(text: string): string[] {
  if (text === '') return [];
  return (text.endsWith('\n') ? text.slice(0, -1) : text).split('\n');
}

function byteSize(text: string): number {
  return new TextEncoder().encode(text).length;
}

const COMMANDS: Record<string, Cmd> = {
  pwd(ctx) {
    ctx.out.push(line(ctx.world.cwd));
    ctx.events.push({ type: 'pwd' });
    return 0;
  },

  ls(ctx, args) {
    const { flags, rest, bad } = parseFlags(args, 'alh1');
    if (bad) return badFlag(ctx, 'ls', bad);
    const { fs, cwd } = ctx.world;
    const all = flags.has('a');
    const long = flags.has('l');
    const targets = rest.length ? rest : ['.'];
    let code = 0;
    const fileHits: Array<{ name: string; path: string }> = [];
    const dirHits: Array<{ label: string; path: string }> = [];
    for (const t of targets) {
      const p = resolvePath(cwd, t);
      if (!fs.exists(p)) {
        ctx.err.push(line(`ls: 無法存取 '${t}'：沒有這個檔案或資料夾`, 'err'));
        code = 2;
      } else if (fs.isFile(p)) fileHits.push({ name: t, path: p });
      else dirHits.push({ label: t, path: p });
    }
    const render = (entries: Array<{ name: string; path: string; dir: boolean }>) => {
      if (long) {
        for (const e of entries) {
          const size = e.dir ? '-' : String(byteSize(fs.read(e.path) ?? ''));
          const perm = e.dir ? 'drwxr-xr-x' : '-rw-r--r--';
          ctx.out.push(segs({ text: `${perm}  ${size.padStart(4)}  `, cls: 'dim' }, { text: e.dir ? e.name + '/' : e.name, cls: e.dir ? 'dir' : e.name.startsWith('.') ? 'hidden' : 'file' }));
        }
        return;
      }
      if (!ctx.tty) {
        for (const e of entries) ctx.out.push(line(e.name));
        return;
      }
      if (!entries.length) return;
      const parts: Seg[] = [];
      entries.forEach((e, i) => {
        if (i) parts.push({ text: '  ' });
        parts.push({ text: e.dir ? e.name + '/' : e.name, cls: e.dir ? 'dir' : e.name.startsWith('.') ? 'hidden' : 'file' });
      });
      ctx.out.push(segs(...parts));
    };
    if (fileHits.length) render(fileHits.map((f) => ({ ...f, dir: false })));
    dirHits.forEach((d, i) => {
      ctx.events.push({ type: 'ls', path: d.path, all, long });
      if (targets.length > 1) {
        if (i || fileHits.length) ctx.out.push(line(''));
        ctx.out.push(line(`${d.label}:`));
      }
      let entries = fs.children(d.path).filter((e) => all || !e.name.startsWith('.'));
      if (all) entries = [{ name: '.', path: d.path, dir: true }, { name: '..', path: dirname(d.path), dir: true }, ...entries];
      if (!entries.length && ctx.tty) ctx.out.push(line('（這個資料夾是空的）', 'dim'));
      render(entries);
    });
    return code;
  },

  cd(ctx, args) {
    if (args.length > 1) {
      ctx.err.push(line('cd: 參數太多，一次只能去一個地方', 'err'));
      return 1;
    }
    const t = args[0] ?? '~';
    if (t === '-') {
      ctx.err.push(line('cd: 這個遊戲不支援 cd -，請直接寫出要去的資料夾', 'err'));
      return 1;
    }
    const p = resolvePath(ctx.world.cwd, t);
    if (!ctx.world.fs.exists(p)) {
      ctx.err.push(line(`cd: ${t}：沒有這個檔案或資料夾`, 'err'));
      return 1;
    }
    if (!ctx.world.fs.isDir(p)) {
      ctx.err.push(line(`cd: ${t}：不是資料夾（想看內容請用 cat）`, 'err'));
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
      ctx.err.push(line('cat: 要告訴我看哪個檔案，例如：cat note.txt', 'err'));
      return 1;
    }
    let code = 0;
    for (const t of args) {
      const p = resolvePath(cwd, t);
      if (fs.isDir(p)) {
        ctx.err.push(line(`cat: ${t}：是資料夾（用 ls ${t} 看裡面有什麼）`, 'err'));
        code = 1;
      } else if (!fs.isFile(p)) {
        ctx.err.push(line(`cat: ${t}：沒有這個檔案或資料夾`, 'err'));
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
      ctx.err.push(line('mkdir: 要給資料夾名稱，例如：mkdir recipes', 'err'));
      return 1;
    }
    const { fs, cwd } = ctx.world;
    let code = 0;
    for (const t of rest) {
      const p = resolvePath(cwd, t);
      if (fs.exists(p)) {
        if (flags.has('p') && fs.isDir(p)) continue;
        ctx.err.push(line(`mkdir: 無法建立資料夾 '${t}'：已經有同名的${fs.isDir(p) ? '資料夾' : '檔案'}`, 'err'));
        code = 1;
        continue;
      }
      if (!flags.has('p') && !fs.isDir(dirname(p))) {
        ctx.err.push(line(`mkdir: 無法建立資料夾 '${t}'：上層資料夾不存在（可以加 -p 一起建立）`, 'err'));
        code = 1;
        continue;
      }
      fs.mkdirp(p);
      ctx.events.push({ type: 'mkdir', path: p });
    }
    return code;
  },

  touch(ctx, args) {
    if (!args.length) {
      ctx.err.push(line('touch: 要給檔名，例如：touch menu.txt', 'err'));
      return 1;
    }
    const { fs, cwd } = ctx.world;
    let code = 0;
    for (const t of args) {
      const p = resolvePath(cwd, t);
      if (fs.exists(p)) continue;
      if (!fs.isDir(dirname(p))) {
        ctx.err.push(line(`touch: 無法建立 '${t}'：上層資料夾不存在`, 'err'));
        code = 1;
        continue;
      }
      fs.write(p, '');
      ctx.events.push({ type: 'touch', path: p });
    }
    return code;
  },

  echo(ctx, args) {
    const text = (args[0] === '-n' ? args.slice(1) : args).join(' ');
    ctx.out.push(line(text));
    return 0;
  },

  rm(ctx, args) {
    const { flags, rest, bad } = parseFlags(args, 'rRfi');
    if (bad) return badFlag(ctx, 'rm', bad);
    if (!rest.length) {
      ctx.err.push(line('rm: 要給要刪除的檔案，例如：rm old.txt', 'err'));
      return 1;
    }
    const { fs } = ctx.world;
    let code = 0;
    for (const t of rest) {
      const p = resolvePath(ctx.world.cwd, t);
      if (isInside(HOME, p)) {
        ctx.err.push(line(`rm: 為了安全，遊戲不讓你刪除 '${t}'（那可是整個家目錄！）`, 'err'));
        code = 1;
        continue;
      }
      if (!fs.exists(p)) {
        if (!flags.has('f')) {
          ctx.err.push(line(`rm: 無法刪除 '${t}'：沒有這個檔案或資料夾`, 'err'));
          code = 1;
        }
        continue;
      }
      if (fs.isDir(p) && !flags.has('r')) {
        ctx.err.push(line(`rm: 無法刪除 '${t}'：是資料夾（刪資料夾要用 rm -r）`, 'err'));
        code = 1;
        continue;
      }
      if (isInside(ctx.world.cwd, p)) {
        ctx.world.cwd = dirname(p);
        ctx.err.push(line(`（你原本所在的資料夾被刪掉了，已經退回 ${displayPath(ctx.world.cwd)}）`, 'dim'));
      }
      fs.remove(p);
      ctx.events.push({ type: 'rm', path: p });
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
    const { flags, rest, bad } = parseFlags(args, 'inrRvc');
    if (bad) return badFlag(ctx, 'grep', bad);
    const pattern = rest[0];
    if (pattern === undefined) {
      ctx.err.push(line('grep: 要給關鍵字，例如：grep 珍珠 orders.txt', 'err'));
      return 2;
    }
    const { fs, cwd } = ctx.world;
    const ignore = flags.has('i');
    const matches = (s: string) => (ignore ? s.toLowerCase().includes(pattern.toLowerCase()) : s.includes(pattern));
    let files = rest.slice(1);
    const sources: Array<{ name: string | null; text: string }> = [];
    let code = 0;
    const piped = !files.length && ctx.stdin !== null;
    if (piped) sources.push({ name: null, text: ctx.stdin! });
    else {
      if (!files.length) {
        if (!flags.has('r')) {
          ctx.err.push(line('grep: 要指定在哪裡找，例如：grep 珍珠 orders.txt，或 grep -r 珍珠 .', 'err'));
          return 2;
        }
        files = ['.'];
      }
      const list: string[] = [];
      for (const f of files) {
        const p = resolvePath(cwd, f);
        if (fs.isDir(p)) {
          if (!flags.has('r')) {
            ctx.err.push(line(`grep: ${f}：是資料夾（要搜尋整個資料夾請加 -r）`, 'err'));
            code = 2;
            continue;
          }
          for (const file of [...fs.files.keys()].filter((x) => isInside(x, p) && !x.includes('/.git/')).sort()) list.push(file);
        } else if (fs.isFile(p)) list.push(p);
        else {
          ctx.err.push(line(`grep: ${f}：沒有這個檔案或資料夾`, 'err'));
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
    ctx.events.push({ type: 'grep', pattern, piped, hits });
    if (code) return code;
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
        ctx.err.push(line('wc: 要給檔案，或接在 | 後面，例如：cat orders.txt | wc -l', 'err'));
        return 1;
      }
      sources.push({ name: null, text: ctx.stdin });
    }
    let code = 0;
    for (const f of rest) {
      const p = resolvePath(ctx.world.cwd, f);
      if (!ctx.world.fs.isFile(p)) {
        ctx.err.push(line(`wc: ${f}：${ctx.world.fs.isDir(p) ? '是資料夾' : '沒有這個檔案或資料夾'}`, 'err'));
        code = 1;
        continue;
      }
      sources.push({ name: f, text: ctx.world.fs.read(p)! });
    }
    for (const s of sources) {
      const nl = (s.text.match(/\n/g) ?? []).length;
      const words = s.text.split(/\s+/).filter(Boolean).length;
      const chars = [...s.text].length;
      const nums: number[] = [];
      const any = flags.size > 0;
      if (!any || flags.has('l')) nums.push(nl);
      if (!any || flags.has('w')) nums.push(words);
      if (!any || flags.has('c')) nums.push(chars);
      ctx.out.push(line(nums.join(' ') + (s.name ? ` ${s.name}` : '')));
    }
    return code;
  },

  tree(ctx, args) {
    const { flags, rest, bad } = parseFlags(args, 'a');
    if (bad) return badFlag(ctx, 'tree', bad);
    const { fs, cwd } = ctx.world;
    const t = rest[0] ?? '.';
    const p = resolvePath(cwd, t);
    if (!fs.isDir(p)) {
      ctx.err.push(line(`tree: ${t}：${fs.isFile(p) ? '不是資料夾' : '沒有這個資料夾'}`, 'err'));
      return 1;
    }
    let dirs = 0;
    let files = 0;
    ctx.out.push(segs({ text: t, cls: 'dir' }));
    const walk = (dir: string, prefix: string) => {
      const entries = fs.children(dir).filter((e) => flags.has('a') || !e.name.startsWith('.'));
      entries.forEach((e, i) => {
        const last = i === entries.length - 1;
        ctx.out.push(segs({ text: prefix + (last ? '└── ' : '├── '), cls: 'dim' }, { text: e.dir ? e.name + '/' : e.name, cls: e.dir ? 'dir' : 'file' }));
        if (e.dir) {
          dirs++;
          if (e.name !== '.git') walk(e.path, prefix + (last ? '    ' : '│   '));
        } else files++;
      });
    };
    walk(p, '');
    ctx.out.push(line(''));
    ctx.out.push(line(`${dirs} 個資料夾，${files} 個檔案`, 'dim'));
    ctx.events.push({ type: 'tree', path: p });
    return 0;
  },

  clear(ctx) {
    ctx.effects.clear = true;
    return 0;
  },

  help(ctx, args) {
    const group = args[0] === 'git' ? 'git' : null;
    const titles: Record<string, string> = { unix: 'UNIX 指令', git: 'Git 指令', game: '遊戲指令' };
    for (const g of ['unix', 'git', 'game'] as const) {
      if (group && g !== group) continue;
      ctx.out.push(line(`【${titles[g]}】`, 'info'));
      for (const d of COMMAND_DOCS.filter((x) => x.group === g)) {
        ctx.out.push(segs({ text: '  ' + d.usage.padEnd(26), cls: 'cmd-name' }, { text: d.desc, cls: 'dim' }));
      }
    }
    ctx.out.push(line('想看單一指令的說明，輸入 man 指令，例如：man ls', 'hint'));
    ctx.effects.help = true;
    return 0;
  },

  man(ctx, args) {
    const name = args.join(' ').trim();
    if (!name) {
      ctx.err.push(line('man: 要查哪個指令？例如：man ls', 'err'));
      return 1;
    }
    const doc = COMMAND_DOCS.find((d) => d.name === name || d.name === `git ${name.replace(/^git\s+/, '')}` && name.startsWith('git'));
    if (name === 'git') {
      ctx.out.push(line('git：版本控制工具。這個遊戲支援：', 'info'));
      for (const d of COMMAND_DOCS.filter((x) => x.group === 'git')) ctx.out.push(segs({ text: '  ' + d.usage.padEnd(30), cls: 'cmd-name' }, { text: d.desc, cls: 'dim' }));
      return 0;
    }
    if (!doc) {
      ctx.err.push(line(`man: 找不到 ${name} 的說明（輸入 help 看所有指令）`, 'err'));
      return 1;
    }
    ctx.out.push(segs({ text: '名稱　', cls: 'dim' }, { text: doc.name, cls: 'cmd-name' }));
    ctx.out.push(segs({ text: '用法　', cls: 'dim' }, { text: doc.usage }));
    ctx.out.push(segs({ text: '說明　', cls: 'dim' }, { text: doc.desc }));
    if (doc.example) ctx.out.push(segs({ text: '範例　', cls: 'dim' }, { text: doc.example, cls: 'ok' }));
    return 0;
  },

  hint(ctx) {
    ctx.effects.hint = true;
    return 0;
  },

  edit(ctx, args) {
    const t = args[0];
    if (!t) {
      ctx.err.push(line('edit: 要編輯哪個檔案？例如：edit menu.txt', 'err'));
      return 1;
    }
    const p = resolvePath(ctx.world.cwd, t);
    if (ctx.world.fs.isDir(p)) {
      ctx.err.push(line(`edit: ${t}：是資料夾`, 'err'));
      return 1;
    }
    if (!ctx.world.fs.isDir(dirname(p))) {
      ctx.err.push(line(`edit: ${t}：上層資料夾不存在`, 'err'));
      return 1;
    }
    ctx.effects.edit = p;
    ctx.events.push({ type: 'edit', path: p });
    return 0;
  },

  whoami(ctx) {
    ctx.out.push(line('you'));
    ctx.out.push(line('（阿嬤的孫子，夜市攤第三代接班人）', 'dim'));
    return 0;
  },

  git(ctx, args) {
    return runGit(ctx, args);
  },
};

for (const editor of ['nano', 'vim', 'vi', 'code', 'emacs', 'notepad']) {
  COMMANDS[editor] = (ctx, args) => {
    ctx.err.push(line(`這個遊戲用 edit 開啟編輯視窗${args[0] ? `，已經幫你改成 edit ${args[0]}` : '，例如：edit menu.txt'}`, 'hint'));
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
    ctx.err.push(line(`${name}: 行數要是正整數，例如：${name} -n 3 orders.txt`, 'err'));
    return 1;
  }
  let text: string | null = null;
  if (rest.length) {
    const p = resolvePath(ctx.world.cwd, rest[0]);
    if (!ctx.world.fs.isFile(p)) {
      ctx.err.push(line(`${name}: ${rest[0]}：${ctx.world.fs.isDir(p) ? '是資料夾' : '沒有這個檔案或資料夾'}`, 'err'));
      return 1;
    }
    text = ctx.world.fs.read(p)!;
    ctx.events.push({ type: 'read', path: p });
  } else text = ctx.stdin;
  if (text === null) {
    ctx.err.push(line(`${name}: 要給檔案，例如：${name} -n 3 orders.txt`, 'err'));
    return 1;
  }
  const all = contentLines(text);
  const pick = name === 'head' ? all.slice(0, n) : all.slice(Math.max(0, all.length - n));
  for (const l of pick) ctx.out.push(line(l));
  return 0;
}

function moveOrCopy(ctx: Ctx, rest: string[], name: 'mv' | 'cp', recursive: boolean): number {
  const verb = name === 'mv' ? '搬移' : '複製';
  if (rest.length < 2) {
    ctx.err.push(line(`${name}: 要給來源和目的地，例如：${name} tea.txt recipes/`, 'err'));
    return 1;
  }
  const { fs } = ctx.world;
  const dst = rest[rest.length - 1];
  const dstPath = resolvePath(ctx.world.cwd, dst);
  const srcs = rest.slice(0, -1);
  if (srcs.length > 1 && !fs.isDir(dstPath)) {
    ctx.err.push(line(`${name}: 一次${verb}好幾個時，目的地 '${dst}' 必須是已經存在的資料夾`, 'err'));
    return 1;
  }
  let code = 0;
  for (const src of srcs) {
    const sp = resolvePath(ctx.world.cwd, src);
    if (!fs.exists(sp)) {
      ctx.err.push(line(`${name}: 無法${verb} '${src}'：沒有這個檔案或資料夾`, 'err'));
      code = 1;
      continue;
    }
    if (name === 'cp' && fs.isDir(sp) && !recursive) {
      ctx.err.push(line(`cp: 略過資料夾 '${src}'（複製資料夾要加 -r）`, 'err'));
      code = 1;
      continue;
    }
    if (isInside(HOME, sp)) {
      ctx.err.push(line(`${name}: 為了安全，遊戲不讓你${verb}整個家目錄`, 'err'));
      code = 1;
      continue;
    }
    const target = fs.isDir(dstPath) ? join(dstPath, basename(sp)) : dstPath;
    if (target === sp) {
      ctx.err.push(line(`${name}: '${src}' 和 '${dst}' 是同一個檔案`, 'err'));
      code = 1;
      continue;
    }
    if (fs.isDir(sp) && isInside(target, sp)) {
      ctx.err.push(line(`${name}: 不能把 '${src}' ${verb}到它自己裡面`, 'err'));
      code = 1;
      continue;
    }
    if (!fs.isDir(dirname(target))) {
      ctx.err.push(line(`${name}: 無法${verb}到 '${dst}'：上層資料夾不存在`, 'err'));
      code = 1;
      continue;
    }
    if (fs.exists(target)) {
      if (fs.isDir(target) || fs.isDir(sp)) {
        ctx.err.push(line(`${name}: 無法${verb}：'${displayPath(target)}' 已經存在`, 'err'));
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

function exec(ctx: Ctx & { tty: boolean }, argv: string[]): number {
  const [name, ...args] = argv;
  const fn = Object.prototype.hasOwnProperty.call(COMMANDS, name) ? COMMANDS[name] : undefined;
  if (fn) return fn(ctx, args);
  const lower = name.toLowerCase();
  if (lower !== name && COMMANDS[lower]) {
    ctx.err.push(line(`（指令要用小寫，已經幫你改成 ${lower}）`, 'dim'));
    return COMMANDS[lower](ctx, args);
  }
  ctx.events.push({ type: 'unknown', name });
  const win = WINDOWS_ALIASES[lower];
  if (win) {
    ctx.err.push(line(`${name}：這是 Windows 的指令，UNIX 要用 ${win}`, 'err'));
    return 127;
  }
  const guess = suggest(name, UNIX_COMMANDS);
  ctx.err.push(line(`找不到指令：${name}${guess ? `　你是不是要輸入 ${guess}？` : '（輸入 help 看看有哪些指令）'}`, 'err'));
  return 127;
}

export const KNOWN_COMMANDS = Object.keys(COMMANDS);

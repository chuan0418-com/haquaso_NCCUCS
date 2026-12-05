import { isEngineEnglish } from './language';
import { MAX_FILE_LEN, MAX_TOTAL_FS_LEN, ResourceLimit } from './limits';
import { dirname, isInside, join, normalize, relativeTo } from './path';

export interface VfsJSON {
  dirs: string[];
  files: Record<string, string>;
  /** 和預設值（檔案 644、資料夾 755）不同的權限 */
  modes?: Record<string, number>;
  /** 符號連結（路徑 → 指向目標） */
  symlinks?: Record<string, string>;
  /** 非預設（apprentice）的檔案擁有者 */
  owners?: Record<string, string>;
}

export const FILE_MODE = 0o644;
export const DIR_MODE = 0o755;

export interface Entry {
  name: string;
  path: string;
  dir: boolean;
  symlink?: string;
}

/** 記憶體裡的檔案系統：資料夾用集合記錄，檔案用路徑對應內容。 */
export class Vfs {
  dirs = new Set<string>(['/']);
  files = new Map<string, string>();
  modes = new Map<string, number>();
  symlinks = new Map<string, string>();
  owners = new Map<string, string>();

  static from(json: VfsJSON): Vfs {
    const fs = new Vfs();
    for (const d of json.dirs) fs.dirs.add(normalize(d));
    for (const [p, c] of Object.entries(json.files)) {
      fs.mkdirp(dirname(p));
      fs.files.set(normalize(p), c);
    }
    for (const [p, m] of Object.entries(json.modes ?? {})) fs.modes.set(normalize(p), m);
    for (const [p, target] of Object.entries(json.symlinks ?? {})) {
      const np = normalize(p);
      fs.mkdirp(dirname(np));
      fs.symlinks.set(np, target);
    }
    for (const [p, o] of Object.entries(json.owners ?? {})) fs.owners.set(normalize(p), o);
    return fs;
  }

  toJSON(): VfsJSON {
    const json: VfsJSON = {
      dirs: [...this.dirs].sort(),
      files: Object.fromEntries([...this.files.entries()].sort(([a], [b]) => (a < b ? -1 : 1))),
    };
    if (this.modes.size) json.modes = Object.fromEntries(this.modes);
    if (this.symlinks.size) json.symlinks = Object.fromEntries(this.symlinks);
    if (this.owners.size) json.owners = Object.fromEntries(this.owners);
    return json;
  }

  isSymlink(p: string): boolean {
    return this.symlinks.has(p);
  }

  readlink(p: string): string | undefined {
    return this.symlinks.get(p);
  }

  symlink(linkPath: string, target: string): void {
    const np = normalize(linkPath);
    this.mkdirp(dirname(np));
    this.files.delete(np);
    this.symlinks.set(np, target);
  }

  /** 解析符號連結（包含路徑中間層的符號連結資料夾；防循環最多追 16 層）。 */
  resolveLink(p: string, depth = 0): string {
    if (depth > 16) return p;
    const norm = normalize(p);
    const direct = this.symlinks.get(norm);
    if (direct !== undefined) {
      const next = direct.startsWith('/') ? normalize(direct) : normalize(join(dirname(norm), direct));
      return this.resolveLink(next, depth + 1);
    }
    if (norm === '/' || this.symlinks.size === 0) return norm;
    const parts = norm.slice(1).split('/');
    let cur = '';
    for (let i = 0; i < parts.length; i++) {
      cur = `${cur}/${parts[i]}`;
      const target = this.symlinks.get(cur);
      if (target !== undefined) {
        const resolved = target.startsWith('/') ? normalize(target) : normalize(join(dirname(cur), target));
        const rest = parts.slice(i + 1);
        const combined = rest.length ? normalize(`${resolved}/${rest.join('/')}`) : resolved;
        return this.resolveLink(combined, depth + 1);
      }
    }
    return norm;
  }

  owner(p: string): string {
    return this.owners.get(p) ?? (p === '/root' || p.startsWith('/root/') ? 'root' : 'apprentice');
  }

  setOwner(p: string, owner: string): void {
    const def = p === '/root' || p.startsWith('/root/') ? 'root' : 'apprentice';
    if (owner === def) this.owners.delete(p);
    else this.owners.set(p, owner);
  }

  mode(p: string): number {
    if (this.symlinks.has(p)) return 0o777;
    if (this.modes.has(p)) return this.modes.get(p)!;
    if (p === '/root') return 0o700;
    return this.isDir(p) ? DIR_MODE : FILE_MODE;
  }

  setMode(p: string, mode: number): void {
    const real = this.resolveLink(p);
    if (mode === (this.isDir(real) ? DIR_MODE : FILE_MODE)) this.modes.delete(real);
    else this.modes.set(real, mode);
  }

  /** 指定使用者（預設 apprentice）能不能讀、寫、執行；root 具有完整讀寫權限 */
  can(p: string, what: 'r' | 'w' | 'x', user = 'apprentice'): boolean {
    const real = this.resolveLink(p);
    if (user === 'root') {
      if (what === 'x') return (this.mode(real) & 0o111) !== 0;
      return true;
    }
    if ((real === '/root' || real.startsWith('/root/')) && this.owner('/root') === 'root' && (this.mode('/root') & 0o005) === 0) {
      return false;
    }
    const m = this.mode(real);
    const isOwner = this.owner(real) === user;
    const bit = isOwner
      ? what === 'r' ? 0o400 : what === 'w' ? 0o200 : 0o100
      : what === 'r' ? 0o004 : what === 'w' ? 0o002 : 0o001;
    return (m & bit) !== 0;
  }

  private moveModes(src: string, dst: string, keepOld: boolean): void {
    for (const [p, m] of [...this.modes]) {
      if (!isInside(p, src)) continue;
      if (!keepOld) this.modes.delete(p);
      this.modes.set(p === src ? dst : join(dst, relativeTo(src, p)), m);
    }
    for (const [p, o] of [...this.owners]) {
      if (!isInside(p, src)) continue;
      if (!keepOld) this.owners.delete(p);
      this.owners.set(p === src ? dst : join(dst, relativeTo(src, p)), o);
    }
  }

  clone(): Vfs {
    return Vfs.from(this.toJSON());
  }

  isDir(p: string): boolean {
    if (this.dirs.has(p)) return true;
    const real = this.resolveLink(p);
    return this.dirs.has(real);
  }

  isFile(p: string): boolean {
    if (this.files.has(p)) return true;
    const real = this.resolveLink(p);
    return this.files.has(real);
  }

  exists(p: string): boolean {
    if (this.dirs.has(p) || this.files.has(p) || this.symlinks.has(p)) return true;
    const real = this.resolveLink(p);
    return real !== p && (this.dirs.has(real) || this.files.has(real) || this.symlinks.has(real));
  }

  read(p: string): string | undefined {
    if (this.files.has(p)) return this.files.get(p);
    const real = this.resolveLink(p);
    return this.files.get(real);
  }

  /** 直接在資料夾底下的項目，依名稱排序。 */
  children(dir: string): Entry[] {
    const realDir = this.resolveLink(dir);
    const out: Entry[] = [];
    const prefix = realDir === '/' ? '/' : realDir + '/';
    for (const d of this.dirs) {
      if (d !== realDir && d.startsWith(prefix) && !d.slice(prefix.length).includes('/')) {
        out.push({ name: d.slice(prefix.length), path: d, dir: true });
      }
    }
    for (const f of this.files.keys()) {
      if (f.startsWith(prefix) && !f.slice(prefix.length).includes('/')) {
        out.push({ name: f.slice(prefix.length), path: f, dir: false });
      }
    }
    for (const [s, target] of this.symlinks.entries()) {
      if (s.startsWith(prefix) && !s.slice(prefix.length).includes('/')) {
        out.push({ name: s.slice(prefix.length), path: s, dir: false, symlink: target });
      }
    }
    return out.sort((a, b) => compareNames(a.name, b.name));
  }

  /** 檢查原始路徑（未經 normalize 抵銷 .. 或結尾 /）是否把一般檔案當資料夾穿過 */
  notDirInPath(cwd: string, raw: string): boolean {
    if (!raw) return false;
    let cur = raw.startsWith('/') ? '/' : normalize(cwd);
    const parts = raw.split('/');
    for (let i = 0; i < parts.length; i++) {
      const seg = parts[i];
      const hasMore = i < parts.length - 1;
      if (seg === '' || seg === '.') continue;
      if (seg === '..') {
        cur = dirname(cur);
        continue;
      }
      cur = join(cur, seg);
      if (hasMore && this.files.has(cur)) return true;
    }
    return false;
  }

  mkdirp(p: string): boolean {
    let cur = normalize(p);
    const toAdd: string[] = [];
    while (!this.dirs.has(cur)) {
      if (this.files.has(cur)) return false;
      toAdd.push(cur);
      cur = dirname(cur);
    }
    for (const d of toAdd) this.dirs.add(d);
    return true;
  }

  write(p: string, content: string): void {
    if (content.length > MAX_FILE_LEN) throw new ResourceLimit((isEngineEnglish() ? `File ${p} was not written because it exceeds ${MAX_FILE_LEN.toLocaleString()} characters` : `檔案 ${p} 太大了（超過 ${MAX_FILE_LEN.toLocaleString()} 個字），沒有寫入`));
    const target = this.resolveLink(p);
    this.ensureRoom(content.length - (this.files.get(target)?.length ?? 0));
    this.mkdirp(dirname(target));
    this.files.set(target, content);
  }

  /** 所有檔案內容加起來的長度（字元） */
  totalSize(): number {
    let n = 0;
    for (const c of this.files.values()) n += c.length;
    return n;
  }

  /**
   * 再多 extra 個字會不會超過整個檔案系統的上限：單一檔案有上限，但複製幾百份一樣會把分頁記憶體吃光，
   * 而且存檔時整個世界要轉成一個字串，太大會直接失敗、之後每個指令都存不了檔。
   */
  private ensureRoom(extra: number): void {
    if (extra <= 0) return;
    if (this.totalSize() + extra > MAX_TOTAL_FS_LEN) {
      throw new ResourceLimit((isEngineEnglish() ? `The virtual file system is full (${MAX_TOTAL_FS_LEN.toLocaleString()} characters across all files). Delete some large files first.` : `王國的儲存空間滿了（所有檔案加起來最多 ${MAX_TOTAL_FS_LEN.toLocaleString()} 個字），先刪掉一些大檔案吧`));
    }
  }

  /** 刪除檔案，或刪除整個資料夾和裡面所有東西。 */
  remove(p: string): void {
    if (this.symlinks.delete(p)) return;
    for (const m of [...this.modes.keys()]) if (isInside(m, p)) this.modes.delete(m);
    for (const o of [...this.owners.keys()]) if (isInside(o, p)) this.owners.delete(o);
    if (this.files.delete(p)) return;
    for (const d of [...this.dirs]) if (isInside(d, p) && d !== '/') this.dirs.delete(d);
    for (const f of [...this.files.keys()]) if (isInside(f, p)) this.files.delete(f);
    for (const s of [...this.symlinks.keys()]) if (isInside(s, p)) this.symlinks.delete(s);
  }

  /** 把整個項目（檔案或資料夾）從 src 搬到 dst；dst 不能已存在。權限跟著走。 */
  move(src: string, dst: string): void {
    if (this.symlinks.has(src)) {
      const target = this.symlinks.get(src)!;
      this.symlinks.delete(src);
      this.symlink(dst, target);
      return;
    }
    const modes = new Map([...this.modes].filter(([p]) => isInside(p, src)));
    const owners = new Map([...this.owners].filter(([p]) => isInside(p, src)));
    if (this.files.has(src)) {
      const c = this.files.get(src)!;
      this.remove(src);
      this.write(dst, c);
    } else {
      const dirs = [...this.dirs].filter((d) => isInside(d, src));
      const files = [...this.files.entries()].filter(([f]) => isInside(f, src));
      const links = [...this.symlinks.entries()].filter(([s]) => isInside(s, src));
      this.remove(src);
      for (const d of dirs) this.dirs.add(join(dst, relativeTo(src, d)));
      for (const [f, c] of files) this.files.set(join(dst, relativeTo(src, f)), c);
      for (const [s, t] of links) this.symlinks.set(join(dst, relativeTo(src, s)), t);
      this.mkdirp(dirname(dst));
    }
    for (const [p, m] of modes) this.modes.set(p === src ? dst : join(dst, relativeTo(src, p)), m);
    for (const [p, o] of owners) this.owners.set(p === src ? dst : join(dst, relativeTo(src, p)), o);
  }

  copy(src: string, dst: string): void {
    if (this.isFile(src)) {
      this.write(dst, this.read(src)!);
      this.moveModes(src, dst, true);
      return;
    }
    const dirs = [...this.dirs].filter((d) => isInside(d, src));
    const files = [...this.files.entries()].filter(([f]) => isInside(f, src));
    this.ensureRoom(files.reduce((n, [, c]) => n + c.length, 0));
    this.mkdirp(dst);
    for (const d of dirs) this.dirs.add(join(dst, relativeTo(src, d)));
    for (const [f, c] of files) this.files.set(join(dst, relativeTo(src, f)), c);
    this.moveModes(src, dst, true);
  }

  /** root 底下所有檔案（略過 .git），路徑相對於 root。 */
  snapshot(root: string): Record<string, string> {
    const out: Record<string, string> = {};
    for (const [f, c] of this.files) {
      if (!isInside(f, root) || f === root) continue;
      const rel = relativeTo(root, f);
      if (rel === '.git' || rel.startsWith('.git/')) continue;
      out[rel] = c;
    }
    return out;
  }

  /** 刪掉檔案後，順便移除因此變空的上層資料夾（不超過 stop）。 */
  pruneEmptyDirs(start: string, stop: string): void {
    let cur = start;
    while (cur !== stop && isInside(cur, stop) && this.dirs.has(cur) && this.children(cur).length === 0) {
      this.dirs.delete(cur);
      cur = dirname(cur);
    }
  }
}

/** 名稱排序：隱藏檔照字母排，和 ls 的習慣接近。 */
export function compareNames(a: string, b: string): number {
  const x = a.replace(/^\./, '').toLowerCase();
  const y = b.replace(/^\./, '').toLowerCase();
  if (x === y) return a < b ? -1 : a > b ? 1 : 0;
  return x < y ? -1 : 1;
}

/** 用簡單的物件描述建立檔案系統：值是字串代表檔案，null 代表空資料夾。 */
export function buildVfs(base: string, tree: Record<string, string | null>): Vfs {
  const fs = new Vfs();
  fs.mkdirp(base);
  for (const [rel, content] of Object.entries(tree)) {
    const p = join(base, rel);
    if (content === null) fs.mkdirp(p);
    else fs.write(p, content);
  }
  return fs;
}

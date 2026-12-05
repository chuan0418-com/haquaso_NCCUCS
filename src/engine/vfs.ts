import { dirname, isInside, join, normalize, relativeTo } from './path';

export interface VfsJSON {
  dirs: string[];
  files: Record<string, string>;
  /** 和預設值（檔案 644、資料夾 755）不同的權限 */
  modes?: Record<string, number>;
}

export const FILE_MODE = 0o644;
export const DIR_MODE = 0o755;

export interface Entry {
  name: string;
  path: string;
  dir: boolean;
}

/** 記憶體裡的檔案系統：資料夾用集合記錄，檔案用路徑對應內容。 */
export class Vfs {
  dirs = new Set<string>(['/']);
  files = new Map<string, string>();
  modes = new Map<string, number>();

  static from(json: VfsJSON): Vfs {
    const fs = new Vfs();
    for (const d of json.dirs) fs.dirs.add(normalize(d));
    for (const [p, c] of Object.entries(json.files)) {
      fs.mkdirp(dirname(p));
      fs.files.set(normalize(p), c);
    }
    for (const [p, m] of Object.entries(json.modes ?? {})) fs.modes.set(normalize(p), m);
    return fs;
  }

  toJSON(): VfsJSON {
    const json: VfsJSON = {
      dirs: [...this.dirs].sort(),
      files: Object.fromEntries([...this.files.entries()].sort(([a], [b]) => (a < b ? -1 : 1))),
    };
    if (this.modes.size) json.modes = Object.fromEntries(this.modes);
    return json;
  }

  mode(p: string): number {
    return this.modes.get(p) ?? (this.isDir(p) ? DIR_MODE : FILE_MODE);
  }

  setMode(p: string, mode: number): void {
    if (mode === (this.isDir(p) ? DIR_MODE : FILE_MODE)) this.modes.delete(p);
    else this.modes.set(p, mode);
  }

  /** 擁有者（就是你）能不能讀、寫、執行 */
  can(p: string, what: 'r' | 'w' | 'x'): boolean {
    const bit = what === 'r' ? 0o400 : what === 'w' ? 0o200 : 0o100;
    return (this.mode(p) & bit) !== 0;
  }

  private moveModes(src: string, dst: string, keepOld: boolean): void {
    for (const [p, m] of [...this.modes]) {
      if (!isInside(p, src)) continue;
      if (!keepOld) this.modes.delete(p);
      this.modes.set(p === src ? dst : join(dst, relativeTo(src, p)), m);
    }
  }

  clone(): Vfs {
    return Vfs.from(this.toJSON());
  }

  isDir(p: string): boolean {
    return this.dirs.has(p);
  }

  isFile(p: string): boolean {
    return this.files.has(p);
  }

  exists(p: string): boolean {
    return this.isDir(p) || this.isFile(p);
  }

  read(p: string): string | undefined {
    return this.files.get(p);
  }

  /** 直接在資料夾底下的項目，依名稱排序。 */
  children(dir: string): Entry[] {
    const out: Entry[] = [];
    const prefix = dir === '/' ? '/' : dir + '/';
    for (const d of this.dirs) {
      if (d !== dir && d.startsWith(prefix) && !d.slice(prefix.length).includes('/')) {
        out.push({ name: d.slice(prefix.length), path: d, dir: true });
      }
    }
    for (const f of this.files.keys()) {
      if (f.startsWith(prefix) && !f.slice(prefix.length).includes('/')) {
        out.push({ name: f.slice(prefix.length), path: f, dir: false });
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
    this.mkdirp(dirname(p));
    this.files.set(p, content);
  }

  /** 刪除檔案，或刪除整個資料夾和裡面所有東西。 */
  remove(p: string): void {
    for (const m of [...this.modes.keys()]) if (isInside(m, p)) this.modes.delete(m);
    if (this.files.delete(p)) return;
    for (const d of [...this.dirs]) if (isInside(d, p) && d !== '/') this.dirs.delete(d);
    for (const f of [...this.files.keys()]) if (isInside(f, p)) this.files.delete(f);
  }

  /** 把整個項目（檔案或資料夾）從 src 搬到 dst；dst 不能已存在。權限跟著走。 */
  move(src: string, dst: string): void {
    const modes = new Map([...this.modes].filter(([p]) => isInside(p, src)));
    if (this.isFile(src)) {
      const c = this.files.get(src)!;
      this.remove(src);
      this.write(dst, c);
    } else {
      const dirs = [...this.dirs].filter((d) => isInside(d, src));
      const files = [...this.files.entries()].filter(([f]) => isInside(f, src));
      this.remove(src);
      for (const d of dirs) this.dirs.add(join(dst, relativeTo(src, d)));
      for (const [f, c] of files) this.files.set(join(dst, relativeTo(src, f)), c);
      this.mkdirp(dirname(dst));
    }
    for (const [p, m] of modes) this.modes.set(p === src ? dst : join(dst, relativeTo(src, p)), m);
  }

  copy(src: string, dst: string): void {
    if (this.isFile(src)) {
      this.write(dst, this.files.get(src)!);
      this.moveModes(src, dst, true);
      return;
    }
    const dirs = [...this.dirs].filter((d) => isInside(d, src));
    const files = [...this.files.entries()].filter(([f]) => isInside(f, src));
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

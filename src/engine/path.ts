/** 虛擬檔案系統用的路徑工具。所有路徑都是以 / 開頭的絕對路徑。 */

export const HOME = '/home/you';

export function normalize(path: string): string {
  const parts: string[] = [];
  for (const seg of path.split('/')) {
    if (seg === '' || seg === '.') continue;
    if (seg === '..') {
      parts.pop();
      continue;
    }
    parts.push(seg);
  }
  return '/' + parts.join('/');
}

/** 把使用者輸入的路徑（相對、絕對或 ~ 開頭）換成絕對路徑。 */
export function resolvePath(cwd: string, input: string): string {
  let p = input;
  if (p === '~' || p.startsWith('~/')) p = HOME + p.slice(1);
  if (!p.startsWith('/')) p = cwd + '/' + p;
  return normalize(p);
}

export function dirname(path: string): string {
  const n = normalize(path);
  const i = n.lastIndexOf('/');
  return i <= 0 ? '/' : n.slice(0, i);
}

export function basename(path: string): string {
  const n = normalize(path);
  return n.slice(n.lastIndexOf('/') + 1);
}

export function join(a: string, b: string): string {
  return normalize(a + '/' + b);
}

export function isInside(child: string, parent: string): boolean {
  if (parent === '/') return true;
  return child === parent || child.startsWith(parent + '/');
}

/** child 必須在 parent 裡面；回傳相對路徑（不含開頭的 /）。 */
export function relativeTo(parent: string, child: string): string {
  if (parent === '/') return child.slice(1);
  if (child === parent) return '';
  return child.slice(parent.length + 1);
}

/** 顯示用：家目錄換成 ~。 */
export function displayPath(path: string): string {
  if (isInside(path, HOME)) return '~' + path.slice(HOME.length);
  return path;
}

/** 兩個路徑之間的相對寫法，例如從 ~/stall 到 ~/stall/recipes/tea.txt 是 recipes/tea.txt。 */
export function relativePath(from: string, to: string): string {
  const a = normalize(from).split('/').filter(Boolean);
  const b = normalize(to).split('/').filter(Boolean);
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i++;
  const up = a.slice(i).map(() => '..');
  const rest = b.slice(i);
  const parts = [...up, ...rest];
  return parts.length ? parts.join('/') : '.';
}

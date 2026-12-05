/** .gitignore 規則（常用的子集合）：*、?、**、結尾 / 只比對資料夾、開頭 / 從根目錄算、! 反向。 */

interface Rule {
  re: RegExp;
  negate: boolean;
  dirOnly: boolean;
  anchored: boolean;
}

function globToRe(glob: string): string {
  let out = '';
  for (let i = 0; i < glob.length; i++) {
    const c = glob[i];
    if (c === '*') {
      if (glob[i + 1] === '*') {
        out += '.*';
        i++;
        if (glob[i + 1] === '/') i++;
      } else out += '[^/]*';
    } else if (c === '?') out += '[^/]';
    else out += c.replace(/[.+^${}()|[\]\\]/g, '\\$&');
  }
  return out;
}

export function parseIgnore(text: string): Rule[] {
  const rules: Rule[] = [];
  for (let raw of text.split('\n')) {
    raw = raw.trim();
    if (!raw || raw.startsWith('#')) continue;
    let negate = false;
    if (raw.startsWith('!')) {
      negate = true;
      raw = raw.slice(1);
    }
    let dirOnly = false;
    if (raw.endsWith('/')) {
      dirOnly = true;
      raw = raw.slice(0, -1);
    }
    let anchored = raw.includes('/');
    if (raw.startsWith('/')) {
      raw = raw.slice(1);
      anchored = true;
    }
    if (!raw) continue;
    rules.push({ re: new RegExp(`^${globToRe(raw)}$`), negate, dirOnly, anchored });
  }
  return rules;
}

function matches(rule: Rule, path: string): boolean {
  const parts = path.split('/');
  if (rule.anchored) {
    // 比對完整路徑，或它的某個上層資料夾
    for (let i = parts.length; i >= 1; i--) {
      const prefix = parts.slice(0, i).join('/');
      const isDir = i < parts.length;
      if ((isDir || !rule.dirOnly) && rule.re.test(prefix)) return true;
    }
    return false;
  }
  for (let i = 0; i < parts.length; i++) {
    const isDir = i < parts.length - 1;
    if ((isDir || !rule.dirOnly) && rule.re.test(parts[i])) return true;
  }
  return false;
}

/** 路徑（相對於儲存庫根目錄）有沒有被忽略。 */
export function isIgnored(rules: Rule[], path: string): boolean {
  let ignored = false;
  for (const r of rules) if (matches(r, path)) ignored = !r.negate;
  return ignored;
}

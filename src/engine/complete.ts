/** Tab 自動補完：指令名稱、git 子指令、分支名稱和路徑。 */
import { DOCKER_COMPOSE_SUBCOMMANDS, DOCKER_SUBCOMMANDS } from './docker';
import { GIT_SUBCOMMANDS } from './docs';
import { HOME, resolvePath } from './path';
import { KNOWN_COMMANDS } from './shell';
import type { World } from './types';

export interface Completion {
  value: string;
  options: string[];
}

function commonPrefix(items: string[]): string {
  if (!items.length) return '';
  let p = items[0];
  for (const s of items) while (!s.startsWith(p)) p = p.slice(0, -1);
  return p;
}

export function complete(world: World, input: string): Completion {
  const m = /^(.*?)(\S*)$/.exec(input)!;
  const before = m[1];
  const partial = m[2];
  const words = before.trim() ? before.trim().split(/\s+/) : [];
  // 管線或 && 之後又是新的指令
  const lastOp = words.lastIndexOf('|') > words.lastIndexOf('&&') ? words.lastIndexOf('|') : words.lastIndexOf('&&');
  const cmdWords = lastOp >= 0 ? words.slice(lastOp + 1) : words;
  let candidates: Array<{ text: string; dir?: boolean }> = [];
  if (cmdWords.length === 0) {
    candidates = KNOWN_COMMANDS.filter((c) => c.startsWith(partial) && !['nano', 'vim', 'vi', 'code', 'emacs', 'notepad'].includes(c)).map((c) => ({ text: c }));
  } else if (cmdWords[0] === 'git' && cmdWords.length === 1) {
    candidates = GIT_SUBCOMMANDS.filter((c) => c.startsWith(partial)).map((c) => ({ text: c }));
  } else if (cmdWords[0] === 'docker' && cmdWords.length === 1) {
    candidates = DOCKER_SUBCOMMANDS.filter((c) => c.startsWith(partial)).map((c) => ({ text: c }));
  } else if (
    (cmdWords[0] === 'docker' && cmdWords[1] === 'compose' && cmdWords.length === 2) ||
    (cmdWords[0] === 'docker-compose' && cmdWords.length === 1)
  ) {
    candidates = DOCKER_COMPOSE_SUBCOMMANDS.filter((c) => c.startsWith(partial)).map((c) => ({ text: c }));
  } else {
    if (cmdWords[0] === 'docker' && world.docker) {
      if (['logs', 'exec', 'stop', 'rm'].includes(cmdWords[1])) {
        candidates.push(...world.docker.containers.map((c) => c.name).filter((n) => n.startsWith(partial)).map((n) => ({ text: n })));
      } else if (cmdWords[1] === 'run') {
        candidates.push(...world.docker.images.map((im) => `${im.repo}:${im.tag}`).filter((n) => n.startsWith(partial)).map((n) => ({ text: n })));
      }
    }
    if (cmdWords[0] === 'yamllint' && partial.startsWith('-')) {
      candidates.push(...['--strict', '-s'].filter((f) => f.startsWith(partial)).map((f) => ({ text: f })));
    }
    if (cmdWords[0] === 'git' && world.git && ['checkout', 'switch', 'merge', 'rebase', 'branch', 'cherry-pick', 'reset', 'log', 'diff'].includes(cmdWords[1])) {
      candidates.push(...Object.keys(world.git.branches).filter((b) => b.startsWith(partial)).map((b) => ({ text: b })));
    }
    const slash = partial.lastIndexOf('/');
    const dirPart = slash >= 0 ? partial.slice(0, slash + 1) : '';
    const namePart = slash >= 0 ? partial.slice(slash + 1) : partial;
    const dirRaw = dirPart === '~' || dirPart.startsWith('~/') ? HOME + dirPart.slice(1) : dirPart;
    const dir = resolvePath(world.cwd, dirRaw || '.');
    if (world.fs.isDir(dir)) {
      for (const e of world.fs.children(dir)) {
        if (!e.name.startsWith(namePart)) continue;
        if (e.name.startsWith('.') && !namePart.startsWith('.')) continue;
        candidates.push({ text: dirPart + e.name, dir: e.dir });
      }
    }
  }
  const unique = [...new Map(candidates.map((c) => [c.text, c])).values()];
  if (!unique.length) return { value: input, options: [] };
  if (unique.length === 1) {
    const c = unique[0];
    return { value: before + c.text + (c.dir ? '/' : ' '), options: [] };
  }
  const prefix = commonPrefix(unique.map((c) => c.text));
  return { value: before + (prefix.length > partial.length ? prefix : partial), options: unique.map((c) => c.text + (c.dir ? '/' : '')) };
}

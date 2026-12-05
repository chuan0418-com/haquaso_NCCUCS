/** git 指令（暫時版本：Git 章節開放前先提示玩家）。 */
import type { Ctx, World } from './types';
import { line } from './types';

export function runGit(ctx: Ctx, args: string[]): number {
  ctx.events.push({ type: 'git', sub: args[0] ?? '', ok: false, args });
  ctx.err.push(line('git：Git 的關卡在第 5 章，先把終端機練熟吧！', 'hint'));
  return 1;
}

export function syncGitDir(_world: World): void {}

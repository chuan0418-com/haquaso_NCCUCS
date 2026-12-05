/** 終端機過關導覽快捷指令（next / replay / map），不影響核心指令引擎。 */
export type NavAction =
  | { kind: 'next' }
  | { kind: 'replay' }
  | { kind: 'map' }
  | { kind: 'not-completed' };

export interface NavState {
  completed: boolean;
  sandbox: boolean;
  pending: boolean;
}

export function parseNavCommand(raw: string, state: NavState): NavAction | null {
  if (state.pending || state.sandbox) return null;
  const cmd = raw.trim().toLowerCase();
  if (!cmd) return null;
  if (cmd === 'next') {
    return state.completed ? { kind: 'next' } : { kind: 'not-completed' };
  }
  if (state.completed) {
    if (cmd === 'replay') return { kind: 'replay' };
    if (cmd === 'map') return { kind: 'map' };
  }
  return null;
}

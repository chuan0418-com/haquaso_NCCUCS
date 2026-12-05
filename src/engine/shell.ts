/**
 * 模擬的 shell 入口。真正的解析和執行在 bash.ts，每個 UNIX 指令在 commands.ts。
 * 新增指令：在 commands.ts 的 COMMANDS 加一個函式（UNIX 指令），或在 bash.ts 的 BUILTINS 加一個（shell 內建），
 * 再到 docs.ts 補說明，tests/ 補一個測試。
 */
export { KNOWN_COMMANDS, MAX_STEPS, defaultShell, parse, runLine, tokenize, type FuncDef, type RunResult } from './bash';
export { COMMANDS, applyMode, permString } from './commands';

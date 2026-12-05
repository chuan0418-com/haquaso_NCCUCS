/** 變數盒子：列出你建立的變數、函式，和上一個指令的結束狀態 $?。值改變時盒子會跳一下。 */
import { defaultShell } from '../engine/shell';
import type { World } from '../engine/types';
import { ICONS } from './art';
import { el, esc } from './dom';

/** 系統預設的環境變數（HOME、PATH…）不列出來，只列玩家自己建立的 */
const DEFAULTS = new Set([...Object.keys(defaultShell().vars), 'OLDPWD']);

function shown(v: string): string {
  const flat = v.replace(/\n/g, '⏎');
  return [...flat].length > 48 ? [...flat].slice(0, 47).join('') + '…' : flat;
}

export class VarsView {
  readonly root: HTMLElement;
  private readonly body: HTMLElement;
  private prev = new Map<string, string>();
  private primed = false;

  constructor() {
    this.root = el('section', 'panel vars-panel');
    this.root.setAttribute('aria-label', '變數盒子');
    this.root.append(el('div', 'panel-bar', `<span class="panel-icon">${ICONS.box}</span><span class="panel-title">變數盒子</span><span class="vars-legend">名稱=值，用 $名稱 拿出來</span>`));
    this.body = el('div', 'vars-body');
    this.root.append(this.body);
  }

  /** 換關卡時呼叫，避免新關卡一開始所有盒子都跳動 */
  reset(): void {
    this.prev = new Map();
    this.primed = false;
  }

  render(world: World): void {
    const sh = world.sh;
    const vars = sh ? Object.entries(sh.vars).filter(([k]) => !DEFAULTS.has(k)) : [];
    const funcs = sh ? Object.keys(sh.funcs) : [];
    const exported = new Set(sh?.exported ?? []);
    const status = sh?.status ?? 0;
    const frag = document.createDocumentFragment();
    if (!vars.length && !funcs.length) {
      frag.append(el('div', 'vars-empty', '還沒有符文變數。試試輸入 <code>HERO=見習法師</code>'));
    } else {
      const list = el('ul', 'vars-list');
      for (const [k, v] of vars) {
        const changed = this.primed && this.prev.get(k) !== v;
        const tag = exported.has(k) ? '<span class="var-tag" title="export 過：執行腳本時也看得到">export</span>' : '';
        const val = v === '' ? '<i class="var-blank">（空的）</i>' : `<span class="var-val">${esc(shown(v))}</span>`;
        const li = el('li', `var-box${changed ? ' pop' : ''}`, `<span class="var-name">${esc(k)}</span><span class="var-eq">=</span>${val}${tag}`);
        li.title = `$${k} → ${v}`;
        list.append(li);
      }
      for (const f of funcs) {
        list.append(el('li', `var-box func${this.primed && !this.prev.has(`${f}()`) ? ' pop' : ''}`, `<span class="var-name">${esc(f)}()</span><span class="var-kind">函式</span>`));
      }
      frag.append(list);
    }
    frag.append(
      el('div', `vars-status ${status === 0 ? 'ok' : 'bad'}`, `<span>上一個指令的結束狀態 <code>$?</code></span><b>${status}</b><small>${status === 0 ? '成功' : '失敗'}</small>`),
    );
    this.body.replaceChildren(frag);
    this.prev = new Map([...vars, ...funcs.map((f): [string, string] => [`${f}()`, ''])]);
    this.primed = true;
  }
}

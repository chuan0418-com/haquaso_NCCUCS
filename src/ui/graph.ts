/** 分支圖（commit graph）。Git 章節之前先顯示預告。 */
import type { Game } from '../game/game';
import { ICONS, pearlSvg } from './art';
import { el } from './dom';

export class GraphView {
  readonly root: HTMLElement;
  private readonly body: HTMLElement;

  constructor() {
    this.root = el('section', 'panel graph-panel');
    this.root.setAttribute('aria-label', '分支圖');
    this.root.append(el('div', 'panel-bar', `<span class="panel-icon">${ICONS.branch}</span><span class="panel-title">分支圖</span>`));
    this.body = el('div', 'graph-body');
    this.root.append(this.body);
  }

  render(game: Game): void {
    if (!game.world.git) {
      this.body.innerHTML = `<div class="graph-empty">${pearlSvg(56)}<p><b>還沒有 Git 儲存庫</b></p><p>到了第 5 章，你每次 <code>git commit</code>，這裡就會長出一顆新的珍珠。</p></div>`;
      this.root.classList.add('is-empty');
      return;
    }
    this.root.classList.remove('is-empty');
    this.body.innerHTML = `<div class="graph-empty"><p>分支圖製作中</p></div>`;
  }
}

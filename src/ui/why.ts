/** 終端機錯誤分析卡片（游標的「為什麼錯？」），過濾掉任何可能暴雷解答的建議文字。 */
import { explainError, type ExplainInput } from '../engine/explain';
import type { Level } from '../game/levels';
import { bilingual } from '../i18n/copy';
import { cursorImg } from './art';
import { esc, rich } from './dom';

/** 若建議文字不小心包含本關參考解法裡「帶參數的完整指令」，就隱藏 tryNext 避免暴雷。 */
export function sanitizeTryNext(tryNext: string | undefined, level?: Level): string | undefined {
  if (!tryNext) return undefined;
  if (!level) return tryNext;
  const normalized = tryNext.replace(/\s+/g, ' ');
  for (const step of level.solution) {
    const clean = step.trim().replace(/\s+/g, ' ');
    if (clean.includes(' ') && clean.length >= 8 && normalized.includes(clean)) {
      return undefined;
    }
  }
  return tryNext;
}

export function buildWhyCardHtml(input: ExplainInput, level?: Level): string | null {
  const exp = explainError(input);
  if (!exp) return null;
  const tryNext = sanitizeTryNext(exp.tryNext, level);
  const avatar = cursorImg(26, 'thinking');
  const conceptHtml = exp.concept ? `<p class="why-concept"><span class="why-concept-tag">${bilingual('技術原理', 'How it works')}</span><span>${rich(exp.concept)}</span></p>` : '';
  return `<details class="why-card"><summary class="why-sum">${avatar}<span class="why-badge">${bilingual('為什麼錯？', 'What went wrong?')}</span><span class="why-title">${esc(exp.title)}</span><span class="why-toggle" aria-hidden="true"></span></summary><div class="why-body"><p class="why-text">${rich(exp.why)}</p>${conceptHtml}${tryNext ? `<p class="why-next"><b>${bilingual('下一步方向：', 'What to try: ')}</b>${rich(tryNext)}</p>` : ''}</div></details>`;
}

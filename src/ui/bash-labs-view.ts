/**
 * Bash 路線原創實作任務介面（腳本工坊）：
 * 讓玩家在星符學院編寫 .sh 腳本，透過現有離線 Bash 引擎對多組輸入逐一實測，
 * 即時檢視通過／失敗測資與預期／實際輸出差異，並支援反覆修改重試與中英雙語切換。
 */
import {
  BASH_LABS,
  bashLabById,
  loadBashLabProgress,
  recordBashLabAttempt,
  resetBashLabDraft,
  runBashLab,
  saveBashLabDraft,
  type BashLab,
  type BashLabId,
  type BashLabRunResult,
  type LabBi,
} from '../game/bash-labs';
import type { Speaker } from '../game/levels';
import { bilingual } from '../i18n/copy';
import { tSpeaker } from '../i18n/levels-en';
import { getLocale, tRank } from '../i18n/locale';
import { ICONS, characterImg, pearlSvg } from './art';
import { button, el, esc, rich } from './dom';

const pick = (b: LabBi): string => (getLocale() === 'en' ? b.en : b.zh);

const LAB_SPEAKER_ZH: Record<Speaker, string> = {
  cursor: '游標',
  king: '阿爾文國王',
  bran: '守望隊長布蘭',
  elin: '大魔導師艾琳',
  baldo: '首席史官巴爾多',
  mog: '老石匠莫格',
  note: '王國卷軸',
};

export function bashLabsLabel(): string {
  return bilingual('Bash 腳本工坊', 'Bash Script Labs');
}

export class BashLabsView {
  readonly root = el('div', 'modal bash-labs-modal');
  private activeId: BashLabId;
  private drafts: Record<string, string>;
  private solved: Record<string, { solvedAt: number; attempts: number }>;
  private results = new Map<BashLabId, BashLabRunResult>();
  private hintStep = new Map<BashLabId, number>();

  constructor(
    private readonly onClose: () => void,
    initialLabId?: BashLabId,
  ) {
    this.root.dataset.track = 'bash';
    const saved = loadBashLabProgress();
    this.drafts = { ...saved.drafts };
    this.solved = { ...saved.solved };
    this.activeId = initialLabId ?? BASH_LABS[0].id;
    this.render();
  }

  get currentLabId(): BashLabId {
    return this.activeId;
  }

  selectLab(id: BashLabId): void {
    this.activeId = id;
    this.render();
  }

  private currentScript(lab: BashLab): string {
    return this.drafts[lab.id] ?? lab.starter;
  }

  private runActive(): void {
    const lab = bashLabById(this.activeId);
    const code = this.currentScript(lab);
    saveBashLabDraft(lab.id, code);
    const res = runBashLab(lab, code);
    this.results.set(lab.id, res);
    if (res.allPassed) {
      const updated = recordBashLabAttempt(lab.id, true);
      this.solved = { ...updated.solved };
    }
    this.render();
    this.root.querySelector<HTMLElement>('.bash-lab-results')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  render(): void {
    const lab = bashLabById(this.activeId);
    const solvedCount = BASH_LABS.filter((l) => Boolean(this.solved[l.id])).length;
    this.root.replaceChildren();

    const head = el('div', 'modal-head');
    head.append(
      el(
        'div',
        'bash-labs-head-title',
        `<h2>${esc(bashLabsLabel())}</h2><span class="bash-labs-progress-pill">${esc(
          bilingual(`已完成 ${solvedCount}/${BASH_LABS.length}`, `Solved ${solvedCount}/${BASH_LABS.length}`),
        )}</span>`,
      ),
      button('icon-btn', ICONS.close, this.onClose, bilingual('關閉', 'Close')),
    );
    this.root.append(head);

    const intro = el(
      'p',
      'bash-labs-intro',
      esc(
        bilingual(
          '自己撰寫真正的 Bash 腳本，由離線引擎代入多組輸入實測輸出。每題皆可反覆修改重試，不影響主線 61 關進度。',
          'Write real Bash scripts verified offline against multiple test inputs. Edit and retry freely without affecting your 61-level campaign progress.',
        ),
      ),
    );
    this.root.append(intro);

    // 任務分頁列
    const tabs = el('div', 'bash-labs-tabs');
    tabs.setAttribute('role', 'tablist');
    for (const item of BASH_LABS) {
      const isSolved = Boolean(this.solved[item.id]);
      const isActive = item.id === lab.id;
      const tabBtn = button(
        `bash-lab-tab${isActive ? ' on' : ''}${isSolved ? ' solved' : ''}`,
        `<span class="bash-lab-tab-no">${esc(item.no)}${isSolved ? ' ✓' : ''}</span><span class="bash-lab-tab-name">${esc(pick(item.title))}</span>`,
        () => this.selectLab(item.id),
      );
      tabBtn.setAttribute('role', 'tab');
      tabBtn.setAttribute('aria-selected', String(isActive));
      tabBtn.dataset.labId = item.id;
      tabs.append(tabBtn);
    }
    this.root.append(tabs);

    // 任務說明與規格
    const brief = el('section', 'bash-lab-brief');
    const avatarHtml = characterImg(lab.speaker, 40) ?? pearlSvg(38);
    const speakerLabel = tSpeaker(lab.speaker, LAB_SPEAKER_ZH[lab.speaker]);
    brief.innerHTML = `
      <div class="bash-lab-brief-head">
        <div>
          <h3>${esc(pick(lab.title))}<span class="rank" data-rank="${esc(lab.rank)}">${esc(tRank(lab.rank))}</span></h3>
          <p class="bash-lab-sub">${esc(pick(lab.subtitle))}</p>
        </div>
        <code class="bash-lab-file-pill">${esc(lab.scriptName)}</code>
      </div>
      <div class="bash-lab-story">
        <div class="avatar">${avatarHtml}</div>
        <div class="bubble">
          <div class="who">${esc(speakerLabel)}</div>
          <p>${rich(pick(lab.story))}</p>
        </div>
      </div>
    `;

    const specList = el('ul', 'bash-lab-spec');
    for (const item of lab.spec) {
      specList.append(el('li', '', rich(pick(item))));
    }
    brief.append(specList);

    // 若測資附帶虛擬檔案，提供第一組範本檔案預覽方便玩家確認格式
    const sampleCaseWithFile = lab.cases.find((c) => c.files && Object.keys(c.files).length > 0);
    if (sampleCaseWithFile?.files) {
      const [filePath, fileContent] = Object.entries(sampleCaseWithFile.files)[0];
      const details = el('details', 'bash-lab-sample-file');
      details.innerHTML = `<summary>${esc(
        bilingual(`查看範例輸入檔案格式：${filePath}`, `Inspect sample input file: ${filePath}`),
      )}</summary><pre>${esc(fileContent.trimEnd())}</pre>`;
      brief.append(details);
    }
    this.root.append(brief);

    // 腳本編輯區
    const editorWrap = el('section', 'bash-lab-editor-wrap');
    const editorHead = el(
      'div',
      'bash-lab-editor-head',
      `<span>${esc(bilingual('撰寫腳本', 'Write Script'))} — <code>${esc(lab.scriptName)}</code></span><span class="bash-lab-shortcut">${esc(
        bilingual('Ctrl+Enter 立即驗證', 'Ctrl+Enter to Run'),
      )}</span>`,
    );
    const textarea = document.createElement('textarea');
    textarea.className = 'bash-lab-editor';
    textarea.spellcheck = false;
    textarea.rows = 10;
    textarea.value = this.currentScript(lab);
    textarea.setAttribute('aria-label', bilingual(`編輯 ${lab.scriptName}`, `Edit ${lab.scriptName}`));
    textarea.dataset.autofocus = '';
    textarea.addEventListener('input', () => {
      this.drafts[lab.id] = textarea.value;
      saveBashLabDraft(lab.id, textarea.value);
    });
    textarea.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        this.runActive();
        return;
      }
      if (e.key === 'Tab') {
        e.preventDefault();
        const start = textarea.selectionStart;
        const end = textarea.selectionEnd;
        textarea.value = `${textarea.value.slice(0, start)}  ${textarea.value.slice(end)}`;
        textarea.selectionStart = textarea.selectionEnd = start + 2;
        this.drafts[lab.id] = textarea.value;
        saveBashLabDraft(lab.id, textarea.value);
      }
    });

    const actions = el('div', 'bash-lab-actions');
    const runBtn = button(
      'btn primary bash-lab-run',
      `${ICONS.play}<span>${esc(bilingual('執行多組驗證', 'Run All Tests'))}</span>`,
      () => this.runActive(),
    );
    const shownHints = this.hintStep.get(lab.id) ?? 0;
    const hintBtn = button(
      'btn bash-lab-hint-btn',
      `${ICONS.bulb}<span>${esc(
        bilingual(`提示（${shownHints}/${lab.hints.length}）`, `Hint (${shownHints}/${lab.hints.length})`),
      )}</span>`,
      () => {
        const next = Math.min(lab.hints.length, shownHints + 1);
        this.hintStep.set(lab.id, next);
        this.render();
      },
    );
    hintBtn.disabled = shownHints >= lab.hints.length;
    const resetBtn = button(
      'btn ghost bash-lab-reset',
      `${ICONS.restart}<span>${esc(bilingual('重設範本', 'Reset Starter'))}</span>`,
      () => {
        this.drafts[lab.id] = resetBashLabDraft(lab.id);
        this.results.delete(lab.id);
        this.render();
      },
    );
    actions.append(runBtn, hintBtn, resetBtn);
    editorWrap.append(editorHead, textarea, actions);

    if (shownHints > 0) {
      const hintBox = el('div', 'bash-lab-hints');
      for (let i = 0; i < shownHints; i++) {
        hintBox.append(el('p', 'bash-lab-hint-item', rich(pick(lab.hints[i]))));
      }
      editorWrap.append(hintBox);
    }
    this.root.append(editorWrap);

    // 驗證結果區
    const resSection = el('section', 'bash-lab-results');
    resSection.setAttribute('aria-live', 'polite');
    const lastRun = this.results.get(lab.id);

    if (lastRun) {
      const summary = el(
        'div',
        `bash-lab-summary ${lastRun.allPassed ? 'pass' : 'fail'}`,
        lastRun.allPassed
          ? `<strong>${esc(
              bilingual(
                `全部通過（${lastRun.passedCount}/${lastRun.totalCount}）！卷軸通過星符學院實戰檢定`,
                `All Passed (${lastRun.passedCount}/${lastRun.totalCount})! Your scroll passed Star Rune Academy verification.`,
              ),
            )}</strong>`
          : `<strong>${esc(
              bilingual(
                `通過 ${lastRun.passedCount}/${lastRun.totalCount} 組測資，尚有 ${lastRun.totalCount - lastRun.passedCount} 組未通過 — 可直接修改上方腳本再重試`,
                `Passed ${lastRun.passedCount}/${lastRun.totalCount} cases (${lastRun.totalCount - lastRun.passedCount} failed) — edit your script above and retry.`,
              ),
            )}</strong>`,
      );
      resSection.append(summary);

      const grid = el('div', 'bash-lab-case-list');
      for (const c of lastRun.cases) {
        const card = el('article', `bash-lab-case ${c.passed ? 'pass' : 'fail'}`);
        const statusTag = c.passed
          ? bilingual('✓ 通過', '✓ PASS')
          : bilingual('✕ 失敗', '✕ FAIL');
        const emptyLabel = bilingual('（空輸出）', '(empty)');
        card.innerHTML = `
          <div class="bash-lab-case-head">
            <span class="bash-lab-badge ${c.passed ? 'pass' : 'fail'}">${esc(statusTag)}</span>
            <strong>${esc(pick(c.label))}</strong>
            <code class="bash-lab-cmd">$ ${esc(c.commandPreview)}</code>
          </div>
          <div class="bash-lab-io">
            <div>
              <span class="bash-lab-io-label">${esc(bilingual('預期輸出', 'Expected'))}</span>
              <pre>${esc(c.expected || emptyLabel)}</pre>
            </div>
            <div>
              <span class="bash-lab-io-label">${esc(bilingual('實際輸出', 'Actual'))}</span>
              <pre>${esc(c.actual || emptyLabel)}</pre>
            </div>
          </div>
          ${
            c.stderr || c.exitCode !== c.expectedExit
              ? `<div class="bash-lab-err">${esc(
                  bilingual(`錯誤／結束碼（exit ${c.exitCode}）`, `Stderr / Exit (${c.exitCode})`),
                )}${c.stderr ? `<pre>${esc(c.stderr)}</pre>` : ''}</div>`
              : ''
          }
        `;
        grid.append(card);
      }
      resSection.append(grid);
    } else {
      resSection.append(
        el(
          'div',
          'bash-lab-summary idle',
          `<strong>${esc(
            bilingual(
              `共 ${lab.cases.length} 組驗證測資待執行 — 按「執行多組驗證」查看每組輸入的實際輸出`,
              `${lab.cases.length} test cases ready — click "Run All Tests" to verify actual output on every input.`,
            ),
          )}</strong>`,
        ),
      );
      const previewGrid = el('div', 'bash-lab-case-list');
      for (const c of lab.cases) {
        const argPreview = c.args.join(' ');
        const cmd = argPreview ? `bash ${lab.scriptName} ${argPreview}` : `bash ${lab.scriptName}`;
        const card = el('article', 'bash-lab-case pending');
        card.innerHTML = `
          <div class="bash-lab-case-head">
            <span class="bash-lab-badge pending">${esc(bilingual('待測', 'READY'))}</span>
            <strong>${esc(pick(c.label))}</strong>
            <code class="bash-lab-cmd">$ ${esc(cmd)}</code>
          </div>
          <div class="bash-lab-io single">
            <div>
              <span class="bash-lab-io-label">${esc(bilingual('預期輸出', 'Expected'))}</span>
              <pre>${esc(c.expectedStdout)}</pre>
            </div>
          </div>
        `;
        previewGrid.append(card);
      }
      resSection.append(previewGrid);
    }

    this.root.append(resSection);
  }
}

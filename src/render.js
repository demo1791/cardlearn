// render.js —— 把 model 状态渲染到界面

import * as model from './model.js';

let els = {};

export function init(refs) {
  els = refs;
}

export function renderCard() {
  if (!model.hasCards()) {
    els.card.hidden = true;
    els.emptyState.hidden = false;
    updateProgress();
    updateControls();
    return;
  }
  els.card.hidden = false;
  els.emptyState.hidden = true;
  const c = model.getCurrentCard();
  if (!c) return;
  els.frontCategory.textContent = c.category || '未分类';
  els.frontText.textContent = c.question;
  els.backText.textContent = c.answer;
  setFlipped(false);
  updateProgress();
  updateControls();
}

export function setFlipped(flipped) {
  els.card.classList.toggle('flipped', flipped);
  updateControls();
}

export function toggleFlip() {
  setFlipped(!els.card.classList.contains('flipped'));
}

export function updateProgress() {
  const total = model.getTotal();
  const reviewed = model.getReviewedCount();
  const mastered = model.getMasteredCount();
  els.progressText.textContent = `已复习 ${reviewed} / 共 ${total} 张`;
  const ratio = total ? Math.round((mastered / total) * 100) : 0;
  els.ratioText.textContent = `掌握 ${ratio}%`;
}

export function updateControls() {
  const flipped = els.card.classList.contains('flipped');
  const has = model.hasCards();
  els.masteredBtn.disabled = !has || !flipped;
  els.unmasteredBtn.disabled = !has || !flipped;
  els.showAnswerBtn.disabled = !has || flipped;
  els.prevBtn.disabled = !has || model.getIndex() === 0;
  els.nextBtn.disabled = !has || model.getIndex() === model.getTotal() - 1;
}

export function showSummary() {
  const total = model.getTotal();
  const mastered = model.getMasteredCount();
  const unmastered = total - mastered;
  els.summaryText.textContent = `本轮复习 ${total} 张：掌握 ${mastered} 张，未掌握 ${unmastered} 张。`;
  els.restartBtn.textContent = unmastered > 0 ? '重刷未掌握' : '再来一轮';
  els.summary.hidden = false;
}

export function hideSummary() {
  els.summary.hidden = true;
}

// render.js —— 把 model 状态渲染到界面

import * as model from './model.js';
import { escapeHtml } from './util.js';

let els = {};

export function init(refs) {
  els = refs;
}

// 显示模式选择（回到「随心学习 / 专题学习」一级）
export function showModeSelector() {
  els.modePanel.hidden = false;
  els.cardStage.hidden = true;
  els.controls.hidden = true;
  els.summary.hidden = true;
  els.changeModeBtn.hidden = true;
  els.filter.hidden = true;
  els.filter.value = 'all';
  model.resetFilter();
  els.reviewUnmasteredBtn.disabled = !model.hasCompletedGroup();
  showModeView();
}

export function showModeView() {
  els.modeView.hidden = false;
  els.topicView.hidden = true;
}

// 进入专题分类选择
export function showTopicView() {
  els.modeView.hidden = true;
  els.topicView.hidden = false;
  const cats = model.getAvailableCategories();
  els.topicGrid.innerHTML = cats
    .map((c) => `<button class="topic-btn" data-cat="${escapeHtml(c)}">${escapeHtml(c)}</button>`)
    .join('');
}

// 隐藏模式面板，显示学习区
export function hideModeSelector() {
  els.modePanel.hidden = true;
  els.cardStage.hidden = false;
  els.controls.hidden = false;
  els.changeModeBtn.hidden = false;
  els.filter.hidden = false;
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
  els.progressText.textContent = `已学习 ${reviewed} / 共 ${total} 张`;
  const ratio = total ? Math.round((mastered / total) * 100) : 0;
  els.ratioText.textContent = `掌握 ${ratio}%`;
  els.streakText.textContent = `连续 ${model.getReviewStreak()} 天`;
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
  els.summaryText.textContent = `本组共 ${total} 张：掌握 ${mastered} 张，未掌握 ${unmastered} 张。`;
  els.summary.hidden = false;
}

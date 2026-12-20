// main.js —— 入口：装配各模块

import * as model from './model.js';
import * as render from './render.js';
import * as ui from './ui.js';
import { toast } from './util.js';

window.addEventListener('DOMContentLoaded', async () => {
  const refs = {
    modePanel: document.querySelector('#mode-panel'),
    modeView: document.querySelector('#mode-view'),
    modeRandomBtn: document.querySelector('#mode-random-btn'),
    modeTopicBtn: document.querySelector('#mode-topic-btn'),
    topicView: document.querySelector('#topic-view'),
    topicGrid: document.querySelector('#topic-grid'),
    topicBackBtn: document.querySelector('#topic-back-btn'),
    changeModeBtn: document.querySelector('#change-mode-btn'),
    filter: document.querySelector('#filter'),
    cardStage: document.querySelector('#card-stage'),
    card: document.querySelector('#card'),
    emptyState: document.querySelector('#empty-state'),
    frontCategory: document.querySelector('#front-category'),
    frontText: document.querySelector('#front-text'),
    backText: document.querySelector('#back-text'),
    progressText: document.querySelector('#progress-text'),
    ratioText: document.querySelector('#ratio-text'),
    streakText: document.querySelector('#streak-text'),
    controls: document.querySelector('#controls'),
    prevBtn: document.querySelector('#prev-btn'),
    nextBtn: document.querySelector('#next-btn'),
    showAnswerBtn: document.querySelector('#show-answer-btn'),
    flipBackBtn: document.querySelector('#flip-back-btn'),
    masteredBtn: document.querySelector('#mastered-btn'),
    unmasteredBtn: document.querySelector('#unmastered-btn'),
    summary: document.querySelector('#summary'),
    summaryText: document.querySelector('#summary-text'),
    exitBtn: document.querySelector('#exit-btn'),
    reviewUnmasteredBtn: document.querySelector('#review-unmastered-btn'),
    manageBtn: document.querySelector('#manage-btn'),
  };

  render.init(refs);
  ui.bind(refs);
  try {
    await model.init();
  } catch (e) {
    toast('加载数据失败：' + e);
  }
  render.showModeSelector();
});

// main.js —— 入口：装配各模块

import * as model from './model.js';
import * as render from './render.js';
import * as ui from './ui.js';

window.addEventListener('DOMContentLoaded', () => {
  const refs = {
    card: document.querySelector('#card'),
    frontCategory: document.querySelector('#front-category'),
    frontText: document.querySelector('#front-text'),
    backText: document.querySelector('#back-text'),
    progressText: document.querySelector('#progress-text'),
    ratioText: document.querySelector('#ratio-text'),
    prevBtn: document.querySelector('#prev-btn'),
    nextBtn: document.querySelector('#next-btn'),
    showAnswerBtn: document.querySelector('#show-answer-btn'),
    flipBackBtn: document.querySelector('#flip-back-btn'),
    masteredBtn: document.querySelector('#mastered-btn'),
    unmasteredBtn: document.querySelector('#unmastered-btn'),
    summary: document.querySelector('#summary'),
    summaryText: document.querySelector('#summary-text'),
    restartBtn: document.querySelector('#restart-btn'),
  };

  render.init(refs);
  ui.bind(refs);
  render.renderCard();
});

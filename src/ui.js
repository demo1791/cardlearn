// ui.js —— 事件绑定与交互编排

import * as model from './model.js';
import * as render from './render.js';

export function bind(refs) {
  refs.card.addEventListener('click', () => render.toggleFlip());
  refs.showAnswerBtn.addEventListener('click', () => render.toggleFlip());
  refs.flipBackBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    render.setFlipped(false);
  });

  refs.masteredBtn.addEventListener('click', () => {
    model.markMastered();
    afterMark();
  });
  refs.unmasteredBtn.addEventListener('click', () => {
    model.markUnmastered();
    afterMark();
  });

  refs.prevBtn.addEventListener('click', () => {
    model.prev();
    render.renderCard();
  });
  refs.nextBtn.addEventListener('click', () => {
    model.next();
    render.renderCard();
  });

  refs.restartBtn.addEventListener('click', () => {
    model.restartUnmastered();
    render.hideSummary();
    render.renderCard();
  });
}

// 标记后自动切到下一张；刷完则显示小结
function afterMark() {
  if (model.getIndex() < model.getTotal() - 1) {
    model.next();
    render.renderCard();
  } else {
    model.finishRound();
    render.updateProgress();
    render.showSummary();
  }
}

// ui.js —— 事件绑定与交互编排

import * as model from './model.js';
import * as render from './render.js';
import { toast } from './util.js';

export function bind(refs) {
  refs.card.addEventListener('click', () => render.toggleFlip());
  refs.showAnswerBtn.addEventListener('click', () => render.toggleFlip());
  refs.flipBackBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    render.setFlipped(false);
  });

  refs.masteredBtn.addEventListener('click', async () => {
    try {
      await model.markMastered();
      afterMark();
    } catch (e) {
      toast('保存失败：' + e);
    }
  });
  refs.unmasteredBtn.addEventListener('click', async () => {
    try {
      await model.markUnmastered();
      afterMark();
    } catch (e) {
      toast('保存失败：' + e);
    }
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

  refs.manageBtn.addEventListener('click', () => {
    window.location.href = 'manage.html';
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

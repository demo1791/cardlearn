// ui.js —— 事件绑定与交互编排

import * as model from './model.js';
import * as render from './render.js';
import * as db from './db.js';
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

  refs.exitBtn.addEventListener('click', () => render.showModeSelector());

  refs.filter.addEventListener('change', () => {
    model.setFilter(refs.filter.value);
    render.renderCard();
  });

  refs.manageBtn.addEventListener('click', () => {
    window.location.href = 'manage.html';
  });

  // 学习模式选择
  refs.modeRandomBtn.addEventListener('click', () => {
    model.startRandom();
    render.hideModeSelector();
    render.renderCard();
  });
  refs.modeTopicBtn.addEventListener('click', () => {
    if (!model.getAvailableCategories().length) {
      toast('还没有任何卡片，请先去题库管理添加');
      return;
    }
    render.showTopicView();
  });
  refs.topicGrid.addEventListener('click', (e) => {
    const btn = e.target.closest('.topic-btn');
    if (!btn) return;
    model.startTopic(btn.dataset.cat);
    render.hideModeSelector();
    render.renderCard();
  });
  refs.topicBackBtn.addEventListener('click', () => render.showModeView());
  refs.changeModeBtn.addEventListener('click', () => render.showModeSelector());

  refs.reviewUnmasteredBtn.addEventListener('click', async () => {
    try {
      const box = await db.loadUnmastered();
      if (!box.length) {
        toast('没有未掌握的内容');
        return;
      }
      model.startUnmastered(box);
      render.hideModeSelector();
      render.renderCard();
    } catch (e) {
      toast('加载失败：' + e);
    }
  });
}

// 标记后自动切到下一张；学满本组则显示小结
function afterMark() {
  if (model.getIndex() < model.getTotal() - 1) {
    model.next();
    render.renderCard();
  } else {
    model.recordGroupCompleted().catch((e) => console.error('记录分组完成失败', e));
    render.updateProgress();
    render.showSummary();
  }
}

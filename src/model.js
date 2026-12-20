// model.js —— V1：静态样例卡片与内存状态（刷新即还原，V2 接入 SQLite 持久化）

export const SAMPLE_CARDS = [
  { id: 'c1', question: '什么是数据库的“外键”？', answer: '外键是表中的一个字段，指向另一张表的主键，用来建立表之间的关系并保证引用完整性。', category: '数据库', mastered: false },
  { id: 'c2', question: 'HTTP 与 HTTPS 的主要区别是什么？', answer: 'HTTPS 在 HTTP 基础上加了 TLS/SSL 加密，传输中的内容被加密，可防止窃听与篡改。', category: '网络', mastered: false },
  { id: 'c3', question: '什么是“索引”？', answer: '索引是数据库为加速查询而维护的一种数据结构，类似书的目录，能加快查找，但会增加写入开销。', category: '数据库', mastered: false },
  { id: 'c4', question: '解释“闭包”（closure）。', answer: '闭包是函数连同它捕获的外部变量的组合，让内层函数能访问外层函数的局部变量，即使外层函数已返回。', category: '编程', mastered: false },
  { id: 'c5', question: '什么是“事务”（transaction）？', answer: '事务是一组要么全部成功、要么全部回滚的操作，用于保证数据一致性，具有 ACID 特性。', category: '数据库', mastered: false },
  { id: 'c6', question: '进程与线程的区别是什么？', answer: '进程是资源分配的基本单位，线程是 CPU 调度的基本单位；同一进程内的线程共享内存，进程之间相互隔离。', category: '操作系统', mastered: false },
];

const state = {
  cards: SAMPLE_CARDS.map((c) => ({ ...c })),
  current: 0,
  reviewed: new Set(), // 本轮已标记过的卡片 id
  finished: false,
};

export function getCards() {
  return state.cards;
}

export function getCurrentCard() {
  return state.cards[state.current];
}

export function getIndex() {
  return state.current;
}

export function getTotal() {
  return state.cards.length;
}

export function next() {
  if (state.current < state.cards.length - 1) state.current += 1;
  return getCurrentCard();
}

export function prev() {
  if (state.current > 0) state.current -= 1;
  return getCurrentCard();
}

export function markMastered() {
  const c = getCurrentCard();
  c.mastered = true;
  state.reviewed.add(c.id);
}

export function markUnmastered() {
  const c = getCurrentCard();
  c.mastered = false;
  state.reviewed.add(c.id);
}

export function getReviewedCount() {
  return state.reviewed.size;
}

export function getMasteredCount() {
  return state.cards.filter((c) => c.mastered).length;
}

export function getUnmasteredCards() {
  return state.cards.filter((c) => !c.mastered);
}

export function isFinished() {
  return state.finished;
}

export function finishRound() {
  state.finished = true;
}

export function restartUnmastered() {
  const un = getUnmasteredCards();
  state.cards = un.length ? un : SAMPLE_CARDS.map((c) => ({ ...c, mastered: false }));
  state.current = 0;
  state.reviewed.clear();
  state.finished = false;
}

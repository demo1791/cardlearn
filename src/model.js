// model.js —— 状态与数据访问（V2 起从 SQLite 加载，掌握状态持久化）

import * as db from './db.js';

const state = {
  cards: [],
  current: 0,
  reviewed: new Set(), // 本轮已标记过的卡片 id
  finished: false,
};

export async function init() {
  const data = await db.loadState();
  state.cards = data.cards || [];
  state.current = 0;
  state.reviewed.clear();
  state.finished = false;
}

export function getCards() {
  return state.cards;
}

export function getCurrentCard() {
  return state.cards[state.current] || null;
}

export function getIndex() {
  return state.current;
}

export function getTotal() {
  return state.cards.length;
}

export function hasCards() {
  return state.cards.length > 0;
}

export function next() {
  if (state.current < state.cards.length - 1) state.current += 1;
  return getCurrentCard();
}

export function prev() {
  if (state.current > 0) state.current -= 1;
  return getCurrentCard();
}

export async function markMastered() {
  const c = getCurrentCard();
  if (!c) return;
  c.mastered = true;
  state.reviewed.add(c.id);
  await db.logReview(c.id, 'mastered');
}

export async function markUnmastered() {
  const c = getCurrentCard();
  if (!c) return;
  c.mastered = false;
  state.reviewed.add(c.id);
  await db.logReview(c.id, 'unmastered');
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
  state.cards = un.length ? un : [...state.cards];
  state.current = 0;
  state.reviewed.clear();
  state.finished = false;
}

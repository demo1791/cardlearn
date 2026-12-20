// model.js —— 状态与数据访问（V3：SQLite 加载，分组学习 ≤20，筛选 + 连续天数）

import * as db from './db.js';

const MAX_GROUP = 20; // 分组学习：每组最多 20 张

const state = {
  all: [],       // 全部卡片（含掌握状态）
  pool: [],      // 当前模式的基础卡片（≤20 张，未筛选）
  cards: [],     // 筛选后的复习卡片
  filter: 'all', // all | mastered | unmastered
  current: 0,
  reviewed: new Set(), // 本组已标记过的卡片 id
  mode: null,
  groupsCompleted: 0, // 已完成的学习组数
  reviewStreak: 0,    // 连续学习天数
};

export async function init() {
  const data = await db.loadState();
  state.all = data.cards || [];
  state.pool = [];
  state.cards = [];
  state.filter = 'all';
  state.current = 0;
  state.reviewed.clear();
  state.mode = null;
  state.groupsCompleted = data.groups_completed || 0;
  state.reviewStreak = data.review_streak || 0;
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

export function hasCompletedGroup() {
  return state.groupsCompleted > 0;
}

export function getReviewStreak() {
  return state.reviewStreak;
}

// 有卡片的分类列表（去重）
export function getAvailableCategories() {
  return [...new Set(state.all.map((c) => c.category).filter(Boolean))];
}

export function setFilter(f) {
  state.filter = f;
  applyFilter();
}

export function resetFilter() {
  state.filter = 'all';
  state.pool = [];
  state.cards = [];
  state.current = 0;
  state.reviewed.clear();
}

function applyFilter() {
  state.cards = state.pool.filter((c) => {
    if (state.filter === 'mastered') return c.mastered;
    if (state.filter === 'unmastered') return !c.mastered;
    return true;
  });
  state.current = 0;
  state.reviewed.clear();
}

export function startRandom() {
  state.pool = shuffle(state.all).slice(0, MAX_GROUP);
  state.mode = { type: 'random' };
  applyFilter();
}

export function startTopic(category) {
  state.pool = shuffle(state.all.filter((c) => c.category === category)).slice(0, MAX_GROUP);
  state.mode = { type: 'topic', category };
  applyFilter();
}

export function startUnmastered(box) {
  state.pool = shuffle(box).slice(0, MAX_GROUP);
  state.mode = { type: 'unmastered' };
  applyFilter();
}

// 完成一组：内存计数 + 持久化到 meta
export function recordGroupCompleted() {
  state.groupsCompleted += 1;
  return db.recordGroupCompleted();
}

function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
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

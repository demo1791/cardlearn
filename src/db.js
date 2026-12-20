// db.js —— 桥接 Rust 主进程的 SQLite 命令

const { invoke } = window.__TAURI__.core;

export function loadState() {
  return invoke('load_state');
}

export function saveCard(card) {
  return invoke('save_card', { card });
}

export function deleteCard(id) {
  return invoke('delete_card', { id });
}

export function logReview(cardId, result) {
  return invoke('log_review', { card_id: cardId, result });
}

export function saveCategory(name) {
  return invoke('save_category', { name });
}

export function batchSaveCards(cards) {
  return invoke('batch_save_cards', { cards });
}

export function recordGroupCompleted() {
  return invoke('record_group_completed');
}

export function loadUnmastered() {
  return invoke('load_unmastered');
}

export function exportJson() {
  return invoke('export_json');
}

export function importJson(json) {
  return invoke('import_json', { json });
}

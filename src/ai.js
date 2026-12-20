// ai.js —— 调用 Rust 侧 AI 生成卡片命令

const { invoke } = window.__TAURI__.core;

export function generateCards(text) {
  return invoke('generate_cards', { text });
}

export function queryKnowledge(question) {
  return invoke('query_knowledge', { question });
}

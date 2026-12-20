// manage.js —— 题库管理页：增删改、分类、AI 生成卡片与知识查询

import * as db from './db.js';
import * as ai from './ai.js';
import { genId, toast, escapeHtml } from './util.js';

let cards = [];
let categories = [];
let drafts = [];
let els = {};

async function load() {
  const data = await db.loadState();
  cards = data.cards || [];
  categories = data.categories || [];
  renderList();
  renderCategories();
}

function renderCategories() {
  els.categoryList.innerHTML = categories
    .map((c) => `<option value="${escapeHtml(c)}"></option>`)
    .join('');
}

function renderList() {
  const empty = !cards.length;
  els.listEmpty.hidden = !empty;
  els.cardTable.hidden = empty;
  els.tbody.innerHTML = cards
    .map(
      (c, i) => `
      <tr>
        <td>${i + 1}</td>
        <td class="cell-q" title="${escapeHtml(c.question)}">${escapeHtml(c.question)}</td>
        <td>${escapeHtml(c.category)}</td>
        <td>${c.mastered ? '已掌握' : '未掌握'}</td>
        <td class="cell-actions">
          <button class="btn small" data-edit="${c.id}">编辑</button>
          <button class="btn small danger" data-del="${c.id}">删除</button>
        </td>
      </tr>`
    )
    .join('');
}

function resetForm() {
  els.form.reset();
  els.fId.value = '';
  els.saveBtn.textContent = '保存';
  els.formTitle.textContent = '新增卡片（手动添加）';
}

async function submitForm(e) {
  e.preventDefault();
  const question = els.fQuestion.value.trim();
  const answer = els.fAnswer.value.trim();
  const category = els.fCategory.value.trim();
  if (!question || !answer) {
    toast('题面和答案不能为空');
    return;
  }
  const existing = els.fId.value ? cards.find((c) => c.id === els.fId.value) : null;
  const id = existing ? existing.id : genId('c');
  const mastered = existing ? existing.mastered : false;
  try {
    await db.saveCard({ id, question, answer, category: category || '未分类', mastered });
    toast('已保存');
    resetForm();
    await load();
  } catch (err) {
    toast('保存失败：' + err);
  }
}

function onTableClick(e) {
  const editId = e.target.dataset.edit;
  const delId = e.target.dataset.del;
  if (editId) {
    const c = cards.find((x) => x.id === editId);
    if (c) {
      els.fId.value = c.id;
      els.fQuestion.value = c.question;
      els.fAnswer.value = c.answer;
      els.fCategory.value = c.category;
      els.saveBtn.textContent = '更新';
      els.formTitle.textContent = '编辑卡片';
      els.fQuestion.focus();
    }
  }
  if (delId) {
    if (confirm('确定删除这张卡片？此操作不可撤销。')) {
      db.deleteCard(delId)
        .then(() => {
          toast('已删除');
          return load();
        })
        .catch((err) => toast('删除失败：' + err));
    }
  }
}

async function aiGenerate() {
  const text = els.aiInput.value.trim();
  if (!text) {
    toast('请先粘贴要生成卡片的文字');
    return;
  }
  els.aiGenerateBtn.disabled = true;
  els.aiGenerateBtn.textContent = '生成中…';
  try {
    drafts = await ai.generateCards(text);
    renderDrafts();
    els.aiDrafts.hidden = false;
    toast(`已生成 ${drafts.length} 张草稿，确认后入库`);
  } catch (err) {
    toast('AI 生成失败：' + err);
  } finally {
    els.aiGenerateBtn.disabled = false;
    els.aiGenerateBtn.textContent = 'AI 生成';
  }
}

function renderDrafts() {
  els.draftList.innerHTML = drafts
    .map(
      (d, i) => `
      <div class="draft" data-i="${i}">
        <div class="draft-field"><label>题面</label><input class="d-question" value="${escapeHtml(d.question)}" /></div>
        <div class="draft-field"><label>答案</label><textarea class="d-answer" rows="2">${escapeHtml(d.answer)}</textarea></div>
        <div class="draft-field"><label>分类</label><input class="d-category" value="${escapeHtml(d.category)}" /></div>
        <button class="btn small danger d-del" data-i="${i}">删除</button>
      </div>`
    )
    .join('');
}

function onDraftClick(e) {
  if (e.target.classList.contains('d-del')) {
    const i = Number(e.target.dataset.i);
    drafts.splice(i, 1);
    renderDrafts();
  }
}

async function aiConfirm() {
  const items = [...els.draftList.querySelectorAll('.draft')]
    .map((node) => ({
      question: node.querySelector('.d-question').value.trim(),
      answer: node.querySelector('.d-answer').value.trim(),
      category: node.querySelector('.d-category').value.trim(),
    }))
    .filter((d) => d.question && d.answer);

  if (!items.length) {
    toast('没有可入库的卡片');
    return;
  }

  const payload = items.map((d) => ({
    id: genId('c'),
    question: d.question,
    answer: d.answer,
    category: d.category || '未分类',
    mastered: false,
  }));

  try {
    await db.batchSaveCards(payload);
    toast(`已入库 ${payload.length} 张`);
    drafts = [];
    els.draftList.innerHTML = '';
    els.aiDrafts.hidden = true;
    els.aiInput.value = '';
    await load();
  } catch (err) {
    toast('入库失败：' + err);
  }
}

function cancelDrafts() {
  drafts = [];
  els.draftList.innerHTML = '';
  els.aiDrafts.hidden = true;
}

function switchAiMode(mode) {
  const entry = mode === 'entry';
  els.entryMode.hidden = !entry;
  els.queryMode.hidden = entry;
  els.aiModeEntry.classList.toggle('active', entry);
  els.aiModeQuery.classList.toggle('active', !entry);
}

async function aiQuery() {
  const q = els.queryInput.value.trim();
  if (!q) {
    toast('请输入要查询的问题');
    return;
  }
  els.queryBtn.disabled = true;
  els.queryBtn.textContent = '查询中…';
  try {
    const answer = await ai.queryKnowledge(q);
    els.queryAnswer.textContent = answer;
    els.queryOutput.hidden = false;
  } catch (err) {
    toast('查询失败：' + err);
  } finally {
    els.queryBtn.disabled = false;
    els.queryBtn.textContent = '查询';
  }
}

async function exportJson() {
  try {
    const path = await db.exportJson();
    toast('已导出到：' + path);
  } catch (err) {
    toast('导出失败：' + err);
  }
}

async function doImport(text) {
  if (!text.trim()) {
    toast('内容为空，无法导入');
    return;
  }
  try {
    const n = await db.importJson(text);
    toast('已导入 ' + n + ' 张卡片');
    els.importInput.value = '';
    await load();
  } catch (err) {
    toast('导入失败：' + err);
  }
}

async function importJson() {
  await doImport(els.importInput.value);
}

async function importFile() {
  const file = els.importFile.files[0];
  if (!file) return;
  try {
    const text = await file.text();
    await doImport(text);
  } catch (err) {
    toast('读取文件失败：' + err);
  } finally {
    els.importFile.value = '';
  }
}

window.addEventListener('DOMContentLoaded', async () => {
  els.aiInput = document.querySelector('#ai-input');
  els.aiGenerateBtn = document.querySelector('#ai-generate-btn');
  els.aiDrafts = document.querySelector('#ai-drafts');
  els.draftList = document.querySelector('#ai-draft-list');
  els.aiConfirmBtn = document.querySelector('#ai-confirm-btn');
  els.aiCancelBtn = document.querySelector('#ai-cancel-btn');
  els.form = document.querySelector('#card-form');
  els.formTitle = document.querySelector('#form-title');
  els.fId = document.querySelector('#f-id');
  els.fQuestion = document.querySelector('#f-question');
  els.fAnswer = document.querySelector('#f-answer');
  els.fCategory = document.querySelector('#f-category');
  els.categoryList = document.querySelector('#category-list');
  els.saveBtn = document.querySelector('#save-btn');
  els.resetBtn = document.querySelector('#reset-btn');
  els.listEmpty = document.querySelector('#list-empty');
  els.cardTable = document.querySelector('#card-table');
  els.tbody = document.querySelector('#card-tbody');
  els.aiModeEntry = document.querySelector('#ai-mode-entry');
  els.aiModeQuery = document.querySelector('#ai-mode-query');
  els.entryMode = document.querySelector('#entry-mode');
  els.queryMode = document.querySelector('#query-mode');
  els.queryInput = document.querySelector('#query-input');
  els.queryBtn = document.querySelector('#query-btn');
  els.queryOutput = document.querySelector('#query-output');
  els.queryAnswer = document.querySelector('#query-answer');
  els.exportBtn = document.querySelector('#export-btn');
  els.importBtn = document.querySelector('#import-btn');
  els.importInput = document.querySelector('#import-input');
  els.importFileBtn = document.querySelector('#import-file-btn');
  els.importFile = document.querySelector('#import-file');

  els.form.addEventListener('submit', submitForm);
  els.resetBtn.addEventListener('click', resetForm);
  els.aiGenerateBtn.addEventListener('click', aiGenerate);
  els.aiConfirmBtn.addEventListener('click', aiConfirm);
  els.aiCancelBtn.addEventListener('click', cancelDrafts);
  els.tbody.addEventListener('click', onTableClick);
  els.draftList.addEventListener('click', onDraftClick);
  els.aiModeEntry.addEventListener('click', () => switchAiMode('entry'));
  els.aiModeQuery.addEventListener('click', () => switchAiMode('query'));
  els.queryBtn.addEventListener('click', aiQuery);
  els.exportBtn.addEventListener('click', exportJson);
  els.importBtn.addEventListener('click', importJson);
  els.importFileBtn.addEventListener('click', () => els.importFile.click());
  els.importFile.addEventListener('change', importFile);

  try {
    await load();
  } catch (e) {
    toast('加载失败：' + e);
  }
});

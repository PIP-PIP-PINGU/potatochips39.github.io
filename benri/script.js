const $ = (id) => document.getElementById(id);
const list = $('memo-list'), emptyMsg = $('empty-msg'), deleteModal = $('delete-modal');

const STORAGE_KEY = document.body.dataset.storage || 'memos';
const TEXT_KEY = document.body.dataset.textKey || 'text';
const NOTE_KEY = document.body.dataset.noteKey || 'answer';

let items = JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
let currentTab = 'pending', searchQuery = '', pendingDeleteId = null;

const ICONS = {
  grip: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="5" r="1"></circle><circle cx="9" cy="12" r="1"></circle><circle cx="9" cy="19" r="1"></circle><circle cx="15" cy="5" r="1"></circle><circle cx="15" cy="12" r="1"></circle><circle cx="15" cy="19" r="1"></circle></svg>',
  trash: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>',
  check: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>'
};

const saveAndRender = () => { localStorage.setItem(STORAGE_KEY, JSON.stringify(items)); render(); };

// 検索バー制御
if ($('toggle-search-btn')) {
  $('toggle-search-btn').onclick = () => {
    const show = $('search-bar').classList.toggle('hidden');
    $('toggle-search-btn').classList.toggle('active', !show);
    if (!show) $('search-input').focus(); else resetSearch();
  };
  $('search-input').oninput = (e) => {
    searchQuery = e.target.value.trim().toLowerCase();
    $('tab-bar').classList.toggle('hidden', searchQuery !== '');
    render();
  };
  $('clear-search-btn').onclick = () => {
    resetSearch();
    $('search-bar').classList.add('hidden');
    $('toggle-search-btn').classList.remove('active');
  };
}
function resetSearch() { searchQuery = ''; if ($('search-input')) $('search-input').value = ''; $('tab-bar').classList.remove('hidden'); render(); }

// タブ切り替え
document.querySelectorAll('.tab-btn').forEach((btn) => {
  btn.onclick = () => {
    document.querySelectorAll('.tab-btn').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    currentTab = btn.dataset.tab;
    render();
  };
});

// リスト描画
function render() {
  list.innerHTML = '';
  const pending = items.filter((m) => !m[NOTE_KEY]?.trim());
  $('count-pending').textContent = pending.length;
  $('count-solved').textContent = items.length - pending.length;

  const filtered = items.filter((m) => {
    const title = m[TEXT_KEY] || '';
    const note = m[NOTE_KEY] || '';
    const hasNote = Boolean(note.trim());
    if (searchQuery) return title.toLowerCase().includes(searchQuery) || (hasNote && note.toLowerCase().includes(searchQuery));
    return currentTab === 'pending' ? !hasNote : hasNote;
  });

  emptyMsg.classList.toggle('hidden', filtered.length > 0);
  if (!filtered.length) emptyMsg.textContent = searchQuery ? '一致する項目が見つかりません' : '項目はまだありません';

  filtered.forEach((item) => {
    const title = item[TEXT_KEY] || '';
    const note = item[NOTE_KEY] || '';
    const hasNote = Boolean(note.trim());

    const li = document.createElement('li');
    li.className = 'memo-item clickable';
    li.dataset.id = item.id;

    li.innerHTML = `
      <div class="memo-top">
        ${!searchQuery ? `<span class="drag-handle" title="ドラッグで移動">${ICONS.grip}</span>` : ''}
        <div class="memo-text"></div>
      </div>
      ${hasNote ? `<div class="memo-sub"></div>` : ''}
    `;

    li.querySelector('.memo-text').textContent = title;
    if (hasNote) li.querySelector('.memo-sub').textContent = note;

    // タップで即編集（すでに他が開いていれば閉じてから開く）
    li.onclick = (e) => {
      e.stopPropagation();
      if (li.querySelector('.editor-box')) return;
      closeAllEditors();
      openEditor(li, item);
    };

    const handle = li.querySelector('.drag-handle');
    if (handle) setupDrag(handle, li);

    list.appendChild(li);
  });
}

// 開いている編集ボックスをすべて閉じる
function closeAllEditors() {
  document.querySelectorAll('.editor-box').forEach((box) => {
    const li = box.closest('.memo-item');
    box.remove();
    if (li) {
      li.classList.add('clickable');
      li.querySelector('.memo-top')?.classList.remove('hidden');
      li.querySelector('.memo-sub')?.classList.remove('hidden');
    }
  });
}

// カード以外の場所をタップしたら編集を閉じる（削除モーダル操作中は閉じない）
document.addEventListener('click', (e) => {
  if (!deleteModal.classList.contains('hidden')) return;
  if (!e.target.closest('.memo-item')) closeAllEditors();
});

// タッチ＆マウス対応ドラッグ並び替え
function setupDrag(handle, li) {
  handle.onclick = (e) => e.stopPropagation();

  const startDrag = () => {
    closeAllEditors();
    li.classList.add('dragging');
    const onMove = (clientY) => {
      const siblings = [...list.querySelectorAll('.memo-item:not(.dragging)')];
      const nextSibling = siblings.find((sib) => {
        const rect = sib.getBoundingClientRect();
        return clientY < rect.top + rect.height / 2;
      });
      list.insertBefore(li, nextSibling || null);
    };

    const endDrag = () => {
      li.classList.remove('dragging');
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', endDrag);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', endDrag);

      const newOrderIds = [...list.querySelectorAll('.memo-item')].map((el) => Number(el.dataset.id));
      const reordered = newOrderIds.map((id) => items.find((i) => i.id === id));
      const others = items.filter((i) => !newOrderIds.includes(i.id));
      items = [...reordered, ...others];
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    };

    const onMouseMove = (e) => onMove(e.clientY);
    const onTouchMove = (e) => { e.preventDefault(); onMove(e.touches[0].clientY); };

    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', endDrag);
    window.addEventListener('touchmove', onTouchMove, { passive: false });
    window.addEventListener('touchend', endDrag);
  };

  handle.onmousedown = (e) => { e.preventDefault(); e.stopPropagation(); startDrag(); };
  handle.ontouchstart = (e) => { e.stopPropagation(); startDrag(); };
}

// 編集ボックス（削除・保存の2ボタンのみ）
function openEditor(li, item) {
  li.classList.remove('clickable');
  const topDiv = li.querySelector('.memo-top');
  const subDiv = li.querySelector('.memo-sub');

  topDiv.classList.add('hidden');
  if (subDiv) subDiv.classList.add('hidden');

  const box = document.createElement('div');
  box.className = 'editor-box';
  box.onclick = (e) => e.stopPropagation();
  box.innerHTML = `
    <input type="text" class="title-edit-input" placeholder="タイトル...">
    <textarea class="answer-textarea" placeholder="メモ・詳細を入力..."></textarea>
    <div class="editor-actions">
      <button type="button" class="btn-text btn-left del-btn">${ICONS.trash} 削除</button>
      <button type="button" class="btn-text primary save-btn">${ICONS.check} 保存</button>
    </div>
  `;

  const titleInput = box.querySelector('.title-edit-input');
  const textarea = box.querySelector('textarea');
  titleInput.value = item[TEXT_KEY] || '';
  textarea.value = item[NOTE_KEY] || '';

  box.querySelector('.del-btn').onclick = () => {
    pendingDeleteId = item.id;
    $('delete-target-text').textContent = `「${item[TEXT_KEY]}」`;
    deleteModal.classList.remove('hidden');
  };

  box.querySelector('.save-btn').onclick = () => {
    const newTitle = titleInput.value.trim();
    if (!newTitle) return;
    item[TEXT_KEY] = newTitle;
    item[NOTE_KEY] = textarea.value.trim();
    saveAndRender();
  };

  li.appendChild(box);
  textarea.focus();
}

// 削除確認モーダル
const closeModal = () => { pendingDeleteId = null; deleteModal.classList.add('hidden'); };
$('cancel-delete-btn').onclick = closeModal;
deleteModal.onclick = (e) => { if (e.target === deleteModal) closeModal(); };
$('confirm-delete-btn').onclick = () => {
  if (pendingDeleteId !== null) { items = items.filter((m) => m.id !== pendingDeleteId); saveAndRender(); }
  closeModal();
};

// 新規追加
$('memo-form').onsubmit = (e) => {
  e.preventDefault();
  const text = $('memo-input').value.trim();
  if (!text) return;
  const newItem = { id: Date.now() };
  newItem[TEXT_KEY] = text;
  newItem[NOTE_KEY] = '';
  items.unshift(newItem);
  $('memo-input').value = '';
  if (currentTab !== 'pending') document.querySelector('[data-tab="pending"]').click();
  saveAndRender();
};

render();
if ('serviceWorker' in navigator) window.addEventListener('load', () => navigator.serviceWorker.register('../sw.js'));

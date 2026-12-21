const $ = (id) => document.getElementById(id);
const list = $('memo-list'), emptyMsg = $('empty-msg'), deleteModal = $('delete-modal');

let memos = JSON.parse(localStorage.getItem('nandaro_memos')) || [];
let currentTab = 'pending', searchQuery = '', pendingDeleteId = null;

const ICONS = {
  chevron: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"></polyline></svg>',
  edit: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg>',
  trash: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>',
  close: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>',
  check: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>',
  search: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>'
};

const openAiSearch = (text) => window.open('https://www.google.com/search?udm=50&q=' + encodeURIComponent(text), '_blank', 'noopener,noreferrer');
const saveAndRender = () => { localStorage.setItem('nandaro_memos', JSON.stringify(memos)); render(); };

// 検索バー開閉・入力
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

function resetSearch() {
  searchQuery = '';
  $('search-input').value = '';
  $('tab-bar').classList.remove('hidden');
  render();
}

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
  const pending = memos.filter((m) => !m.answer?.trim());
  $('count-pending').textContent = pending.length;
  $('count-solved').textContent = memos.length - pending.length;

  const filtered = memos.filter((m) => {
    const hasAns = Boolean(m.answer?.trim());
    if (searchQuery) return m.text.toLowerCase().includes(searchQuery) || (hasAns && m.answer.toLowerCase().includes(searchQuery));
    return currentTab === 'pending' ? !hasAns : hasAns;
  });

  emptyMsg.classList.toggle('hidden', filtered.length > 0);
  if (!filtered.length) emptyMsg.textContent = searchQuery ? '一致する記録が見つかりません' : (currentTab === 'pending' ? '保留中の疑問はありません' : 'まだ記録された答えはありません');

  filtered.forEach((memo) => {
    const hasAns = Boolean(memo.answer?.trim());
    const li = document.createElement('li');
    li.className = 'memo-item clickable';

    li.innerHTML = `
      <div class="memo-top">
        <div class="memo-text"></div>
        <div class="memo-actions">
          <button type="button" class="icon-btn edit-btn" title="編集・削除">${ICONS.edit}</button>
          ${hasAns ? `<span class="chevron-icon">${ICONS.chevron}</span>` : ''}
        </div>
      </div>
      ${hasAns ? `
        <div class="memo-answer-wrap hidden">
          <div class="memo-answer"></div>
          <div class="answer-footer" style="gap: 6px;">
            <button type="button" class="btn-subtle re-search-btn">${ICONS.search} もう一度調べる</button>
          </div>
        </div>` : ''}
    `;

    li.querySelector('.memo-text').textContent = memo.text;
    if (hasAns) {
      li.querySelector('.memo-answer').textContent = memo.answer;
      li.querySelector('.memo-answer-wrap').onclick = (e) => e.stopPropagation();
      li.querySelector('.re-search-btn').onclick = () => openAiSearch(memo.text);
    }

    li.querySelector('.edit-btn').onclick = (e) => { e.stopPropagation(); openEditor(li, memo); };
    li.onclick = () => {
      if (li.querySelector('.editor-box')) return;
      if (hasAns) li.classList.toggle('open', !li.querySelector('.memo-answer-wrap').classList.toggle('hidden'));
      else openAiSearch(memo.text);
    };

    list.appendChild(li);
  });
}

// タイトル＆答え編集ボックス
function openEditor(li, memo) {
  if (li.querySelector('.editor-box')) return;
  li.classList.remove('clickable');
  const topDiv = li.querySelector('.memo-top');
  const ansWrap = li.querySelector('.memo-answer-wrap');
  const wasHidden = ansWrap ? ansWrap.classList.contains('hidden') : true;

  topDiv.classList.add('hidden');
  if (ansWrap) ansWrap.classList.add('hidden');

  const box = document.createElement('div');
  box.className = 'editor-box';
  box.onclick = (e) => e.stopPropagation();
  box.innerHTML = `
    <input type="text" class="title-edit-input" placeholder="疑問のタイトル...">
    <textarea class="answer-textarea" placeholder="調べた記録や答えを入力..."></textarea>
    <div class="editor-actions">
      <button type="button" class="btn-text btn-left del-btn">${ICONS.trash} 削除</button>
      <button type="button" class="btn-text close-btn">${ICONS.close} 閉じる</button>
      <button type="button" class="btn-text primary save-btn">${ICONS.check} 保存</button>
    </div>
  `;

  const titleInput = box.querySelector('.title-edit-input');
  const textarea = box.querySelector('textarea');
  titleInput.value = memo.text;
  textarea.value = memo.answer || '';

  box.querySelector('.del-btn').onclick = () => { pendingDeleteId = memo.id; $('delete-target-text').textContent = `「${memo.text}」`; deleteModal.classList.remove('hidden'); };
  box.querySelector('.close-btn').onclick = () => {
    box.remove();
    li.classList.add('clickable');
    topDiv.classList.remove('hidden');
    if (ansWrap && !wasHidden) ansWrap.classList.remove('hidden');
  };
  box.querySelector('.save-btn').onclick = () => {
    const newTitle = titleInput.value.trim();
    if (!newTitle) return;
    memo.text = newTitle;
    memo.answer = textarea.value.trim();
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
  if (pendingDeleteId !== null) { memos = memos.filter((m) => m.id !== pendingDeleteId); saveAndRender(); }
  closeModal();
};

// 新規追加
$('memo-form').onsubmit = (e) => {
  e.preventDefault();
  const text = $('memo-input').value.trim();
  if (!text) return;
  memos.unshift({ id: Date.now(), text, answer: '' });
  $('memo-input').value = '';
  if (currentTab !== 'pending') document.querySelector('[data-tab="pending"]').click();
  saveAndRender();
};

render();
if ('serviceWorker' in navigator) window.addEventListener('load', () => navigator.serviceWorker.register('../sw.js'));

const $ = (id) => document.getElementById(id);
const list = $('song-list'), emptyMsg = $('empty-msg'), deleteModal = $('delete-modal');

let songs = JSON.parse(localStorage.getItem('karaoke_songs')) || [];
let currentTab = 'ready', searchQuery = '', pendingDeleteId = null;

const ICONS = {
  chevron: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"></polyline></svg>',
  edit: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg>',
  trash: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>',
  close: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>',
  check: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>',
  search: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>'
};

const searchLyrics = (title) => window.open('https://google.com' + encodeURIComponent(title + ' 歌詞'), '_blank', 'noopener,noreferrer');
const saveAndRender = () => { localStorage.setItem('karaoke_songs', JSON.stringify(songs)); render(); };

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

$('clear-search-btn').onclick = () => { resetSearch(); $('search-bar').classList.add('hidden'); $('toggle-search-btn').classList.remove('active'); };
function resetSearch() { searchQuery = ''; $('search-input').value = ''; $('tab-bar').classList.remove('hidden'); render(); }

document.querySelectorAll('.tab-btn').forEach((btn) => {
  btn.onclick = () => {
    document.querySelectorAll('.tab-btn').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    currentTab = btn.dataset.tab;
    render();
  };
});

function render() {
  list.innerHTML = '';
  const readyList = songs.filter((s) => s.status !== 'practice');
  $('count-ready').textContent = readyList.length;
  $('count-practice').textContent = songs.length - readyList.length;

  const filtered = songs.filter((s) => {
    const isPractice = s.status === 'practice';
    if (searchQuery) return s.title.toLowerCase().includes(searchQuery) || (s.note && s.note.toLowerCase().includes(searchQuery));
    return currentTab === 'practice' ? isPractice : !isPractice;
  });

  emptyMsg.classList.toggle('hidden', filtered.length > 0);
  if (!filtered.length) emptyMsg.textContent = searchQuery ? '一致する曲が見つかりません' : (currentTab === 'practice' ? '練習中の曲はありません' : '持ち曲リストはまだ空です');

  filtered.forEach((song) => {
    const hasNote = Boolean(song.note?.trim());
    const li = document.createElement('li');
    li.className = 'memo-item clickable';

    li.innerHTML = `
      <div class="memo-top">
        <div class="memo-text"></div>
        <div class="memo-actions">
          <button type="button" class="icon-btn edit-btn" title="キー・メモ編集">${ICONS.edit}</button>
          ${hasNote ? `<span class="chevron-icon">${ICONS.chevron}</span>` : ''}
        </div>
      </div>
      ${hasNote ? `<div class="memo-answer-wrap hidden"><div class="memo-answer"></div><div class="answer-footer"><button type="button" class="btn-subtle lyrics-btn">${ICONS.search} 歌詞を見る</button></div></div>` : ''}
    `;

    li.querySelector('.memo-text').textContent = song.title;
    if (hasNote) {
      li.querySelector('.memo-answer').textContent = song.note;
      li.querySelector('.memo-answer-wrap').onclick = (e) => e.stopPropagation();
      li.querySelector('.lyrics-btn').onclick = () => searchLyrics(song.title);
    }

    li.querySelector('.edit-btn').onclick = (e) => { e.stopPropagation(); openEditor(li, song); };
    li.onclick = () => {
      if (li.querySelector('.editor-box')) return;
      if (hasNote) li.classList.toggle('open', !li.querySelector('.memo-answer-wrap').classList.toggle('hidden'));
      else searchLyrics(song.title);
    };

    list.appendChild(li);
  });
}

function openEditor(li, song) {
  if (li.querySelector('.editor-box')) return;
  li.classList.remove('clickable');
  const topDiv = li.querySelector('.memo-top');
  const noteWrap = li.querySelector('.memo-answer-wrap');
  const wasHidden = noteWrap ? noteWrap.classList.contains('hidden') : true;

  topDiv.classList.add('hidden');
  if (noteWrap) noteWrap.classList.add('hidden');

  const box = document.createElement('div');
  box.className = 'editor-box';
  box.onclick = (e) => e.stopPropagation();
  box.innerHTML = `
    <input type="text" class="title-edit-input" placeholder="曲名 / 歌手...">
    <textarea class="answer-textarea" placeholder="キー設定（例：-4）や歌い方のメモ..."></textarea>
    <div class="editor-actions">
      <button type="button" class="btn-text btn-left del-btn">${ICONS.trash} 削除</button>
      <button type="button" class="btn-text toggle-status-btn">${song.status === 'practice' ? '持ち曲へ' : '練習中へ'}</button>
      <button type="button" class="btn-text close-btn">${ICONS.close} 閉じる</button>
      <button type="button" class="btn-text primary save-btn">${ICONS.check} 保存</button>
    </div>
  `;

  const titleInput = box.querySelector('.title-edit-input');
  const textarea = box.querySelector('textarea');
  titleInput.value = song.title;
  textarea.value = song.note || '';

  box.querySelector('.del-btn').onclick = () => { pendingDeleteId = song.id; $('delete-target-text').textContent = `「${song.title}」`; deleteModal.classList.remove('hidden'); };
  box.querySelector('.toggle-status-btn').onclick = () => { song.status = song.status === 'practice' ? 'ready' : 'practice'; saveAndRender(); };
  box.querySelector('.close-btn').onclick = () => { box.remove(); li.classList.add('clickable'); topDiv.classList.remove('hidden'); if (noteWrap && !wasHidden) noteWrap.classList.remove('hidden'); };
  box.querySelector('.save-btn').onclick = () => {
    const newTitle = titleInput.value.trim();
    if (!newTitle) return;
    song.title = newTitle;
    song.note = textarea.value.trim();
    saveAndRender();
  };

  li.appendChild(box);
  textarea.focus();
}

const closeModal = () => { pendingDeleteId = null; deleteModal.classList.add('hidden'); };
$('cancel-delete-btn').onclick = closeModal;
deleteModal.onclick = (e) => { if (e.target === deleteModal) closeModal(); };
$('confirm-delete-btn').onclick = () => {
  if (pendingDeleteId !== null) { songs = songs.filter((s) => s.id !== pendingDeleteId); saveAndRender(); }
  closeModal();
};

$('song-form').onsubmit = (e) => {
  e.preventDefault();
  const title = $('song-input').value.trim();
  if (!title) return;
  songs.unshift({ id: Date.now(), title, note: '', status: currentTab });
  $('song-input').value = '';
  saveAndRender();
};

render();
if ('serviceWorker' in navigator) window.addEventListener('load', () => navigator.serviceWorker.register('../sw.js'));

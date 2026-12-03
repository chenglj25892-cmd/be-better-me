import { store, NOTE_TAGS } from '../store.js';

let activeTag = '全部';
let searchQuery = '';

function formatTime(ts) {
  const d = new Date(ts);
  const m = d.getMonth() + 1;
  const day = d.getDate();
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${m}月${day}日 ${hh}:${mm}`;
}

export function renderNotesView(container, ctx) {
  const { esc, openNoteModal, toast } = ctx;
  const notes = [...store.state.notes].sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt - a.updatedAt);

  const filtered = notes.filter((n) => {
    if (activeTag !== '全部' && n.tag !== activeTag) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      return n.content.toLowerCase().includes(q) || (n.tag || '').toLowerCase().includes(q);
    }
    return true;
  });

  const tags = ['全部', ...NOTE_TAGS];

  container.innerHTML = `
    <div class="page-header">
      <h1 class="page-title">随手记</h1>
      <button class="btn-pill" id="btn-notes-add">+ 写一条</button>
    </div>

    <div class="quick-add-row" style="margin-bottom:10px;">
      <input id="note-search-input" class="quick-input" type="search" placeholder="搜索随手记..." value="${esc(searchQuery)}" />
    </div>

    <div class="segment-scroll">
      ${tags
        .map(
          (t) => `<button class="segment-btn ${activeTag === t ? 'active' : ''}" data-note-tag="${esc(t)}">${esc(t)}</button>`
        )
        .join('')}
    </div>

    ${
      filtered.length > 0
        ? filtered
            .map(
              (n) => `
          <div class="note-card ${n.pinned ? 'pinned' : ''}">
            <div class="note-body" data-action="edit-note" data-id="${n.id}" style="cursor:pointer;">${esc(n.content)}</div>
            <div class="note-footer">
              <div style="display:flex;align-items:center;gap:6px;">
                <span class="tag-chip">${n.pinned ? '📌 ' : ''}${esc(n.tag || '备忘')}</span>
                <span>${formatTime(n.updatedAt || n.createdAt)}</span>
              </div>
              <div style="display:flex;gap:6px;">
                <button class="btn-pill-subtle" data-action="pin-note" data-id="${n.id}">${n.pinned ? '取消置顶' : '置顶'}</button>
                <button class="btn-pill" data-action="note-to-today" data-id="${n.id}">转待办</button>
              </div>
            </div>
          </div>
        `
            )
            .join('')
        : `<div class="empty-state">暂无匹配的随手记<br/>点击右上角「+ 写一条」随时记录想法吧</div>`
    }
  `;

  container.querySelector('#btn-notes-add')?.addEventListener('click', () => openNoteModal());

  const searchInput = container.querySelector('#note-search-input');
  searchInput?.addEventListener('input', (e) => {
    searchQuery = e.target.value;
    renderNotesView(container, ctx);
    // Keep cursor at end after rerender
    const nextInput = container.querySelector('#note-search-input');
    if (nextInput) {
      nextInput.focus();
      nextInput.setSelectionRange(nextInput.value.length, nextInput.value.length);
    }
  });

  container.querySelectorAll('[data-note-tag]').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeTag = btn.dataset.noteTag;
      renderNotesView(container, ctx);
    });
  });

  container.querySelectorAll('[data-action="edit-note"]').forEach((el) => {
    el.addEventListener('click', () => {
      const note = store.state.notes.find((n) => n.id === el.dataset.id);
      if (note) openNoteModal(note);
    });
  });

  container.querySelectorAll('[data-action="pin-note"]').forEach((el) => {
    el.addEventListener('click', () => {
      const note = store.state.notes.find((n) => n.id === el.dataset.id);
      if (!note) return;
      store.updateNote(note.id, { pinned: !note.pinned });
      toast(note.pinned ? '已置顶' : '已取消置顶');
    });
  });

  container.querySelectorAll('[data-action="note-to-today"]').forEach((el) => {
    el.addEventListener('click', () => {
      const note = store.state.notes.find((n) => n.id === el.dataset.id);
      if (!note) return;
      const firstLine = note.content.split('\n')[0].slice(0, 50);
      store.addTask({ title: firstLine, bucket: 'today', category: '其他', note: '来自随手记' });
      toast('已转为今日待办');
    });
  });
}

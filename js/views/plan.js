import { store, BUCKETS, getTodayStr } from '../store.js';

let activeFilter = 'all'; // 'all' | 'today' | 'tomorrow' | 'week' | 'month' | 'habits'

export function renderPlanView(container, ctx) {
  const { esc, openTaskModal, openHabitModal, toast } = ctx;
  const state = store.state;
  const todayStr = getTodayStr();

  const segments = [
    { id: 'all', label: '全部计划' },
    { id: 'today', label: '今天' },
    { id: 'tomorrow', label: '明天' },
    { id: 'week', label: '一周内' },
    { id: 'month', label: '一个月内' },
    { id: 'habits', label: '每日重复' },
  ];

  const renderTaskCard = (t) => `
    <div class="task-item ${t.completed ? 'completed' : ''}">
      <span class="task-bar" style="background:${t.color || '#6b7280'}"></span>
      <button class="check-circle ${t.completed ? 'checked' : ''}" data-action="toggle-task" data-id="${t.id}" aria-label="完成">
        ${t.completed ? '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>' : ''}
      </button>
      <div class="task-main" data-action="edit-task" data-id="${t.id}">
        <div class="task-title">${esc(t.title)}</div>
        <div class="task-meta">
          <span>${esc(t.category || '其他')}</span>
          ${t.note ? `<span>· ${esc(t.note)}</span>` : ''}
        </div>
      </div>
      ${
        !t.completed && t.bucket !== 'today'
          ? `<button class="btn-pill" data-action="move-today" data-id="${t.id}">放到今天</button>`
          : ''
      }
    </div>
  `;

  let bodyHtml = '';

  if (activeFilter === 'habits') {
    bodyHtml = `
      <div class="section-head" style="margin-top:4px;">
        <span class="section-title">每日重复打卡项目（自动每日重置）</span>
        <button class="btn-pill" id="btn-plan-add-habit">+ 新增</button>
      </div>
      <div class="task-list">
        ${
          state.habits.length > 0
            ? state.habits
                .map((h) => {
                  const isDone = Boolean(h.completions && h.completions[todayStr]);
                  const streak = store.getHabitStreak(h);
                  const totalDays = h.completions ? Object.keys(h.completions).length : 0;
                  return `
                    <div class="task-item ${isDone ? 'completed' : ''}">
                      <span class="task-bar" style="background:${h.color || '#8b5cf6'}"></span>
                      <button class="check-circle ${isDone ? 'checked' : ''}" data-action="toggle-habit" data-id="${h.id}" aria-label="打卡">
                        ${isDone ? '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>' : ''}
                      </button>
                      <div class="task-main" data-action="edit-habit" data-id="${h.id}">
                        <div class="task-title">${esc(h.title)}</div>
                        <div class="task-meta">
                          <span>${esc(h.category || '学习')}</span>
                          <span>· 累计 ${totalDays} 天</span>
                          ${streak > 0 ? `<span class="streak-badge">🔥 连续 ${streak} 天</span>` : ''}
                        </div>
                      </div>
                      <button class="btn-pill-subtle" data-action="edit-habit" data-id="${h.id}">编辑</button>
                    </div>
                  `;
                })
                .join('')
            : `<div class="empty-state">还没有每日重复项，点击右上角「+ 新增」添加你的习惯吧</div>`
        }
      </div>
    `;
  } else {
    const bucketsToRender = activeFilter === 'all' ? BUCKETS : BUCKETS.filter((b) => b.id === activeFilter);

    bodyHtml = bucketsToRender
      .map((bucket) => {
        const list = state.tasks.filter((t) => t.bucket === bucket.id);
        const activeList = list.filter((t) => !t.completed);
        const doneList = list.filter((t) => t.completed);
        return `
          <div class="section-head">
            <span class="section-title">${bucket.fullLabel} <span class="section-count">(${activeList.length})</span></span>
            <button class="btn-pill" data-action="add-bucket" data-bucket="${bucket.id}">+ 添加</button>
          </div>
          <div class="task-list">
            ${activeList.map(renderTaskCard).join('')}
            ${doneList.map(renderTaskCard).join('')}
            ${
              list.length === 0
                ? `<div class="empty-state" style="padding:18px;">暂无「${bucket.fullLabel}」的事项</div>`
                : ''
            }
          </div>
        `;
      })
      .join('');
  }

  container.innerHTML = `
    <div class="page-header">
      <h1 class="page-title">计划</h1>
      <button class="btn-pill" id="btn-plan-new">+ 新建计划</button>
    </div>

    <div class="segment-scroll">
      ${segments
        .map(
          (s) =>
            `<button class="segment-btn ${activeFilter === s.id ? 'active' : ''}" data-seg="${s.id}">${s.label}</button>`
        )
        .join('')}
    </div>

    ${bodyHtml}
  `;

  // Bind events
  container.querySelector('#btn-plan-new')?.addEventListener('click', () => {
    if (activeFilter === 'habits') {
      openHabitModal();
    } else {
      const defaultBucket = activeFilter === 'all' ? 'today' : activeFilter;
      openTaskModal(null, defaultBucket);
    }
  });

  container.querySelector('#btn-plan-add-habit')?.addEventListener('click', () => openHabitModal());

  container.querySelectorAll('[data-seg]').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeFilter = btn.dataset.seg;
      renderPlanView(container, ctx);
    });
  });

  container.querySelectorAll('[data-action="add-bucket"]').forEach((btn) => {
    btn.addEventListener('click', () => openTaskModal(null, btn.dataset.bucket));
  });

  container.querySelectorAll('[data-action="toggle-task"]').forEach((el) => {
    el.addEventListener('click', () => store.toggleTask(el.dataset.id));
  });

  container.querySelectorAll('[data-action="edit-task"]').forEach((el) => {
    el.addEventListener('click', () => {
      const task = store.state.tasks.find((t) => t.id === el.dataset.id);
      if (task) openTaskModal(task);
    });
  });

  container.querySelectorAll('[data-action="move-today"]').forEach((el) => {
    el.addEventListener('click', () => {
      store.moveTaskToBucket(el.dataset.id, 'today');
      toast('已放到今天');
    });
  });

  container.querySelectorAll('[data-action="toggle-habit"]').forEach((el) => {
    el.addEventListener('click', () => store.toggleHabitToday(el.dataset.id));
  });

  container.querySelectorAll('[data-action="edit-habit"]').forEach((el) => {
    el.addEventListener('click', () => {
      const h = store.state.habits.find((item) => item.id === el.dataset.id);
      if (h) openHabitModal(h);
    });
  });
}

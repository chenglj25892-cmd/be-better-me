import { store, getTodayStr, formatCnDate, getActiveBirthdays } from '../store.js';
import { getDayRestriction, getNextRestrictedDay } from '../beijing.js';

let showDone = false;
let showUpcoming = true;

export function renderTodayView(container, ctx) {
  const { esc, openTaskModal, openHabitModal, openNoteModal, switchTab, toast } = ctx;
  const todayStr = getTodayStr();
  const state = store.state;

  // 1. 北京限号状态
  const tail = state.plate.tailDigit;
  const freeDates = state.plate.customFreeDates || [];
  const todayRule = getDayRestriction(new Date(), tail, freeDates);
  const nextRestricted = getNextRestrictedDay(new Date(), tail, freeDates);

  let heroClass = '';
  let heroTitle = '';
  let heroSub = '';
  if (todayRule.isRestricted) {
    heroClass = 'alert-restricted';
    heroTitle = `🚗 今日限行 · 尾号 ${tail}`;
    heroSub = `7:00 - 20:00 五环内限行 · 今日北京限行 ${todayRule.pairText}`;
  } else if (nextRestricted && nextRestricted.daysAway === 1) {
    heroClass = 'alert-warn';
    heroTitle = `🚗 今日不限行 · 明天限行 (尾号 ${tail})`;
    heroSub = todayRule.pair
      ? `今日北京限行 ${todayRule.pairText} · 明天 ${nextRestricted.weekdayName} 记得安排出行`
      : `${todayRule.reason} · 明天 ${nextRestricted.weekdayName} 限行`;
  } else {
    const nextText = nextRestricted
      ? `下次限行：${nextRestricted.weekdayName} (${nextRestricted.date.getMonth() + 1}月${nextRestricted.date.getDate()}日，${nextRestricted.daysAway}天后)`
      : '近期无限行';
    heroTitle = `🚗 今日不限行 · ${esc(state.plate.plateNumber)}`;
    heroSub = todayRule.pair
      ? `今日北京限行 ${todayRule.pairText} · ${nextText}`
      : `${todayRule.reason} · ${nextText}`;
  }

  // 2. 7天内生日提醒
  const activeBirthdays = getActiveBirthdays(state.birthdays);

  // 3. 便签预览（最多展示2条置顶或最新）
  const sortedNotes = [...state.notes].sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt - a.updatedAt);
  const previewNotes = sortedNotes.slice(0, 2);

  // 4. 今日安排（每日重复 + 今日待办）
  const activeHabits = state.habits.filter((h) => !(h.completions && h.completions[todayStr]));
  const doneHabits = state.habits.filter((h) => h.completions && h.completions[todayStr]);

  const todayTasks = state.tasks.filter((t) => t.bucket === 'today');
  const activeTasks = todayTasks.filter((t) => !t.completed);
  const doneTasks = todayTasks.filter((t) => t.completed);

  const pendingTotal = activeHabits.length + activeTasks.length;
  const doneTotal = doneHabits.length + doneTasks.length;

  // 5. 近期要安排的（明天 / 一周内 / 一个月内 未完成）
  const upcomingTasks = state.tasks.filter((t) => !t.completed && t.bucket !== 'today');
  const bucketLabelMap = { tomorrow: '明天', week: '一周内', month: '一个月内' };

  const renderHabitRow = (h, isDone) => {
    const streak = store.getHabitStreak(h);
    return `
      <div class="task-item ${isDone ? 'completed' : ''}" data-habit-id="${h.id}">
        <span class="task-bar" style="background:${h.color || '#8b5cf6'}"></span>
        <button class="check-circle ${isDone ? 'checked' : ''}" data-action="toggle-habit" data-id="${h.id}" aria-label="打卡">
          ${isDone ? '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>' : ''}
        </button>
        <div class="task-main" data-action="edit-habit" data-id="${h.id}">
          <div class="task-title">${esc(h.title)}</div>
          <div class="task-meta">
            <span>每天重复</span>
            <span>·</span>
            <span>${esc(h.category || '未分类')}</span>
            ${streak > 0 ? `<span class="streak-badge">🔥 连续 ${streak} 天</span>` : ''}
          </div>
        </div>
        <div class="task-actions">
          <button class="icon-btn" data-action="edit-habit" data-id="${h.id}" aria-label="编辑">
            <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" opacity="0.55">
              <circle cx="9" cy="6" r="1.5"/><circle cx="15" cy="6" r="1.5"/>
              <circle cx="9" cy="12" r="1.5"/><circle cx="15" cy="12" r="1.5"/>
              <circle cx="9" cy="18" r="1.5"/><circle cx="15" cy="18" r="1.5"/>
            </svg>
          </button>
        </div>
      </div>
    `;
  };

  const renderTaskRow = (t) => `
    <div class="task-item ${t.completed ? 'completed' : ''}" data-task-id="${t.id}">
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
      <div class="task-actions">
        <button class="icon-btn" data-action="edit-task" data-id="${t.id}" aria-label="编辑">
          <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" opacity="0.55">
            <circle cx="9" cy="6" r="1.5"/><circle cx="15" cy="6" r="1.5"/>
            <circle cx="9" cy="12" r="1.5"/><circle cx="15" cy="12" r="1.5"/>
            <circle cx="9" cy="18" r="1.5"/><circle cx="15" cy="18" r="1.5"/>
          </svg>
        </button>
      </div>
    </div>
  `;

  container.innerHTML = `
    <div class="page-header">
      <h1 class="page-title">今天</h1>
      <span class="page-date">${formatCnDate()}</span>
    </div>

    <!-- 北京限号速览卡 -->
    <div class="card hero-card ${heroClass}">
      <div style="min-width:0;flex:1;">
        <div class="hero-title">${heroTitle}</div>
        <div class="hero-sub">${heroSub}</div>
      </div>
      <button class="btn-primary" id="btn-go-plate" style="padding:8px 13px;font-size:13px;">限号详情</button>
    </div>

    <!-- 提前7天生日提醒横幅 -->
    ${activeBirthdays
      .map((b) => {
        const c = b.countdown;
        const text = c.isToday
          ? `今天是 ${esc(b.name)} 的生日！`
          : `${esc(b.name)} 还有 ${c.daysUntil} 天过生日`;
        const ageStr = c.turningAge ? ` · ${c.turningAge}岁` : '';
        const noteStr = b.note ? ` · ${esc(b.note)}` : '';
        return `
          <div class="birthday-banner">
            <div class="birthday-banner-left">
              <span class="birthday-emoji">${c.isToday ? '🎉' : '🎂'}</span>
              <div style="min-width:0;">
                <div class="birthday-text">${text}</div>
                <div class="birthday-sub">${c.nextDateLabel}${ageStr}${noteStr}</div>
              </div>
            </div>
            <button class="btn-pill" data-action="greet-bday" data-id="${b.id}" data-year="${c.nextYear}">
              ${c.isGreetedThisYear ? '已祝贺 ✓' : '标记已祝'}
            </button>
          </div>
        `;
      })
      .join('')}

    <!-- 便签（随手记）快览 -->
    <div class="section-head" style="margin-top:8px;">
      <span class="section-title">便签</span>
      <div style="display:flex;gap:6px;align-items:center;">
        ${state.notes.length > 2 ? `<button class="btn-pill-subtle" id="btn-all-notes">全部 ${state.notes.length}</button>` : ''}
        <button class="btn-pill" id="btn-add-note-quick">+ 写一条</button>
      </div>
    </div>
    ${
      previewNotes.length > 0
        ? `<div class="note-preview-list">
            ${previewNotes
              .map(
                (n) => `
              <div class="note-mini" data-action="edit-note" data-id="${n.id}">
                <div class="note-mini-text">${n.pinned ? '📌 ' : ''}${esc(n.content)}</div>
                <span class="tag-chip">${esc(n.tag || '备忘')}</span>
              </div>
            `
              )
              .join('')}
          </div>`
        : ''
    }

    <!-- 快速添加今日待办 -->
    <form id="quick-add-form" class="quick-add-row">
      <input id="quick-add-input" class="quick-input" type="text" placeholder="今天要做什么?" autocomplete="off" />
      <button class="btn-primary" type="submit">记下</button>
    </form>

    <!-- 今天的安排（每日重复 + 今日待办） -->
    <div class="section-head">
      <span class="section-title">今天的安排</span>
      <div style="display:flex;align-items:center;gap:8px;">
        <button class="btn-pill" id="btn-add-habit-today">+ 每日重复</button>
        <span class="section-count">${pendingTotal} 件</span>
      </div>
    </div>

    <div class="task-list">
      ${activeTasks.map(renderTaskRow).join('')}
      ${activeHabits.map((h) => renderHabitRow(h, false)).join('')}
      ${
        pendingTotal === 0
          ? `<div class="empty-state">🎉 今天的安排都完成啦！<br/>上方输入框可以随时添加新事项。</div>`
          : ''
      }
    </div>

    <!-- 已完成折叠区 -->
    ${
      doneTotal > 0
        ? `
      <button class="collapse-toggle" id="btn-toggle-done" type="button">
        <span class="collapse-arrow ${showDone ? 'open' : ''}">▶</span>
        <span>已完成 ${doneTotal} 件</span>
      </button>
      ${
        showDone
          ? `<div class="task-list">
              ${doneTasks.map(renderTaskRow).join('')}
              ${doneHabits.map((h) => renderHabitRow(h, true)).join('')}
            </div>`
          : ''
      }
    `
        : ''
    }

    <!-- 近期要安排的（明天 / 一周内 / 一个月内 预览） -->
    <div class="section-head" style="margin-top:20px;">
      <button class="section-title" id="btn-toggle-upcoming" type="button">
        <span class="collapse-arrow ${showUpcoming ? 'open' : ''}">▶</span>
        <span>近期要安排的</span>
      </button>
      <span class="section-count">${upcomingTasks.length} 件</span>
    </div>
    ${
      showUpcoming
        ? upcomingTasks.length > 0
          ? `<div class="task-list">
              ${upcomingTasks
                .slice(0, 5)
                .map(
                  (t) => `
                <div class="task-item">
                  <span class="task-bar" style="background:${t.color || '#6b7280'}"></span>
                  <button class="check-circle" data-action="toggle-task" data-id="${t.id}" aria-label="完成"></button>
                  <div class="task-main" data-action="edit-task" data-id="${t.id}">
                    <div class="task-title">${esc(t.title)}</div>
                    <div class="task-meta">
                      <span>${bucketLabelMap[t.bucket] || ''}</span>
                      <span>·</span>
                      <span>${esc(t.category || '其他')}</span>
                    </div>
                  </div>
                  <button class="btn-pill" data-action="move-today" data-id="${t.id}">放到今天</button>
                </div>
              `
                )
                .join('')}
              ${
                upcomingTasks.length > 5
                  ? `<button class="btn-secondary" id="btn-see-all-plan" style="width:100%;margin-top:4px;">查看全部 ${upcomingTasks.length} 件计划</button>`
                  : ''
              }
            </div>`
          : `<div class="empty-state" style="padding:18px;">暂无近期计划，去「计划」页添加明天/一周/一个月内的目标吧</div>`
        : ''
    }
  `;

  // Bind events
  container.querySelector('#btn-go-plate')?.addEventListener('click', () => switchTab('life'));
  container.querySelector('#btn-all-notes')?.addEventListener('click', () => switchTab('notes'));
  container.querySelector('#btn-add-note-quick')?.addEventListener('click', () => openNoteModal());
  container.querySelector('#btn-add-habit-today')?.addEventListener('click', () => openHabitModal());
  container.querySelector('#btn-see-all-plan')?.addEventListener('click', () => switchTab('plan'));

  container.querySelector('#quick-add-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const input = container.querySelector('#quick-add-input');
    const title = input.value.trim();
    if (!title) return;
    store.addTask({ title, bucket: 'today', category: '其他' });
    input.value = '';
    toast('已记入今日安排');
  });

  container.querySelector('#btn-toggle-done')?.addEventListener('click', () => {
    showDone = !showDone;
    renderTodayView(container, ctx);
  });

  container.querySelector('#btn-toggle-upcoming')?.addEventListener('click', () => {
    showUpcoming = !showUpcoming;
    renderTodayView(container, ctx);
  });

  container.querySelectorAll('[data-action="toggle-habit"]').forEach((el) => {
    el.addEventListener('click', (e) => {
      e.stopPropagation();
      store.toggleHabitToday(el.dataset.id);
    });
  });

  container.querySelectorAll('[data-action="edit-habit"]').forEach((el) => {
    el.addEventListener('click', (e) => {
      e.stopPropagation();
      const habit = store.state.habits.find((h) => h.id === el.dataset.id);
      if (habit) openHabitModal(habit);
    });
  });

  container.querySelectorAll('[data-action="toggle-task"]').forEach((el) => {
    el.addEventListener('click', (e) => {
      e.stopPropagation();
      store.toggleTask(el.dataset.id);
    });
  });

  container.querySelectorAll('[data-action="edit-task"]').forEach((el) => {
    el.addEventListener('click', (e) => {
      e.stopPropagation();
      const task = store.state.tasks.find((t) => t.id === el.dataset.id);
      if (task) openTaskModal(task);
    });
  });

  container.querySelectorAll('[data-action="move-today"]').forEach((el) => {
    el.addEventListener('click', (e) => {
      e.stopPropagation();
      store.moveTaskToBucket(el.dataset.id, 'today');
      toast('已放到今天');
    });
  });

  container.querySelectorAll('[data-action="edit-note"]').forEach((el) => {
    el.addEventListener('click', () => {
      const note = store.state.notes.find((n) => n.id === el.dataset.id);
      if (note) openNoteModal(note);
    });
  });

  container.querySelectorAll('[data-action="greet-bday"]').forEach((el) => {
    el.addEventListener('click', () => {
      const b = store.state.birthdays.find((item) => item.id === el.dataset.id);
      if (!b) return;
      const yr = Number(el.dataset.year);
      const already = b.greetedYear === yr;
      store.updateBirthday(b.id, { greetedYear: already ? null : yr });
      toast(already ? '已取消祝贺标记' : `已标记为今年已向 ${b.name} 送祝福 🎉`);
    });
  });
}

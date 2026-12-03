import {
  store,
  CATEGORIES,
  BUCKETS,
  NOTE_TAGS,
  APP_VERSION,
  getTodayStr,
  getActiveBirthdays,
} from './store.js';
import { getDayRestriction, getNextRestrictedDay, extractTailDigit } from './beijing.js';
import { renderTodayView } from './views/today.js';
import { renderPlanView } from './views/plan.js';
import { renderStocksView } from './views/stocks.js';
import { renderNotesView } from './views/notes.js';
import { renderLifeView } from './views/life.js';

let currentTab = 'today';
let toastTimer = null;

const mainEl = document.getElementById('main-content');
const plateChipEl = document.getElementById('btn-quick-plate');
const lifeBadgeEl = document.getElementById('life-badge');
const modalOverlay = document.getElementById('modal-overlay');
const modalTitle = document.getElementById('modal-title');
const modalBody = document.getElementById('modal-body');
const modalClose = document.getElementById('modal-close');
const toastEl = document.getElementById('toast');

function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function toast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.add('hidden'), 2400);
}

function openModal(title, htmlContent) {
  modalTitle.textContent = title;
  modalBody.innerHTML = htmlContent;
  modalOverlay.classList.remove('hidden');
}

function closeModal() {
  modalOverlay.classList.add('hidden');
  modalBody.innerHTML = '';
}

modalClose.addEventListener('click', closeModal);
modalOverlay.addEventListener('click', (e) => {
  if (e.target === modalOverlay) closeModal();
});

// ---- Modals ----
function openHabitModal(habit = null) {
  const isEdit = Boolean(habit);
  let selectedCat = habit?.category || '学习';

  openModal(
    isEdit ? '编辑每日重复项' : '新增每日重复项',
    `
    <form id="habit-form">
      <div class="form-group">
        <label class="form-label">每日重复内容（如：学习英语、健身打卡、AI学习）</label>
        <input class="form-input" name="title" required placeholder="输入每天要重复的事情" value="${esc(habit?.title || '')}" />
      </div>
      <div class="form-group">
        <label class="form-label">分类标签</label>
        <div class="chip-group" id="habit-cat-chips">
          ${CATEGORIES.map(
            (c) =>
              `<button type="button" class="choice-chip ${selectedCat === c.id ? 'active' : ''}" data-cat="${c.id}">${c.label}</button>`
          ).join('')}
        </div>
      </div>
      <div class="modal-footer">
        ${isEdit ? `<button type="button" class="btn-danger" id="btn-del-habit">删除</button>` : ''}
        <button type="submit" class="btn-primary">${isEdit ? '保存修改' : '添加每日重复'}</button>
      </div>
    </form>
  `
  );

  modalBody.querySelectorAll('#habit-cat-chips .choice-chip').forEach((btn) => {
    btn.addEventListener('click', () => {
      selectedCat = btn.dataset.cat;
      modalBody.querySelectorAll('#habit-cat-chips .choice-chip').forEach((b) => b.classList.toggle('active', b === btn));
    });
  });

  modalBody.querySelector('#btn-del-habit')?.addEventListener('click', () => {
    store.deleteHabit(habit.id);
    closeModal();
    toast('已删除每日重复项');
  });

  modalBody.querySelector('#habit-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const title = e.target.title.value.trim();
    if (!title) return;
    if (isEdit) {
      store.updateHabit(habit.id, { title, category: selectedCat });
      toast('已更新');
    } else {
      store.addHabit({ title, category: selectedCat });
      toast('已添加每日重复项');
    }
    closeModal();
  });
}

function openTaskModal(task = null, defaultBucket = 'today') {
  const isEdit = Boolean(task);
  let selectedBucket = task?.bucket || defaultBucket;
  let selectedCat = task?.category || '其他';

  openModal(
    isEdit ? '编辑计划事项' : '新建计划事项',
    `
    <form id="task-form">
      <div class="form-group">
        <label class="form-label">要完成什么？</label>
        <input class="form-input" name="title" required placeholder="输入事项内容" value="${esc(task?.title || '')}" />
      </div>
      <div class="form-group">
        <label class="form-label">完成时间段</label>
        <div class="chip-group" id="task-bucket-chips">
          ${BUCKETS.map(
            (b) =>
              `<button type="button" class="choice-chip ${selectedBucket === b.id ? 'active' : ''}" data-bkt="${b.id}">${b.fullLabel}</button>`
          ).join('')}
        </div>
      </div>
      <div class="form-group">
        <label class="form-label">分类</label>
        <div class="chip-group" id="task-cat-chips">
          ${CATEGORIES.map(
            (c) =>
              `<button type="button" class="choice-chip ${selectedCat === c.id ? 'active' : ''}" data-cat="${c.id}">${c.label}</button>`
          ).join('')}
        </div>
      </div>
      <div class="form-group">
        <label class="form-label">备注（可选）</label>
        <input class="form-input" name="note" placeholder="补充细节..." value="${esc(task?.note || '')}" />
      </div>
      <div class="modal-footer">
        ${isEdit ? `<button type="button" class="btn-danger" id="btn-del-task">删除</button>` : ''}
        <button type="submit" class="btn-primary">${isEdit ? '保存修改' : '添加到计划'}</button>
      </div>
    </form>
  `
  );

  modalBody.querySelectorAll('#task-bucket-chips .choice-chip').forEach((btn) => {
    btn.addEventListener('click', () => {
      selectedBucket = btn.dataset.bkt;
      modalBody.querySelectorAll('#task-bucket-chips .choice-chip').forEach((b) => b.classList.toggle('active', b === btn));
    });
  });

  modalBody.querySelectorAll('#task-cat-chips .choice-chip').forEach((btn) => {
    btn.addEventListener('click', () => {
      selectedCat = btn.dataset.cat;
      modalBody.querySelectorAll('#task-cat-chips .choice-chip').forEach((b) => b.classList.toggle('active', b === btn));
    });
  });

  modalBody.querySelector('#btn-del-task')?.addEventListener('click', () => {
    store.deleteTask(task.id);
    closeModal();
    toast('已删除事项');
  });

  modalBody.querySelector('#task-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const title = e.target.title.value.trim();
    const note = e.target.note.value.trim();
    if (!title) return;
    if (isEdit) {
      store.updateTask(task.id, { title, bucket: selectedBucket, category: selectedCat, note });
      toast('已保存修改');
    } else {
      store.addTask({ title, bucket: selectedBucket, category: selectedCat, note });
      toast('已添加计划');
    }
    closeModal();
  });
}

function openNoteModal(note = null) {
  const isEdit = Boolean(note);
  let selectedTag = note?.tag || '备忘';
  let pinned = Boolean(note?.pinned);

  openModal(
    isEdit ? '编辑随手记' : '写一条随手记',
    `
    <form id="note-form">
      <div class="form-group">
        <label class="form-label">内容</label>
        <textarea class="form-textarea" name="content" required autofocus>${esc(note?.content || '')}</textarea>
      </div>
      <div class="form-group">
        <label class="form-label">标签</label>
        <div class="chip-group" id="note-tag-chips">
          ${NOTE_TAGS.map(
            (t) =>
              `<button type="button" class="choice-chip ${selectedTag === t ? 'active' : ''}" data-tag="${t}">${t}</button>`
          ).join('')}
          <button type="button" class="choice-chip ${pinned ? 'active' : ''}" id="btn-note-pin">📌 置顶</button>
        </div>
      </div>
      <div class="modal-footer">
        ${isEdit ? `<button type="button" class="btn-danger" id="btn-del-note">删除</button>` : ''}
        <button type="submit" class="btn-primary">${isEdit ? '保存' : '记下'}</button>
      </div>
    </form>
  `
  );

  modalBody.querySelector('textarea[name="content"]')?.focus();

  modalBody.querySelectorAll('#note-tag-chips [data-tag]').forEach((btn) => {
    btn.addEventListener('click', () => {
      selectedTag = btn.dataset.tag;
      modalBody.querySelectorAll('#note-tag-chips [data-tag]').forEach((b) => b.classList.toggle('active', b === btn));
    });
  });

  const pinBtn = modalBody.querySelector('#btn-note-pin');
  pinBtn?.addEventListener('click', () => {
    pinned = !pinned;
    pinBtn.classList.toggle('active', pinned);
  });

  modalBody.querySelector('#btn-del-note')?.addEventListener('click', () => {
    store.deleteNote(note.id);
    closeModal();
    toast('已删除随手记');
  });

  modalBody.querySelector('#note-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const content = e.target.content.value.trim();
    if (!content) return;
    if (isEdit) {
      store.updateNote(note.id, { content, tag: selectedTag, pinned });
      toast('已保存随手记');
    } else {
      store.addNote({ content, tag: selectedTag, pinned });
      toast('已记下');
    }
    closeModal();
  });
}

function openPlateModal() {
  const plate = store.state.plate;
  let selectedTail = plate.tailDigit;

  openModal(
    '设置我的北京车牌与尾号',
    `
    <form id="plate-form">
      <div class="form-group">
        <label class="form-label">车牌号（可选填完整车牌，如 京A·88887）</label>
        <input class="form-input" name="plateNumber" id="input-plate-str" placeholder="例如 京A·12347" value="${esc(plate.plateNumber)}" />
      </div>
      <div class="form-group">
        <label class="form-label">限行尾号（字母尾号按 0 计）</label>
        <div class="chip-group" id="tail-chips">
          ${[0, 1, 2, 3, 4, 5, 6, 7, 8, 9]
            .map(
              (d) =>
                `<button type="button" class="choice-chip ${Number(selectedTail) === d ? 'active' : ''}" data-tail="${d}">${d}</button>`
            )
            .join('')}
        </div>
      </div>
      <div class="modal-footer">
        <button type="submit" class="btn-primary">保存车牌设置</button>
      </div>
    </form>
  `
  );

  const plateInput = modalBody.querySelector('#input-plate-str');
  const tailButtons = modalBody.querySelectorAll('#tail-chips .choice-chip');

  plateInput.addEventListener('input', () => {
    const detected = extractTailDigit(plateInput.value, selectedTail);
    selectedTail = detected;
    tailButtons.forEach((b) => b.classList.toggle('active', Number(b.dataset.tail) === Number(selectedTail)));
  });

  tailButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      selectedTail = Number(btn.dataset.tail);
      tailButtons.forEach((b) => b.classList.toggle('active', b === btn));
    });
  });

  modalBody.querySelector('#plate-form').addEventListener('submit', (e) => {
    e.preventDefault();
    store.updatePlate({ plateNumber: plateInput.value, tailDigit: selectedTail });
    closeModal();
    toast(`已记住车牌尾号 ${selectedTail}`);
  });
}

function openBirthdayModal(bday = null) {
  const isEdit = Boolean(bday);

  openModal(
    isEdit ? '编辑朋友生日' : '添加朋友生日',
    `
    <form id="bday-form">
      <div class="form-group">
        <label class="form-label">朋友姓名 / 昵称</label>
        <input class="form-input" name="name" required placeholder="例如：小明" value="${esc(bday?.name || '')}" />
      </div>
      <div class="form-row">
        <div class="form-group">
          <label class="form-label">月份 (1-12)</label>
          <input class="form-input" name="month" type="number" min="1" max="12" required value="${bday?.month || ''}" placeholder="如 12" />
        </div>
        <div class="form-group">
          <label class="form-label">日期 (1-31)</label>
          <input class="form-input" name="day" type="number" min="1" max="31" required value="${bday?.day || ''}" placeholder="如 15" />
        </div>
      </div>
      <div class="form-row">
        <div class="form-group">
          <label class="form-label">提前几天提醒（默认7天）</label>
          <input class="form-input" name="leadDays" type="number" min="0" max="60" value="${bday?.leadDays ?? 7}" />
        </div>
        <div class="form-group">
          <label class="form-label">出生年份（选填，算周岁）</label>
          <input class="form-input" name="birthYear" type="number" min="1920" max="2030" value="${bday?.birthYear || ''}" placeholder="如 1995" />
        </div>
      </div>
      <div class="form-group">
        <label class="form-label">礼物想法 / 备注（选填）</label>
        <input class="form-input" name="note" placeholder="喜欢的礼物、口味等..." value="${esc(bday?.note || '')}" />
      </div>
      <div class="modal-footer">
        ${isEdit ? `<button type="button" class="btn-danger" id="btn-del-bday">删除</button>` : ''}
        <button type="submit" class="btn-primary">${isEdit ? '保存修改' : '保存生日提醒'}</button>
      </div>
    </form>
  `
  );

  modalBody.querySelector('#btn-del-bday')?.addEventListener('click', () => {
    store.deleteBirthday(bday.id);
    closeModal();
    toast('已删除生日记录');
  });

  modalBody.querySelector('#bday-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const f = e.target;
    const payload = {
      name: f.name.value.trim(),
      month: Number(f.month.value),
      day: Number(f.day.value),
      leadDays: f.leadDays.value === '' ? 7 : Number(f.leadDays.value),
      birthYear: f.birthYear.value ? Number(f.birthYear.value) : null,
      note: f.note.value.trim(),
    };
    if (!payload.name || payload.month < 1 || payload.month > 12 || payload.day < 1 || payload.day > 31) {
      toast('请填写正确的姓名与日期');
      return;
    }
    if (isEdit) {
      store.updateBirthday(bday.id, payload);
      toast('已更新生日提醒');
    } else {
      store.addBirthday(payload);
      toast(`已添加，将每年提前 ${payload.leadDays} 天提醒你`);
    }
    closeModal();
  });
}

function openStockModal(stock = null) {
  const isEdit = Boolean(stock);

  openModal(
    isEdit ? '编辑股票信息' : '添加股票',
    `
    <form id="stock-form">
      <div class="form-group">
        <label class="form-label">股票名称</label>
        <input class="form-input" name="name" required placeholder="例如：贵州茅台、宁德时代、中芯国际" value="${esc(stock?.name || '')}" />
      </div>
      <div class="form-row">
        <div class="form-group">
          <label class="form-label">股票代码（选填）</label>
          <input class="form-input" name="code" placeholder="如 600519" value="${esc(stock?.code || '')}" />
        </div>
        <div class="form-group">
          <label class="form-label">当前参考价（选填）</label>
          <input class="form-input" name="currentPrice" type="number" step="any" placeholder="用于算浮动盈亏" value="${stock?.currentPrice ?? ''}" />
        </div>
      </div>
      <div class="form-group">
        <label class="form-label">备注 / 策略（选填）</label>
        <input class="form-input" name="note" placeholder="例如：波段底仓 + 日内做T" value="${esc(stock?.note || '')}" />
      </div>
      <div class="modal-footer">
        ${isEdit ? `<button type="button" class="btn-danger" id="btn-del-stock">删除股票</button>` : ''}
        <button type="submit" class="btn-primary">${isEdit ? '保存修改' : '创建并开始记账'}</button>
      </div>
    </form>
  `
  );

  modalBody.querySelector('#btn-del-stock')?.addEventListener('click', () => {
    store.deleteStock(stock.id);
    closeModal();
    toast('已删除该股票及交易记录');
  });

  modalBody.querySelector('#stock-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const f = e.target;
    const name = f.name.value.trim();
    if (!name) return;
    const payload = {
      name,
      code: f.code.value.trim().toUpperCase(),
      currentPrice: f.currentPrice.value !== '' ? Number(f.currentPrice.value) : null,
      note: f.note.value.trim(),
    };
    if (isEdit) {
      store.updateStock(stock.id, payload);
      toast('已更新股票信息');
    } else {
      store.addStock(payload);
      toast('已添加股票，点进去可随时添加多笔买/卖');
    }
    closeModal();
  });
}

function openTradeModal(stockId, defaultType = 'buy', trade = null) {
  const isEdit = Boolean(trade);
  let tradeType = trade?.type || defaultType;
  const buyTags = ['底仓', '做T低吸', '加仓', '抄底'];
  const sellTags = ['做T高抛', '止盈', '减仓', '清仓'];
  let selectedTag = trade?.tag || (tradeType === 'buy' ? '做T低吸' : '做T高抛');

  const renderTags = () => {
    const tags = tradeType === 'buy' ? buyTags : sellTags;
    return tags
      .map(
        (t) =>
          `<button type="button" class="choice-chip ${selectedTag === t ? 'active' : ''}" data-ttag="${t}">${t}</button>`
      )
      .join('');
  };

  openModal(
    isEdit ? '编辑交易记录' : tradeType === 'buy' ? '记录买入' : '记录卖出',
    `
    <form id="trade-form">
      <div class="form-group">
        <label class="form-label">方向</label>
        <div class="form-row">
          <button type="button" class="choice-chip ${tradeType === 'buy' ? 'active' : ''}" data-ttype="buy" style="padding:10px;">买入</button>
          <button type="button" class="choice-chip ${tradeType === 'sell' ? 'active' : ''}" data-ttype="sell" style="padding:10px;">卖出</button>
        </div>
      </div>
      <div class="form-row">
        <div class="form-group">
          <label class="form-label">成交单价 (¥)</label>
          <input class="form-input" name="price" type="number" step="any" min="0" required placeholder="如 15.80" value="${trade?.price ?? ''}" />
        </div>
        <div class="form-group">
          <label class="form-label">股数 (股)</label>
          <input class="form-input" name="qty" type="number" step="any" min="1" required placeholder="如 500" value="${trade?.qty ?? ''}" />
        </div>
      </div>
      <div class="form-row">
        <div class="form-group">
          <label class="form-label">交易日期</label>
          <input class="form-input" name="date" type="date" value="${trade?.date || getTodayStr()}" />
        </div>
        <div class="form-group">
          <label class="form-label">手续费/印花税 (¥ 选填)</label>
          <input class="form-input" name="fee" type="number" step="any" min="0" placeholder="0" value="${trade?.fee || ''}" />
        </div>
      </div>
      <div class="form-group">
        <label class="form-label">操作标签</label>
        <div class="chip-group" id="trade-tag-chips">${renderTags()}</div>
      </div>
      <div class="form-group">
        <label class="form-label">备注（选填）</label>
        <input class="form-input" name="note" placeholder="如：上午急跌接回" value="${esc(trade?.note || '')}" />
      </div>
      <div class="modal-footer">
        ${isEdit ? `<button type="button" class="btn-danger" id="btn-del-trade">删除</button>` : ''}
        <button type="submit" class="btn-primary">${isEdit ? '保存并重算盈亏' : '确认记入并核算'}</button>
      </div>
    </form>
  `
  );

  const bindTagClicks = () => {
    modalBody.querySelectorAll('#trade-tag-chips .choice-chip').forEach((btn) => {
      btn.addEventListener('click', () => {
        selectedTag = selectedTag === btn.dataset.ttag ? '' : btn.dataset.ttag;
        modalBody.querySelectorAll('#trade-tag-chips .choice-chip').forEach((b) =>
          b.classList.toggle('active', b.dataset.ttag === selectedTag)
        );
      });
    });
  };
  bindTagClicks();

  modalBody.querySelectorAll('[data-ttype]').forEach((btn) => {
    btn.addEventListener('click', () => {
      tradeType = btn.dataset.ttype;
      selectedTag = tradeType === 'buy' ? '做T低吸' : '做T高抛';
      modalBody.querySelectorAll('[data-ttype]').forEach((b) => b.classList.toggle('active', b === btn));
      modalBody.querySelector('#trade-tag-chips').innerHTML = renderTags();
      bindTagClicks();
    });
  });

  modalBody.querySelector('#btn-del-trade')?.addEventListener('click', () => {
    store.deleteTrade(stockId, trade.id);
    closeModal();
    toast('已删除该笔记录，盈亏已重新核算');
  });

  modalBody.querySelector('#trade-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const f = e.target;
    const price = Number(f.price.value);
    const qty = Number(f.qty.value);
    const fee = f.fee.value ? Number(f.fee.value) : 0;
    if (!price || price <= 0 || !qty || qty <= 0) {
      toast('请填写有效的单价和股数');
      return;
    }
    const payload = {
      type: tradeType,
      date: f.date.value || getTodayStr(),
      price,
      qty,
      fee,
      tag: selectedTag,
      note: f.note.value.trim(),
    };
    if (isEdit) {
      store.updateTrade(stockId, trade.id, payload);
      toast('已更新，盈亏自动重算');
    } else {
      store.addTrade(stockId, payload);
      toast(`已记入${tradeType === 'buy' ? '买入' : '卖出'}，盈亏已核算`);
    }
    closeModal();
  });
}

function openSettingsModal() {
  openModal(
    '设置、数据备份与更新',
    `
    <div style="font-size:13px;color:var(--text-secondary);line-height:1.6;margin-bottom:14px;">
      你的所有数据保存在本机浏览器中（离线可用）。换手机或清空 Safari 缓存前，建议导出备份文件。<br/>
      当前版本：<strong style="color:var(--text);">v${APP_VERSION}</strong>（联网打开时自动获取最新版本）
    </div>
    <div style="display:flex;flex-direction:column;gap:10px;">
      <button class="btn-secondary" id="btn-export-json">📤 导出全部数据备份 (.json)</button>
      <label class="btn-secondary" style="text-align:center;cursor:pointer;">
        📥 从备份文件恢复 (.json)
        <input id="input-import-json" type="file" accept="application/json,.json" style="display:none;" />
      </label>
      <button class="btn-secondary" id="btn-force-refresh">🔄 立即检查并拉取最新版本</button>
    </div>
    <div class="divider"></div>
    <div style="font-size:12px;color:var(--text-muted);line-height:1.6;">
      <strong style="color:var(--text-secondary);">添加到 iPhone 桌面方法：</strong><br/>
      1. 用 iPhone <strong>Safari</strong> 打开本应用的网址<br/>
      2. 点击底部中间的「分享」图标（方框带向上箭头）<br/>
      3. 向下滑动，点击「添加到主屏幕」即可像原生 App 一样全屏使用！
    </div>
  `
  );

  modalBody.querySelector('#btn-export-json').addEventListener('click', () => {
    const blob = new Blob([store.exportJSON()], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `be-better-me-backup-${getTodayStr()}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast('备份文件已导出');
  });

  modalBody.querySelector('#input-import-json').addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      store.importJSON(text);
      closeModal();
      toast('数据已成功恢复！');
    } catch {
      toast('导入失败：文件格式不正确');
    }
  });

  modalBody.querySelector('#btn-force-refresh').addEventListener('click', async () => {
    if ('serviceWorker' in navigator) {
      const regs = await navigator.serviceWorker.getRegistrations();
      for (const reg of regs) await reg.update();
    }
    toast('正在刷新到最新版本...');
    setTimeout(() => window.location.reload(), 400);
  });
}

// ---- Top bar & navigation ----
function updateHeaderStatus() {
  document.body.dataset.scheme = store.state.settings.colorScheme || 'cn';

  const tail = store.state.plate.tailDigit;
  const freeDates = store.state.plate.customFreeDates || [];
  const todayRule = getDayRestriction(new Date(), tail, freeDates);
  const nextRes = getNextRestrictedDay(new Date(), tail, freeDates);

  plateChipEl.className = 'plate-chip';
  if (todayRule.isRestricted) {
    plateChipEl.classList.add('restricted');
    plateChipEl.textContent = `尾号${tail} 今日限行`;
  } else if (nextRes && nextRes.daysAway === 1) {
    plateChipEl.classList.add('tomorrow-warn');
    plateChipEl.textContent = `尾号${tail} 明天限行`;
  } else {
    plateChipEl.classList.add('free');
    plateChipEl.textContent = `尾号${tail} 今日不限`;
  }

  // 如果今天限行或有7天内生日，在“提醒”tab上显示小红点
  const hasUrgent = todayRule.isRestricted || getActiveBirthdays().length > 0;
  lifeBadgeEl.classList.toggle('hidden', !hasUrgent);
}

function switchTab(tab) {
  currentTab = tab;
  document.querySelectorAll('.tab-item').forEach((btn) => {
    const isActive = btn.dataset.tab === tab;
    btn.classList.toggle('active', isActive);
    btn.setAttribute('aria-selected', String(isActive));
  });
  window.scrollTo({ top: 0, behavior: 'instant' });
  render();
}

const ctx = {
  esc,
  toast,
  switchTab,
  openHabitModal,
  openTaskModal,
  openNoteModal,
  openPlateModal,
  openBirthdayModal,
  openStockModal,
  openTradeModal,
};

function render() {
  updateHeaderStatus();
  if (currentTab === 'today') renderTodayView(mainEl, ctx);
  else if (currentTab === 'plan') renderPlanView(mainEl, ctx);
  else if (currentTab === 'stocks') renderStocksView(mainEl, ctx);
  else if (currentTab === 'notes') renderNotesView(mainEl, ctx);
  else if (currentTab === 'life') renderLifeView(mainEl, ctx);
}

// Navigation listeners
document.querySelectorAll('.tab-item').forEach((btn) => {
  btn.addEventListener('click', () => switchTab(btn.dataset.tab));
});

plateChipEl.addEventListener('click', () => switchTab('life'));
document.getElementById('btn-backup').addEventListener('click', openSettingsModal);

// Subscribe to store changes
store.subscribe(render);

// Check daily rollover whenever app comes back to foreground on iPhone
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') {
    store.rolloverTomorrowTasks();
    render();
  }
});

// Register PWA Service Worker (Network-first for seamless auto updates)
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}

// Initial render
render();

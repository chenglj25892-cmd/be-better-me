import { store, getBirthdayCountdown, generateBirthdaysICS } from '../store.js';
import {
  getDayRestriction,
  getNextRestrictedDay,
  getWeekSchedule,
  getCycleInfo,
  addDays,
  toDateStr,
} from '../beijing.js';

export function renderLifeView(container, ctx) {
  const { esc, openPlateModal, openBirthdayModal, toast } = ctx;
  const state = store.state;
  const today = new Date();
  const todayStr = toDateStr(today);

  // 1. 北京限号完整信息
  const tail = state.plate.tailDigit;
  const freeDates = state.plate.customFreeDates || [];
  const todayRule = getDayRestriction(today, tail, freeDates);
  const nextRestricted = getNextRestrictedDay(today, tail, freeDates);
  const weekDays = getWeekSchedule(today, tail, freeDates);
  const curCycle = getCycleInfo(today);
  const nextCycle = getCycleInfo(addDays(curCycle.cycleEnd, 1));
  const myNextCycleDay = nextCycle.schedule.find((s) => s.pair.includes(Number(tail)));
  const isCustomFreeToday = freeDates.includes(todayStr);

  // 2. 朋友生日列表（按最近到期排序）
  const sortedBirthdays = [...state.birthdays]
    .map((b) => ({ ...b, countdown: getBirthdayCountdown(b) }))
    .sort((a, b) => a.countdown.daysUntil - b.countdown.daysUntil);

  container.innerHTML = `
    <div class="page-header">
      <h1 class="page-title">提醒</h1>
      <span class="page-date">北京限号 · 生日提醒</span>
    </div>

    <!-- 北京限号板块 -->
    <div class="section-head" style="margin-top:4px;">
      <span class="section-title">🚗 北京尾号限行</span>
      <button class="btn-pill" id="btn-edit-plate">修改车牌</button>
    </div>

    <div class="card ${todayRule.isRestricted ? 'alert-restricted' : ''}">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;">
        <div>
          <div style="font-size:12px;color:var(--text-secondary);">我的车牌（自动记忆）</div>
          <div style="font-size:20px;font-weight:700;margin-top:2px;">
            ${esc(state.plate.plateNumber)}
            <span class="tag-chip" style="margin-left:6px;vertical-align:middle;">尾号 ${tail}</span>
          </div>
        </div>
        <div style="text-align:right;">
          <div style="font-size:16px;font-weight:700;color:${todayRule.isRestricted ? '#fca5a5' : '#6ee7b7'};">
            ${todayRule.isRestricted ? '今日限行' : '今日不限行'}
          </div>
          <div style="font-size:12px;color:var(--text-secondary);margin-top:2px;">
            ${todayRule.pair ? `北京今日限 ${todayRule.pairText}` : todayRule.reason}
          </div>
        </div>
      </div>

      <div style="margin-top:10px;font-size:12.5px;color:var(--text-secondary);">
        ${
          nextRestricted
            ? `下次限行：${nextRestricted.date.getMonth() + 1}月${nextRestricted.date.getDate()}日 ${nextRestricted.weekdayName}（${nextRestricted.daysAway === 1 ? '明天' : nextRestricted.daysAway + '天后'}，7:00-20:00 五环内）`
            : '未来30天内无限行日'
        }
      </div>

      <!-- 本周7天限行条 -->
      <div class="week-strip">
        ${weekDays
          .map(
            (d) => `
          <div class="week-day ${d.isToday ? 'is-today' : ''} ${d.isRestricted ? 'is-restricted' : ''}">
            <span class="week-wd">${d.weekdayName.replace('周', '')}</span>
            <span class="week-num">${d.dayNum}</span>
            <span class="week-pair">${d.pair ? d.pair.join('/') : d.isHoliday ? '假' : '休'}</span>
          </div>
        `
          )
          .join('')}
      </div>

      <!-- 当前轮换周期表 -->
      <div class="divider"></div>
      <div style="display:flex;justify-content:space-between;align-items:center;">
        <span style="font-size:12.5px;font-weight:600;color:var(--text-secondary);">本轮限行周期</span>
        <span style="font-size:11.5px;color:var(--text-muted);">${curCycle.cycleStartStr} ~ ${curCycle.cycleEndStr}</span>
      </div>
      <table class="rotation-table">
        <thead>
          <tr>
            ${curCycle.schedule.map((s) => `<th>${s.weekdayName}</th>`).join('')}
          </tr>
        </thead>
        <tbody>
          <tr>
            ${curCycle.schedule
              .map(
                (s) =>
                  `<td class="${s.pair.includes(Number(tail)) ? 'my-tail' : ''}">${s.pair[0]} 和 ${s.pair[1]}</td>`
              )
              .join('')}
          </tr>
        </tbody>
      </table>
      <div style="margin-top:10px;display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
        <span style="font-size:11.5px;color:var(--text-muted);">
          下轮 (${nextCycle.cycleStartStr}起) 尾号 ${tail} 将在 <strong style="color:var(--text-secondary)">${myNextCycleDay ? myNextCycleDay.weekdayName : ''}</strong> 限行
        </span>
        <button class="btn-pill-subtle" id="btn-toggle-today-free">
          ${isCustomFreeToday ? '✓ 已标今日不限行' : '标记今日节假/不限'}
        </button>
      </div>
    </div>

    <!-- 朋友生日提醒板块 -->
    <div class="section-head" style="margin-top:20px;">
      <span class="section-title">🎂 朋友生日提醒（默认提前7天）</span>
      <div style="display:flex;gap:6px;">
        ${sortedBirthdays.length > 0 ? `<button class="btn-pill-subtle" id="btn-export-ics">导入iPhone日历</button>` : ''}
        <button class="btn-pill" id="btn-add-bday">+ 添加生日</button>
      </div>
    </div>

    ${
      sortedBirthdays.length > 0
        ? sortedBirthdays
            .map((b) => {
              const c = b.countdown;
              const pillClass = c.isToday ? 'today' : c.isReminding ? 'soon' : '';
              const pillText = c.isToday ? '🎉 就是今天!' : `还有 ${c.daysUntil} 天`;
              const ageText = c.turningAge ? ` · 即将 ${c.turningAge} 岁` : '';
              return `
                <div class="birthday-card ${c.isReminding ? 'reminding' : ''}" data-edit-bday="${b.id}" style="cursor:pointer;">
                  <div style="min-width:0;flex:1;">
                    <div style="font-size:15.5px;font-weight:600;color:var(--text);">
                      ${esc(b.name)}
                      <span style="font-size:12.5px;font-weight:500;color:var(--text-secondary);margin-left:6px;">${b.month}月${b.day}日</span>
                    </div>
                    <div style="font-size:12px;color:var(--text-secondary);margin-top:3px;">
                      每年提前 ${b.leadDays ?? 7} 天提醒${ageText}${b.note ? ` · ${esc(b.note)}` : ''}
                    </div>
                  </div>
                  <span class="countdown-pill ${pillClass}">${pillText}</span>
                </div>
              `;
            })
            .join('')
        : `<div class="empty-state">
            🎂 还没有记录朋友生日<br/>
            点击「+ 添加生日」，每年自动提前一周在首页横幅提醒你，还支持一键导入 iPhone 日历开启锁屏推送。
          </div>`
    }
  `;

  container.querySelector('#btn-edit-plate')?.addEventListener('click', () => openPlateModal());
  container.querySelector('#btn-add-bday')?.addEventListener('click', () => openBirthdayModal());

  container.querySelector('#btn-toggle-today-free')?.addEventListener('click', () => {
    store.toggleCustomFreeDate(todayStr);
    toast(isCustomFreeToday ? '已恢复按常规限行计算' : '已标记今日为特殊不限行日');
  });

  container.querySelector('#btn-export-ics')?.addEventListener('click', () => {
    const icsContent = generateBirthdaysICS(state.birthdays);
    const blob = new Blob([icsContent], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'friends-birthdays.ics';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast('已生成日历文件，在 iPhone 打开即可添加每年提前7天提醒');
  });

  container.querySelectorAll('[data-edit-bday]').forEach((card) => {
    card.addEventListener('click', () => {
      const b = state.birthdays.find((item) => item.id === card.dataset.editBday);
      if (b) openBirthdayModal(b);
    });
  });
}

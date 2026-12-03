import { toDateStr, addDays, startOfDay, extractTailDigit } from './beijing.js';

const STORAGE_KEY = 'be_better_me_state_v1';
export const APP_VERSION = '1.0.0';

export const CATEGORIES = [
  { id: '学习', label: '学习', color: '#8b5cf6' },
  { id: '健身', label: '健身', color: '#10b981' },
  { id: '工作', label: '工作', color: '#6e8bff' },
  { id: '生活', label: '生活', color: '#f59e0b' },
  { id: '其他', label: '其他', color: '#6b7280' },
];

export const BUCKETS = [
  { id: 'today', label: '今天', fullLabel: '今天要完成' },
  { id: 'tomorrow', label: '明天', fullLabel: '明天要完成' },
  { id: 'week', label: '一周内', fullLabel: '一周内要完成' },
  { id: 'month', label: '一个月内', fullLabel: '一个月内要完成' },
];

export const NOTE_TAGS = ['灵感', '备忘', '学习', '生活', '工作'];

export function uid(prefix = 'id') {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function getTodayStr() {
  return toDateStr(new Date());
}

export function formatCnDate(date = new Date()) {
  const m = date.getMonth() + 1;
  const d = date.getDate();
  const weekdays = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
  return `${m}月${d}日 ${weekdays[date.getDay()]}`;
}

export function getCategoryColor(cat) {
  const found = CATEGORIES.find((c) => c.id === cat);
  return found ? found.color : '#6b7280';
}

function getDefaultState() {
  const today = getTodayStr();
  return {
    version: 1,
    habits: [
      {
        id: uid('hab'),
        title: '学习英语 30 分钟',
        category: '学习',
        color: '#8b5cf6',
        completions: {},
        createdAt: Date.now() - 3000,
      },
      {
        id: uid('hab'),
        title: '健身打卡 / 燃烧卡路里',
        category: '健身',
        color: '#10b981',
        completions: {},
        createdAt: Date.now() - 2000,
      },
      {
        id: uid('hab'),
        title: 'AI 学习与实践',
        category: '学习',
        color: '#8b5cf6',
        completions: {},
        createdAt: Date.now() - 1000,
      },
    ],
    tasks: [
      {
        id: uid('tsk'),
        title: '把本应用添加到 iPhone 主屏幕',
        bucket: 'today',
        category: '生活',
        color: '#f59e0b',
        completed: false,
        assignedDate: today,
        createdAt: Date.now(),
      },
    ],
    notes: [
      {
        id: uid('nte'),
        content: '欢迎使用随手记！随时记录灵感、待办或备忘，还可以一键转为今日安排。',
        tag: '备忘',
        pinned: true,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      },
    ],
    plate: {
      plateNumber: '京 · 尾号7',
      tailDigit: 7,
      customFreeDates: [],
    },
    birthdays: [],
    stocks: [],
    settings: {
      colorScheme: 'cn', // 'cn' = 红涨绿跌, 'us' = 绿涨红跌
    },
  };
}

class Store {
  constructor() {
    this.listeners = new Set();
    this.state = this.load();
    this.rolloverTomorrowTasks();
  }

  load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return getDefaultState();
      const parsed = JSON.parse(raw);
      const defaults = getDefaultState();
      return {
        ...defaults,
        ...parsed,
        plate: { ...defaults.plate, ...(parsed.plate || {}) },
        settings: { ...defaults.settings, ...(parsed.settings || {}) },
        habits: Array.isArray(parsed.habits) ? parsed.habits : defaults.habits,
        tasks: Array.isArray(parsed.tasks) ? parsed.tasks : defaults.tasks,
        notes: Array.isArray(parsed.notes) ? parsed.notes : defaults.notes,
        birthdays: Array.isArray(parsed.birthdays) ? parsed.birthdays : [],
        stocks: Array.isArray(parsed.stocks) ? parsed.stocks : [],
      };
    } catch {
      return getDefaultState();
    }
  }

  save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state));
    } catch (e) {
      console.error('保存失败:', e);
    }
    this.listeners.forEach((fn) => fn(this.state));
  }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  // 如果之前写在“明天”的任务已经到了今天或过期，自动流转到“今天”
  rolloverTomorrowTasks() {
    const today = getTodayStr();
    let changed = false;
    for (const task of this.state.tasks) {
      if (task.bucket === 'tomorrow' && !task.completed && task.assignedDate && task.assignedDate < today) {
        task.bucket = 'today';
        task.assignedDate = today;
        changed = true;
      }
    }
    if (changed) this.save();
  }

  // ---- Habits (每日重复) ----
  addHabit({ title, category = '学习', color }) {
    const c = color || getCategoryColor(category);
    this.state.habits.push({
      id: uid('hab'),
      title: title.trim(),
      category,
      color: c,
      completions: {},
      createdAt: Date.now(),
    });
    this.save();
  }

  updateHabit(id, patch) {
    const h = this.state.habits.find((item) => item.id === id);
    if (!h) return;
    Object.assign(h, patch);
    if (patch.category && !patch.color) h.color = getCategoryColor(patch.category);
    this.save();
  }

  deleteHabit(id) {
    this.state.habits = this.state.habits.filter((h) => h.id !== id);
    this.save();
  }

  toggleHabitToday(id, dateStr = getTodayStr()) {
    const h = this.state.habits.find((item) => item.id === id);
    if (!h) return;
    if (!h.completions) h.completions = {};
    if (h.completions[dateStr]) {
      delete h.completions[dateStr];
    } else {
      h.completions[dateStr] = true;
    }
    this.save();
  }

  getHabitStreak(habit) {
    if (!habit.completions) return 0;
    let streak = 0;
    const today = startOfDay(new Date());
    const todayStr = toDateStr(today);
    let cursor = habit.completions[todayStr] ? today : addDays(today, -1);
    while (habit.completions[toDateStr(cursor)]) {
      streak++;
      cursor = addDays(cursor, -1);
    }
    return streak;
  }

  // ---- Tasks (分期计划) ----
  addTask({ title, bucket = 'today', category = '其他', color, note = '' }) {
    const c = color || getCategoryColor(category);
    this.state.tasks.unshift({
      id: uid('tsk'),
      title: title.trim(),
      bucket,
      category,
      color: c,
      note: note.trim(),
      completed: false,
      completedAt: null,
      assignedDate: getTodayStr(),
      createdAt: Date.now(),
    });
    this.save();
  }

  updateTask(id, patch) {
    const t = this.state.tasks.find((item) => item.id === id);
    if (!t) return;
    Object.assign(t, patch);
    if (patch.category && !patch.color) t.color = getCategoryColor(patch.category);
    if (patch.bucket === 'tomorrow' || patch.bucket === 'today') {
      t.assignedDate = getTodayStr();
    }
    this.save();
  }

  toggleTask(id) {
    const t = this.state.tasks.find((item) => item.id === id);
    if (!t) return;
    t.completed = !t.completed;
    t.completedAt = t.completed ? Date.now() : null;
    this.save();
  }

  moveTaskToBucket(id, bucket) {
    const t = this.state.tasks.find((item) => item.id === id);
    if (!t) return;
    t.bucket = bucket;
    t.assignedDate = getTodayStr();
    this.save();
  }

  deleteTask(id) {
    this.state.tasks = this.state.tasks.filter((t) => t.id !== id);
    this.save();
  }

  // ---- Notes (随手记) ----
  addNote({ content, tag = '备忘', pinned = false }) {
    this.state.notes.unshift({
      id: uid('nte'),
      content: content.trim(),
      tag,
      pinned,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    });
    this.save();
  }

  updateNote(id, patch) {
    const n = this.state.notes.find((item) => item.id === id);
    if (!n) return;
    Object.assign(n, patch, { updatedAt: Date.now() });
    this.save();
  }

  deleteNote(id) {
    this.state.notes = this.state.notes.filter((n) => n.id !== id);
    this.save();
  }

  // ---- Plate (北京车牌限号) ----
  updatePlate({ plateNumber, tailDigit }) {
    const cleanPlate = (plateNumber || '').trim();
    const digit =
      tailDigit !== undefined && tailDigit !== '' && !Number.isNaN(Number(tailDigit))
        ? Number(tailDigit)
        : extractTailDigit(cleanPlate, this.state.plate.tailDigit ?? 7);
    this.state.plate.plateNumber = cleanPlate || `京 · 尾号${digit}`;
    this.state.plate.tailDigit = digit;
    this.save();
  }

  toggleCustomFreeDate(dateStr) {
    const list = this.state.plate.customFreeDates || [];
    if (list.includes(dateStr)) {
      this.state.plate.customFreeDates = list.filter((d) => d !== dateStr);
    } else {
      this.state.plate.customFreeDates = [...list, dateStr];
    }
    this.save();
  }

  // ---- Birthdays (朋友生日) ----
  addBirthday({ name, month, day, birthYear = '', leadDays = 7, note = '' }) {
    this.state.birthdays.push({
      id: uid('bdy'),
      name: name.trim(),
      month: Number(month),
      day: Number(day),
      birthYear: birthYear ? Number(birthYear) : null,
      leadDays: Math.max(0, Number(leadDays) || 7),
      note: note.trim(),
      greetedYear: null,
      createdAt: Date.now(),
    });
    this.save();
  }

  updateBirthday(id, patch) {
    const b = this.state.birthdays.find((item) => item.id === id);
    if (!b) return;
    Object.assign(b, patch);
    this.save();
  }

  deleteBirthday(id) {
    this.state.birthdays = this.state.birthdays.filter((b) => b.id !== id);
    this.save();
  }

  // ---- Stocks (股票与做T) ----
  addStock({ name, code = '', currentPrice = null, note = '' }) {
    const stock = {
      id: uid('stk'),
      name: name.trim(),
      code: code.trim().toUpperCase(),
      currentPrice: currentPrice !== '' && currentPrice !== null ? Number(currentPrice) : null,
      note: note.trim(),
      trades: [],
      createdAt: Date.now(),
    };
    this.state.stocks.unshift(stock);
    this.save();
    return stock;
  }

  updateStock(id, patch) {
    const s = this.state.stocks.find((item) => item.id === id);
    if (!s) return;
    Object.assign(s, patch);
    this.save();
  }

  deleteStock(id) {
    this.state.stocks = this.state.stocks.filter((s) => s.id !== id);
    this.save();
  }

  addTrade(stockId, { type, date, price, qty, fee = 0, tag = '', note = '' }) {
    const s = this.state.stocks.find((item) => item.id === stockId);
    if (!s) return;
    s.trades.push({
      id: uid('trd'),
      type, // 'buy' | 'sell'
      date: date || getTodayStr(),
      price: Number(price),
      qty: Number(qty),
      fee: Number(fee) || 0,
      tag: tag.trim(),
      note: note.trim(),
      createdAt: Date.now(),
    });
    this.save();
  }

  updateTrade(stockId, tradeId, patch) {
    const s = this.state.stocks.find((item) => item.id === stockId);
    if (!s) return;
    const t = s.trades.find((item) => item.id === tradeId);
    if (!t) return;
    Object.assign(t, patch);
    this.save();
  }

  deleteTrade(stockId, tradeId) {
    const s = this.state.stocks.find((item) => item.id === stockId);
    if (!s) return;
    s.trades = s.trades.filter((t) => t.id !== tradeId);
    this.save();
  }

  // ---- Settings & Backup ----
  setColorScheme(scheme) {
    this.state.settings.colorScheme = scheme;
    this.save();
  }

  exportJSON() {
    return JSON.stringify(this.state, null, 2);
  }

  importJSON(jsonText) {
    const parsed = JSON.parse(jsonText);
    if (!parsed || typeof parsed !== 'object') throw new Error('无效的备份文件');
    const defaults = getDefaultState();
    this.state = {
      ...defaults,
      ...parsed,
      plate: { ...defaults.plate, ...(parsed.plate || {}) },
      settings: { ...defaults.settings, ...(parsed.settings || {}) },
    };
    this.save();
  }
}

export const store = new Store();

// ---- 生日倒计时计算 ----
export function getBirthdayCountdown(birthday, now = new Date()) {
  const today = startOfDay(now);
  const year = today.getFullYear();

  const makeDate = (y, m, d) => {
    // 处理2月29日在平年的情况（取2月28日）
    const maxDay = new Date(y, m, 0).getDate();
    return new Date(y, m - 1, Math.min(d, maxDay));
  };

  let nextDate = makeDate(year, birthday.month, birthday.day);
  if (nextDate.getTime() < today.getTime()) {
    nextDate = makeDate(year + 1, birthday.month, birthday.day);
  }

  const daysUntil = Math.round((nextDate.getTime() - today.getTime()) / 86400000);
  const leadDays = birthday.leadDays ?? 7;
  const isReminding = daysUntil >= 0 && daysUntil <= leadDays;
  const isToday = daysUntil === 0;
  const nextYear = nextDate.getFullYear();
  const turningAge = birthday.birthYear ? nextYear - birthday.birthYear : null;

  return {
    daysUntil,
    nextDate,
    nextYear,
    nextDateLabel: `${nextDate.getMonth() + 1}月${nextDate.getDate()}日`,
    isReminding,
    isToday,
    turningAge,
    isGreetedThisYear: birthday.greetedYear === nextYear,
  };
}

export function getActiveBirthdays(birthdays = store.state.birthdays) {
  return birthdays
    .map((b) => ({ ...b, countdown: getBirthdayCountdown(b) }))
    .filter((b) => b.countdown.isReminding)
    .sort((a, b) => a.countdown.daysUntil - b.countdown.daysUntil);
}

// ---- 导出 iPhone 日历 (.ics) 实现系统级每年提前7天提醒 ----
export function generateBirthdaysICS(birthdays) {
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Be Better Me//Birthday Reminder//CN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
  ];

  const year = new Date().getFullYear();
  for (const b of birthdays) {
    const mm = String(b.month).padStart(2, '0');
    const dd = String(b.day).padStart(2, '0');
    const lead = b.leadDays ?? 7;
    const summary = `🎂 ${b.name}的生日`;
    const desc = b.note ? `备注：${b.note}` : `来自 Be Better Me 生日提醒（提前${lead}天提醒）`;

    lines.push(
      'BEGIN:VEVENT',
      `UID:${b.id}@bebetterme.local`,
      `DTSTART;VALUE=DATE:${year}${mm}${dd}`,
      'RRULE:FREQ=YEARLY',
      `SUMMARY:${summary}`,
      `DESCRIPTION:${desc.replace(/\n/g, '\\n')}`,
      // 提前一周提醒
      'BEGIN:VALARM',
      `TRIGGER:-P${lead}DT0H0M0S`,
      'ACTION:DISPLAY',
      `DESCRIPTION:${b.name} 还有 ${lead} 天过生日，记得准备祝福或礼物！`,
      'END:VALARM',
      // 当天早上 9:00 提醒
      'BEGIN:VALARM',
      'TRIGGER:PT9H',
      'ACTION:DISPLAY',
      `DESCRIPTION:今天是 ${b.name} 的生日，快送上祝福吧！`,
      'END:VALARM',
      'END:VEVENT'
    );
  }

  lines.push('END:VCALENDAR');
  return lines.join('\r\n');
}

// ---- 股票买卖与做T自动盈亏核算 ----
export function calcStockMetrics(stock) {
  const trades = stock.trades || [];
  let totalBuyQty = 0;
  let totalBuyCost = 0; // 含手续费
  let totalSellQty = 0;
  let totalSellProceeds = 0; // 扣手续费后净得
  let totalFees = 0;
  let buyCount = 0;
  let sellCount = 0;

  for (const t of trades) {
    const price = Number(t.price) || 0;
    const qty = Number(t.qty) || 0;
    const fee = Number(t.fee) || 0;
    totalFees += fee;
    if (t.type === 'buy') {
      buyCount++;
      totalBuyQty += qty;
      totalBuyCost += price * qty + fee;
    } else {
      sellCount++;
      totalSellQty += qty;
      totalSellProceeds += price * qty - fee;
    }
  }

  const avgBuyPrice = totalBuyQty > 0 ? totalBuyCost / totalBuyQty : 0;
  const avgSellPrice = totalSellQty > 0 ? totalSellProceeds / totalSellQty : 0;
  const holdingQty = totalBuyQty - totalSellQty;
  const netCashFlow = totalSellProceeds - totalBuyCost;

  // 1) 已实现盈亏（按加权买入均价核算已卖出部分；清仓时精确等于 卖出净额 - 买入总额）
  let realizedPnl = 0;
  let realizedBasis = 0;
  if (holdingQty === 0 && totalBuyQty > 0) {
    realizedPnl = totalSellProceeds - totalBuyCost;
    realizedBasis = totalBuyCost;
  } else if (totalSellQty > 0 && totalBuyQty > 0) {
    const matchedQty = Math.min(totalBuyQty, totalSellQty);
    realizedBasis = avgBuyPrice * matchedQty;
    realizedPnl = avgSellPrice * matchedQty - realizedBasis;
  }
  const realizedRate = realizedBasis > 0 ? (realizedPnl / realizedBasis) * 100 : 0;

  // 2) 摊薄持仓成本（做T后的真实剩余持仓每股成本 = (总投入 - 总收回) / 剩余股数）
  const dilutedCost = holdingQty > 0 ? (totalBuyCost - totalSellProceeds) / holdingQty : null;

  // 3) 若用户填写了当前参考价，计算浮动盈亏与总盈亏
  const hasCurrentPrice =
    stock.currentPrice !== null &&
    stock.currentPrice !== undefined &&
    stock.currentPrice !== '' &&
    !Number.isNaN(Number(stock.currentPrice)) &&
    Number(stock.currentPrice) > 0;

  const currentPrice = hasCurrentPrice ? Number(stock.currentPrice) : null;
  const marketValue = holdingQty !== 0 && hasCurrentPrice ? holdingQty * currentPrice : 0;

  // 综合总盈亏 = 当前持仓市值 + 累计卖出收回 - 累计买入投入（绝对精确，不受算法假设影响）
  let totalPnl = realizedPnl;
  let floatingPnl = 0;
  if (holdingQty === 0) {
    totalPnl = netCashFlow;
    floatingPnl = 0;
  } else if (hasCurrentPrice) {
    totalPnl = marketValue + totalSellProceeds - totalBuyCost;
    floatingPnl = totalPnl - realizedPnl;
  }

  const totalRate = totalBuyCost > 0 ? (totalPnl / totalBuyCost) * 100 : 0;

  return {
    buyCount,
    sellCount,
    totalBuyQty,
    totalBuyCost,
    avgBuyPrice,
    totalSellQty,
    totalSellProceeds,
    avgSellPrice,
    totalFees,
    holdingQty,
    netCashFlow,
    dilutedCost,
    realizedPnl,
    realizedRate,
    hasCurrentPrice,
    currentPrice,
    marketValue,
    floatingPnl,
    totalPnl,
    totalRate,
    isCleared: holdingQty === 0 && totalBuyQty > 0,
  };
}

// 北京工作日高峰时段区域限行计算引擎
// 数据基准：北京市人民政府通告 2026年3月30日至2027年3月28日（每13周=91天轮换一次）
// 轮换规律：
// 2026-03-30 ~ 2026-06-28: 一 2/7, 二 3/8, 三 4/9, 四 5/0, 五 1/6
// 2026-06-29 ~ 2026-09-27: 一 1/6, 二 2/7, 三 3/8, 四 4/9, 五 5/0
// 2026-09-28 ~ 2026-12-27: 一 5/0, 二 1/6, 三 2/7, 四 3/8, 五 4/9
// 2026-12-28 ~ 2027-03-28: 一 4/9, 二 5/0, 三 1/6, 四 2/7, 五 3/8

const PAIRS = [
  [1, 6], // 0
  [2, 7], // 1
  [3, 8], // 2
  [4, 9], // 3
  [5, 0], // 4
];

// 2026-03-30 是星期一，周一对应 PAIRS[1] = [2, 7]
const ANCHOR_DATE = new Date(2026, 2, 30); // Month is 0-indexed (2 = March)
const ANCHOR_MONDAY_PAIR_INDEX = 1;
const CYCLE_DAYS = 91; // 13 weeks

// 2026-2027 主要法定节假日（不限行日期，可在应用内自定义增减）
const DEFAULT_HOLIDAYS = new Set([
  // 2026 元旦
  '2026-01-01', '2026-01-02', '2026-01-03',
  // 2026 春节
  '2026-02-15', '2026-02-16', '2026-02-17', '2026-02-18', '2026-02-19', '2026-02-20', '2026-02-21', '2026-02-22', '2026-02-23',
  // 2026 清明
  '2026-04-04', '2026-04-05', '2026-04-06',
  // 2026 劳动节
  '2026-05-01', '2026-05-02', '2026-05-03', '2026-05-04', '2026-05-05',
  // 2026 端午
  '2026-06-19', '2026-06-20', '2026-06-21',
  // 2026 中秋
  '2026-09-25', '2026-09-26', '2026-09-27',
  // 2026 国庆
  '2026-10-01', '2026-10-02', '2026-10-03', '2026-10-04', '2026-10-05', '2026-10-06', '2026-10-07',
  // 2027 元旦
  '2027-01-01', '2027-01-02', '2027-01-03',
  // 2027 春节 (除夕 2027-02-05)
  '2027-02-05', '2027-02-06', '2027-02-07', '2027-02-08', '2027-02-09', '2027-02-10', '2027-02-11',
  // 2027 清明
  '2027-04-05',
  // 2027 劳动节
  '2027-05-01', '2027-05-02', '2027-05-03', '2027-05-04', '2027-05-05',
  // 2027 国庆
  '2027-10-01', '2027-10-02', '2027-10-03', '2027-10-04', '2027-10-05', '2027-10-06', '2027-10-07',
]);

const WEEKDAY_NAMES = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];

export function toDateStr(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function startOfDay(date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

export function addDays(date, days) {
  const d = startOfDay(date);
  d.setDate(d.getDate() + days);
  return d;
}

/**
 * 从车牌号字符串提取尾号（北京规则：尾号为英文字母按 0 管理）
 */
export function extractTailDigit(plateStr, fallback = 7) {
  if (!plateStr || typeof plateStr !== 'string') return fallback;
  const cleaned = plateStr.trim().toUpperCase();
  if (!cleaned) return fallback;
  const lastChar = cleaned[cleaned.length - 1];
  if (lastChar >= '0' && lastChar <= '9') {
    return Number(lastChar);
  }
  if (lastChar >= 'A' && lastChar <= 'Z') {
    return 0;
  }
  // 如果最后不是字母或数字，尝试找最后一个数字
  const match = cleaned.match(/(\d)[^\d]*$/);
  return match ? Number(match[1]) : fallback;
}

function mod(n, m) {
  return ((n % m) + m) % m;
}

export function getCycleInfo(date = new Date()) {
  const d = startOfDay(date);
  const diffDays = Math.round((d.getTime() - ANCHOR_DATE.getTime()) / 86400000);
  const cycleIndex = Math.floor(diffDays / CYCLE_DAYS);
  const cycleStart = addDays(ANCHOR_DATE, cycleIndex * CYCLE_DAYS);
  const cycleEnd = addDays(cycleStart, CYCLE_DAYS - 1);
  const mondayPairIndex = mod(ANCHOR_MONDAY_PAIR_INDEX - cycleIndex, 5);

  const schedule = [];
  for (let wd = 1; wd <= 5; wd++) {
    const pairIdx = mod(mondayPairIndex + (wd - 1), 5);
    schedule.push({
      weekday: wd,
      weekdayName: WEEKDAY_NAMES[wd],
      pair: PAIRS[pairIdx],
    });
  }

  return {
    cycleIndex,
    cycleStart,
    cycleEnd,
    cycleStartStr: toDateStr(cycleStart),
    cycleEndStr: toDateStr(cycleEnd),
    schedule,
  };
}

export function getDayRestriction(date = new Date(), tailDigit = 7, customFreeDates = []) {
  const d = startOfDay(date);
  const dateStr = toDateStr(d);
  const weekday = d.getDay(); // 0=Sun, 6=Sat
  const weekdayName = WEEKDAY_NAMES[weekday];
  const isWeekend = weekday === 0 || weekday === 6;
  const isHoliday = DEFAULT_HOLIDAYS.has(dateStr) || customFreeDates.includes(dateStr);

  if (isWeekend) {
    return {
      date: d,
      dateStr,
      weekday,
      weekdayName,
      pair: null,
      isRestricted: false,
      reason: '周末不限行',
      isWeekend: true,
      isHoliday: false,
    };
  }

  if (isHoliday) {
    return {
      date: d,
      dateStr,
      weekday,
      weekdayName,
      pair: null,
      isRestricted: false,
      reason: '法定节假日不限行',
      isWeekend: false,
      isHoliday: true,
    };
  }

  const cycle = getCycleInfo(d);
  const entry = cycle.schedule[weekday - 1];
  const pair = entry.pair;
  const isRestricted = pair.includes(Number(tailDigit));

  return {
    date: d,
    dateStr,
    weekday,
    weekdayName,
    pair,
    pairText: `${pair[0]} 和 ${pair[1]}`,
    isRestricted,
    reason: isRestricted ? '今日限行 (7:00-20:00 五环内)' : '今日不限行',
    isWeekend: false,
    isHoliday: false,
  };
}

export function getNextRestrictedDay(fromDate = new Date(), tailDigit = 7, customFreeDates = []) {
  const start = startOfDay(fromDate);
  for (let i = 1; i <= 30; i++) {
    const candidate = addDays(start, i);
    const info = getDayRestriction(candidate, tailDigit, customFreeDates);
    if (info.isRestricted) {
      return {
        ...info,
        daysAway: i,
      };
    }
  }
  return null;
}

export function getWeekSchedule(refDate = new Date(), tailDigit = 7, customFreeDates = []) {
  const d = startOfDay(refDate);
  const wd = d.getDay();
  const mondayOffset = wd === 0 ? -6 : 1 - wd;
  const monday = addDays(d, mondayOffset);
  const todayStr = toDateStr(d);

  const days = [];
  for (let i = 0; i < 7; i++) {
    const dayDate = addDays(monday, i);
    const info = getDayRestriction(dayDate, tailDigit, customFreeDates);
    days.push({
      ...info,
      dayNum: dayDate.getDate(),
      monthNum: dayDate.getMonth() + 1,
      isToday: info.dateStr === todayStr,
    });
  }
  return days;
}

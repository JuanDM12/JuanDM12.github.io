import { addDaysYMD, clampDay, compareYMD, diffDaysYMD, parseYMD, ymd } from '@/lib/dates';

export type IncomeFrequency = 'WEEKLY' | 'BIWEEKLY' | 'MONTHLY';
export type BiweeklyMode = 'CALENDAR_DAYS' | 'EVERY_14_DAYS';

export interface PeriodConfig {
  frequency: IncomeFrequency;
  biweeklyMode?: BiweeklyMode | null;
  anchorDay1: number; // MONTHLY/BIWEEKLY: day of month (1-31). WEEKLY: ISO weekday 1=Mon..7=Sun
  anchorDay2?: number | null; // BIWEEKLY CALENDAR_DAYS: second day of month
  anchorStartDate?: string | null; // BIWEEKLY EVERY_14_DAYS: YYYY-MM-DD
}

export interface Period {
  start: string; // inclusive YYYY-MM-DD
  end: string;   // exclusive YYYY-MM-DD
  label: string;
  daysInPeriod: number;
}

function assert(cond: boolean, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}

function monthAnchor(y: number, m: number, day: number) {
  return ymd(y, m, clampDay(y, m, day));
}

export function getPeriodForDate(config: PeriodConfig, refDate: string): Period {
  const { frequency } = config;
  if (frequency === 'MONTHLY') return getMonthlyPeriod(config, refDate);
  if (frequency === 'WEEKLY') return getWeeklyPeriod(config, refDate);
  if (frequency === 'BIWEEKLY') return getBiweeklyPeriod(config, refDate);
  throw new Error('Frecuencia no soportada: ' + String(frequency));
}

function getMonthlyPeriod(_config: PeriodConfig, refDate: string): Period {
  // Regla: para frecuencia mensual el periodo es SIEMPRE el mes calendario actual.
  // No incluye días del mes siguiente.
  const { y, m } = parseYMD(refDate);
  const start = ymd(y, m, 1);
  const nextTotal = y * 12 + (m - 1) + 1;
  const ny = Math.floor(nextTotal / 12);
  const nm = (nextTotal % 12) + 1;
  const end = ymd(ny, nm, 1);
  return { start, end, label: start + ' a ' + end, daysInPeriod: diffDaysYMD(start, end) };
}

function getWeeklyPeriod(config: PeriodConfig, refDate: string): Period {
  const anchorWeekday = config.anchorDay1; // 1 Mon..7 Sun
  assert(anchorWeekday >= 1 && anchorWeekday <= 7, 'anchorDay1 (día de semana) debe estar entre 1 y 7');
  const { y, m, d } = parseYMD(refDate);
  const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay(); // 0 Sun..6 Sat
  const iso = dow === 0 ? 7 : dow;
  const delta = (iso - anchorWeekday + 7) % 7; // days since anchor
  const start = addDaysYMD(refDate, -delta);
  const end = addDaysYMD(start, 7);
  return { start, end, label: start + ' a ' + end, daysInPeriod: 7 };
}

function getBiweeklyPeriod(config: PeriodConfig, refDate: string): Period {
  const mode = config.biweeklyMode || 'CALENDAR_DAYS';
  if (mode === 'EVERY_14_DAYS') return getBiweeklyEvery14(config, refDate);
  return getBiweeklyCalendarDays(config, refDate);
}

function getBiweeklyEvery14(config: PeriodConfig, refDate: string): Period {
  const anchorStart = config.anchorStartDate;
  assert(!!anchorStart, 'anchorStartDate es requerido para quincena cada 14 días');
  const diff = diffDaysYMD(anchorStart!, refDate);
  const k = Math.floor(diff / 14);
  const start = addDaysYMD(anchorStart!, k * 14);
  const end = addDaysYMD(start, 14);
  return { start, end, label: start + ' a ' + end, daysInPeriod: 14 };
}

function getBiweeklyCalendarDays(config: PeriodConfig, refDate: string): Period {
  const d1 = config.anchorDay1;
  const d2 = config.anchorDay2;
  assert(d1 >= 1 && d1 <= 31, 'anchorDay1 debe estar entre 1 y 31');
  assert(d2 != null && d2 >= 1 && d2 <= 31, 'anchorDay2 es requerido para quincena por calendario');
  const [a, b] = d1 < d2! ? [d1, d2!] : [d2!, d1];
  assert(a !== b, 'Los dos días de corte deben ser distintos');

  const { y, m, d } = parseYMD(refDate);
  const firstThis = clampDay(y, m, a);
  const secondThis = clampDay(y, m, b);

  let start: string;
  let end: string;

  if (d < firstThis) {
    const prevTotal = y * 12 + (m - 1) - 1;
    const py = Math.floor(prevTotal / 12);
    const pm = (prevTotal % 12) + 1;
    start = monthAnchor(py, pm, b);
    end = monthAnchor(y, m, a);
  } else if (d < secondThis) {
    start = monthAnchor(y, m, a);
    end = monthAnchor(y, m, b);
  } else {
    start = monthAnchor(y, m, b);
    const nextTotal = y * 12 + (m - 1) + 1;
    const ny = Math.floor(nextTotal / 12);
    const nm = (nextTotal % 12) + 1;
    end = monthAnchor(ny, nm, a);
  }
  if (compareYMD(start, end) >= 0) {
    const nextTotal = parseYMD(start).y * 12 + (parseYMD(start).m - 1) + 1;
    const ny = Math.floor(nextTotal / 12);
    const nm = (nextTotal % 12) + 1;
    end = monthAnchor(ny, nm, a);
  }
  return { start, end, label: start + ' a ' + end, daysInPeriod: diffDaysYMD(start, end) };
}

export function getPreviousPeriod(config: PeriodConfig, period: Period): Period {
  const ref = addDaysYMD(period.start, -1);
  return getPeriodForDate(config, ref);
}

export function monthlyEquivalent(amount: number, frequency: IncomeFrequency, biweeklyMode?: BiweeklyMode | null): number {
  switch (frequency) {
    case 'WEEKLY':
      return (amount * 52) / 12;
    case 'MONTHLY':
      return amount;
    case 'BIWEEKLY':
      if (biweeklyMode === 'EVERY_14_DAYS') return (amount * 26) / 12;
      return amount * 2;
    default:
      return amount;
  }
}

export function periodLabelEs(period: Period): string {
  return period.start + ' al ' + addDaysYMD(period.end, -1);
}

export function getNextIncomeOccurrence(config: PeriodConfig & { baseIncomeAmount?: number | string | null }, refDate: string): { date: string; amount: string | null } | null {
  // Returns the next income date (>= refDate) based on frequency anchors.
  // For MONTHLY we use anchorDay1 as payday within the calendar month.
  const { frequency } = config;
  if (frequency === 'MONTHLY') {
    const anchor = Math.min(Math.max(1, config.anchorDay1 || 1), 31);
    const { y, m, d } = parseYMD(refDate);
    const dayThis = clampDay(y, m, anchor);
    let date = ymd(y, m, dayThis);
    if (compareYMD(date, refDate) < 0) {
      const nextTotal = y * 12 + (m - 1) + 1;
      const ny = Math.floor(nextTotal / 12);
      const nm = (nextTotal % 12) + 1;
      date = ymd(ny, nm, clampDay(ny, nm, anchor));
    }
    return { date, amount: config.baseIncomeAmount != null && config.baseIncomeAmount !== '' ? String(config.baseIncomeAmount) : null };
  }
  if (frequency === 'WEEKLY') {
    const anchorWeekday = Math.min(Math.max(1, config.anchorDay1 || 1), 7);
    const { y, m, d } = parseYMD(refDate);
    const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
    const iso = dow === 0 ? 7 : dow;
    const delta = (anchorWeekday - iso + 7) % 7; // days until next anchor (0 = today)
    const date = addDaysYMD(refDate, delta);
    return { date, amount: config.baseIncomeAmount != null && config.baseIncomeAmount !== '' ? String(config.baseIncomeAmount) : null };
  }
  if (frequency === 'BIWEEKLY') {
    const mode = config.biweeklyMode || 'CALENDAR_DAYS';
    if (mode === 'EVERY_14_DAYS' && config.anchorStartDate) {
      const diff = diffDaysYMD(config.anchorStartDate, refDate);
      const k = diff <= 0 ? 0 : Math.ceil(diff / 14);
      let date = addDaysYMD(config.anchorStartDate, k * 14);
      if (compareYMD(date, refDate) < 0) date = addDaysYMD(date, 14);
      return { date, amount: config.baseIncomeAmount != null && config.baseIncomeAmount !== '' ? String(config.baseIncomeAmount) : null };
    }
    const d1 = config.anchorDay1 || 1;
    const d2 = config.anchorDay2 || 15;
    const [a, b] = d1 < d2 ? [d1, d2] : [d2, d1];
    const { y, m } = parseYMD(refDate);
    const candidates = [ymd(y, m, clampDay(y, m, a)), ymd(y, m, clampDay(y, m, b))];
    const nextTotal = y * 12 + (m - 1) + 1;
    const ny = Math.floor(nextTotal / 12);
    const nm = (nextTotal % 12) + 1;
    candidates.push(ymd(ny, nm, clampDay(ny, nm, a)));
    candidates.push(ymd(ny, nm, clampDay(ny, nm, b)));
    candidates.sort();
    const date = candidates.find(c => compareYMD(c, refDate) >= 0) || candidates[candidates.length - 1];
    return { date, amount: config.baseIncomeAmount != null && config.baseIncomeAmount !== '' ? String(config.baseIncomeAmount) : null };
  }
  return null;
}

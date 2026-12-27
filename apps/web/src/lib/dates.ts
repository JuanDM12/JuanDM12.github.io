export function localDateStr(date: Date, timeZone: string) {
  // en-CA yields YYYY-MM-DD
  return new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);
}

export function todayLocal(timeZone: string) {
  return localDateStr(new Date(), timeZone);
}

export function parseYMD(ymdStr: string) {
  const [y, m, d] = ymdStr.split('-').map(Number);
  return { y, m, d };
}

export function ymd(y: number, m: number, d: number) {
  return String(y) + '-' + String(m).padStart(2, '0') + '-' + String(d).padStart(2, '0');
}

export function daysInMonth(y: number, m: number) {
  return new Date(Date.UTC(y, m, 0)).getUTCDate(); // m is 1-12
}

export function clampDay(y: number, m: number, day: number) {
  return Math.min(Math.max(1, day), daysInMonth(y, m));
}

export function addMonthsYMD(ymdStr: string, months: number) {
  const { y, m, d } = parseYMD(ymdStr);
  const total = y * 12 + (m - 1) + months;
  const ny = Math.floor(total / 12);
  const nm = (total % 12) + 1;
  const nd = clampDay(ny, nm, d);
  return ymd(ny, nm, nd);
}

export function addDaysYMD(ymdStr: string, days: number) {
  const { y, m, d } = parseYMD(ymdStr);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return ymd(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
}

export function compareYMD(a: string, b: string) {
  return a < b ? -1 : a > b ? 1 : 0;
}

export function diffDaysYMD(a: string, b: string) {
  const pa = parseYMD(a);
  const pb = parseYMD(b);
  const da = Date.UTC(pa.y, pa.m - 1, pa.d);
  const db = Date.UTC(pb.y, pb.m - 1, pb.d);
  return Math.round((db - da) / 86400000);
}

export function dayOfWeekISO(ymdStr: string) {
  const { y, m, d } = parseYMD(ymdStr);
  const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay(); // 0 Sun..6 Sat
  return dow === 0 ? 7 : dow; // 1 Mon..7 Sun
}

export function startOfMonth(ymdStr: string) {
  const { y, m } = parseYMD(ymdStr);
  return ymd(y, m, 1);
}

export function endOfMonth(ymdStr: string) {
  const { y, m } = parseYMD(ymdStr);
  return ymd(y, m, daysInMonth(y, m));
}

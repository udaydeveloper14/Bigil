import { addDays, addMonths, differenceInCalendarDays, format, getDaysInMonth, subDays } from 'date-fns';

/**
 * Parses a YYYY-MM-DD string strictly in local timezone (never UTC).
 */
export function parseLocalDate(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 12, 0, 0, 0);
}

export function formatLocalDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getTodayLocal(now: Date = new Date()): string {
  return formatLocalDate(now);
}

export function getNowTimeLocal(now: Date = new Date()): string {
  const h = String(now.getHours()).padStart(2, '0');
  const m = String(now.getMinutes()).padStart(2, '0');
  return `${h}:${m}`;
}

export function getMonthKey(dateStr: string): string {
  return dateStr.slice(0, 7);
}

export function getCurrentMonthKey(now: Date = new Date()): string {
  return getMonthKey(getTodayLocal(now));
}

export function shiftLocalDate(dateStr: string, days: number): string {
  return formatLocalDate(addDays(parseLocalDate(dateStr), days));
}

export function shiftMonthKey(monthKey: string, months: number): string {
  const d = parseLocalDate(`${monthKey}-01`);
  return format(addMonths(d, months), 'yyyy-MM');
}

export function getDaysInLocalMonth(monthKey: string): number {
  return getDaysInMonth(parseLocalDate(`${monthKey}-01`));
}

export function getMonthBounds(monthKey: string): { start: string; end: string; totalDays: number } {
  const totalDays = getDaysInLocalMonth(monthKey);
  return {
    start: `${monthKey}-01`,
    end: `${monthKey}-${String(totalDays).padStart(2, '0')}`,
    totalDays,
  };
}

export function getPreviousMonthKey(monthKey: string): string {
  return shiftMonthKey(monthKey, -1);
}

export function diffDaysLocal(laterDateStr: string, earlierDateStr: string): number {
  return differenceInCalendarDays(parseLocalDate(laterDateStr), parseLocalDate(earlierDateStr));
}

export function getWeekStartLocal(dateStr: string): string {
  const d = parseLocalDate(dateStr);
  // Monday start for editorial calendar clarity
  const day = d.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  return formatLocalDate(addDays(d, diff));
}

export function getDateRange(start: string, end: string): string[] {
  const dates: string[] = [];
  let cursor = start;
  let guard = 0;
  while (cursor <= end && guard < 4000) {
    dates.push(cursor);
    cursor = shiftLocalDate(cursor, 1);
    guard++;
  }
  return dates;
}

export function getRecentDates(today: string, count: number): string[] {
  const base = parseLocalDate(today);
  const result: string[] = [];
  for (let i = count - 1; i >= 0; i--) {
    result.push(formatLocalDate(subDays(base, i)));
  }
  return result;
}

export function formatMonthHeading(monthKey: string): string {
  return format(parseLocalDate(`${monthKey}-01`), 'MMMM yyyy');
}

export function formatFriendlyDate(dateStr: string, today: string = getTodayLocal()): string {
  if (dateStr === today) return 'Today';
  if (dateStr === shiftLocalDate(today, -1)) return 'Yesterday';
  if (dateStr === shiftLocalDate(today, 1)) return 'Tomorrow';
  const d = parseLocalDate(dateStr);
  const currentYear = today.slice(0, 4);
  return format(d, dateStr.slice(0, 4) === currentYear ? 'EEE, d MMM' : 'EEE, d MMM yyyy');
}

export function formatShortDay(dateStr: string): string {
  return format(parseLocalDate(dateStr), 'd MMM');
}

export function formatWeekdayShort(dateStr: string): string {
  return format(parseLocalDate(dateStr), 'EEE');
}

export function getDayOfWeekLocal(dateStr: string): number {
  return parseLocalDate(dateStr).getDay(); // 0=Sun..6=Sat
}

export function isLeapYearNumber(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export function clampDayToMonth(year: number, monthIndex0: number, targetDay: number): number {
  const maxDays = getDaysInMonth(new Date(year, monthIndex0, 1));
  return Math.max(1, Math.min(targetDay, maxDays));
}

export function isValidLocalDateString(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  if (m < 1 || m > 12 || d < 1 || d > 31) return false;
  const date = new Date(y, m - 1, d);
  return date.getFullYear() === y && date.getMonth() === m - 1 && date.getDate() === d;
}

export function formatTime12h(timeStr?: string | null): string {
  if (!timeStr || !/^\d{2}:\d{2}$/.test(timeStr)) return '';
  const [h, m] = timeStr.split(':').map(Number);
  const period = h >= 12 ? 'PM' : 'AM';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${String(m).padStart(2, '0')} ${period}`;
}

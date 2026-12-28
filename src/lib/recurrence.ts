import type { RecurringItem, TodoItem } from '../types';
import { clampDayToMonth, getDayOfWeekLocal, parseLocalDate, formatLocalDate } from './dates';

/**
 * Returns true if a recurring To-Do item is scheduled on the given local date (YYYY-MM-DD).
 * Handles month-end clamping (e.g., task created on Jan 31 repeats on Feb 28 / Feb 29).
 */
export function isTodoScheduledOnDate(todo: TodoItem, dateStr: string): boolean {
  if (todo.archived) return false;
  if (dateStr < todo.dueDate) return false;
  const rule = todo.repeatRule ?? { type: 'none' };
  if (rule.endDate && dateStr > rule.endDate) return false;

  switch (rule.type) {
    case 'none':
      return dateStr === todo.dueDate;
    case 'daily':
      return true;
    case 'weekdays': {
      const dow = getDayOfWeekLocal(dateStr);
      return dow >= 1 && dow <= 5;
    }
    case 'chosen_days': {
      const dow = getDayOfWeekLocal(dateStr);
      const allowed = rule.days ?? [];
      return allowed.includes(dow);
    }
    case 'weekly': {
      const targetDow = rule.days?.[0] ?? getDayOfWeekLocal(todo.dueDate);
      return getDayOfWeekLocal(dateStr) === targetDow;
    }
    case 'monthly': {
      const targetDate = parseLocalDate(dateStr);
      const startDate = parseLocalDate(todo.dueDate);
      const desiredDay = rule.dayOfMonth ?? startDate.getDate();
      const clamped = clampDayToMonth(targetDate.getFullYear(), targetDate.getMonth(), desiredDay);
      return targetDate.getDate() === clamped;
    }
    default:
      return dateStr === todo.dueDate;
  }
}

export function isRecurringTodo(todo: TodoItem): boolean {
  return Boolean(todo.repeatRule && todo.repeatRule.type !== 'none');
}

/**
 * Computes the scheduled occurrence date for a recurring expense/income in a given month/week,
 * or returns the most recent due date on or before `asOfDate` that hasn't been confirmed or skipped yet.
 */
export function getPendingRecurringDueDate(item: RecurringItem, asOfDate: string): string | null {
  if (!item.active) return null;
  if (asOfDate < item.startDate) return null;

  const asOf = parseLocalDate(asOfDate);
  const start = parseLocalDate(item.startDate);
  let candidateStr: string | null = null;

  if (item.frequency === 'monthly') {
    const desiredDay = item.dayOfMonth ?? start.getDate();
    const clampedThisMonth = clampDayToMonth(asOf.getFullYear(), asOf.getMonth(), desiredDay);
    const thisMonthDate = new Date(asOf.getFullYear(), asOf.getMonth(), clampedThisMonth, 12, 0, 0, 0);
    if (formatLocalDate(thisMonthDate) <= asOfDate && formatLocalDate(thisMonthDate) >= item.startDate) {
      candidateStr = formatLocalDate(thisMonthDate);
    } else {
      // Check previous month
      const prevYear = asOf.getMonth() === 0 ? asOf.getFullYear() - 1 : asOf.getFullYear();
      const prevMonth = asOf.getMonth() === 0 ? 11 : asOf.getMonth() - 1;
      const clampedPrev = clampDayToMonth(prevYear, prevMonth, desiredDay);
      const prevDate = new Date(prevYear, prevMonth, clampedPrev, 12, 0, 0, 0);
      const prevStr = formatLocalDate(prevDate);
      if (prevStr >= item.startDate && prevStr <= asOfDate) {
        candidateStr = prevStr;
      }
    }
  } else if (item.frequency === 'weekly') {
    const targetDow = item.dayOfWeek ?? start.getDay();
    const currentDow = asOf.getDay();
    const delta = (currentDow - targetDow + 7) % 7;
    const candidate = new Date(asOf.getFullYear(), asOf.getMonth(), asOf.getDate() - delta, 12, 0, 0, 0);
    const str = formatLocalDate(candidate);
    if (str >= item.startDate) {
      candidateStr = str;
    }
  } else if (item.frequency === 'yearly') {
    const targetMonth = start.getMonth();
    const desiredDay = item.dayOfMonth ?? start.getDate();
    const clampedThisYear = clampDayToMonth(asOf.getFullYear(), targetMonth, desiredDay);
    const thisYearStr = formatLocalDate(new Date(asOf.getFullYear(), targetMonth, clampedThisYear, 12, 0, 0, 0));
    if (thisYearStr <= asOfDate && thisYearStr >= item.startDate) {
      candidateStr = thisYearStr;
    } else {
      const prevYear = asOf.getFullYear() - 1;
      const clampedPrevYear = clampDayToMonth(prevYear, targetMonth, desiredDay);
      const prevYearStr = formatLocalDate(new Date(prevYear, targetMonth, clampedPrevYear, 12, 0, 0, 0));
      if (prevYearStr >= item.startDate && prevYearStr <= asOfDate) {
        candidateStr = prevYearStr;
      }
    }
  }

  if (!candidateStr) return null;
  if (item.lastConfirmedDate && item.lastConfirmedDate >= candidateStr) return null;
  if (item.lastSkippedDate && item.lastSkippedDate >= candidateStr) return null;
  return candidateStr;
}

export function describeRepeatRule(todo: TodoItem): string {
  const rule = todo.repeatRule;
  if (!rule || rule.type === 'none') return '';
  const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  switch (rule.type) {
    case 'daily':
      return 'Every day';
    case 'weekdays':
      return 'Weekdays';
    case 'weekly':
      return `Weekly (${dayNames[rule.days?.[0] ?? getDayOfWeekLocal(todo.dueDate)]})`;
    case 'monthly':
      return `Monthly (day ${rule.dayOfMonth ?? parseLocalDate(todo.dueDate).getDate()})`;
    case 'chosen_days':
      return (rule.days ?? []).map((d) => dayNames[d]).join(', ') || 'Custom days';
    default:
      return '';
  }
}

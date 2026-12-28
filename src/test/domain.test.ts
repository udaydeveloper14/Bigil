import { describe, expect, it } from 'vitest';
import {
  computeBudgetStatus,
  formatPaise,
  paiseToInputString,
  parseAmountToPaise,
  sumPaise,
} from '../lib/money';
import {
  clampDayToMonth,
  formatLocalDate,
  getDaysInLocalMonth,
  isLeapYearNumber,
  isValidLocalDateString,
  parseLocalDate,
} from '../lib/dates';
import { getPendingRecurringDueDate, isTodoScheduledOnDate } from '../lib/recurrence';
import { computeStreaks, deriveBadges } from '../lib/streaks';
import { generateSpendingTips } from '../lib/tips';
import { createDefaultCategories } from '../lib/defaults';
import type { Expense, RecurringItem, TodoCompletion, TodoItem } from '../types';

function makeExpense(overrides: Partial<Expense> = {}): Expense {
  return {
    id: overrides.id ?? 'e1',
    amountPaise: 10000,
    categoryId: 'cat-food',
    itemName: 'Lunch',
    note: '',
    paymentMethod: 'upi',
    needOrWant: 'need',
    localDate: '2026-12-10',
    localTime: '12:30',
    occurredAt: '2026-12-10T07:00:00Z',
    createdAt: '2026-12-10T07:00:00Z',
    updatedAt: '2026-12-10T07:00:00Z',
    ...overrides,
  };
}

function makeTodo(overrides: Partial<TodoItem> = {}): TodoItem {
  return {
    id: overrides.id ?? 't1',
    title: 'Task',
    notes: '',
    dueDate: '2026-12-01',
    priority: 'medium',
    repeatRule: { type: 'none' },
    sortOrder: 10,
    archived: false,
    createdAt: '2026-12-01T00:00:00Z',
    updatedAt: '2026-12-01T00:00:00Z',
    ...overrides,
  };
}

describe('money math (integer paise)', () => {
  it('avoids floating-point drift on decimal parsing', () => {
    expect(parseAmountToPaise('0.10')).toBe(10);
    expect(parseAmountToPaise('19.99')).toBe(1999);
    expect(parseAmountToPaise('1250.5')).toBe(125050);
    expect(parseAmountToPaise('₹ 2,500.00')).toBe(250000);
    expect(parseAmountToPaise('abc')).toBeNull();
    expect(parseAmountToPaise('1.234')).toBeNull();
  });

  it('sums integer paise precisely', () => {
    expect(sumPaise([10, 20])).toBe(30);
    expect(sumPaise([1999, 2501, 5500])).toBe(10000);
  });

  it('formats paise cleanly with INR symbol', () => {
    expect(formatPaise(250000, 'INR')).toBe('₹2,500');
    expect(formatPaise(250050, 'INR')).toBe('₹2,500.50');
    expect(formatPaise(-50000, 'INR')).toBe('−₹500');
    expect(paiseToInputString(15050)).toBe('150.50');
    expect(paiseToInputString(15000)).toBe('150');
  });

  it('computes budget warning levels at 80% and 100%', () => {
    expect(computeBudgetStatus(7900, 10000).level).toBe('ok');
    expect(computeBudgetStatus(8000, 10000).level).toBe('warning');
    expect(computeBudgetStatus(10000, 10000).level).toBe('over');
    expect(computeBudgetStatus(12000, 10000).remainingPaise).toBe(-2000);
    expect(computeBudgetStatus(500, 0).level).toBe('none');
  });
});

describe('dates, leap years & midnight safety', () => {
  it('handles leap years accurately', () => {
    expect(isLeapYearNumber(2024)).toBe(true);
    expect(isLeapYearNumber(2026)).toBe(false);
    expect(isLeapYearNumber(2000)).toBe(true);
    expect(isLeapYearNumber(1900)).toBe(false);
    expect(getDaysInLocalMonth('2024-02')).toBe(29);
    expect(getDaysInLocalMonth('2026-02')).toBe(28);
    expect(isValidLocalDateString('2024-02-29')).toBe(true);
    expect(isValidLocalDateString('2026-02-29')).toBe(false);
  });

  it('clamps month-end days properly', () => {
    expect(clampDayToMonth(2024, 1, 31)).toBe(29);
    expect(clampDayToMonth(2026, 1, 31)).toBe(28);
    expect(clampDayToMonth(2026, 3, 31)).toBe(30);
  });

  it('keeps local date intact right at midnight boundaries', () => {
    const nearMidnight = new Date(2026, 11, 28, 23, 59, 59);
    expect(formatLocalDate(nearMidnight)).toBe('2026-12-28');
    const justAfterMidnight = new Date(2026, 11, 29, 0, 0, 1);
    expect(formatLocalDate(justAfterMidnight)).toBe('2026-12-29');
    expect(formatLocalDate(parseLocalDate('2026-12-28'))).toBe('2026-12-28');
  });
});

describe('recurrence engine', () => {
  it('clamps monthly recurring to-dos at month end & leap Feb', () => {
    const rentTask = makeTodo({
      dueDate: '2024-01-31',
      repeatRule: { type: 'monthly', dayOfMonth: 31 },
    });
    expect(isTodoScheduledOnDate(rentTask, '2024-02-29')).toBe(true);
    expect(isTodoScheduledOnDate(rentTask, '2024-02-28')).toBe(false);
    expect(isTodoScheduledOnDate(rentTask, '2026-02-28')).toBe(true);
    expect(isTodoScheduledOnDate(rentTask, '2026-04-30')).toBe(true);
  });

  it('respects weekday and chosen_days repeat rules', () => {
    const weekdayTask = makeTodo({
      dueDate: '2026-12-01',
      repeatRule: { type: 'weekdays' },
    });
    // 2026-12-05 is Saturday, 2026-12-07 is Monday
    expect(isTodoScheduledOnDate(weekdayTask, '2026-12-05')).toBe(false);
    expect(isTodoScheduledOnDate(weekdayTask, '2026-12-07')).toBe(true);

    const chosen = makeTodo({
      dueDate: '2026-12-01',
      repeatRule: { type: 'chosen_days', days: [1, 3, 5] },
    });
    expect(isTodoScheduledOnDate(chosen, '2026-12-07')).toBe(true); // Mon
    expect(isTodoScheduledOnDate(chosen, '2026-12-08')).toBe(false); // Tue
  });

  it('computes pending recurring expense due dates without auto-posting', () => {
    const rent: RecurringItem = {
      id: 'rec-1',
      kind: 'expense',
      amountPaise: 1500000,
      categoryId: 'cat-rent',
      title: 'Rent',
      note: '',
      paymentMethod: 'bank',
      needOrWant: 'need',
      frequency: 'monthly',
      dayOfMonth: 31,
      startDate: '2026-01-01',
      active: true,
      updatedAt: '2026-01-01T00:00:00Z',
    };
    expect(getPendingRecurringDueDate(rent, '2026-02-28')).toBe('2026-02-28');
    expect(getPendingRecurringDueDate({ ...rent, lastConfirmedDate: '2026-02-28' }, '2026-02-28')).toBeNull();
    expect(getPendingRecurringDueDate({ ...rent, lastSkippedDate: '2026-02-28' }, '2026-02-28')).toBeNull();
  });
});

describe('streaks, freezes & badges', () => {
  it('earns 1 freeze every 7 logged days (capped at 2) and spends one to protect a missed day', () => {
    const days = [
      '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04',
      '2026-12-05', '2026-12-06', '2026-12-07',
      // 2026-12-08 missed -> protected by freeze!
      '2026-12-09',
    ];
    const exps = days.map((d, idx) => makeExpense({ id: `e${idx}`, localDate: d }));
    const summary = computeStreaks({
      expenses: exps,
      todos: [],
      completions: [],
      noSpendDates: [],
      today: '2026-12-09',
    });
    expect(summary.freezesUsed).toBe(1);
    expect(summary.freezesAvailable).toBe(0);
    expect(summary.loggingStreak).toBe(8);
  });

  it('caps freezes held at 2 even on long streaks', () => {
    const exps: Expense[] = [];
    for (let d = 1; d <= 25; d++) {
      exps.push(makeExpense({ id: `e${d}`, localDate: `2026-12-${String(d).padStart(2, '0')}` }));
    }
    const summary = computeStreaks({
      expenses: exps,
      todos: [],
      completions: [],
      noSpendDates: [],
      today: '2026-12-25',
    });
    expect(summary.freezesAvailable).toBe(2);
    expect(summary.loggingStreak).toBe(25);
  });

  it('neither breaks nor extends task streak on days with no scheduled tasks', () => {
    const t1 = makeTodo({ id: 't1', dueDate: '2026-12-01' });
    const t2 = makeTodo({ id: 't2', dueDate: '2026-12-04' }); // 2nd & 3rd have zero tasks
    const completions: TodoCompletion[] = [
      { id: 'c1', todoId: 't1', localDate: '2026-12-01', completed: true, completedAt: '', updatedAt: '' },
      { id: 'c2', todoId: 't2', localDate: '2026-12-04', completed: true, completedAt: '', updatedAt: '' },
    ];
    const summary = computeStreaks({
      expenses: [],
      todos: [t1, t2],
      completions,
      noSpendDates: [],
      today: '2026-12-04',
    });
    expect(summary.taskStreak).toBe(2);
  });

  it('derives badges accurately from history', () => {
    const badges = deriveBadges({
      expenses: [makeExpense()],
      income: [],
      todos: [],
      completions: [],
      budgets: [],
      defaultMonthlyBudgetPaise: 2500000,
      noSpendDates: ['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05'],
      today: '2026-12-10',
    });
    expect(badges.find((b) => b.key === 'first_entry')?.unlocked).toBe(true);
    expect(badges.find((b) => b.key === 'no_spend_5')?.unlocked).toBe(true);
    expect(badges.find((b) => b.key === 'streak_30')?.unlocked).toBe(false);
  });
});

describe('on-device spending tips', () => {
  it('avoids period comparisons when previous month lacks enough history', () => {
    const tips = generateSpendingTips({
      expenses: [makeExpense({ localDate: '2026-12-10', amountPaise: 120000 })],
      categories: createDefaultCategories(),
      budgets: [],
      defaultMonthlyBudgetPaise: 2500000,
      currency: 'INR',
      today: '2026-12-10',
    });
    expect(tips.some((t) => t.id === 'cat-spike')).toBe(false);
    expect(tips.some((t) => t.id === 'want-rising')).toBe(false);
  });

  it('flags spending running ahead of monthly pace with exact safe daily amount', () => {
    const tips = generateSpendingTips({
      expenses: [makeExpense({ localDate: '2026-12-10', amountPaise: 1800000 })],
      categories: createDefaultCategories(),
      budgets: [],
      defaultMonthlyBudgetPaise: 2000000,
      currency: 'INR',
      today: '2026-12-10',
    });
    const paceTip = tips.find((t) => t.id === 'pace-ahead');
    expect(paceTip).toBeDefined();
    expect(paceTip?.metricLabel).toBe('Safe daily');
  });
});

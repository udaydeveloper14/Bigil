import type {
  Budget,
  DerivedBadge,
  Expense,
  Income,
  TodoCompletion,
  TodoItem,
} from '../types';
import { getMonthBounds, getPreviousMonthKey, getMonthKey, shiftLocalDate } from './dates';
import { isTodoScheduledOnDate } from './recurrence';
import { sumPaise } from './money';

export interface StreakSummary {
  taskStreak: number;
  bestTaskStreak: number;
  loggingStreak: number;
  bestLoggingStreak: number;
  freezesAvailable: number; // 0..2, earned 1 every 7-day logging streak milestone
  freezesUsed: number;
  todayLogged: boolean;
  todayAllTasksDone: boolean | null; // null if no tasks scheduled today
}

function getEarliestDate(
  expenses: Expense[],
  todos: TodoItem[],
  noSpendDates: string[],
  today: string
): string {
  let min = today;
  for (const e of expenses) if (e.localDate < min) min = e.localDate;
  for (const t of todos) if (t.dueDate < min) min = t.dueDate;
  for (const d of noSpendDates) if (d < min) min = d;
  return min;
}

/**
 * Computes Task Streak, Logging Streak, and Freeze inventory deterministically from stored history.
 *
 * Rules from PRD:
 * - Task streak: days on which ALL scheduled tasks were completed. Days with NO tasks neither break nor extend it.
 * - Logging streak: days on which user recorded an expense OR marked "no spend today".
 * - One streak freeze earned every 7 days of logging streak, holding at most 2.
 */
export function computeStreaks(params: {
  expenses: Expense[];
  todos: TodoItem[];
  completions: TodoCompletion[];
  noSpendDates: string[];
  today: string;
}): StreakSummary {
  const { expenses, todos, completions, noSpendDates, today } = params;

  const loggedDates = new Set<string>(noSpendDates);
  for (const e of expenses) loggedDates.add(e.localDate);

  const completedMap = new Set<string>();
  for (const c of completions) {
    if (c.completed) completedMap.add(`${c.todoId}::${c.localDate}`);
  }

  const earliest = getEarliestDate(expenses, todos, noSpendDates, today);
  // Limit scan window to last 400 days for performance
  const floorCandidate = shiftLocalDate(today, -400);
  const startDate = earliest < floorCandidate ? floorCandidate : earliest;

  // Forward scan for Logging Streak + Freeze accumulation (1 earned every 7 consecutive logged days, max 2)
  let logRun = 0;
  let bestLog = 0;
  let freezes = 0;
  let freezesUsed = 0;
  let daysSinceFreezeEarn = 0;

  // Build forward chronological days up to yesterday (today is checked without breaking an active streak yet)
  let cursor = startDate;
  const hasAnyLog = loggedDates.size > 0;
  while (cursor <= today) {
    const isLogged = loggedDates.has(cursor);
    if (isLogged) {
      logRun++;
      daysSinceFreezeEarn++;
      if (daysSinceFreezeEarn >= 7) {
        if (freezes < 2) freezes++;
        daysSinceFreezeEarn = 0;
      }
      if (logRun > bestLog) bestLog = logRun;
    } else if (cursor < today && logRun > 0) {
      // Only consume a freeze if the streak had actually started
      if (freezes > 0) {
        freezes--;
        freezesUsed++;
      } else {
        logRun = 0;
        daysSinceFreezeEarn = 0;
      }
    }
    cursor = shiftLocalDate(cursor, 1);
  }

  // Forward scan for Task Streak
  // Days with NO scheduled tasks neither break nor extend the streak.
  let taskRun = 0;
  let bestTask = 0;
  let todayAllTasksDone: boolean | null = null;
  cursor = startDate;
  while (cursor <= today) {
    const scheduled = todos.filter((t) => isTodoScheduledOnDate(t, cursor));
    if (scheduled.length === 0) {
      if (cursor === today) todayAllTasksDone = null;
    } else {
      const allDone = scheduled.every((t) => completedMap.has(`${t.id}::${cursor}`));
      if (cursor === today) {
        todayAllTasksDone = allDone;
        if (allDone) {
          taskRun++;
          if (taskRun > bestTask) bestTask = taskRun;
        }
      } else if (allDone) {
        taskRun++;
        if (taskRun > bestTask) bestTask = taskRun;
      } else {
        taskRun = 0;
      }
    }
    cursor = shiftLocalDate(cursor, 1);
  }

  return {
    taskStreak: taskRun,
    bestTaskStreak: bestTask,
    loggingStreak: hasAnyLog ? logRun : 0,
    bestLoggingStreak: bestLog,
    freezesAvailable: freezes,
    freezesUsed,
    todayLogged: loggedDates.has(today),
    todayAllTasksDone,
  };
}

export function deriveBadges(params: {
  expenses: Expense[];
  income: Income[];
  todos: TodoItem[];
  completions: TodoCompletion[];
  budgets: Budget[];
  defaultMonthlyBudgetPaise: number;
  noSpendDates: string[];
  today: string;
}): DerivedBadge[] {
  const {
    expenses,
    income,
    completions,
    budgets,
    defaultMonthlyBudgetPaise,
    noSpendDates,
    today,
  } = params;

  const streaks = computeStreaks({
    expenses,
    todos: params.todos,
    completions,
    noSpendDates,
    today,
  });

  const totalEntries = expenses.length + income.length;
  const totalTasksDone = completions.filter((c) => c.completed).length;
  const uniqueNoSpend = new Set(noSpendDates).size;
  const maxStreak = Math.max(streaks.bestLoggingStreak, streaks.bestTaskStreak);

  // Check if ANY completed calendar month stayed under its monthly budget
  let budgetKeptMonths = 0;
  let checkedMonth = getPreviousMonthKey(getMonthKey(today));
  for (let i = 0; i < 12; i++) {
    const overallBudget = budgets.find(
      (b) => b.month === checkedMonth && b.categoryId === '__overall__'
    );
    const limit = overallBudget?.limitPaise ?? defaultMonthlyBudgetPaise;
    const { start, end } = getMonthBounds(checkedMonth);
    const monthExpenses = expenses.filter((e) => e.localDate >= start && e.localDate <= end);
    if (limit > 0 && monthExpenses.length > 0) {
      const spent = sumPaise(monthExpenses.map((e) => e.amountPaise));
      if (spent <= limit) budgetKeptMonths++;
    }
    checkedMonth = getPreviousMonthKey(checkedMonth);
  }

  // Also check if current month has >= 15 days and is strictly under budget? No—wait for full month accuracy.
  const badges: DerivedBadge[] = [
    {
      key: 'first_entry',
      title: 'First entry',
      description: 'Logged your very first expense or income in Bigil.',
      tier: 'copper',
      icon: 'sparkles',
      unlocked: totalEntries >= 1,
      progress: Math.min(1, totalEntries / 1),
      progressLabel: `${Math.min(1, totalEntries)}/1`,
    },
    {
      key: 'streak_7',
      title: '7-day rhythm',
      description: 'Reached a 7-day logging or task streak.',
      tier: 'copper',
      icon: 'flame',
      unlocked: maxStreak >= 7,
      progress: Math.min(1, maxStreak / 7),
      progressLabel: `${Math.min(7, maxStreak)}/7 days`,
    },
    {
      key: 'streak_30',
      title: '30-day steady',
      description: 'Maintained a 30-day logging or task streak.',
      tier: 'amber',
      icon: 'trophy',
      unlocked: maxStreak >= 30,
      progress: Math.min(1, maxStreak / 30),
      progressLabel: `${Math.min(30, maxStreak)}/30 days`,
    },
    {
      key: 'no_spend_5',
      title: '5 no-spend days',
      description: 'Marked five mindful no-spend days.',
      tier: 'sage',
      icon: 'leaf',
      unlocked: uniqueNoSpend >= 5,
      progress: Math.min(1, uniqueNoSpend / 5),
      progressLabel: `${Math.min(5, uniqueNoSpend)}/5 days`,
    },
    {
      key: 'tasks_10',
      title: 'Momentum maker',
      description: 'Ticked off 10 scheduled tasks.',
      tier: 'sage',
      icon: 'check-circle',
      unlocked: totalTasksDone >= 10,
      progress: Math.min(1, totalTasksDone / 10),
      progressLabel: `${Math.min(10, totalTasksDone)}/10 tasks`,
    },
    {
      key: 'tasks_100',
      title: '100 tasks done',
      description: 'Completed one hundred to-do items.',
      tier: 'obsidian',
      icon: 'shield',
      unlocked: totalTasksDone >= 100,
      progress: Math.min(1, totalTasksDone / 100),
      progressLabel: `${Math.min(100, totalTasksDone)}/100 tasks`,
    },
    {
      key: 'budget_month',
      title: 'Budget kept',
      description: 'Finished a full calendar month within your monthly budget.',
      tier: 'amber',
      icon: 'wallet',
      unlocked: budgetKeptMonths >= 1,
      progress: Math.min(1, budgetKeptMonths / 1),
      progressLabel: budgetKeptMonths >= 1 ? `${budgetKeptMonths} mo kept` : 'In progress',
    },
    {
      key: 'entries_50',
      title: 'Faithful ledger',
      description: 'Recorded 50 money entries across your daybook.',
      tier: 'copper',
      icon: 'calendar',
      unlocked: totalEntries >= 50,
      progress: Math.min(1, totalEntries / 50),
      progressLabel: `${Math.min(50, totalEntries)}/50 entries`,
    },
  ];

  return badges;
}

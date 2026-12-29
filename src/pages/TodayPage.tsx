import { Suspense, lazy, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Bell,
  CalendarDays,
  Check,
  Flame,
  Leaf,
  Plus,
  Repeat,
  Snowflake,
  Sparkles,
} from 'lucide-react';
import { useBigil } from '../context/BigilContext';
import { formatFriendlyDate, getMonthBounds, getMonthKey, getNowTimeLocal, parseLocalDate } from '../lib/dates';
import { computeBudgetStatus, formatPaise, sumPaise } from '../lib/money';
import { isTodoScheduledOnDate } from '../lib/recurrence';
import { AnimatedNumber } from '../components/AnimatedNumber';
import { DoodleCard } from '../components/DoodleCard';
import { CategoryDoodle, DoodleTick, EmptyDoodle } from '../components/Doodles';
import { CategoryIcon } from '../components/CategoryIcon';

const CoinJar3D = lazy(() => import('../components/three/CoinJar3D'));

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export function TodayPage() {
  const {
    today,
    settings,
    categories,
    expenses,
    income,
    budgets,
    todos,
    todoCompletions,
    streaks,
    tips,
    pendingRecurring,
    openQuickAdd,
    setEditingExpense,
    toggleNoSpendDate,
    toggleTodoCompletion,
    confirmRecurring,
    skipRecurring,
  } = useBigil();

  const catMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);

  const monthKey = getMonthKey(today);
  const { start, end, totalDays } = getMonthBounds(monthKey);
  const dayOfMonth = parseLocalDate(today).getDate();
  const daysLeft = Math.max(1, totalDays - dayOfMonth + 1);

  const todayExpenses = useMemo(() => expenses.filter((e) => e.localDate === today), [expenses, today]);
  const spentToday = useMemo(() => sumPaise(todayExpenses.map((e) => e.amountPaise)), [todayExpenses]);

  const monthExpenses = useMemo(
    () => expenses.filter((e) => e.localDate >= start && e.localDate <= end),
    [expenses, start, end]
  );
  const spentMonth = useMemo(() => sumPaise(monthExpenses.map((e) => e.amountPaise)), [monthExpenses]);
  const monthIncome = useMemo(
    () => sumPaise(income.filter((i) => i.localDate >= start && i.localDate <= end).map((i) => i.amountPaise)),
    [income, start, end]
  );

  const overallBudget = budgets.find((b) => b.month === monthKey && b.categoryId === '__overall__')?.limitPaise ?? settings.monthlyBudgetPaise;
  const budgetStatus = computeBudgetStatus(spentMonth, overallBudget);
  const safeDailyBudget =
    overallBudget > 0 ? Math.max(0, Math.floor((overallBudget - spentMonth + spentToday) / daysLeft)) : 0;
  const budgetLeftToday = overallBudget > 0 ? safeDailyBudget - spentToday : 0;

  // Fill ratio for the 3D glass coin jar: based on net saved vs income, or remaining budget headroom
  const jarFillRatio = useMemo(() => {
    if (monthIncome > 0) {
      const saved = Math.max(0, monthIncome - spentMonth);
      return Math.min(1, saved / monthIncome);
    }
    if (overallBudget > 0) {
      return Math.max(0, Math.min(1, (overallBudget - spentMonth) / overallBudget));
    }
    return 0.15;
  }, [monthIncome, spentMonth, overallBudget]);

  const todayTodos = useMemo(
    () => todos.filter((t) => isTodoScheduledOnDate(t, today)),
    [todos, today]
  );
  const completionSet = useMemo(
    () => new Set(todoCompletions.filter((c) => c.completed && c.localDate === today).map((c) => c.todoId)),
    [todoCompletions, today]
  );
  const doneCount = todayTodos.filter((t) => completionSet.has(t.id)).length;
  const isNoSpend = settings.noSpendDates.includes(today);

  const showReminderBanner = useMemo(() => {
    if (!settings.reminderEnabled) return false;
    const nowTime = getNowTimeLocal();
    return nowTime >= settings.reminderTime && !streaks.todayLogged;
  }, [settings.reminderEnabled, settings.reminderTime, streaks.todayLogged]);

  const topTip = tips[0] ?? null;

  return (
    <div className="space-y-6">
      {/* Editorial Greeting Header */}
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.14em] text-[var(--text-muted)]">
            {formatFriendlyDate(today)} · {parseLocalDate(today).toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}
          </p>
          <h1 className="font-serif-display text-3xl sm:text-4xl font-semibold tracking-tight mt-1">
            {getGreeting()}
            {settings.displayName ? `, ${settings.displayName.split(' ')[0]}` : ''}.
          </h1>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => void toggleNoSpendDate(today)}
            disabled={todayExpenses.length > 0 && !isNoSpend}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-medium border min-h-[40px] transition-colors ${
              isNoSpend
                ? 'bg-[var(--positive-soft)] border-[var(--positive)]/40 text-[var(--positive)]'
                : 'border-[var(--surface-border)] bg-[var(--surface)] text-[var(--text-muted)] hover:text-[var(--text)] disabled:opacity-45'
            }`}
          >
            <Leaf className="w-3.5 h-3.5" />
            <span>{isNoSpend ? 'No-spend day' : 'No spend today'}</span>
          </button>

          <Link
            to="/journal"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-medium border border-[var(--surface-border)] bg-[var(--surface)] text-[var(--text-muted)] hover:text-[var(--text)] min-h-[40px]"
          >
            <CalendarDays className="w-3.5 h-3.5" />
            <span>Day journal</span>
          </Link>
        </div>
      </header>

      {/* In-app daily reminder banner */}
      {showReminderBanner && (
        <div className="glass-card p-4 border-l-4 border-l-[var(--accent)] flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Bell className="w-5 h-5 text-[var(--accent-text)] shrink-0" />
            <p className="text-sm">
              Gentle check-in: log today&apos;s spending or mark a mindful no-spend day to keep your streak warm.
            </p>
          </div>
          <button
            type="button"
            onClick={() => openQuickAdd('expense')}
            className="shrink-0 px-3.5 py-2 rounded-xl bg-[var(--accent)] text-white text-xs font-semibold min-h-[40px]"
          >
            Log now
          </button>
        </div>
      )}

      {/* Pending Recurring Confirm Prompts */}
      {pendingRecurring.length > 0 && (
        <section aria-label="Recurring items to confirm" className="space-y-2.5">
          {pendingRecurring.map(({ item, dueDate }) => (
            <div
              key={item.id}
              className="glass-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-l-4 border-l-[var(--warning)]"
            >
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-xl bg-[var(--warning-soft)] flex items-center justify-center shrink-0">
                  <Repeat className="w-4 h-4 text-[var(--warning)]" />
                </div>
                <div>
                  <p className="text-sm font-semibold">
                    Confirm recurring {item.kind}: {item.title}
                  </p>
                  <p className="text-xs text-[var(--text-muted)] money-num">
                    {formatPaise(item.amountPaise, settings.currency)} · Due {formatFriendlyDate(dueDate, today)}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void skipRecurring(item, dueDate)}
                  className="px-3.5 py-2 rounded-xl border border-[var(--surface-border)] text-xs font-medium text-[var(--text-muted)] min-h-[40px]"
                >
                  Skip
                </button>
                <button
                  type="button"
                  onClick={() => void confirmRecurring(item, dueDate)}
                  className="px-3.5 py-2 rounded-xl bg-[var(--accent)] text-white text-xs font-semibold inline-flex items-center gap-1 min-h-[40px]"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>Record</span>
                </button>
              </div>
            </div>
          ))}
        </section>
      )}

      {/* Multi-column editorial hero grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Money Hero + Today's spending list */}
        <div className="lg:col-span-7 space-y-5">
          {/* Primary Money Summary Card with 3D Coin Jar */}
          <section className="glass-card p-6 relative overflow-hidden">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-4 flex-1">
                <div>
                  <p className="text-xs uppercase tracking-[0.12em] font-medium text-[var(--text-muted)]">
                    Spent today
                  </p>
                  <p className="font-serif-display text-4xl sm:text-5xl font-semibold mt-1 tracking-tight">
                    <AnimatedNumber
                      value={spentToday}
                      formatter={(v) => formatPaise(v, settings.currency)}
                    />
                  </p>
                </div>

                {overallBudget > 0 ? (
                  <div className="space-y-2">
                    <div className="flex items-baseline justify-between text-sm">
                      <span className="text-[var(--text-muted)]">
                        {budgetLeftToday >= 0 ? 'Safe left today' : 'Over today’s pace'}
                      </span>
                      <span
                        className={`font-semibold money-num ${
                          budgetLeftToday >= 0 ? 'text-[var(--positive)]' : 'text-[var(--warning)]'
                        }`}
                      >
                        {formatPaise(Math.abs(budgetLeftToday), settings.currency)}
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-black/8 dark:bg-white/10 overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{
                          width: `${Math.min(100, budgetStatus.pct)}%`,
                          backgroundColor:
                            budgetStatus.level === 'over'
                              ? 'var(--danger)'
                              : budgetStatus.level === 'warning'
                                ? 'var(--warning-fill)'
                                : 'var(--accent)',
                        }}
                      />
                    </div>
                    <p className="text-xs text-[var(--text-muted)] money-num">
                      {formatPaise(spentMonth, settings.currency)} of {formatPaise(overallBudget, settings.currency)} this month ({budgetStatus.pct}%)
                    </p>
                  </div>
                ) : (
                  <p className="text-xs text-[var(--text-muted)]">
                    Set a monthly budget in Money to see your safe daily pace.
                  </p>
                )}

                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => openQuickAdd('expense')}
                    className="btn-apple-primary inline-flex items-center gap-1.5 px-4 py-2.5 rounded-2xl text-sm font-medium min-h-[44px]"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Add expense</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openQuickAdd('income')}
                    className="btn-apple-glass inline-flex items-center gap-1.5 px-4 py-2.5 rounded-2xl text-sm font-medium min-h-[44px]"
                  >
                    <span>+ Income</span>
                  </button>
                  <Link
                    to="/advisor"
                    className="btn-apple-subtle inline-flex items-center gap-1.5 px-4 py-2.5 rounded-2xl text-sm font-medium min-h-[44px]"
                  >
                    <Sparkles className="w-4 h-4" />
                    <span>Finance Master</span>
                  </Link>
                </div>
              </div>

              {/* 3D Savings Coin Jar */}
              <div className="flex flex-col items-center shrink-0">
                <Suspense fallback={<div className="w-28 h-28" />}>
                  <CoinJar3D fillRatio={jarFillRatio} className="w-28 h-28 sm:w-32 sm:h-32" />
                </Suspense>
                <span className="text-[11px] text-[var(--text-muted)] text-center">
                  {monthIncome > 0
                    ? `${Math.round(jarFillRatio * 100)}% of income saved`
                    : `${Math.round(jarFillRatio * 100)}% budget headroom`}
                </span>
              </div>
            </div>
          </section>

          {/* One useful on-device spending tip */}
          {topTip && (
            <section className="glass-card p-5 flex items-start gap-3.5">
              <div
                className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                  topTip.tone === 'positive'
                    ? 'bg-[var(--positive-soft)] text-[var(--positive)]'
                    : topTip.tone === 'caution'
                      ? 'bg-[var(--warning-soft)] text-[var(--warning)]'
                      : 'bg-[var(--accent-soft)] text-[var(--accent-text)]'
                }`}
              >
                <Sparkles className="w-4 h-4" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h2 className="font-serif-display text-lg font-semibold">{topTip.title}</h2>
                  <span className="text-xs font-semibold money-num px-2 py-0.5 rounded-full bg-black/5 dark:bg-white/5">
                    {topTip.metricLabel}: {topTip.metricValue}
                  </span>
                </div>
                <p className="text-sm text-[var(--text-muted)] mt-1 leading-relaxed">{topTip.body}</p>
              </div>
            </section>
          )}

          {/* Today's logged entries */}
          <section className="glass-card p-5">
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-serif-display text-xl font-semibold">Today&apos;s ledger</h2>
              <Link
                to="/money"
                className="text-xs font-medium text-[var(--accent-text)] inline-flex items-center gap-1 min-h-[36px]"
              >
                <span>View all</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
            {todayExpenses.length === 0 ? (
              <div className="py-6 text-center">
                <EmptyDoodle variant="money" />
                <p className="text-sm text-[var(--text-muted)] mt-2">
                  Nothing spent yet today. Tap Add expense whenever something comes up.
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-[var(--surface-border)]">
                {todayExpenses.map((e) => {
                  const cat = catMap.get(e.categoryId);
                  return (
                    <li key={e.id}>
                      <button
                        type="button"
                        onClick={() => setEditingExpense(e)}
                        className="w-full py-3 flex items-center justify-between gap-3 text-left hover:bg-black/[0.02] dark:hover:bg-white/[0.02] rounded-xl px-2 -mx-2 transition-colors min-h-[54px]"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span
                            className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                            style={{ backgroundColor: `${cat?.color ?? '#6B6961'}20` }}
                          >
                            <CategoryIcon name={cat?.icon ?? 'tag'} className="w-4 h-4" color={cat?.color ?? '#6B6961'} />
                          </span>
                          <div className="min-w-0">
                            <p className="text-sm font-medium truncate">
                              {e.itemName || cat?.name || 'Expense'}
                            </p>
                            <p className="text-xs text-[var(--text-muted)] truncate">
                              {cat?.name ?? 'Other'} · {e.paymentMethod.toUpperCase()} · {e.needOrWant}
                            </p>
                          </div>
                        </div>
                        <span className="font-serif-display text-base font-semibold money-num shrink-0">
                          {formatPaise(e.amountPaise, settings.currency)}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>

        {/* Right: Streaks Strip + Today's Doodle To-Dos */}
        <div className="lg:col-span-5 space-y-5">
          {/* Streaks card */}
          <Link to="/achievements" className="block glass-card p-5 hover:border-[var(--surface-border-strong)] transition-colors">
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-serif-display text-lg font-semibold">Current rhythm</h2>
              <span className="inline-flex items-center gap-1 text-xs text-[var(--text-muted)]">
                <Snowflake className="w-3.5 h-3.5 text-[var(--positive)]" />
                {streaks.freezesAvailable}/2 freezes
              </span>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-2xl bg-[var(--accent-soft)] p-3.5">
                <div className="flex items-center gap-1.5 text-[var(--accent-text)] text-xs font-medium">
                  <Flame className="w-3.5 h-3.5" />
                  <span>Logging streak</span>
                </div>
                <p className="font-serif-display text-2xl font-semibold money-num mt-1">
                  {streaks.loggingStreak} {streaks.loggingStreak === 1 ? 'day' : 'days'}
                </p>
              </div>
              <div className="rounded-2xl bg-[var(--positive-soft)] p-3.5">
                <div className="flex items-center gap-1.5 text-[var(--positive)] text-xs font-medium">
                  <Check className="w-3.5 h-3.5" />
                  <span>Task streak</span>
                </div>
                <p className="font-serif-display text-2xl font-semibold money-num mt-1">
                  {streaks.taskStreak} {streaks.taskStreak === 1 ? 'day' : 'days'}
                </p>
              </div>
            </div>
          </Link>

          {/* Today's To-do Doodle Notes */}
          <section className="glass-card p-5">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="font-serif-display text-xl font-semibold">Today&apos;s to-dos</h2>
                <p className="text-xs text-[var(--text-muted)]">
                  {todayTodos.length === 0
                    ? 'A quiet day'
                    : `${doneCount} of ${todayTodos.length} completed`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => openQuickAdd('todo', today)}
                className="btn-apple-glass touch-target rounded-2xl flex items-center justify-center text-[var(--accent-text)]"
                aria-label="Add to-do for today"
              >
                <Plus className="w-5 h-5" />
              </button>
            </div>

            {todayTodos.length === 0 ? (
              <div className="py-6 text-center">
                <EmptyDoodle variant="todos" />
                <p className="text-sm text-[var(--text-muted)] mt-2">
                  No tasks scheduled today. Days without tasks never break your streak.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {todayTodos.slice(0, 6).map((todo, idx) => {
                  const done = completionSet.has(todo.id);
                  const cat = todo.categoryId ? catMap.get(todo.categoryId) : undefined;
                  const tilt = idx % 2 === 0 ? -0.8 : 0.9;
                  return (
                    <DoodleCard
                      key={todo.id}
                      seed={idx + 11}
                      tiltDeg={tilt}
                      completed={done}
                      className="p-3.5"
                    >
                      <button
                        type="button"
                        onClick={() => void toggleTodoCompletion(todo.id, today)}
                        className="w-full flex items-start gap-3 text-left min-h-[44px]"
                        aria-pressed={done}
                      >
                        <DoodleTick checked={done} />
                        <div className="flex-1 min-w-0">
                          <p
                            className={`text-sm font-medium leading-snug transition-all ${
                              done ? 'line-through text-[var(--text-muted)] decoration-[var(--positive)] decoration-2' : ''
                            }`}
                          >
                            {todo.title}
                          </p>
                          {todo.dueTime && (
                            <p className="text-xs text-[var(--text-muted)] mt-0.5">{todo.dueTime}</p>
                          )}
                        </div>
                        <CategoryDoodle kind={cat?.icon} color={cat?.color ?? '#C96442'} className="w-7 h-7 shrink-0 opacity-85" />
                      </button>
                    </DoodleCard>
                  );
                })}
                {todayTodos.length > 6 && (
                  <Link to="/todos" className="block text-center text-xs font-medium text-[var(--accent-text)] pt-1">
                    See all {todayTodos.length} tasks →
                  </Link>
                )}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}

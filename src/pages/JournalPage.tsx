import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Leaf, Plus } from 'lucide-react';
import { useBigil } from '../context/BigilContext';
import {
  formatFriendlyDate,
  formatLocalDate,
  formatMonthHeading,
  getDayOfWeekLocal,
  getDaysInLocalMonth,
  getMonthKey,
  shiftMonthKey,
} from '../lib/dates';
import { formatPaise, sumPaise } from '../lib/money';
import { isTodoScheduledOnDate } from '../lib/recurrence';
import { CategoryIcon } from '../components/CategoryIcon';
import { DoodleTick, EmptyDoodle } from '../components/Doodles';

const DOW_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export function JournalPage() {
  const {
    today,
    settings,
    categories,
    expenses,
    income,
    todos,
    todoCompletions,
    openQuickAdd,
    setEditingExpense,
    toggleTodoCompletion,
    toggleNoSpendDate,
  } = useBigil();

  const [monthKey, setMonthKey] = useState(() => getMonthKey(today));
  const [selectedDate, setSelectedDate] = useState(today);

  const catMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);

  const calendarCells = useMemo(() => {
    const firstDate = `${monthKey}-01`;
    const firstDowSun0 = getDayOfWeekLocal(firstDate);
    // Shift so Monday = 0
    const leadBlanks = firstDowSun0 === 0 ? 6 : firstDowSun0 - 1;
    const total = getDaysInLocalMonth(monthKey);
    const cells: Array<string | null> = Array(leadBlanks).fill(null);
    const [y, m] = monthKey.split('-').map(Number);
    for (let d = 1; d <= total; d++) {
      cells.push(formatLocalDate(new Date(y, m - 1, d, 12, 0, 0, 0)));
    }
    return cells;
  }, [monthKey]);

  const spendByDate = useMemo(() => {
    const map = new Map<string, number>();
    for (const e of expenses) {
      map.set(e.localDate, (map.get(e.localDate) ?? 0) + e.amountPaise);
    }
    return map;
  }, [expenses]);

  const completedKeySet = useMemo(
    () => new Set(todoCompletions.filter((c) => c.completed).map((c) => `${c.todoId}::${c.localDate}`)),
    [todoCompletions]
  );

  const dayExpenses = useMemo(
    () => expenses.filter((e) => e.localDate === selectedDate),
    [expenses, selectedDate]
  );
  const dayIncome = useMemo(
    () => income.filter((i) => i.localDate === selectedDate),
    [income, selectedDate]
  );
  const dayTodos = useMemo(
    () => todos.filter((t) => isTodoScheduledOnDate(t, selectedDate)),
    [todos, selectedDate]
  );
  const daySpentTotal = sumPaise(dayExpenses.map((e) => e.amountPaise));
  const dayIncomeTotal = sumPaise(dayIncome.map((i) => i.amountPaise));
  const isNoSpend = settings.noSpendDates.includes(selectedDate);

  return (
    <div className="space-y-5">
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-serif-display text-3xl font-semibold tracking-tight">Day journal</h1>
          <p className="text-sm text-[var(--text-muted)]">
            Every date brings its money entries and to-dos together.
          </p>
        </div>

        <div className="inline-flex items-center gap-1 glass-card px-2 py-1.5 rounded-2xl self-start">
          <button
            type="button"
            onClick={() => setMonthKey((m) => shiftMonthKey(m, -1))}
            className="w-9 h-9 rounded-xl flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/5"
            aria-label="Previous month"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="font-serif-display text-base font-semibold px-3 min-w-[140px] text-center">
            {formatMonthHeading(monthKey)}
          </span>
          <button
            type="button"
            onClick={() => setMonthKey((m) => shiftMonthKey(m, 1))}
            className="w-9 h-9 rounded-xl flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/5"
            aria-label="Next month"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Calendar Grid */}
        <section className="lg:col-span-7 glass-card p-4 sm:p-5">
          <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-2">
            {DOW_LABELS.map((d) => (
              <div key={d} className="py-1">{d}</div>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-1.5">
            {calendarCells.map((dateStr, idx) => {
              if (!dateStr) return <div key={`blank-${idx}`} className="aspect-square" />;
              const dayNum = Number(dateStr.slice(8, 10));
              const isSelected = dateStr === selectedDate;
              const isToday = dateStr === today;
              const hasSpend = (spendByDate.get(dateStr) ?? 0) > 0;
              const hasNoSpend = settings.noSpendDates.includes(dateStr);
              const dayScheduled = todos.filter((t) => isTodoScheduledOnDate(t, dateStr));
              const allDone =
                dayScheduled.length > 0 &&
                dayScheduled.every((t) => completedKeySet.has(`${t.id}::${dateStr}`));

              return (
                <button
                  key={dateStr}
                  type="button"
                  onClick={() => setSelectedDate(dateStr)}
                  aria-label={`${dateStr}${hasSpend ? ', has spending' : ''}${allDone ? ', all tasks complete' : ''}`}
                  aria-pressed={isSelected}
                  className={`aspect-square rounded-2xl flex flex-col items-center justify-center gap-1 text-sm font-medium transition-all min-h-[44px] border ${
                    isSelected
                      ? 'bg-[var(--accent)] text-white border-transparent shadow-sm'
                      : isToday
                        ? 'bg-[var(--accent-soft)] text-[var(--accent-text)] border-[var(--accent)]/40'
                        : 'border-transparent hover:bg-black/5 dark:hover:bg-white/5 text-[var(--text)]'
                  }`}
                >
                  <span className="money-num">{dayNum}</span>
                  <span className="flex items-center gap-1 h-1.5">
                    {hasSpend && (
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          isSelected ? 'bg-white' : 'bg-[var(--accent)]'
                        }`}
                      />
                    )}
                    {hasNoSpend && (
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          isSelected ? 'bg-white/80' : 'bg-[var(--positive)]'
                        }`}
                      />
                    )}
                    {dayScheduled.length > 0 && (
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          isSelected
                            ? 'bg-white/90'
                            : allDone
                              ? 'bg-[var(--positive)]'
                              : 'bg-[var(--warning-fill)]'
                        }`}
                      />
                    )}
                  </span>
                </button>
              );
            })}
          </div>
          <div className="flex flex-wrap gap-4 mt-4 pt-3 border-t border-[var(--surface-border)] text-[11px] text-[var(--text-muted)]">
            <span className="inline-flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-[var(--accent)]" /> Spending</span>
            <span className="inline-flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-[var(--positive)]" /> No-spend / all tasks done</span>
            <span className="inline-flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-[var(--warning-fill)]" /> Tasks pending</span>
          </div>
        </section>

        {/* Selected Date Detail */}
        <section className="lg:col-span-5 glass-card p-5 space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="font-serif-display text-2xl font-semibold">
                {formatFriendlyDate(selectedDate, today)}
              </h2>
              <p className="text-xs text-[var(--text-muted)]">{selectedDate}</p>
            </div>
            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={() => openQuickAdd('expense', selectedDate)}
                className="px-3 py-1.5 rounded-xl bg-[var(--accent-soft)] text-[var(--accent-text)] text-xs font-semibold inline-flex items-center gap-1 min-h-[36px]"
              >
                <Plus className="w-3.5 h-3.5" /> Expense
              </button>
              <button
                type="button"
                onClick={() => openQuickAdd('todo', selectedDate)}
                className="px-3 py-1.5 rounded-xl border border-[var(--surface-border)] text-xs font-medium min-h-[36px]"
              >
                + Task
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-2xl bg-[var(--accent-soft)] p-3">
              <span className="text-[11px] font-medium text-[var(--accent-text)]">Spent</span>
              <p className="font-serif-display text-xl font-semibold money-num">
                {formatPaise(daySpentTotal, settings.currency)}
              </p>
            </div>
            <div className="rounded-2xl bg-[var(--positive-soft)] p-3">
              <span className="text-[11px] font-medium text-[var(--positive)]">Income</span>
              <p className="font-serif-display text-xl font-semibold money-num">
                {formatPaise(dayIncomeTotal, settings.currency)}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void toggleNoSpendDate(selectedDate)}
            className={`w-full py-2.5 px-3 rounded-xl border text-xs font-medium flex items-center justify-center gap-1.5 min-h-[40px] ${
              isNoSpend
                ? 'bg-[var(--positive-soft)] border-[var(--positive)]/40 text-[var(--positive)]'
                : 'border-[var(--surface-border)] text-[var(--text-muted)]'
            }`}
          >
            <Leaf className="w-3.5 h-3.5" />
            <span>{isNoSpend ? 'Marked as no-spend day' : 'Mark as no-spend day'}</span>
          </button>

          {dayExpenses.length === 0 && dayIncome.length === 0 && dayTodos.length === 0 ? (
            <div className="py-6 text-center">
              <EmptyDoodle variant="journal" />
              <p className="text-sm text-[var(--text-muted)] mt-2">
                A blank page in your daybook.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {dayExpenses.length > 0 && (
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-2">
                    Expenses
                  </h3>
                  <ul className="divide-y divide-[var(--surface-border)]">
                    {dayExpenses.map((e) => {
                      const cat = catMap.get(e.categoryId);
                      return (
                        <li key={e.id}>
                          <button
                            type="button"
                            onClick={() => setEditingExpense(e)}
                            className="w-full py-2 flex items-center justify-between gap-2 text-left min-h-[44px]"
                          >
                            <span className="flex items-center gap-2 min-w-0">
                              <CategoryIcon name={cat?.icon ?? 'tag'} className="w-4 h-4 shrink-0" color={cat?.color} />
                              <span className="text-sm truncate">{e.itemName || cat?.name || 'Expense'}</span>
                            </span>
                            <span className="text-sm font-semibold money-num shrink-0">
                              {formatPaise(e.amountPaise, settings.currency)}
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}

              {dayTodos.length > 0 && (
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-2">
                    To-dos
                  </h3>
                  <ul className="space-y-1.5">
                    {dayTodos.map((t) => {
                      const done = completedKeySet.has(`${t.id}::${selectedDate}`);
                      return (
                        <li key={t.id}>
                          <button
                            type="button"
                            onClick={() => void toggleTodoCompletion(t.id, selectedDate)}
                            className="w-full flex items-center gap-2.5 text-left py-1.5 min-h-[40px]"
                          >
                            <DoodleTick checked={done} />
                            <span className={`text-sm ${done ? 'line-through text-[var(--text-muted)]' : ''}`}>
                              {t.title}
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

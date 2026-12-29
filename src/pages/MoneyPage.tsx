import { Suspense, lazy, useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Filter,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { useBigil } from '../context/BigilContext';
import {
  formatFriendlyDate,
  formatMonthHeading,
  formatShortDay,
  formatWeekdayShort,
  getDateRange,
  getMonthBounds,
  getMonthKey,
  getPreviousMonthKey,
  getWeekStartLocal,
  shiftLocalDate,
  shiftMonthKey,
} from '../lib/dates';
import { computeBudgetStatus, formatPaise, paiseToInputString, parseAmountToPaise, sumPaise } from '../lib/money';
import { CategoryIcon } from '../components/CategoryIcon';
import { EmptyDoodle } from '../components/Doodles';
import { DnaInlineLoader } from '../components/DnaInlineLoader';
import { SmsReviewPanel } from '../components/SmsReviewPanel';
import type { CategorySlice, DailyPoint, TrendPoint } from '../components/MoneyCharts';

const MoneyCharts = lazy(() => import('../components/MoneyCharts'));
const FinanceOrb3D = lazy(() => import('../components/three/FinanceOrb3D'));

type PeriodMode = 'day' | 'week' | 'month';
type MoneyTab = 'overview' | 'budgets' | 'history';

export function MoneyPage() {
  const {
    today,
    settings,
    categories,
    expenses,
    income,
    budgets,
    tips,
    openQuickAdd,
    setEditingExpense,
    deleteIncome,
    upsertBudget,
    pushToast,
  } = useBigil();

  const [period, setPeriod] = useState<PeriodMode>('month');
  const [anchorDate, setAnchorDate] = useState(today);
  const [tab, setTab] = useState<MoneyTab>('overview');

  // History filters
  const [search, setSearch] = useState('');
  const [filterCategory, setFilterCategory] = useState('');
  const [filterMethod, setFilterMethod] = useState('');
  const [filterNeedWant, setFilterNeedWant] = useState('');
  const [filterDate, setFilterDate] = useState('');
  const [minAmountStr, setMinAmountStr] = useState('');
  const [maxAmountStr, setMaxAmountStr] = useState('');
  const [showFilters, setShowFilters] = useState(false);

  // Budget inline editor
  const [editingBudgetCat, setEditingBudgetCat] = useState<string | null>(null);
  const [budgetInput, setBudgetInput] = useState('');

  const catMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);
  const expenseCategories = useMemo(
    () => categories.filter((c) => !c.archived && (c.kind === 'expense' || c.kind === 'both')),
    [categories]
  );

  // Compute current period bounds & label
  const { start, end, label, prevStart, prevEnd } = useMemo(() => {
    if (period === 'day') {
      const prev = shiftLocalDate(anchorDate, -1);
      return {
        start: anchorDate,
        end: anchorDate,
        label: formatFriendlyDate(anchorDate, today),
        prevStart: prev,
        prevEnd: prev,
      };
    }
    if (period === 'week') {
      const ws = getWeekStartLocal(anchorDate);
      const we = shiftLocalDate(ws, 6);
      const ps = shiftLocalDate(ws, -7);
      const pe = shiftLocalDate(ws, -1);
      return {
        start: ws,
        end: we,
        label: `${formatShortDay(ws)} – ${formatShortDay(we)}`,
        prevStart: ps,
        prevEnd: pe,
      };
    }
    const mk = getMonthKey(anchorDate);
    const bounds = getMonthBounds(mk);
    const pmk = getPreviousMonthKey(mk);
    const pBounds = getMonthBounds(pmk);
    return {
      start: bounds.start,
      end: bounds.end,
      label: formatMonthHeading(mk),
      prevStart: pBounds.start,
      prevEnd: pBounds.end,
    };
  }, [period, anchorDate, today]);

  const stepPeriod = (dir: -1 | 1) => {
    if (period === 'day') setAnchorDate((d) => shiftLocalDate(d, dir));
    else if (period === 'week') setAnchorDate((d) => shiftLocalDate(d, dir * 7));
    else setAnchorDate((d) => `${shiftMonthKey(getMonthKey(d), dir)}-01`);
  };

  const periodExpenses = useMemo(
    () => expenses.filter((e) => e.localDate >= start && e.localDate <= end),
    [expenses, start, end]
  );
  const prevPeriodExpenses = useMemo(
    () => expenses.filter((e) => e.localDate >= prevStart && e.localDate <= prevEnd),
    [expenses, prevStart, prevEnd]
  );
  const periodIncome = useMemo(
    () => income.filter((i) => i.localDate >= start && i.localDate <= end),
    [income, start, end]
  );

  const totalSpent = useMemo(() => sumPaise(periodExpenses.map((e) => e.amountPaise)), [periodExpenses]);
  const totalIncome = useMemo(() => sumPaise(periodIncome.map((i) => i.amountPaise)), [periodIncome]);
  const netSaved = totalIncome - totalSpent;
  const needPaise = useMemo(
    () => sumPaise(periodExpenses.filter((e) => e.needOrWant === 'need').map((e) => e.amountPaise)),
    [periodExpenses]
  );
  const wantPaise = useMemo(
    () => sumPaise(periodExpenses.filter((e) => e.needOrWant === 'want').map((e) => e.amountPaise)),
    [periodExpenses]
  );

  // Charts data
  const dailyData: DailyPoint[] = useMemo(() => {
    const dates = period === 'month' ? getDateRange(start, end) : period === 'week' ? getDateRange(start, end) : [start];
    const map = new Map<string, number>();
    for (const e of periodExpenses) map.set(e.localDate, (map.get(e.localDate) ?? 0) + e.amountPaise);
    return dates.map((d) => ({
      date: d,
      label: period === 'week' ? formatWeekdayShort(d) : String(Number(d.slice(8, 10))),
      spent: map.get(d) ?? 0,
    }));
  }, [period, start, end, periodExpenses]);

  const categorySlices: CategorySlice[] = useMemo(() => {
    const map = new Map<string, number>();
    for (const e of periodExpenses) map.set(e.categoryId, (map.get(e.categoryId) ?? 0) + e.amountPaise);
    return Array.from(map.entries())
      .map(([id, value]) => ({
        id,
        name: catMap.get(id)?.name ?? 'Other',
        value,
        color: catMap.get(id)?.color ?? '#6B6961',
      }))
      .sort((a, b) => b.value - a.value);
  }, [periodExpenses, catMap]);

  const hasPreviousComparison = prevPeriodExpenses.length >= 3;
  const trendData: TrendPoint[] = useMemo(() => {
    if (period === 'month') {
      // Split month into 4 weekly buckets for clear editorial line chart
      const curBuckets = [0, 0, 0, 0];
      const prevBuckets = [0, 0, 0, 0];
      for (const e of periodExpenses) {
        const day = Number(e.localDate.slice(8, 10));
        curBuckets[Math.min(3, Math.floor((day - 1) / 7))] += e.amountPaise;
      }
      for (const e of prevPeriodExpenses) {
        const day = Number(e.localDate.slice(8, 10));
        prevBuckets[Math.min(3, Math.floor((day - 1) / 7))] += e.amountPaise;
      }
      return ['Wk 1', 'Wk 2', 'Wk 3', 'Wk 4'].map((lbl, idx) => ({
        label: lbl,
        current: curBuckets[idx],
        previous: hasPreviousComparison ? prevBuckets[idx] : undefined,
      }));
    }
    const prevDates = getDateRange(prevStart, prevEnd);
    const prevMap = new Map<string, number>();
    for (const e of prevPeriodExpenses) prevMap.set(e.localDate, (prevMap.get(e.localDate) ?? 0) + e.amountPaise);
    return dailyData.map((d, idx) => ({
      label: d.label,
      current: d.spent,
      previous: hasPreviousComparison && prevDates[idx] ? prevMap.get(prevDates[idx]) ?? 0 : undefined,
    }));
  }, [period, periodExpenses, prevPeriodExpenses, dailyData, prevStart, prevEnd, hasPreviousComparison]);

  const drillIntoHistory = (patch: { date?: string; category?: string; needWant?: 'need' | 'want' }) => {
    setFilterDate(patch.date ?? '');
    setFilterCategory(patch.category ?? '');
    setFilterNeedWant(patch.needWant ?? '');
    setTab('history');
  };

  // Filtered History grouped by day
  const filteredHistory = useMemo(() => {
    const q = search.trim().toLowerCase();
    const minP = minAmountStr ? parseAmountToPaise(minAmountStr) : null;
    const maxP = maxAmountStr ? parseAmountToPaise(maxAmountStr) : null;

    const list = expenses.filter((e) => {
      if (filterDate && e.localDate !== filterDate) return false;
      if (!filterDate && (e.localDate < start || e.localDate > end)) return false;
      if (filterCategory && e.categoryId !== filterCategory) return false;
      if (filterMethod && e.paymentMethod !== filterMethod) return false;
      if (filterNeedWant && e.needOrWant !== filterNeedWant) return false;
      if (minP !== null && e.amountPaise < minP) return false;
      if (maxP !== null && e.amountPaise > maxP) return false;
      if (q) {
        const catName = catMap.get(e.categoryId)?.name.toLowerCase() ?? '';
        const hay = `${e.itemName} ${e.note} ${catName} ${e.paymentMethod}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const groups = new Map<string, typeof list>();
    for (const e of list) {
      const arr = groups.get(e.localDate) ?? [];
      arr.push(e);
      groups.set(e.localDate, arr);
    }
    return Array.from(groups.entries()).sort((a, b) => b[0].localeCompare(a[0]));
  }, [expenses, start, end, search, filterCategory, filterMethod, filterNeedWant, filterDate, minAmountStr, maxAmountStr, catMap]);

  const activeMonthKey = getMonthKey(anchorDate);
  const overallMonthBudget =
    budgets.find((b) => b.month === activeMonthKey && b.categoryId === '__overall__')?.limitPaise ??
    settings.monthlyBudgetPaise;

  const activeMonthSpentByCat = useMemo(() => {
    const b = getMonthBounds(activeMonthKey);
    const map = new Map<string, number>();
    for (const e of expenses) {
      if (e.localDate >= b.start && e.localDate <= b.end) {
        map.set(e.categoryId, (map.get(e.categoryId) ?? 0) + e.amountPaise);
      }
    }
    return map;
  }, [expenses, activeMonthKey]);

  const saveBudgetInline = async (catId: string) => {
    const paise = parseAmountToPaise(budgetInput);
    if (paise === null || paise <= 0) {
      pushToast({ message: 'Enter a valid budget amount above zero.', tone: 'warning' });
      return;
    }
    await upsertBudget(activeMonthKey, catId, paise);
    setEditingBudgetCat(null);
    pushToast({ message: 'Budget saved.', tone: 'positive' });
  };

  const hasActiveFilters = Boolean(search || filterCategory || filterMethod || filterNeedWant || filterDate || minAmountStr || maxAmountStr);

  return (
    <div className="space-y-5">
      {/* Header + Period Switcher */}
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <h1 className="font-serif-display text-3xl font-semibold tracking-tight">Money</h1>
          <p className="text-sm text-[var(--text-muted)]">Income, spending, budgets, and insights.</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex p-1 rounded-2xl bg-black/5 dark:bg-white/5 border border-[var(--surface-border)]">
            {(['day', 'week', 'month'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setPeriod(m)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold capitalize min-h-[36px] transition-colors ${
                  period === m ? 'bg-[var(--surface-solid)] text-[var(--text)] shadow-sm' : 'text-[var(--text-muted)]'
                }`}
              >
                {m}
              </button>
            ))}
          </div>

          <div className="inline-flex items-center gap-1 glass-card px-1.5 py-1 rounded-2xl">
            <button
              type="button"
              onClick={() => stepPeriod(-1)}
              className="w-9 h-9 rounded-xl flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/5"
              aria-label="Previous period"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="text-xs font-semibold px-2 min-w-[110px] text-center">{label}</span>
            <button
              type="button"
              onClick={() => stepPeriod(1)}
              className="w-9 h-9 rounded-xl flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/5"
              aria-label="Next period"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Income / Spent / Saved editorial summary strip */}
      <section className="grid grid-cols-1 sm:grid-cols-4 gap-3.5 items-stretch">
        <div className="glass-card p-5">
          <span className="text-xs uppercase tracking-[0.12em] text-[var(--positive)] font-medium">Income</span>
          <p className="font-serif-display text-2xl sm:text-3xl font-semibold money-num mt-1">
            {formatPaise(totalIncome, settings.currency)}
          </p>
          <button
            type="button"
            onClick={() => openQuickAdd('income')}
            className="btn-apple-glass mt-2.5 px-3 py-1.5 rounded-full text-xs font-medium text-[var(--positive)] inline-flex items-center gap-1"
          >
            <Plus className="w-3.5 h-3.5" /> Add income
          </button>
        </div>

        <div className="glass-card p-5">
          <span className="text-xs uppercase tracking-[0.12em] text-[var(--accent-text)] font-medium">Spent</span>
          <p className="font-serif-display text-2xl sm:text-3xl font-semibold money-num mt-1">
            {formatPaise(totalSpent, settings.currency)}
          </p>
          <button
            type="button"
            onClick={() => openQuickAdd('expense')}
            className="btn-apple-subtle mt-2.5 px-3 py-1.5 rounded-full text-xs font-medium inline-flex items-center gap-1"
          >
            <Plus className="w-3.5 h-3.5" /> Add expense
          </button>
        </div>

        <div className="glass-card p-5">
          <span className="text-xs uppercase tracking-[0.12em] text-[var(--text-muted)] font-medium">Saved</span>
          <p
            className={`font-serif-display text-2xl sm:text-3xl font-semibold money-num mt-1 ${
              netSaved >= 0 ? 'text-[var(--positive)]' : 'text-[var(--warning)]'
            }`}
          >
            {formatPaise(netSaved, settings.currency, { signed: true })}
          </p>
          <p className="text-xs text-[var(--text-muted)] mt-2.5">
            {periodExpenses.length} expense {periodExpenses.length === 1 ? 'entry' : 'entries'}
          </p>
        </div>

        <div className="glass-card p-4 flex flex-col items-center justify-center text-center">
          <Suspense fallback={<div className="w-20 h-20 flex items-center justify-center"><DnaInlineLoader size="sm" /></div>}>
            <FinanceOrb3D
              savingsRatio={totalIncome > 0 ? netSaved / totalIncome : 0.15}
              className="w-20 h-20"
            />
          </Suspense>
          <span className="text-[11px] font-medium text-[var(--text-muted)]">
            {totalIncome > 0 ? `${Math.round((netSaved / totalIncome) * 100)}% savings rate` : 'Balance core'}
          </span>
        </div>
      </section>

      {/* Sub-navigation Tabs */}
      <div className="flex items-center gap-2 border-b border-[var(--surface-border)] pb-1">
        {(
          [
            { id: 'overview', label: 'Charts & tips' },
            { id: 'budgets', label: 'Budgets' },
            { id: 'history', label: 'History' },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`px-4 py-2.5 text-sm font-medium rounded-t-xl border-b-2 transition-colors min-h-[44px] ${
              tab === t.id
                ? 'border-[var(--accent)] text-[var(--accent-text)]'
                : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text)]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Overview Tab: Charts + Spending Tips + Smart SMS Tracker */}
      {tab === 'overview' && (
        <div className="space-y-5">
          <SmsReviewPanel />

          <Suspense fallback={<div className="glass-card p-12 flex justify-center"><DnaInlineLoader size="md" label="Loading charts…" /></div>}>
            <MoneyCharts
              daily={dailyData}
              categorySlices={categorySlices}
              trend={trendData}
              needPaise={needPaise}
              wantPaise={wantPaise}
              currency={settings.currency}
              hasPreviousComparison={hasPreviousComparison}
              onSelectDate={(d) => drillIntoHistory({ date: d })}
              onSelectCategory={(c) => drillIntoHistory({ category: c })}
              onSelectNeedWant={(nw) => drillIntoHistory({ needWant: nw })}
            />
          </Suspense>

          {tips.length > 0 && (
            <section className="space-y-3">
              <h2 className="font-serif-display text-2xl font-semibold">Spending tips</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {tips.map((tip) => (
                  <article key={tip.id} className="glass-card p-5 flex items-start gap-3">
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                        tip.tone === 'positive'
                          ? 'bg-[var(--positive-soft)] text-[var(--positive)]'
                          : tip.tone === 'caution'
                            ? 'bg-[var(--warning-soft)] text-[var(--warning)]'
                            : 'bg-[var(--accent-soft)] text-[var(--accent-text)]'
                      }`}
                    >
                      <Sparkles className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-semibold text-sm">{tip.title}</h3>
                        <span className="text-[11px] font-semibold money-num px-2 py-0.5 rounded-full bg-black/5 dark:bg-white/5">
                          {tip.metricLabel}: {tip.metricValue}
                        </span>
                      </div>
                      <p className="text-sm text-[var(--text-muted)] mt-1 leading-relaxed">{tip.body}</p>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {/* Budgets Tab */}
      {tab === 'budgets' && (
        <div className="space-y-4">
          {/* Overall Monthly Budget */}
          <div className="glass-card p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-serif-display text-xl font-semibold">
                  Monthly budget · {formatMonthHeading(activeMonthKey)}
                </h2>
                <p className="text-xs text-[var(--text-muted)] mt-0.5">
                  Gentle reminders trigger at 80% and 100%.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setEditingBudgetCat('__overall__');
                  setBudgetInput(paiseToInputString(overallMonthBudget));
                }}
                className="px-3 py-1.5 rounded-xl border border-[var(--surface-border)] text-xs font-medium min-h-[38px]"
              >
                Edit
              </button>
            </div>

            {editingBudgetCat === '__overall__' ? (
              <div className="flex gap-2 mt-3">
                <input
                  type="text"
                  inputMode="decimal"
                  value={budgetInput}
                  onChange={(e) => {
                    if (/^\d*(\.\d{0,2})?$/.test(e.target.value)) setBudgetInput(e.target.value);
                  }}
                  placeholder="Monthly limit"
                  className="flex-1 min-h-[44px] px-3 rounded-xl border border-[var(--surface-border)] bg-[var(--bg-elevated)] text-sm money-num"
                />
                <button
                  type="button"
                  onClick={() => void saveBudgetInline('__overall__')}
                  className="px-4 min-h-[44px] rounded-xl bg-[var(--accent)] text-white text-sm font-semibold"
                >
                  Save
                </button>
              </div>
            ) : (
              (() => {
                const spent = sumPaise(Array.from(activeMonthSpentByCat.values()));
                const st = computeBudgetStatus(spent, overallMonthBudget);
                return (
                  <div className="mt-4 space-y-2">
                    <div className="flex items-baseline justify-between text-sm money-num">
                      <span className="font-semibold">{formatPaise(spent, settings.currency)} spent</span>
                      <span className="text-[var(--text-muted)]">
                        of {formatPaise(overallMonthBudget, settings.currency)} ({st.pct}%)
                      </span>
                    </div>
                    <div className="h-2.5 rounded-full bg-black/8 dark:bg-white/10 overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{
                          width: `${Math.min(100, st.pct)}%`,
                          backgroundColor:
                            st.level === 'over'
                              ? 'var(--danger)'
                              : st.level === 'warning'
                                ? 'var(--warning-fill)'
                                : 'var(--positive-fill)',
                        }}
                      />
                    </div>
                    {st.level === 'warning' && (
                      <p className="text-xs text-[var(--warning)] font-medium">
                        You&apos;ve reached {st.pct}% of this month&apos;s budget.
                      </p>
                    )}
                    {st.level === 'over' && (
                      <p className="text-xs text-[var(--danger)] font-medium">
                        Over by {formatPaise(Math.abs(st.remainingPaise), settings.currency)}. Take it easy the rest of the month.
                      </p>
                    )}
                  </div>
                );
              })()
            )}
          </div>

          {/* Per-category budgets */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {expenseCategories.map((cat) => {
              const row = budgets.find((b) => b.month === activeMonthKey && b.categoryId === cat.id);
              const spent = activeMonthSpentByCat.get(cat.id) ?? 0;
              const limit = row?.limitPaise ?? 0;
              const st = computeBudgetStatus(spent, limit);

              return (
                <div key={cat.id} className="glass-card p-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span
                        className="w-8 h-8 rounded-xl flex items-center justify-center"
                        style={{ backgroundColor: `${cat.color}20` }}
                      >
                        <CategoryIcon name={cat.icon} className="w-4 h-4" color={cat.color} />
                      </span>
                      <div>
                        <p className="text-sm font-semibold">{cat.name}</p>
                        <p className="text-xs text-[var(--text-muted)] money-num">
                          {formatPaise(spent, settings.currency)}
                          {limit > 0 ? ` / ${formatPaise(limit, settings.currency)}` : ' spent'}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingBudgetCat(cat.id);
                        setBudgetInput(paiseToInputString(limit));
                      }}
                      className="text-xs font-medium text-[var(--accent-text)] px-2.5 py-1.5 min-h-[36px]"
                    >
                      {limit > 0 ? 'Edit' : 'Set limit'}
                    </button>
                  </div>

                  {editingBudgetCat === cat.id ? (
                    <div className="flex gap-2">
                      <input
                        type="text"
                        inputMode="decimal"
                        value={budgetInput}
                        onChange={(e) => {
                          if (/^\d*(\.\d{0,2})?$/.test(e.target.value)) setBudgetInput(e.target.value);
                        }}
                        placeholder="Limit amount"
                        className="flex-1 min-h-[40px] px-3 rounded-xl border border-[var(--surface-border)] bg-[var(--bg-elevated)] text-sm money-num"
                      />
                      <button
                        type="button"
                        onClick={() => void saveBudgetInline(cat.id)}
                        className="px-3 min-h-[40px] rounded-xl bg-[var(--accent)] text-white text-xs font-semibold"
                      >
                        Save
                      </button>
                    </div>
                  ) : limit > 0 ? (
                    <div>
                      <div className="h-2 rounded-full bg-black/8 dark:bg-white/10 overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all"
                          style={{
                            width: `${Math.min(100, st.pct)}%`,
                            backgroundColor:
                              st.level === 'over'
                                ? 'var(--danger)'
                                : st.level === 'warning'
                                  ? 'var(--warning-fill)'
                                  : cat.color,
                          }}
                        />
                      </div>
                      {st.level === 'warning' && (
                        <p className="text-[11px] text-[var(--warning)] mt-1">Approaching limit ({st.pct}%).</p>
                      )}
                      {st.level === 'over' && (
                        <p className="text-[11px] text-[var(--danger)] mt-1">Over limit ({st.pct}%).</p>
                      )}
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* History Tab */}
      {tab === 'history' && (
        <div className="space-y-4">
          {/* Search & filter bar */}
          <div className="glass-card p-4 space-y-3">
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search items, notes, categories…"
                  className="w-full min-h-[44px] pl-9 pr-3 rounded-xl border border-[var(--surface-border)] bg-[var(--bg-elevated)] text-sm outline-none focus:border-[var(--accent)]"
                />
              </div>
              <button
                type="button"
                onClick={() => setShowFilters((s) => !s)}
                className={`min-h-[44px] px-3.5 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 ${
                  hasActiveFilters
                    ? 'bg-[var(--accent-soft)] border-[var(--accent)] text-[var(--accent-text)]'
                    : 'border-[var(--surface-border)] text-[var(--text-muted)]'
                }`}
              >
                <Filter className="w-4 h-4" />
                <span>Filters</span>
              </button>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={() => {
                    setSearch('');
                    setFilterCategory('');
                    setFilterMethod('');
                    setFilterNeedWant('');
                    setFilterDate('');
                    setMinAmountStr('');
                    setMaxAmountStr('');
                  }}
                  className="min-h-[44px] px-3 rounded-xl text-xs text-[var(--text-muted)] inline-flex items-center gap-1"
                  aria-label="Clear filters"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {showFilters && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1">
                <select
                  value={filterCategory}
                  onChange={(e) => setFilterCategory(e.target.value)}
                  aria-label="Filter by category"
                  className="min-h-[40px] px-2.5 rounded-xl border border-[var(--surface-border)] bg-[var(--bg-elevated)] text-xs"
                >
                  <option value="">All categories</option>
                  {expenseCategories.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
                <select
                  value={filterMethod}
                  onChange={(e) => setFilterMethod(e.target.value)}
                  aria-label="Filter by payment method"
                  className="min-h-[40px] px-2.5 rounded-xl border border-[var(--surface-border)] bg-[var(--bg-elevated)] text-xs"
                >
                  <option value="">All methods</option>
                  <option value="upi">UPI</option>
                  <option value="cash">Cash</option>
                  <option value="card">Card</option>
                  <option value="bank">Bank</option>
                </select>
                <select
                  value={filterNeedWant}
                  onChange={(e) => setFilterNeedWant(e.target.value)}
                  aria-label="Filter by need or want"
                  className="min-h-[40px] px-2.5 rounded-xl border border-[var(--surface-border)] bg-[var(--bg-elevated)] text-xs"
                >
                  <option value="">Need &amp; want</option>
                  <option value="need">Need only</option>
                  <option value="want">Want only</option>
                </select>
                <input
                  type="date"
                  value={filterDate}
                  onChange={(e) => setFilterDate(e.target.value)}
                  aria-label="Filter exact date"
                  className="min-h-[40px] px-2.5 rounded-xl border border-[var(--surface-border)] bg-[var(--bg-elevated)] text-xs"
                />
                <input
                  type="text"
                  inputMode="decimal"
                  value={minAmountStr}
                  onChange={(e) => setMinAmountStr(e.target.value)}
                  placeholder="Min amount"
                  className="min-h-[40px] px-2.5 rounded-xl border border-[var(--surface-border)] bg-[var(--bg-elevated)] text-xs money-num"
                />
                <input
                  type="text"
                  inputMode="decimal"
                  value={maxAmountStr}
                  onChange={(e) => setMaxAmountStr(e.target.value)}
                  placeholder="Max amount"
                  className="min-h-[40px] px-2.5 rounded-xl border border-[var(--surface-border)] bg-[var(--bg-elevated)] text-xs money-num"
                />
              </div>
            )}
          </div>

          {/* Grouped expense entries */}
          {filteredHistory.length === 0 ? (
            <div className="glass-card p-10 text-center">
              <EmptyDoodle variant={hasActiveFilters ? 'search' : 'money'} />
              <p className="text-sm text-[var(--text-muted)] mt-2">
                {hasActiveFilters ? 'No entries match these filters.' : 'No expenses recorded in this period.'}
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {filteredHistory.map(([dateStr, items]) => {
                const dayTotal = sumPaise(items.map((x) => x.amountPaise));
                return (
                  <section key={dateStr} className="glass-card p-4">
                    <div className="flex items-baseline justify-between pb-2 mb-2 border-b border-[var(--surface-border)]">
                      <h3 className="font-serif-display text-base font-semibold">
                        {formatFriendlyDate(dateStr, today)}
                      </h3>
                      <span className="text-xs font-semibold money-num text-[var(--text-muted)]">
                        {formatPaise(dayTotal, settings.currency)}
                      </span>
                    </div>
                    <ul className="divide-y divide-[var(--surface-border)]">
                      {items.map((e) => {
                        const cat = catMap.get(e.categoryId);
                        return (
                          <li key={e.id}>
                            <button
                              type="button"
                              onClick={() => setEditingExpense(e)}
                              className="w-full py-2.5 flex items-center justify-between gap-3 text-left min-h-[52px]"
                            >
                              <div className="flex items-center gap-3 min-w-0">
                                <span
                                  className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                                  style={{ backgroundColor: `${cat?.color ?? '#6B6961'}20` }}
                                >
                                  <CategoryIcon name={cat?.icon ?? 'tag'} className="w-4 h-4" color={cat?.color ?? '#6B6961'} />
                                </span>
                                <div className="min-w-0">
                                  <p className="text-sm font-medium truncate">{e.itemName || cat?.name || 'Expense'}</p>
                                  <p className="text-xs text-[var(--text-muted)] truncate">
                                    {cat?.name ?? 'Other'} · {e.paymentMethod.toUpperCase()} · {e.needOrWant}
                                    {e.note ? ` · ${e.note}` : ''}
                                  </p>
                                </div>
                              </div>
                              <span className="font-serif-display font-semibold money-num shrink-0">
                                {formatPaise(e.amountPaise, settings.currency)}
                              </span>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </section>
                );
              })}
            </div>
          )}

          {/* Income entries in this period */}
          {periodIncome.length > 0 && (
            <section className="glass-card p-4">
              <h3 className="font-serif-display text-base font-semibold pb-2 mb-2 border-b border-[var(--surface-border)] text-[var(--positive)]">
                Income in this period
              </h3>
              <ul className="divide-y divide-[var(--surface-border)]">
                {periodIncome.map((inc) => {
                  const cat = catMap.get(inc.categoryId);
                  return (
                    <li key={inc.id} className="py-2.5 flex items-center justify-between gap-3">
                      <div>
                        <p className="text-sm font-medium">{inc.source || cat?.name || 'Income'}</p>
                        <p className="text-xs text-[var(--text-muted)]">
                          {formatFriendlyDate(inc.localDate, today)} · {inc.paymentMethod.toUpperCase()}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-serif-display font-semibold money-num text-[var(--positive)]">
                          +{formatPaise(inc.amountPaise, settings.currency)}
                        </span>
                        <button
                          type="button"
                          onClick={() => void deleteIncome(inc.id)}
                          className="p-2 rounded-lg text-[var(--text-muted)] hover:text-[var(--danger)]"
                          aria-label="Delete income"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}
        </div>
      )}
    </div>
  );
}

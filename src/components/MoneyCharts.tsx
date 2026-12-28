import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatPaise } from '../lib/money';

export interface DailyPoint {
  date: string;
  label: string;
  spent: number; // paise
}

export interface CategorySlice {
  id: string;
  name: string;
  value: number; // paise
  color: string;
}

export interface TrendPoint {
  label: string;
  current: number;
  previous?: number;
}

interface ChartProps {
  daily: DailyPoint[];
  categorySlices: CategorySlice[];
  trend: TrendPoint[];
  needPaise: number;
  wantPaise: number;
  currency: string;
  hasPreviousComparison: boolean;
  onSelectDate?: (dateStr: string) => void;
  onSelectCategory?: (categoryId: string) => void;
  onSelectNeedWant?: (nw: 'need' | 'want') => void;
}

export default function MoneyCharts({
  daily,
  categorySlices,
  trend,
  needPaise,
  wantPaise,
  currency,
  hasPreviousComparison,
  onSelectDate,
  onSelectCategory,
  onSelectNeedWant,
}: ChartProps) {
  const totalSpent = needPaise + wantPaise;
  const needPct = totalSpent > 0 ? Math.round((needPaise / totalSpent) * 100) : 0;
  const wantPct = totalSpent > 0 ? 100 - needPct : 0;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      {/* Daily Spending Bars */}
      <div className="glass-card p-5">
        <div className="flex items-baseline justify-between mb-3">
          <h3 className="font-serif-display text-lg font-semibold">Daily spending</h3>
          <span className="text-xs text-[var(--text-muted)]">Tap a bar to filter</span>
        </div>
        <div className="h-52 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={daily} margin={{ top: 4, right: 4, left: -16, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--surface-border)" vertical={false} />
              <XAxis dataKey="label" tick={{ fill: 'var(--text-muted)', fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis
                tickFormatter={(v: number) => formatPaise(v, currency, { compact: true })}
                tick={{ fill: 'var(--text-muted)', fontSize: 11 }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                cursor={{ fill: 'var(--accent-soft)' }}
                formatter={(v) => [formatPaise(Number(v ?? 0), currency), 'Spent']}
                contentStyle={{
                  background: 'var(--surface-solid)',
                  border: '1px solid var(--surface-border-strong)',
                  borderRadius: '12px',
                  fontSize: '12px',
                }}
              />
              <Bar
                dataKey="spent"
                fill="var(--accent)"
                radius={[6, 6, 0, 0]}
                onClick={(d) => {
                  const date = (d as unknown as { payload?: DailyPoint })?.payload?.date;
                  if (date && onSelectDate) onSelectDate(date);
                }}
                style={{ cursor: 'pointer' }}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
        <p className="sr-only">
          Daily spending chart showing {daily.length} days with total {formatPaise(totalSpent, currency)}.
        </p>
      </div>

      {/* Category Donut */}
      <div className="glass-card p-5">
        <div className="flex items-baseline justify-between mb-3">
          <h3 className="font-serif-display text-lg font-semibold">By category</h3>
          <span className="text-xs text-[var(--text-muted)]">Tap a slice to filter</span>
        </div>
        {categorySlices.length === 0 ? (
          <p className="text-sm text-[var(--text-muted)] py-16 text-center">No spending in this period yet.</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
            <div className="h-48 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={categorySlices}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={48}
                    outerRadius={76}
                    paddingAngle={2}
                    onClick={(d) => {
                      const id = (d as unknown as { id?: string })?.id;
                      if (id && onSelectCategory) onSelectCategory(id);
                    }}
                    style={{ cursor: 'pointer' }}
                  >
                    {categorySlices.map((s) => (
                      <Cell key={s.id} fill={s.color} stroke="transparent" />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(v) => formatPaise(Number(v ?? 0), currency)}
                    contentStyle={{
                      background: 'var(--surface-solid)',
                      border: '1px solid var(--surface-border-strong)',
                      borderRadius: '12px',
                      fontSize: '12px',
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <ul className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
              {categorySlices.map((s) => (
                <li key={s.id}>
                  <button
                    type="button"
                    onClick={() => onSelectCategory?.(s.id)}
                    className="w-full flex items-center justify-between gap-2 text-xs py-1.5 px-2 rounded-lg hover:bg-black/5 dark:hover:bg-white/5 transition-colors text-left"
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: s.color }} />
                      <span className="truncate font-medium">{s.name}</span>
                    </span>
                    <span className="money-num text-[var(--text-muted)] shrink-0">
                      {formatPaise(s.value, currency)}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
        <p className="sr-only">
          Category breakdown:{' '}
          {categorySlices.map((s) => `${s.name} ${formatPaise(s.value, currency)}`).join(', ')}.
        </p>
      </div>

      {/* Need vs Want Bar */}
      <div className="glass-card p-5">
        <h3 className="font-serif-display text-lg font-semibold mb-1">Need vs want</h3>
        <p className="text-xs text-[var(--text-muted)] mb-4">Tap either share to inspect those entries.</p>
        <div className="h-9 rounded-2xl overflow-hidden flex bg-black/5 dark:bg-white/5 border border-[var(--surface-border)]">
          {totalSpent > 0 ? (
            <>
              <button
                type="button"
                onClick={() => onSelectNeedWant?.('need')}
                style={{ width: `${needPct}%` }}
                className="bg-[var(--positive-fill)] hover:opacity-90 transition-all text-white text-xs font-semibold flex items-center justify-center min-w-[2px]"
                aria-label={`Needs ${needPct} percent`}
              >
                {needPct >= 18 ? `${needPct}%` : ''}
              </button>
              <button
                type="button"
                onClick={() => onSelectNeedWant?.('want')}
                style={{ width: `${wantPct}%` }}
                className="bg-[var(--accent)] hover:opacity-90 transition-all text-white text-xs font-semibold flex items-center justify-center min-w-[2px]"
                aria-label={`Wants ${wantPct} percent`}
              >
                {wantPct >= 18 ? `${wantPct}%` : ''}
              </button>
            </>
          ) : (
            <div className="w-full h-full flex items-center justify-center text-xs text-[var(--text-muted)]">
              No entries yet
            </div>
          )}
        </div>
        <div className="grid grid-cols-2 gap-3 mt-4">
          <button
            type="button"
            onClick={() => onSelectNeedWant?.('need')}
            className="text-left p-3 rounded-xl border border-[var(--surface-border)] hover:border-[var(--positive)]/40 transition-colors"
          >
            <span className="text-xs text-[var(--positive)] font-medium">Needs · {needPct}%</span>
            <p className="font-serif-display text-xl font-semibold money-num mt-0.5">
              {formatPaise(needPaise, currency)}
            </p>
          </button>
          <button
            type="button"
            onClick={() => onSelectNeedWant?.('want')}
            className="text-left p-3 rounded-xl border border-[var(--surface-border)] hover:border-[var(--accent)]/40 transition-colors"
          >
            <span className="text-xs text-[var(--accent-text)] font-medium">Wants · {wantPct}%</span>
            <p className="font-serif-display text-xl font-semibold money-num mt-0.5">
              {formatPaise(wantPaise, currency)}
            </p>
          </button>
        </div>
      </div>

      {/* Weekly / Monthly Trend & Previous Period Comparison */}
      <div className="glass-card p-5">
        <div className="flex items-baseline justify-between mb-3">
          <h3 className="font-serif-display text-lg font-semibold">Spending trend</h3>
          <span className="text-xs text-[var(--text-muted)]">
            {hasPreviousComparison ? 'vs previous period' : 'Current period'}
          </span>
        </div>
        <div className="h-48 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={trend} margin={{ top: 4, right: 8, left: -16, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--surface-border)" vertical={false} />
              <XAxis dataKey="label" tick={{ fill: 'var(--text-muted)', fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis
                tickFormatter={(v: number) => formatPaise(v, currency, { compact: true })}
                tick={{ fill: 'var(--text-muted)', fontSize: 11 }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                formatter={(v, name) => [
                  formatPaise(Number(v ?? 0), currency),
                  name === 'previous' ? 'Previous' : 'Current',
                ]}
                contentStyle={{
                  background: 'var(--surface-solid)',
                  border: '1px solid var(--surface-border-strong)',
                  borderRadius: '12px',
                  fontSize: '12px',
                }}
              />
              <Line type="monotone" dataKey="current" stroke="var(--accent)" strokeWidth={2.5} dot={{ r: 3 }} />
              {hasPreviousComparison && (
                <Line
                  type="monotone"
                  dataKey="previous"
                  stroke="var(--text-muted)"
                  strokeWidth={1.8}
                  strokeDasharray="4 4"
                  dot={false}
                />
              )}
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}

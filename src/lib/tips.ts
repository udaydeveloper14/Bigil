import type { Budget, Category, Expense, SpendingTip } from '../types';
import { getMonthBounds, getMonthKey, getPreviousMonthKey, parseLocalDate } from './dates';
import { formatPaise, percentOf, sumPaise } from './money';

/**
 * Deterministic on-device spending tips engine (zero AI calls).
 * Every tip cites the exact numbers behind it, stays friendly/never shaming,
 * and avoids premature comparisons until there is enough history.
 */
export function generateSpendingTips(params: {
  expenses: Expense[];
  categories: Category[];
  budgets: Budget[];
  defaultMonthlyBudgetPaise: number;
  currency: string;
  today: string;
}): SpendingTip[] {
  const { expenses, categories, budgets, defaultMonthlyBudgetPaise, currency, today } = params;
  const tips: SpendingTip[] = [];

  if (expenses.length === 0) {
    return tips;
  }

  const monthKey = getMonthKey(today);
  const { start, end, totalDays } = getMonthBounds(monthKey);
  const dayOfMonth = parseLocalDate(today).getDate();
  const daysLeft = Math.max(1, totalDays - dayOfMonth + 1);

  const prevMonthKey = getPreviousMonthKey(monthKey);
  const prevBounds = getMonthBounds(prevMonthKey);

  const thisMonthExpenses = expenses.filter((e) => e.localDate >= start && e.localDate <= end);
  const prevMonthExpenses = expenses.filter(
    (e) => e.localDate >= prevBounds.start && e.localDate <= prevBounds.end
  );

  const spentThisMonth = sumPaise(thisMonthExpenses.map((e) => e.amountPaise));
  const overallBudgetRow = budgets.find(
    (b) => b.month === monthKey && b.categoryId === '__overall__'
  );
  const monthlyBudget = overallBudgetRow?.limitPaise ?? defaultMonthlyBudgetPaise;

  // 1. Pace vs monthly budget (needs at least 3 days of month elapsed and a positive budget)
  if (monthlyBudget > 0 && dayOfMonth >= 3 && spentThisMonth > 0) {
    const expectedByNow = Math.round((monthlyBudget * dayOfMonth) / totalDays);
    const remaining = monthlyBudget - spentThisMonth;

    if (spentThisMonth > monthlyBudget) {
      tips.push({
        id: 'budget-over',
        tone: 'caution',
        title: 'Monthly budget reached',
        body: `You've spent ${formatPaise(spentThisMonth, currency)} against ${formatPaise(monthlyBudget, currency)}. Keeping non-essentials light for the remaining ${daysLeft} ${daysLeft === 1 ? 'day' : 'days'} will help reset smoothly.`,
        metricLabel: 'Over by',
        metricValue: formatPaise(spentThisMonth - monthlyBudget, currency),
      });
    } else if (spentThisMonth > expectedByNow * 1.15) {
      const safeDaily = Math.max(0, Math.floor(remaining / daysLeft));
      tips.push({
        id: 'pace-ahead',
        tone: 'caution',
        title: 'Running slightly ahead of pace',
        body: `Day ${dayOfMonth} of ${totalDays}: spent ${formatPaise(spentThisMonth, currency)} vs expected pace ${formatPaise(expectedByNow, currency)}. Aiming around ${formatPaise(safeDaily, currency)}/day keeps you inside your ${formatPaise(monthlyBudget, currency)} budget.`,
        metricLabel: 'Safe daily',
        metricValue: formatPaise(safeDaily, currency),
      });
    } else if (spentThisMonth < expectedByNow * 0.78 && dayOfMonth >= 7) {
      const room = expectedByNow - spentThisMonth;
      tips.push({
        id: 'pace-calm',
        tone: 'positive',
        title: 'Comfortable room in your budget',
        body: `You're ${formatPaise(room, currency)} below your usual pace (${formatPaise(spentThisMonth, currency)} of ${formatPaise(monthlyBudget, currency)}). Consider tucking the difference into savings rather than spending to fill the budget.`,
        metricLabel: 'Savings room',
        metricValue: formatPaise(room, currency),
      });
    }
  }

  // 2. Category well above previous month average (requires >= 5 previous month entries for meaningful comparison)
  const hasPrevHistory = prevMonthExpenses.length >= 5;
  if (hasPrevHistory) {
    const thisByCat = new Map<string, number>();
    const prevByCat = new Map<string, number>();
    for (const e of thisMonthExpenses) {
      thisByCat.set(e.categoryId, (thisByCat.get(e.categoryId) ?? 0) + e.amountPaise);
    }
    for (const e of prevMonthExpenses) {
      prevByCat.set(e.categoryId, (prevByCat.get(e.categoryId) ?? 0) + e.amountPaise);
    }

    let highestSpike: { catName: string; cur: number; prev: number; pct: number } | null = null;
    for (const [catId, cur] of thisByCat.entries()) {
      const prev = prevByCat.get(catId) ?? 0;
      if (prev < 50000) continue; // ignore tiny < ₹500 baselines
      const pct = Math.round(((cur - prev) / prev) * 100);
      if (pct >= 25 && (!highestSpike || pct > highestSpike.pct)) {
        const catName = categories.find((c) => c.id === catId)?.name ?? 'This category';
        highestSpike = { catName, cur, prev, pct };
      }
    }

    if (highestSpike) {
      tips.push({
        id: 'cat-spike',
        tone: 'caution',
        title: `${highestSpike.catName} is up ${highestSpike.pct}%`,
        body: `You've spent ${formatPaise(highestSpike.cur, currency)} on ${highestSpike.catName} so far this month compared with ${formatPaise(highestSpike.prev, currency)} last month. Trimming a couple of optional items here helps quickly.`,
        metricLabel: 'vs last month',
        metricValue: `+${highestSpike.pct}%`,
      });
    }

    // 3. Rising "want" share vs last month
    const curWant = sumPaise(
      thisMonthExpenses.filter((e) => e.needOrWant === 'want').map((e) => e.amountPaise)
    );
    const prevWant = sumPaise(
      prevMonthExpenses.filter((e) => e.needOrWant === 'want').map((e) => e.amountPaise)
    );
    const prevTotal = sumPaise(prevMonthExpenses.map((e) => e.amountPaise));
    if (spentThisMonth > 0 && prevTotal > 0) {
      const curWantPct = percentOf(curWant, spentThisMonth);
      const prevWantPct = percentOf(prevWant, prevTotal);
      if (curWantPct - prevWantPct >= 10) {
        tips.push({
          id: 'want-rising',
          tone: 'info',
          title: 'Want share is nudging up',
          body: `Wants make up ${curWantPct}% (${formatPaise(curWant, currency)}) of spending this month, up from ${prevWantPct}% last month.`,
          metricLabel: 'Want share',
          metricValue: `${curWantPct}%`,
        });
      }
    }
  }

  // 4. Category budget headroom (suggest saving difference, never encourage extra spending)
  const catBudgets = budgets.filter((b) => b.month === monthKey && b.categoryId !== '__overall__');
  for (const b of catBudgets) {
    const spent = sumPaise(
      thisMonthExpenses.filter((e) => e.categoryId === b.categoryId).map((e) => e.amountPaise)
    );
    const catName = categories.find((c) => c.id === b.categoryId)?.name ?? 'Category';
    const pct = percentOf(spent, b.limitPaise);
    if (pct >= 100) {
      tips.push({
        id: `cat-over-${b.categoryId}`,
        tone: 'caution',
        title: `${catName} passed its budget`,
        body: `Spent ${formatPaise(spent, currency)} of your ${formatPaise(b.limitPaise, currency)} ${catName} limit (${pct}%).`,
        metricLabel: 'Used',
        metricValue: `${pct}%`,
      });
    } else if (dayOfMonth >= 20 && pct > 0 && pct <= 60) {
      const diff = b.limitPaise - spent;
      tips.push({
        id: `cat-room-${b.categoryId}`,
        tone: 'positive',
        title: `${catName} has room to save`,
        body: `You've used ${formatPaise(spent, currency)} of ${formatPaise(b.limitPaise, currency)} (${pct}%). Setting aside the unused ${formatPaise(diff, currency)} adds nicely to savings.`,
        metricLabel: 'Unspent',
        metricValue: formatPaise(diff, currency),
      });
    }
  }

  // Fallback gentle insight when user has entries but not enough history for comparisons
  if (tips.length === 0) {
    const wantPaise = sumPaise(
      thisMonthExpenses.filter((e) => e.needOrWant === 'want').map((e) => e.amountPaise)
    );
    if (spentThisMonth > 0) {
      const wantPct = percentOf(wantPaise, spentThisMonth);
      tips.push({
        id: 'early-snapshot',
        tone: 'info',
        title: 'Building your spending baseline',
        body: `So far this month: ${formatPaise(spentThisMonth, currency)} logged across ${thisMonthExpenses.length} ${thisMonthExpenses.length === 1 ? 'entry' : 'entries'} (${wantPct}% wants). Period comparisons appear once you have more history.`,
        metricLabel: 'Logged',
        metricValue: `${thisMonthExpenses.length} entries`,
      });
    }
  }

  return tips.slice(0, 4);
}

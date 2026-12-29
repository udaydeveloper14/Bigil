import type {
  Budget,
  Category,
  Expense,
  Income,
  RecurringItem,
  SpendingTip,
  TodoCompletion,
  TodoItem,
  UserSettings,
} from '../types';
import { getMonthBounds, getMonthKey, getPreviousMonthKey, parseLocalDate } from './dates';
import { formatPaise, percentOf, sumPaise } from './money';
import { isTodoScheduledOnDate } from './recurrence';
import type { StreakSummary } from './streaks';

export interface LedgerSnapshot {
  contextText: string;
  monthSpentPaise: number;
  monthIncomePaise: number;
  netSavedPaise: number;
  savingsRatePct: number;
  safeDailyPaise: number;
  budgetPaise: number;
  topCategoryName: string;
  topCategoryPaise: number;
  wantPct: number;
}

export function buildLedgerSnapshot(params: {
  today: string;
  settings: UserSettings;
  categories: Category[];
  expenses: Expense[];
  income: Income[];
  budgets: Budget[];
  recurring: RecurringItem[];
  todos: TodoItem[];
  todoCompletions: TodoCompletion[];
  streaks: StreakSummary;
  tips: SpendingTip[];
}): LedgerSnapshot {
  const {
    today,
    settings,
    categories,
    expenses,
    income,
    budgets,
    recurring,
    todos,
    todoCompletions,
    streaks,
    tips,
  } = params;

  const cur = settings.currency;
  const fmt = (p: number) => formatPaise(p, cur);
  const catMap = new Map(categories.map((c) => [c.id, c.name]));

  const monthKey = getMonthKey(today);
  const prevMonthKey = getPreviousMonthKey(monthKey);
  const bounds = getMonthBounds(monthKey);
  const prevBounds = getMonthBounds(prevMonthKey);
  const dayOfMonth = parseLocalDate(today).getDate();
  const daysLeft = Math.max(1, bounds.totalDays - dayOfMonth + 1);

  const todayExps = expenses.filter((e) => e.localDate === today);
  const spentToday = sumPaise(todayExps.map((e) => e.amountPaise));

  const monthExps = expenses.filter((e) => e.localDate >= bounds.start && e.localDate <= bounds.end);
  const prevMonthExps = expenses.filter((e) => e.localDate >= prevBounds.start && e.localDate <= prevBounds.end);
  const monthInc = income.filter((i) => i.localDate >= bounds.start && i.localDate <= bounds.end);

  const monthSpentPaise = sumPaise(monthExps.map((e) => e.amountPaise));
  const prevMonthSpentPaise = sumPaise(prevMonthExps.map((e) => e.amountPaise));
  const monthIncomePaise = sumPaise(monthInc.map((i) => i.amountPaise));
  const netSavedPaise = monthIncomePaise - monthSpentPaise;
  const savingsRatePct = monthIncomePaise > 0 ? Math.round((netSavedPaise / monthIncomePaise) * 100) : 0;

  const budgetPaise =
    budgets.find((b) => b.month === monthKey && b.categoryId === '__overall__')?.limitPaise ??
    settings.monthlyBudgetPaise;
  const remainingBudget = budgetPaise > 0 ? budgetPaise - monthSpentPaise : 0;
  const safeDailyPaise = budgetPaise > 0 ? Math.max(0, Math.floor(remainingBudget / daysLeft)) : 0;

  // Category totals
  const catTotals = new Map<string, number>();
  const prevCatTotals = new Map<string, number>();
  for (const e of monthExps) catTotals.set(e.categoryId, (catTotals.get(e.categoryId) ?? 0) + e.amountPaise);
  for (const e of prevMonthExps) prevCatTotals.set(e.categoryId, (prevCatTotals.get(e.categoryId) ?? 0) + e.amountPaise);

  const sortedCats = Array.from(catTotals.entries())
    .map(([id, paise]) => ({
      id,
      name: catMap.get(id) ?? 'Other',
      paise,
      prev: prevCatTotals.get(id) ?? 0,
      budget: budgets.find((b) => b.month === monthKey && b.categoryId === id)?.limitPaise ?? 0,
    }))
    .sort((a, b) => b.paise - a.paise);

  const wantPaise = sumPaise(monthExps.filter((e) => e.needOrWant === 'want').map((e) => e.amountPaise));
  const needPaise = sumPaise(monthExps.filter((e) => e.needOrWant === 'need').map((e) => e.amountPaise));
  const wantPct = percentOf(wantPaise, monthSpentPaise);

  // Payment method mix
  const pmTotals = new Map<string, number>();
  for (const e of monthExps) pmTotals.set(e.paymentMethod, (pmTotals.get(e.paymentMethod) ?? 0) + e.amountPaise);

  // Tasks summary
  const todayTodos = todos.filter((t) => isTodoScheduledOnDate(t, today));
  const doneToday = new Set(todoCompletions.filter((c) => c.completed && c.localDate === today).map((c) => c.todoId));
  const pendingTodayTitles = todayTodos.filter((t) => !doneToday.has(t.id)).map((t) => t.title);

  // Recent 18 entries for concrete item citations
  const recentLines = expenses.slice(0, 18).map((e) => {
    const label = e.itemName || catMap.get(e.categoryId) || 'Expense';
    return `- ${e.localDate}: ${fmt(e.amountPaise)} | ${catMap.get(e.categoryId) ?? 'Other'} | ${label} | ${e.paymentMethod.toUpperCase()} | ${e.needOrWant}${e.note ? ` (${e.note})` : ''}`;
  });

  const catLines = sortedCats.length
    ? sortedCats.map((c) => {
        const parts = [`- ${c.name}: ${fmt(c.paise)}`];
        if (c.budget > 0) parts.push(`(budget ${fmt(c.budget)}, ${percentOf(c.paise, c.budget)}%)`);
        if (c.prev > 0) parts.push(`[last month: ${fmt(c.prev)}]`);
        return parts.join(' ');
      })
    : ['- No spending recorded this month yet.'];

  const recLines = recurring.length
    ? recurring.map((r) => `- ${r.title}: ${fmt(r.amountPaise)} (${r.kind}, ${r.frequency})`)
    : ['- None configured.'];

  const tipLines = tips.map((t) => `- ${t.title}: ${t.body}`);

  const contextText = [
    `USER PROFILE: ${settings.displayName || 'Friend'}${settings.age ? `, age ${settings.age}` : ''}${settings.primaryGoal ? `, primary goal: ${settings.primaryGoal}` : ''}`,
    `TODAY: ${today} (Day ${dayOfMonth} of ${bounds.totalDays}, ${daysLeft} days left including today)`,
    `CURRENCY: ${cur} (${settings.currencySymbol})`,
    `SUMMARY THIS MONTH (${monthKey}):`,
    `- Spent today: ${fmt(spentToday)} (${todayExps.length} entries)`,
    `- Spent this month: ${fmt(monthSpentPaise)} (${monthExps.length} entries)`,
    `- Spent last month (${prevMonthKey}): ${fmt(prevMonthSpentPaise)} (${prevMonthExps.length} entries)`,
    `- Income this month: ${fmt(monthIncomePaise)} (${monthInc.length} entries)`,
    `- Net saved this month: ${fmt(netSavedPaise)} (${monthIncomePaise > 0 ? `${savingsRatePct}% savings rate` : 'no income logged yet'})`,
    `- Monthly budget: ${budgetPaise > 0 ? fmt(budgetPaise) : 'Not set'}`,
    `- Budget remaining: ${budgetPaise > 0 ? fmt(remainingBudget) : 'N/A'}`,
    `- Safe daily spend for rest of month: ${budgetPaise > 0 ? fmt(safeDailyPaise) : 'N/A'}`,
    `- Need vs Want: Need ${fmt(needPaise)} (${100 - wantPct}%) | Want ${fmt(wantPaise)} (${wantPct}%)`,
    `- Payment methods: ${Array.from(pmTotals.entries()).map(([k, v]) => `${k.toUpperCase()} ${fmt(v)}`).join(', ') || 'None'}`,
    '',
    'CATEGORIES THIS MONTH:',
    ...catLines,
    '',
    'RECURRING ITEMS:',
    ...recLines,
    '',
    'STREAKS & TASKS:',
    `- Logging streak: ${streaks.loggingStreak} days (best ${streaks.bestLoggingStreak}), Freezes: ${streaks.freezesAvailable}/2`,
    `- Task streak: ${streaks.taskStreak} days (best ${streaks.bestTaskStreak})`,
    `- Today's tasks: ${doneToday.size}/${todayTodos.length} done${pendingTodayTitles.length ? ` (Pending: ${pendingTodayTitles.join(', ')})` : ''}`,
    '',
    'ACTIVE ON-DEVICE INSIGHTS:',
    ...(tipLines.length ? tipLines : ['- Not enough data yet for comparisons.']),
    '',
    'RECENT EXPENSES (latest 18):',
    ...(recentLines.length ? recentLines : ['- No expenses logged yet.']),
  ].join('\n');

  return {
    contextText,
    monthSpentPaise,
    monthIncomePaise,
    netSavedPaise,
    savingsRatePct,
    safeDailyPaise,
    budgetPaise,
    topCategoryName: sortedCats[0]?.name ?? 'None',
    topCategoryPaise: sortedCats[0]?.paise ?? 0,
    wantPct,
  };
}

/**
 * Smart offline fallback response when no OpenRouter API key is configured yet
 * or the user is offline — strictly computed from real local ledger data!
 */
export function buildOfflineAdvisorReply(
  question: string,
  snapshot: LedgerSnapshot,
  currency: string
): string {
  const q = question.toLowerCase();
  const fmt = (p: number) => formatPaise(p, currency);

  if (snapshot.monthSpentPaise === 0 && snapshot.monthIncomePaise === 0) {
    return [
      "I checked your Bigil ledger — there aren't any expenses or income entries recorded yet this month.",
      '',
      'Start by logging a couple of real expenses using **Quick add (+)**, or paste your free **OpenRouter API key** in the key panel above so we can chat openly about financial plans and saving habits.',
    ].join('\n');
  }

  if (q.includes('safe') || q.includes('daily') || q.includes('budget') || q.includes('left')) {
    if (snapshot.budgetPaise <= 0) {
      return `You've spent **${fmt(snapshot.monthSpentPaise)}** this month. You haven't set a monthly budget yet — open **Money → Budgets** to set one and I'll calculate your exact safe daily limit.`;
    }
    const left = snapshot.budgetPaise - snapshot.monthSpentPaise;
    return [
      `**Budget Check**`,
      `- Monthly budget: **${fmt(snapshot.budgetPaise)}**`,
      `- Spent so far: **${fmt(snapshot.monthSpentPaise)}**`,
      left >= 0
        ? `- Remaining: **${fmt(left)}** → safe daily limit is **${fmt(snapshot.safeDailyPaise)}/day**`
        : `- Currently over budget by **${fmt(Math.abs(left))}**. Focus on needs only until the month resets.`,
    ].join('\n');
  }

  if (q.includes('want') || q.includes('need') || q.includes('cut') || q.includes('save')) {
    return [
      `**Need vs Want & Savings Breakdown**`,
      `- Wants share: **${snapshot.wantPct}%** of your spending this month`,
      `- Biggest category: **${snapshot.topCategoryName}** (**${fmt(snapshot.topCategoryPaise)}**)`,
      snapshot.monthIncomePaise > 0
        ? `- Net saved so far: **${fmt(snapshot.netSavedPaise)}** (${snapshot.savingsRatePct}% of income)`
        : `- Add your monthly income to unlock your exact savings rate percentage.`,
      '',
      `To free up extra cash quickly, trim optional **want** purchases inside **${snapshot.topCategoryName}** first.`,
    ].join('\n');
  }

  return [
    `**Quick Audit (Local Snapshot)**`,
    `- Spent this month: **${fmt(snapshot.monthSpentPaise)}**`,
    `- Income this month: **${fmt(snapshot.monthIncomePaise)}**`,
    `- Net saved: **${fmt(snapshot.netSavedPaise)}**${snapshot.monthIncomePaise > 0 ? ` (${snapshot.savingsRatePct}%)` : ''}`,
    `- Top category: **${snapshot.topCategoryName}** (**${fmt(snapshot.topCategoryPaise)}**)`,
    `- Want share: **${snapshot.wantPct}%**`,
    snapshot.budgetPaise > 0 ? `- Safe daily spend: **${fmt(snapshot.safeDailyPaise)}/day**` : '',
    '',
    `*(Running on Bigil's local engine. Add your free OpenRouter API key via the Key button above for full conversational Finance Master advice!)*`,
  ]
    .filter(Boolean)
    .join('\n');
}

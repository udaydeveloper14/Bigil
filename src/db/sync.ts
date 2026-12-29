import type {
  AchievementRecord,
  Budget,
  Category,
  Expense,
  Income,
  RecurringItem,
  SyncOutboxItem,
  TodoCompletion,
  TodoItem,
  UserSettings,
} from '../types';
import { localDb } from './localDb';
import { getSupabaseClient } from './supabase';

// Camel <-> Snake mappers for Supabase PostgreSQL tables
export function settingsToRow(s: UserSettings, userId: string) {
  return {
    user_id: userId,
    currency: s.currency,
    currency_symbol: s.currencySymbol,
    monthly_budget_paise: s.monthlyBudgetPaise,
    theme: s.theme,
    default_payment_method: s.defaultPaymentMethod,
    onboarding_completed: s.onboardingCompleted,
    reminder_enabled: s.reminderEnabled,
    reminder_time: s.reminderTime,
    no_spend_dates: s.noSpendDates,
    display_name: s.displayName ?? null,
    age: s.age ?? null,
    primary_goal: s.primaryGoal ?? '',
    avatar_url: s.avatarUrl ?? '',
    updated_at: s.updatedAt,
  };
}

export function rowToSettings(r: Record<string, unknown>): UserSettings {
  return {
    id: String(r.user_id),
    currency: String(r.currency ?? 'INR'),
    currencySymbol: String(r.currency_symbol ?? '₹'),
    monthlyBudgetPaise: Number(r.monthly_budget_paise ?? 0),
    theme: (r.theme as UserSettings['theme']) ?? 'system',
    defaultPaymentMethod: (r.default_payment_method as UserSettings['defaultPaymentMethod']) ?? 'upi',
    onboardingCompleted: Boolean(r.onboarding_completed),
    reminderEnabled: Boolean(r.reminder_enabled),
    reminderTime: String(r.reminder_time ?? '21:00'),
    noSpendDates: Array.isArray(r.no_spend_dates) ? (r.no_spend_dates as string[]) : [],
    displayName: r.display_name ? String(r.display_name) : '',
    age: typeof r.age === 'number' ? r.age : null,
    primaryGoal: (r.primary_goal as UserSettings['primaryGoal']) ?? '',
    avatarUrl: r.avatar_url ? String(r.avatar_url) : '',
    updatedAt: String(r.updated_at ?? new Date().toISOString()),
  };
}

export function categoryToRow(c: Category, userId: string) {
  return {
    id: c.id,
    user_id: userId,
    name: c.name,
    icon: c.icon,
    color: c.color,
    kind: c.kind,
    sort_order: c.sortOrder,
    is_default: c.isDefault,
    archived: c.archived,
    updated_at: c.updatedAt,
  };
}

export function rowToCategory(r: Record<string, unknown>): Category {
  return {
    id: String(r.id),
    name: String(r.name),
    icon: String(r.icon),
    color: String(r.color),
    kind: r.kind as Category['kind'],
    sortOrder: Number(r.sort_order ?? 0),
    isDefault: Boolean(r.is_default),
    archived: Boolean(r.archived),
    updatedAt: String(r.updated_at),
  };
}

export function expenseToRow(e: Expense, userId: string) {
  return {
    id: e.id,
    user_id: userId,
    amount_paise: e.amountPaise,
    category_id: e.categoryId,
    item_name: e.itemName,
    note: e.note,
    payment_method: e.paymentMethod,
    need_or_want: e.needOrWant,
    local_date: e.localDate,
    local_time: e.localTime,
    occurred_at: e.occurredAt,
    recurring_id: e.recurringId ?? null,
    created_at: e.createdAt,
    updated_at: e.updatedAt,
  };
}

export function rowToExpense(r: Record<string, unknown>): Expense {
  return {
    id: String(r.id),
    amountPaise: Number(r.amount_paise),
    categoryId: String(r.category_id),
    itemName: String(r.item_name ?? ''),
    note: String(r.note ?? ''),
    paymentMethod: r.payment_method as Expense['paymentMethod'],
    needOrWant: r.need_or_want as Expense['needOrWant'],
    localDate: String(r.local_date),
    localTime: String(r.local_time ?? '12:00'),
    occurredAt: String(r.occurred_at),
    recurringId: r.recurring_id ? String(r.recurring_id) : null,
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
  };
}

export function incomeToRow(i: Income, userId: string) {
  return {
    id: i.id,
    user_id: userId,
    amount_paise: i.amountPaise,
    category_id: i.categoryId,
    source: i.source,
    note: i.note,
    payment_method: i.paymentMethod,
    local_date: i.localDate,
    occurred_at: i.occurredAt,
    created_at: i.createdAt,
    updated_at: i.updatedAt,
  };
}

export function rowToIncome(r: Record<string, unknown>): Income {
  return {
    id: String(r.id),
    amountPaise: Number(r.amount_paise),
    categoryId: String(r.category_id),
    source: String(r.source ?? ''),
    note: String(r.note ?? ''),
    paymentMethod: r.payment_method as Income['paymentMethod'],
    localDate: String(r.local_date),
    occurredAt: String(r.occurred_at),
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
  };
}

export function budgetToRow(b: Budget, userId: string) {
  return {
    id: b.id,
    user_id: userId,
    month: b.month,
    category_id: b.categoryId,
    limit_paise: b.limitPaise,
    updated_at: b.updatedAt,
  };
}

export function rowToBudget(r: Record<string, unknown>): Budget {
  return {
    id: String(r.id),
    month: String(r.month),
    categoryId: String(r.category_id),
    limitPaise: Number(r.limit_paise),
    updatedAt: String(r.updated_at),
  };
}

export function recurringToRow(item: RecurringItem, userId: string) {
  return {
    id: item.id,
    user_id: userId,
    kind: item.kind,
    amount_paise: item.amountPaise,
    category_id: item.categoryId,
    title: item.title,
    note: item.note,
    payment_method: item.paymentMethod,
    need_or_want: item.needOrWant,
    frequency: item.frequency,
    day_of_month: item.dayOfMonth ?? null,
    day_of_week: item.dayOfWeek ?? null,
    start_date: item.startDate,
    last_confirmed_date: item.lastConfirmedDate ?? null,
    last_skipped_date: item.lastSkippedDate ?? null,
    active: item.active,
    updated_at: item.updatedAt,
  };
}

export function rowToRecurring(r: Record<string, unknown>): RecurringItem {
  return {
    id: String(r.id),
    kind: r.kind as RecurringItem['kind'],
    amountPaise: Number(r.amount_paise),
    categoryId: String(r.category_id),
    title: String(r.title),
    note: String(r.note ?? ''),
    paymentMethod: r.payment_method as RecurringItem['paymentMethod'],
    needOrWant: r.need_or_want as RecurringItem['needOrWant'],
    frequency: r.frequency as RecurringItem['frequency'],
    dayOfMonth: r.day_of_month === null ? null : Number(r.day_of_month),
    dayOfWeek: r.day_of_week === null ? null : Number(r.day_of_week),
    startDate: String(r.start_date),
    lastConfirmedDate: r.last_confirmed_date ? String(r.last_confirmed_date) : null,
    lastSkippedDate: r.last_skipped_date ? String(r.last_skipped_date) : null,
    active: Boolean(r.active),
    updatedAt: String(r.updated_at),
  };
}

export function todoToRow(t: TodoItem, userId: string) {
  return {
    id: t.id,
    user_id: userId,
    title: t.title,
    notes: t.notes,
    due_date: t.dueDate,
    due_time: t.dueTime ?? null,
    priority: t.priority,
    category_id: t.categoryId ?? null,
    repeat_rule: t.repeatRule,
    sort_order: t.sortOrder,
    archived: t.archived,
    created_at: t.createdAt,
    updated_at: t.updatedAt,
  };
}

export function rowToTodo(r: Record<string, unknown>): TodoItem {
  return {
    id: String(r.id),
    title: String(r.title),
    notes: String(r.notes ?? ''),
    dueDate: String(r.due_date),
    dueTime: r.due_time ? String(r.due_time) : null,
    priority: r.priority as TodoItem['priority'],
    categoryId: r.category_id ? String(r.category_id) : null,
    repeatRule: (r.repeat_rule as TodoItem['repeatRule']) ?? { type: 'none' },
    sortOrder: Number(r.sort_order ?? 0),
    archived: Boolean(r.archived),
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
  };
}

export function completionToRow(c: TodoCompletion, userId: string) {
  return {
    id: c.id,
    user_id: userId,
    todo_id: c.todoId,
    local_date: c.localDate,
    completed: c.completed,
    completed_at: c.completedAt,
    updated_at: c.updatedAt,
  };
}

export function rowToCompletion(r: Record<string, unknown>): TodoCompletion {
  return {
    id: String(r.id),
    todoId: String(r.todo_id),
    localDate: String(r.local_date),
    completed: Boolean(r.completed),
    completedAt: String(r.completed_at),
    updatedAt: String(r.updated_at),
  };
}

export function achievementToRow(a: AchievementRecord, userId: string) {
  return {
    id: a.id,
    user_id: userId,
    badge_key: a.badgeKey,
    unlocked_at: a.unlockedAt,
    seen: a.seen,
    updated_at: a.updatedAt,
  };
}

export function rowToAchievement(r: Record<string, unknown>): AchievementRecord {
  return {
    id: String(r.id),
    badgeKey: String(r.badge_key),
    unlockedAt: String(r.unlocked_at),
    seen: Boolean(r.seen),
    updatedAt: String(r.updated_at),
  };
}

export async function enqueueOutbox(item: Omit<SyncOutboxItem, 'id' | 'createdAt'>): Promise<void> {
  await localDb.outbox.add({
    ...item,
    createdAt: new Date().toISOString(),
  });
}

/**
 * Flushes queued local mutations to Supabase if authenticated and online.
 */
export async function flushOutbox(userId: string): Promise<{ flushed: number; failed: number }> {
  const supabase = getSupabaseClient();
  if (!supabase || !navigator.onLine) return { flushed: 0, failed: 0 };

  const items = await localDb.outbox.orderBy('id').toArray();
  let flushed = 0;
  let failed = 0;

  for (const item of items) {
    try {
      if (item.op === 'delete') {
        const keyCol = item.table === 'settings' ? 'user_id' : 'id';
        const { error } = await supabase
          .from(item.table)
          .delete()
          .eq(keyCol, item.recordId)
          .eq('user_id', userId);
        if (error) throw error;
      } else if (item.payload) {
        const row = { ...item.payload, user_id: userId };
        const onConflict = item.table === 'settings' ? 'user_id' : 'id';
        let { error } = await supabase.from(item.table).upsert(row, { onConflict });
        // Graceful fallback if optional migration 002 profile columns aren't added on Supabase yet
        if (error && item.table === 'settings') {
          const baseRow = { ...row } as Record<string, unknown>;
          delete baseRow.age;
          delete baseRow.primary_goal;
          delete baseRow.avatar_url;
          const retry = await supabase.from('settings').upsert(baseRow, { onConflict });
          error = retry.error;
        }
        if (error) throw error;
      }
      if (item.id !== undefined) {
        await localDb.outbox.delete(item.id);
      }
      flushed++;
    } catch {
      failed++;
    }
  }
  return { flushed, failed };
}

/**
 * Pulls latest cloud state for the signed-in user and merges with local IndexedDB by updatedAt (LWW).
 * Returns true if the user already has a cloud settings row (existing user), false if brand new.
 */
export async function pullFromCloud(userId: string): Promise<boolean> {
  const supabase = getSupabaseClient();
  if (!supabase || !navigator.onLine) return false;

  const [
    settingsRes,
    catsRes,
    expRes,
    incRes,
    budRes,
    recRes,
    todoRes,
    compRes,
    achRes,
  ] = await Promise.all([
    supabase.from('settings').select('*').eq('user_id', userId).maybeSingle(),
    supabase.from('categories').select('*').eq('user_id', userId),
    supabase.from('expenses').select('*').eq('user_id', userId),
    supabase.from('income').select('*').eq('user_id', userId),
    supabase.from('budgets').select('*').eq('user_id', userId),
    supabase.from('recurring').select('*').eq('user_id', userId),
    supabase.from('todos').select('*').eq('user_id', userId),
    supabase.from('todo_completions').select('*').eq('user_id', userId),
    supabase.from('achievements').select('*').eq('user_id', userId),
  ]);

  if (settingsRes.data) {
    const cloudSettings = rowToSettings(settingsRes.data as Record<string, unknown>);
    const local = await localDb.settings.get('local');
    if (!local || cloudSettings.updatedAt >= local.updatedAt) {
      await localDb.settings.put({ ...cloudSettings, id: 'local' });
    }
  }

  async function mergeTable<T extends { id: string; updatedAt: string }>(
    rows: Record<string, unknown>[] | null,
    mapper: (r: Record<string, unknown>) => T,
    table: { get: (id: string) => Promise<T | undefined>; put: (item: T) => Promise<string> }
  ) {
    if (!rows) return;
    for (const r of rows) {
      const incoming = mapper(r);
      const existing = await table.get(incoming.id);
      if (!existing || incoming.updatedAt >= existing.updatedAt) {
        await table.put(incoming);
      }
    }
  }

  await mergeTable(catsRes.data as Record<string, unknown>[] | null, rowToCategory, localDb.categories);
  await mergeTable(expRes.data as Record<string, unknown>[] | null, rowToExpense, localDb.expenses);
  await mergeTable(incRes.data as Record<string, unknown>[] | null, rowToIncome, localDb.income);
  await mergeTable(budRes.data as Record<string, unknown>[] | null, rowToBudget, localDb.budgets);
  await mergeTable(recRes.data as Record<string, unknown>[] | null, rowToRecurring, localDb.recurring);
  await mergeTable(todoRes.data as Record<string, unknown>[] | null, rowToTodo, localDb.todos);
  await mergeTable(compRes.data as Record<string, unknown>[] | null, rowToCompletion, localDb.todoCompletions);
  await mergeTable(achRes.data as Record<string, unknown>[] | null, rowToAchievement, localDb.achievements);

  return Boolean(settingsRes.data);
}

/**
 * Uploads all existing local records on first cloud sign-in so nothing entered offline is lost.
 */
export async function pushLocalSnapshotToCloud(userId: string): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase || !navigator.onLine) return;

  const [settings, categories, expenses, income, budgets, recurring, todos, completions, achievements] =
    await Promise.all([
      localDb.settings.get('local'),
      localDb.categories.toArray(),
      localDb.expenses.toArray(),
      localDb.income.toArray(),
      localDb.budgets.toArray(),
      localDb.recurring.toArray(),
      localDb.todos.toArray(),
      localDb.todoCompletions.toArray(),
      localDb.achievements.toArray(),
    ]);

  if (settings) {
    const fullRow = settingsToRow(settings, userId);
    const { error } = await supabase.from('settings').upsert(fullRow, { onConflict: 'user_id' });
    if (error) {
      const baseRow = { ...fullRow } as Record<string, unknown>;
      delete baseRow.age;
      delete baseRow.primary_goal;
      delete baseRow.avatar_url;
      await supabase.from('settings').upsert(baseRow, { onConflict: 'user_id' });
    }
  }
  if (categories.length) {
    await supabase.from('categories').upsert(categories.map((c) => categoryToRow(c, userId)), { onConflict: 'id' });
  }
  if (expenses.length) {
    await supabase.from('expenses').upsert(expenses.map((e) => expenseToRow(e, userId)), { onConflict: 'id' });
  }
  if (income.length) {
    await supabase.from('income').upsert(income.map((i) => incomeToRow(i, userId)), { onConflict: 'id' });
  }
  if (budgets.length) {
    await supabase.from('budgets').upsert(budgets.map((b) => budgetToRow(b, userId)), { onConflict: 'id' });
  }
  if (recurring.length) {
    await supabase.from('recurring').upsert(recurring.map((r) => recurringToRow(r, userId)), { onConflict: 'id' });
  }
  if (todos.length) {
    await supabase.from('todos').upsert(todos.map((t) => todoToRow(t, userId)), { onConflict: 'id' });
  }
  if (completions.length) {
    await supabase.from('todo_completions').upsert(completions.map((c) => completionToRow(c, userId)), { onConflict: 'id' });
  }
  if (achievements.length) {
    await supabase.from('achievements').upsert(achievements.map((a) => achievementToRow(a, userId)), { onConflict: 'id' });
  }
}

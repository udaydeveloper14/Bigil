export type ThemeMode = 'light' | 'dark' | 'system';
export type PaymentMethod = 'upi' | 'cash' | 'card' | 'bank';
export type NeedOrWant = 'need' | 'want';
export type CategoryKind = 'expense' | 'income' | 'both';
export type TodoPriority = 'low' | 'medium' | 'high';
export type RecurringFrequency = 'weekly' | 'monthly' | 'yearly';

export interface RepeatRule {
  type: 'none' | 'daily' | 'weekdays' | 'chosen_days' | 'weekly' | 'monthly';
  /** 0 = Sunday ... 6 = Saturday */
  days?: number[];
  /** 1..31 */
  dayOfMonth?: number;
  endDate?: string;
}

export interface UserSettings {
  id: string; // 'local' or user_id
  currency: string;
  currencySymbol: string;
  monthlyBudgetPaise: number;
  theme: ThemeMode;
  defaultPaymentMethod: PaymentMethod;
  onboardingCompleted: boolean;
  reminderEnabled: boolean;
  reminderTime: string; // HH:mm
  noSpendDates: string[]; // YYYY-MM-DD local dates
  displayName?: string;
  age?: number | null;
  primaryGoal?: 'save' | 'budget' | 'debt' | 'track' | '';
  avatarUrl?: string; // 'preset:terracotta' | 'preset:sage' | ... | data:image/jpeg;base64,...
  updatedAt: string;
}

export interface Category {
  id: string;
  name: string;
  icon: string;
  color: string;
  kind: CategoryKind;
  sortOrder: number;
  isDefault: boolean;
  archived: boolean;
  updatedAt: string;
}

export interface Expense {
  id: string;
  amountPaise: number;
  categoryId: string;
  itemName: string;
  note: string;
  paymentMethod: PaymentMethod;
  needOrWant: NeedOrWant;
  /** Local calendar date YYYY-MM-DD */
  localDate: string;
  /** Local time HH:mm */
  localTime: string;
  occurredAt: string;
  recurringId?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Income {
  id: string;
  amountPaise: number;
  categoryId: string;
  source: string;
  note: string;
  paymentMethod: PaymentMethod;
  localDate: string;
  occurredAt: string;
  createdAt: string;
  updatedAt: string;
}

export interface Budget {
  id: string;
  /** YYYY-MM */
  month: string;
  /** '__overall__' for total monthly budget, otherwise category id */
  categoryId: string;
  limitPaise: number;
  updatedAt: string;
}

export interface RecurringItem {
  id: string;
  kind: 'expense' | 'income';
  amountPaise: number;
  categoryId: string;
  title: string;
  note: string;
  paymentMethod: PaymentMethod;
  needOrWant: NeedOrWant;
  frequency: RecurringFrequency;
  dayOfMonth?: number | null;
  dayOfWeek?: number | null;
  startDate: string;
  lastConfirmedDate?: string | null;
  lastSkippedDate?: string | null;
  active: boolean;
  updatedAt: string;
}

export interface TodoItem {
  id: string;
  title: string;
  notes: string;
  dueDate: string; // YYYY-MM-DD
  dueTime?: string | null; // HH:mm
  priority: TodoPriority;
  categoryId?: string | null;
  repeatRule: RepeatRule;
  sortOrder: number;
  archived: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface TodoCompletion {
  id: string;
  todoId: string;
  localDate: string; // YYYY-MM-DD
  completed: boolean;
  completedAt: string;
  updatedAt: string;
}

export interface AchievementRecord {
  id: string;
  badgeKey: string;
  unlockedAt: string;
  seen: boolean;
  updatedAt: string;
}

export interface SyncOutboxItem {
  id?: number;
  table:
    | 'settings'
    | 'categories'
    | 'expenses'
    | 'income'
    | 'budgets'
    | 'recurring'
    | 'todos'
    | 'todo_completions'
    | 'achievements';
  op: 'upsert' | 'delete';
  recordId: string;
  payload?: Record<string, unknown>;
  createdAt: string;
}

export type SyncStatus = 'local' | 'synced' | 'syncing' | 'offline' | 'error';

export interface DerivedBadge {
  key: string;
  title: string;
  description: string;
  tier: 'copper' | 'sage' | 'amber' | 'obsidian';
  icon: 'sparkles' | 'flame' | 'trophy' | 'check-circle' | 'shield' | 'leaf' | 'wallet' | 'calendar';
  unlocked: boolean;
  progress: number; // 0..1
  progressLabel: string;
}

export interface SpendingTip {
  id: string;
  tone: 'positive' | 'caution' | 'info';
  title: string;
  body: string;
  metricLabel: string;
  metricValue: string;
}

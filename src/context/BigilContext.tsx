import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { Capacitor } from '@capacitor/core';
import { App as CapApp } from '@capacitor/app';
import { Browser } from '@capacitor/browser';
import type {
  AchievementRecord,
  Budget,
  Category,
  DerivedBadge,
  Expense,
  Income,
  PaymentMethod,
  RecurringItem,
  SpendingTip,
  SyncStatus,
  ThemeMode,
  TodoCompletion,
  TodoItem,
  UserSettings,
} from '../types';
import { clearAllLocalData, localDb } from '../db/localDb';
import { getSupabaseClient, isSupabaseConfigured } from '../db/supabase';
import {
  achievementToRow,
  budgetToRow,
  categoryToRow,
  completionToRow,
  enqueueOutbox,
  expenseToRow,
  flushOutbox,
  incomeToRow,
  pullFromCloud,
  pushLocalSnapshotToCloud,
  recurringToRow,
  settingsToRow,
  todoToRow,
} from '../db/sync';
import { createDefaultCategories, createDefaultSettings, makeId } from '../lib/defaults';
import { getCurrencyMeta } from '../lib/money';
import { getNowTimeLocal, getTodayLocal } from '../lib/dates';
import { computeStreaks, deriveBadges, type StreakSummary } from '../lib/streaks';
import { generateSpendingTips } from '../lib/tips';
import { getPendingRecurringDueDate } from '../lib/recurrence';
import type { BigilExportPayload } from '../lib/export';

export interface ToastItem {
  id: string;
  message: string;
  tone?: 'neutral' | 'positive' | 'warning';
  actionLabel?: string;
  onAction?: () => void;
}

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

interface BigilContextValue {
  ready: boolean;
  today: string;
  settings: UserSettings;
  categories: Category[];
  expenses: Expense[];
  income: Income[];
  budgets: Budget[];
  recurring: RecurringItem[];
  todos: TodoItem[];
  todoCompletions: TodoCompletion[];
  achievementRecords: AchievementRecord[];
  badges: DerivedBadge[];
  streaks: StreakSummary;
  tips: SpendingTip[];
  pendingRecurring: Array<{ item: RecurringItem; dueDate: string }>;
  unseenBadge: DerivedBadge | null;

  // Auth & sync
  user: User | null;
  supabaseReady: boolean;
  syncStatus: SyncStatus;
  isOnline: boolean;
  pendingOutboxCount: number;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
  syncNow: () => Promise<void>;

  // PWA install
  canInstall: boolean;
  isInstalled: boolean;
  promptInstall: () => Promise<boolean>;

  // UI state
  quickAddOpen: boolean;
  quickAddInitialTab: 'expense' | 'income' | 'todo';
  quickAddDate: string;
  openQuickAdd: (tab?: 'expense' | 'income' | 'todo', date?: string) => void;
  closeQuickAdd: () => void;
  editingExpense: Expense | null;
  setEditingExpense: (e: Expense | null) => void;
  coinDropSignal: number;
  toasts: ToastItem[];
  pushToast: (toast: Omit<ToastItem, 'id'>) => void;
  dismissToast: (id: string) => void;

  // Mutations
  updateSettings: (patch: Partial<UserSettings>) => Promise<void>;
  setTheme: (theme: ThemeMode) => Promise<void>;
  toggleNoSpendDate: (dateStr: string) => Promise<void>;
  addExpense: (input: Omit<Expense, 'id' | 'createdAt' | 'updatedAt' | 'occurredAt'>) => Promise<Expense>;
  updateExpense: (expense: Expense) => Promise<void>;
  deleteExpense: (id: string) => Promise<void>;
  addIncome: (input: Omit<Income, 'id' | 'createdAt' | 'updatedAt' | 'occurredAt'>) => Promise<Income>;
  updateIncome: (inc: Income) => Promise<void>;
  deleteIncome: (id: string) => Promise<void>;
  upsertCategory: (cat: Category) => Promise<void>;
  deleteCategory: (id: string) => Promise<void>;
  upsertBudget: (month: string, categoryId: string, limitPaise: number) => Promise<void>;
  deleteBudget: (id: string) => Promise<void>;
  upsertRecurring: (item: RecurringItem) => Promise<void>;
  deleteRecurring: (id: string) => Promise<void>;
  confirmRecurring: (item: RecurringItem, dueDate: string) => Promise<void>;
  skipRecurring: (item: RecurringItem, dueDate: string) => Promise<void>;
  addTodo: (input: Omit<TodoItem, 'id' | 'createdAt' | 'updatedAt' | 'sortOrder' | 'archived'>) => Promise<TodoItem>;
  updateTodo: (todo: TodoItem) => Promise<void>;
  deleteTodo: (id: string) => Promise<void>;
  toggleTodoCompletion: (todoId: string, localDate: string) => Promise<boolean>;
  reorderTodos: (orderedIds: string[]) => Promise<void>;
  carryOverTodo: (todoId: string, targetDate: string) => Promise<void>;
  markBadgeSeen: (badgeKey: string) => Promise<void>;
  getExportPayload: () => BigilExportPayload;
  deleteAllUserData: () => Promise<void>;
}

const ACTIVE_OWNER_KEY = 'bigil_active_user_id';
const ADVISOR_CHAT_KEY = 'bigil_advisor_chat_v1';
const SMS_PENDING_KEY = 'bigil_sms_pending_v1';
const SMS_HANDLED_KEY = 'bigil_sms_handled_hashes_v1';

function clearSessionLocalCaches() {
  if (typeof localStorage === 'undefined') return;
  localStorage.removeItem(ACTIVE_OWNER_KEY);
  localStorage.removeItem(ADVISOR_CHAT_KEY);
  localStorage.removeItem(SMS_PENDING_KEY);
  localStorage.removeItem(SMS_HANDLED_KEY);
}

const BigilContext = createContext<BigilContextValue | null>(null);

export function BigilProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [today, setToday] = useState(() => getTodayLocal());
  const [settings, setSettings] = useState<UserSettings>(() => createDefaultSettings());
  const [categories, setCategories] = useState<Category[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [income, setIncome] = useState<Income[]>([]);
  const [budgets, setBudgets] = useState<Budget[]>([]);
  const [recurring, setRecurring] = useState<RecurringItem[]>([]);
  const [todos, setTodos] = useState<TodoItem[]>([]);
  const [todoCompletions, setTodoCompletions] = useState<TodoCompletion[]>([]);
  const [achievementRecords, setAchievementRecords] = useState<AchievementRecord[]>([]);
  const [pendingOutboxCount, setPendingOutboxCount] = useState(0);

  const [user, setUser] = useState<User | null>(null);
  const [isOnline, setIsOnline] = useState(() => (typeof navigator !== 'undefined' ? navigator.onLine : true));
  const [syncStatus, setSyncStatus] = useState<SyncStatus>(isSupabaseConfigured ? 'offline' : 'local');

  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [quickAddInitialTab, setQuickAddInitialTab] = useState<'expense' | 'income' | 'todo'>('expense');
  const [quickAddDate, setQuickAddDate] = useState(() => getTodayLocal());
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [coinDropSignal, setCoinDropSignal] = useState(0);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const deferredInstallRef = useRef<BeforeInstallPromptEvent | null>(null);
  const [canInstall, setCanInstall] = useState(false);
  const [isInstalled, setIsInstalled] = useState(() => {
    if (typeof window === 'undefined') return false;
    return window.matchMedia('(display-mode: standalone)').matches || (navigator as unknown as { standalone?: boolean }).standalone === true;
  });

  const userRef = useRef<User | null>(null);
  userRef.current = user;

  const pushToast = useCallback((toast: Omit<ToastItem, 'id'>) => {
    const id = makeId('toast');
    setToasts((prev) => [...prev.slice(-2), { ...toast, id }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 5200);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const reloadFromLocalDb = useCallback(async () => {
    let s = await localDb.settings.get('local');
    let cats = await localDb.categories.orderBy('sortOrder').toArray();
    if (!s) {
      s = createDefaultSettings();
      await localDb.settings.put(s);
    }
    if (cats.length === 0) {
      cats = createDefaultCategories();
      await localDb.categories.bulkPut(cats);
    }
    const [exps, incs, buds, recs, tds, comps, achs, outboxCount] = await Promise.all([
      localDb.expenses.toArray(),
      localDb.income.toArray(),
      localDb.budgets.toArray(),
      localDb.recurring.toArray(),
      localDb.todos.toArray(),
      localDb.todoCompletions.toArray(),
      localDb.achievements.toArray(),
      localDb.outbox.count(),
    ]);
    exps.sort((a, b) => (b.localDate + b.localTime).localeCompare(a.localDate + a.localTime));
    incs.sort((a, b) => b.localDate.localeCompare(a.localDate));
    tds.sort((a, b) => a.sortOrder - b.sortOrder);

    setSettings(s);
    setCategories(cats);
    setExpenses(exps);
    setIncome(incs);
    setBudgets(buds);
    setRecurring(recs);
    setTodos(tds);
    setTodoCompletions(comps);
    setAchievementRecords(achs);
    setPendingOutboxCount(outboxCount);
  }, []);

  // Initial load
  useEffect(() => {
    let active = true;
    (async () => {
      await reloadFromLocalDb();
      if (active) setReady(true);
    })();
    return () => {
      active = false;
    };
  }, [reloadFromLocalDb]);

  // Roll local date forward smoothly after midnight
  useEffect(() => {
    const id = setInterval(() => {
      const next = getTodayLocal();
      setToday((prev) => (prev === next ? prev : next));
    }, 30_000);
    return () => clearInterval(id);
  }, []);

  // Apply theme to <html>
  useEffect(() => {
    const root = document.documentElement;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      const resolved = settings.theme === 'system' ? (mq.matches ? 'dark' : 'light') : settings.theme;
      root.classList.toggle('dark', resolved === 'dark');
    };
    apply();
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, [settings.theme]);

  // PWA install prompt listeners
  useEffect(() => {
    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      deferredInstallRef.current = e as BeforeInstallPromptEvent;
      setCanInstall(true);
    };
    const onInstalled = () => {
      setIsInstalled(true);
      setCanInstall(false);
      deferredInstallRef.current = null;
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  const promptInstall = useCallback(async () => {
    const ev = deferredInstallRef.current;
    if (!ev) return false;
    await ev.prompt();
    const res = await ev.userChoice;
    if (res.outcome === 'accepted') {
      setCanInstall(false);
      deferredInstallRef.current = null;
      return true;
    }
    return false;
  }, []);

  const syncNow = useCallback(async () => {
    if (!isSupabaseConfigured) {
      setSyncStatus('local');
      return;
    }
    const uid = userRef.current?.id;
    if (!uid) {
      setSyncStatus('local');
      return;
    }
    if (!navigator.onLine) {
      setSyncStatus('offline');
      return;
    }
    setSyncStatus('syncing');
    try {
      await flushOutbox(uid);
      await pullFromCloud(uid);
      await reloadFromLocalDb();
      setSyncStatus('synced');
    } catch {
      setSyncStatus('error');
    }
  }, [reloadFromLocalDb]);

  // Online / offline status listeners
  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      if (userRef.current && isSupabaseConfigured) {
        void syncNow();
      }
    };
    const handleOffline = () => {
      setIsOnline(false);
      if (isSupabaseConfigured) setSyncStatus('offline');
    };
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [syncNow]);

  // Supabase auth session listener — strict per-account isolation
  useEffect(() => {
    const supabase = getSupabaseClient();
    if (!supabase) return;

    const hydrateForUser = async (signedInUser: User) => {
      const uid = signedInUser.id;
      const previousOwner = typeof localStorage !== 'undefined' ? localStorage.getItem(ACTIVE_OWNER_KEY) : null;
      setSyncStatus('syncing');

      try {
        if (previousOwner && previousOwner !== uid) {
          // Different account signed in on the same device: wipe previous account's local data FIRST!
          await clearAllLocalData();
          localStorage.removeItem(ADVISOR_CHAT_KEY);
          localStorage.removeItem(SMS_PENDING_KEY);
          localStorage.removeItem(SMS_HANDLED_KEY);
        }

        // Pull cloud state FIRST so existing users get their own exact profile & ledger
        const hasCloudSettings = await pullFromCloud(uid);

        if (previousOwner === null && !hasCloudSettings) {
          // Only push local entries when a true brand-new account signs in from offline guest mode
          await pushLocalSnapshotToCloud(uid);
        } else if (previousOwner === uid) {
          await flushOutbox(uid);
        }

        if (typeof localStorage !== 'undefined') {
          localStorage.setItem(ACTIVE_OWNER_KEY, uid);
        }

        await reloadFromLocalDb();
        setSyncStatus(navigator.onLine ? 'synced' : 'offline');
      } catch {
        setSyncStatus(navigator.onLine ? 'error' : 'offline');
      }
    };

    supabase.auth.getSession().then(({ data }) => {
      const sessionUser = data.session?.user ?? null;
      setUser(sessionUser);
      if (sessionUser) {
        void hydrateForUser(sessionUser);
      } else {
        setSyncStatus('local');
      }
    });

    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      const sessionUser = session?.user ?? null;
      setUser(sessionUser);
      if (sessionUser && (event === 'SIGNED_IN' || event === 'USER_UPDATED')) {
        void hydrateForUser(sessionUser);
      } else if (event === 'SIGNED_OUT') {
        setSyncStatus('local');
      }
    });

    // Native Capacitor Android deep-link handler for Google OAuth callback
    let removeAppListener: (() => void) | undefined;
    if (Capacitor.isNativePlatform()) {
      void CapApp.addListener('appUrlOpen', async ({ url }) => {
        if (!url.startsWith('com.bigil.daybook://auth/callback')) return;
        try {
          const parsed = new URL(url);
          const code = parsed.searchParams.get('code');
          if (code) {
            await supabase.auth.exchangeCodeForSession(code);
          } else if (parsed.hash) {
            const hashParams = new URLSearchParams(parsed.hash.replace(/^#/, ''));
            const access_token = hashParams.get('access_token');
            const refresh_token = hashParams.get('refresh_token');
            if (access_token && refresh_token) {
              await supabase.auth.setSession({ access_token, refresh_token });
            }
          }
          await Browser.close();
        } catch {
          pushToast({ message: 'Could not finish Google sign-in. Please try again.', tone: 'warning' });
        }
      }).then((handle) => {
        removeAppListener = () => void handle.remove();
      });
    }

    return () => {
      sub.subscription.unsubscribe();
      removeAppListener?.();
    };
  }, [reloadFromLocalDb, pushToast]);

  const signInWithGoogle = useCallback(async () => {
    const supabase = getSupabaseClient();
    if (!supabase) {
      pushToast({
        message: 'Cloud sync is not configured yet. Add Supabase keys in .env to enable Google sign-in.',
        tone: 'warning',
      });
      return;
    }
    if (Capacitor.isNativePlatform()) {
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: 'com.bigil.daybook://auth/callback',
          skipBrowserRedirect: true,
        },
      });
      if (error || !data?.url) {
        pushToast({ message: `Sign-in failed: ${error?.message ?? 'no URL returned'}`, tone: 'warning' });
        return;
      }
      await Browser.open({ url: data.url });
      return;
    }
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: window.location.origin,
      },
    });
    if (error) {
      pushToast({ message: `Sign-in failed: ${error.message}`, tone: 'warning' });
    }
  }, [pushToast]);

  const signOut = useCallback(async () => {
    const supabase = getSupabaseClient();
    const uid = userRef.current?.id;
    // Flush any unsynced edits for this account before wiping local device state
    if (supabase && uid && navigator.onLine) {
      try {
        await flushOutbox(uid);
      } catch {
        // Proceed with sign-out even if flush fails
      }
    }
    if (supabase) await supabase.auth.signOut();
    await clearAllLocalData();
    clearSessionLocalCaches();
    setUser(null);
    setSyncStatus('local');
    await reloadFromLocalDb();
    pushToast({ message: 'Signed out. Sign in with any account to continue.' });
  }, [reloadFromLocalDb, pushToast]);

  const maybeSyncQueue = useCallback(
    async (
      table:
        | 'settings'
        | 'categories'
        | 'expenses'
        | 'income'
        | 'budgets'
        | 'recurring'
        | 'todos'
        | 'todo_completions'
        | 'achievements',
      op: 'upsert' | 'delete',
      recordId: string,
      payload?: Record<string, unknown>
    ) => {
      const uid = userRef.current?.id;
      if (!isSupabaseConfigured || !uid) return;
      await enqueueOutbox({ table, op, recordId, payload });
      setPendingOutboxCount((c) => c + 1);
      if (navigator.onLine) {
        await flushOutbox(uid);
        const remaining = await localDb.outbox.count();
        setPendingOutboxCount(remaining);
        setSyncStatus(remaining === 0 ? 'synced' : 'error');
      } else {
        setSyncStatus('offline');
      }
    },
    []
  );

  // Derived analytics
  const streaks = useMemo(
    () =>
      computeStreaks({
        expenses,
        todos,
        completions: todoCompletions,
        noSpendDates: settings.noSpendDates,
        today,
      }),
    [expenses, todos, todoCompletions, settings.noSpendDates, today]
  );

  const badges = useMemo(
    () =>
      deriveBadges({
        expenses,
        income,
        todos,
        completions: todoCompletions,
        budgets,
        defaultMonthlyBudgetPaise: settings.monthlyBudgetPaise,
        noSpendDates: settings.noSpendDates,
        today,
      }),
    [expenses, income, todos, todoCompletions, budgets, settings.monthlyBudgetPaise, settings.noSpendDates, today]
  );

  const tips = useMemo(
    () =>
      generateSpendingTips({
        expenses,
        categories,
        budgets,
        defaultMonthlyBudgetPaise: settings.monthlyBudgetPaise,
        currency: settings.currency,
        today,
      }),
    [expenses, categories, budgets, settings.monthlyBudgetPaise, settings.currency, today]
  );

  const pendingRecurring = useMemo(() => {
    const list: Array<{ item: RecurringItem; dueDate: string }> = [];
    for (const item of recurring) {
      const dueDate = getPendingRecurringDueDate(item, today);
      if (dueDate) list.push({ item, dueDate });
    }
    return list;
  }, [recurring, today]);

  const unseenBadge = useMemo(() => {
    if (!ready) return null;
    const seenSet = new Set(achievementRecords.filter((r) => r.seen).map((r) => r.badgeKey));
    return badges.find((b) => b.unlocked && !seenSet.has(b.key)) ?? null;
  }, [badges, achievementRecords, ready]);

  // Mutations
  const updateSettings = useCallback(
    async (patch: Partial<UserSettings>) => {
      const now = new Date().toISOString();
      const current = (await localDb.settings.get('local')) ?? createDefaultSettings(now);
      const currency = patch.currency ?? current.currency;
      const currencySymbol = getCurrencyMeta(currency).symbol;
      const next: UserSettings = { ...current, ...patch, currency, currencySymbol, id: 'local', updatedAt: now };
      await localDb.settings.put(next);
      setSettings(next);
      await maybeSyncQueue('settings', 'upsert', userRef.current?.id ?? 'local', settingsToRow(next, userRef.current?.id ?? 'local'));
    },
    [maybeSyncQueue]
  );

  const setTheme = useCallback((theme: ThemeMode) => updateSettings({ theme }), [updateSettings]);

  const toggleNoSpendDate = useCallback(
    async (dateStr: string) => {
      const exists = settings.noSpendDates.includes(dateStr);
      const nextDates = exists
        ? settings.noSpendDates.filter((d) => d !== dateStr)
        : [...settings.noSpendDates, dateStr].sort();
      await updateSettings({ noSpendDates: nextDates });
      pushToast({
        message: exists ? 'Removed no-spend marker.' : 'Marked as a no-spend day. Logging streak updated.',
        tone: 'positive',
      });
    },
    [settings.noSpendDates, updateSettings, pushToast]
  );

  const addExpense = useCallback(
    async (input: Omit<Expense, 'id' | 'createdAt' | 'updatedAt' | 'occurredAt'>) => {
      const now = new Date().toISOString();
      const item: Expense = {
        ...input,
        id: makeId('exp'),
        occurredAt: now,
        createdAt: now,
        updatedAt: now,
      };
      await localDb.expenses.put(item);
      setExpenses((prev) =>
        [item, ...prev].sort((a, b) => (b.localDate + b.localTime).localeCompare(a.localDate + a.localTime))
      );
      setCoinDropSignal((n) => n + 1);
      // Remember smart default payment method
      if (item.paymentMethod !== settings.defaultPaymentMethod) {
        void updateSettings({ defaultPaymentMethod: item.paymentMethod as PaymentMethod });
      }
      await maybeSyncQueue('expenses', 'upsert', item.id, expenseToRow(item, userRef.current?.id ?? 'local'));
      return item;
    },
    [maybeSyncQueue, settings.defaultPaymentMethod, updateSettings]
  );

  const updateExpense = useCallback(
    async (expense: Expense) => {
      const updated = { ...expense, updatedAt: new Date().toISOString() };
      await localDb.expenses.put(updated);
      setExpenses((prev) =>
        prev
          .map((e) => (e.id === updated.id ? updated : e))
          .sort((a, b) => (b.localDate + b.localTime).localeCompare(a.localDate + a.localTime))
      );
      await maybeSyncQueue('expenses', 'upsert', updated.id, expenseToRow(updated, userRef.current?.id ?? 'local'));
    },
    [maybeSyncQueue]
  );

  const deleteExpense = useCallback(
    async (id: string) => {
      const existing = await localDb.expenses.get(id);
      if (!existing) return;
      await localDb.expenses.delete(id);
      setExpenses((prev) => prev.filter((e) => e.id !== id));
      await maybeSyncQueue('expenses', 'delete', id);
      pushToast({
        message: 'Expense deleted.',
        actionLabel: 'Undo',
        onAction: () => {
          void (async () => {
            const restored = { ...existing, updatedAt: new Date().toISOString() };
            await localDb.expenses.put(restored);
            setExpenses((prev) =>
              [restored, ...prev].sort((a, b) => (b.localDate + b.localTime).localeCompare(a.localDate + a.localTime))
            );
            await maybeSyncQueue('expenses', 'upsert', restored.id, expenseToRow(restored, userRef.current?.id ?? 'local'));
          })();
        },
      });
    },
    [maybeSyncQueue, pushToast]
  );

  const addIncome = useCallback(
    async (input: Omit<Income, 'id' | 'createdAt' | 'updatedAt' | 'occurredAt'>) => {
      const now = new Date().toISOString();
      const item: Income = {
        ...input,
        id: makeId('inc'),
        occurredAt: now,
        createdAt: now,
        updatedAt: now,
      };
      await localDb.income.put(item);
      setIncome((prev) => [item, ...prev].sort((a, b) => b.localDate.localeCompare(a.localDate)));
      setCoinDropSignal((n) => n + 1);
      await maybeSyncQueue('income', 'upsert', item.id, incomeToRow(item, userRef.current?.id ?? 'local'));
      return item;
    },
    [maybeSyncQueue]
  );

  const updateIncome = useCallback(
    async (inc: Income) => {
      const updated = { ...inc, updatedAt: new Date().toISOString() };
      await localDb.income.put(updated);
      setIncome((prev) =>
        prev.map((i) => (i.id === updated.id ? updated : i)).sort((a, b) => b.localDate.localeCompare(a.localDate))
      );
      await maybeSyncQueue('income', 'upsert', updated.id, incomeToRow(updated, userRef.current?.id ?? 'local'));
    },
    [maybeSyncQueue]
  );

  const deleteIncome = useCallback(
    async (id: string) => {
      const existing = await localDb.income.get(id);
      if (!existing) return;
      await localDb.income.delete(id);
      setIncome((prev) => prev.filter((i) => i.id !== id));
      await maybeSyncQueue('income', 'delete', id);
      pushToast({
        message: 'Income entry deleted.',
        actionLabel: 'Undo',
        onAction: () => {
          void (async () => {
            const restored = { ...existing, updatedAt: new Date().toISOString() };
            await localDb.income.put(restored);
            setIncome((prev) => [restored, ...prev].sort((a, b) => b.localDate.localeCompare(a.localDate)));
            await maybeSyncQueue('income', 'upsert', restored.id, incomeToRow(restored, userRef.current?.id ?? 'local'));
          })();
        },
      });
    },
    [maybeSyncQueue, pushToast]
  );

  const upsertCategory = useCallback(
    async (cat: Category) => {
      const updated = { ...cat, updatedAt: new Date().toISOString() };
      await localDb.categories.put(updated);
      setCategories((prev) => {
        const exists = prev.some((c) => c.id === updated.id);
        const list = exists ? prev.map((c) => (c.id === updated.id ? updated : c)) : [...prev, updated];
        return list.sort((a, b) => a.sortOrder - b.sortOrder);
      });
      await maybeSyncQueue('categories', 'upsert', updated.id, categoryToRow(updated, userRef.current?.id ?? 'local'));
    },
    [maybeSyncQueue]
  );

  const deleteCategory = useCallback(
    async (id: string) => {
      await localDb.categories.delete(id);
      setCategories((prev) => prev.filter((c) => c.id !== id));
      await maybeSyncQueue('categories', 'delete', id);
    },
    [maybeSyncQueue]
  );

  const upsertBudget = useCallback(
    async (month: string, categoryId: string, limitPaise: number) => {
      const existing = budgets.find((b) => b.month === month && b.categoryId === categoryId);
      const updated: Budget = {
        id: existing?.id ?? `bud_${month}_${categoryId}`,
        month,
        categoryId,
        limitPaise,
        updatedAt: new Date().toISOString(),
      };
      await localDb.budgets.put(updated);
      setBudgets((prev) => {
        const has = prev.some((b) => b.id === updated.id);
        return has ? prev.map((b) => (b.id === updated.id ? updated : b)) : [...prev, updated];
      });
      await maybeSyncQueue('budgets', 'upsert', updated.id, budgetToRow(updated, userRef.current?.id ?? 'local'));
    },
    [budgets, maybeSyncQueue]
  );

  const deleteBudget = useCallback(
    async (id: string) => {
      await localDb.budgets.delete(id);
      setBudgets((prev) => prev.filter((b) => b.id !== id));
      await maybeSyncQueue('budgets', 'delete', id);
    },
    [maybeSyncQueue]
  );

  const upsertRecurring = useCallback(
    async (item: RecurringItem) => {
      const updated = { ...item, updatedAt: new Date().toISOString() };
      await localDb.recurring.put(updated);
      setRecurring((prev) => {
        const exists = prev.some((r) => r.id === updated.id);
        return exists ? prev.map((r) => (r.id === updated.id ? updated : r)) : [...prev, updated];
      });
      await maybeSyncQueue('recurring', 'upsert', updated.id, recurringToRow(updated, userRef.current?.id ?? 'local'));
    },
    [maybeSyncQueue]
  );

  const deleteRecurring = useCallback(
    async (id: string) => {
      await localDb.recurring.delete(id);
      setRecurring((prev) => prev.filter((r) => r.id !== id));
      await maybeSyncQueue('recurring', 'delete', id);
    },
    [maybeSyncQueue]
  );

  const confirmRecurring = useCallback(
    async (item: RecurringItem, dueDate: string) => {
      if (item.kind === 'expense') {
        await addExpense({
          amountPaise: item.amountPaise,
          categoryId: item.categoryId,
          itemName: item.title,
          note: item.note || 'Recurring entry',
          paymentMethod: item.paymentMethod,
          needOrWant: item.needOrWant,
          localDate: dueDate,
          localTime: getNowTimeLocal(),
          recurringId: item.id,
        });
      } else {
        await addIncome({
          amountPaise: item.amountPaise,
          categoryId: item.categoryId,
          source: item.title,
          note: item.note || 'Recurring income',
          paymentMethod: item.paymentMethod,
          localDate: dueDate,
        });
      }
      await upsertRecurring({ ...item, lastConfirmedDate: dueDate });
      pushToast({ message: `Recorded "${item.title}" for ${dueDate}.`, tone: 'positive' });
    },
    [addExpense, addIncome, upsertRecurring, pushToast]
  );

  const skipRecurring = useCallback(
    async (item: RecurringItem, dueDate: string) => {
      await upsertRecurring({ ...item, lastSkippedDate: dueDate });
      pushToast({ message: `Skipped "${item.title}" for this cycle.` });
    },
    [upsertRecurring, pushToast]
  );

  const addTodo = useCallback(
    async (input: Omit<TodoItem, 'id' | 'createdAt' | 'updatedAt' | 'sortOrder' | 'archived'>) => {
      const now = new Date().toISOString();
      const maxOrder = todos.reduce((m, t) => Math.max(m, t.sortOrder), 0);
      const item: TodoItem = {
        ...input,
        id: makeId('todo'),
        sortOrder: maxOrder + 10,
        archived: false,
        createdAt: now,
        updatedAt: now,
      };
      await localDb.todos.put(item);
      setTodos((prev) => [...prev, item].sort((a, b) => a.sortOrder - b.sortOrder));
      await maybeSyncQueue('todos', 'upsert', item.id, todoToRow(item, userRef.current?.id ?? 'local'));
      return item;
    },
    [todos, maybeSyncQueue]
  );

  const updateTodo = useCallback(
    async (todo: TodoItem) => {
      const updated = { ...todo, updatedAt: new Date().toISOString() };
      await localDb.todos.put(updated);
      setTodos((prev) => prev.map((t) => (t.id === updated.id ? updated : t)).sort((a, b) => a.sortOrder - b.sortOrder));
      await maybeSyncQueue('todos', 'upsert', updated.id, todoToRow(updated, userRef.current?.id ?? 'local'));
    },
    [maybeSyncQueue]
  );

  const deleteTodo = useCallback(
    async (id: string) => {
      const existing = await localDb.todos.get(id);
      if (!existing) return;
      await localDb.todos.delete(id);
      setTodos((prev) => prev.filter((t) => t.id !== id));
      await maybeSyncQueue('todos', 'delete', id);
      pushToast({
        message: 'Task deleted.',
        actionLabel: 'Undo',
        onAction: () => {
          void (async () => {
            const restored = { ...existing, updatedAt: new Date().toISOString() };
            await localDb.todos.put(restored);
            setTodos((prev) => [...prev, restored].sort((a, b) => a.sortOrder - b.sortOrder));
            await maybeSyncQueue('todos', 'upsert', restored.id, todoToRow(restored, userRef.current?.id ?? 'local'));
          })();
        },
      });
    },
    [maybeSyncQueue, pushToast]
  );

  const toggleTodoCompletion = useCallback(
    async (todoId: string, localDate: string) => {
      const id = `comp_${todoId}_${localDate}`;
      const existing = todoCompletions.find((c) => c.todoId === todoId && c.localDate === localDate);
      const nextCompleted = !(existing?.completed ?? false);
      const now = new Date().toISOString();
      const record: TodoCompletion = {
        id: existing?.id ?? id,
        todoId,
        localDate,
        completed: nextCompleted,
        completedAt: now,
        updatedAt: now,
      };
      await localDb.todoCompletions.put(record);
      setTodoCompletions((prev) => {
        const has = prev.some((c) => c.todoId === todoId && c.localDate === localDate);
        return has
          ? prev.map((c) => (c.todoId === todoId && c.localDate === localDate ? record : c))
          : [...prev, record];
      });
      await maybeSyncQueue('todo_completions', 'upsert', record.id, completionToRow(record, userRef.current?.id ?? 'local'));
      return nextCompleted;
    },
    [todoCompletions, maybeSyncQueue]
  );

  const reorderTodos = useCallback(
    async (orderedIds: string[]) => {
      const now = new Date().toISOString();
      const updates: TodoItem[] = [];
      for (let i = 0; i < orderedIds.length; i++) {
        const found = todos.find((t) => t.id === orderedIds[i]);
        if (found) updates.push({ ...found, sortOrder: (i + 1) * 10, updatedAt: now });
      }
      await localDb.todos.bulkPut(updates);
      setTodos((prev) => {
        const map = new Map(updates.map((u) => [u.id, u]));
        return prev.map((t) => map.get(t.id) ?? t).sort((a, b) => a.sortOrder - b.sortOrder);
      });
      for (const u of updates) {
        await maybeSyncQueue('todos', 'upsert', u.id, todoToRow(u, userRef.current?.id ?? 'local'));
      }
    },
    [todos, maybeSyncQueue]
  );

  const carryOverTodo = useCallback(
    async (todoId: string, targetDate: string) => {
      const found = todos.find((t) => t.id === todoId);
      if (!found) return;
      await updateTodo({ ...found, dueDate: targetDate });
      pushToast({ message: `Moved "${found.title}" to today.`, tone: 'positive' });
    },
    [todos, updateTodo, pushToast]
  );

  const markBadgeSeen = useCallback(
    async (badgeKey: string) => {
      const existing = achievementRecords.find((a) => a.badgeKey === badgeKey);
      const now = new Date().toISOString();
      const rec: AchievementRecord = {
        id: existing?.id ?? `ach_${badgeKey}`,
        badgeKey,
        unlockedAt: existing?.unlockedAt ?? now,
        seen: true,
        updatedAt: now,
      };
      await localDb.achievements.put(rec);
      setAchievementRecords((prev) => {
        const has = prev.some((a) => a.badgeKey === badgeKey);
        return has ? prev.map((a) => (a.badgeKey === badgeKey ? rec : a)) : [...prev, rec];
      });
      await maybeSyncQueue('achievements', 'upsert', rec.id, achievementToRow(rec, userRef.current?.id ?? 'local'));
    },
    [achievementRecords, maybeSyncQueue]
  );

  const getExportPayload = useCallback((): BigilExportPayload => {
    return {
      app: 'Bigil',
      version: 1,
      exportedAt: new Date().toISOString(),
      settings,
      categories,
      expenses,
      income,
      budgets,
      recurring,
      todos,
      todoCompletions,
      achievements: achievementRecords,
    };
  }, [settings, categories, expenses, income, budgets, recurring, todos, todoCompletions, achievementRecords]);

  const deleteAllUserData = useCallback(async () => {
    const supabase = getSupabaseClient();
    if (supabase && userRef.current && navigator.onLine) {
      await supabase.rpc('delete_my_account_data');
      await supabase.auth.signOut();
    }
    await clearAllLocalData();
    setUser(null);
    await reloadFromLocalDb();
    pushToast({ message: 'All your Bigil data has been permanently deleted.', tone: 'positive' });
  }, [reloadFromLocalDb, pushToast]);

  const openQuickAdd = useCallback(
    (tab: 'expense' | 'income' | 'todo' = 'expense', date?: string) => {
      setEditingExpense(null);
      setQuickAddInitialTab(tab);
      setQuickAddDate(date ?? today);
      setQuickAddOpen(true);
    },
    [today]
  );

  const closeQuickAdd = useCallback(() => {
    setQuickAddOpen(false);
    setEditingExpense(null);
  }, []);

  const value: BigilContextValue = {
    ready,
    today,
    settings,
    categories,
    expenses,
    income,
    budgets,
    recurring,
    todos,
    todoCompletions,
    achievementRecords,
    badges,
    streaks,
    tips,
    pendingRecurring,
    unseenBadge,
    user,
    supabaseReady: isSupabaseConfigured,
    syncStatus,
    isOnline,
    pendingOutboxCount,
    signInWithGoogle,
    signOut,
    syncNow,
    canInstall,
    isInstalled,
    promptInstall,
    quickAddOpen,
    quickAddInitialTab,
    quickAddDate,
    openQuickAdd,
    closeQuickAdd,
    editingExpense,
    setEditingExpense,
    coinDropSignal,
    toasts,
    pushToast,
    dismissToast,
    updateSettings,
    setTheme,
    toggleNoSpendDate,
    addExpense,
    updateExpense,
    deleteExpense,
    addIncome,
    updateIncome,
    deleteIncome,
    upsertCategory,
    deleteCategory,
    upsertBudget,
    deleteBudget,
    upsertRecurring,
    deleteRecurring,
    confirmRecurring,
    skipRecurring,
    addTodo,
    updateTodo,
    deleteTodo,
    toggleTodoCompletion,
    reorderTodos,
    carryOverTodo,
    markBadgeSeen,
    getExportPayload,
    deleteAllUserData,
  };

  return <BigilContext.Provider value={value}>{children}</BigilContext.Provider>;
}

export function useBigil(): BigilContextValue {
  const ctx = useContext(BigilContext);
  if (!ctx) throw new Error('useBigil must be used inside BigilProvider');
  return ctx;
}

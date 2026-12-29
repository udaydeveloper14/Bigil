import { useMemo, useState } from 'react';
import {
  Award,
  Bell,
  Cloud,
  Download,
  LogOut,
  Monitor,
  Moon,
  Plus,
  RefreshCw,
  Share,
  Smartphone,
  Sun,
  Trash2,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import type { Category, RecurringFrequency, RecurringItem, ThemeMode } from '../types';
import { useBigil } from '../context/BigilContext';
import { CATEGORY_COLOR_PALETTE, CATEGORY_ICON_OPTIONS, makeId, PAYMENT_METHODS } from '../lib/defaults';
import { CURRENCIES, formatPaise, parseAmountToPaise } from '../lib/money';
import { exportFullJson, exportMoneyCsv } from '../lib/export';
import { CategoryIcon } from '../components/CategoryIcon';
import { AvatarPicker, ProfileAvatar } from '../components/ProfileAvatar';
import { HardDrive as DeviceIcon, CloudOff } from 'lucide-react';

export function MePage() {
  const {
    today,
    settings,
    categories,
    recurring,
    user,
    supabaseReady,
    syncStatus,
    signInWithGoogle,
    signOut,
    syncNow,
    setTheme,
    updateSettings,
    upsertCategory,
    deleteCategory,
    upsertRecurring,
    deleteRecurring,
    getExportPayload,
    deleteAllUserData,
    canInstall,
    isInstalled,
    promptInstall,
    pushToast,
  } = useBigil();

  // Category editor state
  const [catName, setCatName] = useState('');
  const [catIcon, setCatIcon] = useState<string>('utensils');
  const [catColor, setCatColor] = useState<string>(CATEGORY_COLOR_PALETTE[0]);
  const [catKind, setCatKind] = useState<'expense' | 'income'>('expense');
  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [avatarEditorOpen, setAvatarEditorOpen] = useState(false);

  // Recurring creator state
  const [recTitle, setRecTitle] = useState('');
  const [recAmount, setRecAmount] = useState('');
  const [recKind, setRecKind] = useState<'expense' | 'income'>('expense');
  const [recFreq, setRecFreq] = useState<RecurringFrequency>('monthly');
  const [recDay, setRecDay] = useState('1');
  const [recCatId, setRecCatId] = useState(categories[0]?.id ?? 'cat-rent');

  // Delete confirmation state
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');

  const isIOS = useMemo(() => {
    if (typeof navigator === 'undefined') return false;
    return /iphone|ipad|ipod/i.test(navigator.userAgent);
  }, []);

  const handleSaveCategory = async () => {
    const trimmed = catName.trim();
    if (!trimmed) {
      pushToast({ message: 'Please enter a category name.', tone: 'warning' });
      return;
    }
    const existing = editingCatId ? categories.find((c) => c.id === editingCatId) : undefined;
    const cat: Category = {
      id: existing?.id ?? makeId('cat'),
      name: trimmed,
      icon: catIcon,
      color: catColor,
      kind: catKind,
      sortOrder: existing?.sortOrder ?? categories.length + 1,
      isDefault: existing?.isDefault ?? false,
      archived: false,
      updatedAt: new Date().toISOString(),
    };
    await upsertCategory(cat);
    setCatName('');
    setEditingCatId(null);
    pushToast({ message: existing ? 'Category updated.' : 'Category added.', tone: 'positive' });
  };

  const handleSaveRecurring = async () => {
    const paise = parseAmountToPaise(recAmount);
    if (!recTitle.trim() || !paise || paise <= 0) {
      pushToast({ message: 'Enter a title and valid amount.', tone: 'warning' });
      return;
    }
    const item: RecurringItem = {
      id: makeId('rec'),
      kind: recKind,
      amountPaise: paise,
      categoryId: recCatId || (recKind === 'income' ? 'inc-salary' : 'cat-bills'),
      title: recTitle.trim(),
      note: '',
      paymentMethod: settings.defaultPaymentMethod,
      needOrWant: 'need',
      frequency: recFreq,
      dayOfMonth: recFreq !== 'weekly' ? Math.max(1, Math.min(31, Number(recDay) || 1)) : null,
      dayOfWeek: recFreq === 'weekly' ? 1 : null,
      startDate: today,
      active: true,
      updatedAt: new Date().toISOString(),
    };
    await upsertRecurring(item);
    setRecTitle('');
    setRecAmount('');
    pushToast({ message: 'Recurring item saved. Bigil will ask before recording it.', tone: 'positive' });
  };

  const handleDeleteEverything = async () => {
    if (deleteConfirmText.trim().toUpperCase() !== 'DELETE') return;
    await deleteAllUserData();
    setDeleteOpen(false);
    setDeleteConfirmText('');
  };

  const themeOptions: { id: ThemeMode; label: string; icon: typeof Sun }[] = [
    { id: 'light', label: 'Light', icon: Sun },
    { id: 'dark', label: 'Dark', icon: Moon },
    { id: 'system', label: 'System', icon: Monitor },
  ];

  return (
    <div className="space-y-6">
      <header className="flex items-center justify-between gap-3">
        <h1 className="font-serif-display text-3xl font-semibold tracking-tight">Me</h1>
        <div className="flex items-center gap-2 lg:hidden">
          <Link
            to="/journal"
            className="btn-apple-glass inline-flex items-center gap-1.5 px-3 py-2 rounded-full text-xs font-medium min-h-[40px]"
          >
            <span>Journal</span>
          </Link>
          <Link
            to="/achievements"
            className="btn-apple-glass inline-flex items-center gap-1.5 px-3 py-2 rounded-full text-xs font-medium min-h-[40px]"
          >
            <Award className="w-4 h-4 text-[var(--accent-text)]" />
            <span>Badges</span>
          </Link>
        </div>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
        {/* Left Column */}
        <div className="space-y-5">
          {/* Profile & Sync */}
          <section className="glass-card p-5 space-y-4">
            <div className="flex items-center gap-3.5">
              <button
                type="button"
                onClick={() => setAvatarEditorOpen((v) => !v)}
                aria-label="Change profile avatar or photo"
                className="relative group shrink-0"
              >
                <ProfileAvatar
                  avatarUrl={settings.avatarUrl}
                  name={settings.displayName}
                  email={user?.email}
                  size={56}
                />
                <span className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-[var(--accent)] text-white text-[10px] font-bold flex items-center justify-center border-2 border-[var(--bg)]">
                  +
                </span>
              </button>
              <div className="flex-1 min-w-0">
                <h2 className="font-serif-display text-xl font-semibold truncate">
                  {settings.displayName || user?.email || 'Your profile'}
                </h2>
                <div className="flex flex-wrap items-center gap-2 mt-0.5">
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-black/5 dark:bg-white/5 text-[var(--text-muted)]">
                    {syncStatus === 'offline' ? (
                      <CloudOff className="w-3 h-3" />
                    ) : syncStatus === 'local' ? (
                      <DeviceIcon className="w-3 h-3" />
                    ) : (
                      <Cloud className="w-3 h-3 text-[var(--positive)]" />
                    )}
                    <span>
                      {syncStatus === 'synced'
                        ? 'Synced'
                        : syncStatus === 'syncing'
                          ? 'Syncing'
                          : syncStatus === 'offline'
                            ? 'Offline'
                            : 'On device'}
                    </span>
                  </span>
                  {user?.email && (
                    <span className="text-[11px] text-[var(--text-muted)] truncate">{user.email}</span>
                  )}
                </div>
              </div>
            </div>

            {avatarEditorOpen && (
              <div className="p-3.5 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--surface-border)]">
                <AvatarPicker
                  value={settings.avatarUrl}
                  name={settings.displayName}
                  email={user?.email}
                  onChange={(next) => {
                    void updateSettings({ avatarUrl: next });
                    pushToast({ message: 'Avatar updated.', tone: 'positive' });
                  }}
                />
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-[1fr_100px] gap-2.5">
              <label className="block">
                <span className="text-xs text-[var(--text-muted)] block mb-1">Your name</span>
                <input
                  type="text"
                  value={settings.displayName ?? ''}
                  onChange={(e) => void updateSettings({ displayName: e.target.value })}
                  placeholder="e.g. Uday"
                  className="bigil-input text-sm"
                />
              </label>
              <label className="block">
                <span className="text-xs text-[var(--text-muted)] block mb-1">Age</span>
                <input
                  type="number"
                  min={10}
                  max={120}
                  value={settings.age ?? ''}
                  onChange={(e) => {
                    const n = e.target.value ? Number.parseInt(e.target.value, 10) : null;
                    void updateSettings({ age: n && n >= 10 && n <= 120 ? n : null });
                  }}
                  placeholder="22"
                  className="bigil-input text-sm money-num"
                />
              </label>
            </div>

            <label className="block">
              <span className="text-xs text-[var(--text-muted)] block mb-1">Primary goal</span>
              <select
                value={settings.primaryGoal ?? ''}
                onChange={(e) =>
                  void updateSettings({
                    primaryGoal: e.target.value as typeof settings.primaryGoal,
                  })
                }
                className="bigil-select text-sm"
              >
                <option value="">Choose a goal</option>
                <option value="save">Build savings</option>
                <option value="budget">Stick to budget</option>
                <option value="track">Track daily spends</option>
                <option value="debt">Cut unnecessary wants</option>
              </select>
            </label>

            <div className="flex flex-wrap gap-2">
              {user ? (
                <>
                  <button
                    type="button"
                    onClick={() => void syncNow()}
                    className="btn-apple-glass inline-flex items-center gap-1.5 px-4 py-2.5 rounded-2xl text-sm font-medium min-h-[44px]"
                  >
                    <RefreshCw className="w-4 h-4" /> Sync now
                  </button>
                  <button
                    type="button"
                    onClick={() => void signOut()}
                    className="btn-apple-glass inline-flex items-center gap-1.5 px-4 py-2.5 rounded-2xl text-sm font-medium text-[var(--text-muted)] min-h-[44px]"
                  >
                    <LogOut className="w-4 h-4" /> Sign out
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => void signInWithGoogle()}
                  className="btn-apple-primary inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl text-sm font-semibold min-h-[44px]"
                >
                  <Cloud className="w-4 h-4" />
                  <span>{supabaseReady ? 'Sign in with Google' : 'Connect Google Sync'}</span>
                </button>
              )}
            </div>
          </section>

          {/* Theme, Currency, Payment default & Reminders */}
          <section className="glass-card p-5 space-y-4">
            <h2 className="font-serif-display text-xl font-semibold">Appearance &amp; preferences</h2>

            <div>
              <span className="text-xs text-[var(--text-muted)] block mb-1.5">Theme</span>
              <div className="grid grid-cols-3 gap-2">
                {themeOptions.map(({ id, label, icon: Icon }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => void setTheme(id)}
                    className={`min-h-[44px] rounded-xl border text-xs font-medium flex items-center justify-center gap-1.5 transition-colors ${
                      settings.theme === id
                        ? 'bg-[var(--accent-soft)] border-[var(--accent)] text-[var(--accent-text)]'
                        : 'border-[var(--surface-border)] text-[var(--text-muted)]'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span>{label}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className="text-xs text-[var(--text-muted)] block mb-1">Currency</span>
                <select
                  value={settings.currency}
                  onChange={(e) => void updateSettings({ currency: e.target.value })}
                  className="w-full min-h-[44px] px-3 rounded-xl border border-[var(--surface-border)] bg-[var(--bg-elevated)] text-sm"
                >
                  {CURRENCIES.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.symbol} {c.code}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block">
                <span className="text-xs text-[var(--text-muted)] block mb-1">Default payment</span>
                <select
                  value={settings.defaultPaymentMethod}
                  onChange={(e) =>
                    void updateSettings({
                      defaultPaymentMethod: e.target.value as typeof settings.defaultPaymentMethod,
                    })
                  }
                  className="w-full min-h-[44px] px-3 rounded-xl border border-[var(--surface-border)] bg-[var(--bg-elevated)] text-sm"
                >
                  {PAYMENT_METHODS.map((pm) => (
                    <option key={pm.id} value={pm.id}>{pm.label}</option>
                  ))}
                </select>
              </label>
            </div>

            <div className="pt-2 border-t border-[var(--surface-border)] flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Bell className="w-4 h-4 text-[var(--text-muted)]" />
                <div>
                  <p className="text-sm font-medium">In-app daily reminder</p>
                  <p className="text-xs text-[var(--text-muted)]">Gentle banner when you open Bigil after this time.</p>
                </div>
              </div>
              <input
                type="checkbox"
                checked={settings.reminderEnabled}
                onChange={(e) => void updateSettings({ reminderEnabled: e.target.checked })}
                className="w-5 h-5 accent-[var(--accent)]"
                aria-label="Enable in-app daily reminder"
              />
            </div>

            {settings.reminderEnabled && (
              <label className="block">
                <span className="text-xs text-[var(--text-muted)] block mb-1">Reminder time</span>
                <input
                  type="time"
                  value={settings.reminderTime}
                  onChange={(e) => void updateSettings({ reminderTime: e.target.value })}
                  className="min-h-[44px] px-3 rounded-xl border border-[var(--surface-border)] bg-[var(--bg-elevated)] text-sm"
                />
              </label>
            )}
          </section>

          {/* Install PWA */}
          <section className="glass-card p-5 space-y-3">
            <div className="flex items-center gap-2.5">
              <Smartphone className="w-5 h-5 text-[var(--accent-text)]" />
              <h2 className="font-serif-display text-xl font-semibold">Install Bigil</h2>
            </div>
            {isInstalled ? (
              <p className="text-sm text-[var(--positive)]">
                Bigil is installed and running in its own window.
              </p>
            ) : canInstall ? (
              <button
                type="button"
                onClick={() => void promptInstall()}
                className="btn-apple-primary w-full min-h-[46px] rounded-2xl font-semibold"
              >
                Install app
              </button>
            ) : isIOS ? (
              <div className="text-sm text-[var(--text-muted)] space-y-1.5 leading-relaxed">
                <p className="inline-flex items-center gap-1.5 font-medium text-[var(--text)]">
                  <Share className="w-4 h-4 text-[var(--accent-text)]" />
                  Add to Home Screen on iPhone / iPad
                </p>
                <ol className="list-decimal list-inside text-xs space-y-1">
                  <li>Tap the Share button in Safari.</li>
                  <li>Scroll down and tap &ldquo;Add to Home Screen&rdquo;.</li>
                  <li>Tap &ldquo;Add&rdquo; — Bigil opens like a native app and works offline.</li>
                </ol>
              </div>
            ) : (
              <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                Open Bigil in Chrome, Edge, or Safari and choose &ldquo;Install app&rdquo; or &ldquo;Add to Home Screen&rdquo; from the browser menu.
              </p>
            )}
          </section>

          {/* Export & Danger Zone */}
          <section className="glass-card p-5 space-y-3">
            <h2 className="font-serif-display text-xl font-semibold">Data &amp; privacy</h2>
            <p className="text-xs text-[var(--text-muted)]">
              Zero ads, zero tracking. Export your ledger anytime in open formats.
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  exportMoneyCsv(getExportPayload());
                  pushToast({ message: 'CSV exported.', tone: 'positive' });
                }}
                className="min-h-[44px] rounded-xl border border-[var(--surface-border)] bg-[var(--surface)] text-xs font-semibold inline-flex items-center justify-center gap-1.5"
              >
                <Download className="w-4 h-4" /> Export CSV
              </button>
              <button
                type="button"
                onClick={() => {
                  exportFullJson(getExportPayload());
                  pushToast({ message: 'Full JSON backup exported.', tone: 'positive' });
                }}
                className="min-h-[44px] rounded-xl border border-[var(--surface-border)] bg-[var(--surface)] text-xs font-semibold inline-flex items-center justify-center gap-1.5"
              >
                <Download className="w-4 h-4" /> Export JSON
              </button>
            </div>

            <div className="pt-3 border-t border-[var(--surface-border)]">
              <button
                type="button"
                onClick={() => setDeleteOpen(true)}
                className="w-full min-h-[44px] rounded-xl border border-[var(--danger)]/35 bg-[var(--danger-soft)] text-[var(--danger)] text-xs font-semibold flex items-center justify-center gap-1.5"
              >
                <Trash2 className="w-4 h-4" /> Delete account &amp; all data
              </button>
            </div>
          </section>
        </div>

        {/* Right Column: Categories & Recurring */}
        <div className="space-y-5">
          {/* Categories Manager */}
          <section className="glass-card p-5 space-y-4">
            <h2 className="font-serif-display text-xl font-semibold">Categories</h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-56 overflow-y-auto pr-1">
              {categories.map((c) => (
                <div
                  key={c.id}
                  className="flex items-center justify-between gap-1 px-2.5 py-2 rounded-xl border border-[var(--surface-border)] bg-[var(--bg-elevated)] text-xs"
                >
                  <button
                    type="button"
                    onClick={() => {
                      setEditingCatId(c.id);
                      setCatName(c.name);
                      setCatIcon(c.icon);
                      setCatColor(c.color);
                      setCatKind(c.kind === 'income' ? 'income' : 'expense');
                    }}
                    className="flex items-center gap-1.5 min-w-0 flex-1 text-left"
                  >
                    <CategoryIcon name={c.icon} className="w-3.5 h-3.5 shrink-0" color={c.color} />
                    <span className="truncate font-medium">{c.name}</span>
                  </button>
                  {!c.isDefault && (
                    <button
                      type="button"
                      onClick={() => void deleteCategory(c.id)}
                      className="text-[var(--text-muted)] hover:text-[var(--danger)]"
                      aria-label={`Delete ${c.name}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>

            <div className="pt-3 border-t border-[var(--surface-border)] space-y-2.5">
              <div className="grid grid-cols-1 sm:grid-cols-[1fr_132px] gap-2">
                <input
                  type="text"
                  value={catName}
                  onChange={(e) => setCatName(e.target.value)}
                  placeholder={editingCatId ? 'Rename category' : 'New category name'}
                  className="bigil-input min-w-0 text-sm"
                />
                <select
                  value={catKind}
                  onChange={(e) => setCatKind(e.target.value as 'expense' | 'income')}
                  aria-label="Category type"
                  className="bigil-select min-w-0 text-sm"
                >
                  <option value="expense">Expense</option>
                  <option value="income">Income</option>
                </select>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {CATEGORY_COLOR_PALETTE.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => setCatColor(hex)}
                    aria-label={`Color ${hex}`}
                    className={`w-7 h-7 rounded-full border-2 transition-transform ${
                      catColor === hex ? 'border-[var(--text)] scale-110' : 'border-transparent'
                    }`}
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {CATEGORY_ICON_OPTIONS.slice(0, 14).map((ico) => (
                  <button
                    key={ico}
                    type="button"
                    onClick={() => setCatIcon(ico)}
                    aria-label={`Icon ${ico}`}
                    className={`w-8 h-8 rounded-lg border flex items-center justify-center ${
                      catIcon === ico
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                        : 'border-[var(--surface-border)]'
                    }`}
                  >
                    <CategoryIcon name={ico} className="w-4 h-4" color={catColor} />
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => void handleSaveCategory()}
                className="btn-apple-primary w-full min-h-[42px] rounded-2xl text-xs font-semibold inline-flex items-center justify-center gap-1"
              >
                <Plus className="w-4 h-4" />
                <span>{editingCatId ? 'Update category' : 'Add category'}</span>
              </button>
            </div>
          </section>

          {/* Recurring Money Manager */}
          <section className="glass-card p-5 space-y-4">
            <div>
              <h2 className="font-serif-display text-xl font-semibold">Recurring items</h2>
              <p className="text-xs text-[var(--text-muted)]">
                Rent, subscriptions, or salary. Bigil always asks you to confirm before recording.
              </p>
            </div>

            {recurring.length > 0 && (
              <ul className="divide-y divide-[var(--surface-border)]">
                {recurring.map((r) => (
                  <li key={r.id} className="py-2.5 flex items-center justify-between gap-2 text-sm">
                    <div>
                      <p className="font-medium">{r.title}</p>
                      <p className="text-xs text-[var(--text-muted)] capitalize money-num">
                        {formatPaise(r.amountPaise, settings.currency)} · {r.frequency}
                        {r.dayOfMonth ? ` (day ${r.dayOfMonth})` : ''} · {r.kind}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void deleteRecurring(r.id)}
                      className="p-2 rounded-lg text-[var(--text-muted)] hover:text-[var(--danger)]"
                      aria-label={`Delete ${r.title}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </li>
                ))}
              </ul>
            )}

            <div className="pt-2 border-t border-[var(--surface-border)] space-y-2.5">
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={recTitle}
                  onChange={(e) => setRecTitle(e.target.value)}
                  placeholder="Title (e.g. House rent)"
                  className="min-h-[42px] px-3 rounded-xl border border-[var(--surface-border)] bg-[var(--bg-elevated)] text-sm"
                />
                <input
                  type="text"
                  inputMode="decimal"
                  value={recAmount}
                  onChange={(e) => {
                    if (/^\d*(\.\d{0,2})?$/.test(e.target.value)) setRecAmount(e.target.value);
                  }}
                  placeholder="Amount"
                  className="min-h-[42px] px-3 rounded-xl border border-[var(--surface-border)] bg-[var(--bg-elevated)] text-sm money-num"
                />
              </div>
              <div className="grid grid-cols-3 gap-2">
                <select
                  value={recKind}
                  onChange={(e) => setRecKind(e.target.value as 'expense' | 'income')}
                  aria-label="Recurring type"
                  className="min-h-[40px] px-2 rounded-xl border border-[var(--surface-border)] bg-[var(--bg-elevated)] text-xs"
                >
                  <option value="expense">Expense</option>
                  <option value="income">Income</option>
                </select>
                <select
                  value={recFreq}
                  onChange={(e) => setRecFreq(e.target.value as RecurringFrequency)}
                  aria-label="Recurring frequency"
                  className="min-h-[40px] px-2 rounded-xl border border-[var(--surface-border)] bg-[var(--bg-elevated)] text-xs"
                >
                  <option value="monthly">Monthly</option>
                  <option value="weekly">Weekly</option>
                  <option value="yearly">Yearly</option>
                </select>
                <input
                  type="number"
                  min={1}
                  max={31}
                  value={recDay}
                  onChange={(e) => setRecDay(e.target.value)}
                  disabled={recFreq === 'weekly'}
                  aria-label="Day of month"
                  className="min-h-[40px] px-2 rounded-xl border border-[var(--surface-border)] bg-[var(--bg-elevated)] text-xs money-num"
                />
              </div>
              <select
                value={recCatId}
                onChange={(e) => setRecCatId(e.target.value)}
                aria-label="Recurring category"
                className="w-full min-h-[40px] px-2.5 rounded-xl border border-[var(--surface-border)] bg-[var(--bg-elevated)] text-xs"
              >
                {categories
                  .filter((c) => c.kind === recKind || c.kind === 'both')
                  .map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
              </select>
              <button
                type="button"
                onClick={() => void handleSaveRecurring()}
                className="btn-apple-subtle w-full min-h-[42px] rounded-2xl text-xs font-semibold"
              >
                Add recurring item
              </button>
            </div>
          </section>
        </div>
      </div>

      {/* Double-confirm Delete Modal */}
      {deleteOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm"
          onClick={() => setDeleteOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Confirm permanent deletion"
            className="glass-strong rounded-3xl p-6 max-w-sm w-full space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="font-serif-display text-2xl font-semibold text-[var(--danger)]">
              Delete everything?
            </h3>
            <p className="text-sm text-[var(--text-muted)] leading-relaxed">
              This permanently removes all expenses, income, budgets, recurring rules, to-dos,
              and achievements{user ? ' from both this device and your cloud account' : ' from this device'}.
              Type <strong className="text-[var(--text)]">DELETE</strong> to confirm.
            </p>
            <input
              type="text"
              value={deleteConfirmText}
              onChange={(e) => setDeleteConfirmText(e.target.value)}
              placeholder="Type DELETE"
              className="w-full min-h-[44px] px-3 rounded-xl border border-[var(--danger)]/40 bg-[var(--bg-elevated)] text-sm"
            />
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setDeleteOpen(false);
                  setDeleteConfirmText('');
                }}
                className="flex-1 min-h-[44px] rounded-xl border border-[var(--surface-border)] text-sm font-medium"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleteConfirmText.trim().toUpperCase() !== 'DELETE'}
                onClick={() => void handleDeleteEverything()}
                className="flex-1 min-h-[44px] rounded-xl bg-[var(--danger)] text-white text-sm font-semibold disabled:opacity-40"
              >
                Delete all
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

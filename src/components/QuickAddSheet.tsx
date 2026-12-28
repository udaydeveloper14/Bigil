import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Delete, Trash2, X } from 'lucide-react';
import type { NeedOrWant, PaymentMethod, RepeatRule, TodoPriority } from '../types';
import { useBigil } from '../context/BigilContext';
import { PAYMENT_METHODS } from '../lib/defaults';
import { getCurrencyMeta, paiseToInputString, parseAmountToPaise } from '../lib/money';
import { getNowTimeLocal } from '../lib/dates';
import { expenseInputSchema, incomeInputSchema, todoInputSchema } from '../lib/validation';
import { CategoryIcon } from './CategoryIcon';

const KEYPAD = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', 'back'] as const;
const WEEKDAYS = [
  { v: 1, label: 'M' },
  { v: 2, label: 'T' },
  { v: 3, label: 'W' },
  { v: 4, label: 'T' },
  { v: 5, label: 'F' },
  { v: 6, label: 'S' },
  { v: 0, label: 'S' },
];

export function QuickAddSheet() {
  const {
    quickAddOpen,
    quickAddInitialTab,
    quickAddDate,
    closeQuickAdd,
    editingExpense,
    categories,
    settings,
    addExpense,
    updateExpense,
    deleteExpense,
    addIncome,
    addTodo,
    pushToast,
  } = useBigil();

  const [tab, setTab] = useState<'expense' | 'income' | 'todo'>('expense');
  const [amountStr, setAmountStr] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('upi');
  const [needOrWant, setNeedOrWant] = useState<NeedOrWant>('need');
  const [itemName, setItemName] = useState('');
  const [note, setNote] = useState('');
  const [localDate, setLocalDate] = useState(quickAddDate);
  const [localTime, setLocalTime] = useState(getNowTimeLocal());
  const [showDetails, setShowDetails] = useState(false);
  const [error, setError] = useState('');

  // Todo fields
  const [todoTitle, setTodoTitle] = useState('');
  const [todoNotes, setTodoNotes] = useState('');
  const [todoTime, setTodoTime] = useState('');
  const [todoPriority, setTodoPriority] = useState<TodoPriority>('medium');
  const [todoCatId, setTodoCatId] = useState('');
  const [repeatType, setRepeatType] = useState<RepeatRule['type']>('none');
  const [repeatDays, setRepeatDays] = useState<number[]>([1, 3, 5]);

  const expenseCategories = useMemo(
    () => categories.filter((c) => !c.archived && (c.kind === 'expense' || c.kind === 'both')),
    [categories]
  );
  const incomeCategories = useMemo(
    () => categories.filter((c) => !c.archived && (c.kind === 'income' || c.kind === 'both')),
    [categories]
  );

  const isOpen = quickAddOpen || Boolean(editingExpense);
  const currencyMeta = getCurrencyMeta(settings.currency);

  useEffect(() => {
    if (!isOpen) return;
    setError('');
    if (editingExpense) {
      setTab('expense');
      setAmountStr(paiseToInputString(editingExpense.amountPaise));
      setCategoryId(editingExpense.categoryId);
      setPaymentMethod(editingExpense.paymentMethod);
      setNeedOrWant(editingExpense.needOrWant);
      setItemName(editingExpense.itemName);
      setNote(editingExpense.note);
      setLocalDate(editingExpense.localDate);
      setLocalTime(editingExpense.localTime);
      setShowDetails(true);
    } else {
      setTab(quickAddInitialTab);
      setAmountStr('');
      setPaymentMethod(settings.defaultPaymentMethod);
      setNeedOrWant('need');
      setItemName('');
      setNote('');
      setLocalDate(quickAddDate);
      setLocalTime(getNowTimeLocal());
      setShowDetails(false);
      setTodoTitle('');
      setTodoNotes('');
      setTodoTime('');
      setTodoPriority('medium');
      setTodoCatId(expenseCategories[0]?.id ?? '');
      setRepeatType('none');
      setRepeatDays([1, 3, 5]);
      if (quickAddInitialTab === 'income') {
        setCategoryId(incomeCategories[0]?.id ?? '');
      } else {
        setCategoryId(expenseCategories[0]?.id ?? '');
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, editingExpense, quickAddInitialTab, quickAddDate]);

  useEffect(() => {
    if (!editingExpense) {
      if (tab === 'income') {
        if (!incomeCategories.some((c) => c.id === categoryId)) {
          setCategoryId(incomeCategories[0]?.id ?? '');
        }
      } else if (tab === 'expense') {
        if (!expenseCategories.some((c) => c.id === categoryId)) {
          setCategoryId(expenseCategories[0]?.id ?? '');
        }
      }
    }
  }, [tab, expenseCategories, incomeCategories, categoryId, editingExpense]);

  // Allow Escape to close
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeQuickAdd();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, closeQuickAdd]);

  const handlePad = (key: string) => {
    setError('');
    if (key === 'back') {
      setAmountStr((prev) => prev.slice(0, -1));
      return;
    }
    setAmountStr((prev) => {
      if (key === '.' && prev.includes('.')) return prev;
      if (prev.includes('.')) {
        const [, frac] = prev.split('.');
        if (frac.length >= 2) return prev;
      }
      if (prev === '0' && key !== '.') return key;
      if (prev.replace('.', '').length >= 8) return prev;
      return prev + key;
    });
  };

  const handleSave = async () => {
    setError('');
    if (tab === 'expense') {
      const paise = parseAmountToPaise(amountStr);
      const parsed = expenseInputSchema.safeParse({
        amountPaise: paise ?? 0,
        categoryId,
        itemName: itemName.trim(),
        note: note.trim(),
        paymentMethod,
        needOrWant,
        localDate,
        localTime,
      });
      if (!parsed.success) {
        setError(parsed.error.issues[0]?.message ?? 'Please check the amount and category.');
        return;
      }
      if (editingExpense) {
        await updateExpense({ ...editingExpense, ...parsed.data });
        pushToast({ message: 'Expense updated.', tone: 'positive' });
      } else {
        await addExpense(parsed.data);
        pushToast({ message: 'Expense saved.', tone: 'positive' });
      }
      closeQuickAdd();
      return;
    }

    if (tab === 'income') {
      const paise = parseAmountToPaise(amountStr);
      const parsed = incomeInputSchema.safeParse({
        amountPaise: paise ?? 0,
        categoryId,
        source: itemName.trim(),
        note: note.trim(),
        paymentMethod,
        localDate,
      });
      if (!parsed.success) {
        setError(parsed.error.issues[0]?.message ?? 'Please check the amount.');
        return;
      }
      await addIncome(parsed.data);
      pushToast({ message: 'Income recorded.', tone: 'positive' });
      closeQuickAdd();
      return;
    }

    // Todo tab
    const parsedTodo = todoInputSchema.safeParse({
      title: todoTitle,
      notes: todoNotes,
      dueDate: localDate,
      dueTime: todoTime ? todoTime : null,
      priority: todoPriority,
      categoryId: todoCatId || null,
    });
    if (!parsedTodo.success) {
      setError(parsedTodo.error.issues[0]?.message ?? 'Please enter a task title.');
      return;
    }
    const repeatRule: RepeatRule =
      repeatType === 'chosen_days'
        ? { type: 'chosen_days', days: repeatDays.length ? repeatDays : [1] }
        : repeatType === 'monthly'
          ? { type: 'monthly', dayOfMonth: Number(localDate.split('-')[2]) }
          : { type: repeatType };

    await addTodo({
      ...parsedTodo.data,
      repeatRule,
    });
    pushToast({ message: 'Task added to your daybook.', tone: 'positive' });
    closeQuickAdd();
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 backdrop-blur-sm sm:p-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={closeQuickAdd}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={editingExpense ? 'Edit expense' : 'Quick add entry'}
            initial={{ y: 40, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 40, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 360, damping: 32 }}
            onClick={(e) => e.stopPropagation()}
            className="bg-[var(--bg-elevated)] border border-[var(--surface-border-strong)] shadow-[var(--shadow-float)] w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl max-h-[92dvh] overflow-y-auto p-5 safe-pb"
          >
            {/* Header & Tabs */}
            <div className="flex items-center justify-between gap-2 mb-4">
              {editingExpense ? (
                <h2 className="font-serif-display text-xl font-semibold">Edit expense</h2>
              ) : (
                <div className="flex p-1 rounded-2xl bg-black/5 dark:bg-white/5 border border-[var(--surface-border)]">
                  {(['expense', 'income', 'todo'] as const).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => {
                        setTab(t);
                        setError('');
                      }}
                      className={`px-3.5 py-2 rounded-xl text-xs font-semibold capitalize transition-colors min-h-[38px] ${
                        tab === t
                          ? 'bg-[var(--surface-solid)] text-[var(--text)] shadow-sm'
                          : 'text-[var(--text-muted)] hover:text-[var(--text)]'
                      }`}
                    >
                      {t === 'todo' ? 'To-do' : t}
                    </button>
                  ))}
                </div>
              )}

              <div className="flex items-center gap-1">
                {editingExpense && (
                  <button
                    type="button"
                    onClick={() => {
                      void deleteExpense(editingExpense.id);
                      closeQuickAdd();
                    }}
                    className="touch-target rounded-xl flex items-center justify-center text-[var(--danger)] hover:bg-[var(--danger-soft)]"
                    aria-label="Delete expense"
                  >
                    <Trash2 className="w-5 h-5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={closeQuickAdd}
                  className="touch-target rounded-xl flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text)]"
                  aria-label="Close quick add"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {tab !== 'todo' ? (
              <div className="space-y-4">
                {/* Large Amount Readout */}
                <div className="rounded-2xl border border-[var(--surface-border)] bg-[var(--bg-elevated)] px-4 py-3 flex items-center justify-between gap-2">
                  <div className="flex items-baseline gap-1.5 flex-1 min-w-0">
                    <span className="font-serif-display text-3xl text-[var(--text-muted)]">
                      {currencyMeta.symbol}
                    </span>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={amountStr}
                      onChange={(e) => {
                        const v = e.target.value;
                        if (/^\d*(\.\d{0,2})?$/.test(v)) {
                          setAmountStr(v);
                          setError('');
                        }
                      }}
                      placeholder="0"
                      aria-label="Amount"
                      className="w-full bg-transparent font-serif-display text-4xl font-semibold money-num outline-none text-[var(--text)] placeholder:text-[var(--text-muted)]/40"
                    />
                  </div>
                  {tab === 'expense' && (
                    <div className="flex rounded-xl p-0.5 bg-black/5 dark:bg-white/5 border border-[var(--surface-border)] shrink-0">
                      {(['need', 'want'] as const).map((nw) => (
                        <button
                          key={nw}
                          type="button"
                          onClick={() => setNeedOrWant(nw)}
                          className={`px-2.5 py-1.5 rounded-lg text-xs font-medium capitalize min-h-[34px] transition-colors ${
                            needOrWant === nw
                              ? nw === 'need'
                                ? 'bg-[var(--positive-fill)] text-white'
                                : 'bg-[var(--accent)] text-white'
                              : 'text-[var(--text-muted)]'
                          }`}
                        >
                          {nw}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Category Chips */}
                <div className="flex flex-wrap gap-2">
                  {(tab === 'expense' ? expenseCategories : incomeCategories).map((cat) => {
                    const selected = categoryId === cat.id;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setCategoryId(cat.id)}
                        className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium border min-h-[40px] transition-all ${
                          selected
                            ? 'border-transparent text-white shadow-sm'
                            : 'border-[var(--surface-border)] bg-[var(--surface)] text-[var(--text)] hover:border-[var(--surface-border-strong)]'
                        }`}
                        style={selected ? { backgroundColor: cat.color } : undefined}
                      >
                        <CategoryIcon name={cat.icon} className="w-3.5 h-3.5" color={selected ? '#FFFFFF' : cat.color} />
                        <span>{cat.name}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Payment Method & Optional Details Toggle */}
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-1.5">
                    {PAYMENT_METHODS.map((pm) => (
                      <button
                        key={pm.id}
                        type="button"
                        onClick={() => setPaymentMethod(pm.id)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium border min-h-[36px] transition-colors ${
                          paymentMethod === pm.id
                            ? 'bg-[var(--accent-soft)] border-[var(--accent)] text-[var(--accent-text)]'
                            : 'border-[var(--surface-border)] text-[var(--text-muted)]'
                        }`}
                      >
                        {pm.label}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowDetails((s) => !s)}
                    className="text-xs font-medium text-[var(--accent-text)] px-2 py-1.5 min-h-[36px]"
                  >
                    {showDetails ? 'Hide details' : '+ Note / date'}
                  </button>
                </div>

                {/* Optional Item / Note / Date */}
                {showDetails && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                    <input
                      type="text"
                      value={itemName}
                      onChange={(e) => setItemName(e.target.value)}
                      placeholder={tab === 'expense' ? 'Item name (optional)' : 'Source (e.g. Monthly salary)'}
                      className="w-full min-h-[44px] px-3 rounded-xl border border-[var(--surface-border)] bg-[var(--bg-elevated)] text-sm outline-none focus:border-[var(--accent)]"
                    />
                    <input
                      type="date"
                      value={localDate}
                      onChange={(e) => setLocalDate(e.target.value)}
                      aria-label="Date"
                      className="w-full min-h-[44px] px-3 rounded-xl border border-[var(--surface-border)] bg-[var(--bg-elevated)] text-sm outline-none focus:border-[var(--accent)]"
                    />
                    <input
                      type="text"
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      placeholder="Short note (optional)"
                      className="w-full sm:col-span-2 min-h-[44px] px-3 rounded-xl border border-[var(--surface-border)] bg-[var(--bg-elevated)] text-sm outline-none focus:border-[var(--accent)]"
                    />
                  </div>
                )}

                {/* Large Custom Number Pad */}
                <div className="grid grid-cols-3 gap-2">
                  {KEYPAD.map((k) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => handlePad(k)}
                      className="min-h-[52px] rounded-2xl border border-[var(--surface-border)] bg-[var(--surface)] hover:bg-[var(--surface-strong)] active:scale-[0.97] transition-all font-serif-display text-xl font-medium flex items-center justify-center money-num"
                      aria-label={k === 'back' ? 'Backspace' : k === '.' ? 'Decimal point' : k}
                    >
                      {k === 'back' ? <Delete className="w-5 h-5" /> : k}
                    </button>
                  ))}
                </div>

                {error && (
                  <p className="text-xs font-medium text-[var(--danger)]" role="alert">
                    {error}
                  </p>
                )}

                <button
                  type="button"
                  onClick={() => void handleSave()}
                  className="w-full min-h-[52px] rounded-2xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white font-semibold text-base shadow-sm transition-colors"
                >
                  {editingExpense ? 'Save changes' : tab === 'expense' ? 'Save expense' : 'Save income'}
                </button>
              </div>
            ) : (
              /* To-do Quick Add */
              <div className="space-y-3.5">
                <input
                  type="text"
                  value={todoTitle}
                  onChange={(e) => {
                    setTodoTitle(e.target.value);
                    setError('');
                  }}
                  placeholder="What needs doing?"
                  autoFocus
                  className="w-full min-h-[48px] px-3.5 rounded-2xl border border-[var(--surface-border)] bg-[var(--bg-elevated)] text-base outline-none focus:border-[var(--accent)]"
                />

                <textarea
                  value={todoNotes}
                  onChange={(e) => setTodoNotes(e.target.value)}
                  placeholder="Notes (optional)"
                  rows={2}
                  className="w-full px-3.5 py-2.5 rounded-2xl border border-[var(--surface-border)] bg-[var(--bg-elevated)] text-sm outline-none focus:border-[var(--accent)] resize-none"
                />

                <div className="grid grid-cols-2 gap-2.5">
                  <label className="block">
                    <span className="text-xs text-[var(--text-muted)] block mb-1">Date</span>
                    <input
                      type="date"
                      value={localDate}
                      onChange={(e) => setLocalDate(e.target.value)}
                      className="w-full min-h-[44px] px-3 rounded-xl border border-[var(--surface-border)] bg-[var(--bg-elevated)] text-sm"
                    />
                  </label>
                  <label className="block">
                    <span className="text-xs text-[var(--text-muted)] block mb-1">Time (optional)</span>
                    <input
                      type="time"
                      value={todoTime}
                      onChange={(e) => setTodoTime(e.target.value)}
                      className="w-full min-h-[44px] px-3 rounded-xl border border-[var(--surface-border)] bg-[var(--bg-elevated)] text-sm"
                    />
                  </label>
                </div>

                <div>
                  <span className="text-xs text-[var(--text-muted)] block mb-1.5">Priority</span>
                  <div className="flex gap-2">
                    {(['low', 'medium', 'high'] as const).map((p) => (
                      <button
                        key={p}
                        type="button"
                        onClick={() => setTodoPriority(p)}
                        className={`flex-1 min-h-[40px] rounded-xl text-xs font-medium capitalize border transition-colors ${
                          todoPriority === p
                            ? 'bg-[var(--accent-soft)] border-[var(--accent)] text-[var(--accent-text)]'
                            : 'border-[var(--surface-border)] text-[var(--text-muted)]'
                        }`}
                      >
                        {p}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <span className="text-xs text-[var(--text-muted)] block mb-1.5">Repeat</span>
                  <select
                    value={repeatType}
                    onChange={(e) => setRepeatType(e.target.value as RepeatRule['type'])}
                    className="w-full min-h-[44px] px-3 rounded-xl border border-[var(--surface-border)] bg-[var(--bg-elevated)] text-sm"
                  >
                    <option value="none">Does not repeat</option>
                    <option value="daily">Every day</option>
                    <option value="weekdays">Weekdays (Mon–Fri)</option>
                    <option value="chosen_days">Chosen days of week</option>
                    <option value="weekly">Weekly</option>
                    <option value="monthly">Monthly</option>
                  </select>
                  {repeatType === 'chosen_days' && (
                    <div className="flex gap-1.5 mt-2">
                      {WEEKDAYS.map((d) => {
                        const active = repeatDays.includes(d.v);
                        return (
                          <button
                            key={d.v}
                            type="button"
                            onClick={() =>
                              setRepeatDays((prev) =>
                                prev.includes(d.v) ? prev.filter((x) => x !== d.v) : [...prev, d.v]
                              )
                            }
                            className={`flex-1 min-h-[38px] rounded-lg text-xs font-semibold border ${
                              active
                                ? 'bg-[var(--accent)] text-white border-transparent'
                                : 'border-[var(--surface-border)] text-[var(--text-muted)]'
                            }`}
                          >
                            {d.label}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div>
                  <span className="text-xs text-[var(--text-muted)] block mb-1.5">Category doodle</span>
                  <div className="flex flex-wrap gap-1.5">
                    {expenseCategories.slice(0, 8).map((c) => {
                      const active = todoCatId === c.id;
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => setTodoCatId(c.id)}
                          className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs border min-h-[36px] ${
                            active
                              ? 'text-white border-transparent'
                              : 'border-[var(--surface-border)] text-[var(--text-muted)]'
                          }`}
                          style={active ? { backgroundColor: c.color } : undefined}
                        >
                          <CategoryIcon name={c.icon} className="w-3.5 h-3.5" color={active ? '#FFF' : c.color} />
                          <span>{c.name}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {error && (
                  <p className="text-xs font-medium text-[var(--danger)]" role="alert">
                    {error}
                  </p>
                )}

                <button
                  type="button"
                  onClick={() => void handleSave()}
                  className="w-full min-h-[50px] rounded-2xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white font-semibold text-base"
                >
                  Add to-do
                </button>
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

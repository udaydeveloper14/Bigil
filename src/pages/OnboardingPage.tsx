import { Suspense, lazy, useState } from 'react';
import { ArrowRight, Check, Cloud, HardDrive, Plus, Sparkles } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useBigil } from '../context/BigilContext';
import { CURRENCIES, parseAmountToPaise } from '../lib/money';
import { CategoryIcon } from '../components/CategoryIcon';

const WelcomeScene3D = lazy(() => import('../components/three/WelcomeScene3D'));

export function OnboardingPage() {
  const {
    settings,
    categories,
    updateSettings,
    addTodo,
    user,
    supabaseReady,
    signInWithGoogle,
    today,
  } = useBigil();

  const [step, setStep] = useState(0);
  const [currency, setCurrency] = useState(settings.currency);
  const [budgetStr, setBudgetStr] = useState(String(Math.round(settings.monthlyBudgetPaise / 100)));
  const [selectedCatIds, setSelectedCatIds] = useState<string[]>(
    categories.filter((c) => c.kind === 'expense').map((c) => c.id)
  );
  const [todoDraft, setTodoDraft] = useState('');
  const [starterTodos, setStarterTodos] = useState<string[]>([]);

  const expenseCats = categories.filter((c) => c.kind === 'expense');

  const finish = async () => {
    const parsedBudget = parseAmountToPaise(budgetStr) ?? 0;
    await updateSettings({
      currency,
      monthlyBudgetPaise: parsedBudget,
      onboardingCompleted: true,
    });
    for (const title of starterTodos) {
      await addTodo({
        title,
        notes: '',
        dueDate: today,
        dueTime: null,
        priority: 'medium',
        categoryId: selectedCatIds[0] ?? null,
        repeatRule: { type: 'none' },
      });
    }
  };

  const addDraftTodo = () => {
    const trimmed = todoDraft.trim();
    if (!trimmed) return;
    setStarterTodos((prev) => [...prev, trimmed]);
    setTodoDraft('');
  };

  return (
    <div className="min-h-dvh flex items-center justify-center px-4 py-8 relative">
      <div className="bigil-backdrop" aria-hidden="true" />
      <div className="bigil-grain" aria-hidden="true" />

      <div className="w-full max-w-xl glass-strong rounded-3xl p-6 sm:p-8">
        {/* Progress bar */}
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-[var(--accent)] flex items-center justify-center text-white font-serif-display font-semibold">
              B
            </div>
            <span className="font-serif-display text-lg font-semibold">Bigil</span>
          </div>
          {step > 0 && (
            <button
              type="button"
              onClick={() => void finish()}
              className="text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text)] min-h-[36px] px-2"
            >
              Skip setup
            </button>
          )}
        </div>

        <div className="flex gap-1.5 mb-6" aria-hidden="true">
          {[0, 1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className={`h-1 flex-1 rounded-full transition-colors ${
                i <= step ? 'bg-[var(--accent)]' : 'bg-black/10 dark:bg-white/10'
              }`}
            />
          ))}
        </div>

        <AnimatePresence mode="wait">
          {step === 0 && (
            <motion.div
              key="welcome"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              className="text-center"
            >
              <Suspense fallback={<div className="h-64 sm:h-72" />}>
                <WelcomeScene3D className="w-full h-56 sm:h-64 mx-auto" />
              </Suspense>
              <h1 className="font-serif-display text-3xl sm:text-4xl font-semibold tracking-tight mt-2">
                A calmer place for your money and days.
              </h1>
              <p className="text-sm sm:text-base text-[var(--text-muted)] mt-3 max-w-md mx-auto leading-relaxed">
                Bigil tracks expenses in under five seconds, organizes daily to-dos as doodle notes,
                and keeps working even when you are offline.
              </p>

              <div className="mt-7 space-y-2.5">
                {supabaseReady && !user && (
                  <button
                    type="button"
                    onClick={() => void signInWithGoogle()}
                    className="w-full min-h-[50px] rounded-2xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white font-semibold flex items-center justify-center gap-2 transition-colors"
                  >
                    <Cloud className="w-4 h-4" />
                    <span>Continue with Google</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className={`w-full min-h-[50px] rounded-2xl font-semibold flex items-center justify-center gap-2 transition-colors ${
                    supabaseReady && !user
                      ? 'border border-[var(--surface-border-strong)] bg-[var(--surface)] text-[var(--text)] hover:bg-[var(--surface-strong)]'
                      : 'bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white'
                  }`}
                >
                  {!supabaseReady && <HardDrive className="w-4 h-4" />}
                  <span>{user ? 'Set up my daybook' : 'Start on this device'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                {!supabaseReady && (
                  <p className="text-xs text-[var(--text-muted)] pt-1">
                    Works offline on this device immediately. You can connect Google cloud sync later in Me.
                  </p>
                )}
              </div>
            </motion.div>
          )}

          {step === 1 && (
            <motion.div
              key="currency"
              initial={{ opacity: 0, x: 16 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -16 }}
              className="space-y-5"
            >
              <div>
                <h2 className="font-serif-display text-2xl sm:text-3xl font-semibold">Pick your currency</h2>
                <p className="text-sm text-[var(--text-muted)] mt-1">
                  All amounts are stored safely as exact integer paise (or cents).
                </p>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {CURRENCIES.map((c) => {
                  const active = currency === c.code;
                  return (
                    <button
                      key={c.code}
                      type="button"
                      onClick={() => setCurrency(c.code)}
                      className={`p-3.5 rounded-2xl border text-left transition-all min-h-[68px] ${
                        active
                          ? 'bg-[var(--accent-soft)] border-[var(--accent)] text-[var(--text)]'
                          : 'border-[var(--surface-border)] bg-[var(--surface)] hover:border-[var(--surface-border-strong)]'
                      }`}
                    >
                      <span className="font-serif-display text-2xl font-semibold block">{c.symbol}</span>
                      <span className="text-xs text-[var(--text-muted)]">{c.code}</span>
                    </button>
                  );
                })}
              </div>
              <div className="flex gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="flex-1 min-h-[48px] rounded-2xl bg-[var(--accent)] text-white font-semibold"
                >
                  Continue
                </button>
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="px-4 min-h-[48px] rounded-2xl border border-[var(--surface-border)] text-sm text-[var(--text-muted)]"
                >
                  Skip
                </button>
              </div>
            </motion.div>
          )}

          {step === 2 && (
            <motion.div
              key="budget"
              initial={{ opacity: 0, x: 16 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -16 }}
              className="space-y-5"
            >
              <div>
                <h2 className="font-serif-display text-2xl sm:text-3xl font-semibold">Monthly spending goal</h2>
                <p className="text-sm text-[var(--text-muted)] mt-1">
                  Bigil will gently warn you at 80% and 100%, never shaming you.
                </p>
              </div>
              <div className="rounded-2xl border border-[var(--surface-border)] bg-[var(--bg-elevated)] px-4 py-4 flex items-center gap-2">
                <span className="font-serif-display text-3xl text-[var(--text-muted)]">
                  {CURRENCIES.find((c) => c.code === currency)?.symbol ?? '₹'}
                </span>
                <input
                  type="text"
                  inputMode="decimal"
                  value={budgetStr}
                  onChange={(e) => {
                    if (/^\d*(\.\d{0,2})?$/.test(e.target.value)) setBudgetStr(e.target.value);
                  }}
                  placeholder="25000"
                  aria-label="Monthly budget amount"
                  className="w-full bg-transparent font-serif-display text-4xl font-semibold money-num outline-none"
                />
              </div>
              <div className="flex flex-wrap gap-2">
                {['10000', '20000', '25000', '40000', '60000'].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setBudgetStr(preset)}
                    className="px-3.5 py-2 rounded-xl border border-[var(--surface-border)] bg-[var(--surface)] text-xs font-medium money-num min-h-[38px]"
                  >
                    {CURRENCIES.find((c) => c.code === currency)?.symbol ?? '₹'}
                    {Number(preset).toLocaleString('en-IN')}
                  </button>
                ))}
              </div>
              <div className="flex gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setStep(3)}
                  className="flex-1 min-h-[48px] rounded-2xl bg-[var(--accent)] text-white font-semibold"
                >
                  Continue
                </button>
                <button
                  type="button"
                  onClick={() => setStep(3)}
                  className="px-4 min-h-[48px] rounded-2xl border border-[var(--surface-border)] text-sm text-[var(--text-muted)]"
                >
                  Skip
                </button>
              </div>
            </motion.div>
          )}

          {step === 3 && (
            <motion.div
              key="categories"
              initial={{ opacity: 0, x: 16 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -16 }}
              className="space-y-5"
            >
              <div>
                <h2 className="font-serif-display text-2xl sm:text-3xl font-semibold">Starter categories</h2>
                <p className="text-sm text-[var(--text-muted)] mt-1">
                  These are ready to go. You can rename, recolor, or add more anytime in Me.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {expenseCats.map((c) => {
                  const selected = selectedCatIds.includes(c.id);
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() =>
                        setSelectedCatIds((prev) =>
                          prev.includes(c.id) ? prev.filter((id) => id !== c.id) : [...prev, c.id]
                        )
                      }
                      className={`inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl border text-sm font-medium min-h-[44px] transition-all ${
                        selected
                          ? 'text-white border-transparent'
                          : 'border-[var(--surface-border)] bg-[var(--surface)] text-[var(--text-muted)]'
                      }`}
                      style={selected ? { backgroundColor: c.color } : undefined}
                    >
                      <CategoryIcon name={c.icon} className="w-4 h-4" color={selected ? '#FFF' : c.color} />
                      <span>{c.name}</span>
                      {selected && <Check className="w-3.5 h-3.5" />}
                    </button>
                  );
                })}
              </div>
              <div className="flex gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setStep(4)}
                  className="flex-1 min-h-[48px] rounded-2xl bg-[var(--accent)] text-white font-semibold"
                >
                  Continue
                </button>
                <button
                  type="button"
                  onClick={() => setStep(4)}
                  className="px-4 min-h-[48px] rounded-2xl border border-[var(--surface-border)] text-sm text-[var(--text-muted)]"
                >
                  Skip
                </button>
              </div>
            </motion.div>
          )}

          {step === 4 && (
            <motion.div
              key="todos"
              initial={{ opacity: 0, x: 16 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -16 }}
              className="space-y-5"
            >
              <div>
                <h2 className="font-serif-display text-2xl sm:text-3xl font-semibold">Add a first to-do</h2>
                <p className="text-sm text-[var(--text-muted)] mt-1">
                  Tasks appear as hand-drawn sticky notes you can tick off with a scribble.
                </p>
              </div>

              <div className="flex gap-2">
                <input
                  type="text"
                  value={todoDraft}
                  onChange={(e) => setTodoDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      addDraftTodo();
                    }
                  }}
                  placeholder="e.g. Review monthly bills"
                  className="flex-1 min-h-[48px] px-3.5 rounded-2xl border border-[var(--surface-border)] bg-[var(--bg-elevated)] text-sm outline-none focus:border-[var(--accent)]"
                />
                <button
                  type="button"
                  onClick={addDraftTodo}
                  className="min-w-[48px] min-h-[48px] rounded-2xl bg-[var(--accent-soft)] text-[var(--accent-text)] flex items-center justify-center"
                  aria-label="Add task"
                >
                  <Plus className="w-5 h-5" />
                </button>
              </div>

              {starterTodos.length > 0 && (
                <ul className="space-y-2">
                  {starterTodos.map((t, i) => (
                    <li
                      key={`${t}-${i}`}
                      className="px-3.5 py-2.5 rounded-xl bg-[var(--surface)] border border-[var(--surface-border)] text-sm flex items-center gap-2"
                    >
                      <Sparkles className="w-4 h-4 text-[var(--accent)]" />
                      <span>{t}</span>
                    </li>
                  ))}
                </ul>
              )}

              <div className="flex gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => void finish()}
                  className="flex-1 min-h-[50px] rounded-2xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white font-semibold"
                >
                  Open Bigil
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

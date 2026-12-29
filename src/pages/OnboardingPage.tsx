import { Suspense, lazy, useEffect, useState } from 'react';
import { ArrowRight, Check, Cloud, MessageSquareText, Plus, ShieldCheck, Sparkles } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useBigil } from '../context/BigilContext';
import { CURRENCIES, parseAmountToPaise } from '../lib/money';
import { isNativeSmsAvailable, requestSmsPermission } from '../lib/smsBridge';
import { CategoryIcon } from '../components/CategoryIcon';
import { BigilLogo } from '../components/BigilLogo';
import { DnaInlineLoader } from '../components/DnaInlineLoader';
import { AvatarPicker } from '../components/ProfileAvatar';

const WelcomeScene3D = lazy(() => import('../components/three/WelcomeScene3D'));

const GOAL_OPTIONS = [
  { id: 'save', label: 'Build savings' },
  { id: 'budget', label: 'Stick to budget' },
  { id: 'track', label: 'Track daily spends' },
  { id: 'debt', label: 'Cut unnecessary wants' },
] as const;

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
    pushToast,
  } = useBigil();

  const [step, setStep] = useState(() => (user ? 1 : 0));
  const [displayName, setDisplayName] = useState(settings.displayName ?? '');
  const [ageStr, setAgeStr] = useState(settings.age ? String(settings.age) : '');
  const [primaryGoal, setPrimaryGoal] = useState<'save' | 'budget' | 'debt' | 'track' | ''>(
    settings.primaryGoal || 'budget'
  );
  const [avatarUrl, setAvatarUrl] = useState(settings.avatarUrl || 'preset:copper');
  const [currency, setCurrency] = useState(settings.currency);
  const [budgetStr, setBudgetStr] = useState(String(Math.round(settings.monthlyBudgetPaise / 100)));
  const [selectedCatIds, setSelectedCatIds] = useState<string[]>(
    categories.filter((c) => c.kind === 'expense').map((c) => c.id)
  );
  const [todoDraft, setTodoDraft] = useState('');
  const [starterTodos, setStarterTodos] = useState<string[]>([]);
  const [smsEnabled, setSmsEnabled] = useState(false);

  const expenseCats = categories.filter((c) => c.kind === 'expense');
  const nativeSms = isNativeSmsAvailable();

  // Existing users whose cloud profile already completed onboarding skip straight into Today via App.tsx.
  // New Google sign-ins land gently on Step 1 (Profile setup) prefilled with their Google name!
  useEffect(() => {
    if (user && step === 0) {
      const metaName = (user.user_metadata?.full_name || user.user_metadata?.name || '') as string;
      if (metaName && !displayName) setDisplayName(metaName);
      setStep(1);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, step]);

  const finish = async () => {
    const parsedBudget = parseAmountToPaise(budgetStr) ?? 0;
    const parsedAge = ageStr.trim() ? Number.parseInt(ageStr, 10) : null;
    await updateSettings({
      displayName: displayName.trim(),
      age: parsedAge && parsedAge >= 10 && parsedAge <= 120 ? parsedAge : null,
      primaryGoal,
      avatarUrl,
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

  const handleProfileNext = () => {
    if (!displayName.trim()) {
      pushToast({ message: 'Please enter your name so Bigil can personalize your daybook.', tone: 'warning' });
      return;
    }
    const parsedAge = ageStr.trim() ? Number.parseInt(ageStr, 10) : null;
    if (ageStr.trim() && (!parsedAge || parsedAge < 10 || parsedAge > 120)) {
      pushToast({ message: 'Please enter a valid age between 10 and 120.', tone: 'warning' });
      return;
    }
    setStep(2);
  };

  const handleEnableSms = async () => {
    const ok = await requestSmsPermission();
    setSmsEnabled(ok);
    pushToast({
      message: ok ? 'SMS bank alerts enabled — you review every entry before saving.' : 'You can enable SMS scanning anytime in Money.',
      tone: ok ? 'positive' : 'neutral',
    });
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

      <div className="w-full max-w-xl glass-strong rounded-3xl p-6 sm:p-8">
        {/* Header */}
        <div className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-2.5">
            <BigilLogo size={34} />
            <span className="font-serif-display text-lg font-semibold">Bigil</span>
          </div>
          {step >= 2 && (
            <button
              type="button"
              onClick={() => void finish()}
              className="text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text)] min-h-[36px] px-2"
            >
              Skip rest
            </button>
          )}
        </div>

        {/* Progress indicator */}
        <div className="flex gap-1.5 mb-6" aria-hidden="true">
          {[0, 1, 2, 3, 4, 5, 6].map((i) => (
            <div
              key={i}
              className={`h-1 flex-1 rounded-full transition-colors ${
                i <= step ? 'bg-[var(--accent)]' : 'bg-black/10 dark:bg-white/10'
              }`}
            />
          ))}
        </div>

        <AnimatePresence mode="wait">
          {/* Step 0: LOGIN FIRST (Existing users jump straight to Today; new users go to Profile Signup) */}
          {step === 0 && (
            <motion.div
              key="login-first"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              className="text-center"
            >
              <Suspense
                fallback={
                  <div className="h-52 sm:h-60 flex items-center justify-center">
                    <DnaInlineLoader size="md" label="Preparing Bigil…" />
                  </div>
                }
              >
                <WelcomeScene3D className="w-full h-52 sm:h-60 mx-auto" />
              </Suspense>

              <h1 className="font-serif-display text-3xl sm:text-4xl font-semibold tracking-tight mt-2">
                Your money, calm and clear.
              </h1>
              <p className="text-sm sm:text-base text-[var(--text-muted)] mt-2.5 max-w-md mx-auto leading-relaxed">
                Sign in with Google to continue your existing daybook or create your personal profile in seconds.
              </p>

              <div className="mt-7 space-y-3">
                <button
                  type="button"
                  onClick={() => void signInWithGoogle()}
                  className="btn-apple-primary w-full min-h-[52px] rounded-2xl font-semibold text-base flex items-center justify-center gap-2.5"
                >
                  <Cloud className="w-4 h-4" />
                  <span>{supabaseReady ? 'Continue with Google' : 'Set up Google Sync'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="btn-apple-glass w-full min-h-[46px] rounded-2xl text-sm font-medium text-[var(--text-muted)] flex items-center justify-center gap-1.5"
                >
                  <span>Create offline profile</span>
                  <ArrowRight className="w-4 h-4" />
                </button>

                <p className="text-[11px] text-[var(--text-muted)] flex items-center justify-center gap-1.5 pt-1">
                  <ShieldCheck className="w-3.5 h-3.5 text-[var(--positive)]" />
                  Private per account · Zero ads · Works offline
                </p>
              </div>
            </motion.div>
          )}

          {/* Step 1: NEW USER PROFILE SIGNUP (Avatar / Photo, Name, Age, Goal) */}
          {step === 1 && (
            <motion.div
              key="profile"
              initial={{ opacity: 0, x: 16 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -16 }}
              className="space-y-5"
            >
              <div>
                <h2 className="font-serif-display text-2xl sm:text-3xl font-semibold">Set up your profile</h2>
                <p className="text-sm text-[var(--text-muted)] mt-1">
                  Personalizes your greeting and Bigil AI guidance.
                </p>
              </div>

              <AvatarPicker
                value={avatarUrl}
                name={displayName}
                email={user?.email}
                onChange={setAvatarUrl}
              />

              <div className="grid grid-cols-1 sm:grid-cols-[1fr_110px] gap-3">
                <label className="block">
                  <span className="text-xs font-medium text-[var(--text-muted)] block mb-1">Your name *</span>
                  <input
                    type="text"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="e.g. Uday Kumar"
                    className="bigil-input text-sm"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-[var(--text-muted)] block mb-1">Age</span>
                  <input
                    type="number"
                    min={10}
                    max={120}
                    value={ageStr}
                    onChange={(e) => setAgeStr(e.target.value)}
                    placeholder="22"
                    className="bigil-input text-sm money-num"
                  />
                </label>
              </div>

              <div>
                <span className="text-xs font-medium text-[var(--text-muted)] block mb-1.5">Main goal</span>
                <div className="grid grid-cols-2 gap-2">
                  {GOAL_OPTIONS.map((g) => {
                    const active = primaryGoal === g.id;
                    return (
                      <button
                        key={g.id}
                        type="button"
                        onClick={() => setPrimaryGoal(g.id)}
                        className={`min-h-[44px] px-3 rounded-2xl border text-xs font-medium transition-colors ${
                          active
                            ? 'bg-[var(--accent-soft)] border-[var(--accent)] text-[var(--accent-text)]'
                            : 'border-[var(--surface-border)] bg-[var(--surface)] text-[var(--text-muted)]'
                        }`}
                      >
                        {g.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <button
                type="button"
                onClick={handleProfileNext}
                className="btn-apple-primary w-full min-h-[48px] rounded-2xl font-semibold"
              >
                Continue
              </button>
            </motion.div>
          )}

          {/* Step 2: Currency */}
          {step === 2 && (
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
                  Stored as exact integer paise so totals never drift.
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
                  onClick={() => setStep(3)}
                  className="btn-apple-primary flex-1 min-h-[48px] rounded-2xl font-semibold"
                >
                  Continue
                </button>
                <button
                  type="button"
                  onClick={() => setStep(3)}
                  className="btn-apple-glass px-4 min-h-[48px] rounded-2xl text-sm text-[var(--text-muted)]"
                >
                  Skip
                </button>
              </div>
            </motion.div>
          )}

          {/* Step 3: Monthly Budget */}
          {step === 3 && (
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
                  Bigil gently alerts you at 80% and 100%, never shaming you.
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
                    className="btn-apple-glass px-3.5 py-2 rounded-full text-xs font-medium money-num min-h-[38px]"
                  >
                    {CURRENCIES.find((c) => c.code === currency)?.symbol ?? '₹'}
                    {Number(preset).toLocaleString('en-IN')}
                  </button>
                ))}
              </div>
              <div className="flex gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setStep(4)}
                  className="btn-apple-primary flex-1 min-h-[48px] rounded-2xl font-semibold"
                >
                  Continue
                </button>
                <button
                  type="button"
                  onClick={() => setStep(4)}
                  className="btn-apple-glass px-4 min-h-[48px] rounded-2xl text-sm text-[var(--text-muted)]"
                >
                  Skip
                </button>
              </div>
            </motion.div>
          )}

          {/* Step 4: Categories */}
          {step === 4 && (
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
                  Rename, recolor, or add more anytime in Me.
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
                      className={`inline-flex items-center gap-2 px-3.5 py-2.5 rounded-2xl border text-sm font-medium min-h-[44px] transition-all ${
                        selected
                          ? 'text-white border-transparent shadow-sm'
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
                  onClick={() => setStep(5)}
                  className="btn-apple-primary flex-1 min-h-[48px] rounded-2xl font-semibold"
                >
                  Continue
                </button>
                <button
                  type="button"
                  onClick={() => setStep(5)}
                  className="btn-apple-glass px-4 min-h-[48px] rounded-2xl text-sm text-[var(--text-muted)]"
                >
                  Skip
                </button>
              </div>
            </motion.div>
          )}

          {/* Step 5: Optional Smart SMS Tracking */}
          {step === 5 && (
            <motion.div
              key="sms"
              initial={{ opacity: 0, x: 16 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -16 }}
              className="space-y-5"
            >
              <div className="w-12 h-12 rounded-2xl bg-[var(--accent-soft)] flex items-center justify-center text-[var(--accent-text)]">
                <MessageSquareText className="w-6 h-6" />
              </div>
              <div>
                <h2 className="font-serif-display text-2xl sm:text-3xl font-semibold">Smart SMS alerts</h2>
                <p className="text-sm text-[var(--text-muted)] mt-1 leading-relaxed">
                  {nativeSms
                    ? 'Bigil reads only completed bank & UPI debit/credit SMS locally on your phone — skipping loan offers, EMI reminders, spam, and OTPs.'
                    : 'On the Android APK, Bigil scans bank SMS locally. On web/iOS, you can paste any bank SMS inside Money.'}
                </p>
              </div>

              {nativeSms && (
                <button
                  type="button"
                  onClick={() => void handleEnableSms()}
                  className={`w-full min-h-[48px] rounded-2xl font-semibold text-sm flex items-center justify-center gap-2 ${
                    smsEnabled ? 'btn-apple-subtle' : 'btn-apple-glass'
                  }`}
                >
                  <ShieldCheck className="w-4 h-4" />
                  <span>{smsEnabled ? 'SMS permission granted' : 'Enable SMS scanning'}</span>
                </button>
              )}

              <div className="flex gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setStep(6)}
                  className="btn-apple-primary flex-1 min-h-[48px] rounded-2xl font-semibold"
                >
                  Continue
                </button>
                <button
                  type="button"
                  onClick={() => setStep(6)}
                  className="btn-apple-glass px-4 min-h-[48px] rounded-2xl text-sm text-[var(--text-muted)]"
                >
                  Skip
                </button>
              </div>
            </motion.div>
          )}

          {/* Step 6: First To-do */}
          {step === 6 && (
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
                  className="bigil-input flex-1 text-sm"
                />
                <button
                  type="button"
                  onClick={addDraftTodo}
                  className="btn-apple-subtle min-w-[48px] min-h-[44px] rounded-2xl flex items-center justify-center"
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

              <button
                type="button"
                onClick={() => void finish()}
                className="btn-apple-primary w-full min-h-[50px] rounded-2xl font-semibold"
              >
                Open Bigil
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

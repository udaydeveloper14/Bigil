import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowUp, Check, RotateCcw, ShieldCheck, SlidersHorizontal, Sparkles, X } from 'lucide-react';
import { useBigil } from '../context/BigilContext';
import { buildLedgerSnapshot, buildOfflineAdvisorReply } from '../lib/aiContext';
import {
  askFinanceMasterWithFailover,
  FREE_OPENROUTER_MODELS,
  getSavedOpenRouterKey,
  getSavedOpenRouterModel,
  loadChatHistory,
  saveChatHistory,
  setSavedOpenRouterKey,
  setSavedOpenRouterModel,
  type AdvisorMessage,
} from '../lib/openRouter';
import { formatPaise } from '../lib/money';
import { makeId } from '../lib/defaults';
import { DnaInlineLoader } from '../components/DnaInlineLoader';

const FinanceOrb3D = lazy(() => import('../components/three/FinanceOrb3D'));

const PROMPT_CHIPS = [
  'Audit my spending this month',
  "What's my safe daily budget?",
  'Where can I cut back and save?',
  'Check my need vs want ratio',
  'Review my tasks & streak rhythm',
];

function renderRichLines(text: string) {
  const lines = text.split('\n');
  return (
    <div className="space-y-1.5 text-sm leading-relaxed">
      {lines.map((raw, i) => {
        const line = raw.trim();
        if (!line) return <div key={i} className="h-1" />;
        const isBullet = line.startsWith('- ') || line.startsWith('* ');
        const content = isBullet ? line.slice(2) : line;

        const parts = content.split(/(\*\*[^*]+\*\*)/g);
        const nodes = parts.map((p, idx) =>
          p.startsWith('**') && p.endsWith('**') ? (
            <strong key={idx} className="font-semibold text-[var(--text)]">
              {p.slice(2, -2)}
            </strong>
          ) : (
            <span key={idx}>{p.replace(/^\*(.*)\*$/, '$1')}</span>
          )
        );

        if (isBullet) {
          return (
            <div key={i} className="flex gap-2 pl-1">
              <span className="text-[var(--accent)] mt-0.5 shrink-0">•</span>
              <p className="flex-1 money-num">{nodes}</p>
            </div>
          );
        }
        return (
          <p key={i} className="money-num">
            {nodes}
          </p>
        );
      })}
    </div>
  );
}

export function AdvisorPage() {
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
    isOnline,
    pushToast,
  } = useBigil();

  const [messages, setMessages] = useState<AdvisorMessage[]>(() => loadChatHistory());
  const [input, setInput] = useState('');
  const [thinking, setThinking] = useState(false);
  const [personalKey, setPersonalKey] = useState(() => getSavedOpenRouterKey());
  const [model, setModel] = useState(() => getSavedOpenRouterModel());
  const [configOpen, setConfigOpen] = useState(false);
  const [draftKey, setDraftKey] = useState(personalKey);
  const scrollEndRef = useRef<HTMLDivElement>(null);

  const snapshot = useMemo(
    () =>
      buildLedgerSnapshot({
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
      }),
    [today, settings, categories, expenses, income, budgets, recurring, todos, todoCompletions, streaks, tips]
  );

  useEffect(() => {
    saveChatHistory(messages);
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, thinking]);

  const sendQuestion = async (rawText: string) => {
    const q = rawText.trim();
    if (!q || thinking) return;
    setInput('');

    const userMsg: AdvisorMessage = {
      id: makeId('msg'),
      role: 'user',
      content: q,
      createdAt: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, userMsg]);
    setThinking(true);

    try {
      const remote = isOnline
        ? await askFinanceMasterWithFailover({
            ledgerContext: snapshot.contextText,
            history: messages,
            userQuestion: q,
            personalOpenRouterKey: personalKey,
            personalModel: model,
          })
        : null;

      if (remote) {
        setMessages((prev) => [
          ...prev,
          {
            id: makeId('msg'),
            role: 'assistant',
            content: remote.reply,
            createdAt: new Date().toISOString(),
            modelUsed: remote.modelUsed,
          },
        ]);
      } else {
        // Zero-error seamless fallback to live local analysis engine
        const localReply = buildOfflineAdvisorReply(q, snapshot, settings.currency);
        setMessages((prev) => [
          ...prev,
          {
            id: makeId('msg'),
            role: 'assistant',
            content: localReply,
            createdAt: new Date().toISOString(),
            modelUsed: 'Bigil Local Engine',
          },
        ]);
      }
    } finally {
      setThinking(false);
    }
  };

  const saveKey = () => {
    setSavedOpenRouterKey(draftKey);
    setPersonalKey(draftKey.trim());
    setSavedOpenRouterModel(model);
    setConfigOpen(false);
    pushToast({
      message: draftKey.trim()
        ? 'Personal fallback key saved securely on this device.'
        : 'Using Bigil built-in cloud gateway (OpenRouter + NVIDIA failover).',
      tone: 'positive',
    });
  };

  const savingsRatio = snapshot.monthIncomePaise > 0 ? snapshot.netSavedPaise / snapshot.monthIncomePaise : 0.25;

  return (
    <div className="space-y-4 pb-4">
      {/* Header Hero with 3D Finance Core Orb */}
      <header className="glass-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <Suspense
            fallback={
              <div className="w-20 h-20 flex items-center justify-center">
                <DnaInlineLoader size="sm" />
              </div>
            }
          >
            <FinanceOrb3D savingsRatio={savingsRatio} className="w-20 h-20 sm:w-24 sm:h-24 shrink-0" />
          </Suspense>
          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--accent-text)]">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Personal Finance Master</span>
            </div>
            <h1 className="font-serif-display text-2xl sm:text-3xl font-semibold tracking-tight mt-0.5">
              Bigil Advisor
            </h1>
            <p className="text-xs sm:text-sm text-[var(--text-muted)] mt-0.5 flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-[var(--positive)] shrink-0" />
              <span>
                {isOnline
                  ? 'Auto-failover active: OpenRouter → NVIDIA NIM → Local engine'
                  : 'Offline mode · Using live local ledger engine'}
              </span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              setDraftKey(personalKey);
              setConfigOpen(true);
            }}
            className="btn-apple-glass px-3.5 py-2 rounded-full text-xs font-medium inline-flex items-center gap-1.5 min-h-[40px]"
            aria-label="Advisor settings"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-[var(--text-muted)]" />
            <span>Options</span>
          </button>
          {messages.length > 0 && (
            <button
              type="button"
              onClick={() => setMessages([])}
              className="btn-apple-glass w-10 h-10 rounded-full flex items-center justify-center text-[var(--text-muted)]"
              aria-label="Clear chat"
              title="Clear conversation"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          )}
        </div>
      </header>

      {/* Live Snapshot Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <div className="glass-card px-4 py-3">
          <p className="text-[11px] text-[var(--text-muted)]">Month spent</p>
          <p className="font-serif-display text-lg font-semibold money-num">
            {formatPaise(snapshot.monthSpentPaise, settings.currency)}
          </p>
        </div>
        <div className="glass-card px-4 py-3">
          <p className="text-[11px] text-[var(--text-muted)]">Safe daily</p>
          <p className="font-serif-display text-lg font-semibold money-num text-[var(--positive)]">
            {snapshot.budgetPaise > 0 ? formatPaise(snapshot.safeDailyPaise, settings.currency) : '—'}
          </p>
        </div>
        <div className="glass-card px-4 py-3">
          <p className="text-[11px] text-[var(--text-muted)]">Top category</p>
          <p className="font-serif-display text-lg font-semibold truncate">{snapshot.topCategoryName}</p>
        </div>
        <div className="glass-card px-4 py-3">
          <p className="text-[11px] text-[var(--text-muted)]">Want share</p>
          <p className="font-serif-display text-lg font-semibold money-num text-[var(--accent-text)]">
            {snapshot.wantPct}%
          </p>
        </div>
      </div>

      {/* Chat Thread */}
      <section className="glass-card p-4 sm:p-5 flex flex-col min-h-[380px] max-h-[58dvh]">
        <div className="flex-1 overflow-y-auto space-y-3.5 pr-1">
          {messages.length === 0 ? (
            <div className="py-8 text-center space-y-4">
              <p className="font-serif-display text-xl font-semibold">
                Ask anything about your money &amp; habits.
              </p>
              <p className="text-xs sm:text-sm text-[var(--text-muted)] max-w-md mx-auto">
                No setup required — Bigil routes securely through our server gateway with automatic failover so you always get a crisp answer.
              </p>
              <div className="flex flex-wrap justify-center gap-2 pt-1">
                {PROMPT_CHIPS.map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => void sendQuestion(chip)}
                    className="btn-apple-subtle px-3.5 py-2 rounded-full text-xs font-medium min-h-[38px]"
                  >
                    {chip}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((m) => (
              <div key={m.id} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div
                  className={`max-w-[88%] sm:max-w-[78%] rounded-[22px] px-4 py-3 ${
                    m.role === 'user'
                      ? 'bg-[var(--accent)] text-white shadow-sm rounded-br-md'
                      : 'bg-[var(--bg-elevated)] border border-[var(--surface-border)] rounded-bl-md'
                  }`}
                >
                  {m.role === 'user' ? (
                    <p className="text-sm leading-relaxed">{m.content}</p>
                  ) : (
                    <>
                      {renderRichLines(m.content)}
                      {m.modelUsed && (
                        <p className="text-[10px] text-[var(--text-muted)] mt-2 pt-1.5 border-t border-[var(--surface-border)]">
                          {m.modelUsed}
                        </p>
                      )}
                    </>
                  )}
                </div>
              </div>
            ))
          )}

          {thinking && (
            <div className="flex justify-start">
              <div className="rounded-[22px] rounded-bl-md bg-[var(--bg-elevated)] border border-[var(--surface-border)] px-5 py-3">
                <DnaInlineLoader size="sm" label="Analyzing your ledger…" />
              </div>
            </div>
          )}
          <div ref={scrollEndRef} />
        </div>

        {/* Input Composer */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void sendQuestion(input);
          }}
          className="mt-4 pt-3 border-t border-[var(--surface-border)] flex items-center gap-2"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask Bigil Finance Master…"
            className="bigil-input flex-1 rounded-full text-sm"
          />
          <button
            type="submit"
            disabled={!input.trim() || thinking}
            aria-label="Send message"
            className="btn-apple-primary w-11 h-11 rounded-full flex items-center justify-center shrink-0 disabled:opacity-45"
          >
            <ArrowUp className="w-5 h-5" strokeWidth={2.2} />
          </button>
        </form>
      </section>

      {/* Optional Override Modal */}
      {configOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm"
          onClick={() => setConfigOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Advisor gateway settings"
            onClick={(e) => e.stopPropagation()}
            className="bg-[var(--bg-elevated)] border border-[var(--surface-border-strong)] shadow-[var(--shadow-float)] rounded-3xl p-6 max-w-md w-full space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-serif-display text-2xl font-semibold">AI gateway options</h2>
              <button
                type="button"
                onClick={() => setConfigOpen(false)}
                className="touch-target rounded-full flex items-center justify-center text-[var(--text-muted)]"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-[var(--text-muted)] leading-relaxed">
              Bigil already uses the built-in server gateway (<strong>OpenRouter → NVIDIA NIM → Local engine</strong>) so most users never need to paste a key. Optionally add your own OpenRouter key below as a personal fallback.
            </p>
            <label className="block">
              <span className="text-xs font-medium text-[var(--text-muted)] block mb-1">Optional personal OpenRouter key</span>
              <input
                type="password"
                value={draftKey}
                onChange={(e) => setDraftKey(e.target.value)}
                placeholder="sk-or-v1-... (optional)"
                className="bigil-input font-mono text-sm"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[var(--text-muted)] block mb-1">Preferred personal model</span>
              <select
                value={model}
                onChange={(e) => setModel(e.target.value)}
                className="bigil-select text-sm"
              >
                {FREE_OPENROUTER_MODELS.map((m) => (
                  <option key={m.id} value={m.id}>{m.label}</option>
                ))}
              </select>
            </label>
            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={() => setConfigOpen(false)}
                className="btn-apple-glass flex-1 min-h-[46px] rounded-2xl text-sm font-medium"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={saveKey}
                className="btn-apple-primary flex-1 min-h-[46px] rounded-2xl text-sm font-semibold inline-flex items-center justify-center gap-1.5"
              >
                <Check className="w-4 h-4" />
                Save
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

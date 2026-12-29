import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowUp, Check, Copy, Plus, Sparkles, SquarePen } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useBigil } from '../context/BigilContext';
import { buildLedgerSnapshot, buildOfflineAdvisorReply } from '../lib/aiContext';
import {
  askFinanceMasterWithFailover,
  getSavedOpenRouterKey,
  getSavedOpenRouterModel,
  loadChatHistory,
  saveChatHistory,
  type AdvisorMessage,
} from '../lib/openRouter';
import { makeId } from '../lib/defaults';
import { DnaInlineLoader } from '../components/DnaInlineLoader';

const PROMPT_CHIPS = [
  'Audit my spending',
  'Safe daily budget',
  'Where can I save?',
  'Need vs want check',
  'Task & streak review',
];

function renderRichLines(text: string) {
  const lines = text.split('\n');
  return (
    <div className="space-y-2 text-[15px] leading-[1.6] text-[var(--text)]">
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
            <div key={i} className="flex gap-2.5 pl-0.5">
              <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent)] mt-[9px] shrink-0" />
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

/**
 * Gemini-mobile-inspired full-screen AI Finance Master chat experience.
 * Clean, distraction-free, zero technical clutter, warm Bigil editorial palette.
 */
export function AdvisorPage() {
  const navigate = useNavigate();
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
  } = useBigil();

  const [messages, setMessages] = useState<AdvisorMessage[]>(() => loadChatHistory());
  const [input, setInput] = useState('');
  const [thinking, setThinking] = useState(false);
  const [showChipsMenu, setShowChipsMenu] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const scrollEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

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

  // Auto-grow composer textarea
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(120, el.scrollHeight)}px`;
  }, [input]);

  const sendQuestion = async (rawText: string) => {
    const q = rawText.trim();
    if (!q || thinking) return;
    setInput('');
    setShowChipsMenu(false);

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
            personalOpenRouterKey: getSavedOpenRouterKey(),
            personalModel: getSavedOpenRouterModel(),
          })
        : null;

      const reply = remote
        ? remote.reply
        : buildOfflineAdvisorReply(q, snapshot, settings.currency);

      setMessages((prev) => [
        ...prev,
        {
          id: makeId('msg'),
          role: 'assistant',
          content: reply,
          createdAt: new Date().toISOString(),
        },
      ]);
    } finally {
      setThinking(false);
    }
  };

  const copyText = (id: string, text: string) => {
    void navigator.clipboard?.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1500);
  };

  const firstName = settings.displayName?.trim().split(' ')[0] || '';

  return (
    <div className="fixed inset-0 z-40 lg:static lg:z-auto lg:h-[calc(100dvh-4.5rem)] flex flex-col bg-[var(--bg)]">
      {/* Minimal Gemini-Style Top Bar */}
      <header className="safe-pt px-3 sm:px-5 h-14 shrink-0 flex items-center justify-between border-b border-[var(--surface-border)]/70 bg-[var(--bg)]">
        <button
          type="button"
          onClick={() => navigate(-1)}
          aria-label="Go back"
          className="touch-target rounded-full flex items-center justify-center text-[var(--text)] hover:bg-black/5 dark:hover:bg-white/5 lg:invisible"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-[var(--accent)]" />
          <span className="font-serif-display text-lg font-semibold tracking-tight">Bigil AI</span>
        </div>

        <button
          type="button"
          onClick={() => {
            setMessages([]);
            setShowChipsMenu(false);
          }}
          aria-label="New chat"
          title="New chat"
          className="touch-target rounded-full flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-black/5 dark:hover:bg-white/5"
        >
          <SquarePen className="w-[18px] h-[18px]" />
        </button>
      </header>

      {/* Scrollable Conversation Area */}
      <div className="flex-1 overflow-y-auto px-4 sm:px-8 pt-6 pb-6 bigil-scroll">
        <div className="max-w-2xl mx-auto">
          {messages.length === 0 ? (
            <div className="min-h-[52dvh] flex flex-col items-center justify-center text-center px-2">
              {/* Warm Glowing Gemini-inspired Sparkle Emblem */}
              <div className="w-16 h-16 rounded-full bg-gradient-to-br from-[#E28A6C]/25 via-[#E0B050]/20 to-[#4E7C59]/20 flex items-center justify-center mb-5 shadow-[0_8px_28px_-10px_rgba(201,100,66,0.35)]">
                <Sparkles className="w-8 h-8 text-[var(--accent)]" strokeWidth={1.8} />
              </div>
              <h1 className="font-serif-display text-3xl sm:text-4xl font-semibold tracking-tight">
                {firstName ? `Hi ${firstName}` : 'Hello'}
              </h1>
              <p className="text-lg sm:text-xl text-[var(--text-muted)] font-serif-display mt-1">
                Where should we start today?
              </p>

              {/* Clean Starter Pills */}
              <div className="flex flex-wrap justify-center gap-2 mt-8 max-w-md">
                {PROMPT_CHIPS.map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => void sendQuestion(chip)}
                    className="btn-apple-glass px-4 py-2.5 rounded-full text-[13px] font-medium min-h-[40px]"
                  >
                    {chip}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-6 pb-4">
              {messages.map((m) =>
                m.role === 'user' ? (
                  <div key={m.id} className="flex justify-end">
                    <div className="max-w-[82%] rounded-[24px] rounded-br-[8px] px-4 py-3 bg-[var(--accent-soft)] border border-[var(--accent)]/15 text-[var(--text)] text-[15px] leading-relaxed">
                      {m.content}
                    </div>
                  </div>
                ) : (
                  <div key={m.id} className="flex items-start gap-3">
                    <div className="w-7 h-7 rounded-full bg-[var(--accent-soft)] flex items-center justify-center shrink-0 mt-0.5">
                      <Sparkles className="w-3.5 h-3.5 text-[var(--accent)]" />
                    </div>
                    <div className="flex-1 min-w-0 space-y-2">
                      {renderRichLines(m.content)}
                      <button
                        type="button"
                        onClick={() => copyText(m.id, m.content)}
                        className="inline-flex items-center gap-1 text-[11px] text-[var(--text-muted)] hover:text-[var(--text)] py-1"
                        aria-label="Copy reply"
                      >
                        {copiedId === m.id ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-[var(--positive)]" />
                            <span>Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            <span>Copy</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                )
              )}

              {thinking && (
                <div className="flex items-center gap-3 pt-1">
                  <div className="w-7 h-7 rounded-full bg-[var(--accent-soft)] flex items-center justify-center shrink-0">
                    <Sparkles className="w-3.5 h-3.5 text-[var(--accent)] animate-pulse" />
                  </div>
                  <DnaInlineLoader size="sm" />
                </div>
              )}
              <div ref={scrollEndRef} />
            </div>
          )}
        </div>
      </div>

      {/* Floating Bottom Composer Pill (Gemini Mobile Signature) */}
      <div className="px-3 sm:px-6 pt-2 safe-pb bg-[var(--bg)] shrink-0">
        <div className="max-w-2xl mx-auto relative">
          <AnimatePresence>
            {showChipsMenu && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 6 }}
                className="mb-2.5 flex flex-wrap gap-1.5"
              >
                {PROMPT_CHIPS.map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => void sendQuestion(chip)}
                    className="btn-apple-glass px-3.5 py-2 rounded-full text-xs font-medium min-h-[36px]"
                  >
                    {chip}
                  </button>
                ))}
              </motion.div>
            )}
          </AnimatePresence>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendQuestion(input);
            }}
            className="flex items-end gap-2 rounded-[28px] bg-[var(--surface-solid)] border border-[var(--surface-border-strong)] shadow-[0_8px_28px_-12px_rgba(31,30,29,0.18)] pl-2 pr-2 py-1.5"
          >
            <button
              type="button"
              onClick={() => setShowChipsMenu((v) => !v)}
              aria-label="Quick prompts"
              className="w-10 h-10 rounded-full flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-black/5 dark:hover:bg-white/5 shrink-0 transition-transform"
              style={{ transform: showChipsMenu ? 'rotate(45deg)' : undefined }}
            >
              <Plus className="w-5 h-5" />
            </button>

            <textarea
              ref={textareaRef}
              rows={1}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  void sendQuestion(input);
                }
              }}
              placeholder="Ask Bigil AI"
              className="flex-1 bg-transparent text-[15px] leading-snug py-2.5 px-1 outline-none resize-none max-h-[120px] text-[var(--text)] placeholder:text-[var(--text-muted)]"
            />

            <button
              type="submit"
              disabled={!input.trim() || thinking}
              aria-label="Send message"
              className="btn-apple-primary w-10 h-10 rounded-full flex items-center justify-center shrink-0 disabled:opacity-40"
            >
              <ArrowUp className="w-5 h-5" strokeWidth={2.2} />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

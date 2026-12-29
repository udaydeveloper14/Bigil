import { useMemo, useState } from 'react';
import { Check, MessageSquareText, RefreshCw, ShieldCheck, X } from 'lucide-react';
import type { NeedOrWant } from '../types';
import type { ParsedSmsTransaction } from '../lib/smsParser';
import { parseBankSms } from '../lib/smsParser';
import {
  isNativeSmsAvailable,
  loadPendingSms,
  markSmsHashHandled,
  savePendingSms,
  scanAndroidSmsForTransactions,
} from '../lib/smsBridge';
import { useBigil } from '../context/BigilContext';
import { formatPaise } from '../lib/money';
import { formatFriendlyDate } from '../lib/dates';

export function SmsReviewPanel() {
  const { today, settings, categories, addExpense, addIncome, pushToast } = useBigil();
  const [pending, setPending] = useState<ParsedSmsTransaction[]>(() => loadPendingSms());
  const [scanning, setScanning] = useState(false);
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pasteText, setPasteText] = useState('');
  const [edits, setEdits] = useState<Record<string, { merchant?: string; categoryId?: string; needOrWant?: NeedOrWant }>>({});

  const nativeAvailable = isNativeSmsAvailable();
  const expenseCats = useMemo(() => categories.filter((c) => !c.archived && (c.kind === 'expense' || c.kind === 'both')), [categories]);
  const incomeCats = useMemo(() => categories.filter((c) => !c.archived && (c.kind === 'income' || c.kind === 'both')), [categories]);

  const handleScan = async () => {
    setScanning(true);
    const res = await scanAndroidSmsForTransactions(14);
    setPending(res.totalPending);
    setScanning(false);
    if (res.error) {
      pushToast({ message: res.error, tone: 'warning' });
    } else if (res.added > 0) {
      pushToast({ message: `Found ${res.added} new bank/UPI ${res.added === 1 ? 'alert' : 'alerts'} to review.`, tone: 'positive' });
    } else {
      pushToast({ message: 'No new bank transactions found in recent SMS.' });
    }
  };

  const handleParsePaste = () => {
    const parsed = parseBankSms({ body: pasteText });
    if (!parsed) {
      pushToast({
        message: 'Could not detect a debit/credit amount (OTPs & promos are automatically skipped).',
        tone: 'warning',
      });
      return;
    }
    const next = [parsed, ...pending.filter((p) => p.hash !== parsed.hash)];
    savePendingSms(next);
    setPending(next);
    setPasteText('');
    setPasteOpen(false);
    pushToast({ message: `Detected ${parsed.kind === 'income' ? 'credit' : 'debit'}: ${formatPaise(parsed.amountPaise, settings.currency)}`, tone: 'positive' });
  };

  const approveItem = async (item: ParsedSmsTransaction) => {
    const override = edits[item.hash] ?? {};
    const merchant = (override.merchant ?? item.merchant).trim() || item.merchant;
    const categoryId = override.categoryId ?? item.suggestedCategoryId;
    const needOrWant = override.needOrWant ?? item.needOrWant;

    if (item.kind === 'expense') {
      await addExpense({
        amountPaise: item.amountPaise,
        categoryId,
        itemName: merchant,
        note: `From SMS (${item.sender})${item.accountLast4 ? ` · XX${item.accountLast4}` : ''}`,
        paymentMethod: item.paymentMethod,
        needOrWant,
        localDate: item.localDate,
        localTime: item.localTime,
      });
    } else {
      await addIncome({
        amountPaise: item.amountPaise,
        categoryId,
        source: merchant,
        note: `From SMS (${item.sender})`,
        paymentMethod: item.paymentMethod,
        localDate: item.localDate,
      });
    }

    markSmsHashHandled(item.hash);
    const next = pending.filter((p) => p.hash !== item.hash);
    savePendingSms(next);
    setPending(next);
    pushToast({ message: `Saved "${merchant}" to your ledger.`, tone: 'positive' });
  };

  const dismissItem = (hash: string) => {
    markSmsHashHandled(hash);
    const next = pending.filter((p) => p.hash !== hash);
    savePendingSms(next);
    setPending(next);
  };

  return (
    <section className="glass-card p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-2xl bg-[var(--accent-soft)] flex items-center justify-center text-[var(--accent-text)] shrink-0">
            <MessageSquareText className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-serif-display text-xl font-semibold">Smart SMS tracker</h2>
            <p className="text-xs text-[var(--text-muted)] flex items-center gap-1 mt-0.5">
              <ShieldCheck className="w-3.5 h-3.5 text-[var(--positive)]" />
              Parsed 100% on your device. OTPs &amp; personal chats are ignored.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {nativeAvailable && (
            <button
              type="button"
              onClick={() => void handleScan()}
              disabled={scanning}
              className="btn-apple-primary px-3.5 py-2 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 min-h-[40px]"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${scanning ? 'animate-spin' : ''}`} />
              <span>{scanning ? 'Scanning…' : 'Scan SMS'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setPasteOpen((v) => !v)}
            className="btn-apple-glass px-3.5 py-2 rounded-full text-xs font-medium min-h-[40px]"
          >
            {pasteOpen ? 'Cancel' : 'Paste bank SMS'}
          </button>
        </div>
      </div>

      {pasteOpen && (
        <div className="space-y-2.5 p-3.5 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--surface-border)]">
          <textarea
            value={pasteText}
            onChange={(e) => setPasteText(e.target.value)}
            rows={3}
            placeholder="Paste e.g. Rs. 450.00 debited from A/c XX1234 at SWIGGY via UPI on 29-12-26..."
            className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--surface-border)] bg-[var(--surface-solid)] text-sm outline-none focus:border-[var(--accent)] resize-none"
          />
          <button
            type="button"
            onClick={handleParsePaste}
            className="btn-apple-primary px-4 py-2 rounded-xl text-xs font-semibold min-h-[40px]"
          >
            Extract transaction
          </button>
        </div>
      )}

      {pending.length > 0 ? (
        <div className="space-y-3">
          {pending.map((item) => {
            const ov = edits[item.hash] ?? {};
            const cats = item.kind === 'income' ? incomeCats : expenseCats;
            const currentCat = ov.categoryId ?? item.suggestedCategoryId;
            const currentName = ov.merchant ?? item.merchant;
            const currentNW = ov.needOrWant ?? item.needOrWant;

            return (
              <div
                key={item.hash}
                className="p-4 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--surface-border)] space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-semibold uppercase ${
                        item.kind === 'income'
                          ? 'bg-[var(--positive-soft)] text-[var(--positive)]'
                          : 'bg-[var(--accent-soft)] text-[var(--accent-text)]'
                      }`}
                    >
                      {item.kind === 'income' ? 'Credit' : 'Debit'}
                    </span>
                    <span className="text-xs text-[var(--text-muted)]">
                      {formatFriendlyDate(item.localDate, today)} · {item.paymentMethod.toUpperCase()}
                    </span>
                  </div>
                  <span className="font-serif-display text-lg font-semibold money-num">
                    {item.kind === 'income' ? '+' : ''}
                    {formatPaise(item.amountPaise, settings.currency)}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <input
                    type="text"
                    value={currentName}
                    onChange={(e) =>
                      setEdits((prev) => ({ ...prev, [item.hash]: { ...prev[item.hash], merchant: e.target.value } }))
                    }
                    aria-label="Expense name"
                    className="bigil-input text-sm"
                  />
                  <select
                    value={currentCat}
                    onChange={(e) =>
                      setEdits((prev) => ({ ...prev, [item.hash]: { ...prev[item.hash], categoryId: e.target.value } }))
                    }
                    aria-label="Category"
                    className="bigil-select text-sm"
                  >
                    {cats.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                  {item.kind === 'expense' && (
                    <select
                      value={currentNW}
                      onChange={(e) =>
                        setEdits((prev) => ({ ...prev, [item.hash]: { ...prev[item.hash], needOrWant: e.target.value as NeedOrWant } }))
                      }
                      aria-label="Need or want"
                      className="bigil-select text-sm"
                    >
                      <option value="need">Need</option>
                      <option value="want">Want</option>
                    </select>
                  )}
                </div>

                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => dismissItem(item.hash)}
                    className="btn-apple-glass px-3 py-1.5 rounded-full text-xs font-medium text-[var(--text-muted)] inline-flex items-center gap-1 min-h-[38px]"
                  >
                    <X className="w-3.5 h-3.5" /> Ignore
                  </button>
                  <button
                    type="button"
                    onClick={() => void approveItem(item)}
                    className="btn-apple-primary px-4 py-1.5 rounded-full text-xs font-semibold inline-flex items-center gap-1 min-h-[38px]"
                  >
                    <Check className="w-3.5 h-3.5" /> Approve &amp; save
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <p className="text-xs text-[var(--text-muted)]">
          {nativeAvailable
            ? 'Tap "Scan SMS" to pull recent debit/credit alerts for your review — nothing is saved until you approve.'
            : 'On Android APK, Bigil scans bank SMS automatically. On web/iOS, tap "Paste bank SMS" anytime to test the smart parser!'}
        </p>
      )}
    </section>
  );
}

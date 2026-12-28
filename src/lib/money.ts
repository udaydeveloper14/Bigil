export interface CurrencyOption {
  code: string;
  symbol: string;
  label: string;
  locale: string;
}

export const CURRENCIES: CurrencyOption[] = [
  { code: 'INR', symbol: '₹', label: 'Indian Rupee', locale: 'en-IN' },
  { code: 'USD', symbol: '$', label: 'US Dollar', locale: 'en-US' },
  { code: 'EUR', symbol: '€', label: 'Euro', locale: 'en-IE' },
  { code: 'GBP', symbol: '£', label: 'British Pound', locale: 'en-GB' },
  { code: 'SGD', symbol: 'S$', label: 'Singapore Dollar', locale: 'en-SG' },
  { code: 'AED', symbol: 'د.إ', label: 'UAE Dirham', locale: 'en-AE' },
];

export function getCurrencyMeta(code: string): CurrencyOption {
  return CURRENCIES.find((c) => c.code === code) ?? CURRENCIES[0];
}

/**
 * Converts a user-entered decimal string (e.g. "125.50" or "2500") into integer paise.
 * Avoids floating-point multiplication errors using string splitting.
 */
export function parseAmountToPaise(input: string): number | null {
  const cleaned = input.replace(/[₹$,\s]/g, '').trim();
  if (!cleaned || !/^\d+(\.\d{0,2})?$/.test(cleaned)) return null;
  const [wholePart, fracPart = ''] = cleaned.split('.');
  const whole = Number.parseInt(wholePart, 10);
  const frac = Number.parseInt(fracPart.padEnd(2, '0').slice(0, 2), 10);
  if (!Number.isFinite(whole) || !Number.isFinite(frac)) return null;
  const total = whole * 100 + frac;
  if (!Number.isSafeInteger(total) || total < 0) return null;
  return total;
}

/**
 * Formats integer paise to a clean localized string.
 * Hides `.00` by default for crisp editorial readability; pass `{ showPaise: true }` to force decimals.
 */
export function formatPaise(
  paise: number,
  currencyCode = 'INR',
  options?: { showPaise?: boolean; compact?: boolean; signed?: boolean }
): string {
  const meta = getCurrencyMeta(currencyCode);
  const safePaise = Math.round(paise);
  const negative = safePaise < 0;
  const absPaise = Math.abs(safePaise);
  const value = absPaise / 100;
  const hasRemainder = absPaise % 100 !== 0;

  let formatted: string;
  if (options?.compact && value >= 100000 && currencyCode === 'INR') {
    formatted = `${(value / 100000).toFixed(value % 100000 === 0 ? 0 : 1)}L`;
  } else if (options?.compact && value >= 1000) {
    formatted = `${(value / 1000).toFixed(value % 1000 === 0 ? 0 : 1)}k`;
  } else {
    formatted = new Intl.NumberFormat(meta.locale, {
      minimumFractionDigits: options?.showPaise || hasRemainder ? 2 : 0,
      maximumFractionDigits: options?.showPaise || hasRemainder ? 2 : 0,
    }).format(value);
  }

  const sign = negative ? '−' : options?.signed && safePaise > 0 ? '+' : '';
  return `${sign}${meta.symbol}${formatted}`;
}

export function sumPaise(values: number[]): number {
  let total = 0;
  for (const v of values) {
    total += Math.round(v);
  }
  return total;
}

export function percentOf(partPaise: number, totalPaise: number): number {
  if (totalPaise <= 0) return 0;
  return Math.round((partPaise / totalPaise) * 100);
}

export function paiseToInputString(paise: number): string {
  if (!paise) return '';
  const abs = Math.abs(Math.round(paise));
  const whole = Math.floor(abs / 100);
  const rem = abs % 100;
  return rem === 0 ? String(whole) : `${whole}.${String(rem).padStart(2, '0')}`;
}

export function computeBudgetStatus(spentPaise: number, limitPaise: number): {
  pct: number;
  remainingPaise: number;
  level: 'none' | 'ok' | 'warning' | 'over';
} {
  if (limitPaise <= 0) {
    return { pct: 0, remainingPaise: 0, level: 'none' };
  }
  const pct = Math.round((spentPaise / limitPaise) * 100);
  const remainingPaise = limitPaise - spentPaise;
  if (spentPaise >= limitPaise) return { pct, remainingPaise, level: 'over' };
  if (pct >= 80) return { pct, remainingPaise, level: 'warning' };
  return { pct, remainingPaise, level: 'ok' };
}

import type { NeedOrWant, PaymentMethod } from '../types';
import { getTodayLocal } from './dates';
import { parseAmountToPaise } from './money';

export interface ParsedSmsTransaction {
  /** Deterministic deduplication key so the same SMS is never imported twice */
  hash: string;
  rawBody: string;
  sender: string;
  kind: 'expense' | 'income';
  amountPaise: number;
  merchant: string;
  paymentMethod: PaymentMethod;
  suggestedCategoryId: string;
  needOrWant: NeedOrWant;
  localDate: string;
  localTime: string;
  accountLast4?: string;
}

const OTP_PATTERN = /\b(otp|one[\s-]?time[\s-]?password|verification\s+code|login\s+code|auth\s+code|pin\s+is|cvv)\b/i;
const PROMO_PATTERN = /\b(pre[\s-]?approved|apply\s+now|loan\s+offer|flat\s+\d+%\s+off|cashback\s+up\s+to|win\s+rs|redeem\s+now)\b/i;

const DEBIT_PATTERN = /\b(debited|spent|paid|deducted|withdrawn|purchase\s+of|sent\s+rs|sent\s+inr|transferred\s+to)\b/i;
const CREDIT_PATTERN = /\b(credited|received|deposited|refund|cashback\s+received|salary\s+credited)\b/i;

// Amount extraction handles Rs. 1,250.50 | INR 450 | ₹299 | Rs2500
const AMOUNT_REGEX = /(?:rs\.?|inr|₹)\s*([\d,]+(?:\.\d{1,2})?)/i;
const ACCOUNT_REGEX = /(?:a\/c|acct|account|card)\s*(?:no\.?|xx+|ending\s*(?:with)?)?\s*[*xX-]*(\d{4})/i;

const MERCHANT_PATTERNS: RegExp[] = [
  /\b(?:at|to|towards|info[:\s]+|vpa\s+|merchant[:\s]+)\s*([A-Za-z0-9@._&\-\s]{2,36}?)(?=\s+(?:on|via|ref|upi|avl|bal|using|from|not|if|for|txn|id)\b|[.,;\n]|$)/i,
  /\bfrom\s+([A-Za-z0-9@._&\-\s]{2,32}?)(?=\s+(?:on|via|ref|upi|avl|bal|txn|to)\b|[.,;\n]|$)/i,
];

const CATEGORY_RULES: Array<{ keywords: RegExp; categoryId: string; needOrWant: NeedOrWant }> = [
  { keywords: /swiggy|zomato|dominos|pizza|burger|kfc|mcdonald|starbucks|cafe|chai|tea|restaurant|food|dining|eatfit|biryani/i, categoryId: 'cat-food', needOrWant: 'want' },
  { keywords: /blinkit|zepto|instamart|bigbasket|dmart|reliance\s*smart|supermarket|grocery|groceries|milk|fresh/i, categoryId: 'cat-groceries', needOrWant: 'need' },
  { keywords: /uber|ola|rapido|metro|irctc|redbus|petrol|diesel|fuel|hpcl|bpcl|iocl|shell|fastag|toll|indigo|flight|train|auto/i, categoryId: 'cat-transport', needOrWant: 'need' },
  { keywords: /electricity|bescom|tangedco|mahadiscom|broadband|jiofiber|airtel|act\s*fibernet|vi\s+|recharge|mobile\s*bill|gas|water|bill/i, categoryId: 'cat-bills', needOrWant: 'need' },
  { keywords: /rent|nobroker|magicbricks|landlord|pg\s+rent|hostel/i, categoryId: 'cat-rent', needOrWant: 'need' },
  { keywords: /amazon|flipkart|myntra|ajio|meesho|nykaa|croma|zudio|h&m|zara|mall|shopping/i, categoryId: 'cat-shopping', needOrWant: 'want' },
  { keywords: /apollo|pharmeasy|1mg|medplus|hospital|clinic|doctor|pharmacy|health|lab|diagnostic|gym/i, categoryId: 'cat-health', needOrWant: 'need' },
  { keywords: /udemy|coursera|college|school|tuition|book|exam|education|fee/i, categoryId: 'cat-education', needOrWant: 'need' },
  { keywords: /netflix|spotify|prime|hotstar|bookmyshow|pvr|inox|cinema|movie|youtube|steam|playstore/i, categoryId: 'cat-entertainment', needOrWant: 'want' },
];

function simpleHash(input: string): string {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `sms_${(h >>> 0).toString(16)}`;
}

function guessPaymentMethod(body: string): PaymentMethod {
  const lower = body.toLowerCase();
  if (lower.includes('upi') || lower.includes('vpa') || lower.includes('@ybl') || lower.includes('@ok') || lower.includes('@paytm')) {
    return 'upi';
  }
  if (lower.includes('card') || lower.includes('pos') || lower.includes('visa') || lower.includes('mastercard')) {
    return 'card';
  }
  if (lower.includes('atm') || lower.includes('cash')) {
    return 'cash';
  }
  return 'bank';
}

function cleanMerchant(raw: string): string {
  return raw
    .replace(/\b(upi|imps|neft|rtgs|ref|txn)\b.*/i, '')
    .replace(/[@_]+/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .replace(/^[^A-Za-z0-9]+|[^A-Za-z0-9]+$/g, '')
    .trim()
    .slice(0, 42);
}

function guessCategory(merchant: string, body: string, kind: 'expense' | 'income'): { categoryId: string; needOrWant: NeedOrWant } {
  if (kind === 'income') {
    if (/salary|payroll/i.test(body)) return { categoryId: 'inc-salary', needOrWant: 'need' };
    if (/freelance|consulting|client/i.test(body)) return { categoryId: 'inc-freelance', needOrWant: 'need' };
    if (/gift|birthday/i.test(body)) return { categoryId: 'inc-gift', needOrWant: 'need' };
    return { categoryId: 'inc-other', needOrWant: 'need' };
  }
  const haystack = `${merchant} ${body}`;
  for (const rule of CATEGORY_RULES) {
    if (rule.keywords.test(haystack)) {
      return { categoryId: rule.categoryId, needOrWant: rule.needOrWant };
    }
  }
  return { categoryId: 'cat-other', needOrWant: 'need' };
}

/**
 * Parses a single SMS message strictly on-device.
 * Returns null for OTPs, promos, personal chats, or non-transactional texts.
 */
export function parseBankSms(params: {
  body: string;
  sender?: string;
  timestampMs?: number;
}): ParsedSmsTransaction | null {
  const body = (params.body ?? '').trim();
  if (body.length < 12) return null;
  if (OTP_PATTERN.test(body)) return null;
  if (PROMO_PATTERN.test(body)) return null;

  const isDebit = DEBIT_PATTERN.test(body);
  const isCredit = CREDIT_PATTERN.test(body);
  if (!isDebit && !isCredit) return null;

  // Prefer debit when both appear (e.g. "debited ... avl bal credited" rarely occurs; check first occurrence)
  const debitIdx = body.search(DEBIT_PATTERN);
  const creditIdx = body.search(CREDIT_PATTERN);
  const kind: 'expense' | 'income' =
    isDebit && isCredit
      ? debitIdx <= creditIdx
        ? 'expense'
        : 'income'
      : isDebit
        ? 'expense'
        : 'income';

  const amtMatch = body.match(AMOUNT_REGEX);
  if (!amtMatch) return null;
  const amountPaise = parseAmountToPaise(amtMatch[1]);
  if (!amountPaise || amountPaise <= 0) return null;

  // Ignore absurdly huge/tiny noise values? Keep realistic > 0
  let merchant = '';
  for (const rx of MERCHANT_PATTERNS) {
    const m = body.match(rx);
    if (m?.[1]) {
      const cleaned = cleanMerchant(m[1]);
      if (cleaned.length >= 2 && !/^(rs|inr|your|a\/c|acct|bank|avl|bal)$/i.test(cleaned)) {
        merchant = cleaned;
        break;
      }
    }
  }
  if (!merchant) {
    merchant = kind === 'income' ? 'Bank credit' : 'Bank debit';
  }

  const accMatch = body.match(ACCOUNT_REGEX);
  const dateObj = params.timestampMs ? new Date(params.timestampMs) : new Date();
  const localDate = getTodayLocal(dateObj);
  const localTime = `${String(dateObj.getHours()).padStart(2, '0')}:${String(dateObj.getMinutes()).padStart(2, '0')}`;
  const paymentMethod = guessPaymentMethod(body);
  const { categoryId, needOrWant } = guessCategory(merchant, body, kind);

  const hash = simpleHash(`${localDate}|${kind}|${amountPaise}|${merchant.toLowerCase()}|${accMatch?.[1] ?? ''}`);

  return {
    hash,
    rawBody: body.slice(0, 260),
    sender: params.sender ?? 'SMS',
    kind,
    amountPaise,
    merchant,
    paymentMethod,
    suggestedCategoryId: categoryId,
    needOrWant,
    localDate,
    localTime,
    accountLast4: accMatch?.[1],
  };
}

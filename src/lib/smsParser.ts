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

// Strict rejection patterns: OTPs, spam, promos, loan offers, EMI/due reminders, failed txns
const REJECT_PATTERNS: RegExp[] = [
  // OTP / auth / security
  /\b(otp|one[\s-]?time[\s-]?password|verification\s+code|login\s+code|auth\s+code|secret\s+code|pin\s+is|cvv|mpin|do\s+not\s+share)\b/i,
  // Promotional / loan / marketing spam
  /\b(pre[\s-]?approved|instant\s+loan|personal\s+loan|home\s+loan|business\s+loan|gold\s+loan|loan\s+offer|loan\s+up\s*to|eligible\s+for|get\s+up\s*to|credit\s+limit\s+offer|apply\s+now|avail\s+now|claim\s+now|redeem\s+now|flat\s+\d+%|up\s*to\s+\d+%\s*off|cashback\s+up\s*to|voucher|coupon|reward\s+points?|jackpot|win\s+rs|congratulations|exclusive\s+offer|limited\s+time|hurry|special\s+offer|discount|bonus\s+cash|rummy|fantasy|betting|dream11|http:\/\/|https:\/\/|bit\.ly|tinyurl|t\.co\/|click\s+here)\b/i,
  // EMI reminders, due notices, delays, penalties, statements, failed/declined txns
  /\b(emi\s+(?:is\s+)?due|emi\s+reminder|emi\s+delay|overdue|past\s+due|payment\s+due|amount\s+due|minimum\s+amount\s+due|total\s+amount\s+due|due\s+date|due\s+on|is\s+due|late\s+fee|penalty|bounce(?:d)?|dishonour|dishonor|please\s+pay|kindly\s+pay|pay\s+now|pay\s+before|avoid\s+(?:charges|penalty|late)|bill\s+(?:is\s+)?generated|e[\s-]?statement|statement\s+for|upcoming\s+(?:emi|payment|debit|bill)|scheduled\s+(?:for|to\s+be)|will\s+be\s+debited|auto[\s-]?debit\s+reminder|mandate\s+(?:created|registered|pending)|request\s+to\s+pay|has\s+requested|collect\s+request|failed|declined|unsuccessful|could\s+not\s+be\s+processed|insufficient\s+(?:funds|balance))\b/i,
];

// Must contain strong evidence of a real bank/UPI/card account context
const BANK_CONTEXT_PATTERN =
  /\b(a\/c|acct\.?|account|card|debit\s*card|credit\s*card|upi|vpa|imps|neft|rtgs|atm|utr|ref(?:\s*no\.?|\s*id)?|txn(?:\s*id)?|avl\.?\s*bal|avail(?:able)?\s*bal|bal(?:ance)?\s*[:rs₹]|bank)\b/i;

// Must contain past-tense COMPLETED debit or credit verbs (not "will be debited" or "get credited")
const COMPLETED_DEBIT_PATTERN =
  /\b(?:has\s+been\s+debited|is\s+debited|was\s+debited|debited\s+(?:by|from|with|for|rs|inr|₹)|spent\s+(?:on|at|rs|inr|₹)|paid\s+(?:to|at|rs|inr|₹)|deducted\s+from|withdrawn\s+from|purchase\s+of\s+(?:rs|inr|₹)|you\s+(?:paid|sent)\s+(?:rs|inr|₹)|money\s+sent|payment\s+of\s+(?:rs|inr|₹).{0,25}successful|successfully\s+paid)\b/i;

const COMPLETED_CREDIT_PATTERN =
  /\b(?:has\s+been\s+credited|is\s+credited|was\s+credited|credited\s+(?:by|to|with|in|into|rs|inr|₹)|received\s+(?:rs|inr|₹|from)|deposited\s+(?:in|into|to)|refund\s+(?:of\s+)?(?:rs|inr|₹)|salary\s+(?:of\s+)?(?:rs|inr|₹)?.{0,20}credited|cashback\s+of\s+(?:rs|inr|₹).{0,20}credited)\b/i;

// Amount extraction handles Rs. 1,250.50 | INR 450 | ₹299 | Rs2500
const AMOUNT_REGEX = /(?:rs\.?|inr|₹)\s*([\d,]+(?:\.\d{1,2})?)/i;
const ACCOUNT_REGEX = /(?:a\/c|acct\.?|account|card)\s*(?:no\.?|xx+|ending\s*(?:with)?)?\s*[*xX-]*(\d{4})/i;

const MERCHANT_PATTERNS: RegExp[] = [
  /\b(?:paid\s+to|sent\s+to|transferred\s+to|merchant[:\s]+|info[:\s]+(?:upi\/)?|vpa\s+)\s*([A-Za-z0-9@._&\-\s]{2,36}?)(?=\s+(?:on|via|ref|upi|avl|avail|bal|using|from|not|if|for|txn|id|utr|through)\b|[.,;\n]|$)/i,
  /\b(?:at|towards)\s+([A-Za-z0-9@._&\-\s]{2,36}?)(?=\s+(?:on|via|ref|upi|avl|avail|bal|using|from|not|if|for|txn|id|utr|through)\b|[.,;\n]|$)/i,
  /\b(?:received\s+from|credited\s+by|from)\s+([A-Za-z0-9@._&\-\s]{2,32}?)(?=\s+(?:on|via|ref|upi|avl|avail|bal|txn|to|utr)\b|[.,;\n]|$)/i,
];

const NOISY_MERCHANT_WORDS =
  /^(?:rs|inr|your|a\/c|acct|account|bank|avl|avail|bal|balance|upi|imps|neft|rtgs|card|debit|credit|sms|india|dear|customer|user|account\s*xx\d+|xx\d+|\d+)$/i;

const CATEGORY_RULES: Array<{ keywords: RegExp; categoryId: string; needOrWant: NeedOrWant }> = [
  { keywords: /swiggy|zomato|dominos|pizza|burger|kfc|mcdonald|starbucks|cafe|chai|tea|restaurant|food|dining|eatfit|biryani|bakery|hotel/i, categoryId: 'cat-food', needOrWant: 'want' },
  { keywords: /blinkit|zepto|instamart|bigbasket|dmart|reliance\s*smart|supermarket|grocery|groceries|milk|fresh|vegetables|kirana|mart/i, categoryId: 'cat-groceries', needOrWant: 'need' },
  { keywords: /uber|ola|rapido|metro|irctc|redbus|petrol|diesel|fuel|hpcl|bpcl|iocl|shell|fastag|toll|indigo|flight|train|auto|cab/i, categoryId: 'cat-transport', needOrWant: 'need' },
  { keywords: /electricity|bescom|tangedco|mahadiscom|broadband|jiofiber|airtel|act\s*fibernet|recharge|mobile\s*bill|gas|water|bescom|tneb|bill/i, categoryId: 'cat-bills', needOrWant: 'need' },
  { keywords: /rent|nobroker|magicbricks|landlord|pg\s+rent|hostel/i, categoryId: 'cat-rent', needOrWant: 'need' },
  { keywords: /amazon|flipkart|myntra|ajio|meesho|nykaa|croma|zudio|h&m|zara|mall|shopping|store/i, categoryId: 'cat-shopping', needOrWant: 'want' },
  { keywords: /apollo|pharmeasy|1mg|medplus|hospital|clinic|doctor|pharmacy|health|lab|diagnostic|gym|cult/i, categoryId: 'cat-health', needOrWant: 'need' },
  { keywords: /udemy|coursera|college|school|tuition|book|exam|education|fee|university/i, categoryId: 'cat-education', needOrWant: 'need' },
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
  if (lower.includes('upi') || lower.includes('vpa') || /@[a-z]{2,}/i.test(body)) {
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
    .replace(/\b(upi|imps|neft|rtgs|ref|txn|utr|avl|bal)\b.*/i, '')
    .replace(/\/[\dA-Za-z-]+$/, '')
    .replace(/[@_]+/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .replace(/^[^A-Za-z0-9]+|[^A-Za-z0-9]+$/g, '')
    .trim()
    .slice(0, 42);
}

function friendlyFallbackName(kind: 'expense' | 'income', method: PaymentMethod, body: string): string {
  const lower = body.toLowerCase();
  if (kind === 'income') {
    if (lower.includes('salary') || lower.includes('payroll')) return 'Salary Credit';
    if (lower.includes('refund')) return 'Refund Credit';
    if (lower.includes('cashback')) return 'Cashback Credit';
    if (method === 'upi') return 'UPI Credit';
    return 'Account Credit';
  }
  if (lower.includes('atm') || lower.includes('withdrawn')) return 'ATM Withdrawal';
  if (method === 'upi') return 'UPI Payment';
  if (method === 'card') return 'Card Purchase';
  return 'Account Debit';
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
 * Strict, privacy-first on-device classifier for Indian bank & UPI transaction SMS.
 * Rejects loan offers, EMI/due/delay reminders, spam, promos, OTPs, and failed txns.
 * Only accepts completed debit/credit alerts backed by real bank/UPI/account context.
 */
export function parseBankSms(params: {
  body: string;
  sender?: string;
  timestampMs?: number;
}): ParsedSmsTransaction | null {
  const body = (params.body ?? '').trim();
  if (body.length < 18) return null;

  // 1. Strictly reject spam, OTPs, loan offers, EMI reminders, delays, failed txns
  for (const rx of REJECT_PATTERNS) {
    if (rx.test(body)) return null;
  }

  // 2. Must have real bank / account / card / UPI context (stops random texts with "Rs. 500")
  if (!BANK_CONTEXT_PATTERN.test(body)) return null;

  // 3. Must match a past-tense COMPLETED debit or credit verb
  const isDebit = COMPLETED_DEBIT_PATTERN.test(body);
  const isCredit = COMPLETED_CREDIT_PATTERN.test(body);
  if (!isDebit && !isCredit) return null;

  const debitIdx = body.search(COMPLETED_DEBIT_PATTERN);
  const creditIdx = body.search(COMPLETED_CREDIT_PATTERN);
  const kind: 'expense' | 'income' =
    isDebit && isCredit
      ? debitIdx <= creditIdx
        ? 'expense'
        : 'income'
      : isDebit
        ? 'expense'
        : 'income';

  // 4. Extract transaction amount (avoid picking "Avl Bal Rs. X" by matching first amount BEFORE "bal")
  const balSplit = body.split(/\b(?:avl\.?\s*bal|avail(?:able)?\s*bal|bal(?:ance)?\s*[:is]|current\s+bal)/i)[0];
  const amtMatch = balSplit.match(AMOUNT_REGEX) ?? body.match(AMOUNT_REGEX);
  if (!amtMatch) return null;
  const amountPaise = parseAmountToPaise(amtMatch[1]);
  if (!amountPaise || amountPaise <= 0) return null;

  const paymentMethod = guessPaymentMethod(body);

  // 5. Extract real merchant / payee name or provide a clean editable fallback
  let merchant = '';
  for (const rx of MERCHANT_PATTERNS) {
    const m = body.match(rx);
    if (m?.[1]) {
      const cleaned = cleanMerchant(m[1]);
      if (
        cleaned.length >= 2 &&
        !NOISY_MERCHANT_WORDS.test(cleaned) &&
        !/^(?:xx|x{2,})\d+$/i.test(cleaned) &&
        !/^\d{4,}$/.test(cleaned)
      ) {
        merchant = cleaned;
        break;
      }
    }
  }
  if (!merchant) {
    merchant = friendlyFallbackName(kind, paymentMethod, body);
  }

  const accMatch = body.match(ACCOUNT_REGEX);
  const dateObj = params.timestampMs ? new Date(params.timestampMs) : new Date();
  const localDate = getTodayLocal(dateObj);
  const localTime = `${String(dateObj.getHours()).padStart(2, '0')}:${String(dateObj.getMinutes()).padStart(2, '0')}`;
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

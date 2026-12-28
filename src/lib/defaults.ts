import type { Category, PaymentMethod, UserSettings } from '../types';

export const PAYMENT_METHODS: { id: PaymentMethod; label: string }[] = [
  { id: 'upi', label: 'UPI' },
  { id: 'cash', label: 'Cash' },
  { id: 'card', label: 'Card' },
  { id: 'bank', label: 'Bank' },
];

export const CATEGORY_COLOR_PALETTE = [
  '#C96442', // terracotta accent
  '#4E7C59', // sage green
  '#9A6700', // warm ochre
  '#5A6F8E', // slate blue-grey
  '#8C5A6E', // muted plum
  '#6E7F4E', // olive
  '#A66A3F', // sienna
  '#4D7E7E', // muted teal
  '#7D6B5D', // warm taupe
  '#6B6961', // editorial stone
];

export const CATEGORY_ICON_OPTIONS = [
  'utensils',
  'shopping-basket',
  'car',
  'home',
  'zap',
  'shopping-bag',
  'heart-pulse',
  'graduation-cap',
  'film',
  'tag',
  'briefcase',
  'gift',
  'laptop',
  'coffee',
  'book-open',
  'plane',
  'music',
  'dumbbell',
  'sparkles',
  'coins',
] as const;

export function createDefaultCategories(nowIso = new Date().toISOString()): Category[] {
  const expenseDefaults: Array<{ id: string; name: string; icon: string; color: string }> = [
    { id: 'cat-food', name: 'Food', icon: 'utensils', color: '#C96442' },
    { id: 'cat-groceries', name: 'Groceries', icon: 'shopping-basket', color: '#4E7C59' },
    { id: 'cat-transport', name: 'Transport', icon: 'car', color: '#5A6F8E' },
    { id: 'cat-rent', name: 'Rent', icon: 'home', color: '#7D6B5D' },
    { id: 'cat-bills', name: 'Bills', icon: 'zap', color: '#9A6700' },
    { id: 'cat-shopping', name: 'Shopping', icon: 'shopping-bag', color: '#8C5A6E' },
    { id: 'cat-health', name: 'Health', icon: 'heart-pulse', color: '#4D7E7E' },
    { id: 'cat-education', name: 'Education', icon: 'graduation-cap', color: '#6E7F4E' },
    { id: 'cat-entertainment', name: 'Entertainment', icon: 'film', color: '#A66A3F' },
    { id: 'cat-other', name: 'Other', icon: 'tag', color: '#6B6961' },
  ];

  const incomeDefaults: Array<{ id: string; name: string; icon: string; color: string }> = [
    { id: 'inc-salary', name: 'Salary', icon: 'briefcase', color: '#4E7C59' },
    { id: 'inc-freelance', name: 'Freelance', icon: 'laptop', color: '#4D7E7E' },
    { id: 'inc-gift', name: 'Gift', icon: 'gift', color: '#C96442' },
    { id: 'inc-other', name: 'Other Income', icon: 'coins', color: '#9A6700' },
  ];

  return [
    ...expenseDefaults.map((c, idx) => ({
      ...c,
      kind: 'expense' as const,
      sortOrder: idx,
      isDefault: true,
      archived: false,
      updatedAt: nowIso,
    })),
    ...incomeDefaults.map((c, idx) => ({
      ...c,
      kind: 'income' as const,
      sortOrder: 100 + idx,
      isDefault: true,
      archived: false,
      updatedAt: nowIso,
    })),
  ];
}

export function createDefaultSettings(nowIso = new Date().toISOString()): UserSettings {
  return {
    id: 'local',
    currency: 'INR',
    currencySymbol: '₹',
    monthlyBudgetPaise: 2500000, // ₹25,000 starter suggestion (editable & skippable in onboarding)
    theme: 'system',
    defaultPaymentMethod: 'upi',
    onboardingCompleted: false,
    reminderEnabled: false,
    reminderTime: '21:00',
    noSpendDates: [],
    displayName: '',
    updatedAt: nowIso,
  };
}

export function makeId(prefix = 'id'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

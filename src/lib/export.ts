import type {
  AchievementRecord,
  Budget,
  Category,
  Expense,
  Income,
  RecurringItem,
  TodoCompletion,
  TodoItem,
  UserSettings,
} from '../types';
import { getTodayLocal } from './dates';

export interface BigilExportPayload {
  app: 'Bigil';
  version: 1;
  exportedAt: string;
  settings: UserSettings;
  categories: Category[];
  expenses: Expense[];
  income: Income[];
  budgets: Budget[];
  recurring: RecurringItem[];
  todos: TodoItem[];
  todoCompletions: TodoCompletion[];
  achievements: AchievementRecord[];
}

function escapeCsvCell(value: unknown): string {
  const str = String(value ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function triggerDownload(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportMoneyCsv(payload: BigilExportPayload): void {
  const catMap = new Map(payload.categories.map((c) => [c.id, c.name]));
  const headers = [
    'Type',
    'Date',
    'Time',
    'Category',
    'Item / Source',
    'Amount (major)',
    'Amount (paise)',
    'Currency',
    'Payment Method',
    'Need or Want',
    'Note',
  ];

  const rows: string[][] = [];
  for (const e of payload.expenses) {
    rows.push([
      'expense',
      e.localDate,
      e.localTime,
      catMap.get(e.categoryId) ?? e.categoryId,
      e.itemName,
      (e.amountPaise / 100).toFixed(2),
      String(e.amountPaise),
      payload.settings.currency,
      e.paymentMethod,
      e.needOrWant,
      e.note,
    ]);
  }
  for (const i of payload.income) {
    rows.push([
      'income',
      i.localDate,
      '',
      catMap.get(i.categoryId) ?? i.categoryId,
      i.source,
      (i.amountPaise / 100).toFixed(2),
      String(i.amountPaise),
      payload.settings.currency,
      i.paymentMethod,
      '',
      i.note,
    ]);
  }

  rows.sort((a, b) => b[1].localeCompare(a[1]));
  const csv = [headers.join(','), ...rows.map((r) => r.map(escapeCsvCell).join(','))].join('\r\n');
  triggerDownload(`bigil-money-${getTodayLocal()}.csv`, csv, 'text/csv;charset=utf-8;');
}

export function exportFullJson(payload: BigilExportPayload): void {
  const json = JSON.stringify(payload, null, 2);
  triggerDownload(`bigil-backup-${getTodayLocal()}.json`, json, 'application/json;charset=utf-8;');
}

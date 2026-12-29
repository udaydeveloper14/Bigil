import { Capacitor, registerPlugin } from '@capacitor/core';
import { parseBankSms, type ParsedSmsTransaction } from './smsParser';

interface RawSmsMessage {
  sender: string;
  body: string;
  timestampMs: number;
}

interface BigilSmsPluginInterface {
  checkPermission: () => Promise<{ granted: boolean }>;
  requestPermission: () => Promise<{ granted: boolean }>;
  scanRecentSms: (options: { days: number }) => Promise<{ messages: RawSmsMessage[] }>;
}

const BigilSmsNative = registerPlugin<BigilSmsPluginInterface>('BigilSms');

const PENDING_KEY = 'bigil_sms_pending_v1';
const HANDLED_KEY = 'bigil_sms_handled_hashes_v1';

export function isNativeSmsAvailable(): boolean {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
}

export function loadPendingSms(): ParsedSmsTransaction[] {
  if (typeof localStorage === 'undefined') return [];
  try {
    const raw = localStorage.getItem(PENDING_KEY);
    if (!raw) return [];
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

export function savePendingSms(items: ParsedSmsTransaction[]): void {
  if (typeof localStorage === 'undefined') return;
  localStorage.setItem(PENDING_KEY, JSON.stringify(items.slice(0, 50)));
}

export function loadHandledSmsHashes(): Set<string> {
  if (typeof localStorage === 'undefined') return new Set();
  try {
    const raw = localStorage.getItem(HANDLED_KEY);
    if (!raw) return new Set();
    return new Set(JSON.parse(raw) as string[]);
  } catch {
    return new Set();
  }
}

export function markSmsHashHandled(hash: string): void {
  const set = loadHandledSmsHashes();
  set.add(hash);
  // Keep latest 500 hashes
  const trimmed = Array.from(set).slice(-500);
  if (typeof localStorage !== 'undefined') {
    localStorage.setItem(HANDLED_KEY, JSON.stringify(trimmed));
  }
}

export async function checkSmsPermission(): Promise<boolean> {
  if (!isNativeSmsAvailable()) return false;
  try {
    const res = await BigilSmsNative.checkPermission();
    return Boolean(res.granted);
  } catch {
    return false;
  }
}

export async function requestSmsPermission(): Promise<boolean> {
  if (!isNativeSmsAvailable()) return false;
  try {
    const res = await BigilSmsNative.requestPermission();
    return Boolean(res.granted);
  } catch {
    return false;
  }
}

export async function scanAndroidSmsForTransactions(days = 14): Promise<{
  added: number;
  totalPending: ParsedSmsTransaction[];
  error?: string;
}> {
  if (!isNativeSmsAvailable()) {
    return { added: 0, totalPending: loadPendingSms(), error: 'SMS auto-scan is available inside the Bigil Android app.' };
  }
  try {
    const perm = await BigilSmsNative.checkPermission();
    if (!perm.granted) {
      const asked = await BigilSmsNative.requestPermission();
      if (!asked.granted) {
        return { added: 0, totalPending: loadPendingSms(), error: 'SMS permission was denied.' };
      }
    }
    const { messages } = await BigilSmsNative.scanRecentSms({ days });
    const handled = loadHandledSmsHashes();
    const existing = loadPendingSms();
    const existingHashes = new Set(existing.map((e) => e.hash));
    const newlyFound: ParsedSmsTransaction[] = [];

    for (const msg of messages ?? []) {
      const parsed = parseBankSms({
        body: msg.body,
        sender: msg.sender,
        timestampMs: msg.timestampMs,
      });
      if (!parsed) continue;
      if (handled.has(parsed.hash) || existingHashes.has(parsed.hash)) continue;
      existingHashes.add(parsed.hash);
      newlyFound.push(parsed);
    }

    const combined = [...newlyFound, ...existing].slice(0, 50);
    savePendingSms(combined);
    return { added: newlyFound.length, totalPending: combined };
  } catch (err) {
    return {
      added: 0,
      totalPending: loadPendingSms(),
      error: err instanceof Error ? err.message : 'Failed to scan SMS.',
    };
  }
}

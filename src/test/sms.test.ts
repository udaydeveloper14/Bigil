import { describe, expect, it } from 'vitest';
import { parseBankSms } from '../lib/smsParser';

describe('strict bank & UPI SMS classifier', () => {
  it('extracts completed debit amount, merchant, payment method and category accurately', () => {
    const res = parseBankSms({
      sender: 'AD-HDFCBK',
      body: 'Rs. 450.50 debited from A/c XX1234 at SWIGGY via UPI on 29-12-26. Ref 123456. Avl Bal Rs. 12,300.00',
      timestampMs: new Date(2026, 11, 29, 13, 15).getTime(),
    });
    expect(res).not.toBeNull();
    expect(res?.kind).toBe('expense');
    expect(res?.amountPaise).toBe(45050);
    expect(res?.merchant.toUpperCase()).toContain('SWIGGY');
    expect(res?.paymentMethod).toBe('upi');
    expect(res?.suggestedCategoryId).toBe('cat-food');
    expect(res?.needOrWant).toBe('want');
    expect(res?.accountLast4).toBe('1234');
  });

  it('extracts completed salary credit accurately', () => {
    const res = parseBankSms({
      sender: 'VK-ICICIB',
      body: 'Your A/c XX9876 has been credited with INR 45,000.00 towards Salary on 29-12-26. Avl Bal INR 60,000.00',
      timestampMs: new Date(2026, 11, 29, 9, 0).getTime(),
    });
    expect(res).not.toBeNull();
    expect(res?.kind).toBe('income');
    expect(res?.amountPaise).toBe(4500000);
    expect(res?.suggestedCategoryId).toBe('inc-salary');
  });

  it('gives a clean editable fallback name when merchant is missing', () => {
    const res = parseBankSms({
      sender: 'JX-SBIINB',
      body: 'Dear Customer, Rs. 750.00 has been debited from A/c XX4411 via UPI on 29-12-26. Avl Bal Rs. 8,000.',
      timestampMs: new Date(2026, 11, 29, 15, 0).getTime(),
    });
    expect(res).not.toBeNull();
    expect(res?.merchant).toBe('UPI Payment');
    expect(res?.amountPaise).toBe(75000);
  });

  it('STRICTLY rejects loan offers, EMI delays, due reminders, promos, OTPs and failed txns', () => {
    const junkMessages = [
      'Your OTP for Rs. 500 transaction is 482910. Do not share OTP.',
      'Pre-approved personal loan of Rs. 5,00,000 credited in 5 mins! Apply now at https://bit.ly/xyz',
      'Reminder: Your EMI of Rs. 8,450 is due on 05-01-27. Please pay before due date to avoid late fee.',
      'URGENT: EMI payment delayed for A/c XX1234. Rs. 3,200 overdue. Penalty charges apply.',
      'Your credit card bill of Rs. 14,500 is generated. Minimum amount due Rs. 750.',
      'Rs. 1,200 will be debited from your A/c XX1122 on 01-01-27 via Auto-debit mandate.',
      'Your UPI payment of Rs. 999 to AMAZON failed due to insufficient funds.',
      'Congratulations! Flat 50% off + Rs. 200 cashback voucher! Click here to redeem now.',
      'Hey bro can you send Rs. 500 for dinner tonight?',
    ];
    for (const body of junkMessages) {
      expect(parseBankSms({ body })).toBeNull();
    }
  });

  it('produces identical deterministic dedup hashes for duplicate alerts', () => {
    const msg = {
      sender: 'SBIINB',
      body: 'Rs 299 spent on Card XX4455 at NETFLIX on 29-12-26. Avl Bal Rs 4,500.',
      timestampMs: new Date(2026, 11, 29, 10, 0).getTime(),
    };
    const a = parseBankSms(msg);
    const b = parseBankSms(msg);
    expect(a?.hash).toBeDefined();
    expect(a?.hash).toBe(b?.hash);
    expect(a?.suggestedCategoryId).toBe('cat-entertainment');
  });
});

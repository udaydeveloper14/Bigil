import { describe, expect, it } from 'vitest';
import { parseBankSms } from '../lib/smsParser';

describe('bank & UPI SMS parser', () => {
  it('extracts debit amount, merchant, payment method and category accurately', () => {
    const res = parseBankSms({
      sender: 'HDFCBK',
      body: 'Rs. 450.50 debited from A/c XX1234 at SWIGGY via UPI on 29-12-26. Ref 123456.',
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
    expect(res?.localDate).toBe('2026-12-29');
  });

  it('extracts credit / salary income accurately', () => {
    const res = parseBankSms({
      sender: 'ICICIB',
      body: 'Your A/c XX9876 has been credited with INR 45,000.00 towards Salary credited on 29-12-26.',
      timestampMs: new Date(2026, 11, 29, 9, 0).getTime(),
    });
    expect(res).not.toBeNull();
    expect(res?.kind).toBe('income');
    expect(res?.amountPaise).toBe(4500000);
    expect(res?.suggestedCategoryId).toBe('inc-salary');
  });

  it('ignores OTPs and promotional spam strictly', () => {
    expect(
      parseBankSms({
        body: 'Your OTP for Rs. 500 transaction is 482910. Do not share OTP.',
      })
    ).toBeNull();
    expect(
      parseBankSms({
        body: 'Pre-approved loan offer! Get Rs. 5,00,000 credited today. Apply now.',
      })
    ).toBeNull();
  });

  it('produces identical deterministic dedup hashes for duplicate alerts', () => {
    const msg = {
      sender: 'SBIINB',
      body: 'Rs 299 spent on Card XX4455 at NETFLIX on 29-12-26',
      timestampMs: new Date(2026, 11, 29, 10, 0).getTime(),
    };
    const a = parseBankSms(msg);
    const b = parseBankSms(msg);
    expect(a?.hash).toBeDefined();
    expect(a?.hash).toBe(b?.hash);
    expect(a?.suggestedCategoryId).toBe('cat-entertainment');
  });
});

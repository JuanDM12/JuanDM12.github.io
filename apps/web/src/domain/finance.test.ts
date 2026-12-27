import { describe, it, expect } from 'vitest';
import { getPeriodForDate } from '@/domain/period';
import { amortize, simulateExtra } from '@/domain/debt';

describe('PeriodEngine', () => {
  it('monthly uses current calendar month (ignores anchor for period boundaries)', () => {
    const p = getPeriodForDate({ frequency: 'MONTHLY', anchorDay1: 15 }, '2026-12-26');
    expect(p.start).toBe('2026-12-01');
    expect(p.end).toBe('2027-01-01');
  });
  it('monthly on first day of month', () => {
    const p = getPeriodForDate({ frequency: 'MONTHLY', anchorDay1: 1 }, '2026-02-01');
    expect(p.start).toBe('2026-02-01');
    expect(p.end).toBe('2026-03-01');
  });
  it('monthly February does not include next month', () => {
    const p = getPeriodForDate({ frequency: 'MONTHLY', anchorDay1: 31 }, '2026-02-10');
    expect(p.start).toBe('2026-02-01');
    expect(p.end).toBe('2026-03-01');
  });
  it('weekly Monday anchor', () => {
    const p = getPeriodForDate({ frequency: 'WEEKLY', anchorDay1: 1 }, '2026-12-26'); // Saturday
    expect(p.start).toBe('2026-12-21');
    expect(p.end).toBe('2026-12-28');
  });
  it('biweekly calendar 1 and 15 (first half)', () => {
    const p = getPeriodForDate({ frequency: 'BIWEEKLY', biweeklyMode: 'CALENDAR_DAYS', anchorDay1: 1, anchorDay2: 15 }, '2026-12-10');
    expect(p.start).toBe('2026-12-01');
    expect(p.end).toBe('2026-12-15');
  });
  it('biweekly calendar 1 and 15 (second half)', () => {
    const p = getPeriodForDate({ frequency: 'BIWEEKLY', biweeklyMode: 'CALENDAR_DAYS', anchorDay1: 1, anchorDay2: 15 }, '2026-12-20');
    expect(p.start).toBe('2026-12-15');
    expect(p.end).toBe('2027-01-01');
  });
  it('biweekly every 14 days', () => {
    const p = getPeriodForDate({ frequency: 'BIWEEKLY', biweeklyMode: 'EVERY_14_DAYS', anchorDay1: 1, anchorStartDate: '2026-01-02' }, '2026-01-20');
    expect(p.start).toBe('2026-01-16');
    expect(p.end).toBe('2026-01-30');
  });
});

describe('Amortization', () => {
  it('amortizes a loan with EA rate', () => {
    const r = amortize({ principal: 10000, rate: 0.12, rateType: 'EA', paymentFrequency: 'MONTHLY', installmentAmount: 885.62 });
    expect(r.ok).toBe(true);
    expect(r.periods).toBeGreaterThanOrEqual(12);
    expect(r.periods).toBeLessThanOrEqual(13);
    expect(Number(r.totalInterest)).toBeGreaterThan(0);
    expect(r.rows[r.rows.length - 1].balance).toBe('0.00');
  });
  it('handles no-interest debt', () => {
    const r = amortize({ principal: 5000, rate: null, rateType: null, paymentFrequency: 'MONTHLY', installmentAmount: 1000 });
    expect(r.ok).toBe(true);
    expect(r.periods).toBe(5);
    expect(r.totalInterest).toBe('0.00');
  });
  it('detects insufficient installment', () => {
    const r = amortize({ principal: 10000, rate: 0.24, rateType: 'EA', paymentFrequency: 'MONTHLY', installmentAmount: 150 });
    expect(r.ok).toBe(false);
    expect(r.error).toBe('INSUFFICIENT_INSTALLMENT');
  });
  it('simulate extra reduces term', () => {
    const r = simulateExtra({ principal: 10000, rate: 0.12, rateType: 'EA', paymentFrequency: 'MONTHLY', installmentAmount: 885.62, extraAmount: 2000, extraMode: 'REDUCE_TERM', extraTiming: 'ONE_TIME_FIRST_PERIOD' });
    expect(r.base.ok).toBe(true);
    expect(r.simulated.ok).toBe(true);
    expect(r.simulated.periods).toBeLessThan(r.base.periods);
    expect(Number(r.interestSaved)).toBeGreaterThan(0);
  });
});
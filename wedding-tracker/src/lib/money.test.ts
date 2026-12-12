import { describe, expect, it } from 'vitest';
import { budgetSummary, byCategory, paidOf, preparationProgress, remainingOf, vendorTotals } from './money';
import type { Expense } from './records';

const ex = (o: Partial<Expense>): Expense => ({ id: 'x', title: '', category: '', vendorId: '', amount: 0, dueDate: '', notes: '', payments: [], ...o });
const pay = (amount: number) => ({ id: String(amount), date: '2027-01-01', amount, note: '' });

describe('money', () => {
  const list = [
    ex({ id: 'a', category: 'हल', vendorId: 'v1', amount: 100000, dueDate: '2026-12-01', payments: [pay(30000), pay(20000)] }),
    ex({ id: 'b', category: 'खाना', vendorId: 'v1', amount: 50000, dueDate: '2027-03-01', payments: [pay(50000)] }),
    ex({ id: 'c', category: 'कपडा', amount: 20000, payments: [pay(25000)] }), // overpaid
  ];
  it('paid, remaining and overpayment never go negative', () => {
    expect(paidOf(list[0])).toBe(50000);
    expect(remainingOf(list[0])).toBe(50000);
    expect(remainingOf(list[2])).toBe(0);
  });
  it('budget summary: spent 170,000 of 200,000; paid caps overpayment; one overdue', () => {
    const s = budgetSummary(200000, list, '2026-12-15');
    expect(s).toMatchObject({ spent: 170000, paid: 120000, pending: 50000, leftInBudget: 30000, overBudget: false });
    expect(s.overdue.map((e) => e.id)).toEqual(['a']);
    expect(budgetSummary(100000, list, '2026-01-01').overBudget).toBe(true);
    expect(budgetSummary(0, list, '2026-01-01').overBudget).toBe(false); // no budget set yet
  });
  it('categories include planned ones with nothing spent, and unplanned ones', () => {
    const rows = byCategory(list, [{ id: '1', name: 'हल', limit: 120000 }, { id: '2', name: 'फोटो', limit: 40000 }]);
    expect(rows.find((r) => r.name === 'हल')).toMatchObject({ limit: 120000, spent: 100000, paid: 50000 });
    expect(rows.find((r) => r.name === 'फोटो')).toMatchObject({ spent: 0 });
    expect(rows.find((r) => r.name === 'कपडा')).toMatchObject({ limit: 0, spent: 20000, paid: 20000 });
  });
  it('vendor totals and next due date', () => {
    expect(vendorTotals(list, 'v1')).toEqual({ total: 150000, paid: 100000, remaining: 50000, nextDue: '2026-12-01' });
  });
  it('progress leaves out empty parts and averages the rest', () => {
    const p = preparationProgress({ guestsAnswered: 1, guests: 4, expenses: list, shop: [], events: [], vendors: [] });
    expect(p.parts.map((x) => x.label)).toEqual(['पाहुनाको जवाफ', 'भुक्तानी']);
    expect(p.overallPct).toBe(Math.round(((1 / 4 + 120000 / 170000) / 2) * 100));
    expect(preparationProgress({ guestsAnswered: 0, guests: 0, expenses: [], shop: [], events: [], vendors: [] }).overallPct).toBeNull();
  });
});

import { correctPayment, daysBetween, isDuplicatePayment, isOverdue, newExpenseWithAdvance, restorePayment, statusOf, upcomingDue, voidPayment, byVendor } from './money';
describe('expense payments (advance, partial, corrections)', () => {
  const base = { id: 'cam', title: 'Cameraman', category: 'फोटो', vendorId: 'v9', amount: 100000, dueDate: '2027-01-10', notes: '' };
  it('advance at booking: 100,000 total, 10,000 paid -> 90,000 remaining, partly paid', () => {
    const e = newExpenseWithAdvance(base, { amount: 10000, date: '2026-12-12', method: 'cash', note: 'Advance' });
    expect(paidOf(e)).toBe(10000);
    expect(remainingOf(e)).toBe(90000);
    expect(statusOf(e)).toBe('partial');
    expect(e.payments).toHaveLength(1);
  });
  it('no advance -> pending, no payment record created', () => {
    const e = newExpenseWithAdvance(base, { amount: 0, date: '2026-12-12', method: '', note: '' });
    expect(e.payments).toHaveLength(0);
    expect(statusOf(e)).toBe('pending');
  });
  it('several partial payments add up to paid', () => {
    let e = newExpenseWithAdvance(base, { amount: 10000, date: '2026-12-12', method: 'cash', note: '' });
    e = { ...e, payments: [...e.payments, { id: 'p2', date: '2026-12-20', amount: 40000, note: '' }, { id: 'p3', date: '2027-01-05', amount: 50000, note: '' }] };
    expect(remainingOf(e)).toBe(0);
    expect(statusOf(e)).toBe('paid');
  });
  it('correcting keeps the old values in history and updates the balance', () => {
    let e = newExpenseWithAdvance(base, { amount: 10000, date: '2026-12-12', method: 'cash', note: '' });
    const id = e.payments[0].id;
    e = correctPayment(e, id, { date: '2026-12-13', amount: 15000, method: 'bank', note: 'fixed' }, '2026-12-14T00:00:00Z');
    expect(remainingOf(e)).toBe(85000);
    expect(e.payments[0].revisions).toEqual([{ at: '2026-12-14T00:00:00Z', date: '2026-12-12', amount: 10000, method: 'cash', note: '' }]);
  });
  it('voiding keeps the entry but removes it from totals; restoring brings it back', () => {
    let e = newExpenseWithAdvance(base, { amount: 10000, date: '2026-12-12', method: '', note: '' });
    const id = e.payments[0].id;
    e = voidPayment(e, id, 'now');
    expect(e.payments).toHaveLength(1);
    expect(paidOf(e)).toBe(0);
    expect(statusOf(e)).toBe('pending');
    e = restorePayment(e, id);
    expect(paidOf(e)).toBe(10000);
    expect(e.payments[0].voided).toBeUndefined();
  });
  it('detects an accidental duplicate (same day, amount, method) but not a different amount', () => {
    const e = newExpenseWithAdvance(base, { amount: 10000, date: '2026-12-12', method: 'cash', note: '' });
    expect(isDuplicatePayment(e, { date: '2026-12-12', amount: 10000, method: 'cash' })).toBe(true);
    expect(isDuplicatePayment(e, { date: '2026-12-12', amount: 12000, method: 'cash' })).toBe(false);
    const v = voidPayment(e, e.payments[0].id, 'n');
    expect(isDuplicatePayment(v, { date: '2026-12-12', amount: 10000, method: 'cash' })).toBe(false);
  });
  it('old payments without the new fields still work', () => {
    const e = { ...base, payments: [{ id: 'a', date: '2026-01-01', amount: 500, note: '' }] };
    expect(paidOf(e)).toBe(500);
    expect(statusOf(e)).toBe('partial');
  });
  it('overdue / upcoming / vendor summary', () => {
    const a = { ...base, id: 'a', dueDate: '2026-12-01', payments: [] };
    const b = { ...base, id: 'b', dueDate: '2026-12-20', payments: [] };
    const c = { ...base, id: 'c', dueDate: '2026-12-20', payments: [{ id: 'x', date: '', amount: 100000, note: '' }] };
    expect(isOverdue(a, '2026-12-12')).toBe(true);
    expect(isOverdue(c, '2026-12-12')).toBe(false);
    expect(upcomingDue([a, b, c], '2026-12-12').map((x) => x.id)).toEqual(['b']);
    expect(daysBetween('2026-12-12', '2026-12-20')).toBe(8);
    const rows = byVendor([a, b, c, { ...base, id: 'd', vendorId: '', amount: 5, payments: [] }], [{ id: 'v9', name: 'Studio' }]);
    expect(rows.find((r) => r.id === 'v9')).toMatchObject({ count: 3, total: 300000, paid: 100000, remaining: 200000 });
    expect(rows.find((r) => r.id === '')?.count).toBe(1);
  });
});

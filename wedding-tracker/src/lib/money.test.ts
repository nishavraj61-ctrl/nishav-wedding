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

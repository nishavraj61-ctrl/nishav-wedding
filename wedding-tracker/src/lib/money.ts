import type { Expense, ShopItem, Vendor, WeddingEvent, BudgetCategory } from './records';

export const paidOf = (e: Expense): number => e.payments.reduce((s, p) => s + p.amount, 0);
export const remainingOf = (e: Expense): number => Math.max(0, e.amount - paidOf(e));

export interface BudgetSummary {
  total: number;
  spent: number; // agreed cost of all expenses
  paid: number;
  pending: number; // still to pay on those expenses
  leftInBudget: number; // total - spent (negative = over budget)
  overBudget: boolean;
  overdue: Expense[]; // due date passed, something still unpaid
}

export function budgetSummary(total: number, expenses: Expense[], today: string): BudgetSummary {
  const spent = expenses.reduce((s, e) => s + e.amount, 0);
  const paid = expenses.reduce((s, e) => s + Math.min(paidOf(e), e.amount), 0);
  const pending = expenses.reduce((s, e) => s + remainingOf(e), 0);
  return {
    total, spent, paid, pending, leftInBudget: total - spent, overBudget: total > 0 && spent > total,
    overdue: expenses.filter((e) => e.dueDate && e.dueDate < today && remainingOf(e) > 0),
  };
}

export interface CategoryRow { name: string; limit: number; spent: number; paid: number }
/** Planned categories first, then any category that only appears on expenses. */
export function byCategory(expenses: Expense[], cats: BudgetCategory[]): CategoryRow[] {
  const rows = new Map<string, CategoryRow>();
  for (const c of cats) rows.set(c.name.trim() || 'अन्य', { name: c.name.trim() || 'अन्य', limit: c.limit, spent: 0, paid: 0 });
  for (const e of expenses) {
    const k = e.category.trim() || 'अन्य';
    const r = rows.get(k) ?? { name: k, limit: 0, spent: 0, paid: 0 };
    r.spent += e.amount;
    r.paid += Math.min(paidOf(e), e.amount);
    rows.set(k, r);
  }
  return Array.from(rows.values());
}

export interface VendorTotals { total: number; paid: number; remaining: number; nextDue: string }
export function vendorTotals(expenses: Expense[], vendorId: string): VendorTotals {
  const mine = expenses.filter((e) => e.vendorId === vendorId);
  const due = mine.filter((e) => remainingOf(e) > 0 && e.dueDate).map((e) => e.dueDate).sort();
  return { total: mine.reduce((s, e) => s + e.amount, 0), paid: mine.reduce((s, e) => s + Math.min(paidOf(e), e.amount), 0), remaining: mine.reduce((s, e) => s + remainingOf(e), 0), nextDue: due[0] ?? '' };
}

export interface Progress { label: string; done: number; total: number }
/** Preparation progress. Parts with nothing in them yet are left out instead of counting as 0% or 100%. */
export function preparationProgress(p: { guestsAnswered: number; guests: number; expenses: Expense[]; shop: ShopItem[]; events: WeddingEvent[]; vendors: Vendor[] }): { parts: Progress[]; overallPct: number | null } {
  const items = p.shop.filter((s) => s.kind === 'item');
  const tasks = p.shop.filter((s) => s.kind === 'task').map((t) => t.done);
  const evTasks = p.events.flatMap((e) => e.tasks.map((t) => t.done));
  const allTasks = [...tasks, ...evTasks];
  const spent = p.expenses.reduce((s, e) => s + e.amount, 0);
  const paid = p.expenses.reduce((s, e) => s + Math.min(paidOf(e), e.amount), 0);
  const vendors = p.vendors.filter((v) => v.status !== 'cancelled');
  const parts: Progress[] = [
    { label: 'पाहुनाको जवाफ', done: p.guestsAnswered, total: p.guests },
    { label: 'भुक्तानी', done: paid, total: spent },
    { label: 'सामान किनमेल', done: items.filter((i) => i.done).length, total: items.length },
    { label: 'कार्य / तयारी', done: allTasks.filter(Boolean).length, total: allTasks.length },
    { label: 'Vendor पक्का', done: vendors.filter((v) => v.status === 'confirmed').length, total: vendors.length },
  ].filter((x) => x.total > 0);
  const overallPct = parts.length ? Math.round((parts.reduce((s, x) => s + x.done / x.total, 0) / parts.length) * 100) : null;
  return { parts, overallPct };
}

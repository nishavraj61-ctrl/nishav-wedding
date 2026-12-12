import type { Expense, Payment, ShopItem, Vendor, WeddingEvent, BudgetCategory } from './records';

/** Corrected-away ("voided") payments stay in the history but never count towards the total. */
export const livePayments = (e: Expense): Payment[] => e.payments.filter((p) => !p.voided);
export const paidOf = (e: Expense): number => livePayments(e).reduce((s, p) => s + p.amount, 0);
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

export type ExpenseStatus = 'paid' | 'partial' | 'pending';
export function statusOf(e: Expense): ExpenseStatus {
  const paid = paidOf(e);
  if (e.amount > 0 && paid >= e.amount) return 'paid';
  return paid > 0 ? 'partial' : 'pending';
}
export const isOverdue = (e: Expense, today: string): boolean => Boolean(e.dueDate && e.dueDate < today && remainingOf(e) > 0);

const addDays = (day: string, n: number): string => {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
export const daysBetween = (from: string, to: string): number => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86400000);

/** Unpaid expenses falling due from today on, soonest first. */
export function upcomingDue(expenses: Expense[], today: string, withinDays = 45): Expense[] {
  const end = addDays(today, withinDays);
  return expenses.filter((e) => e.dueDate && e.dueDate >= today && e.dueDate <= end && remainingOf(e) > 0).sort((a, b) => a.dueDate.localeCompare(b.dueDate));
}

export interface VendorRow { id: string; name: string; count: number; total: number; paid: number; remaining: number }
/** One row per vendor that has expenses; expenses with no vendor are grouped under id ''. */
export function byVendor(expenses: Expense[], vendors: { id: string; name: string }[]): VendorRow[] {
  const rows = new Map<string, VendorRow>();
  for (const e of expenses) {
    const known = vendors.find((v) => v.id === e.vendorId);
    const id = known ? known.id : '';
    const r = rows.get(id) ?? { id, name: known?.name ?? '', count: 0, total: 0, paid: 0, remaining: 0 };
    r.count += 1;
    r.total += e.amount;
    r.paid += Math.min(paidOf(e), e.amount);
    r.remaining += remainingOf(e);
    rows.set(id, r);
  }
  return Array.from(rows.values()).sort((a, b) => b.total - a.total);
}

/** Same day, amount and method as a payment already on this expense: probably a double tap or a repeat entry. */
export const isDuplicatePayment = (e: Expense, p: { date: string; amount: number; method: string }): boolean =>
  livePayments(e).some((x) => x.date === p.date && x.amount === p.amount && (x.method ?? '') === p.method);

/** Corrects a payment. The old values are appended to its history, never overwritten. */
export function correctPayment(e: Expense, id: string, next: { date: string; amount: number; method: string; note: string }, at: string): Expense {
  return {
    ...e,
    payments: e.payments.map((p) => (p.id !== id ? p : { ...p, ...next, revisions: [...(p.revisions ?? []), { at, date: p.date, amount: p.amount, method: p.method ?? '', note: p.note }] })),
  };
}
/** "Removing" a payment only voids it: the entry stays visible in the history and can be restored. */
export function voidPayment(e: Expense, id: string, at: string): Expense {
  return { ...e, payments: e.payments.map((p) => (p.id === id ? { ...p, voided: true, voidedAt: at } : p)) };
}
export function restorePayment(e: Expense, id: string): Expense {
  return { ...e, payments: e.payments.map((p) => { if (p.id !== id) return p; const { voided: _v, voidedAt: _a, ...rest } = p; return rest; }) };
}

/** What a new expense looks like when an advance is paid at booking time. */
export function newExpenseWithAdvance(base: Omit<Expense, 'payments'>, advance: { amount: number; date: string; method: string; note: string }): Expense {
  const payments: Payment[] = advance.amount > 0 ? [{ id: crypto.randomUUID(), date: advance.date, amount: advance.amount, note: advance.note, ...(advance.method ? { method: advance.method } : {}) }] : [];
  return { ...base, payments };
}

import { useLiveQuery } from 'dexie-react-hooks';
import { db } from './db';
import { tr } from './i18n';
import type { Collection, LocalRecord } from '../types';

const str = (v: unknown, d = '') => (typeof v === 'string' ? v : d);
const num = (v: unknown, d = 0) => (typeof v === 'number' && Number.isFinite(v) ? v : d);
const arr = <T,>(v: unknown, f: (x: Record<string, unknown>) => T): T[] => (Array.isArray(v) ? v.filter((x) => x && typeof x === 'object').map((x) => f(x as Record<string, unknown>)) : []);

/** An earlier version of a payment, kept when it is corrected so nothing is ever lost. */
export interface PaymentRevision { at: string; date: string; amount: number; method: string; note: string }
/** New fields are optional: payments saved before this version keep working unchanged. */
export interface Payment { id: string; date: string; amount: number; note: string; method?: string; voided?: boolean; voidedAt?: string; revisions?: PaymentRevision[] }
export interface Expense { id: string; title: string; category: string; vendorId: string; amount: number; dueDate: string; notes: string; payments: Payment[] }
export type VendorStatus = 'inquiry' | 'booked' | 'confirmed' | 'cancelled';
export const VENDOR_STATUS: Record<VendorStatus, string> = { inquiry: 'सोधपुछ', booked: 'बुक गरिएको', confirmed: 'पक्का', cancelled: 'रद्द' };
export interface Vendor { id: string; name: string; service: string; phone: string; status: VendorStatus; notes: string }
export interface EventTask { id: string; title: string; done: boolean; due: string }
export interface ScheduleItem { id: string; time: string; title: string }
export interface WeddingEvent { id: string; title: string; date: string; time: string; venue: string; notes: string; schedule: ScheduleItem[]; tasks: EventTask[] }
export type ShopKind = 'item' | 'gift' | 'sagun' | 'task';
export interface ShopItem { id: string; kind: ShopKind; title: string; qty: number; estPrice: number; done: boolean; due: string; person: string; direction: 'given' | 'received'; amount: number; notes: string }

export const toExpense = (r: LocalRecord): Expense => ({
  id: r.id, title: str(r.data.title), category: str(r.data.category), vendorId: str(r.data.vendorId), amount: num(r.data.amount), dueDate: str(r.data.dueDate), notes: str(r.data.notes),
  payments: arr(r.data.payments, (p) => {
    const pay: Payment = { id: str(p.id, crypto.randomUUID()), date: str(p.date), amount: num(p.amount), note: str(p.note) };
    if (typeof p.method === 'string' && p.method) pay.method = p.method;
    if (p.voided === true) { pay.voided = true; pay.voidedAt = str(p.voidedAt); }
    const revs = arr(p.revisions, (x) => ({ at: str(x.at), date: str(x.date), amount: num(x.amount), method: str(x.method), note: str(x.note) }));
    if (revs.length) pay.revisions = revs;
    return pay;
  }),
});
export const toVendor = (r: LocalRecord): Vendor => ({
  id: r.id, name: str(r.data.name), service: str(r.data.service), phone: str(r.data.phone), notes: str(r.data.notes),
  status: (['inquiry', 'booked', 'confirmed', 'cancelled'] as const).find((s) => s === r.data.status) ?? 'inquiry',
});
export const toEvent = (r: LocalRecord): WeddingEvent => ({
  id: r.id, title: str(r.data.title), date: str(r.data.date), time: str(r.data.time), venue: str(r.data.venue), notes: str(r.data.notes),
  schedule: arr(r.data.schedule, (s) => ({ id: str(s.id, crypto.randomUUID()), time: str(s.time), title: str(s.title) })),
  tasks: arr(r.data.tasks, (t) => ({ id: str(t.id, crypto.randomUUID()), title: str(t.title), done: t.done === true, due: str(t.due) })),
});
export const toShop = (r: LocalRecord): ShopItem => ({
  id: r.id, kind: (['item', 'gift', 'sagun', 'task'] as const).find((k) => k === r.data.kind) ?? 'item', title: str(r.data.title), qty: num(r.data.qty, 1), estPrice: num(r.data.estPrice),
  done: r.data.done === true, due: str(r.data.due), person: str(r.data.person), direction: r.data.direction === 'given' ? 'given' : 'received', amount: num(r.data.amount), notes: str(r.data.notes),
});

/** Live list of non-deleted records of one collection, newest-created last. */
export function useRecords<T>(col: Collection, parse: (r: LocalRecord) => T): T[] | undefined {
  return useLiveQuery(async () => (await db.records.where('col').equals(col).toArray()).filter((r) => !r.deleted).sort((a, b) => a.updatedAt - b.updatedAt).map(parse), [col]);
}

export interface BudgetCategory { id: string; name: string; limit: number }
export interface Budget { total: number; categories: BudgetCategory[] }
export const readBudget = (data: Record<string, unknown> | undefined): Budget => ({
  total: num(data?.total),
  categories: arr(data?.categories, (c) => ({ id: str(c.id, crypto.randomUUID()), name: str(c.name), limit: num(c.limit) })),
});
export function useBudget(): Budget | undefined {
  return useLiveQuery(async () => readBudget((await db.settings.get('budget'))?.data), []);
}

export const todayStr = (): string => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
export const rs = (n: number): string => `${tr('रु')} ${Math.round(n).toLocaleString('en-IN')}`;

// ---------- Management team (private; separate from guests) ----------
export const TEAM_CATEGORIES = ['family', 'relatives', 'friends', 'hall', 'catering', 'decoration', 'photo', 'transport', 'reception', 'other'] as const;
export type TeamCategory = (typeof TEAM_CATEGORIES)[number];
export interface TeamMember { id: string; name: string; phone: string; category: TeamCategory; responsibility: string; notes: string }
export interface TeamTask { id: string; memberId: string; title: string; due: string; done: boolean; notes: string }
export const toMember = (r: LocalRecord): TeamMember => ({
  id: r.id, name: str(r.data.name), phone: str(r.data.phone), responsibility: str(r.data.responsibility), notes: str(r.data.notes),
  category: TEAM_CATEGORIES.find((c) => c === r.data.category) ?? 'other',
});
export const toTeamTask = (r: LocalRecord): TeamTask => ({
  id: r.id, memberId: str(r.data.memberId), title: str(r.data.title), due: str(r.data.due), done: r.data.done === true, notes: str(r.data.notes),
});

// ---------- Invitation sending status (activity is NOT delivery) ----------
export const INVITE_STATUSES = ['not_sent', 'ready', 'sent', 'pending'] as const;
export type InviteStatus = (typeof INVITE_STATUSES)[number];
export interface InviteState { guestId: string; status: InviteStatus; shareCount: number; lastSharedAt: string; updateNoticeAt: string }
export const toInviteState = (r: LocalRecord): InviteState => ({
  guestId: r.id, status: INVITE_STATUSES.find((s) => s === r.data.status) ?? 'not_sent', shareCount: num(r.data.shareCount), lastSharedAt: str(r.data.lastSharedAt), updateNoticeAt: str(r.data.updateNoticeAt),
});

/** Built-in fallback bucket names (not typed by the user) follow the language; names the user typed are never translated. */
export const bucketName = (name: string): string => (name === 'समूह छैन' || name === 'अन्य' ? tr(name) : name);

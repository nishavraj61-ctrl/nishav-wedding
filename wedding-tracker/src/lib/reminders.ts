import { remainingOf } from './money';
import type { Expense, ShopItem, TeamTask, WeddingEvent } from './records';

export interface Reminder {
  key: string; // Nepali interface text (translated with tr)
  vars: Record<string, string | number>;
  level: 'late' | 'soon' | 'info';
}

const addDays = (ymd: string, n: number): string => {
  const [y, m, d] = ymd.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + n));
  return dt.toISOString().slice(0, 10);
};
export const daysBetween = (from: string, to: string): number => {
  const a = from.split('-').map(Number);
  const b = to.split('-').map(Number);
  return Math.round((Date.UTC(b[0], b[1] - 1, b[2]) - Date.UTC(a[0], a[1] - 1, a[2])) / 86400000);
};

export function upcomingEvents(events: WeddingEvent[], today: string, limit = 3): WeddingEvent[] {
  return events.filter((e) => e.date && e.date >= today).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time)).slice(0, limit);
}

/** Things that need attention. Nothing is invented: every line comes from saved records. */
export function buildReminders(p: { today: string; expenses: Expense[]; shop: ShopItem[]; events: WeddingEvent[]; teamTasks: TeamTask[]; unsentInvites: number; pendingRsvp: number }): Reminder[] {
  const out: Reminder[] = [];
  const soon = addDays(p.today, 7);
  for (const e of p.expenses) {
    const left = remainingOf(e);
    if (!e.dueDate || left <= 0) continue;
    if (e.dueDate < p.today) out.push({ key: 'भुक्तानी म्याद नाघ्यो: {title} (बाँकी {amount})', vars: { title: e.title, amount: Math.round(left).toLocaleString('en-IN') }, level: 'late' });
    else if (e.dueDate <= soon) out.push({ key: 'भुक्तानी नजिक: {title} ({date})', vars: { title: e.title, date: e.dueDate }, level: 'soon' });
  }
  const tasks: { title: string; due: string }[] = [
    ...p.shop.filter((s) => s.kind === 'task' && !s.done).map((s) => ({ title: s.title, due: s.due })),
    ...p.events.flatMap((ev) => ev.tasks.filter((x) => !x.done).map((x) => ({ title: `${ev.title}: ${x.title}`, due: x.due }))),
    ...p.teamTasks.filter((x) => !x.done).map((x) => ({ title: x.title, due: x.due })),
  ];
  for (const x of tasks) {
    if (!x.due) continue;
    if (x.due < p.today) out.push({ key: 'काम म्याद नाघ्यो: {title}', vars: { title: x.title }, level: 'late' });
    else if (x.due <= soon) out.push({ key: 'काम नजिक: {title} ({date})', vars: { title: x.title, date: x.due }, level: 'soon' });
  }
  for (const ev of upcomingEvents(p.events, p.today, 5)) {
    const d = daysBetween(p.today, ev.date);
    if (d <= 14) out.push({ key: '{title} मा {days} दिन बाँकी', vars: { title: ev.title, days: d }, level: 'info' });
  }
  if (p.unsentInvites > 0) out.push({ key: '{n} निमन्त्रणा अझै पठाइएको छैन', vars: { n: p.unsentInvites }, level: 'info' });
  if (p.pendingRsvp > 0) out.push({ key: '{n} जनाको RSVP जवाफ बाँकी', vars: { n: p.pendingRsvp }, level: 'info' });
  const rank = { late: 0, soon: 1, info: 2 } as const;
  return out.sort((a, b) => rank[a.level] - rank[b.level]);
}

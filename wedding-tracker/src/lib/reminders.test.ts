import { describe, expect, it } from 'vitest';
import { buildReminders, daysBetween, upcomingEvents } from './reminders';
import type { Expense, WeddingEvent } from './records';

const exp = (p: Partial<Expense>): Expense => ({ id: 'e', title: 'हल', category: '', vendorId: '', amount: 1000, dueDate: '', notes: '', payments: [], ...p });
const ev = (p: Partial<WeddingEvent>): WeddingEvent => ({ id: 'v', title: 'विवाह', date: '', time: '', venue: '', notes: '', schedule: [], tasks: [], ...p });

describe('reminders', () => {
  it('flags overdue and near payments but not paid ones', () => {
    const r = buildReminders({ today: '2027-01-10', expenses: [exp({ dueDate: '2027-01-05' }), exp({ id: 'b', dueDate: '2027-01-12' }), exp({ id: 'c', dueDate: '2027-01-01', payments: [{ id: 'p', date: '', amount: 1000, note: '' }] })], shop: [], events: [], teamTasks: [], unsentInvites: 0, pendingRsvp: 0 });
    expect(r.map((x) => x.level)).toEqual(['late', 'soon']);
  });
  it('counts days to events and lists unsent invitations', () => {
    expect(daysBetween('2027-05-01', '2027-05-09')).toBe(8);
    const r = buildReminders({ today: '2027-05-01', expenses: [], shop: [], events: [ev({ date: '2027-05-09' })], teamTasks: [{ id: 't', memberId: 'm', title: 'फूल', due: '2027-04-30', done: false, notes: '' }], unsentInvites: 3, pendingRsvp: 2 });
    expect(r[0].level).toBe('late');
    expect(r.some((x) => x.vars.days === 8)).toBe(true);
    expect(r.some((x) => x.vars.n === 3)).toBe(true);
  });
  it('orders upcoming events', () => {
    expect(upcomingEvents([ev({ id: '2', date: '2027-05-10' }), ev({ id: '1', date: '2027-05-02' }), ev({ id: '0', date: '2027-04-01' })], '2027-05-01').map((e) => e.id)).toEqual(['1', '2']);
  });
});

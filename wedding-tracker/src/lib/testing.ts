import type { Cloud, CloudHandlers } from './cloud';
import type { Attendance, Guest, LocalRecord, SettingsDoc } from '../types';

/** In-memory stand-in for Firestore, used only by the tests. `online=false` makes every call fail like a lost connection. */
export function fakeCloud() {
  const guests = new Map<string, Guest>();
  const invitations = new Map<string, { guestId: string; salutationNe: string; maxAttendees: number }>();
  const att = new Map<string, Attendance>();
  const settings = new Map<string, SettingsDoc>();
  const records = new Map<string, LocalRecord>();
  const state = { online: true, writes: 0 };
  const guard = () => {
    if (!state.online) throw new Error('offline');
  };
  const cloud: Cloud = {
    async getGuest(id) {
      guard();
      return guests.get(id) ?? null;
    },
    async createGuest(g) {
      guard();
      state.writes++;
      guests.set(g.id, g);
      invitations.set(g.token, { guestId: g.id, salutationNe: g.salutationNe, maxAttendees: g.maxAttendees });
    },
    async updateGuest(g) {
      guard();
      state.writes++;
      guests.set(g.id, g);
      invitations.set(g.token, { guestId: g.id, salutationNe: g.salutationNe, maxAttendees: g.maxAttendees });
    },
    async deleteGuest(g) {
      guard();
      guests.delete(g.id);
      invitations.delete(g.token);
      att.delete(g.id);
    },
    async getAttendance(id) {
      guard();
      return att.get(id) ?? null;
    },
    async setAttendance(a) {
      guard();
      state.writes++;
      att.set(a.guestId, a);
    },
    async getSettings(id) {
      guard();
      return settings.get(id) ?? null;
    },
    async setSettings(s) {
      guard();
      state.writes++;
      settings.set(s.id, s);
    },
    async getRecord(col, id) {
      guard();
      return records.get(`${col}/${id}`) ?? null;
    },
    async setRecord(r) {
      guard();
      state.writes++;
      records.set(r.key, r);
    },
    subscribe(_h: CloudHandlers) {
      return () => {};
    },
  };
  return { cloud, guests, invitations, att, settings, records, state };
}

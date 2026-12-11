import { getFirestore, collection, doc, getDoc, onSnapshot, query, where, writeBatch, setDoc, type Firestore } from 'firebase/firestore';
import { asSide, getOwner, getSide } from '@invite/lib/side';
import { firebaseApp } from './backend';
import type { Cloud } from './cloud';
import { COLLECTIONS, type Attendance, type Guest, type LocalRecord, type Rsvp, type SettingsDoc } from '../types';

const ms = (v: unknown): number => {
  if (typeof v === 'number') return v;
  if (v && typeof (v as { toMillis?: unknown }).toMillis === 'function') return (v as { toMillis: () => number }).toMillis();
  return 0;
};

/** Settings have fixed ids ('catering', 'app'). The bride's side stores hers under "bride_<id>" so the two sides never share one document. */
const settingsDocId = (id: string) => (getSide() === 'bride' ? `bride_${id}` : id);
const settingsLocalId = (docId: string) => docId.replace(/^bride_/, '');

/** Firestore version of the Cloud interface. Same collections the invitation website uses. */
export function firebaseCloud(): Cloud {
  const db: Firestore = getFirestore(firebaseApp());

  return {
    async getGuest(id) {
      const s = await getDoc(doc(db, 'guests', id));
      return s.exists() ? ({ ...(s.data() as Guest), id: s.id }) : null;
    },
    async createGuest(g) {
      const b = writeBatch(db);
      b.set(doc(db, 'guests', g.id), { ...g, side: asSide(g.side), owner: getOwner() });
      b.set(doc(db, 'invitations', g.token), { guestId: g.id, salutationNe: g.salutationNe, salutationEn: g.salutationEn, maxAttendees: g.maxAttendees, side: asSide(g.side), owner: getOwner(), openCount: 0 });
      await b.commit();
    },
    async updateGuest(g) {
      const b = writeBatch(db);
      b.set(doc(db, 'guests', g.id), { ...g, side: asSide(g.side), owner: getOwner() });
      b.update(doc(db, 'invitations', g.token), { salutationNe: g.salutationNe, salutationEn: g.salutationEn, maxAttendees: g.maxAttendees });
      await b.commit();
    },
    async deleteGuest(g) {
      const b = writeBatch(db);
      b.delete(doc(db, 'guests', g.id));
      b.delete(doc(db, 'invitations', g.token));
      b.delete(doc(db, 'rsvpResponses', g.token));
      b.delete(doc(db, 'attendance', g.id));
      await b.commit();
    },
    async getAttendance(guestId) {
      const s = await getDoc(doc(db, 'attendance', guestId));
      return s.exists() ? { guestId, actual: Number(s.data().actual) || 0, updatedAt: ms(s.data().updatedAt) } : null;
    },
    async setAttendance(a) {
      await setDoc(doc(db, 'attendance', a.guestId), { actual: a.actual, side: getSide(), owner: getOwner(), updatedAt: a.updatedAt });
    },
    async getSettings(id) {
      const s = await getDoc(doc(db, 'settings', settingsDocId(id)));
      return s.exists() ? { id, data: (s.data().data as Record<string, unknown>) ?? {}, updatedAt: ms(s.data().updatedAt) } : null;
    },
    async setSettings(s: SettingsDoc) {
      await setDoc(doc(db, 'settings', settingsDocId(s.id)), { data: s.data, side: getSide(), owner: getOwner(), updatedAt: s.updatedAt });
    },
    async getRecord(col, id) {
      const s = await getDoc(doc(db, col, id));
      return s.exists() ? { key: `${col}/${id}`, col, id, data: (s.data().data as Record<string, unknown>) ?? {}, updatedAt: ms(s.data().updatedAt), deleted: Boolean(s.data().deleted) } : null;
    },
    async setRecord(r: LocalRecord) {
      await setDoc(doc(db, r.col, r.id), { data: r.data, side: getSide(), owner: getOwner(), updatedAt: r.updatedAt, deleted: Boolean(r.deleted) });
    },
    subscribe(h, onError) {
      const labelled = (label: string) => (e: unknown) => onError(e, label);
      const unsubs = [
        onSnapshot(query(collection(db, 'guests'), where('owner', '==', getOwner())), (snap) => h.guests(snap.docs.map((d) => ({ ...(d.data() as Guest), id: d.id }))), labelled('guests')),
        onSnapshot(
          query(collection(db, 'rsvpResponses'), where('owner', '==', getOwner())),
          (snap) =>
            h.rsvps(
              snap.docs.map(
                (d): Rsvp => ({ token: d.id, guestId: String(d.data().guestId ?? ''), status: d.data().status === 'yes' ? 'yes' : 'no', attendees: Number(d.data().attendees) || 0, message: String(d.data().message ?? ''), side: asSide(d.data().side), updatedAt: ms(d.data().updatedAt) }),
              ),
            ),
          labelled('rsvpResponses'),
        ),
        onSnapshot(query(collection(db, 'attendance'), where('owner', '==', getOwner())), (snap) => h.attendance(snap.docs.map((d): Attendance => ({ guestId: d.id, actual: Number(d.data().actual) || 0, updatedAt: ms(d.data().updatedAt) }))), labelled('attendance')),
        onSnapshot(
          query(collection(db, 'invitations'), where('owner', '==', getOwner())),
          (snap) => {
            const m: Record<string, number> = {};
            snap.docs.forEach((d) => (m[d.id] = Number(d.data().openCount) || 0));
            h.opens(m);
          },
          labelled('invitations'),
        ),
        onSnapshot(query(collection(db, 'settings'), where('owner', '==', getOwner())), (snap) => h.settings(snap.docs.map((d): SettingsDoc => ({ id: settingsLocalId(d.id), data: (d.data().data as Record<string, unknown>) ?? {}, updatedAt: ms(d.data().updatedAt) }))), labelled('settings')),
      ];
      for (const col of COLLECTIONS) {
        unsubs.push(
          onSnapshot(
            query(collection(db, col), where('owner', '==', getOwner())),
            (snap) => h.records(col, snap.docs.map((d): LocalRecord => ({ key: `${col}/${d.id}`, col, id: d.id, data: (d.data().data as Record<string, unknown>) ?? {}, updatedAt: ms(d.data().updatedAt), deleted: Boolean(d.data().deleted) }))),
            labelled(col),
          ),
        );
      }
      return () => unsubs.forEach((u) => u());
    },
  };
}

/** Diagnostics for the "not an admin" banner: tries a few small reads and says what each one got. Reads only. */
export async function probeAccess(uid: string): Promise<string> {
  const db = getFirestore(firebaseApp());
  const { getDocs, limit } = await import('firebase/firestore');
  const out: string[] = [`owner=${getOwner() === uid ? 'ok' : getOwner() || 'EMPTY'}`];
  const check = async (name: string, fn: () => Promise<unknown>) => {
    try {
      await fn();
      out.push(`${name}:ok`);
    } catch (e) {
      out.push(`${name}:${typeof e === 'object' && e && 'code' in e ? String((e as { code: unknown }).code) : 'err'}`);
    }
  };
  await check('adminDoc', async () => {
    const s = await getDoc(doc(db, 'admins', uid));
    if (!s.exists()) throw { code: 'MISSING' };
    out.push(`side=${String(s.data().side)}`);
  });
  await check('expensesByOwner', () => getDocs(query(collection(db, 'expenses'), where('owner', '==', uid), limit(1))));
  await check('guestsByOwner', () => getDocs(query(collection(db, 'guests'), where('owner', '==', uid), limit(1))));
  await check('expensesBySide', () => getDocs(query(collection(db, 'expenses'), where('side', '==', 'groom'), limit(1))));
  return out.join(' · ');
}

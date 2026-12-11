import { beforeEach, describe, expect, it } from 'vitest';
import { TrackerDbClass, type TrackerDb } from './db';
import { cloudToLocal, saveRecordLocal, createGuestLocal, deleteGuestOnline, flushOutbox, resolveConflict, setAttendanceLocal, updateGuestLocal } from './sync';
import { fakeCloud } from './testing';
import { byGroup, summarize } from './stats';
import { headcount, quantities, readCatering } from './catering';
import type { Guest, GuestEdit, Rsvp } from '../types';

const edit = (over: Partial<GuestEdit> = {}): GuestEdit => ({ nameNe: 'निशा गिरी', nameEn: '', salutationNe: 'श्रीमान् निशा गिरीज्यू', salutationEn: '', group: 'वरपक्ष', phone: '', maxAttendees: 4, ...over });
let db: TrackerDb;
let n = 0;
beforeEach(() => {
  db = new TrackerDbClass(`test-${n++}`);
});

describe('offline-first sync', () => {
  it('creates a guest offline and sends it once when the internet returns, with one guestId and a stable token', async () => {
    const c = fakeCloud();
    c.state.online = false;
    const g = await createGuestLocal(db, edit());
    expect(g.token).toHaveLength(16);
    const failed = await flushOutbox(db, c.cloud);
    expect(failed.error).toBeTruthy();
    expect(await db.outbox.count()).toBe(1); // still safely queued
    expect(c.guests.size).toBe(0);

    c.state.online = true;
    const ok = await flushOutbox(db, c.cloud);
    expect(ok.sent).toBe(1);
    expect(c.guests.get(g.id)?.token).toBe(g.token);
    expect(c.invitations.get(g.token)?.guestId).toBe(g.id);
    await flushOutbox(db, c.cloud); // sending again creates nothing new
    expect(c.guests.size).toBe(1);
    expect(await db.outbox.count()).toBe(0);
  });

  it('editing keeps guestId and token and merges with an unsent create (no duplicate guest)', async () => {
    const c = fakeCloud();
    const g = await createGuestLocal(db, edit());
    await updateGuestLocal(db, g.id, edit({ salutationNe: 'श्रीमती निशा गिरीज्यू' }));
    expect(await db.outbox.count()).toBe(1);
    await flushOutbox(db, c.cloud);
    expect(c.guests.size).toBe(1);
    expect(c.guests.get(g.id)?.token).toBe(g.token);
    expect(c.guests.get(g.id)?.salutationNe).toBe('श्रीमती निशा गिरीज्यू');
  });

  it('does NOT overwrite a newer cloud edit: it becomes a conflict', async () => {
    const c = fakeCloud();
    const g = await createGuestLocal(db, edit());
    await flushOutbox(db, c.cloud);
    // the invitation admin edits the same guest in the cloud
    const remote = { ...c.guests.get(g.id)!, group: 'वधूपक्ष', updatedAt: Date.now() + 5000 };
    c.guests.set(g.id, remote);
    // meanwhile the tracker edits offline from the old version
    await updateGuestLocal(db, g.id, edit({ group: 'साथी' }));
    const r = await flushOutbox(db, c.cloud);
    expect(r.conflicts).toBe(1);
    expect(c.guests.get(g.id)?.group).toBe('वधूपक्ष'); // cloud untouched
    const op = (await db.outbox.toArray())[0];
    expect(op.status).toBe('conflict');

    await resolveConflict(db, op.seq!, 'cloud');
    expect((await db.guests.get(g.id))?.group).toBe('वधूपक्ष');
    expect(await db.outbox.count()).toBe(0);
  });

  it('"keep mine" sends the local edit over the newer cloud copy', async () => {
    const c = fakeCloud();
    const g = await createGuestLocal(db, edit());
    await flushOutbox(db, c.cloud);
    c.guests.set(g.id, { ...c.guests.get(g.id)!, group: 'वधूपक्ष', updatedAt: Date.now() + 5000 });
    await updateGuestLocal(db, g.id, edit({ group: 'साथी' }));
    await flushOutbox(db, c.cloud);
    const op = (await db.outbox.toArray())[0];
    await resolveConflict(db, op.seq!, 'mine');
    const r = await flushOutbox(db, c.cloud);
    expect(r.sent).toBe(1);
    expect(c.guests.get(g.id)?.group).toBe('साथी');
  });

  it('incoming cloud data never overwrites an unsent local edit', async () => {
    const c = fakeCloud();
    const g = await createGuestLocal(db, edit());
    await flushOutbox(db, c.cloud);
    await updateGuestLocal(db, g.id, edit({ group: 'साथी' })); // unsent
    await cloudToLocal(db).guests([{ ...(c.guests.get(g.id) as Guest), group: 'cloud-old' }]);
    expect((await db.guests.get(g.id))?.group).toBe('साथी');
  });

  it('a guest created in the cloud by the invitation admin appears locally, once', async () => {
    const cloudGuest: Guest = { ...edit(), id: 'g-1', token: 'abcdEFGH23456789', createdFrom: 'invite-admin', createdAt: 1 };
    await cloudToLocal(db).guests([cloudGuest]);
    await cloudToLocal(db).guests([cloudGuest]);
    expect(await db.guests.count()).toBe(1);
  });

  it('keeps RSVP and actual attendance separate and conflict-checks attendance', async () => {
    const c = fakeCloud();
    const g = await createGuestLocal(db, edit());
    await flushOutbox(db, c.cloud);
    await setAttendanceLocal(db, g.id, 3);
    await flushOutbox(db, c.cloud);
    expect(c.att.get(g.id)?.actual).toBe(3);
    c.att.set(g.id, { guestId: g.id, actual: 4, updatedAt: Date.now() + 9000 }); // another device
    await setAttendanceLocal(db, g.id, 2);
    const r = await flushOutbox(db, c.cloud);
    expect(r.conflicts).toBe(1);
    expect(c.att.get(g.id)?.actual).toBe(4);
  });

  it('delete works online and removes local leftovers; a failed delete changes nothing locally', async () => {
    const c = fakeCloud();
    const g = await createGuestLocal(db, edit());
    await flushOutbox(db, c.cloud);
    c.state.online = false;
    await expect(deleteGuestOnline(db, c.cloud, g)).rejects.toThrow();
    expect(await db.guests.count()).toBe(1);
    c.state.online = true;
    await deleteGuestOnline(db, c.cloud, g);
    expect(await db.guests.count()).toBe(0);
    expect(c.guests.size).toBe(0);
  });
});

describe('records (expenses, vendors, events, shopping)', () => {
  it('saves offline, sends later, and soft-delete keeps the record', async () => {
    const c = fakeCloud();
    c.state.online = false;
    await saveRecordLocal(db, 'expenses', 'e1', { title: 'हल', amount: 100000 });
    expect((await flushOutbox(db, c.cloud)).error).toBeTruthy();
    c.state.online = true;
    await flushOutbox(db, c.cloud);
    expect(c.records.get('expenses/e1')?.data.amount).toBe(100000);
    await saveRecordLocal(db, 'expenses', 'e1', { title: 'हल', amount: 100000 }, true);
    await flushOutbox(db, c.cloud);
    expect(c.records.get('expenses/e1')?.deleted).toBe(true);
    expect(c.records.size).toBe(1); // nothing was destroyed
  });
  it('a newer cloud version is not overwritten, and cloud data does not replace an unsent edit', async () => {
    const c = fakeCloud();
    await saveRecordLocal(db, 'vendors', 'v1', { name: 'A' });
    await flushOutbox(db, c.cloud);
    c.records.set('vendors/v1', { ...c.records.get('vendors/v1')!, data: { name: 'cloud' }, updatedAt: Date.now() + 9000 });
    await saveRecordLocal(db, 'vendors', 'v1', { name: 'mine' });
    expect((await flushOutbox(db, c.cloud)).conflicts).toBe(1);
    expect(c.records.get('vendors/v1')?.data.name).toBe('cloud');
    await cloudToLocal(db).records('vendors', [c.records.get('vendors/v1')!]);
    expect((await db.records.get('vendors/v1'))?.data.name).toBe('mine'); // unsent edit protected
    const op = (await db.outbox.toArray())[0];
    await resolveConflict(db, op.seq!, 'cloud');
    expect((await db.records.get('vendors/v1'))?.data.name).toBe('cloud');
  });
});

describe('local database', () => {
  it('lists guests in the order they were created (the screens depend on this index)', async () => {
    await db.guests.bulkPut([
      { ...edit({ nameNe: 'दोस्रो' }), id: 'b', token: 'tb', createdFrom: 'tracker', createdAt: 2 },
      { ...edit({ nameNe: 'पहिलो' }), id: 'a', token: 'ta', createdFrom: 'tracker', createdAt: 1 },
    ]);
    expect((await db.guests.orderBy('createdAt').toArray()).map((g) => g.id)).toEqual(['a', 'b']);
  });
});

describe('numbers', () => {
  const guests: Guest[] = [
    { ...edit({ maxAttendees: 4 }), id: 'a', token: 'ta', createdFrom: 'invite-admin', createdAt: 1 },
    { ...edit({ nameNe: 'रमेश', maxAttendees: 1, group: 'वधूपक्ष' }), id: 'b', token: 'tb', createdFrom: 'invite-admin', createdAt: 2 },
    { ...edit({ nameNe: 'सीता', maxAttendees: 2, group: 'वधूपक्ष' }), id: 'c', token: 'tc', createdFrom: 'invite-admin', createdAt: 3 },
  ];
  const rsvps: Rsvp[] = [
    { token: 'ta', guestId: 'a', status: 'yes', attendees: 9, message: '', updatedAt: 1 }, // above the limit: capped at 4
    { token: 'tb', guestId: 'b', status: 'no', attendees: 0, message: '', updatedAt: 1 },
  ];
  it('summary: confirmed capped at the invitation limit, RSVP and actual kept apart', () => {
    const s = summarize(guests, rsvps, [{ guestId: 'a', actual: 3, updatedAt: 1 }], { ta: 2, tb: 0, tc: 0 });
    expect(s).toMatchObject({ invitations: 3, capacity: 7, yes: 1, declined: 1, pending: 1, expectedPeople: 4, pendingCapacity: 2, actualPeople: 3, opened: 1 });
    expect(byGroup(guests, rsvps, [{ guestId: 'a', actual: 3, updatedAt: 1 }])).toEqual([
      { group: 'वरपक्ष', invitations: 1, expected: 4, actual: 3 },
      { group: 'वधूपक्ष', invitations: 2, expected: 0, actual: 0 },
    ]);
  });
  it('catering headcount: 4 confirmed + 70% of 2 pending = 5, +10% buffer rounded up = 6', () => {
    const h = headcount(4, 2, { pendingPct: 70, bufferPct: 10 });
    expect(h).toEqual({ confirmed: 4, pendingGuess: 1, buffer: 1, total: 6 });
    // 4 confirmed + round(1.4)=1 pending = 5; buffer ceil(0.5)=1; total 6
    expect(quantities([{ id: 'r', name: 'rice', unit: 'kg', perPerson: 0.15 }], 200)[0].total).toBe(30);
  });
  it('bad saved settings fall back safely', () => {
    expect(readCatering({ pendingPct: 'x', items: 5 }).pendingPct).toBe(70);
  });
});

describe('sides (groom / bride)', () => {
  it("new guests and attendance carry the signed-in admin's side", async () => {
    const { setSide } = await import('@invite/lib/side');
    try {
      setSide('bride');
      const g = await createGuestLocal(db, edit());
      await setAttendanceLocal(db, g.id, 2);
      expect(g.side).toBe('bride');
      expect((await db.attendance.get(g.id))?.side).toBe('bride');
      setSide('groom');
      expect((await createGuestLocal(db, edit())).side).toBe('groom');
    } finally {
      setSide('groom');
    }
  });
});

describe('one phone, two families', () => {
  it("the other side's data is removed from the phone when a different side signs in, but never while edits are unsent", async () => {
    const { clearIfSideChanged } = await import('./sync');
    await clearIfSideChanged(db, 'groom');
    await createGuestLocal(db, edit());
    const c = fakeCloud();
    await flushOutbox(db, c.cloud); // nothing waiting any more
    await clearIfSideChanged(db, 'bride');
    expect(await db.guests.count()).toBe(0);

    await clearIfSideChanged(db, 'bride');
    await createGuestLocal(db, edit()); // unsent edit
    await clearIfSideChanged(db, 'groom');
    expect(await db.guests.count()).toBe(1); // kept: still waiting to be sent
  });
});

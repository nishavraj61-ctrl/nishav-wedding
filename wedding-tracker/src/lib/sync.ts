import type { TrackerDb } from './db';
import type { Cloud, CloudHandlers } from './cloud';
import type { Attendance, Collection, Guest, GuestEdit, LocalRecord, OutboxOp, SettingsDoc } from '../types';
import { newGuestId, newToken } from './token';
import { getSide } from '@invite/lib/side';

/*
 * Offline-first rules (kept simple on purpose):
 * 1. Every edit is saved to the local database first and added to the outbox. The UI never waits for the internet.
 * 2. When online, the outbox is sent in order. Before overwriting a cloud record the app checks that the cloud
 *    copy has not changed since the edit was started. If it has, nothing is overwritten: it becomes a "conflict"
 *    that the admin resolves by hand (keep mine / use cloud).
 * 3. Incoming cloud data never overwrites a record that still has an unsent edit.
 * 4. Deleting is allowed only while online (no destructive offline actions).
 * Limit: timestamps come from each device's clock, so a badly wrong phone clock can confuse the check.
 */

const stamp = (g: { updatedAt?: number; createdAt?: number }) => g.updatedAt ?? g.createdAt ?? 0;

async function addOp(db: TrackerDb, op: Omit<OutboxOp, 'seq' | 'ts' | 'status'>): Promise<void> {
  await db.transaction('rw', db.outbox, async () => {
    const existing = await db.outbox.where('key').equals(op.key).first();
    if (existing && existing.status === 'pending') {
      // merge into the unsent edit: keep its original base, and keep "create" as create
      await db.outbox.update(existing.seq!, { payload: op.payload, ts: Date.now() });
    } else if (existing && existing.status === 'conflict') {
      await db.outbox.update(existing.seq!, { payload: op.payload, ts: Date.now() });
    } else {
      await db.outbox.add({ ...op, ts: Date.now(), status: 'pending' });
    }
  });
}

export async function createGuestLocal(db: TrackerDb, edit: GuestEdit): Promise<Guest> {
  const now = Date.now();
  const g: Guest = { ...edit, id: newGuestId(), token: newToken(), side: getSide(), createdFrom: 'tracker', createdAt: now, updatedAt: now };
  await db.transaction('rw', db.guests, db.outbox, async () => {
    await db.guests.put(g);
    await addOp(db, { kind: 'guest-create', key: `guest:${g.id}`, payload: g, baseUpdatedAt: 0 });
  });
  return g;
}

/** guestId and token are never changed by an edit. */
export async function updateGuestLocal(db: TrackerDb, id: string, edit: GuestEdit): Promise<void> {
  await db.transaction('rw', db.guests, db.outbox, async () => {
    const cur = await db.guests.get(id);
    if (!cur) return;
    const next: Guest = { ...cur, ...edit, updatedAt: Date.now() };
    await db.guests.put(next);
    const pendingCreate = await db.outbox.where('key').equals(`guest:${id}`).first();
    if (pendingCreate?.kind === 'guest-create') {
      await db.outbox.update(pendingCreate.seq!, { payload: next });
    } else {
      await addOp(db, { kind: 'guest-update', key: `guest:${id}`, payload: next, baseUpdatedAt: stamp(cur) });
    }
  });
}

export async function setAttendanceLocal(db: TrackerDb, guestId: string, actual: number): Promise<void> {
  const a: Attendance = { guestId, actual: Math.max(0, Math.round(actual)), side: getSide(), updatedAt: Date.now() };
  await db.transaction('rw', db.attendance, db.outbox, async () => {
    const cur = await db.attendance.get(guestId);
    await db.attendance.put(a);
    await addOp(db, { kind: 'attendance-set', key: `attendance:${guestId}`, payload: a, baseUpdatedAt: cur?.updatedAt ?? 0 });
  });
}

export async function setSettingsLocal(db: TrackerDb, id: string, data: Record<string, unknown>): Promise<void> {
  const s: SettingsDoc = { id, data, updatedAt: Date.now() };
  await db.transaction('rw', db.settings, db.outbox, async () => {
    const cur = await db.settings.get(id);
    await db.settings.put(s);
    await addOp(db, { kind: 'settings-set', key: `settings:${id}`, payload: s, baseUpdatedAt: cur?.updatedAt ?? 0 });
  });
}

/** Saves (or soft-deletes, with deleted=true) a record locally and queues it for the cloud. */
export async function saveRecordLocal(db: TrackerDb, col: Collection, id: string, data: Record<string, unknown>, deleted = false): Promise<void> {
  const key = `${col}/${id}`;
  await db.transaction('rw', db.records, db.outbox, async () => {
    const cur = await db.records.get(key);
    const r: LocalRecord = { key, col, id, data, updatedAt: Date.now(), deleted };
    await db.records.put(r);
    await addOp(db, { kind: 'record-set', key: `rec:${key}`, payload: r, baseUpdatedAt: cur?.updatedAt ?? 0 });
  });
}

export interface FlushResult {
  sent: number;
  conflicts: number;
  /** Set when sending stopped early (usually: no internet). Unsent edits stay safely in the outbox. */
  error?: unknown;
}

export async function flushOutbox(db: TrackerDb, cloud: Cloud): Promise<FlushResult> {
  let sent = 0;
  const ops = (await db.outbox.orderBy('seq').toArray()).filter((o) => o.status === 'pending');
  for (const op of ops) {
    try {
      const outcome = await sendOne(db, cloud, op);
      if (outcome === 'sent') {
        await db.outbox.delete(op.seq!);
        sent += 1;
      }
    } catch (error) {
      const conflicts = await db.outbox.where('status').equals('conflict').count();
      return { sent, conflicts, error };
    }
  }
  return { sent, conflicts: await db.outbox.where('status').equals('conflict').count() };
}

async function markConflict(db: TrackerDb, op: OutboxOp, cloudCopy: unknown): Promise<'conflict'> {
  await db.outbox.update(op.seq!, { status: 'conflict', cloudCopy: cloudCopy ?? null });
  return 'conflict';
}

async function sendOne(db: TrackerDb, cloud: Cloud, op: OutboxOp): Promise<'sent' | 'conflict'> {
  switch (op.kind) {
    case 'guest-create': {
      const g = op.payload as Guest;
      // the same guestId can only ever exist once; creating again is harmless
      await cloud.createGuest(g);
      return 'sent';
    }
    case 'guest-update': {
      const g = op.payload as Guest;
      const remote = await cloud.getGuest(g.id);
      if (!remote) return markConflict(db, op, null);
      if (stamp(remote) > op.baseUpdatedAt) return markConflict(db, op, remote);
      await cloud.updateGuest(g);
      return 'sent';
    }
    case 'attendance-set': {
      const a = op.payload as Attendance;
      const remote = await cloud.getAttendance(a.guestId);
      if (remote && remote.updatedAt > op.baseUpdatedAt) return markConflict(db, op, remote);
      await cloud.setAttendance(a);
      return 'sent';
    }
    case 'record-set': {
      const r = op.payload as LocalRecord;
      const remote = await cloud.getRecord(r.col, r.id);
      if (remote && remote.updatedAt > op.baseUpdatedAt) return markConflict(db, op, remote);
      await cloud.setRecord(r);
      return 'sent';
    }
    case 'settings-set': {
      const s = op.payload as SettingsDoc;
      const remote = await cloud.getSettings(s.id);
      if (remote && remote.updatedAt > op.baseUpdatedAt) return markConflict(db, op, remote);
      await cloud.setSettings(s);
      return 'sent';
    }
  }
}

/** Admin decision for a conflict. "mine" re-sends the local edit on top of the newer cloud copy; "cloud" drops the local edit. */
export async function resolveConflict(db: TrackerDb, seq: number, choice: 'mine' | 'cloud'): Promise<void> {
  const op = await db.outbox.get(seq);
  if (!op || op.status !== 'conflict') return;
  if (choice === 'mine') {
    const remote = op.cloudCopy as { updatedAt?: number; createdAt?: number } | null;
    await db.outbox.update(seq, { status: 'pending', baseUpdatedAt: remote ? stamp(remote) : 0, cloudCopy: undefined });
    return;
  }
  await db.transaction('rw', db.guests, db.attendance, db.settings, db.records, db.outbox, async () => {
    if (op.kind === 'record-set') {
      const r = op.payload as LocalRecord;
      if (op.cloudCopy) await db.records.put(op.cloudCopy as LocalRecord);
      else await db.records.delete(r.key);
    } else if (op.kind === 'guest-update') {
      if (op.cloudCopy) await db.guests.put(op.cloudCopy as Guest);
      else await db.guests.delete((op.payload as Guest).id);
    } else if (op.kind === 'attendance-set') {
      const a = op.payload as Attendance;
      if (op.cloudCopy) await db.attendance.put(op.cloudCopy as Attendance);
      else await db.attendance.delete(a.guestId);
    } else if (op.kind === 'settings-set') {
      const s = op.payload as SettingsDoc;
      if (op.cloudCopy) await db.settings.put(op.cloudCopy as SettingsDoc);
      else await db.settings.delete(s.id);
    }
    await db.outbox.delete(seq);
  });
}

/**
 * The same phone may be used by both families. If the signed-in side changed since last time, the other side's copy
 * is removed from this phone first (nothing is lost: it stays in the cloud), so the two never mix. Skipped while
 * edits are still waiting to be sent, so no unsent work is ever thrown away.
 */
export async function clearIfSideChanged(db: TrackerDb, side: string): Promise<void> {
  const prev = await db.meta.get('side');
  if (prev && prev.value !== side && (await db.outbox.count()) === 0) {
    await db.transaction('rw', [db.guests, db.rsvps, db.attendance, db.opens, db.settings, db.records], async () => {
      await Promise.all([db.guests.clear(), db.rsvps.clear(), db.attendance.clear(), db.opens.clear(), db.settings.clear(), db.records.clear()]);
    });
  }
  await db.meta.put({ key: 'side', value: side });
}

/** Online-only delete. Also removes any unsent edits for that guest. */
export async function deleteGuestOnline(db: TrackerDb, cloud: Cloud, g: Guest): Promise<void> {
  await cloud.deleteGuest(g);
  await db.transaction('rw', db.guests, db.rsvps, db.attendance, db.outbox, async () => {
    await db.guests.delete(g.id);
    await db.rsvps.delete(g.token);
    await db.attendance.delete(g.id);
    await db.outbox.where('key').anyOf([`guest:${g.id}`, `attendance:${g.id}`]).delete();
  });
}

/** Copies cloud data into the local database, but never over a record that has an unsent or conflicting edit. */
export function cloudToLocal(db: TrackerDb): CloudHandlers {
  const blocked = async (prefix: string): Promise<Set<string>> =>
    new Set((await db.outbox.toArray()).filter((o) => o.key.startsWith(prefix)).map((o) => o.key.slice(prefix.length)));

  return {
    async guests(list) {
      const skip = await blocked('guest:');
      await db.transaction('rw', db.guests, async () => {
        const ids = new Set(list.map((g) => g.id));
        for (const g of list) if (!skip.has(g.id)) await db.guests.put(g);
        for (const local of await db.guests.toArray()) if (!ids.has(local.id) && !skip.has(local.id)) await db.guests.delete(local.id);
      });
    },
    async rsvps(list) {
      await db.transaction('rw', db.rsvps, async () => {
        await db.rsvps.clear();
        await db.rsvps.bulkPut(list);
      });
    },
    async attendance(list) {
      const skip = await blocked('attendance:');
      await db.transaction('rw', db.attendance, async () => {
        const ids = new Set(list.map((a) => a.guestId));
        for (const a of list) if (!skip.has(a.guestId)) await db.attendance.put(a);
        for (const local of await db.attendance.toArray()) if (!ids.has(local.guestId) && !skip.has(local.guestId)) await db.attendance.delete(local.guestId);
      });
    },
    async opens(map) {
      await db.transaction('rw', db.opens, async () => {
        await db.opens.clear();
        await db.opens.bulkPut(Object.entries(map).map(([token, count]) => ({ token, count })));
      });
    },
    async records(col, list) {
      const skip = await blocked('rec:');
      await db.transaction('rw', db.records, async () => {
        const keys = new Set(list.map((r) => r.key));
        for (const r of list) if (!skip.has(r.key)) await db.records.put(r);
        for (const local of await db.records.where('col').equals(col).toArray()) if (!keys.has(local.key) && !skip.has(local.key)) await db.records.delete(local.key);
      });
    },
    async settings(list) {
      const skip = await blocked('settings:');
      await db.transaction('rw', db.settings, async () => {
        for (const s of list) if (!skip.has(s.id)) await db.settings.put(s);
      });
    },
  };
}

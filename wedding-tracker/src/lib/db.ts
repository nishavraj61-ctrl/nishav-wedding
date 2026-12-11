import Dexie, { type Table } from 'dexie';
import type { Attendance, Guest, LocalRecord, OutboxOp, Rsvp, SettingsDoc } from '../types';

/** Everything the Tracker shows is read from this local database, so it works with no internet. */
class TrackerDb extends Dexie {
  guests!: Table<Guest, string>;
  rsvps!: Table<Rsvp, string>;
  attendance!: Table<Attendance, string>;
  opens!: Table<{ token: string; count: number }, string>;
  settings!: Table<SettingsDoc, string>;
  outbox!: Table<OutboxOp, number>;
  meta!: Table<{ key: string; value: unknown }, string>;
  records!: Table<LocalRecord, string>;

  constructor(name = 'wedding-tracker') {
    super(name);
    this.version(1).stores({
      guests: 'id, token, group, createdAt',
      rsvps: 'token, guestId',
      attendance: 'guestId',
      opens: 'token',
      settings: 'id',
      outbox: '++seq, key, status',
      meta: 'key',
    });
    this.version(2).stores({ records: 'key, col' });
  }
}

export const db = new TrackerDb();
export type { TrackerDb };
export { TrackerDb as TrackerDbClass };

import type { Attendance, Collection, Guest, LocalRecord, Rsvp, SettingsDoc } from '../types';

/** The few cloud operations the Tracker needs. The Firebase version is in cloudFirebase.ts; tests use a fake. */
export interface Cloud {
  getGuest(id: string): Promise<Guest | null>;
  /** Writes guests/<id> and the public invitations/<token> together. Safe to repeat. */
  createGuest(g: Guest): Promise<void>;
  /** Updates guests/<id> and only the display fields of invitations/<token>. */
  updateGuest(g: Guest): Promise<void>;
  /** Removes the guest, the link and any RSVP saved under it. */
  deleteGuest(g: Guest): Promise<void>;
  getAttendance(guestId: string): Promise<Attendance | null>;
  setAttendance(a: Attendance): Promise<void>;
  getSettings(id: string): Promise<SettingsDoc | null>;
  setSettings(s: SettingsDoc): Promise<void>;
  getRecord(col: Collection, id: string): Promise<LocalRecord | null>;
  setRecord(r: LocalRecord): Promise<void>;
  /** Live updates. Returns an unsubscribe function. */
  subscribe(h: CloudHandlers, onError: (e: unknown, label?: string) => void): () => void;
}

export interface CloudHandlers {
  guests(list: Guest[]): void;
  rsvps(list: Rsvp[]): void;
  attendance(list: Attendance[]): void;
  opens(map: Record<string, number>): void;
  settings(list: SettingsDoc[]): void;
  records(col: Collection, list: LocalRecord[]): void;
}

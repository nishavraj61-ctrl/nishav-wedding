/** Same shape as the invitation website's Guest. Both apps read and write the same Firestore `guests` collection. */
export interface Guest {
  id: string; // guestId: permanent
  token: string; // secret link token: permanent
  nameNe: string;
  nameEn: string;
  salutationNe: string;
  salutationEn: string;
  group: string;
  phone: string; // private
  maxAttendees: number;
  side?: 'groom' | 'bride'; // which family invited this guest (missing = groom side)
  createdFrom: 'invite-admin' | 'tracker';
  createdAt: number;
  updatedAt?: number;
}

export type GuestEdit = Pick<Guest, 'nameNe' | 'nameEn' | 'salutationNe' | 'salutationEn' | 'group' | 'phone' | 'maxAttendees'>;

export interface Rsvp {
  token: string;
  guestId: string;
  status: 'yes' | 'no';
  attendees: number;
  message: string;
  side?: 'groom' | 'bride';
  updatedAt: number;
}

/** What actually happened on the wedding day. Kept apart from the RSVP on purpose. */
export interface Attendance {
  guestId: string;
  actual: number;
  side?: 'groom' | 'bride';
  updatedAt: number;
}

export interface SettingsDoc {
  id: string; // 'catering' | 'app'
  data: Record<string, unknown>;
  updatedAt: number;
}

/** Budget, expenses, vendors, events and shopping all share this simple record shape. */
export const COLLECTIONS = ['expenses', 'vendors', 'weddingEvents', 'shopping', 'team', 'teamTasks', 'invitationStatus'] as const;
export type Collection = (typeof COLLECTIONS)[number];

export interface LocalRecord {
  key: string; // "<col>/<id>"
  col: Collection;
  id: string;
  data: Record<string, unknown>;
  updatedAt: number;
  /** Soft delete: the record is hidden but not destroyed, so deleting offline is safe and reversible. */
  deleted?: boolean;
}

export type OutboxKind = 'guest-create' | 'guest-update' | 'attendance-set' | 'settings-set' | 'record-set';

export interface OutboxOp {
  seq?: number;
  kind: OutboxKind;
  key: string; // e.g. "guest:<id>", "attendance:<id>", "settings:<id>"
  payload: unknown;
  /** updatedAt of the cloud copy this edit was based on. If the cloud is newer at sync time, it is a conflict. */
  baseUpdatedAt: number;
  ts: number;
  status: 'pending' | 'conflict';
  /** The cloud version at the time of conflict (null = it no longer exists in the cloud). */
  cloudCopy?: unknown;
}

import type { Side } from '../lib/side';

/** One invitation recipient (a person or a family). guestId and token never change after creation. */
export interface Guest {
  id: string; // guestId: random, permanent
  token: string; // secret link token: random, permanent, never derived from the name
  nameNe: string;
  nameEn: string;
  salutationNe: string; // shown on the card, e.g. "श्रीमान् निशा गिरीज्यू" (editable)
  salutationEn: string;
  group: string; // category, e.g. "वरपक्ष", "साथीभाइ"
  phone: string; // PRIVATE: stored in guests only, never in the public invitations doc
  maxAttendees: number; // how many people this invitation covers (1 = individual, 4 = family of four)
  side?: Side; // which family invited this guest (missing = groom side)
  owner?: string; // uid of the admin who owns this guest
  createdFrom: 'invite-admin' | 'tracker';
  createdAt: number;
  updatedAt?: number; // used by the Tracker to detect edit conflicts
}

/** What the public link can read. No phone number, no private notes. */
export interface InvitationDoc {
  guestId: string;
  salutationNe: string;
  salutationEn: string;
  maxAttendees: number;
  side: Side;
  owner?: string; // uid of the admin who owns the guest (copied onto the RSVP so only that admin can read it)
  openCount: number;
  firstOpenedAt?: unknown; // Firestore timestamp, set the first time the link is opened
}

export interface GuestDraft {
  nameNe: string;
  nameEn: string;
  salutationNe: string;
  salutationEn: string;
  group: string;
  phone: string;
  maxAttendees: number;
}

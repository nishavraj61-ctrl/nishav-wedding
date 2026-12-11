import { backendReady, firebaseApp } from './backend';
import { asSide, getSide, getOwner } from './side';
import { newGuestId, newToken } from './token';
import type { Guest, GuestDraft, InvitationDoc } from '../types/guest';

/**
 * Guest data access. Same idea as store.ts:
 *  - Firebase configured -> Firestore (guests + invitations, written together in one batch).
 *  - Not configured      -> demo mode, kept only in this browser.
 * guestId and token are created once and never change, even if the name is edited.
 */

const DEMO_KEY = 'wedding_demo_guests_v1';
let memory: Guest[] = [];
const listeners = new Set<() => void>();

function readDemo(): Guest[] {
  try {
    const raw = localStorage.getItem(DEMO_KEY);
    if (raw) {
      const arr = JSON.parse(raw) as unknown;
      if (Array.isArray(arr)) return arr as Guest[];
    }
  } catch {
    /* fall through */
  }
  return memory;
}

function writeDemo(list: Guest[]): void {
  memory = list;
  try {
    localStorage.setItem(DEMO_KEY, JSON.stringify(list));
  } catch {
    /* memory only */
  }
  listeners.forEach((fn) => fn());
}

const toInvitation = (g: Guest): InvitationDoc => ({
  guestId: g.id,
  salutationNe: g.salutationNe,
  salutationEn: g.salutationEn,
  maxAttendees: g.maxAttendees,
  side: asSide(g.side),
  owner: g.owner,
  openCount: 0,
});

function clampMax(n: number): number {
  return Number.isFinite(n) ? Math.min(50, Math.max(1, Math.round(n))) : 1;
}

export function subscribeGuests(onData: (g: Guest[]) => void, onError: (e: unknown) => void): () => void {
  if (!backendReady) {
    const push = () => onData(readDemo().filter((g) => asSide(g.side) === getSide()).sort((a, b) => a.createdAt - b.createdAt));
    const onStorage = (e: StorageEvent) => {
      if (e.key === DEMO_KEY) push();
    };
    push();
    listeners.add(push);
    window.addEventListener('storage', onStorage);
    return () => {
      listeners.delete(push);
      window.removeEventListener('storage', onStorage);
    };
  }
  let cancelled = false;
  let unsub: () => void = () => {};
  void (async () => {
    try {
      const { collection, getFirestore, onSnapshot, query, where } = await import('firebase/firestore');
      if (cancelled) return;
      const db = getFirestore(firebaseApp());
      unsub = onSnapshot(
        query(collection(db, 'guests'), where('owner', '==', getOwner())), // each login sees only the guests it owns
        (snap) => onData(snap.docs.map((d) => ({ ...(d.data() as Guest), id: d.id })).sort((a, b) => a.createdAt - b.createdAt)),
        (err) => onError(err),
      );
    } catch (err) {
      onError(err);
    }
  })();
  return () => {
    cancelled = true;
    unsub();
  };
}

/** Creates guests with fresh guestId + token. Returns the created records. */
export async function createGuests(drafts: GuestDraft[]): Promise<Guest[]> {
  const now = Date.now();
  const created: Guest[] = drafts.map((d, i) => ({
    ...d,
    maxAttendees: clampMax(d.maxAttendees),
    id: newGuestId(),
    token: newToken(),
    side: getSide(),
    owner: getOwner(),
    createdFrom: 'invite-admin',
    createdAt: now + i, // keeps the pasted order
    updatedAt: now + i,
  }));
  if (!backendReady) {
    writeDemo([...readDemo(), ...created]);
    return created;
  }
  const { doc, getFirestore, writeBatch } = await import('firebase/firestore');
  const db = getFirestore(firebaseApp());
  for (let i = 0; i < created.length; i += 200) {
    const batch = writeBatch(db);
    for (const g of created.slice(i, i + 200)) {
      batch.set(doc(db, 'guests', g.id), { ...g, owner: getOwner() });
      batch.set(doc(db, 'invitations', g.token), toInvitation(g));
    }
    await batch.commit();
  }
  return created;
}

/** Edits the details. guestId and token are kept, so the guest's link stays the same. */
export async function updateGuest(guest: Guest, patch: GuestDraft): Promise<Guest> {
  const next: Guest = { ...guest, ...patch, maxAttendees: clampMax(patch.maxAttendees), updatedAt: Date.now() };
  if (!backendReady) {
    writeDemo(readDemo().map((g) => (g.id === guest.id ? next : g)));
    return next;
  }
  const { doc, getFirestore, writeBatch } = await import('firebase/firestore');
  const db = getFirestore(firebaseApp());
  const batch = writeBatch(db);
  batch.set(doc(db, 'guests', guest.id), next);
  // Only the display fields of the public doc change. openCount is left alone.
  batch.update(doc(db, 'invitations', guest.token), {
    salutationNe: next.salutationNe,
    salutationEn: next.salutationEn,
    maxAttendees: next.maxAttendees,
  });
  await batch.commit();
  return next;
}

/** Deletes the guest, the public link and any RSVP saved under that link. */
export async function deleteGuest(guest: Guest): Promise<void> {
  if (!backendReady) {
    writeDemo(readDemo().filter((g) => g.id !== guest.id));
    return;
  }
  const { doc, getFirestore, writeBatch } = await import('firebase/firestore');
  const db = getFirestore(firebaseApp());
  const batch = writeBatch(db);
  batch.delete(doc(db, 'guests', guest.id));
  batch.delete(doc(db, 'invitations', guest.token));
  batch.delete(doc(db, 'rsvpResponses', guest.token));
  await batch.commit();
}

export const guestLink = (token: string): string => `${window.location.origin}/invite/${token}`;

/** Demo mode only: finds a guest by link token in this browser. */
export function getDemoInvitationByToken(token: string): InvitationDoc | null {
  const g = readDemo().find((x) => x.token === token);
  return g ? toInvitation(g) : null;
}

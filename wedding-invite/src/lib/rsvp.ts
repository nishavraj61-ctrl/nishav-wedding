import { preview } from './preview';
import { backendReady, firebaseApp } from './backend';
import { asSide, getOwner, getSide, type Side } from './side';

/**
 * RSVP data. One record per guest link: the document id is the link token, so a guest can
 * only ever have ONE response and sending again simply updates it (no duplicates possible).
 */
export interface RsvpRecord {
  guestId: string;
  status: 'yes' | 'no';
  attendees: number; // 0 when declined
  side: Side;
  message: string;
  updatedAt: number; // ms
}

const DEMO_KEY = 'wedding_demo_rsvps_v1';
const listeners = new Set<() => void>();

function readDemo(): Record<string, RsvpRecord> {
  try {
    const raw = localStorage.getItem(DEMO_KEY);
    if (raw) return JSON.parse(raw) as Record<string, RsvpRecord>;
  } catch {
    /* ignore */
  }
  return {};
}

function writeDemo(map: Record<string, RsvpRecord>): void {
  try {
    localStorage.setItem(DEMO_KEY, JSON.stringify(map));
  } catch {
    /* ignore */
  }
  listeners.forEach((fn) => fn());
}

const millis = (v: unknown): number => {
  if (typeof v === 'number') return v;
  if (v && typeof (v as { toMillis?: unknown }).toMillis === 'function') return (v as { toMillis: () => number }).toMillis();
  return 0;
};

function clean(d: Record<string, unknown>, guestId: string): RsvpRecord {
  const attendees = Number(d.attendees);
  return {
    guestId,
    status: d.status === 'yes' ? 'yes' : 'no',
    attendees: Number.isFinite(attendees) && attendees > 0 ? Math.round(attendees) : 0,
    side: asSide(d.side),
    message: typeof d.message === 'string' ? d.message : '',
    updatedAt: millis(d.updatedAt),
  };
}

export async function fetchRsvp(token: string): Promise<RsvpRecord | null> {
  if (!backendReady) return readDemo()[token] ?? null;
  const { doc, getDoc, getFirestore } = await import('firebase/firestore');
  const snap = await getDoc(doc(getFirestore(firebaseApp()), 'rsvpResponses', token));
  return snap.exists() ? clean(snap.data(), String(snap.data().guestId ?? '')) : null;
}

export interface RsvpInput {
  guestId: string;
  status: 'yes' | 'no';
  attendees: number;
  message: string;
  side?: Side; // from the guest's invitation (missing = groom side)
  owner?: string; // from the guest's invitation: the admin who owns this guest
}

/** Creates or replaces this guest's single response. maxAttendees is also enforced by the Firestore rules. */
export async function saveRsvp(token: string, input: RsvpInput, maxAttendees: number): Promise<RsvpRecord> {
  if (preview.on) throw new Error('preview mode: RSVP is not saved');
  const attendees = input.status === 'yes' ? Math.min(maxAttendees, Math.max(1, Math.round(input.attendees))) : 0;
  const message = input.message.trim().slice(0, 500);
  if (!backendReady) {
    const rec: RsvpRecord = { guestId: input.guestId, status: input.status, attendees, side: asSide(input.side), message, updatedAt: Date.now() };
    writeDemo({ ...readDemo(), [token]: rec });
    return rec;
  }
  const { doc, getFirestore, serverTimestamp, setDoc } = await import('firebase/firestore');
  await setDoc(doc(getFirestore(firebaseApp()), 'rsvpResponses', token), {
    guestId: input.guestId,
    status: input.status,
    attendees,
    side: asSide(input.side),
    owner: input.owner ?? '',
    message,
    updatedAt: serverTimestamp(),
  });
  return { guestId: input.guestId, status: input.status, attendees, side: asSide(input.side), message, updatedAt: Date.now() };
}

/** Admin: all responses keyed by link token. */
export function subscribeRsvps(onData: (m: Record<string, RsvpRecord>) => void, onError: (e: unknown) => void): () => void {
  if (!backendReady) {
    const push = () => onData(Object.fromEntries(Object.entries(readDemo()).filter(([, r]) => asSide(r.side) === getSide())));
    push();
    listeners.add(push);
    return () => listeners.delete(push);
  }
  let cancelled = false;
  let unsub: () => void = () => {};
  void (async () => {
    try {
      const { collection, getFirestore, onSnapshot, query, where } = await import('firebase/firestore');
      if (cancelled) return;
      unsub = onSnapshot(
        query(collection(getFirestore(firebaseApp()), 'rsvpResponses'), where('owner', '==', getOwner())),
        (snap) => {
          const out: Record<string, RsvpRecord> = {};
          snap.docs.forEach((d) => (out[d.id] = clean(d.data(), String(d.data().guestId ?? ''))));
          onData(out);
        },
        onError,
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

/** Admin: how many times each link was opened (Firebase only; demo mode does not track opens). */
export function subscribeOpens(onData: (m: Record<string, number>) => void): () => void {
  if (!backendReady) return () => {};
  let cancelled = false;
  let unsub: () => void = () => {};
  void (async () => {
    try {
      const { collection, getFirestore, onSnapshot, query, where } = await import('firebase/firestore');
      if (cancelled) return;
      unsub = onSnapshot(
        query(collection(getFirestore(firebaseApp()), 'invitations'), where('owner', '==', getOwner())),
        (snap) => {
          const out: Record<string, number> = {};
          snap.docs.forEach((d) => (out[d.id] = Number(d.data().openCount) || 0));
          onData(out);
        },
        (err) => console.warn('opens not available', err),
      );
    } catch (err) {
      console.warn('opens not available', err);
    }
  })();
  return () => {
    cancelled = true;
    unsub();
  };
}

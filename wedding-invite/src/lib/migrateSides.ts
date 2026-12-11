import { backendReady, firebaseApp } from './backend';

/**
 * One-time, safe, repeatable step: marks every older guest, invitation link, RSVP answer and attendance count as the groom's side.
 * Only adds a `side` field; names, ids, tokens and answers are not touched, so every personal link keeps working.
 * Run it BEFORE publishing the new security rules (the new rules need every record to carry a side).
 */
const MANAGEMENT = ['settings', 'expenses', 'vendors', 'weddingEvents', 'shopping', 'team', 'teamTasks', 'invitationStatus'];

export async function markOldDataAsGroomSide(): Promise<{ guests: number; invitations: number; rsvps: number; attendance: number; management: number }> {
  if (!backendReady) return { guests: 0, invitations: 0, rsvps: 0, attendance: 0, management: 0 };
  const { collection, getDocs, getFirestore, writeBatch } = await import('firebase/firestore');
  const db = getFirestore(firebaseApp());
  const out = { guests: 0, invitations: 0, rsvps: 0, attendance: 0, management: 0 };
  const names: [string, keyof typeof out][] = [['guests', 'guests'], ['invitations', 'invitations'], ['rsvpResponses', 'rsvps'], ['attendance', 'attendance'], ...MANAGEMENT.map((c): [string, keyof typeof out] => [c, 'management'])];
  for (const [col, key] of names) {
    const snap = await getDocs(collection(db, col));
    const todo = snap.docs.filter((d) => d.data().side !== 'groom' && d.data().side !== 'bride');
    for (let i = 0; i < todo.length; i += 400) {
      const batch = writeBatch(db);
      todo.slice(i, i + 400).forEach((d) => batch.update(d.ref, { side: 'groom' }));
      await batch.commit();
    }
    out[key] += todo.length;
  }
  return out;
}

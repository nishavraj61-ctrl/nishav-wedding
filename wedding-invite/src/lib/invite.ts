import { backendReady, firebaseApp } from './backend';
import { getDemoInvitationByToken } from './guests';
import type { InvitationDoc } from '../types/guest';
import { preview } from './preview';
import { asSide } from './side';

const TOKEN_RE = /^[A-Za-z0-9]{10,40}$/;

/** Reads the public invitations/<token> doc. Returns null when the link is not valid. */
export async function fetchInvitationDoc(token: string): Promise<InvitationDoc | null> {
  if (!TOKEN_RE.test(token)) return null;
  if (!backendReady) return getDemoInvitationByToken(token);
  const { doc, getDoc, getFirestore } = await import('firebase/firestore');
  const snap = await getDoc(doc(getFirestore(firebaseApp()), 'invitations', token));
  if (!snap.exists()) return null;
  const d = snap.data();
  return {
    guestId: String(d.guestId ?? ''),
    salutationNe: String(d.salutationNe ?? ''),
    salutationEn: String(d.salutationEn ?? ''),
    maxAttendees: Number(d.maxAttendees) >= 1 ? Number(d.maxAttendees) : 1,
    side: asSide(d.side),
    owner: typeof d.owner === 'string' ? d.owner : '',
    openCount: Number(d.openCount) || 0,
    firstOpenedAt: d.firstOpenedAt,
  };
}

/** Counts one "opened" per browser session. Failure is ignored: it must never block the invitation. */
export async function trackOpen(token: string, inv: InvitationDoc): Promise<void> {
  if (!backendReady || preview.on) return;
  const key = `wedding_opened_${token}`;
  try {
    if (sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key, '1');
  } catch {
    /* continue */
  }
  try {
    const { doc, getFirestore, increment, serverTimestamp, updateDoc } = await import('firebase/firestore');
    const patch: Record<string, unknown> = { openCount: increment(1), lastOpenedAt: serverTimestamp() };
    if (!inv.firstOpenedAt) patch.firstOpenedAt = serverTimestamp();
    await updateDoc(doc(getFirestore(firebaseApp()), 'invitations', token), patch);
  } catch (err) {
    console.warn('open tracking skipped', err);
  }
}

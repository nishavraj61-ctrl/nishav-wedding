import { useLiveQuery } from 'dexie-react-hooks';
import { backendReady, firebaseApp } from './backend';
import { db } from './db';
import { DEFAULT_INVITATION } from '@invite/lib/defaults';
import { mergeInvitation } from '@invite/lib/merge';
import { getSide } from '@invite/lib/side';
import { applyOverlay, blankOverlay, normalizeOverlay, pickOverlay, type SideOverlay } from '@invite/lib/sideData';
import type { InvitationData } from '@invite/types/invitation';
import type { Guest } from '../types';
import type { Lang } from './i18n';
import { toDevanagari } from '@invite/lib/format';

/** Address of the public invitation site (settings), or this site's own address when not set. */
export function useInviteBase(): { base: string; configured: boolean } {
  const s = useLiveQuery(() => db.settings.get('app'), []);
  const v = typeof s?.data.inviteBaseUrl === 'string' ? s.data.inviteBaseUrl.trim().replace(/\/+$/, '') : '';
  return { base: v || window.location.origin, configured: v !== '' };
}

export function useCountryCode(): string {
  const s = useLiveQuery(() => db.settings.get('app'), []);
  const v = typeof s?.data.defaultCountryCode === 'string' ? s.data.defaultCountryCode : '977';
  return v.replace(/\D/g, '') || '977';
}

/** The guest's official personal link (token never changes). */
export const guestUrl = (base: string, g: Pick<Guest, 'token'>): string => `${base}/invite/${g.token}`;

export interface PreviewOptions {
  lang: Lang;
  skipOpening: boolean;
}

/** Address of the REAL invitation inside a frame, with ?preview=1 so nothing is counted or saved. */
export function previewUrl(base: string, guest: Guest | null, o: PreviewOptions): string {
  const q = new URLSearchParams({ preview: '1', pl: o.lang });
  if (o.skipOpening) q.set('pskip', '1');
  if (guest) {
    q.set('ps', guest.salutationNe);
    q.set('pe', guest.salutationEn);
    q.set('pm', String(guest.maxAttendees));
    return `${base}/invite/${guest.token}?${q.toString()}`;
  }
  // no guest chosen: the general page of the admin's own family (the bride's has her own link, the groom's stays "/")
  return `${base}${getSide() === 'bride' ? '/family/bride' : '/'}?${q.toString()}`;
}

const DEMO_DATA_KEY = 'wedding_demo_data_v1'; // same key the invitation site uses in demo mode

const DEMO_BRIDE_KEY = 'wedding_demo_bride_v1'; // same key the invitation site uses for the bride family's own content

function demoBride(): SideOverlay {
  try {
    const raw = localStorage.getItem(DEMO_BRIDE_KEY);
    if (raw) return normalizeOverlay(JSON.parse(raw));
  } catch {
    /* blank */
  }
  return blankOverlay();
}

/** Latest saved invitation design, used to draw the personal PNG card. The bride's admin gets her own family's content laid over the shared design. */
export async function loadInvitationData(): Promise<InvitationData> {
  const bride = getSide() === 'bride';
  if (!backendReady) {
    let main = DEFAULT_INVITATION;
    try {
      const raw = localStorage.getItem(DEMO_DATA_KEY);
      if (raw) main = mergeInvitation(JSON.parse(raw));
    } catch {
      /* use default */
    }
    return bride ? applyOverlay(main, demoBride()) : main;
  }
  const { doc, getDoc, getFirestore } = await import('firebase/firestore');
  const db = getFirestore(firebaseApp());
  const snap = await getDoc(doc(db, 'invitation', 'main'));
  const main = snap.exists() ? mergeInvitation(snap.data()) : DEFAULT_INVITATION;
  if (!bride) return main;
  const b = await getDoc(doc(db, 'invitation', 'side-bride'));
  return applyOverlay(main, b.exists() ? normalizeOverlay(b.data()) : blankOverlay());
}

/** Same language helpers the public invitation uses when it draws the card (see invitation LangProvider). */
export function cardHelpers(lang: Lang) {
  return {
    lang,
    t: (ne: string, en: string) => (lang === 'ne' ? (ne.trim() ? ne : en) : en.trim() ? en : ne),
    nm: (ne: string, en: string) => {
      const useEn = lang === 'en' ? en.trim() !== '' : ne.trim() === '';
      return useEn ? en.toLocaleUpperCase('en') : ne;
    },
    num: (v: string | number) => (lang === 'ne' ? toDevanagari(v) : String(v)),
  };
}

import { renderCardPng } from '@invite/lib/cardImage';
import { loadFonts } from '@invite/lib/fonts';
import { useEffect, useState } from 'react';

/** Draws the guest's PNG card from the latest saved invitation and downloads it. */
export async function downloadGuestCard(guest: Guest, lang: Lang): Promise<void> {
  const data = await loadInvitationData();
  await loadFonts([data.fonts.name, data.fonts.heading, data.fonts.body]);
  const h = cardHelpers(lang);
  const blob = await renderCardPng(data, h.t(guest.salutationNe, guest.salutationEn), h);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `invitation-${(guest.nameEn || guest.nameNe || 'guest').replace(/[^\p{L}\p{N}]+/gu, '-')}-${lang}.png`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 30000);
}

// ---- The ONE central wedding record (invitation/main). Guests never hold a copy of it. ----
const demoListeners = new Set<() => void>();

/** Live view of the central record. Firebase: real-time listener. Demo: this browser's saved copy. */
export function subscribeInvitationData(onData: (d: InvitationData) => void, onError: (e: unknown) => void): () => void {
  if (!backendReady) {
    const push = () => void loadInvitationData().then(onData, onError);
    const onStorage = (e: StorageEvent) => (e.key === DEMO_DATA_KEY || e.key === DEMO_BRIDE_KEY) && push();
    push();
    demoListeners.add(push);
    window.addEventListener('storage', onStorage);
    return () => {
      demoListeners.delete(push);
      window.removeEventListener('storage', onStorage);
    };
  }
  let cancelled = false;
  let unsub: () => void = () => {};
  void (async () => {
    try {
      const { doc, getFirestore, onSnapshot } = await import('firebase/firestore');
      if (cancelled) return;
      const db = getFirestore(firebaseApp());
      if (getSide() !== 'bride') {
        unsub = onSnapshot(doc(db, 'invitation', 'main'), (snap) => onData(snap.exists() ? mergeInvitation(snap.data()) : DEFAULT_INVITATION), onError);
        return;
      }
      // the bride's admin sees (and edits) her own family's content, laid over the shared design
      let main: InvitationData | null = null;
      let ov: SideOverlay | null = null;
      const emit = () => main && ov && onData(applyOverlay(main, ov));
      const u1 = onSnapshot(doc(db, 'invitation', 'main'), (snap) => { main = snap.exists() ? mergeInvitation(snap.data()) : DEFAULT_INVITATION; emit(); }, onError);
      const u2 = onSnapshot(doc(db, 'invitation', 'side-bride'), (snap) => { ov = snap.exists() ? normalizeOverlay(snap.data()) : blankOverlay(); emit(); }, onError);
      unsub = () => { u1(); u2(); };
    } catch (e) {
      onError(e);
    }
  })();
  return () => {
    cancelled = true;
    unsub();
  };
}

/**
 * Saves the invitation. The groom's admin writes the central record (invitation/main) exactly as before.
 * The bride's admin writes her own names, dates, venues and contact to invitation/side-bride, and only the shared
 * design parts to main - the groom's own fields in main are never touched.
 */
export async function saveInvitationData(data: InvitationData): Promise<void> {
  const clean = JSON.parse(JSON.stringify(data)) as InvitationData;
  const bride = getSide() === 'bride';
  if (!backendReady) {
    if (bride) {
      let main = DEFAULT_INVITATION;
      try { const raw = localStorage.getItem(DEMO_DATA_KEY); if (raw) main = mergeInvitation(JSON.parse(raw)); } catch { /* default */ }
      localStorage.setItem(DEMO_BRIDE_KEY, JSON.stringify(pickOverlay(clean)));
      localStorage.setItem(DEMO_DATA_KEY, JSON.stringify(applyOverlay(clean, pickOverlay(main))));
    } else {
      localStorage.setItem(DEMO_DATA_KEY, JSON.stringify(clean));
    }
    demoListeners.forEach((f) => f());
    return;
  }
  const { doc, getFirestore, runTransaction, serverTimestamp, setDoc } = await import('firebase/firestore');
  const db = getFirestore(firebaseApp());
  if (!bride) {
    await setDoc(doc(db, 'invitation', 'main'), { ...clean, updatedAt: serverTimestamp() });
    return;
  }
  const ref = doc(db, 'invitation', 'main');
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    const current = snap.exists() ? mergeInvitation(snap.data()) : DEFAULT_INVITATION;
    tx.set(doc(db, 'invitation', 'side-bride'), { ...pickOverlay(clean), updatedAt: serverTimestamp() });
    const nextMain = applyOverlay(clean, pickOverlay(current));
    if (JSON.stringify(nextMain) !== JSON.stringify(current)) tx.set(ref, { ...nextMain, updatedAt: serverTimestamp() });
  });
}

export function useInvitationData(): { data: InvitationData | null; error: boolean } {
  const [state, setState] = useState<{ data: InvitationData | null; error: boolean }>({ data: null, error: false });
  useEffect(() => subscribeInvitationData((data) => setState({ data, error: false }), () => setState((s) => ({ ...s, error: true }))), []);
  return state;
}

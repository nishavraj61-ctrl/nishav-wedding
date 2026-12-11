import { useLiveQuery } from 'dexie-react-hooks';
import { backendReady, firebaseApp } from './backend';
import { db } from './db';
import { DEFAULT_INVITATION } from '@invite/lib/defaults';
import { mergeInvitation } from '@invite/lib/merge';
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
  return `${base}/?${q.toString()}`;
}

const DEMO_DATA_KEY = 'wedding_demo_data_v1'; // same key the invitation site uses in demo mode

/** Latest saved invitation design, used to draw the personal PNG card. */
export async function loadInvitationData(): Promise<InvitationData> {
  if (!backendReady) {
    try {
      const raw = localStorage.getItem(DEMO_DATA_KEY);
      if (raw) return mergeInvitation(JSON.parse(raw));
    } catch {
      /* use default */
    }
    return DEFAULT_INVITATION;
  }
  const { doc, getDoc, getFirestore } = await import('firebase/firestore');
  const snap = await getDoc(doc(getFirestore(firebaseApp()), 'invitation', 'main'));
  return snap.exists() ? mergeInvitation(snap.data()) : DEFAULT_INVITATION;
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
    const onStorage = (e: StorageEvent) => e.key === DEMO_DATA_KEY && push();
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
      unsub = onSnapshot(doc(getFirestore(firebaseApp()), 'invitation', 'main'), (snap) => onData(snap.exists() ? mergeInvitation(snap.data()) : DEFAULT_INVITATION), onError);
    } catch (e) {
      onError(e);
    }
  })();
  return () => {
    cancelled = true;
    unsub();
  };
}

/** Saves the central record. Every guest link reads it, so every link shows the new details. No guest record is touched. */
export async function saveInvitationData(data: InvitationData): Promise<void> {
  const clean = JSON.parse(JSON.stringify(data)) as InvitationData;
  if (!backendReady) {
    localStorage.setItem(DEMO_DATA_KEY, JSON.stringify(clean));
    demoListeners.forEach((f) => f());
    return;
  }
  const { doc, getFirestore, serverTimestamp, setDoc } = await import('firebase/firestore');
  await setDoc(doc(getFirestore(firebaseApp()), 'invitation', 'main'), { ...clean, updatedAt: serverTimestamp() });
}

export function useInvitationData(): { data: InvitationData | null; error: boolean } {
  const [state, setState] = useState<{ data: InvitationData | null; error: boolean }>({ data: null, error: false });
  useEffect(() => subscribeInvitationData((data) => setState({ data, error: false }), () => setState((s) => ({ ...s, error: true }))), []);
  return state;
}

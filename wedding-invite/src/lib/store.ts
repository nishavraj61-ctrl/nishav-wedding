import { asSide, setOwner, setSide, type Side } from './side';
import { backendReady, firebaseApp } from './backend';
import { DEFAULT_INVITATION } from './defaults';
import { blobToDataUrl, resizeToJpeg } from './image';
import { mergeInvitation } from './merge';
import { DARSHAN_DOC, emptyFamilyList, mergeFamilyList, type FamilyList } from './family';
import type { InvitationData } from '../types/invitation';

/**
 * One place for all data access.
 *  - Firebase configured  -> Firestore / Auth / Storage (real, shared, live).
 *  - Not configured       -> local demo mode: everything is kept in this browser only,
 *                            so the admin screens can be tried before Firebase is connected.
 */

export interface AdminUser {
  email: string;
  demo: boolean;
  side: Side;
  /** admins/<uid>.full = true: may edit both families' lists (default: only their own family's). */
  full?: boolean;
}

const DEMO_DATA_KEY = 'wedding_demo_data_v1';
const DEMO_ADMIN_KEY = 'wedding_demo_admin_v1';

let memoryDemo: InvitationData | null = null; // used if browser storage is blocked
let memoryAdmin = false;
const dataListeners = new Set<() => void>();
const authListeners = new Set<() => void>();

/* ------------------------------------------------------------------ demo helpers */

export function getDemoInvitation(): InvitationData {
  try {
    const raw = localStorage.getItem(DEMO_DATA_KEY);
    if (raw) return mergeInvitation(JSON.parse(raw));
  } catch {
    /* fall through */
  }
  return memoryDemo ?? DEFAULT_INVITATION;
}

function readDemoAdmin(): boolean {
  try {
    return sessionStorage.getItem(DEMO_ADMIN_KEY) === '1';
  } catch {
    return memoryAdmin;
  }
}

/* ------------------------------------------------------------------ invitation data */

export function subscribeInvitation(onData: (d: InvitationData) => void, onError: (e: unknown) => void): () => void {
  if (!backendReady) {
    const push = () => onData(getDemoInvitation());
    const onStorage = (e: StorageEvent) => {
      if (e.key === DEMO_DATA_KEY) push();
    };
    push();
    dataListeners.add(push);
    window.addEventListener('storage', onStorage);
    return () => {
      dataListeners.delete(push);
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
      unsub = onSnapshot(
        doc(db, 'invitation', 'main'),
        (snap) => onData(snap.exists() ? mergeInvitation(snap.data()) : DEFAULT_INVITATION),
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

export async function saveInvitation(data: InvitationData): Promise<void> {
  const clean = JSON.parse(JSON.stringify(data)) as InvitationData; // drops undefined values
  if (!backendReady) {
    memoryDemo = clean;
    try {
      localStorage.setItem(DEMO_DATA_KEY, JSON.stringify(clean));
    } catch {
      /* kept in memory only */
    }
    dataListeners.forEach((fn) => fn());
    return;
  }
  const { doc, getFirestore, serverTimestamp, setDoc } = await import('firebase/firestore');
  await setDoc(doc(getFirestore(firebaseApp()), 'invitation', 'main'), { ...clean, updatedAt: serverTimestamp() });
}

/* ------------------------------------------------------------------ each family's own list (darshanabhilashi + prarthi) */

const demoFamilyKey = (side: Side) => `wedding_demo_family_${side}_v1`;
const familyListeners = new Set<() => void>();
const memoryFamily: Partial<Record<Side, FamilyList>> = {};

export function getDemoFamily(side: Side): FamilyList {
  try {
    const raw = localStorage.getItem(demoFamilyKey(side));
    if (raw) return mergeFamilyList(JSON.parse(raw));
  } catch {
    /* fall through */
  }
  return memoryFamily[side] ?? emptyFamilyList();
}

/** Live list of ONE family. A guest page only ever subscribes to its own side. */
export function subscribeFamily(side: Side, onData: (l: FamilyList) => void, onError: (e: unknown) => void): () => void {
  if (!backendReady) {
    const push = () => onData(getDemoFamily(side));
    const onStorage = (e: StorageEvent) => {
      if (e.key === demoFamilyKey(side)) push();
    };
    push();
    familyListeners.add(push);
    window.addEventListener('storage', onStorage);
    return () => {
      familyListeners.delete(push);
      window.removeEventListener('storage', onStorage);
    };
  }
  let cancelled = false;
  let unsub: () => void = () => {};
  void (async () => {
    try {
      const { doc, getFirestore, onSnapshot } = await import('firebase/firestore');
      if (cancelled) return;
      unsub = onSnapshot(
        doc(getFirestore(firebaseApp()), 'invitation', DARSHAN_DOC[side]),
        (snap) => onData(snap.exists() ? mergeFamilyList(snap.data()) : emptyFamilyList()),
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

/** Saves one family's list in its own document, so Firestore rules can give each family's admin write access to its own only. */
export async function saveFamily(side: Side, list: FamilyList): Promise<void> {
  const clean = JSON.parse(JSON.stringify(list)) as FamilyList;
  if (!backendReady) {
    memoryFamily[side] = clean;
    try {
      localStorage.setItem(demoFamilyKey(side), JSON.stringify(clean));
    } catch {
      /* memory only */
    }
    familyListeners.forEach((fn) => fn());
    return;
  }
  const { doc, getFirestore, serverTimestamp, setDoc } = await import('firebase/firestore');
  await setDoc(doc(getFirestore(firebaseApp()), 'invitation', DARSHAN_DOC[side]), { side, ...clean, updatedAt: serverTimestamp() });
}

/* ------------------------------------------------------------------ photos */

/** Shrinks the photo, uploads it, and returns the URL to store in the invitation. */
export async function uploadPhoto(file: File, folder: string, maxSide: number): Promise<string> {
  if (!backendReady) {
    const blob = await resizeToJpeg(file, Math.min(maxSide, 900), 0.7);
    return blobToDataUrl(blob); // demo only: kept inside this browser
  }
  const blob = await resizeToJpeg(file, maxSide, 0.82);
  const { getDownloadURL, getStorage, ref, uploadBytes } = await import('firebase/storage');
  const r = ref(getStorage(firebaseApp()), `photos/${folder}-${Date.now()}.jpg`);
  await uploadBytes(r, blob, { contentType: 'image/jpeg', cacheControl: 'public,max-age=31536000,immutable' });
  return getDownloadURL(r);
}

/* ------------------------------------------------------------------ admin sign-in */

const DEMO_SIDE_KEY = 'wedding_demo_side_v1';

function readDemoSide(): Side {
  try {
    return asSide(localStorage.getItem(DEMO_SIDE_KEY));
  } catch {
    return 'groom';
  }
}

/** Demo mode only: pretend to be the other family's admin, to try the private lists. */
export function setDemoSide(side: Side): void {
  try {
    localStorage.setItem(DEMO_SIDE_KEY, side);
  } catch {
    /* ignore */
  }
  setSide(side);
  authListeners.forEach((fn) => fn());
}

async function fetchAdminSide(uid: string): Promise<{ side: Side; full: boolean }> {
  try {
    const { doc, getDoc, getFirestore } = await import('firebase/firestore');
    const snap = await getDoc(doc(getFirestore(firebaseApp()), 'admins', uid));
    return { side: asSide(snap.exists() ? snap.data().side : undefined), full: snap.exists() && snap.data().full === true };
  } catch {
    return { side: 'groom', full: false };
  }
}

export function subscribeAuth(onUser: (u: AdminUser | null) => void, onError: (e: unknown) => void): () => void {
  if (!backendReady) {
    const push = () => {
      const side = readDemoSide();
      setSide(side);
      setOwner('demo');
      onUser(readDemoAdmin() ? { email: 'demo@local', demo: true, side } : null);
    };
    push();
    authListeners.add(push);
    return () => {
      authListeners.delete(push);
    };
  }

  let cancelled = false;
  let unsub: () => void = () => {};
  void (async () => {
    try {
      const { getAuth, onAuthStateChanged } = await import('firebase/auth');
      if (cancelled) return;
      unsub = onAuthStateChanged(
        getAuth(firebaseApp()),
        (u) => {
          if (!u) return onUser(null);
          // the admin's side is stored on their admins/<uid> record; no side there = the groom's side
          setOwner(u.uid);
          void fetchAdminSide(u.uid).then(({ side, full }) => {
            setSide(side);
            setOwner(u.uid);
            onUser({ email: u.email ?? '', demo: false, side, full });
          });
        },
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

export async function signInAdmin(email: string, password: string): Promise<void> {
  if (!backendReady) {
    memoryAdmin = true;
    try {
      sessionStorage.setItem(DEMO_ADMIN_KEY, '1');
    } catch {
      /* memory only */
    }
    authListeners.forEach((fn) => fn());
    return;
  }
  const { getAuth, signInWithEmailAndPassword } = await import('firebase/auth');
  await signInWithEmailAndPassword(getAuth(firebaseApp()), email.trim(), password);
}

export async function signOutAdmin(): Promise<void> {
  if (!backendReady) {
    memoryAdmin = false;
    try {
      sessionStorage.removeItem(DEMO_ADMIN_KEY);
    } catch {
      /* ignore */
    }
    authListeners.forEach((fn) => fn());
    return;
  }
  const { getAuth, signOut } = await import('firebase/auth');
  await signOut(getAuth(firebaseApp()));
}

/** Friendly Nepali + English message for common Firebase / upload errors. */
export function friendlyError(err: unknown): string {
  const code = typeof err === 'object' && err !== null && 'code' in err ? String((err as { code: unknown }).code) : '';
  const msg = err instanceof Error ? err.message : '';
  if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found' || code === 'auth/invalid-email')
    return 'Email वा password मिलेन। (Wrong email or password.)';
  if (code === 'auth/too-many-requests') return 'धेरै पटक प्रयास भयो। केही बेरपछि फेरि प्रयास गर्नुहोस्। (Too many attempts.)';
  if (code === 'auth/network-request-failed' || code === 'unavailable') return 'इन्टरनेट जोडिएन। (No internet connection.)';
  if (code === 'storage/unauthorized')
    return 'फोटो अपलोड रोकियो: Firebase Storage को rules ले अनुमति दिएन। (Storage rules refused the upload.) [storage/unauthorized]';
  if (code === 'permission-denied')
    return 'यो खाताले परिवर्तन गर्ने अनुमति पाएन। (This account is not allowed to edit.) [permission-denied]';
  if (msg === 'not-image') return 'कृपया फोटो फाइल छान्नुहोस्। (Please choose an image file.)';
  if (msg === 'too-big') return 'फोटो धेरै ठूलो छ (३० MB भन्दा सानो चाहिन्छ)। (Photo is too large.)';
  return `केही गडबड भयो। फेरि प्रयास गर्नुहोस्। (Something went wrong. Please try again.)${code ? ` [${code}]` : ''}`;
}

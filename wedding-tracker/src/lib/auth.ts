import { backendReady, firebaseApp } from './backend';
import { asSide, setOwner, setSide, type Side } from '@invite/lib/side';

export interface AdminUser {
  email: string;
  uid?: string;
  demo: boolean;
  side: Side;
  /** Signed in but no verified admin role: the app shows an access-denied screen, never any data. */
  denied?: 'no-role' | 'unverified';
}

const ROLE_CACHE = 'tracker_admin_role_v1_';

type Role = { ok: true; side: Side } | { ok: false; denied: 'no-role' | 'unverified' };

/**
 * The admin's side comes from their admins/<uid> record (a record with no `side` = the groom's side).
 * No record = no role = denied. If the read fails (offline) only a role verified earlier on this device is reused.
 */
async function loadSide(uid: string): Promise<Role> {
  try {
    const { doc, getDoc, getFirestore } = await import('firebase/firestore');
    const snap = await getDoc(doc(getFirestore(firebaseApp()), 'admins', uid));
    if (!snap.exists()) return { ok: false, denied: 'no-role' };
    const side = asSide(snap.data().side);
    try {
      localStorage.setItem(ROLE_CACHE + uid, side);
    } catch {
      /* ignore */
    }
    setSide(side);
    setOwner(uid);
    return { ok: true, side };
  } catch {
    try {
      const c = localStorage.getItem(ROLE_CACHE + uid);
      if (c === 'groom' || c === 'bride') {
        setSide(c);
        setOwner(uid);
        return { ok: true, side: c };
      }
    } catch {
      /* ignore */
    }
    return { ok: false, denied: 'unverified' };
  }
}

function toUser(email: string, uid: string, r: Role): AdminUser {
  return r.ok ? { email, uid, demo: false, side: r.side } : { email, uid, demo: false, side: 'groom', denied: r.denied };
}

const DEMO_FLAG = 'tracker_demo_admin_v1';

export function subscribeAuth(cb: (u: AdminUser | null) => void): () => void {
  if (!backendReady) {
    let on = false;
    try {
      on = sessionStorage.getItem(DEMO_FLAG) === '1';
    } catch {
      /* ignore */
    }
    cb(on ? { email: 'Demo admin', demo: true, side: 'groom' } : null);
    return () => {};
  }
  let cancelled = false;
  let unsub: () => void = () => {};
  void import('firebase/auth').then(({ getAuth, onAuthStateChanged }) => {
    if (cancelled) return;
    unsub = onAuthStateChanged(getAuth(firebaseApp()), (u) => {
      if (!u) return cb(null);
      setOwner(u.uid); // set at once: nothing that follows may leave it empty
      void loadSide(u.uid).then((r) => !cancelled && cb(toUser(u.email ?? '', u.uid, r)));
    });
  });
  return () => {
    cancelled = true;
    unsub();
  };
}

export async function signInAdmin(email: string, password: string): Promise<AdminUser> {
  if (!backendReady) {
    try {
      sessionStorage.setItem(DEMO_FLAG, '1');
    } catch {
      /* ignore */
    }
    return { email: 'Demo admin', demo: true, side: 'groom' };
  }
  const { getAuth, signInWithEmailAndPassword } = await import('firebase/auth');
  const cred = await signInWithEmailAndPassword(getAuth(firebaseApp()), email.trim(), password);
  setOwner(cred.user.uid);
  return toUser(cred.user.email ?? '', cred.user.uid, await loadSide(cred.user.uid));
}

export async function signOutAdmin(): Promise<void> {
  if (!backendReady) {
    try {
      sessionStorage.removeItem(DEMO_FLAG);
    } catch {
      /* ignore */
    }
    return;
  }
  const { getAuth, signOut } = await import('firebase/auth');
  await signOut(getAuth(firebaseApp()));
}

import { backendReady, firebaseApp } from './backend';
import { asSide, setOwner, setSide, type Side } from '@invite/lib/side';

export interface AdminUser {
  email: string;
  uid?: string;
  demo: boolean;
  side: Side;
}

/** The admin's side comes from their admins/<uid> record; nothing written there = the groom's side. */
async function loadSide(uid: string): Promise<Side> {
  try {
    const { doc, getDoc, getFirestore } = await import('firebase/firestore');
    const snap = await getDoc(doc(getFirestore(firebaseApp()), 'admins', uid));
    const side = asSide(snap.exists() ? snap.data().side : undefined);
    setSide(side);
    setOwner(uid);
    return side;
  } catch {
    return 'groom';
  }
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
      void loadSide(u.uid).then((side) => !cancelled && cb({ email: u.email ?? '', uid: u.uid, demo: false, side }));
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
  return { email: cred.user.email ?? '', uid: cred.user.uid, demo: false, side: await loadSide(cred.user.uid) };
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

import { liveQuery } from 'dexie';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { backendReady } from './backend';
import { subscribeAuth, signOutAdmin, type AdminUser } from './auth';
import type { Cloud } from './cloud';
import { db } from './db';
import { tr } from './i18n';
import { clearIfSideChanged, cloudToLocal, saveRecordLocal, createGuestLocal, deleteGuestOnline, flushOutbox, resolveConflict, setAttendanceLocal, setSettingsLocal, updateGuestLocal } from './sync';
import type { Collection, Guest, GuestEdit } from '../types';

interface AppState {
  user: AdminUser | null | undefined; // undefined = still checking
  cloudMode: boolean;
  online: boolean;
  syncing: boolean;
  pending: number;
  conflicts: number;
  lastSync: number | null;
  syncError: string;
  notAdmin: boolean;
  notAdminInfo: string;
  syncNow: () => void;
  signOut: () => Promise<void>;
  addGuest: (e: GuestEdit) => Promise<Guest>;
  editGuest: (id: string, e: GuestEdit) => Promise<void>;
  removeGuest: (g: Guest) => Promise<void>;
  setActual: (guestId: string, n: number) => Promise<void>;
  saveSettings: (id: string, data: Record<string, unknown>) => Promise<void>;
  saveRecord: (col: Collection, id: string, data: Record<string, unknown>, deleted?: boolean) => Promise<void>;
  resolve: (seq: number, choice: 'mine' | 'cloud') => Promise<void>;
}

const Ctx = createContext<AppState | null>(null);

export function useApp(): AppState {
  const v = useContext(Ctx);
  if (!v) throw new Error('AppProvider missing');
  return v;
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AdminUser | null | undefined>(undefined);
  const [online, setOnline] = useState(typeof navigator === 'undefined' ? true : navigator.onLine);
  const [syncing, setSyncing] = useState(false);
  const [lastSync, setLastSync] = useState<number | null>(null);
  const [syncError, setSyncError] = useState('');
  const [notAdmin, setNotAdmin] = useState(false);
  const [notAdminInfo, setNotAdminInfo] = useState('');
  const [cloud, setCloud] = useState<Cloud | null>(null);
  const busy = useRef(false);
  const probed = useRef(false);

  const pending = useLiveQuery(() => db.outbox.where('status').equals('pending').count(), [], 0);
  const conflicts = useLiveQuery(() => db.outbox.where('status').equals('conflict').count(), [], 0);

  useEffect(() => subscribeAuth(setUser), []);

  // Demo mode only: the public invitation page reads guests from this browser, so mirror them (same shape, same tokens).
  useEffect(() => {
    if (backendReady) return;
    const sub = liveQuery(() => db.guests.toArray()).subscribe({
      next: (list) => { try { localStorage.setItem('wedding_demo_guests_v1', JSON.stringify(list)); } catch { /* demo only */ } },
      error: () => undefined,
    });
    return () => sub.unsubscribe();
  }, []);

  // the Firebase code is loaded only when Firebase is configured and an admin is signed in
  useEffect(() => {
    if (!backendReady || !user || user.demo) {
      setCloud(null);
      return;
    }
    let alive = true;
    void clearIfSideChanged(db, user.side)
      .catch(() => undefined)
      .then(() => import('./cloudFirebase'))
      .then((m) => alive && setCloud(m.firebaseCloud()));
    return () => {
      alive = false;
    };
  }, [user]);

  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);

  const syncNow = useCallback(() => {
    if (!cloud || busy.current) return;
    busy.current = true;
    setSyncing(true);
    void flushOutbox(db, cloud)
      .then((r) => {
        if (r.error) setSyncError(tr('इन्टरनेट जोडिएपछि आफै पठाउँछ।'));
        else {
          setSyncError('');
          setLastSync(Date.now());
        }
      })
      .finally(() => {
        busy.current = false;
        setSyncing(false);
      });
  }, [cloud]);

  // live copy of cloud data into the local database
  useEffect(() => {
    if (!cloud) return;
    setNotAdmin(false);
    return cloud.subscribe(cloudToLocal(db), (e, label) => {
      const code = typeof e === 'object' && e !== null && 'code' in e ? String((e as { code: unknown }).code) : '';
      if (code === 'permission-denied') {
        setNotAdmin(true);
        if (!probed.current && user && 'uid' in user && user.uid) {
          probed.current = true;
          void import('./cloudFirebase').then((m) => m.probeAccess(user.uid as string)).then((r) => setNotAdminInfo((x) => `${x} || ${r}`))        .catch(() => undefined);
        }
        setNotAdminInfo(`${label ?? '?'} · ${user && 'side' in user ? user.side : '?'} · ${user && 'email' in user ? user.email : ''} · uid ${user && 'uid' in user ? user.uid : ''}`);
      }
      else console.warn('cloud listener error', e);
    });
  }, [cloud]);

  useEffect(() => {
    if (cloud && online) syncNow();
  }, [cloud, online, syncNow]);
  useEffect(() => {
    if (!cloud) return;
    const t = window.setInterval(() => navigator.onLine && syncNow(), 45000);
    return () => window.clearInterval(t);
  }, [cloud, syncNow]);

  const value = useMemo<AppState>(
    () => ({
      user,
      cloudMode: Boolean(cloud),
      online,
      syncing,
      pending: cloud ? (pending ?? 0) : 0,
      conflicts: cloud ? (conflicts ?? 0) : 0,
      lastSync,
      syncError,
      notAdmin,
      notAdminInfo,
      syncNow,
      signOut: signOutAdmin,
      addGuest: async (e) => {
        const g = await createGuestLocal(db, e);
        syncNow();
        return g;
      },
      editGuest: async (id, e) => {
        await updateGuestLocal(db, id, e);
        syncNow();
      },
      removeGuest: async (g) => {
        if (!cloud) {
          // local demo only
          await db.transaction('rw', db.guests, db.rsvps, db.attendance, db.outbox, async () => {
            await db.guests.delete(g.id);
            await db.attendance.delete(g.id);
            await db.outbox.where('key').anyOf([`guest:${g.id}`, `attendance:${g.id}`]).delete();
          });
          return;
        }
        await deleteGuestOnline(db, cloud, g);
      },
      setActual: async (guestId, n) => {
        await setAttendanceLocal(db, guestId, n);
        syncNow();
      },
      saveSettings: async (id, data) => {
        await setSettingsLocal(db, id, data);
        syncNow();
      },
      saveRecord: async (col, id, data, deleted = false) => {
        await saveRecordLocal(db, col, id, data, deleted);
        syncNow();
      },
      resolve: async (seq, choice) => {
        await resolveConflict(db, seq, choice);
        syncNow();
      },
    }),
    [user, cloud, online, syncing, pending, conflicts, lastSync, syncError, notAdmin, notAdminInfo, syncNow],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

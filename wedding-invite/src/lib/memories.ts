import { backendReady, firebaseApp } from './backend';
import { blobToDataUrl, resizeToJpeg } from './image';
import { newId } from './media';
import { errCode } from './errCode';
import { asSide, type Side } from './side';
import { preview } from './preview';
import { MAX_GUEST_FILES, MAX_PHOTO_BYTES, MAX_VIDEO_BYTES, MEMORY_ALBUMS, type AlbumId, type MemoryItem, type Submission, type VideoType } from '../types/memories';

/**
 * Data access for the permanent memories album.
 *  - Firebase configured -> Firestore (memories, memorySubmissions) + Storage (memories/, guest-uploads/<token>/).
 *  - Not configured      -> local demo in this browser's IndexedDB (same screens, same flow).
 */

const ALBUM_IDS = new Set<string>(MEMORY_ALBUMS.map((a) => a.id));
const str = (v: unknown): string => (typeof v === 'string' ? v : '');
const num = (v: unknown, d: number): number => (typeof v === 'number' && Number.isFinite(v) ? v : d);
const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object';

/** Recognises a YouTube link (watch, youtu.be, shorts, embed) and returns its video id. */
export function parseVideoUrl(raw: string): { type: VideoType; id: string; url: string } | null {
  const url = raw.trim();
  if (!/^https:\/\//i.test(url)) return null;
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return null;
  }
  const host = u.hostname.replace(/^www\.|^m\./, '');
  let id = '';
  if (host === 'youtu.be') id = u.pathname.slice(1).split('/')[0];
  else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    id = u.searchParams.get('v') ?? '';
    const m = u.pathname.match(/^\/(?:shorts|embed|live)\/([\w-]{11})/);
    if (!id && m) id = m[1];
  }
  if (id) return /^[\w-]{11}$/.test(id) ? { type: 'youtube', id, url } : null;
  return { type: 'link', id: '', url };
}

export const youtubeThumb = (id: string) => `https://img.youtube.com/vi/${id}/hqdefault.jpg`;

export function mergeMemory(raw: unknown): MemoryItem | null {
  if (!isObj(raw) || typeof raw.url !== 'string' || raw.url === '') return null;
  const kind = raw.kind === 'video' ? 'video' : 'photo';
  const vt = str(raw.videoType);
  return {
    id: str(raw.id) || newId(),
    album: (ALBUM_IDS.has(str(raw.album)) ? str(raw.album) : 'couple') as AlbumId,
    kind,
    url: str(raw.url),
    thumb: str(raw.thumb) || (kind === 'photo' ? str(raw.url) : ''),
    w: num(raw.w, 3),
    h: num(raw.h, 4),
    videoType: kind === 'video' ? ((vt === 'youtube' || vt === 'link' ? vt : 'file') as VideoType) : '',
    captionNe: str(raw.captionNe).slice(0, 200),
    captionEn: str(raw.captionEn).slice(0, 200),
    by: str(raw.by).slice(0, 80),
    createdAt: num(raw.createdAt, 0),
    ...(raw.side === 'groom' || raw.side === 'bride' ? { side: raw.side as Side } : {}),
  };
}

export function mergeSubmission(raw: unknown): Submission | null {
  const m = mergeMemory(raw);
  if (!m || !isObj(raw)) return null;
  return { id: m.id, kind: m.kind, url: m.url, thumb: m.thumb, w: m.w, h: m.h, videoType: m.videoType, by: m.by, createdAt: m.createdAt, token: str(raw.token), path: str(raw.path), caption: str(raw.caption).slice(0, 200), ...(m.side ? { side: m.side } : {}) };
}

/* ------------------------------------------------------------------ demo storage (IndexedDB) */

const DEMO_DB = 'wedding_demo_memories_v1';
const listeners = new Set<() => void>();
const channel: BroadcastChannel | null = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('wedding_memories_v1') : null;
channel?.addEventListener('message', () => listeners.forEach((fn) => fn()));
const mem: { memories: unknown[]; submissions: unknown[] } = { memories: [], submissions: [] };

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DEMO_DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore('kv');
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function readDemo(key: 'memories' | 'submissions'): Promise<unknown[]> {
  try {
    const db = await openDb();
    const raw = await new Promise<unknown>((resolve, reject) => {
      const rq = db.transaction('kv').objectStore('kv').get(key);
      rq.onsuccess = () => resolve(rq.result);
      rq.onerror = () => reject(rq.error);
    });
    db.close();
    if (Array.isArray(raw)) return raw;
  } catch {
    /* IndexedDB blocked: memory only */
  }
  return mem[key];
}

async function writeDemo(key: 'memories' | 'submissions', list: unknown[]): Promise<void> {
  mem[key] = list;
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction('kv', 'readwrite');
      tx.objectStore('kv').put(list, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    /* memory only */
  }
  listeners.forEach((fn) => fn());
  channel?.postMessage('changed');
}

/* ------------------------------------------------------------------ subscriptions */

const byNewest = (a: { createdAt: number }, b: { createdAt: number }) => b.createdAt - a.createdAt;

function subscribeList<T extends { createdAt: number }>(
  name: 'memories' | 'memorySubmissions',
  demoKey: 'memories' | 'submissions',
  merge: (raw: unknown) => T | null,
  onData: (l: T[]) => void,
  onError: (e: unknown) => void,
): () => void {
  if (!backendReady) {
    let alive = true;
    const push = () => void readDemo(demoKey).then((l) => alive && onData(l.map(merge).filter((x): x is T => !!x).sort(byNewest)));
    push();
    listeners.add(push);
    return () => {
      alive = false;
      listeners.delete(push);
    };
  }
  let cancelled = false;
  let unsub: () => void = () => {};
  void (async () => {
    try {
      const { collection, getFirestore, onSnapshot } = await import('firebase/firestore');
      if (cancelled) return;
      unsub = onSnapshot(
        collection(getFirestore(firebaseApp()), name),
        (snap) => onData(snap.docs.map((d) => merge({ ...d.data(), id: d.id })).filter((x): x is T => !!x).sort(byNewest)),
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

export const subscribeMemories = (onData: (l: MemoryItem[]) => void, onError: (e: unknown) => void) => subscribeList('memories', 'memories', mergeMemory, onData, onError);
/** Admin only (the security rules refuse everyone else). */
export const subscribeSubmissions = (onData: (l: Submission[]) => void, onError: (e: unknown) => void) => subscribeList('memorySubmissions', 'submissions', mergeSubmission, onData, onError);

/* ------------------------------------------------------------------ files */

async function storageUpload(blob: Blob, path: string, contentType: string, onProgress?: (p: number) => void): Promise<string> {
  const { getDownloadURL, getStorage, ref, uploadBytesResumable } = await import('firebase/storage');
  const r = ref(getStorage(firebaseApp()), path);
  await new Promise<void>((resolve, reject) => {
    const task = uploadBytesResumable(r, blob, { contentType, cacheControl: 'public,max-age=31536000,immutable' });
    task.on('state_changed', (s) => onProgress?.(s.bytesTransferred / Math.max(1, s.totalBytes)), reject, () => resolve());
  });
  return getDownloadURL(r);
}

async function imageSize(blob: Blob): Promise<{ w: number; h: number }> {
  const bmp = await createImageBitmap(blob);
  const s = { w: bmp.width, h: bmp.height };
  bmp.close();
  return s;
}

/** A still picture from the first second of a video, used as the grid thumbnail. Best effort. */
async function videoPoster(file: File): Promise<{ blob: Blob; w: number; h: number } | null> {
  const url = URL.createObjectURL(file);
  try {
    const v = document.createElement('video');
    v.muted = true;
    v.playsInline = true;
    v.preload = 'auto';
    v.src = url;
    await new Promise<void>((res, rej) => {
      v.onloadeddata = () => res();
      v.onerror = () => rej(new Error('poster'));
      setTimeout(() => rej(new Error('poster-timeout')), 6000);
    });
    try {
      v.currentTime = Math.min(1, (v.duration || 1) / 2);
      await new Promise<void>((res) => {
        v.onseeked = () => res();
        setTimeout(res, 1500);
      });
    } catch {
      /* use first frame */
    }
    const scale = Math.min(1, 480 / Math.max(v.videoWidth, v.videoHeight));
    const w = Math.max(1, Math.round(v.videoWidth * scale));
    const h = Math.max(1, Math.round(v.videoHeight * scale));
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    c.getContext('2d')?.drawImage(v, 0, 0, w, h);
    const blob = await new Promise<Blob | null>((res) => c.toBlob(res, 'image/jpeg', 0.7));
    return blob ? { blob, w: v.videoWidth || w, h: v.videoHeight || h } : null;
  } catch {
    return null;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export interface Uploaded {
  kind: 'photo' | 'video';
  url: string;
  thumb: string;
  w: number;
  h: number;
  videoType: VideoType;
  path: string;
}

/** Shrinks a photo (large + small), or checks a video, then uploads to `folder` ("memories" or "guest-uploads/<token>"). */
export async function uploadMemoryFile(file: File, folder: string, onProgress?: (p: number) => void): Promise<Uploaded> {
  const id = newId();
  if (file.type.startsWith('image/')) {
    const full = await resizeToJpeg(file, backendReady ? 1800 : 1100, backendReady ? 0.8 : 0.72);
    const small = await resizeToJpeg(file, 520, 0.7);
    if (full.size > MAX_PHOTO_BYTES) throw new Error('photo-too-big');
    const { w, h } = await imageSize(full);
    if (!backendReady) return { kind: 'photo', url: await blobToDataUrl(full), thumb: await blobToDataUrl(small), w, h, videoType: '', path: '' };
    const path = `${folder}/${id}.jpg`;
    const [url, thumb] = await Promise.all([storageUpload(full, path, 'image/jpeg', onProgress), storageUpload(small, `${folder}/${id}-t.jpg`, 'image/jpeg')]);
    return { kind: 'photo', url, thumb, w, h, videoType: '', path };
  }
  if (file.type.startsWith('video/')) {
    if (file.size > MAX_VIDEO_BYTES) throw new Error('video-too-big');
    const poster = await videoPoster(file);
    if (!backendReady) {
      if (file.size > 8 * 1024 * 1024) throw new Error('video-demo-big');
      return { kind: 'video', url: await blobToDataUrl(file), thumb: poster ? await blobToDataUrl(poster.blob) : '', w: poster?.w ?? 16, h: poster?.h ?? 9, videoType: 'file', path: '' };
    }
    const ext = file.type === 'video/quicktime' ? 'mov' : file.type === 'video/webm' ? 'webm' : 'mp4';
    const path = `${folder}/${id}.${ext}`;
    const url = await storageUpload(file, path, file.type, onProgress);
    const thumb = poster ? await storageUpload(poster.blob, `${folder}/${id}-t.jpg`, 'image/jpeg') : '';
    return { kind: 'video', url, thumb, w: poster?.w ?? 16, h: poster?.h ?? 9, videoType: 'file', path };
  }
  throw new Error('not-media');
}

/* ------------------------------------------------------------------ admin writes */

const clean = (o: Record<string, unknown>) => JSON.parse(JSON.stringify(o)) as Record<string, unknown>;

export async function saveMemory(item: MemoryItem): Promise<void> {
  const m = mergeMemory(item);
  if (!m) throw new Error('bad-item');
  if (!backendReady) {
    const list = (await readDemo('memories')).filter((x) => !isObj(x) || x.id !== m.id);
    return writeDemo('memories', [m, ...list]);
  }
  const { doc, getFirestore, setDoc } = await import('firebase/firestore');
  const { id, ...rest } = m;
  await setDoc(doc(getFirestore(firebaseApp()), 'memories', id), clean(rest));
}

export async function deleteMemory(item: { id: string; url: string; thumb: string; path?: string }): Promise<void> {
  if (!backendReady) {
    const key = (await readDemo('memories')).some((x) => isObj(x) && x.id === item.id) ? 'memories' : 'submissions';
    return writeDemo(key, (await readDemo(key)).filter((x) => !isObj(x) || x.id !== item.id));
  }
  const { deleteDoc, doc, getFirestore } = await import('firebase/firestore');
  await deleteDoc(doc(getFirestore(firebaseApp()), 'memories', item.id));
  await deleteFiles([item.url, item.thumb]);
}

async function deleteFiles(urls: string[]): Promise<void> {
  try {
    const { deleteObject, getStorage, ref } = await import('firebase/storage');
    const storage = getStorage(firebaseApp());
    await Promise.allSettled(urls.filter((u) => u.startsWith('https://firebasestorage') || u.includes('.firebasestorage.app')).map((u) => deleteObject(ref(storage, u))));
  } catch {
    /* leftover files are harmless */
  }
}

/** Adds a YouTube or other video link as a memory. */
export function videoLinkItem(url: string, album: AlbumId, side?: Side): MemoryItem | null {
  const v = parseVideoUrl(url);
  if (!v) return null;
  return { id: newId(), album, kind: 'video', url: v.url, thumb: v.type === 'youtube' ? youtubeThumb(v.id) : '', w: 16, h: 9, videoType: v.type, captionNe: '', captionEn: '', by: '', createdAt: Date.now(), ...(side ? { side } : {}) };
}

export function itemFromUpload(u: Uploaded, album: AlbumId, by = '', side?: Side): MemoryItem {
  return { id: newId(), album, kind: u.kind, url: u.url, thumb: u.thumb, w: u.w, h: u.h, videoType: u.videoType, captionNe: '', captionEn: '', by, createdAt: Date.now(), ...(side ? { side } : {}) };
}

/** Approve: the guest's upload becomes a public memory (same files), and leaves the waiting list. */
export async function approveSubmission(s: Submission, album: AlbumId = 'guests'): Promise<void> {
  const item: MemoryItem = { id: s.id, album, kind: s.kind, url: s.url, thumb: s.thumb, w: s.w, h: s.h, videoType: s.videoType, captionNe: s.caption, captionEn: s.caption, by: s.by, createdAt: s.createdAt || Date.now(), ...(s.side ? { side: s.side } : {}) };
  if (!backendReady) {
    await writeDemo('submissions', (await readDemo('submissions')).filter((x) => !isObj(x) || x.id !== s.id));
    return saveMemory(item);
  }
  const { doc, getFirestore, writeBatch } = await import('firebase/firestore');
  const db = getFirestore(firebaseApp());
  const { id, ...rest } = item;
  const batch = writeBatch(db);
  batch.set(doc(db, 'memories', id), clean(rest));
  batch.delete(doc(db, 'memorySubmissions', s.id));
  await batch.commit();
}

/** Reject: removes the waiting upload and its files. */
export async function rejectSubmission(s: Submission): Promise<void> {
  if (!backendReady) return writeDemo('submissions', (await readDemo('submissions')).filter((x) => !isObj(x) || x.id !== s.id));
  const { deleteDoc, doc, getFirestore } = await import('firebase/firestore');
  await deleteDoc(doc(getFirestore(firebaseApp()), 'memorySubmissions', s.id));
  await deleteFiles([s.url, s.thumb]);
}

/* ------------------------------------------------------------------ guest upload */

export interface GuestResult {
  ok: number;
  failed: string[];
  /** Firebase error codes of the failures (e.g. storage/unauthorized), for diagnosis. */
  codes: string[];
}

/** Which family's guest this link belongs to (read from the invitation record). Unknown -> no side is stored. */
async function invitationSide(token: string): Promise<Side | undefined> {
  try {
    if (!backendReady) {
      const { getDemoInvitationByToken } = await import('./guests');
      const inv = getDemoInvitationByToken(token);
      return inv ? asSide(inv.side) : undefined;
    }
    const { doc, getDoc, getFirestore } = await import('firebase/firestore');
    const snap = await getDoc(doc(getFirestore(firebaseApp()), 'invitations', token));
    return snap.exists() ? asSide(snap.data().side) : undefined;
  } catch {
    return undefined;
  }
}

/**
 * A guest shares photos/videos. They go to the waiting list (never straight to the public album).
 * The invitation token is required: the security rules only accept uploads from a real invitation.
 */
export async function submitGuestFiles(token: string, files: File[], by: string, caption: string, onProgress: (done: number, total: number, current: number) => void): Promise<GuestResult> {
  if (preview.on) throw new Error('preview');
  const list = files.slice(0, MAX_GUEST_FILES);
  const failed: string[] = [];
  const codes: string[] = [];
  let ok = 0;
  const side = await invitationSide(token);
  for (let i = 0; i < list.length; i++) {
    const file = list[i];
    onProgress(i, list.length, 0);
    try {
      const u = await uploadMemoryFile(file, `guest-uploads/${token}`, (p) => onProgress(i, list.length, p));
      const sub: Submission = { id: newId(), kind: u.kind, url: u.url, thumb: u.thumb, w: u.w, h: u.h, videoType: u.videoType, by: by.trim().slice(0, 80), createdAt: Date.now(), token, path: u.path, caption: caption.trim().slice(0, 200), ...(side ? { side } : {}) };
      if (!backendReady) await writeDemo('submissions', [sub, ...(await readDemo('submissions'))]);
      else {
        const { doc, getFirestore, setDoc } = await import('firebase/firestore');
        const { id, ...rest } = sub;
        const ref = doc(getFirestore(firebaseApp()), 'memorySubmissions', id);
        try {
          await setDoc(ref, { ...clean(rest), status: 'pending' });
        } catch (err) {
          // Security rules that do not know the optional `side` yet refuse it: save without it (the upload is never lost).
          if (!sub.side || !errCode(err).endsWith('permission-denied')) throw err;
          const { side: _side, ...noSide } = rest;
          void _side;
          await setDoc(ref, { ...clean(noSide), status: 'pending' });
        }
      }
      ok++;
    } catch (err) {
      console.warn('guest upload failed', err);
      failed.push(file.name);
      const c = errCode(err);
      if (c && !codes.includes(c)) codes.push(c);
    }
  }
  onProgress(list.length, list.length, 1);
  return { ok, failed, codes };
}

export function memoryError(err: unknown): string {
  const m = err instanceof Error ? err.message : '';
  if (m === 'photo-too-big') return 'फोटो धेरै ठूलो छ। (Photo is too large.)';
  if (m === 'video-too-big') return 'भिडियो धेरै ठूलो छ (३० MB भन्दा सानो चाहिन्छ)। (Video is too large, max 30 MB.)';
  if (m === 'video-demo-big') return 'Demo मा भिडियो ८ MB भन्दा सानो चाहिन्छ। (In demo mode a video must be under 8 MB.)';
  if (m === 'not-media') return 'फोटो वा भिडियो मात्र छान्नुहोस्। (Please choose a photo or video.)';
  return '';
}

export { MAX_GUEST_FILES };

import { backendReady, firebaseApp } from './backend';
import { blobToDataUrl, resizeToJpeg } from './image';
import { EMPTY_MEDIA, GALLERY_CATEGORIES, type GalleryCategory, type GalleryItem, type InvitationMedia, type MusicTrack, type StudioClipInfo } from '../types/media';

/**
 * Data access for the invitation's music and gallery.
 *  - Firebase configured -> Firestore doc invitation/media + Firebase Storage files (shared, live).
 *  - Not configured      -> local demo: kept in this browser's IndexedDB (big enough for photos/audio).
 */

export const MAX_AUDIO_BYTES = 12 * 1024 * 1024;
const CATEGORY_IDS = new Set<string>(GALLERY_CATEGORIES.map((c) => c.id));

const str = (v: unknown): string => (typeof v === 'string' ? v : '');
const num = (v: unknown, d: number): number => (typeof v === 'number' && Number.isFinite(v) ? v : d);

/** Accepts whatever is stored and returns a complete, safe object. */
export function mergeMedia(raw: unknown): InvitationMedia {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const m = (r.music && typeof r.music === 'object' ? r.music : {}) as Record<string, unknown>;
  const g = (r.gallery && typeof r.gallery === 'object' ? r.gallery : {}) as Record<string, unknown>;
  const tracks: MusicTrack[] = (Array.isArray(m.tracks) ? m.tracks : [])
    .map((t) => (t && typeof t === 'object' ? (t as Record<string, unknown>) : null))
    .filter((t): t is Record<string, unknown> => !!t && typeof t.url === 'string' && t.url !== '')
    .map((t) => {
      const track: MusicTrack = { id: str(t.id) || newId(), title: str(t.title) || 'Music', url: str(t.url), size: num(t.size, 0) };
      if (typeof t.duration === 'number' && Number.isFinite(t.duration) && t.duration > 0) track.duration = t.duration;
      const st = t.studio && typeof t.studio === 'object' ? (t.studio as Record<string, unknown>) : null;
      if (st && Array.isArray(st.clips)) {
        const clips: StudioClipInfo[] = st.clips
          .map((c) => (c && typeof c === 'object' ? (c as Record<string, unknown>) : null))
          .filter((c): c is Record<string, unknown> => !!c)
          .slice(0, 100)
          .map((c) => ({ name: str(c.name).slice(0, 120), start: num(c.start, 0), end: num(c.end, 0) }));
        if (clips.length) track.studio = { clips };
      }
      return track;
    });
  const items: GalleryItem[] = (Array.isArray(g.items) ? g.items : [])
    .map((t) => (t && typeof t === 'object' ? (t as Record<string, unknown>) : null))
    .filter((t): t is Record<string, unknown> => !!t && typeof t.url === 'string' && t.url !== '')
    .map((t) => ({
      id: str(t.id) || newId(),
      url: str(t.url),
      thumb: str(t.thumb) || str(t.url),
      w: num(t.w, 3),
      h: num(t.h, 4),
      category: (CATEGORY_IDS.has(str(t.category)) ? str(t.category) : 'memory') as GalleryCategory,
      captionNe: str(t.captionNe),
      captionEn: str(t.captionEn),
    }));
  const selected = str(m.selectedId);
  return {
    music: {
      enabled: m.enabled !== false,
      selectedId: tracks.some((t) => t.id === selected) ? selected : '',
      volume: Math.min(1, Math.max(0, num(m.volume, EMPTY_MEDIA.music.volume))),
      tracks,
    },
    gallery: { enabled: g.enabled !== false, items },
  };
}

export function newId(): string {
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
}

/* ------------------------------------------------------------------ demo storage (IndexedDB) */

const DEMO_DB = 'wedding_demo_media_v1';
const listeners = new Set<() => void>();
let memoryDemo: InvitationMedia | null = null;
const channel: BroadcastChannel | null = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('wedding_media_v1') : null;
channel?.addEventListener('message', () => listeners.forEach((fn) => fn()));

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DEMO_DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore('kv');
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function readDemo(): Promise<InvitationMedia> {
  try {
    const db = await openDb();
    const raw = await new Promise<unknown>((resolve, reject) => {
      const rq = db.transaction('kv').objectStore('kv').get('media');
      rq.onsuccess = () => resolve(rq.result);
      rq.onerror = () => reject(rq.error);
    });
    db.close();
    if (raw) return mergeMedia(raw);
  } catch {
    /* IndexedDB blocked: fall back to memory */
  }
  return memoryDemo ?? EMPTY_MEDIA;
}

async function writeDemo(m: InvitationMedia): Promise<void> {
  memoryDemo = m;
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction('kv', 'readwrite');
      tx.objectStore('kv').put(m, 'media');
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    /* kept in memory only */
  }
  listeners.forEach((fn) => fn());
  channel?.postMessage('changed');
}

/* ------------------------------------------------------------------ public API */

export function subscribeMedia(onData: (m: InvitationMedia) => void, onError: (e: unknown) => void): () => void {
  if (!backendReady) {
    let alive = true;
    const push = () => void readDemo().then((m) => alive && onData(m));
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
      const { doc, getFirestore, onSnapshot } = await import('firebase/firestore');
      if (cancelled) return;
      unsub = onSnapshot(
        doc(getFirestore(firebaseApp()), 'invitation', 'media'),
        (snap) => onData(snap.exists() ? mergeMedia(snap.data()) : EMPTY_MEDIA),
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

export async function saveMedia(m: InvitationMedia): Promise<void> {
  const clean = mergeMedia(JSON.parse(JSON.stringify(m)));
  if (!backendReady) return writeDemo(clean);
  const { doc, getFirestore, serverTimestamp, setDoc } = await import('firebase/firestore');
  await setDoc(doc(getFirestore(firebaseApp()), 'invitation', 'media'), { ...clean, updatedAt: serverTimestamp() });
}

async function storageUpload(blob: Blob, path: string, contentType: string): Promise<string> {
  const { getDownloadURL, getStorage, ref, uploadBytes } = await import('firebase/storage');
  const r = ref(getStorage(firebaseApp()), path);
  await uploadBytes(r, blob, { contentType, cacheControl: 'public,max-age=31536000,immutable' });
  return getDownloadURL(r);
}

async function imageSize(blob: Blob): Promise<{ w: number; h: number }> {
  const bmp = await createImageBitmap(blob);
  const s = { w: bmp.width, h: bmp.height };
  bmp.close();
  return s;
}

/** Shrinks a photo (large + small version), uploads both, and returns the gallery item. */
export async function uploadGalleryPhoto(file: File, category: GalleryCategory): Promise<GalleryItem> {
  const full = await resizeToJpeg(file, backendReady ? 1600 : 1100, backendReady ? 0.8 : 0.72);
  const small = await resizeToJpeg(file, 480, 0.7);
  const { w, h } = await imageSize(full);
  const id = newId();
  let url: string;
  let thumb: string;
  if (!backendReady) {
    url = await blobToDataUrl(full);
    thumb = await blobToDataUrl(small);
  } else {
    [url, thumb] = await Promise.all([storageUpload(full, `media/photo-${id}.jpg`, 'image/jpeg'), storageUpload(small, `media/thumb-${id}.jpg`, 'image/jpeg')]);
  }
  return { id, url, thumb, w, h, category, captionNe: '', captionEn: '' };
}

/** Uploads a music file and returns the track. Audio is stored as it is (no re-encoding in the browser). */
export async function uploadMusic(file: File): Promise<MusicTrack> {
  if (!file.type.startsWith('audio/') && !/\.(mp3|m4a|aac|wav|ogg|opus)$/i.test(file.name)) throw new Error('not-audio');
  if (file.size > MAX_AUDIO_BYTES) throw new Error('audio-too-big');
  const id = newId();
  const title = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim() || 'Music';
  const type = file.type || 'audio/mpeg';
  const url = !backendReady ? await blobToDataUrl(file) : await storageUpload(file, `media/music-${id}-${file.name.replace(/[^\w.-]+/g, '_')}`, type);
  return { id, title, url, size: file.size };
}

/**
 * Audio Studio: uploads the finished single MP3 as a normal music track (same place, same shape as an uploaded song),
 * so the guest music player plays it without any change. Nothing existing is touched.
 */
export async function uploadStudioMix(blob: Blob, title: string, duration: number, clips: StudioClipInfo[]): Promise<MusicTrack> {
  if (blob.size > MAX_AUDIO_BYTES) throw new Error('too-big');
  const id = newId();
  const url = !backendReady ? await blobToDataUrl(blob) : await storageUpload(blob, `media/music-${id}-studio.mp3`, 'audio/mpeg');
  return { id, title: title.trim().slice(0, 80) || 'Wedding music', url, size: blob.size, duration, studio: { clips } };
}

/** Best-effort removal of files that are no longer used (Firebase only). */
export async function deleteStoredFiles(urls: string[]): Promise<void> {
  if (!backendReady || !urls.length) return;
  try {
    const { deleteObject, getStorage, ref } = await import('firebase/storage');
    const storage = getStorage(firebaseApp());
    await Promise.allSettled(urls.filter((u) => u.startsWith('https://')).map((u) => deleteObject(ref(storage, u))));
  } catch {
    /* leftover files are harmless */
  }
}

export function mediaError(err: unknown): string {
  const msg = err instanceof Error ? err.message : '';
  if (msg === 'not-audio') return 'कृपया audio फाइल (MP3, M4A...) छान्नुहोस्। (Please choose an audio file.)';
  if (msg === 'audio-too-big') return 'Audio धेरै ठूलो छ (१२ MB भन्दा सानो चाहिन्छ)। (Audio file is too large.)';
  return '';
}

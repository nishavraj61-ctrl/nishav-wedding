/**
 * "Our Wedding Memories": a permanent photo & video album.
 * Kept in its OWN collections (memories + memorySubmissions), never inside invitation/main or invitation/media.
 *  - memories/{id}            approved items. Anyone reads, only admin writes.
 *  - memorySubmissions/{id}   guest uploads waiting for approval. Guests with a valid invitation token can create; only admin reads.
 */
import type { Side } from '../lib/side';

export type AlbumId = 'prewedding' | 'couple' | 'mehendi' | 'ceremony' | 'reception' | 'family' | 'guests';

export const MEMORY_ALBUMS: { id: AlbumId; ne: string; en: string }[] = [
  { id: 'prewedding', ne: 'प्री-वेडिङ', en: 'Pre-wedding' },
  { id: 'couple', ne: 'हाम्रो जोडी', en: 'Couple' },
  { id: 'mehendi', ne: 'मेहेन्दी', en: 'Mehendi' },
  { id: 'ceremony', ne: 'विवाह समारोह', en: 'Wedding ceremony' },
  { id: 'reception', ne: 'रिसेप्सन', en: 'Reception' },
  { id: 'family', ne: 'परिवार र साथीभाई', en: 'Family & friends' },
  { id: 'guests', ne: 'पाहुनाका सम्झना', en: 'Guest uploads' },
];

export type VideoType = '' | 'file' | 'youtube' | 'link';

export interface MemoryItem {
  id: string;
  album: AlbumId;
  kind: 'photo' | 'video';
  url: string; // photo: large image. video: mp4 file / YouTube watch url / any link
  thumb: string; // grid image (video: poster, may be empty)
  w: number;
  h: number;
  videoType: VideoType;
  captionNe: string;
  captionEn: string;
  by: string; // uploader name (guest uploads)
  createdAt: number; // ms
  /** Whose family manages this item. Missing = shared (older items): every admin may manage it. */
  side?: Side;
}

/** A guest upload waiting for approval. */
export interface Submission extends Omit<MemoryItem, 'album' | 'captionNe' | 'captionEn'> {
  token: string; // the guest's invitation token (needed by the security rules, never shown publicly)
  path: string; // Storage path, must start with guest-uploads/<token>/
  caption: string;
}

export const MAX_PHOTO_BYTES = 8 * 1024 * 1024;
export const MAX_VIDEO_BYTES = 30 * 1024 * 1024;
export const MAX_GUEST_FILES = 10;

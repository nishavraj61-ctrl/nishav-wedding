/**
 * Music and photo gallery of the invitation.
 * Kept in its OWN document (invitation/media), separate from invitation/main, so saving the
 * wedding details (here or in the Tracker) can never overwrite the music or the gallery.
 */
export type GalleryCategory = 'bride' | 'groom' | 'together' | 'memory' | 'prewedding';

export const GALLERY_CATEGORIES: { id: GalleryCategory; ne: string; en: string }[] = [
  { id: 'together', ne: 'हामी दुवै', en: 'Together' },
  { id: 'bride', ne: 'वधू', en: 'Bride' },
  { id: 'groom', ne: 'वर', en: 'Groom' },
  { id: 'memory', ne: 'सम्झना', en: 'Memories' },
  { id: 'prewedding', ne: 'Pre-wedding', en: 'Pre-wedding' },
];

export interface MusicTrack {
  id: string;
  title: string;
  url: string; // Firebase Storage URL (demo mode: data URL kept in this browser)
  size: number; // bytes
  /** Audio Studio tracks only: length in seconds and which parts of which songs were joined (to see what it was made from). */
  duration?: number;
  studio?: { clips: StudioClipInfo[] };
}

export interface StudioClipInfo {
  name: string; // original file name
  start: number; // seconds
  end: number;
}

export interface GalleryItem {
  id: string;
  url: string; // large version (tap to enlarge, slideshow)
  thumb: string; // small version (grid)
  w: number;
  h: number;
  category: GalleryCategory;
  captionNe: string;
  captionEn: string;
}

export interface InvitationMedia {
  music: {
    enabled: boolean; // master switch: false = guests see no music button
    selectedId: string; // id of the track that plays; '' = none
    volume: number; // starting volume 0..1
    tracks: MusicTrack[];
  };
  gallery: {
    enabled: boolean;
    items: GalleryItem[]; // the order here is the order guests see
  };
}

export const EMPTY_MEDIA: InvitationMedia = {
  music: { enabled: true, selectedId: '', volume: 0.6, tracks: [] },
  gallery: { enabled: true, items: [] },
};

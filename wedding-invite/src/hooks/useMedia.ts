import { useEffect, useState } from 'react';
import { subscribeMedia } from '../lib/media';
import { EMPTY_MEDIA, type InvitationMedia } from '../types/media';

/** Live music + gallery. Never blocks the invitation: if it cannot load, guests simply see no music/gallery. */
export function useMedia(): InvitationMedia {
  const [media, setMedia] = useState<InvitationMedia>(EMPTY_MEDIA);
  useEffect(() => subscribeMedia(setMedia, (e) => console.warn('Media not loaded', e)), []);
  return media;
}

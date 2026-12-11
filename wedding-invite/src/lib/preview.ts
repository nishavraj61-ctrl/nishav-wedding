import type { InvitationDoc } from '../types/guest';

/**
 * Preview mode: the Wedding Tracker opens the real invitation inside a frame with ?preview=1.
 * In preview mode nothing is written: no "opened" count, no RSVP, no saved language, no opened-flag.
 * The guest's greeting comes from the link (ps/pe/pm) so a preview works offline and for edits not yet synced.
 */
interface Preview {
  on: boolean;
  lang?: 'ne' | 'en';
  skipOpening: boolean;
  guest?: InvitationDoc;
}

function read(): Preview {
  try {
    const q = new URLSearchParams((window as unknown as { __SEARCH__?: string }).__SEARCH__ ?? window.location.search);
    if (q.get('preview') !== '1') return { on: false, skipOpening: false };
    const l = q.get('pl');
    const max = Number.parseInt(q.get('pm') ?? '', 10);
    return {
      on: true,
      lang: l === 'ne' || l === 'en' ? l : undefined,
      skipOpening: q.get('pskip') === '1',
      guest:
        q.has('ps') || q.has('pe')
          ? {
              guestId: 'preview',
              salutationNe: (q.get('ps') ?? '').slice(0, 120),
              salutationEn: (q.get('pe') ?? '').slice(0, 120),
              maxAttendees: Number.isFinite(max) && max >= 1 && max <= 50 ? max : 1,
              side: q.get('pside') === 'bride' ? 'bride' : 'groom',
              openCount: 0,
            }
          : undefined,
    };
  } catch {
    return { on: false, skipOpening: false };
  }
}

export const preview: Preview = read();

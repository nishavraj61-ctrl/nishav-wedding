/**
 * Two sides share one invitation: the groom's family (Nishav) and the bride's family (Ankita).
 * Each side has its own guests, its own RSVP answers and, if needed, its own events (e.g. Mehendi dates).
 * Older data has no `side`: it counts as the groom's side, so nothing existing changes.
 */
export type Side = 'groom' | 'bride';
export type EventSide = 'both' | Side;

export const SIDE_LABEL: Record<Side, { ne: string; en: string }> = {
  groom: { ne: 'दुलहा पक्ष', en: "Groom's side" },
  bride: { ne: 'दुलही पक्ष', en: "Bride's side" },
};

export const EVENT_SIDE_LABEL: Record<EventSide, string> = {
  both: 'दुवै पक्ष (साझा)',
  groom: 'दुलहा पक्ष मात्र',
  bride: 'दुलही पक्ष मात्र',
};

export const asSide = (v: unknown): Side => (v === 'bride' ? 'bride' : 'groom');
export const asEventSide = (v: unknown): EventSide => (v === 'bride' || v === 'groom' ? v : 'both');

/** The signed-in admin's side. Set once after sign-in (see store.ts), read by the guest and RSVP screens. */
let mine: Side = 'groom';
export const getSide = (): Side => mine;
export const setSide = (s: Side): void => {
  mine = s;
};

/**
 * The signed-in admin's own id. Every private record carries it as `owner`, and Firestore only lets an admin read the
 * records whose owner is that admin (the plainest, most reliable kind of rule), so each login sees only its own data.
 */
let me = '';
export const getOwner = (): string => me;
export const setOwner = (uid: string): void => {
  me = uid;
};

/** Events a visitor may see: the shared ones plus the ones for their own side. The general page (no side) shows only shared events. */
export function visibleEvents<T extends { side?: unknown }>(events: T[], side: Side | null): T[] {
  return events.filter((e) => {
    const s = asEventSide(e.side);
    return s === 'both' || s === side;
  });
}

import type { EventInfo, FamilySide, InvitationData, TraditionalDetails } from '../types/invitation';
import { emptyDetails, emptySide } from './traditional';
import { mergeInvitation } from './merge';

/**
 * The part of the invitation that belongs to ONE family: names, parents, addresses, dates/events, venues, contact.
 * The groom's copy stays in invitation/main (nothing moved, every existing link keeps working); the bride's own copy
 * lives in invitation/side-bride and starts blank. Design, fonts, photos, blessings and wording layers stay shared in main.
 */
export interface SideOverlay {
  groomNe: string; groomEn: string; brideNe: string; brideEn: string;
  groomFamilyNe: string; groomFamilyEn: string; brideFamilyNe: string; brideFamilyEn: string;
  contactName: string; contactPhone: string;
  events: EventInfo[]; countdownEventId: string;
  tiGroom: FamilySide; tiBride: FamilySide; tiDetails: TraditionalDetails;
}

const S = (v: unknown): string => (typeof v === 'string' ? v : '');
const O = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' ? (v as Record<string, unknown>) : {});

export function blankOverlay(): SideOverlay {
  return {
    groomNe: '', groomEn: '', brideNe: '', brideEn: '', groomFamilyNe: '', groomFamilyEn: '', brideFamilyNe: '', brideFamilyEn: '',
    contactName: '', contactPhone: '', events: [], countdownEventId: '', tiGroom: emptySide(), tiBride: emptySide(), tiDetails: emptyDetails(),
  };
}

/** Whatever is stored (or nothing) -> a complete overlay. */
export function normalizeOverlay(raw: unknown): SideOverlay {
  const o = O(raw); const b = blankOverlay();
  return {
    groomNe: S(o.groomNe), groomEn: S(o.groomEn), brideNe: S(o.brideNe), brideEn: S(o.brideEn),
    groomFamilyNe: S(o.groomFamilyNe), groomFamilyEn: S(o.groomFamilyEn), brideFamilyNe: S(o.brideFamilyNe), brideFamilyEn: S(o.brideFamilyEn),
    contactName: S(o.contactName), contactPhone: S(o.contactPhone),
    events: mergeInvitation({ events: Array.isArray(o.events) ? o.events : [] }).events,
    countdownEventId: S(o.countdownEventId),
    tiGroom: { ...b.tiGroom, ...O(o.tiGroom) } as FamilySide,
    tiBride: { ...b.tiBride, ...O(o.tiBride) } as FamilySide,
    tiDetails: { ...b.tiDetails, ...O(o.tiDetails) } as TraditionalDetails,
  };
}

export function pickOverlay(d: InvitationData): SideOverlay {
  const t = d.traditionalInvitation;
  return JSON.parse(JSON.stringify({
    groomNe: d.groomNe, groomEn: d.groomEn, brideNe: d.brideNe, brideEn: d.brideEn,
    groomFamilyNe: d.groomFamilyNe, groomFamilyEn: d.groomFamilyEn, brideFamilyNe: d.brideFamilyNe, brideFamilyEn: d.brideFamilyEn,
    contactName: d.contactName, contactPhone: d.contactPhone, events: d.events, countdownEventId: d.countdownEventId,
    tiGroom: t.groom, tiBride: t.bride, tiDetails: t.details,
  }));
}

/** `main` with this family's own fields laid over it. */
export function applyOverlay(main: InvitationData, ov: SideOverlay): InvitationData {
  return mergeInvitation({
    ...main,
    groomNe: ov.groomNe, groomEn: ov.groomEn, brideNe: ov.brideNe, brideEn: ov.brideEn,
    groomFamilyNe: ov.groomFamilyNe, groomFamilyEn: ov.groomFamilyEn, brideFamilyNe: ov.brideFamilyNe, brideFamilyEn: ov.brideFamilyEn,
    contactName: ov.contactName, contactPhone: ov.contactPhone, events: ov.events, countdownEventId: ov.countdownEventId,
    traditionalInvitation: { ...main.traditionalInvitation, groom: ov.tiGroom, bride: ov.tiBride, details: ov.tiDetails },
  });
}

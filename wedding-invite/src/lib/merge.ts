import { asEventSide } from './side';
import { DEFAULT_INVITATION } from './defaults';
import { mergeTraditional } from './traditional';
import type { Blessing, EventInfo, InvitationData } from '../types/invitation';

type Obj = Record<string, unknown>;

const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const str = (v: unknown, d = ''): string => (typeof v === 'string' ? v : d);
const num = (v: unknown, d = 0): number => (typeof v === 'number' && Number.isFinite(v) ? v : d);

export const uid = (): string => Math.random().toString(36).slice(2, 10);

export function emptyEvent(): EventInfo {
  return {
    id: uid(),
    titleNe: '',
    titleEn: '',
    bsYear: 0,
    bsMonth: 0,
    bsDay: 0,
    bsDateNe: '',
    bsDateEn: '',
    adDate: '',
    ceremonyTime: '',
    lagnaNe: '',
    lagnaEn: '',
    venueNe: '',
    venueEn: '',
    addressNe: '',
    addressEn: '',
    mapUrl: '',
  };
}

export function emptyBlessing(): Blessing {
  return { id: uid(), nameNe: '', nameEn: '', relationNe: '', relationEn: '', groupNe: '', groupEn: '', messageNe: '', messageEn: '', photo: '' };
}

function mergeEvent(raw: unknown): EventInfo {
  const o = isObj(raw) ? raw : {};
  const e = emptyEvent();
  return {
    id: str(o.id, e.id) || e.id,
    titleNe: str(o.titleNe),
    titleEn: str(o.titleEn),
    bsYear: num(o.bsYear),
    bsMonth: num(o.bsMonth),
    bsDay: num(o.bsDay),
    bsDateNe: str(o.bsDateNe),
    bsDateEn: str(o.bsDateEn),
    adDate: str(o.adDate),
    ceremonyTime: str(o.ceremonyTime),
    lagnaNe: str(o.lagnaNe),
    lagnaEn: str(o.lagnaEn),
    venueNe: str(o.venueNe),
    venueEn: str(o.venueEn),
    addressNe: str(o.addressNe),
    addressEn: str(o.addressEn),
    mapUrl: str(o.mapUrl),
    side: asEventSide(o.side),
  };
}

function mergeBlessing(raw: unknown): Blessing {
  const o = isObj(raw) ? raw : {};
  const b = emptyBlessing();
  return {
    id: str(o.id, b.id) || b.id,
    nameNe: str(o.nameNe),
    nameEn: str(o.nameEn),
    relationNe: str(o.relationNe),
    relationEn: str(o.relationEn),
    groupNe: str(o.groupNe),
    groupEn: str(o.groupEn),
    messageNe: str(o.messageNe),
    messageEn: str(o.messageEn),
    photo: str(o.photo),
  };
}

/**
 * Turns whatever is stored (Firestore document, local demo data) into a complete,
 * safe InvitationData. Missing or wrong-typed fields fall back to the defaults,
 * so a half-filled document can never crash the public page.
 */
export function mergeInvitation(raw: unknown): InvitationData {
  const d = DEFAULT_INVITATION;
  const o = isObj(raw) ? raw : {};
  const photos = isObj(o.photos) ? o.photos : {};
  const fonts = isObj(o.fonts) ? o.fonts : {};

  const events = Array.isArray(o.events) ? o.events.map(mergeEvent) : d.events;
  const blessings = Array.isArray(o.blessings) ? o.blessings.map(mergeBlessing) : d.blessings;
  const wanted = str(o.countdownEventId, d.countdownEventId);
  const countdownEventId = events.some((e) => e.id === wanted) ? wanted : (events[0]?.id ?? '');

  return {
    groomNe: str(o.groomNe, d.groomNe),
    groomEn: str(o.groomEn, d.groomEn),
    brideNe: str(o.brideNe, d.brideNe),
    brideEn: str(o.brideEn, d.brideEn),
    groomFamilyNe: str(o.groomFamilyNe, d.groomFamilyNe),
    groomFamilyEn: str(o.groomFamilyEn, d.groomFamilyEn),
    brideFamilyNe: str(o.brideFamilyNe, d.brideFamilyNe),
    brideFamilyEn: str(o.brideFamilyEn, d.brideFamilyEn),
    greeting: str(o.greeting, d.greeting),
    headingNe: str(o.headingNe, d.headingNe),
    headingEn: str(o.headingEn, d.headingEn),
    heroMessageNe: str(o.heroMessageNe, d.heroMessageNe),
    heroMessageEn: str(o.heroMessageEn, d.heroMessageEn),
    messageNe: str(o.messageNe, d.messageNe),
    messageEn: str(o.messageEn, d.messageEn),
    events,
    blessings,
    countdownEventId,
    contactName: str(o.contactName, d.contactName),
    contactPhone: str(o.contactPhone, d.contactPhone),
    photos: {
      couple: str(photos.couple),
      groom: str(photos.groom),
      bride: str(photos.bride),
    },
    fonts: {
      name: str(fonts.name, d.fonts.name),
      heading: str(fonts.heading, d.fonts.heading),
      body: str(fonts.body, d.fonts.body),
    },
    traditionalInvitation: mergeTraditional(o.traditionalInvitation),
  };
}

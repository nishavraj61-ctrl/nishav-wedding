import { BS_MONTHS_EN, BS_MONTHS_NE, bsToAd } from './bsDate';
import { safeUrl, toDevanagari } from './format';
import type { EventInfo, InvitationData } from '../types/invitation';

const trim = (s: string) => s.trim();

function normalizeEvent(e: EventInfo): EventInfo {
  const hasBs = e.bsYear > 0 && e.bsMonth > 0 && e.bsDay > 0;
  const ad = hasBs ? bsToAd(e.bsYear, e.bsMonth, e.bsDay) : '';
  return {
    ...e,
    titleNe: trim(e.titleNe),
    titleEn: trim(e.titleEn),
    adDate: ad,
    bsDateNe: hasBs ? `${BS_MONTHS_NE[e.bsMonth - 1]} ${toDevanagari(e.bsDay)}, ${toDevanagari(e.bsYear)}` : '',
    bsDateEn: hasBs ? `${BS_MONTHS_EN[e.bsMonth - 1]} ${e.bsDay}, ${e.bsYear}` : '',
    lagnaNe: trim(e.lagnaNe),
    lagnaEn: trim(e.lagnaEn),
    venueNe: trim(e.venueNe),
    venueEn: trim(e.venueEn),
    addressNe: trim(e.addressNe),
    addressEn: trim(e.addressEn),
    mapUrl: trim(e.mapUrl),
  };
}

export interface SaveCheck {
  data: InvitationData;
  errors: string[];
}

/** Cleans the form data (trims text, calculates AD dates) and lists any problems. */
export function prepareForSave(d: InvitationData): SaveCheck {
  const data: InvitationData = {
    ...d,
    groomNe: trim(d.groomNe),
    groomEn: trim(d.groomEn),
    brideNe: trim(d.brideNe),
    brideEn: trim(d.brideEn),
    groomFamilyNe: trim(d.groomFamilyNe),
    groomFamilyEn: trim(d.groomFamilyEn),
    brideFamilyNe: trim(d.brideFamilyNe),
    brideFamilyEn: trim(d.brideFamilyEn),
    greeting: trim(d.greeting),
    headingNe: trim(d.headingNe),
    headingEn: trim(d.headingEn),
    heroMessageNe: trim(d.heroMessageNe),
    heroMessageEn: trim(d.heroMessageEn),
    messageNe: trim(d.messageNe),
    messageEn: trim(d.messageEn),
    contactName: trim(d.contactName),
    contactPhone: trim(d.contactPhone),
    events: d.events.map(normalizeEvent),
    blessings: d.blessings.map((b) => ({
      ...b,
      nameNe: trim(b.nameNe),
      nameEn: trim(b.nameEn),
      relationNe: trim(b.relationNe),
      relationEn: trim(b.relationEn),
      groupNe: trim(b.groupNe),
      groupEn: trim(b.groupEn),
      messageNe: trim(b.messageNe),
      messageEn: trim(b.messageEn),
    })),
  };

  const errors: string[] = [];
  if (!data.groomNe || !data.brideNe) errors.push('वर र वधूको नेपाली नाम खाली हुनुहुँदैन। (Groom and bride names in Nepali are required.)');
  if (!data.groomEn || !data.brideEn) errors.push('वर र वधूको English नाम खाली हुनुहुँदैन। (Groom and bride names in English are required.)');
  data.events.forEach((e, i) => {
    if (e.mapUrl && !safeUrl(e.mapUrl)) errors.push(`कार्यक्रम ${i + 1}: Google Maps link https:// बाट सुरु हुनुपर्छ। (Map link must start with https://)`);
    if (e.bsYear > 0 && e.bsMonth > 0 && e.bsDay > 0 && !e.adDate) errors.push(`कार्यक्रम ${i + 1}: यो नेपाली मिति मिलेन। (This Nepali date is not valid.)`);
  });
  if (data.contactPhone && !/^[+()\d\s-]{7,20}$/.test(data.contactPhone)) errors.push('सम्पर्क फोन नम्बर मिलेन। (Contact phone number looks wrong.)');
  data.blessings.forEach((b, i) => {
    if (!b.nameNe && !b.nameEn) errors.push(`आशीर्वाद ${i + 1}: नाम चाहिन्छ। (A name is required.)`);
  });
  return { data, errors };
}

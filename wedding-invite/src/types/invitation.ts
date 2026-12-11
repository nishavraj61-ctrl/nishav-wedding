/** One ceremony/event (e.g. Marriage, Reception). Fully editable from the admin dashboard. */
export interface EventInfo {
  id: string;
  titleNe: string;
  titleEn: string;
  bsYear: number; // Nepali (Bikram Sambat) date parts; 0 = not set. adDate is calculated from these.
  bsMonth: number; // 1-12
  bsDay: number;
  bsDateNe: string; // e.g. "वैशाख २६, २०८४" (calculated from the parts above)
  bsDateEn: string; // e.g. "Baisakh 26, 2084"
  adDate: string; // YYYY-MM-DD (Gregorian), empty until confirmed
  ceremonyTime: string; // HH:mm, Nepal time, empty until confirmed
  lagnaNe: string; // free text, e.g. "बिहान ९:१५ बजे"
  lagnaEn: string;
  venueNe: string;
  venueEn: string;
  addressNe: string;
  addressEn: string;
  mapUrl: string; // Google Maps link
  side?: 'both' | 'groom' | 'bride'; // who sees this event (missing = both)
}

/** A blessing from a family member or elder. Fully editable from the admin dashboard. */
export interface Blessing {
  id: string;
  nameNe: string;
  nameEn: string;
  relationNe: string; // e.g. "काका"
  relationEn: string; // e.g. "Uncle"
  groupNe: string; // heading the person is listed under, e.g. "परिवार"; same text = same group
  groupEn: string;
  messageNe: string;
  messageEn: string;
  photo: string; // URL (Firebase Storage) or empty
}

export interface InvitationPhotos {
  couple: string; // URL (Firebase Storage) or empty
  groom: string;
  bride: string;
}

export interface InvitationFonts {
  name: string; // font id for the couple names
  heading: string; // font id for headings
  body: string; // font id for body text
}

/** Everything shown on the public invitation. Stored in Firestore (Phase 4). */
export interface InvitationData {
  groomNe: string;
  groomEn: string;
  brideNe: string;
  brideEn: string;
  groomFamilyNe: string;
  groomFamilyEn: string;
  brideFamilyNe: string;
  brideFamilyEn: string;
  greeting: string; // ॥ श्री गणेशाय नमः ॥
  headingNe: string; // शुभ विवाह
  headingEn: string; // Wedding Invitation
  heroMessageNe: string; // short emotional line on the first screen
  heroMessageEn: string;
  messageNe: string; // full invitation message
  messageEn: string;
  events: EventInfo[];
  blessings: Blessing[];
  countdownEventId: string;
  contactName: string;
  contactPhone: string;
  photos: InvitationPhotos;
  fonts: InvitationFonts;
}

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
  /** Traditional Nepali card data. Optional in old documents; mergeInvitation always fills it. */
  traditionalInvitation: TraditionalInvitation;
}

/** One side of the family (groom's or bride's). Every field is optional; Nepali only. */
export interface FamilySide {
  name: string; // वर / वधूको नाम
  fatherName: string;
  fatherStatus: 'alive' | 'late'; // जीवित / स्वर्गीय
  motherName: string;
  address: string; // पारिवारिक ठेगाना
  extra: string; // थप परिचय (ऐच्छिक)
}

export interface TraditionalDetails {
  weddingDate: string; // वि.सं. मिति, e.g. "वैशाख २६, २०८४"
  weddingDateAd: string; // ई.सं. मिति (typed separately, never converted)
  weekday: string;
  time: string;
  venue: string;
  venueAddress: string;
  receptionDate: string;
  receptionTime: string;
  receptionVenue: string;
  contact: string;
  other: string;
}

export interface TraditionalDesign {
  preset: 'red-gold' | 'royal-maroon';
  bgColor: string; // '' = preset default
  borderColor: string;
  showOrnaments: boolean;
  showGanesh: boolean;
  showCouple: boolean;
  fontId: string;
  titleSize: number; // 0.7 - 1.4 multiplier
  bodySize: number;
  letterSpacing: number; // px
  paragraphSpacing: number; // multiplier
  numerals: 'nepali' | 'latin';
}

/** Editable wording of the card. A key that is missing = built-in default; '' = deleted (hidden). */
export type TextKey = 'ganesh' | 'mangal' | 'title' | 'greeting' | 'groom' | 'bride' | 'mainBefore' | 'wedding' | 'mainAfter' | 'darshan' | 'prarthi' | 'difficulty';
export type BlockSlot = 'afterTitle' | 'beforeFamily' | 'afterFamily' | 'endOfCard';
export interface CustomBlock {
  id: string;
  text: string;
  slot: BlockSlot;
}
export interface LangTexts {
  values: Partial<Record<TextKey, string>>;
  custom: CustomBlock[];
}
/** Nepali and English wording are kept apart. */
export interface TraditionalTexts {
  ne: LangTexts;
  en: LangTexts;
}

/** Stored inside invitation/main as `traditionalInvitation`. All parts optional / backward compatible. */
export interface TraditionalInvitation {
  groom: FamilySide;
  bride: FamilySide;
  details: TraditionalDetails;
  invitationMessage: string; // empty = generated default text
  design: TraditionalDesign;
  /** Editable invitation wording (optional in old documents; mergeTraditional always fills it). */
  texts: TraditionalTexts;
  /** The bride side's own wording, laid over `texts` for the bride's guests. Empty = same as `texts`. */
  brideTexts: TraditionalTexts;
}

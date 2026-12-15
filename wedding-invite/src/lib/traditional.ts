import type { FamilySide, TraditionalDesign, TraditionalDetails, TraditionalInvitation } from '../types/invitation';
import { toDevanagari } from './format';
import { DEFAULT_AFTER, DEFAULT_BEFORE, DEFAULT_TEXTS, effective, emptyTexts, fillTemplate, mergeTexts, type TextLang } from './cardText';

export { DEFAULT_AFTER, DEFAULT_BEFORE };

export const emptySide = (): FamilySide => ({ name: '', fatherName: '', fatherStatus: 'alive', motherName: '', address: '', extra: '' });

export const emptyDetails = (): TraditionalDetails => ({
  weddingDate: '', weddingDateAd: '', weekday: '', time: '', venue: '', venueAddress: '',
  receptionDate: '', receptionTime: '', receptionVenue: '', contact: '', other: '',
});

export const DEFAULT_DESIGN: TraditionalDesign = {
  preset: 'red-gold', bgColor: '', borderColor: '', showOrnaments: true, showGanesh: true, showCouple: true,
  fontId: 'tiro', titleSize: 1, bodySize: 1, letterSpacing: 0, paragraphSpacing: 1, numerals: 'nepali',
};

export const emptyTraditional = (): TraditionalInvitation => ({
  groom: emptySide(), bride: emptySide(), details: emptyDetails(), invitationMessage: '', design: { ...DEFAULT_DESIGN }, texts: emptyTexts(), brideTexts: emptyTexts(),
});

export const PRESETS: Record<TraditionalDesign['preset'], { label: string; bg: string; border: string; text: string; gold: string }> = {
  'red-gold': { label: 'परम्परागत रातो र सुनौलो', bg: '#a3111c', border: '#e8c45a', text: '#fff4d6', gold: '#f0cf6e' },
  'royal-maroon': { label: 'शाही मरुन र सुनौलो', bg: '#5a0d16', border: '#d4a93f', text: '#fbeccb', gold: '#e2bb55' },
};

const clean = (s: string) => s.replace(/\s+/g, ' ').trim();
const cap = (s: string) => clean(s);

/** "स्व. " prefix only for a late father who has a name. */
function fatherLabel(s: FamilySide, honorific = 'श्री'): string {
  const n = cap(s.fatherName);
  if (!n) return '';
  return s.fatherStatus === 'late' ? `स्व. ${n}` : `${honorific} ${n}`;
}

type Texts = TraditionalInvitation['texts'] | undefined;

function parentsNe(s: FamilySide, honorific: string): string {
  const father = fatherLabel(s, honorific);
  const mother = cap(s.motherName);
  return father && mother ? `${father} तथा श्रीमती ${mother}` : father || (mother ? `श्रीमती ${mother}` : '');
}

const sideVars = (s: FamilySide, honorific: string) => ({ name: cap(s.name), parents: parentsNe(s, honorific), address: cap(s.address), extra: cap(s.extra) });

/** Groom sentence part (wording from the template; '' if the side has nothing at all). */
export function groomPart(s: FamilySide, texts?: Texts): string {
  return fillTemplate(effective(texts, 'ne', 'groom'), sideVars(s, 'श्री'));
}

/** Bride sentence part. Adapts when the bride's own name is missing. */
export function bridePart(s: FamilySide, texts?: Texts): string {
  return fillTemplate(effective(texts, 'ne', 'bride'), sideVars(s, 'श्रीमान्'));
}

export const DEFAULT_BLESSING = `${DEFAULT_BEFORE} शुभ-विवाह ${DEFAULT_AFTER}`;

type FamilyInput = Pick<TraditionalInvitation, 'groom' | 'bride' | 'invitationMessage'> & { texts?: TraditionalInvitation['texts'] };

/** The same sentence split around the big "शुभ विवाह" of the card: text above it, text below it. */
export function familyParts(t: FamilyInput, side: 'groom' | 'bride' | null = null): { before: string; after: string; names: string[] } {
  const g = groomPart(t.groom, t.texts);
  const b = bridePart(t.bride, t.texts);
  const custom = clean(t.invitationMessage).replace(/^का साथ\s*/, '');
  const mb = effective(t.texts, 'ne', 'mainBefore');
  // old behaviour kept: a custom invitation message replaces the default "सु-सम्पन्न हुने" unless the admin edited it
  const mainBefore = typeof t.texts?.ne.values.mainBefore === 'string' ? mb : custom ? '' : mb;
  const first = side === 'bride' ? [b, g] : [g, b]; // the bride's family introduces itself first on the bride side
  const before = clean([...first, g || b ? mainBefore : ''].filter(Boolean).join(' '));
  const ma = t.texts?.ne.values.mainAfter;
  const after = typeof ma === 'string' ? clean(ma) : custom || DEFAULT_AFTER;
  return { before, after, names: (side === 'bride' ? [clean(t.bride.name), clean(t.groom.name)] : [clean(t.groom.name), clean(t.bride.name)]).filter(Boolean) };
}

/** The full dynamic family-introduction sentence. Missing parts disappear cleanly. */
export function familySentence(t: FamilyInput): string {
  const p = familyParts(t);
  const wedding = effective(t.texts, 'ne', 'wedding');
  // nobody filled in: the plain message (as before) still starts with the default lead-in
  const before = p.before || (typeof t.texts?.ne.values.mainBefore === 'string' ? effective(t.texts, 'ne', 'mainBefore') : clean(t.invitationMessage) ? '' : DEFAULT_BEFORE);
  return clean([before, wedding, p.after].filter(Boolean).join(' '));
}

export const num = (v: string, d: TraditionalDesign): string => (d.numerals === 'nepali' ? toDevanagari(v) : v.replace(/[०-९]/g, (c) => String('०१२३४५६७८९'.indexOf(c))));

/** Event lines: label + value, only for filled fields (no empty labels). */
export function eventLines(d: TraditionalDetails, design: TraditionalDesign): { label: string; value: string }[] {
  const n = (s: string) => num(clean(s), design);
  const out: { label: string; value: string }[] = [];
  const add = (label: string, value: string) => { if (clean(value)) out.push({ label, value: n(value) }); };
  const dateParts = [d.weddingDate, d.weekday].map(clean).filter(Boolean).join(' , ');
  if (dateParts) out.push({ label: 'विवाह मिति', value: n(dateParts) });
  add('ई.सं.', d.weddingDateAd);
  add('समय', d.time);
  const place = [d.venue, d.venueAddress].map(clean).filter(Boolean).join(', ');
  if (place) out.push({ label: 'स्थल', value: n(place) });
  const rec = [d.receptionDate, d.receptionTime, d.receptionVenue].map(clean).filter(Boolean).join(', ');
  if (rec) out.push({ label: 'रिसेप्सन', value: n(rec) });
  add('सम्पर्क', d.contact);
  add('', d.other);
  return out;
}

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const str = (v: unknown, d = ''): string => (typeof v === 'string' ? v : d);
const nz = (v: unknown, d: number, lo: number, hi: number): number => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d);
const bool = (v: unknown, d: boolean): boolean => (typeof v === 'boolean' ? v : d);

function mergeSide(raw: unknown): FamilySide {
  const o = isObj(raw) ? raw : {};
  return { name: str(o.name), fatherName: str(o.fatherName), fatherStatus: o.fatherStatus === 'late' ? 'late' : 'alive', motherName: str(o.motherName), address: str(o.address), extra: str(o.extra) };
}

/** Safe reader: old documents without the field, or with wrong types, still give a complete value. */
export function mergeTraditional(raw: unknown): TraditionalInvitation {
  const o = isObj(raw) ? raw : {};
  const det = isObj(o.details) ? o.details : {};
  const des = isObj(o.design) ? o.design : {};
  const d = DEFAULT_DESIGN;
  const e = emptyDetails();
  const details = Object.fromEntries(Object.keys(e).map((k) => [k, str(det[k])])) as unknown as TraditionalDetails;
  return {
    groom: mergeSide(o.groom),
    bride: mergeSide(o.bride),
    details,
    invitationMessage: str(o.invitationMessage),
    texts: mergeTexts(o.texts),
    brideTexts: mergeTexts(o.brideTexts),
    design: {
      preset: des.preset === 'royal-maroon' ? 'royal-maroon' : 'red-gold',
      bgColor: /^#[0-9a-f]{6}$/i.test(str(des.bgColor)) ? str(des.bgColor) : '',
      borderColor: /^#[0-9a-f]{6}$/i.test(str(des.borderColor)) ? str(des.borderColor) : '',
      showOrnaments: bool(des.showOrnaments, d.showOrnaments),
      showGanesh: bool(des.showGanesh, d.showGanesh),
      showCouple: bool(des.showCouple, d.showCouple),
      fontId: str(des.fontId, d.fontId) || d.fontId,
      titleSize: nz(des.titleSize, d.titleSize, 0.7, 1.4),
      bodySize: nz(des.bodySize, d.bodySize, 0.7, 1.4),
      letterSpacing: nz(des.letterSpacing, d.letterSpacing, 0, 4),
      paragraphSpacing: nz(des.paragraphSpacing, d.paragraphSpacing, 0.6, 1.6),
      numerals: des.numerals === 'latin' ? 'latin' : 'nepali',
    },
  };
}

/* ---------------------------------------------------------------- English version (same optional-field rules) */
function enParents(s: FamilySide): string {
  const f = clean(s.fatherName);
  const m = clean(s.motherName);
  const father = f ? (s.fatherStatus === 'late' ? `the late ${f}` : `Mr. ${f}`) : '';
  const mother = m ? `Mrs. ${m}` : '';
  return father && mother ? `${father} and ${mother}` : father || mother;
}

/** English sentence around the big "Shubha Vivaha". Names/addresses stay exactly as the admin typed them. */
export function familyPartsEn(t: FamilyInput, side: 'groom' | 'bride' | null = null): { before: string; after: string; names: string[] } {
  const vars = (s: FamilySide) => ({ name: clean(s.name), parents: enParents(s), address: clean(s.address), extra: clean(s.extra) });
  const g = fillTemplate(effective(t.texts, 'en', 'groom'), vars(t.groom));
  const b = fillTemplate(effective(t.texts, 'en', 'bride'), vars(t.bride));
  const cap1 = (x: string) => x.charAt(0).toUpperCase() + x.slice(1);
  const first = side === 'bride' ? [b, g] : [g, b];
  const before = cap1(clean([...first, g || b ? effective(t.texts, 'en', 'mainBefore') : ''].filter(Boolean).join(' ')));
  const after = clean(effective(t.texts, 'en', 'mainAfter'));
  return { before, after, names: (side === 'bride' ? [clean(t.bride.name), clean(t.groom.name)] : [clean(t.groom.name), clean(t.bride.name)]).filter(Boolean) };
}

export type { TextLang };
export { DEFAULT_TEXTS };

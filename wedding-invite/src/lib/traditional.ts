import type { FamilySide, TraditionalDesign, TraditionalDetails, TraditionalInvitation } from '../types/invitation';
import { toDevanagari } from './format';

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
  groom: emptySide(), bride: emptySide(), details: emptyDetails(), invitationMessage: '', design: { ...DEFAULT_DESIGN },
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

/** Groom sentence part. Returns '' if the side has nothing at all. */
export function groomPart(s: FamilySide): string {
  const name = cap(s.name);
  const father = fatherLabel(s);
  const mother = cap(s.motherName);
  const parents = father && mother ? `${father} तथा श्रीमती ${mother}` : father ? father : mother ? `श्रीमती ${mother}` : '';
  const addr = cap(s.address);
  const extra = cap(s.extra);
  const lead = name ? `हाम्रा आयुष्मान सुपुत्र श्री ${name}` : parents ? 'हाम्रा आयुष्मान सुपुत्र' : '';
  const paren = parents ? ` (सुपुत्र: ${parents})` : '';
  const tail = addr ? ` ${addr} निवासी` : '';
  const ex = extra ? ` ${extra}` : '';
  return clean(`${lead}${paren}${ex}${tail}`);
}

/** Bride sentence part. Adapts when the bride's own name is missing. */
export function bridePart(s: FamilySide): string {
  const name = cap(s.name);
  const father = fatherLabel(s, 'श्रीमान्');
  const mother = cap(s.motherName);
  const parents = father && mother ? `${father} तथा श्रीमती ${mother}` : father ? father : mother ? `श्रीमती ${mother}` : '';
  const addr = cap(s.address);
  const extra = cap(s.extra);
  let core = '';
  if (parents && name) core = `${parents} की आयुष्मती सुपुत्री सुश्री ${name}`;
  else if (parents) core = `${parents} की आयुष्मती सुपुत्री`;
  else if (name) core = `आयुष्मती सुश्री ${name}`;
  if (!core && !addr && !extra) return '';
  const ex = extra ? ` ${extra}` : '';
  const tail = addr ? ` ${addr} निवासी` : '';
  return clean(`${core}${ex}${tail}`);
}

const LINK = 'का साथ ';
const DEFAULT_BEFORE = 'सु-सम्पन्न हुने';
const DEFAULT_AFTER = 'को सुखद उपलक्ष्यमा वर-वधूलाई शुभ-आशीर्वाद प्रदान गरिदिनुहुन यहाँको गरिमामय उपस्थितिका लागि हार्दिक निमन्त्रणा गर्दछौँ।';
export const DEFAULT_BLESSING = `${DEFAULT_BEFORE} शुभ-विवाह ${DEFAULT_AFTER}`;

/** The same sentence split around the big "शुभ विवाह" of the card: text above it, text below it. */
export function familyParts(t: Pick<TraditionalInvitation, 'groom' | 'bride' | 'invitationMessage'>): { before: string; after: string; names: string[] } {
  const g = groomPart(t.groom);
  const b = bridePart(t.bride);
  const custom = clean(t.invitationMessage).replace(/^का साथ\s*/, '');
  const before = clean([g, b ? `${b} ${LINK.trim()}` : '', !custom && (g || b) ? DEFAULT_BEFORE : ''].filter(Boolean).join(' '));
  const after = custom || DEFAULT_AFTER;
  return { before, after, names: [clean(t.groom.name), clean(t.bride.name)].filter(Boolean) };
}

/** The full dynamic family-introduction sentence. Missing parts disappear cleanly. */
export function familySentence(t: Pick<TraditionalInvitation, 'groom' | 'bride' | 'invitationMessage'>): string {
  const g = groomPart(t.groom);
  const b = bridePart(t.bride);
  const msg = clean(t.invitationMessage).replace(/^का साथ\s*/, '') || DEFAULT_BLESSING;
  const parts = [g, b ? `${b} ${LINK.trim()}` : '', msg].filter(Boolean);
  return clean(parts.join(' '));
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

/** English sentence around the big "Auspicious Wedding". Names/addresses stay exactly as the admin typed them. */
export function familyPartsEn(t: Pick<TraditionalInvitation, 'groom' | 'bride' | 'invitationMessage'>): { before: string; after: string; names: string[] } {
  const side = (s: FamilySide, child: string) => {
    const name = clean(s.name);
    const par = enParents(s);
    const addr = clean(s.address);
    const extra = clean(s.extra);
    const core = name ? `${child} ${name}` : par ? child : '';
    if (!core && !par && !addr && !extra) return '';
    return clean(`${core}${par ? ` (${child === 'our dear son' ? 'son' : 'daughter'} of ${par})` : ''}${extra ? `, ${extra}` : ''}${addr ? `, of ${addr}` : ''}`);
  };
  const g = side(t.groom, 'our dear son');
  const b = side(t.bride, 'dear daughter');
  const cap1 = (x: string) => x.charAt(0).toUpperCase() + x.slice(1);
  const before = clean([g ? cap1(g) : '', b ? `${g ? 'with ' : ''}${g ? b : cap1(b)}` : '', g || b ? 'will be joined in the auspicious' : ''].filter(Boolean).join(' '));
  const after = 'We warmly invite you to grace the occasion with your presence and bless the couple.';
  return { before, after, names: [clean(t.groom.name), clean(t.bride.name)].filter(Boolean) };
}

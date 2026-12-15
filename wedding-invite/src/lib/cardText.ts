import type { BlockSlot, CustomBlock, LangTexts, TextKey, TraditionalTexts } from '../types/invitation';

export type TextLang = 'ne' | 'en';

export const DEFAULT_BEFORE = 'सु-सम्पन्न हुने';
export const DEFAULT_AFTER = 'को सुखद उपलक्ष्यमा वर-वधूलाई शुभ-आशीर्वाद प्रदान गरिदिनुहुन यहाँको गरिमामय उपस्थितिका लागि हार्दिक निमन्त्रणा गर्दछौँ।';
export const MANGAL = 'मङ्गलम् भगवान् विष्णुः। मङ्गलम् गरुडध्वजः।\nमङ्गलम् पुण्डरीकाक्षः। मङ्गलाय तनो हरिः॥';

/**
 * Built-in wording = the starting template. Templates may contain
 *   {name} {parents} {address} {extra} {guest}   → filled from the guest / family data
 *   [ ... ]                                      → a group that disappears when a {token} inside it is empty
 */
export const DEFAULT_TEXTS: Record<TextLang, Record<TextKey, string>> = {
  ne: {
    ganesh: '॥ श्री गणेशाय नमः ॥',
    mangal: MANGAL,
    title: 'हार्दिक निमन्त्रणा',
    greeting: '{guest}',
    groom: '[{address} निवासी] हाम्रा आयुष्मान सुपुत्र [श्री {name}] [(सुपुत्रः {parents})] [{extra}] को',
    bride: '[{address} निवासी] हाम्री आयुष्मती सुपुत्री [सुश्री {name}] [(सुपुत्री: {parents})] [{extra}] सँग',
    mainBefore: DEFAULT_BEFORE,
    wedding: 'शुभ-विवाह',
    mainAfter: DEFAULT_AFTER,
    darshan: 'दर्शनाभिलाषी :',
    prarthi: 'प्रार्थी :',
    difficulty: 'असमर्थताको लागि :',
  },
  en: {
    ganesh: '॥ श्री गणेशाय नमः ॥',
    mangal: MANGAL,
    title: 'Heartfelt Invitation',
    greeting: '{guest}',
    groom: 'our dear son [{name}] [(son of {parents})][, {extra}][, of {address}]',
    bride: 'with dear daughter [{name}] [(daughter of {parents})][, {extra}][, of {address}]',
    mainBefore: 'will be joined in the auspicious',
    wedding: 'Shubha Vivaha',
    mainAfter: 'We warmly invite you to grace the occasion with your presence and bless the couple.',
    darshan: 'Eagerly awaiting :',
    prarthi: 'Requested by :',
    difficulty: 'If unable to attend :',
  },
};

/** Which keys use which {tokens} (shown as buttons in the admin). */
export const TEXT_TOKENS: Partial<Record<TextKey, string[]>> = { greeting: ['guest'], groom: ['name', 'parents', 'address', 'extra'], bride: ['name', 'parents', 'address', 'extra'] };

export const SLOTS: BlockSlot[] = ['afterTitle', 'beforeFamily', 'afterFamily', 'endOfCard'];
export const MAX_BLOCKS = 20;
export const MAX_TEXT = 2000;

const clean = (s: string) => s.replace(/\s+/g, ' ').trim();

/**
 * Fills a template. A [group] with an empty token is dropped; a template whose tokens are ALL empty gives ''
 * (so "हाम्रा आयुष्मान सुपुत्र … को" never appears for a side nobody filled in).
 */
export function fillTemplate(tpl: string, vars: Record<string, string>): string {
  let tokens = 0;
  let filled = 0;
  const fill = (s: string): { out: string; empty: boolean } => {
    let empty = false;
    const out = s.replace(/\{(\w+)\}/g, (_m, k: string) => {
      tokens += 1;
      const v = clean(vars[k] ?? '');
      if (v) filled += 1;
      else empty = true;
      return v;
    });
    return { out, empty };
  };
  const withGroups = tpl.replace(/\[([^[\]]*)\]/g, (_m, inner: string) => {
    const r = fill(inner);
    return /\{\w+\}/.test(inner) && r.empty ? '' : r.out;
  });
  const out = fill(withGroups).out;
  if (tokens > 0 && filled === 0) return '';
  // a group that vanished can leave " ," or "( )" behind
  return clean(out.replace(/\s+,/g, ',').replace(/\(\s*\)/g, '').replace(/^[,\s]+/, ''));
}

/** Effective wording: the admin's override (even '' = deleted) or the built-in default. */
export function effective(texts: TraditionalTexts | undefined, lang: TextLang, key: TextKey): string {
  const v = texts?.[lang]?.values?.[key];
  return typeof v === 'string' ? v : DEFAULT_TEXTS[lang][key];
}

export const isOverridden = (texts: TraditionalTexts | undefined, lang: TextLang, key: TextKey): boolean => typeof texts?.[lang]?.values?.[key] === 'string';

export const customBlocks = (texts: TraditionalTexts | undefined, lang: TextLang, slot: BlockSlot): CustomBlock[] =>
  (texts?.[lang]?.custom ?? []).filter((b) => b.slot === slot && b.text.trim());

export const emptyTexts = (): TraditionalTexts => ({ ne: { values: {}, custom: [] }, en: { values: {}, custom: [] } });

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

function mergeLang(raw: unknown): LangTexts {
  const o = isObj(raw) ? raw : {};
  const vals = isObj(o.values) ? o.values : {};
  const values: Partial<Record<TextKey, string>> = {};
  for (const k of Object.keys(DEFAULT_TEXTS.ne) as TextKey[]) if (typeof vals[k] === 'string') values[k] = (vals[k] as string).slice(0, MAX_TEXT);
  const custom: CustomBlock[] = [];
  if (Array.isArray(o.custom)) {
    for (const b of o.custom) {
      if (!isObj(b) || typeof b.text !== 'string') continue;
      custom.push({ id: typeof b.id === 'string' && b.id ? b.id : `b${custom.length}`, text: b.text.slice(0, MAX_TEXT), slot: SLOTS.includes(b.slot as BlockSlot) ? (b.slot as BlockSlot) : 'afterFamily' });
      if (custom.length >= MAX_BLOCKS) break;
    }
  }
  return { values, custom };
}

/** Safe reader: old documents without `texts` simply use all the built-in wording. */
export function mergeTexts(raw: unknown): TraditionalTexts {
  const o = isObj(raw) ? raw : {};
  return { ne: mergeLang(o.ne), en: mergeLang(o.en) };
}

/**
 * The wording the bride's guests see: the shared wording with the bride side's own edits laid over it.
 * Her own extra text blocks are added after the shared ones.
 */
export function resolveSideTexts(shared: TraditionalTexts, bride: TraditionalTexts | undefined): TraditionalTexts {
  if (!bride) return shared;
  const one = (l: TextLang): LangTexts => ({ values: { ...shared[l].values, ...bride[l].values }, custom: [...shared[l].custom, ...bride[l].custom] });
  return { ne: one('ne'), en: one('en') };
}

/** The inverse, for the bride admin's editor: keeps only what differs from the shared wording. */
export function diffSideTexts(shared: TraditionalTexts, full: TraditionalTexts): TraditionalTexts {
  const one = (l: TextLang): LangTexts => {
    const values: LangTexts['values'] = {};
    for (const k of Object.keys(DEFAULT_TEXTS[l]) as TextKey[]) {
      const f = full[l].values[k];
      const s = shared[l].values[k];
      if (f !== s) values[k] = typeof f === 'string' ? f : DEFAULT_TEXTS[l][k]; // back to the built-in wording
    }
    const sharedIds = new Set(shared[l].custom.map((b) => b.id));
    return { values, custom: full[l].custom.filter((b) => !sharedIds.has(b.id)) };
  };
  return { ne: one('ne'), en: one('en') };
}

/**
 * The bride side's own starting wording. Her family is introduced first: her name and parents, then the groom and his parents.
 * Only a starting point: she can edit every sentence (her edits are stored in brideTexts and win over this).
 */
export const BRIDE_DEFAULTS: Record<TextLang, { groom: string; bride: string }> = {
  ne: {
    bride: 'हाम्री आयुष्मती सुपुत्री [सुश्री {name}] [(सुपुत्री: {parents})] [{extra}] को',
    groom: '[{address} निवासी] हाम्रा आयुष्मान सुपुत्र [श्री {name}] [(सुपुत्रः {parents})] [{extra}] सँग',
  },
  en: {
    bride: 'our dear daughter [{name}] [(daughter of {parents})][, {extra}]',
    groom: 'with [{name}] [(son of {parents})][, {extra}][, of {address}]',
  },
};

/** The shared wording, with the groom/bride sentence parts replaced by the bride side's own (groom-first wording is not hers). */
function withBrideDefaults(shared: TraditionalTexts): TraditionalTexts {
  const one = (l: TextLang): LangTexts => ({ values: { ...shared[l].values, ...BRIDE_DEFAULTS[l] }, custom: shared[l].custom });
  return { ne: one('ne'), en: one('en') };
}

/** What the bride's guests see (and what her admin edits): bride-first starting wording, then the shared wording, then her own edits. */
export function resolveBrideTexts(shared: TraditionalTexts, bride: TraditionalTexts | undefined): TraditionalTexts {
  return resolveSideTexts(withBrideDefaults(shared), bride ?? emptyTexts());
}

/** The inverse for her editor: only what differs from the bride-first starting wording is stored. */
export function diffBrideTexts(shared: TraditionalTexts, full: TraditionalTexts): TraditionalTexts {
  const d = diffSideTexts(withBrideDefaults(shared), full);
  for (const l of ['ne', 'en'] as const) for (const k of ['groom', 'bride'] as const) if (full[l].values[k] === undefined) delete d[l].values[k]; // reset = back to her starting wording
  return d;
}

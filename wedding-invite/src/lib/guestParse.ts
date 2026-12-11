import type { Guest, GuestDraft } from '../types/guest';

/** Lowercase, remove spaces, honorifics and punctuation so "श्री निशा गिरी ज्यू" matches "निशा गिरी". */
export function normaliseName(s: string): string {
  return s
    .normalize('NFC')
    .toLowerCase()
    .replace(/श्रीमान्|श्रीमती|श्री|सुश्री|ज्यू|mr\.?|mrs\.?|ms\.?/g, '')
    .replace(/[\s.,\-_|()]/g, '');
}

export function normalisePhone(s: string): string {
  return s.replace(/\D/g, '');
}

/** "निशा गिरी" + prefix "श्रीमान्" -> "श्रीमान् निशा गिरीज्यू" */
export function buildSalutation(name: string, prefix: string): string {
  const n = name.trim();
  if (!n) return '';
  const body = /ज्यू\s*$/.test(n) ? n : `${n}ज्यू`;
  return [prefix.trim(), body].filter(Boolean).join(' ');
}

export interface ParsedRow {
  line: number;
  draft: GuestDraft;
  /** Why it will be skipped, or empty when OK. */
  duplicateOf: string;
}

/**
 * One invitation per line:  नाम | समूह | फोन | जना
 * Only the name is required. Missing parts use the defaults. A comma also works as separator.
 */
export function parseGuestLines(text: string, opts: { prefix: string; defaultGroup: string }, existing: Guest[]): ParsedRow[] {
  const seenNames = new Map<string, string>();
  const seenPhones = new Map<string, string>();
  for (const g of existing) {
    seenNames.set(normaliseName(g.nameNe || g.nameEn), g.nameNe || g.nameEn);
    const p = normalisePhone(g.phone);
    if (p) seenPhones.set(p, g.nameNe || g.nameEn);
  }
  const rows: ParsedRow[] = [];
  text.split('\n').forEach((raw, i) => {
    const line = raw.trim();
    if (!line) return;
    const parts = (line.includes('|') ? line.split('|') : line.split(',')).map((p) => p.trim());
    const name = parts[0] ?? '';
    if (!name) return;
    const group = parts[1] || opts.defaultGroup.trim();
    const phone = parts[2] ?? '';
    const n = Number.parseInt(parts[3] ?? '', 10);
    const maxAttendees = Number.isFinite(n) && n >= 1 && n <= 50 ? n : 1;
    const latin = /^[ -~\s]+$/.test(name);
    const draft: GuestDraft = {
      nameNe: latin ? '' : name,
      nameEn: latin ? name : '',
      salutationNe: latin ? '' : buildSalutation(name, opts.prefix),
      salutationEn: '',
      group,
      phone,
      maxAttendees,
    };
    const key = normaliseName(name);
    const ph = normalisePhone(phone);
    let duplicateOf = '';
    if (ph && seenPhones.has(ph)) duplicateOf = seenPhones.get(ph)!;
    else if (seenNames.has(key)) duplicateOf = seenNames.get(key)!;
    if (!duplicateOf) {
      seenNames.set(key, name);
      if (ph) seenPhones.set(ph, name);
    }
    rows.push({ line: i + 1, draft, duplicateOf });
  });
  return rows;
}

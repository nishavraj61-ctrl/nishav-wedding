import { uid } from './merge';
import type { Side } from './side';

/** One person's name inside a darshanabhilashi category. Nepali text. */
export interface DarshanName {
  id: string;
  text: string;
}
export interface DarshanCategory {
  id: string;
  title: string;
  names: DarshanName[];
}
/** The "प्रार्थी" block of one family: its own names and its own contact (never shown on the other family's card). */
export interface PrarthiInfo {
  lines: string; // one name/line per row; empty = the family's parents line is used
  contact: string;
}
/** Everything one family owns: its darshanabhilashi list and its prarthi block. Stored in invitation/darshan-<side>. */
export interface FamilyList {
  categories: DarshanCategory[];
  prarthi: PrarthiInfo;
}

export const DARSHAN_DOC: Record<Side, string> = { groom: 'darshan-groom', bride: 'darshan-bride' };

export const DEFAULT_CATEGORY_TITLES = [
  'हजुरबुवा / हजुरआमा',
  'दुलोबुवा / दुलोआमा',
  'सानुबुवा / सानीआमा',
  'काका / काकी',
  'मामा / माइजू',
  'फुपू / फुपाजु',
  'दाजुभाइ',
  'दिदीबहिनी',
  'अन्य आफन्त',
];

/** Default categories: titles only, names are never pre-filled. Ids are stable so they can be told apart across devices. */
export function defaultCategories(): DarshanCategory[] {
  return DEFAULT_CATEGORY_TITLES.map((title, i) => ({ id: `d${i + 1}`, title, names: [] }));
}

export const emptyFamilyList = (): FamilyList => ({ categories: defaultCategories(), prarthi: { lines: '', contact: '' } });

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const str = (v: unknown): string => (typeof v === 'string' ? v : '');

/** Safe reader. A missing document gives the default (empty) categories; a stored list is kept exactly, even if the admin deleted defaults. */
export function mergeFamilyList(raw: unknown): FamilyList {
  if (!isObj(raw)) return emptyFamilyList();
  const pr = isObj(raw.prarthi) ? raw.prarthi : {};
  const prarthi = { lines: str(pr.lines), contact: str(pr.contact) };
  if (!Array.isArray(raw.categories)) return { categories: defaultCategories(), prarthi };
  const categories = raw.categories.filter(isObj).map((c) => ({
    id: str(c.id) || uid(),
    title: str(c.title),
    names: (Array.isArray(c.names) ? c.names.filter(isObj) : []).map((n) => ({ id: str(n.id) || uid(), text: str(n.text) })),
  }));
  return { categories, prarthi };
}

const clean = (s: string) => s.replace(/\s+/g, ' ').trim();

/** What the card shows: categories that have at least one real name; empty categories and blank names disappear. */
export function visibleCategories(list: FamilyList): { title: string; names: string[] }[] {
  return list.categories
    .map((c) => ({ title: clean(c.title), names: c.names.map((n) => clean(n.text)).filter(Boolean) }))
    .filter((c) => c.names.length > 0);
}

/** The prarthi lines for the card: the family's own text, one per row. */
export function prarthiLines(p: PrarthiInfo): string[] {
  return p.lines.split('\n').map(clean).filter(Boolean);
}

/* ---- pure editing helpers (each returns a new list) ---- */
const mapCat = (l: FamilyList, id: string, f: (c: DarshanCategory) => DarshanCategory): FamilyList => ({ ...l, categories: l.categories.map((c) => (c.id === id ? f(c) : c)) });
function move<T>(arr: T[], from: number, to: number): T[] {
  if (to < 0 || to >= arr.length || from === to) return arr;
  const a = arr.slice();
  const [x] = a.splice(from, 1);
  a.splice(to, 0, x);
  return a;
}
export const addCategory = (l: FamilyList, title: string): FamilyList => ({ ...l, categories: [...l.categories, { id: uid(), title: title.trim(), names: [] }] });
export const renameCategory = (l: FamilyList, id: string, title: string): FamilyList => mapCat(l, id, (c) => ({ ...c, title }));
export const deleteCategory = (l: FamilyList, id: string): FamilyList => ({ ...l, categories: l.categories.filter((c) => c.id !== id) });
export const moveCategory = (l: FamilyList, id: string, dir: -1 | 1): FamilyList => {
  const i = l.categories.findIndex((c) => c.id === id);
  return { ...l, categories: move(l.categories, i, i + dir) };
};
export const addName = (l: FamilyList, catId: string, text: string): FamilyList => mapCat(l, catId, (c) => ({ ...c, names: [...c.names, { id: uid(), text }] }));
export const editName = (l: FamilyList, catId: string, nameId: string, text: string): FamilyList => mapCat(l, catId, (c) => ({ ...c, names: c.names.map((n) => (n.id === nameId ? { ...n, text } : n)) }));
export const deleteName = (l: FamilyList, catId: string, nameId: string): FamilyList => mapCat(l, catId, (c) => ({ ...c, names: c.names.filter((n) => n.id !== nameId) }));
export const moveName = (l: FamilyList, catId: string, nameId: string, dir: -1 | 1): FamilyList =>
  mapCat(l, catId, (c) => {
    const i = c.names.findIndex((n) => n.id === nameId);
    return { ...c, names: move(c.names, i, i + dir) };
  });
/** Moves a name to another category (category change). */
export function moveNameToCategory(l: FamilyList, fromCat: string, nameId: string, toCat: string): FamilyList {
  const n = l.categories.find((c) => c.id === fromCat)?.names.find((x) => x.id === nameId);
  if (!n || fromCat === toCat) return l;
  return { ...l, categories: l.categories.map((c) => (c.id === fromCat ? { ...c, names: c.names.filter((x) => x.id !== nameId) } : c.id === toCat ? { ...c, names: [...c.names, n] } : c)) };
}

const CATEGORY_EN: Record<string, string> = {
  'हजुरबुवा / हजुरआमा': 'Grandparents',
  'दुलोबुवा / दुलोआमा': 'Elder uncle / aunt (Thulo Buwa / Aama)',
  'सानुबुवा / सानीआमा': 'Younger uncle / aunt (Sano Buwa / Aama)',
  'काका / काकी': 'Kaka / Kaki',
  'मामा / माइजू': 'Mama / Maiju',
  'फुपू / फुपाजु': 'Fupu / Fupaju',
  'दाजुभाइ': 'Brothers',
  'दिदीबहिनी': 'Sisters',
  'अन्य आफन्त': 'Other relatives',
};
/** English title for the 9 default categories; custom categories show the title as the admin typed it. */
export const categoryTitleEn = (title: string): string => CATEGORY_EN[title.trim()] ?? title;

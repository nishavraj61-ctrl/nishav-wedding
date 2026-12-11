import { tr } from './i18n';
export interface CateringItem {
  id: string;
  name: string;
  unit: string; // kg, plate, piece...
  perPerson: number;
}

export interface CateringSettings {
  /** Of the people whose answer is still missing, how many percent do you expect to come? */
  pendingPct: number;
  /** Extra safety margin in percent (walk-ins, extra helpings). */
  bufferPct: number;
  items: CateringItem[];
}

/** Example start values (names follow the current language when first shown). */
export const defaultCatering = (): CateringSettings => ({
  pendingPct: 70,
  bufferPct: 10,
  // Example values only. They must be changed to match your caterer's actual quantities.
  items: [
    { id: 'rice', name: tr('भात (उदाहरण)'), unit: 'kg', perPerson: 0.15 },
    { id: 'dal', name: tr('दाल (उदाहरण)'), unit: 'kg', perPerson: 0.1 },
    { id: 'sweet', name: tr('मिठाई (उदाहरण)'), unit: 'piece', perPerson: 2 },
  ],
});

export interface Headcount {
  confirmed: number;
  pendingGuess: number;
  buffer: number;
  total: number;
}

const clampPct = (n: number) => (Number.isFinite(n) ? Math.min(300, Math.max(0, n)) : 0);

export function headcount(expectedPeople: number, pendingCapacity: number, s: Pick<CateringSettings, 'pendingPct' | 'bufferPct'>): Headcount {
  const confirmed = Math.max(0, Math.round(expectedPeople));
  const pendingGuess = Math.round((Math.max(0, pendingCapacity) * clampPct(s.pendingPct)) / 100);
  const base = confirmed + pendingGuess;
  const buffer = Math.ceil((base * clampPct(s.bufferPct)) / 100);
  return { confirmed, pendingGuess, buffer, total: base + buffer };
}

export function quantities(items: CateringItem[], people: number): { item: CateringItem; total: number }[] {
  return items.map((item) => ({ item, total: Math.round(item.perPerson * people * 100) / 100 }));
}

/** Reads saved settings defensively: anything missing or wrong falls back to the defaults. */
export function readCatering(data: Record<string, unknown> | undefined): CateringSettings {
  const d = data ?? {};
  const num = (v: unknown, f: number) => (typeof v === 'number' && Number.isFinite(v) ? v : f);
  const items = Array.isArray(d.items)
    ? (d.items as unknown[])
        .map((x) => x as Partial<CateringItem>)
        .filter((x) => typeof x?.id === 'string' && typeof x?.name === 'string')
        .map((x) => ({ id: String(x.id), name: String(x.name), unit: String(x.unit ?? ''), perPerson: num(x.perPerson, 0) }))
    : defaultCatering().items;
  return { pendingPct: num(d.pendingPct, defaultCatering().pendingPct), bufferPct: num(d.bufferPct, defaultCatering().bufferPct), items };
}

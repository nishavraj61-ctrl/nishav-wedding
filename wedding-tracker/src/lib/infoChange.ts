import { formatAdDate, toDevanagari } from '@invite/lib/format';
import type { EventInfo, InvitationData } from '@invite/types/invitation';
import type { Lang } from './i18n';

/** What kind of important detail changed for one event. */
export type ChangeField = 'date' | 'time' | 'venue' | 'address' | 'map';
export interface EventChange {
  eventId: string;
  title: string; // title at the time (Nepali, else English)
  kind: 'changed' | 'added' | 'removed';
  fields: ChangeField[];
}

const titleOf = (e: EventInfo): string => e.titleNe || e.titleEn || '—';

/** Compares the saved invitation with the new one and lists the important differences. Pure. */
export function importantChanges(before: InvitationData, after: InvitationData): EventChange[] {
  const out: EventChange[] = [];
  const old = new Map(before.events.map((e) => [e.id, e]));
  for (const e of after.events) {
    const o = old.get(e.id);
    if (!o) {
      out.push({ eventId: e.id, title: titleOf(e), kind: 'added', fields: [] });
      continue;
    }
    const fields: ChangeField[] = [];
    if (o.bsYear !== e.bsYear || o.bsMonth !== e.bsMonth || o.bsDay !== e.bsDay) fields.push('date');
    if (o.ceremonyTime !== e.ceremonyTime || o.lagnaNe !== e.lagnaNe || o.lagnaEn !== e.lagnaEn) fields.push('time');
    if (o.venueNe !== e.venueNe || o.venueEn !== e.venueEn) fields.push('venue');
    if (o.addressNe !== e.addressNe || o.addressEn !== e.addressEn) fields.push('address');
    if (o.mapUrl !== e.mapUrl) fields.push('map');
    if (fields.length) out.push({ eventId: e.id, title: titleOf(e), kind: 'changed', fields });
  }
  const now = new Set(after.events.map((e) => e.id));
  for (const o of before.events) if (!now.has(o.id)) out.push({ eventId: o.id, title: titleOf(o), kind: 'removed', fields: [] });
  return out;
}

/** Merges a new set of changes into a still-open earlier set (so nothing is forgotten before the update messages go out). */
export function mergeChanges(prev: EventChange[], next: EventChange[]): EventChange[] {
  const by = new Map(prev.map((c) => [c.eventId, c]));
  for (const c of next) {
    const p = by.get(c.eventId);
    by.set(c.eventId, p ? { ...c, kind: p.kind === 'added' ? 'added' : c.kind, fields: [...new Set([...p.fields, ...c.fields])] } : c);
  }
  return [...by.values()];
}

const WORDS = {
  ne: { date: 'मिति', time: 'समय', venue: 'स्थान', removed: 'यो कार्यक्रम हटाइएको छ', added: 'नयाँ कार्यक्रम' },
  en: { date: 'Date', time: 'Time', venue: 'Venue', removed: 'This event has been removed', added: 'New event' },
};

/** Lines such as "• रिसेप्सन — मिति: …  समय: …  स्थान: …" built from the CURRENT saved details. */
export function changeLines(lang: Lang, changes: EventChange[], data: InvitationData): string {
  const w = WORDS[lang];
  return changes
    .map((c) => {
      const e = data.events.find((x) => x.id === c.eventId);
      const title = e ? (lang === 'ne' ? e.titleNe || e.titleEn : e.titleEn || e.titleNe) : c.title;
      if (c.kind === 'removed' || !e) return `• ${title} — ${w.removed}`;
      const date = lang === 'ne' ? e.bsDateNe : [e.bsDateEn, e.adDate ? `(${formatAdDate(e.adDate, 'en')})` : ''].filter(Boolean).join(' ');
      const time = lang === 'ne' ? e.lagnaNe || (e.ceremonyTime ? toDevanagari(e.ceremonyTime) : '') : e.lagnaEn || e.ceremonyTime;
      const venue = lang === 'ne' ? [e.venueNe, e.addressNe].filter(Boolean).join(', ') : [e.venueEn || e.venueNe, e.addressEn || e.addressNe].filter(Boolean).join(', ');
      const parts = [date && `${w.date}: ${date}`, time && `${w.time}: ${time}`, venue && `${w.venue}: ${venue}`].filter(Boolean);
      return `• ${title}${c.kind === 'added' ? ` (${w.added})` : ''}${parts.length ? ` — ${parts.join(' · ')}` : ''}`;
    })
    .join('\n');
}

export const UPDATE_TEMPLATES: Record<Lang, string> = {
  ne: 'आदरणीय {salutation},\n\nहाम्रो विवाहको निमन्त्रणामा केही विवरण अद्यावधिक गरिएको छ:\n\n{changes}\n\nकृपया तलको आफ्नै लिंकमा पूरा नयाँ विवरण हेर्नुहोला।\n\n{link}',
  en: 'Dear {salutation},\n\nSome details of our wedding invitation have been updated:\n\n{changes}\n\nPlease open your own link below to see the full, latest details.\n\n{link}',
};

export function fillUpdate(template: string, v: { salutation: string; link: string; changes: string }): string {
  return template.split('{salutation}').join(v.salutation).split('{changes}').join(v.changes).split('{link}').join(v.link);
}

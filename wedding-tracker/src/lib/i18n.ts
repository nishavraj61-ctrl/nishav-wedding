import { useSyncExternalStore } from 'react';
import { EN } from './en';
import { NE } from './ne';

/**
 * Central language system (नेपाली / English).
 * Keys are the Nepali interface text; lib/en.ts holds the English for each key. Nepali shows the key itself.
 * A few keys are English words (e.g. 'RSVP', 'Live Preview'); lib/ne.ts gives their Nepali.
 * A test (i18n.test.ts) checks that every t('…') used in src/ has an English entry.
 * Only interface text is translated. Names, phone numbers, notes and money are never touched.
 */
export type Lang = 'ne' | 'en';
const KEY = 'wedding_tracker_lang_v1';

function read(): Lang {
  try {
    const v = localStorage.getItem(KEY);
    if (v === 'ne' || v === 'en') return v;
  } catch {
    /* storage blocked: default */
  }
  return 'ne';
}

let current: Lang = read();
const listeners = new Set<() => void>();

export const getLang = (): Lang => current;

export function setLang(l: Lang): void {
  if (l === current) return;
  current = l;
  try {
    localStorage.setItem(KEY, l);
  } catch {
    /* ignore */
  }
  if (typeof document !== 'undefined') document.documentElement.lang = l;
  listeners.forEach((f) => f());
}

export type Vars = Record<string, string | number>;

/** Translate. {name} placeholders are filled from vars. */
export function tr(key: string, vars?: Vars): string {
  let s = current === 'ne' ? (NE[key] ?? key) : (EN[key] ?? key);
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.split(`{${k}}`).join(String(v));
  return s;
}

/** Translate into a chosen language regardless of the interface language (used for message templates). */
export function trIn(lang: Lang, key: string): string {
  return lang === 'ne' ? (NE[key] ?? key) : (EN[key] ?? key);
}

const subscribe = (f: () => void) => {
  listeners.add(f);
  return () => listeners.delete(f);
};

/** Re-renders the component when the language changes. */
export function useLang(): { lang: Lang; setLang: (l: Lang) => void; t: typeof tr } {
  const lang = useSyncExternalStore(subscribe, getLang, getLang);
  return { lang, setLang, t: tr };
}

if (typeof document !== 'undefined') document.documentElement.lang = current;

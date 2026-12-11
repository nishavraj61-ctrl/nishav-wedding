import { createContext, useContext } from 'react';

export type Lang = 'ne' | 'en';

export interface LangContextValue {
  lang: Lang;
  setLang: (l: Lang) => void;
  /** Pick the Nepali or English text for the current language. */
  t: (ne: string, en: string) => string;
  /** Couple names: English is always shown in CAPITAL letters. */
  nm: (ne: string, en: string) => string;
  /** Show digits as Devanagari (०-९) in Nepali, normal digits in English. */
  num: (v: string | number) => string;
}

export const LangContext = createContext<LangContextValue | null>(null);

export function useLang(): LangContextValue {
  const ctx = useContext(LangContext);
  if (!ctx) throw new Error('useLang must be used inside <LangProvider>');
  return ctx;
}

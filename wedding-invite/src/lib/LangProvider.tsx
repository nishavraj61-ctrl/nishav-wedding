import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { LangContext, type Lang } from './lang';
import { toDevanagari } from './format';
import { preview } from './preview';

const KEY = 'wedding_lang_v1';

function initialLang(): Lang {
  if (preview.on && preview.lang) return preview.lang;
  try {
    const saved = localStorage.getItem(KEY);
    if (saved === 'ne' || saved === 'en') return saved;
  } catch {
    /* storage can be blocked (private mode) — fall back to Nepali */
  }
  return 'ne';
}

export function LangProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(initialLang);

  const setLang = useCallback((l: Lang) => {
    setLangState(l);
    if (preview.on) return; // a preview never changes the saved language
    try {
      localStorage.setItem(KEY, l);
    } catch {
      /* ignore */
    }
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const value = useMemo(
    () => ({
      lang,
      setLang,
      // If the chosen language is empty, fall back to the other one instead of showing a blank.
      t: (ne: string, en: string) => (lang === 'ne' ? (ne.trim() ? ne : en) : en.trim() ? en : ne),
      nm: (ne: string, en: string) => {
        const useEn = lang === 'en' ? en.trim() !== '' : ne.trim() === '';
        return useEn ? en.toLocaleUpperCase('en') : ne;
      },
      num: (v: string | number) => (lang === 'ne' ? toDevanagari(v) : String(v)),
    }),
    [lang, setLang],
  );

  return <LangContext.Provider value={value}>{children}</LangContext.Provider>;
}

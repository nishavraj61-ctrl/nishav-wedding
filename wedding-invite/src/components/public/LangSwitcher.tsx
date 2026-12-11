import { useLang } from '../../lib/lang';

export default function LangSwitcher() {
  const { lang, setLang } = useLang();
  const base = 'px-3 py-1.5 text-sm transition-colors rounded-full';
  const on = 'bg-gold-400 text-maroon-950 font-semibold';
  const off = 'text-gold-300 hover:text-gold-400';
  return (
    <div
      className="fixed right-3 top-[max(0.75rem,env(safe-area-inset-top))] z-[60] flex items-center gap-0.5 rounded-full border border-gold-500/60 bg-maroon-900/90 p-0.5 backdrop-blur"
      role="group"
      aria-label="Language"
    >
      <button type="button" onClick={() => setLang('ne')} className={`${base} ${lang === 'ne' ? on : off}`} aria-pressed={lang === 'ne'}>
        नेपाली
      </button>
      <button type="button" onClick={() => setLang('en')} className={`${base} font-latin ${lang === 'en' ? on : off}`} aria-pressed={lang === 'en'}>
        English
      </button>
    </div>
  );
}

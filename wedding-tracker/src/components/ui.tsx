import { useEffect, useState, type ReactNode } from 'react';
import { copyText } from '../lib/clipboard';
import { useLang, type Lang } from '../lib/i18n';

export const inputCls =
  'w-full min-h-12 rounded-xl border border-gold-500/60 bg-white px-4 py-3 text-base text-maroon-900 placeholder:text-maroon-900/35 focus:border-crimson-600 focus:outline-none focus:ring-2 focus:ring-gold-400/50';
export const btnPrimary =
  'inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-crimson-700 px-6 text-base font-semibold text-ivory-50 transition-colors hover:bg-maroon-800 disabled:cursor-not-allowed disabled:opacity-50';
export const btnGhost =
  'inline-flex min-h-12 items-center justify-center gap-2 rounded-full border border-gold-500 bg-white px-5 text-base text-maroon-900 hover:bg-ivory-100 disabled:cursor-not-allowed disabled:opacity-50';
export const btnSmall =
  'inline-flex min-h-10 items-center justify-center gap-1.5 rounded-full border border-gold-500/70 bg-white px-4 text-sm text-maroon-900 hover:bg-ivory-100 disabled:opacity-40';

export function Card({ title, children, className = '' }: { title?: string; children: ReactNode; className?: string }) {
  return (
    <section className={`rounded-2xl border border-gold-500/50 bg-white p-4 ${className}`}>
      {title && <h2 className="mb-3 text-lg font-semibold text-crimson-700">{title}</h2>}
      {children}
    </section>
  );
}

export function Stat({ label, value, sub, valueClass = 'text-2xl' }: { label: string; value: ReactNode; sub?: string; valueClass?: string }) {
  return (
    <div className="rounded-xl bg-ivory-100 px-3 py-3 text-center">
      <p className={`${valueClass} font-semibold text-maroon-900`}>{value}</p>
      <p className="text-xs text-maroon-900/70">{label}</p>
      {sub && <p className="text-[11px] text-maroon-900/50">{sub}</p>}
    </div>
  );
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-base font-medium text-maroon-900">{label}</span>
      {hint && <span className="mb-1 block text-sm text-maroon-900/55">{hint}</span>}
      {children}
    </label>
  );
}

export function Header({ title, sub }: { title: string; sub?: string }) {
  return (
    <header className="bg-gradient-to-b from-maroon-800 to-maroon-950 px-4 pb-4 pt-3 text-gold-300">
      <div className="mx-auto max-w-2xl">
        <h1 className="text-2xl font-semibold">{title}</h1>
        {sub && <p className="text-sm text-gold-300/80">{sub}</p>}
      </div>
    </header>
  );
}

/** Input that keeps what you type locally and saves when you leave the field, so fast typing is never lost. */
export function DraftInput({ value, onCommit, className = inputCls, ...rest }: { value: string; onCommit: (v: string) => void; className?: string } & Omit<React.InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'className'>) {
  const [v, setV] = useState(value);
  useEffect(() => setV(value), [value]);
  return <input {...rest} className={className} value={v} onChange={(e) => setV(e.target.value)} onBlur={() => v !== value && onCommit(v)} onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()} />;
}


/** [ English | नेपाली ] — changes the whole interface at once and is remembered. */
export function LangSwitch({ className = '' }: { className?: string }) {
  const { lang, setLang, t } = useLang();
  const opts: { v: Lang; label: string }[] = [{ v: 'en', label: 'English' }, { v: 'ne', label: 'नेपाली' }];
  return (
    <div role="group" aria-label={t('भाषा')} className={`inline-flex overflow-hidden rounded-full border border-gold-400/70 text-sm ${className}`}>
      {opts.map((o) => (
        <button key={o.v} type="button" lang={o.v} aria-pressed={lang === o.v} onClick={() => setLang(o.v)} className={`min-h-9 px-3 ${lang === o.v ? 'bg-gold-400 font-semibold text-maroon-950' : 'bg-transparent text-gold-300'}`}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Row of choices; the chosen one is highlighted. */
export function Segmented<T extends string>({ value, options, onChange, label }: { value: T; options: { v: T; label: string }[]; onChange: (v: T) => void; label: string }) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      {options.map((o) => (
        <button key={o.v} type="button" aria-pressed={value === o.v} onClick={() => onChange(o.v)} className={`min-h-10 rounded-full border px-4 text-sm ${value === o.v ? 'border-crimson-700 bg-crimson-700 text-ivory-50' : 'border-gold-500/70 bg-white text-maroon-900'}`}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Copy button that shows "Copied" for a moment. */
export function CopyButton({ text, label, doneLabel, className = btnSmall, disabled }: { text: string; label: string; doneLabel: string; className?: string; disabled?: boolean }) {
  const [done, setDone] = useState<boolean | null>(null);
  return (
    <button
      type="button"
      className={className}
      disabled={disabled}
      onClick={async () => {
        setDone(await copyText(text));
        window.setTimeout(() => setDone(null), 1800);
      }}
    >
      {done === true ? doneLabel : done === false ? '⚠' : label}
    </button>
  );
}

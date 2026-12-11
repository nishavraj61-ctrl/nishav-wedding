import { useEffect, useState, type ReactNode } from 'react';
import { AlertCircle, CheckCircle2, ChevronDown, X, type LucideIcon } from 'lucide-react';

export const inputCls =
  'w-full min-h-12 rounded-xl border border-gold-500/60 bg-white px-4 py-3 text-base text-maroon-900 placeholder:text-maroon-900/35 focus:border-crimson-600 focus:outline-none focus:ring-2 focus:ring-gold-400/50';

export const btnPrimary =
  'inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-crimson-700 px-6 text-base font-semibold text-ivory-50 transition-colors hover:bg-maroon-800 disabled:cursor-not-allowed disabled:opacity-50';
export const btnGhost =
  'inline-flex min-h-12 items-center justify-center gap-2 rounded-full border border-gold-500 bg-white px-5 text-base text-maroon-900 transition-colors hover:bg-ivory-100 disabled:cursor-not-allowed disabled:opacity-50';
export const btnSmall =
  'inline-flex min-h-10 items-center justify-center gap-1.5 rounded-full border border-gold-500/70 bg-white px-4 text-sm text-maroon-900 transition-colors hover:bg-ivory-100 disabled:opacity-40';

interface SectionProps {
  title: string;
  hint?: string;
  icon: LucideIcon;
  defaultOpen?: boolean;
  children: ReactNode;
}

/** Collapsible card. Content stays mounted while closed so nothing typed is lost. */
export function Section({ title, hint, icon: Icon, defaultOpen = false, children }: SectionProps) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <section className="overflow-hidden rounded-2xl border border-gold-500/50 bg-ivory-50 shadow-sm">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex min-h-16 w-full items-center gap-3 px-4 py-3 text-left"
      >
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-crimson-700 text-gold-300">
          <Icon className="h-5 w-5" aria-hidden="true" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-lg font-semibold text-maroon-900">{title}</span>
          {hint && <span className="block text-sm text-maroon-900/60">{hint}</span>}
        </span>
        <ChevronDown className={`h-5 w-5 shrink-0 text-gold-600 transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
      </button>
      <div hidden={!open} className="space-y-5 border-t border-gold-500/30 px-4 pb-5 pt-5">
        {children}
      </div>
    </section>
  );
}

export function Label({ htmlFor, children, hint }: { htmlFor?: string; children: ReactNode; hint?: string }) {
  return (
    <div className="mb-1.5">
      <label htmlFor={htmlFor} className="block text-base font-medium text-maroon-900">
        {children}
      </label>
      {hint && <p className="text-sm text-maroon-900/55">{hint}</p>}
    </div>
  );
}

interface TextFieldProps {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  hint?: string;
  placeholder?: string;
  multiline?: boolean;
  rows?: number;
  maxLength?: number;
  type?: string;
  inputMode?: 'text' | 'tel' | 'url' | 'numeric' | 'email';
  /** id of a <datalist> that offers suggestions. */
  list?: string;
}

export function TextField({ id, label, value, onChange, hint, placeholder, multiline, rows = 4, maxLength, type = 'text', inputMode, list }: TextFieldProps) {
  return (
    <div>
      <Label htmlFor={id} hint={hint}>
        {label}
      </Label>
      {multiline ? (
        <textarea id={id} rows={rows} className={inputCls} value={value} placeholder={placeholder} maxLength={maxLength} onChange={(e) => onChange(e.target.value)} />
      ) : (
        <input id={id} type={type} inputMode={inputMode} list={list} className={inputCls} value={value} placeholder={placeholder} maxLength={maxLength} onChange={(e) => onChange(e.target.value)} />
      )}
    </div>
  );
}

interface BiFieldProps {
  id: string;
  label: string;
  ne: string;
  en: string;
  onNe: (v: string) => void;
  onEn: (v: string) => void;
  hint?: string;
  multiline?: boolean;
  rows?: number;
  nePlaceholder?: string;
  enPlaceholder?: string;
  neList?: string;
  enList?: string;
}

/** A Nepali + English pair of the same field. */
export function BiField({ id, label, ne, en, onNe, onEn, hint, multiline, rows, nePlaceholder, enPlaceholder, neList, enList }: BiFieldProps) {
  return (
    <fieldset className="space-y-3">
      <legend className="text-base font-semibold text-crimson-700">{label}</legend>
      {hint && <p className="-mt-1 text-sm text-maroon-900/55">{hint}</p>}
      <TextField id={`${id}-ne`} label="नेपाली" value={ne} onChange={onNe} multiline={multiline} rows={rows} placeholder={nePlaceholder} list={neList} />
      <TextField id={`${id}-en`} label="English" value={en} onChange={onEn} multiline={multiline} rows={rows} placeholder={enPlaceholder} list={enList} />
    </fieldset>
  );
}

export interface ToastState {
  kind: 'ok' | 'error';
  text: string;
  key: number;
}

export function Toast({ toast, onClose }: { toast: ToastState | null; onClose: () => void }) {
  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(onClose, toast.kind === 'ok' ? 3500 : 7000);
    return () => window.clearTimeout(id);
  }, [toast, onClose]);

  if (!toast) return null;
  const ok = toast.kind === 'ok';
  return (
    <div className="pointer-events-none fixed inset-x-0 top-[max(0.75rem,env(safe-area-inset-top))] z-[90] flex justify-center px-4">
      <div
        role={ok ? 'status' : 'alert'}
        className={`pointer-events-auto flex max-w-md items-start gap-3 rounded-2xl px-4 py-3 text-base shadow-xl ${ok ? 'bg-emerald-700 text-white' : 'bg-crimson-700 text-ivory-50'}`}
      >
        {ok ? <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" /> : <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />}
        <p className="whitespace-pre-line">{toast.text}</p>
        <button type="button" onClick={onClose} aria-label="Close" className="-mr-1 shrink-0 rounded-full p-1 hover:bg-white/15">
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

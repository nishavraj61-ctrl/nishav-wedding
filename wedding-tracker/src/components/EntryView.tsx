import { useLiveQuery } from 'dexie-react-hooks';
import { ChevronRight, ScrollText, Settings2 } from 'lucide-react';
import { db } from '../lib/db';
import { useApp } from '../lib/app';
import { useLang } from '../lib/i18n';
import { budgetSummary } from '../lib/money';
import { rs, todayStr, toExpense, toInviteState, useBudget, useRecords } from '../lib/records';
import { summarize } from '../lib/stats';
import type { Dash } from './TopBar';

/** Main entry: exactly two dashboards. */
export default function EntryView({ go, settings }: { go: (d: Dash) => void; settings: () => void }) {
  const app = useApp();
  const { t } = useLang();
  const data = useLiveQuery(async () => ({ guests: await db.guests.toArray(), rsvps: await db.rsvps.toArray(), att: await db.attendance.toArray(), opens: await db.opens.toArray() }), []);
  const states = useRecords('invitationStatus', toInviteState);
  const expenses = useRecords('expenses', toExpense);
  const budget = useBudget();
  if (!data || !states || !expenses || !budget) return null;
  const s = summarize(data.guests, data.rsvps, data.att, null);
  const sent = states.filter((x) => x.status === 'sent').length;
  const opened = data.opens.filter((o) => o.count > 0).length;
  const b = budgetSummary(budget.total, expenses, todayStr());
  return (
    <main className="mx-auto max-w-2xl space-y-4 px-4 pb-10 pt-5">
      <div className="flex items-center gap-3">
        <img src={`${import.meta.env.BASE_URL}icon-192.png`} alt="" className="h-14 w-14 rounded-2xl shadow-md ring-1 ring-gold-500/60" />
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold leading-tight text-crimson-700">Wedding</h1>
          <p className="text-sm text-maroon-900/70">{t('आफ्नो विवाहको नियन्त्रण कक्ष')}</p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <button type="button" onClick={() => go('invite')} className="flex min-h-52 flex-col justify-between rounded-3xl bg-gradient-to-br from-crimson-700 to-maroon-900 p-4 text-left text-ivory-50 shadow-lg ring-2 ring-gold-500 transition active:scale-[0.97]">
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white/15"><ScrollText className="h-8 w-8 text-gold-300" aria-hidden="true" /></span>
          <span>
            <span className="block text-lg font-semibold leading-tight text-gold-300">{t('Wedding Invitation')}</span>
            <span className="mt-1 block text-xs opacity-85">{t('निमन्त्रणा र RSVP')}</span>
          </span>
          <span className="flex items-center justify-between rounded-xl bg-black/25 px-3 py-2 text-sm font-semibold text-gold-300">{t('खोल्नुहोस्')}<ChevronRight className="h-5 w-5" aria-hidden="true" /></span>
        </button>

        <button type="button" onClick={() => go('manage')} className="flex min-h-52 flex-col justify-between rounded-3xl border-2 border-crimson-700 bg-gradient-to-br from-ivory-50 to-gold-400/50 p-4 text-left text-maroon-900 shadow-lg transition active:scale-[0.97]">
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-crimson-700/10"><Settings2 className="h-8 w-8 text-crimson-700" aria-hidden="true" /></span>
          <span>
            <span className="block text-lg font-semibold leading-tight text-crimson-700">{t('Wedding Management')}</span>
            <span className="mt-1 block text-xs text-maroon-900/75">{t('पाहुना, खर्च, टिम')}</span>
          </span>
          <span className="flex items-center justify-between rounded-xl bg-crimson-700 px-3 py-2 text-sm font-semibold text-ivory-50">{t('खोल्नुहोस्')}<ChevronRight className="h-5 w-5" aria-hidden="true" /></span>
        </button>
      </div>

      <section className="rounded-2xl border border-gold-500/50 bg-white p-3">
        <h2 className="mb-2 text-sm font-semibold text-crimson-700">{t('निमन्त्रणा')}</h2>
        <div className="grid grid-cols-4 gap-2 text-maroon-900">
          {[[t('निमन्त्रणा'), s.invitations], [t('पठाइयो'), sent], [t('खोले'), app.cloudMode ? opened : '—'], [t('जवाफ'), s.yes + s.declined]].map(([label, v]) => (
            <div key={String(label)} className="rounded-lg bg-ivory-100 px-1 py-2 text-center"><p className="text-lg font-semibold">{v}</p><p className="text-[11px] text-maroon-900/70">{label}</p></div>
          ))}
        </div>
        <h2 className="mb-2 mt-3 text-sm font-semibold text-crimson-700">{t('खर्च')}</h2>
        <div className="grid grid-cols-3 gap-2 text-maroon-900">
          {[[t('अपेक्षित जना'), s.expectedPeople], [t('खर्च'), rs(b.spent)], [t('तिर्न बाँकी'), rs(b.pending)]].map(([label, v]) => (
            <div key={String(label)} className="rounded-lg bg-ivory-100 px-1 py-2 text-center"><p className="text-base font-semibold">{v}</p><p className="text-[11px] text-maroon-900/70">{label}</p></div>
          ))}
        </div>
      </section>

      <div className="flex items-center justify-center gap-3 text-sm text-maroon-900/65">
        <button type="button" onClick={settings} className="min-h-11 rounded-full border border-gold-500/60 px-4 underline-offset-2">{t('Sync र सेटिङ')}{app.conflicts > 0 ? ` · ${app.conflicts}` : app.pending > 0 ? ` · ${app.pending}` : ''}</button>
      </div>
    </main>
  );
}

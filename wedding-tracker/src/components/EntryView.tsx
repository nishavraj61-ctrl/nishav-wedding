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
  const mini = (label: string, v: string | number) => (
    <div className="rounded-lg bg-white/10 px-2 py-2 text-center"><p className="text-lg font-semibold">{v}</p><p className="text-[11px] opacity-80">{label}</p></div>
  );
  return (
    <main className="mx-auto max-w-2xl space-y-4 px-4 pb-10 pt-6">
      <div className="text-center">
        <h1 className="text-3xl font-semibold text-crimson-700">{t('विवाह Tracker')}</h1>
        <p className="mt-1 text-maroon-900/70">{t('आफ्नो विवाहको नियन्त्रण कक्ष')}</p>
      </div>

      <button type="button" onClick={() => go('invite')} className="block w-full overflow-hidden rounded-3xl border-2 border-gold-500 bg-gradient-to-br from-crimson-700 to-maroon-900 p-5 text-left text-ivory-50 shadow-lg">
        <span className="flex items-center gap-3">
          <ScrollText className="h-9 w-9 text-gold-300" aria-hidden="true" />
          <span className="min-w-0 flex-1"><span className="block text-xl font-semibold text-gold-300">{t('Wedding Invitation')}</span><span className="block text-sm opacity-85">{t('डिजाइन, preview, व्यक्तिगत निमन्त्रणा, RSVP')}</span></span>
          <ChevronRight className="h-6 w-6 text-gold-300" aria-hidden="true" />
        </span>
        <span className="mt-4 grid grid-cols-4 gap-2">
          {mini(t('निमन्त्रणा'), s.invitations)}
          {mini(t('पठाइयो'), sent)}
          {mini(t('खोले'), app.cloudMode ? opened : '—')}
          {mini(t('जवाफ'), s.yes + s.declined)}
        </span>
      </button>

      <button type="button" onClick={() => go('manage')} className="block w-full overflow-hidden rounded-3xl border-2 border-crimson-700/40 bg-gradient-to-br from-ivory-50 to-gold-400/40 p-5 text-left shadow-lg">
        <span className="flex items-center gap-3">
          <Settings2 className="h-9 w-9 text-crimson-700" aria-hidden="true" />
          <span className="min-w-0 flex-1"><span className="block text-xl font-semibold text-crimson-700">{t('Wedding Management')}</span><span className="block text-sm text-maroon-900/75">{t('पाहुना, खर्च, vendor, कार्यक्रम, टिम')}</span></span>
          <ChevronRight className="h-6 w-6 text-crimson-700" aria-hidden="true" />
        </span>
        <span className="mt-4 grid grid-cols-3 gap-2 text-maroon-900">
          <span className="rounded-lg bg-white/80 px-2 py-2 text-center"><span className="block text-lg font-semibold">{s.expectedPeople}</span><span className="block text-[11px] text-maroon-900/70">{t('अपेक्षित जना')}</span></span>
          <span className="rounded-lg bg-white/80 px-2 py-2 text-center"><span className="block text-lg font-semibold">{rs(b.spent)}</span><span className="block text-[11px] text-maroon-900/70">{t('खर्च')}</span></span>
          <span className="rounded-lg bg-white/80 px-2 py-2 text-center"><span className="block text-lg font-semibold">{rs(b.pending)}</span><span className="block text-[11px] text-maroon-900/70">{t('तिर्न बाँकी')}</span></span>
        </span>
      </button>

      <div className="flex items-center justify-center gap-3 text-sm text-maroon-900/65">
        <button type="button" onClick={settings} className="min-h-11 rounded-full border border-gold-500/60 px-4 underline-offset-2">{t('Sync र सेटिङ')}{app.conflicts > 0 ? ` · ${app.conflicts}` : app.pending > 0 ? ` · ${app.pending}` : ''}</button>
      </div>
    </main>
  );
}

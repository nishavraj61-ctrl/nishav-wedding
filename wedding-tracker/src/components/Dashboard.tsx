import type { ListKind } from './GuestStatusList';
import { useLiveQuery } from 'dexie-react-hooks';
import { BarChart3, CalendarDays, ClipboardCheck, ShoppingBag, Store, Users, UsersRound, Utensils, Wallet, type LucideIcon } from 'lucide-react';
import { db } from '../lib/db';
import { byGroup, summarize } from '../lib/stats';
import { budgetSummary, preparationProgress } from '../lib/money';
import { bucketName, rs, todayStr, toEvent, toExpense, toShop, toVendor, useBudget, useRecords } from '../lib/records';
import { useLang } from '../lib/i18n';
import type { GoManage } from '../lib/nav';
import { buildReminders, daysBetween, upcomingEvents } from '../lib/reminders';
import { toInviteState, toMember, toTeamTask } from '../lib/records';
import { Card, Header, Stat } from './ui';

const FEATURES: { label: string; icon: LucideIcon; tab: 'guests' | 'team' | 'money' | 'more'; sub?: 'events' | 'vendors' | 'shop' | 'food' | 'attend' | 'reports' }[] = [
  { label: 'पाहुना', icon: Users, tab: 'guests' },
  { label: 'खर्च', icon: Wallet, tab: 'money' },
  { label: 'टिम', icon: UsersRound, tab: 'team' },
  { label: 'कार्यक्रम', icon: CalendarDays, tab: 'more', sub: 'events' },
  { label: 'Vendor र Booking', icon: Store, tab: 'more', sub: 'vendors' },
  { label: 'सपिङ, उपहार र काम', icon: ShoppingBag, tab: 'more', sub: 'shop' },
  { label: 'खानाको हिसाब', icon: Utensils, tab: 'more', sub: 'food' },
  { label: 'उपस्थिति (विवाहको दिन)', icon: ClipboardCheck, tab: 'more', sub: 'attend' },
  { label: 'रिपोर्ट', icon: BarChart3, tab: 'more', sub: 'reports' },
];

export default function Dashboard({ go, goInvite }: { go: GoManage; goInvite: (l: ListKind) => void }) {
  const { t } = useLang();
  const data = useLiveQuery(async () => {
    const [guests, rsvps, attendance, opens] = await Promise.all([db.guests.toArray(), db.rsvps.toArray(), db.attendance.toArray(), db.opens.toArray()]);
    return { guests, rsvps, attendance, opens };
  }, []);
  const budget = useBudget();
  const expenses = useRecords('expenses', toExpense);
  const vendors = useRecords('vendors', toVendor);
  const events = useRecords('weddingEvents', toEvent);
  const shop = useRecords('shopping', toShop);
  const teamTasks = useRecords('teamTasks', toTeamTask);
  const members = useRecords('team', toMember);
  const inviteStates = useRecords('invitationStatus', toInviteState);
  if (!data || !teamTasks || !members || !inviteStates || !budget || !expenses || !vendors || !events || !shop) return null;
  const opens = data.opens.length > 0 ? Object.fromEntries(data.opens.map((o) => [o.token, o.count])) : null;
  const s = summarize(data.guests, data.rsvps, data.attendance, opens);
  const groups = byGroup(data.guests, data.rsvps, data.attendance);
  const answered = s.yes + s.declined;
  const bs = budgetSummary(budget.total, expenses, todayStr());
  const prog = preparationProgress({ guestsAnswered: s.yes + s.declined, guests: s.invitations, expenses, shop, events, vendors });
  const today = todayStr();
  const stBy = new Map(inviteStates.map((x) => [x.guestId, x.status]));
  const unsent = data.guests.filter((g) => (stBy.get(g.id) ?? 'not_sent') === 'not_sent').length;
  const reminders = buildReminders({ today, expenses, shop, events, teamTasks: teamTasks.filter((x) => members.some((m) => m.id === x.memberId)), unsentInvites: unsent, pendingRsvp: s.pending });
  const next = upcomingEvents(events, today);
  const pct = s.invitations ? Math.round((answered / s.invitations) * 100) : 0;

  return (
    <>
      <Header title={t('Main Overview')} sub={t('विवाह तयारीको सारांश')} />
      <main className="mx-auto max-w-2xl space-y-4 px-4 pt-4">
        <section aria-label={t('सबै सुविधा')}>
          <h2 className="mb-2 text-sm font-semibold text-crimson-700">{t('सबै सुविधा')}</h2>
          <div className="grid grid-cols-3 gap-2">
            {FEATURES.map((f) => {
              const Icon = f.icon;
              return (
                <button key={f.label} type="button" onClick={() => go(f.tab, f.sub ?? null)} className="flex min-h-24 flex-col items-center justify-center gap-1.5 rounded-2xl border border-gold-500/60 bg-white px-1 py-2 text-center shadow-sm transition active:scale-[0.97]">
                  <span className="flex h-11 w-11 items-center justify-center rounded-full bg-crimson-700/10"><Icon className="h-6 w-6 text-crimson-700" aria-hidden="true" /></span>
                  <span className="text-[12px] font-medium leading-tight text-maroon-900">{t(f.label)}</span>
                </button>
              );
            })}
          </div>
        </section>
        <Card title={t('निमन्त्रणा')}>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <Stat label={t('जम्मा निमन्त्रणा')} value={s.invitations} sub={t('{n} जनासम्म', { n: s.capacity })} />
            <button type="button" onClick={() => goInvite('notOpened')} className="rounded-xl text-left transition active:scale-[0.97]" aria-label={t('Link नखोलेका')}><Stat label={t('link खोलेका')} value={s.opened === null ? '—' : s.opened} sub={s.opened === null ? t('Firebase पछि') : t('{n} ले खोलेनन्', { n: s.invitations - s.opened })} /></button>
            <Stat label={t('आउँछन्')} value={s.yes} />
            <Stat label={t('आउँदैनन्')} value={s.declined} />
          </div>
          <div className="mt-3">
            <div className="h-3 overflow-hidden rounded-full bg-ivory-200" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
              <div className="h-full bg-crimson-700" style={{ width: `${pct}%` }} />
            </div>
            <p className="mt-1 text-sm text-maroon-900/70">{t('{a} / {b} ले जवाफ दिए · {c} बाँकी', { a: answered, b: s.invitations, c: s.pending })}</p>
          </div>
        </Card>

        <Card title={t('उपस्थिति')}>
          <div className="grid grid-cols-2 gap-2">
            <Stat label={t('अपेक्षित जना (RSVP)')} value={s.expectedPeople} />
            <Stat label={t('वास्तविक जना (विवाहको दिन)')} value={s.actualPeople} sub={t('{n} निमन्त्रणा दर्ता', { n: s.attendanceRecorded })} />
          </div>
          <p className="mt-2 text-sm text-maroon-900/60">{t('अपेक्षित र वास्तविक दुवै अलग-अलग सुरक्षित रहन्छन्।')}</p>
        </Card>

        <Card title={t('समूह अनुसार')}>
          {groups.length === 0 ? (
            <p className="text-maroon-900/65">{t('अहिले कोही छैन।')}</p>
          ) : (
            <table className="w-full text-left text-sm">
              <thead className="text-maroon-900/60">
                <tr><th className="py-1">{t('समूह')}</th><th>{t('निमन्त्रणा')}</th><th>{t('अपेक्षित')}</th><th>{t('वास्तविक')}</th></tr>
              </thead>
              <tbody>
                {groups.map((g) => (
                  <tr key={g.group} className="border-t border-gold-500/20">
                    <td className="py-2 pr-2">{bucketName(g.group)}</td><td>{g.invitations}</td><td>{g.expected}</td><td>{g.actual}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>

        <Card title={t('बजेट')}>
          <div className="grid grid-cols-2 gap-2">
            <Stat label={t('कुल बजेट')} value={rs(bs.total)} />
            <Stat label={t('खर्च')} value={rs(bs.spent)} sub={t('तिरेको {amount}', { amount: rs(bs.paid) })} />
            <Stat label={bs.overBudget ? t('बजेट नाघ्यो') : t('बजेटमा बाँकी')} value={rs(Math.abs(bs.leftInBudget))} />
            <Stat label={t('तिर्न बाँकी')} value={rs(bs.pending)} sub={bs.overdue.length ? t('{n} म्याद नाघेको', { n: bs.overdue.length }) : undefined} />
          </div>
        </Card>

        <Card title={t('तयारीको प्रगति')}>
          {prog.overallPct === null ? (
            <p className="text-maroon-900/65">{t('खर्च, सामान र कार्यक्रम थपेपछि प्रगति देखिन्छ।')}</p>
          ) : (
            <p className="text-3xl font-semibold text-crimson-700">{prog.overallPct}%</p>
          )}
        </Card>

        <Card title={t('आगामी कार्यक्रम')}>
          {next.length === 0 ? <p className="text-maroon-900/65">{t('मिति भएको कार्यक्रम छैन। "कार्यक्रम" मा थप्नुहोस्।')}</p> : (
            <ul className="space-y-2">
              {next.map((e) => (
                <li key={e.id} className="flex items-center justify-between gap-2">
                  <span className="min-w-0"><span className="block truncate font-medium">{e.title}</span><span className="block truncate text-sm text-maroon-900/60">{[e.date, e.time, e.venue].filter(Boolean).join(' · ')}</span></span>
                  <span className="shrink-0 rounded-full bg-gold-400/40 px-3 py-1 text-sm">{daysBetween(today, e.date) === 0 ? t('आज') : t('{n} दिन', { n: daysBetween(today, e.date) })}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card title={t('महत्त्वपूर्ण सम्झना')}>
          {reminders.length === 0 ? <p className="text-maroon-900/65">{t('अहिले कुनै सम्झना छैन।')}</p> : (
            <ul className="space-y-2">
              {reminders.slice(0, 8).map((r, i) => (
                <li key={i} className={`rounded-lg px-3 py-2 text-sm ${r.level === 'late' ? 'bg-crimson-600/10 text-crimson-700' : r.level === 'soon' ? 'bg-gold-400/30' : 'bg-ivory-100'}`}>{t(r.key, r.vars)}</li>
              ))}
            </ul>
          )}
        </Card>

        <Card title={t('छिटो पहुँच')}>
          <div className="grid grid-cols-2 gap-2">
            {([['team', null, 'Management Team'], ['guests', null, t('पाहुना')], ['money', null, t('खर्च')], ['more', 'vendors', t('Vendor र Booking')], ['more', 'events', t('कार्यक्रम')], ['more', 'shop', t('सपिङ, उपहार र काम')], ['more', 'food', t('खानाको हिसाब')], ['more', 'reports', t('रिपोर्ट')]] as const).map(([tab, sub, label]) => (
              <button key={label} type="button" onClick={() => go(tab, sub)} className="min-h-12 rounded-xl border border-gold-500/60 bg-ivory-50 px-2 text-sm font-medium text-maroon-900 hover:bg-ivory-100">{t(label)}</button>
            ))}
          </div>
        </Card>
      </main>
    </>
  );
}

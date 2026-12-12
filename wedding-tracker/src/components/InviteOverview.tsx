import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../lib/db';
import { useLang } from '../lib/i18n';
import { INVITE_STATUSES, toInviteState, useRecords } from '../lib/records';
import { summarize } from '../lib/stats';
import { useApp } from '../lib/app';
import GuestStatusList, { type ListKind } from './GuestStatusList';
import { Card, Header, Segmented, Stat } from './ui';

const STATUS_LABEL = { not_sent: 'पठाइएको छैन', ready: 'तयार', sent: 'पठाइयो', pending: 'पर्खँदै' } as const;
type Filter = 'all' | 'yes' | 'no' | 'wait';

function Bar({ label, n, total }: { label: string; n: number; total: number }) {
  const pct = total ? Math.round((n / total) * 100) : 0;
  return (
    <li>
      <div className="flex justify-between text-sm"><span>{label}</span><span>{n} / {total} ({pct}%)</span></div>
      <div className="h-2.5 overflow-hidden rounded-full bg-ivory-200"><div className="h-full bg-crimson-700" style={{ width: `${pct}%` }} /></div>
    </li>
  );
}

/** Invitation analytics, sending status and RSVP list. */
export default function InviteOverview({ list, setList }: { list: ListKind | null; setList: (l: ListKind | null) => void }) {
  const { t } = useLang();
  const app = useApp();
  const data = useLiveQuery(async () => ({ guests: await db.guests.orderBy('createdAt').toArray(), rsvps: await db.rsvps.toArray(), opens: await db.opens.toArray(), att: await db.attendance.toArray() }), []);
  const states = useRecords('invitationStatus', toInviteState);
  const [filter, setFilter] = useState<Filter>('all');
  if (!data || !states) return null;
  if (list) return <GuestStatusList kind={list} onBack={() => setList(null)} />;
  const { guests, rsvps, opens, att } = data;

  const openBy = new Map(opens.map((o) => [o.token, o.count]));
  const rBy = new Map(rsvps.map((r) => [r.token, r]));
  const stBy = new Map(states.map((s) => [s.guestId, s.status]));
  const stat = (id: string) => stBy.get(id) ?? 'not_sent';
  const sum = summarize(guests, rsvps, att, opens.length ? Object.fromEntries(openBy) : null);

  const total = guests.length;
  const counts = Object.fromEntries(INVITE_STATUSES.map((s) => [s, guests.filter((g) => stat(g.id) === s).length])) as Record<(typeof INVITE_STATUSES)[number], number>;
  const uniqueOpened = guests.filter((g) => (openBy.get(g.token) ?? 0) > 0).length;
  const totalOpens = guests.reduce((n, g) => n + (openBy.get(g.token) ?? 0), 0);
  const answered = sum.yes + sum.declined;
  const openedNoReply = guests.filter((g) => (openBy.get(g.token) ?? 0) > 0 && !rBy.has(g.token));
  const sentNotOpened = guests.filter((g) => stat(g.id) === 'sent' && !(openBy.get(g.token) ?? 0));

  const rows = guests.filter((g) => {
    const r = rBy.get(g.token);
    return filter === 'all' || (filter === 'yes' && r?.status === 'yes') || (filter === 'no' && r?.status === 'no') || (filter === 'wait' && !r);
  });

  return (
    <>
      <Header title={t('Invitation Overview')} sub={t('पठाएको, खोलेको र जवाफको अवस्था')} />
      <main className="mx-auto max-w-2xl space-y-4 px-4 pt-4">
        <div className="grid grid-cols-2 gap-3">
          <button type="button" onClick={() => setList('notSent')} className="rounded-2xl border-2 border-crimson-700/50 bg-white p-3 text-center shadow-sm transition active:scale-[0.97]" data-testid="card-not-sent">
            <span className="block text-3xl font-semibold text-crimson-700">{total - counts.sent}</span>
            <span className="block text-sm font-medium">{t('पठाइयो चिन्ह नलागेका')}</span>
            <span className="block text-xs text-maroon-900/60">Not Sent · {t('सूची हेर्नुहोस्')} ›</span>
          </button>
          {opens.length > 0 || app.cloudMode ? (
            <button type="button" onClick={() => setList('notOpened')} className="rounded-2xl border-2 border-gold-500 bg-white p-3 text-center shadow-sm transition active:scale-[0.97]" data-testid="card-not-opened">
              <span className="block text-3xl font-semibold text-maroon-900">{total - uniqueOpened}</span>
              <span className="block text-sm font-medium">{t('Link नखोलेका')}</span>
              <span className="block text-xs text-maroon-900/60">Not Opened · {t('सूची हेर्नुहोस्')} ›</span>
            </button>
          ) : (
            <div className="rounded-2xl border border-gold-500/40 bg-ivory-100 p-3 text-center text-sm text-maroon-900/65">{t('Link खोलेको गन्ती Firebase जोडेपछि मात्र आउँछ।')}</div>
          )}
        </div>

        <Card title={t('पठाउने स्थिति')}>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {INVITE_STATUSES.map((s) => <button key={s} type="button" onClick={() => setList(s)} aria-label={`${t(STATUS_LABEL[s])}: ${counts[s]}`} className="rounded-xl text-left transition active:scale-[0.97]"><Stat label={t(STATUS_LABEL[s])} value={counts[s]} /></button>)}
          </div>
          <p className="mt-2 text-sm text-maroon-900/60">{t('स्थिति तपाईंले आफैँ राख्नुहुन्छ। WhatsApp खोल्नु = पठाइयो भन्ने होइन।')}</p>
        </Card>

        <Card title={t('Invitation Analytics')}>
          {opens.length === 0 && !app.cloudMode ? (
            <p className="text-maroon-900/65">{t('Link खोलेको गन्ती Firebase जोडेपछि मात्र आउँछ।')}</p>
          ) : (
            <div className="grid grid-cols-3 gap-2">
              <Stat label={t('जम्मा खोलिएको (views)')} value={totalOpens} />
              <Stat label={t('फरक पाहुना (unique)')} value={uniqueOpened} />
              <button type="button" onClick={() => setList('notOpened')} className="rounded-xl text-left"><Stat label={t('नखोलेका')} value={total - uniqueOpened} /></button>
            </div>
          )}
          <ul className="mt-3 space-y-3">
            <Bar label={t('पठाइयो')} n={counts.sent} total={total} />
            <Bar label={t('link खोल्यो')} n={uniqueOpened} total={total} />
            <Bar label={t('जवाफ दियो')} n={answered} total={total} />
            <Bar label={t('आउँछन्')} n={sum.yes} total={total} />
          </ul>
          <p className="mt-3 text-sm text-maroon-900/60">{t('एउटै फोन/ब्राउजरमा एक पटक खोल्दा एक view गनिन्छ। सामान्य (नाम नभएको) पेजको visit गनिँदैन।')}</p>
          {openedNoReply.length > 0 && <p className="mt-2 text-sm"><b>{t('खोले तर जवाफ नदिएका')}:</b> {openedNoReply.map((g) => g.nameNe || g.nameEn).join(', ')}</p>}
          {sentNotOpened.length > 0 && <p className="mt-2 text-sm"><b>{t('"पठाइयो" भनेको तर नखोलेका')}:</b> {sentNotOpened.map((g) => g.nameNe || g.nameEn).join(', ')}</p>}
        </Card>

        <Card title={t('RSVP')}>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <Stat label={t('आउँछन्')} value={sum.yes} sub={t('{n} जना', { n: sum.expectedPeople })} />
            <Stat label={t('आउँदैनन्')} value={sum.declined} />
            <Stat label={t('जवाफ बाँकी')} value={sum.pending} />
            <Stat label={t('जम्मा निमन्त्रणा')} value={total} />
          </div>
          <div className="mt-3"><Segmented label={t('फिल्टर')} value={filter} onChange={setFilter} options={[{ v: 'all', label: t('सबै') }, { v: 'yes', label: t('आउँछन्') }, { v: 'no', label: t('आउँदैनन्') }, { v: 'wait', label: t('जवाफ बाँकी') }]} /></div>
          {rows.length === 0 ? <p className="mt-3 text-maroon-900/65">{t('अहिले कोही छैन।')}</p> : (
            <ul className="mt-3 divide-y divide-gold-500/20">
              {rows.map((g) => {
                const r = rBy.get(g.token);
                return (
                  <li key={g.id} className="py-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="min-w-0 truncate font-medium">{g.nameNe || g.nameEn}</span>
                      <span className={`shrink-0 text-sm ${r?.status === 'yes' ? 'text-green-700' : r?.status === 'no' ? 'text-crimson-700' : 'text-maroon-900/55'}`}>
                        {r ? (r.status === 'yes' ? t('आउँछन् · {n}/{max}', { n: Math.min(r.attendees, g.maxAttendees), max: g.maxAttendees }) : t('आउँदैनन्')) : t('जवाफ बाँकी')}
                      </span>
                    </div>
                    {r?.message && <p className="mt-0.5 text-sm text-maroon-900/65">“{r.message}”</p>}
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      </main>
    </>
  );
}

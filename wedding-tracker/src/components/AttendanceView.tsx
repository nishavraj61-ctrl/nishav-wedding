import { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Minus, Plus, Search } from 'lucide-react';
import { db } from '../lib/db';
import { useApp } from '../lib/app';
import { btnSmall, Header, inputCls } from './ui';
import { tr as t } from '../lib/i18n';

/** Wedding-day check-in. The actual count is stored apart from the RSVP, so both numbers are always kept. */
export default function AttendanceView() {
  const { setActual } = useApp();
  const data = useLiveQuery(async () => ({ guests: await db.guests.orderBy('createdAt').toArray(), rsvps: await db.rsvps.toArray(), att: await db.attendance.toArray() }), []);
  const [q, setQ] = useState('');
  const rsvpBy = useMemo(() => new Map((data?.rsvps ?? []).map((r) => [r.token, r])), [data]);
  const attBy = useMemo(() => new Map((data?.att ?? []).map((a) => [a.guestId, a])), [data]);
  if (!data) return null;
  const total = data.att.reduce((s, a) => s + a.actual, 0);
  const needle = q.trim().toLowerCase();
  const list = data.guests.filter((g) => !needle || [g.nameNe, g.nameEn, g.salutationNe, g.group].some((s) => s.toLowerCase().includes(needle)));

  return (
    <>
      <Header title={t('उपस्थिति')} sub={t('विवाहको दिन आएका: {n} जना', { n: total })} />
      <main className="mx-auto max-w-2xl space-y-3 px-4 pt-4">
        <div className="relative">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-maroon-900/40" aria-hidden="true" />
          <input type="search" className={`${inputCls} pl-12`} placeholder={t('नाम खोज्नुहोस्')} value={q} onChange={(e) => setQ(e.target.value)} aria-label={t('खोज्नुहोस्')} />
        </div>
        {list.length === 0 && <p className="rounded-xl bg-white px-4 py-6 text-center text-maroon-900/65">{t('कोही भेटिएन।')}</p>}
        <ul className="space-y-2">
          {list.map((g) => {
            const r = rsvpBy.get(g.token);
            const expected = r?.status === 'yes' ? Math.min(r.attendees, g.maxAttendees) : 0;
            const a = attBy.get(g.id);
            const actual = a?.actual ?? 0;
            return (
              <li key={g.id} className="rounded-2xl border border-gold-500/50 bg-white p-3">
                <p className="truncate font-semibold">{g.salutationNe || g.nameNe || g.nameEn}</p>
                <p className="text-sm text-maroon-900/60">
                  {g.group && `${g.group} · `}{t('अपेक्षित {n} · सीमा {max}', { n: expected, max: g.maxAttendees })}
                  {a ? '' : t(' · दर्ता भएको छैन')}
                </p>
                <div className="mt-2 flex items-center gap-2">
                  <button type="button" className={`${btnSmall} !min-h-12 !w-12`} disabled={actual <= 0} onClick={() => void setActual(g.id, actual - 1)} aria-label={t('घटाउनुहोस्')}>
                    <Minus className="h-5 w-5" aria-hidden="true" />
                  </button>
                  <span className="w-12 text-center text-2xl font-semibold tabular-nums" aria-label={t('आएका जना')}>{actual}</span>
                  <button type="button" className={`${btnSmall} !min-h-12 !w-12`} onClick={() => void setActual(g.id, actual + 1)} aria-label={t('बढाउनुहोस्')}>
                    <Plus className="h-5 w-5" aria-hidden="true" />
                  </button>
                  {expected > 0 && actual !== expected && (
                    <button type="button" className={`${btnSmall} ml-auto`} onClick={() => void setActual(g.id, expected)}>
                      {t('अपेक्षित अनुसार ({n})', { n: expected })}
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      </main>
    </>
  );
}

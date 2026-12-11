import { useLiveQuery } from 'dexie-react-hooks';
import { FileDown } from 'lucide-react';
import { db } from '../lib/db';
import { downloadBlob, toCsvBlob } from '../lib/csv';
import { budgetSummary, byCategory, paidOf, preparationProgress, remainingOf, vendorTotals } from '../lib/money';
import { bucketName, INVITE_STATUSES, rs, toInviteState, toMember, toTeamTask, TEAM_CATEGORIES, todayStr, toEvent, toExpense, toShop, toVendor, useBudget, useRecords, VENDOR_STATUS } from '../lib/records';
import { byGroup, summarize } from '../lib/stats';
import { btnGhost, Card, Header } from './ui';
import { tr as t } from '../lib/i18n';

type Row = (string | number)[];

function Report({ title, note, head, rows, file }: { title: string; note?: string; head: string[]; rows: Row[]; file: string }) {
  return (
    <Card title={title}>
      {note && <p className="mb-2 text-sm text-maroon-900/70">{note}</p>}
      <p className="mb-2 text-sm text-maroon-900/60">{t('{n} लाइन', { n: rows.length })}</p>
      <button type="button" className={`${btnGhost} w-full`} disabled={rows.length === 0} onClick={() => downloadBlob(toCsvBlob([head, ...rows]), `${file}.csv`)}>
        <FileDown className="h-5 w-5" aria-hidden="true" />
        {t('CSV डाउनलोड')}
      </button>
    </Card>
  );
}

export default function ReportsView() {
  const core = useLiveQuery(async () => ({ guests: await db.guests.orderBy('createdAt').toArray(), rsvps: await db.rsvps.toArray(), att: await db.attendance.toArray(), opens: await db.opens.toArray() }), []);
  const budget = useBudget();
  const expenses = useRecords('expenses', toExpense);
  const vendors = useRecords('vendors', toVendor);
  const events = useRecords('weddingEvents', toEvent);
  const shop = useRecords('shopping', toShop);
  const team = useRecords('team', toMember);
  const teamTasks = useRecords('teamTasks', toTeamTask);
  const inv = useRecords('invitationStatus', toInviteState);
  if (!team || !teamTasks || !inv || !core || !budget || !expenses || !vendors || !events || !shop) return null;

  const today = todayStr();
  const opens = core.opens.length ? Object.fromEntries(core.opens.map((o) => [o.token, o.count])) : null;
  const sum = summarize(core.guests, core.rsvps, core.att, opens);
  const bs = budgetSummary(budget.total, expenses, today);
  const prog = preparationProgress({ guestsAnswered: sum.yes + sum.declined, guests: sum.invitations, expenses, shop, events, vendors });
  const rBy = new Map(core.rsvps.map((r) => [r.token, r]));
  const aBy = new Map(core.att.map((a) => [a.guestId, a]));
  const vName = (id: string) => vendors.find((v) => v.id === id)?.name ?? '';

  const guestRows: Row[] = core.guests.map((g) => {
    const r = rBy.get(g.token);
    return [g.nameNe || g.nameEn, g.group, g.maxAttendees, r ? (r.status === 'yes' ? t('आउँछन्') : t('आउँदैनन्')) : t('जवाफ बाँकी'), r?.status === 'yes' ? Math.min(r.attendees, g.maxAttendees) : 0, aBy.get(g.id)?.actual ?? ''];
  });
  const invBy = new Map(inv.map((x) => [x.guestId, x]));
  const STATUS = { not_sent: 'पठाइएको छैन', ready: 'तयार', sent: 'पठाइयो', pending: 'पर्खँदै' } as const;
  const invRows: Row[] = core.guests.map((g) => { const x = invBy.get(g.id); const r = rBy.get(g.token); return [g.nameNe || g.nameEn, g.group, g.phone, t(STATUS[x?.status ?? 'not_sent']), x?.shareCount ?? 0, x?.lastSharedAt ?? '', opens?.[g.token] ?? 0, r ? (r.status === 'yes' ? t('आउँछन्') : t('आउँदैनन्')) : t('जवाफ बाँकी')]; });
  void INVITE_STATUSES;
  const CAT = { family: 'परिवार', relatives: 'नातेदार', friends: 'साथीभाइ', hall: 'हल / स्थल', catering: 'खाना / क्याटरिङ', decoration: 'सजावट', photo: 'फोटो / भिडियो', transport: 'यातायात', reception: 'स्वागत / अतिथि', other: 'अन्य' } as const;
  void TEAM_CATEGORIES;
  const teamRows: Row[] = team.map((m) => { const ts = teamTasks.filter((x) => x.memberId === m.id); return [m.name, t(CAT[m.category]), m.phone, m.responsibility, ts.length, ts.filter((x) => x.done).length, ts.filter((x) => !x.done && x.due && x.due < today).length, m.notes]; });
  const groupRows: Row[] = byGroup(core.guests, core.rsvps, core.att).map((g) => [bucketName(g.group), g.invitations, g.expected, g.actual]);
  const catRows: Row[] = byCategory(expenses, budget.categories).map((c) => [bucketName(c.name), c.limit, c.spent, c.paid, c.spent - c.paid]);
  const expRows: Row[] = expenses.map((e) => [e.title, e.category, vName(e.vendorId), e.amount, paidOf(e), remainingOf(e), e.dueDate]);
  const venRows: Row[] = vendors.map((v) => { const vt = vendorTotals(expenses, v.id); return [v.name, v.service, t(VENDOR_STATUS[v.status]), v.phone, vt.total, vt.paid, vt.remaining, vt.nextDue]; });
  const progRows: Row[] = prog.parts.map((p) => [t(p.label), p.done, p.total, Math.round((p.done / p.total) * 100)]);

  return (
    <>
      <Header title={t('रिपोर्ट')} sub={t('CSV बनाएर Excel / Numbers मा खोल्न सकिन्छ')} />
      <main className="mx-auto max-w-2xl space-y-4 px-4 pt-4">
        <Card title={t('विवाह तयारीको प्रगति')}>
          {prog.overallPct === null ? <p className="text-maroon-900/65">{t('डाटा भरेपछि प्रगति देखिन्छ।')}</p> : (
            <>
              <p className="text-3xl font-semibold text-crimson-700">{prog.overallPct}%</p>
              <ul className="mt-2 space-y-2">
                {prog.parts.map((p) => <li key={p.label}><div className="flex justify-between text-sm"><span>{t(p.label)}</span><span>{p.label === 'भुक्तानी' ? `${rs(p.done)} / ${rs(p.total)}` : `${p.done} / ${p.total}`}</span></div><div className="h-2 overflow-hidden rounded-full bg-ivory-200"><div className="h-full bg-gold-500" style={{ width: `${Math.round((p.done / p.total) * 100)}%` }} /></div></li>)}
              </ul>
              <p className="mt-2 text-sm text-maroon-900/55">{t('खाली भागहरू (जस्तै अहिलेसम्म कुनै सामान नराखिएको) गणनामा समावेश छैनन्।')}</p>
            </>
          )}
        </Card>
        <Report title={t('पाहुना रिपोर्ट')} head={[t('नाम'), t('समूह'), t('सीमा'), t('जवाफ'), t('अपेक्षित जना'), t('वास्तविक जना')]} rows={guestRows} file="guest-report" />
        <Report title={t('निमन्त्रणा स्थिति रिपोर्ट')} head={[t('नाम'), t('समूह'), t('फोन'), t('स्थिति'), t('WhatsApp खोलेको पटक'), t('अन्तिम पटक'), t('link खोलेको'), t('RSVP')]} rows={invRows} file="invitation-status-report" />
        <Report title={t('टिम रिपोर्ट')} head={[t('नाम'), t('समूह'), t('फोन'), t('जिम्मेवारी'), t('काम'), t('सकिएको'), t('म्याद नाघेको'), t('टिप्पणी')]} rows={teamRows} file="team-report" />
        <Report title={t('उपस्थिति रिपोर्ट (समूह अनुसार)')} note={t('अपेक्षित {a} · वास्तविक {b}', { a: sum.expectedPeople, b: sum.actualPeople })} head={[t('समूह'), t('निमन्त्रणा'), t('अपेक्षित'), t('वास्तविक')]} rows={groupRows} file="attendance-report" />
        <Report title={t('बजेट रिपोर्ट')} note={t('बजेट {a} · खर्च {b} · बाँकी {c}', { a: rs(bs.total), b: rs(bs.spent), c: rs(bs.leftInBudget) })} head={[t('शीर्षक'), t('सीमा'), t('खर्च'), t('तिरेको'), t('तिर्न बाँकी')]} rows={catRows} file="budget-report" />
        <Report title={t('खर्च रिपोर्ट')} head={[t('खर्च'), t('शीर्षक'), 'Vendor', t('कुल'), t('तिरेको'), t('बाँकी'), t('म्याद')]} rows={expRows} file="expense-report" />
        <Report title={t('Vendor भुक्तानी रिपोर्ट')} head={['Vendor', t('सेवा'), t('अवस्था'), t('फोन'), t('कुल'), t('तिरेको'), t('बाँकी'), t('अर्को म्याद')]} rows={venRows} file="vendor-payment-report" />
        <Report title={t('प्रगति रिपोर्ट')} head={[t('भाग'), t('सकिएको'), t('जम्मा'), '%']} rows={progRows} file="progress-report" />
      </main>
    </>
  );
}

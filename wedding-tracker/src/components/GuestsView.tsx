import { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Check, ChevronDown, Copy, Plus, Search, Trash2, TriangleAlert } from 'lucide-react';
import { db } from '../lib/db';
import { useApp } from '../lib/app';
import { buildSalutation, friendlyError, normaliseName, normalisePhone } from '../lib/names';
import type { Guest, GuestEdit } from '../types';
import { btnPrimary, btnSmall, Card, Field, Header, inputCls } from './ui';
import { tr as t } from '../lib/i18n';

const blank = (): GuestEdit => ({ nameNe: '', nameEn: '', salutationNe: '', salutationEn: '', group: '', phone: '', maxAttendees: 1 });

function useInviteBase(): string {
  const s = useLiveQuery(() => db.settings.get('app'), []);
  const v = typeof s?.data.inviteBaseUrl === 'string' ? s.data.inviteBaseUrl : '';
  return v.replace(/\/+$/, '');
}

function findDup(all: Guest[], e: GuestEdit, selfId?: string): Guest | undefined {
  const key = normaliseName(e.nameNe || e.nameEn);
  const ph = normalisePhone(e.phone);
  return all.find((g) => g.id !== selfId && ((ph && normalisePhone(g.phone) === ph) || (key && normaliseName(g.nameNe || g.nameEn) === key)));
}

function Editor({ initial, all, selfId, onSave, saveLabel }: { initial: GuestEdit; all: Guest[]; selfId?: string; onSave: (e: GuestEdit) => Promise<void>; saveLabel: string }) {
  const [e, setE] = useState<GuestEdit>(initial);
  const [prefix, setPrefix] = useState(t('श्रीमान्'));
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [ok, setOk] = useState(false);
  const set = (p: Partial<GuestEdit>) => {
    setOk(false);
    setE((c) => ({ ...c, ...p }));
  };
  const dup = findDup(all, e, selfId);
  const isNew = selfId === undefined;
  const save = async () => {
    if (!(e.nameNe.trim() || e.nameEn.trim())) return setErr(t('नाम चाहिन्छ।'));
    setBusy(true);
    setErr('');
    try {
      await onSave({ ...e, nameNe: e.nameNe.trim(), nameEn: e.nameEn.trim(), group: e.group.trim(), phone: e.phone.trim(), maxAttendees: Math.min(50, Math.max(1, Math.round(e.maxAttendees) || 1)) });
      setOk(true);
      if (isNew) setE(blank());
    } catch (x) {
      setErr(friendlyError(x));
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="space-y-3">
      <Field label={t('नाम (नेपाली)')}>
        <input className={inputCls} value={e.nameNe} onChange={(ev) => set({ nameNe: ev.target.value, ...(isNew ? { salutationNe: buildSalutation(ev.target.value, prefix) } : {}) })} />
      </Field>
      <Field label="Name (English)">
        <input className={inputCls} value={e.nameEn} onChange={(ev) => set({ nameEn: ev.target.value })} />
      </Field>
      {isNew && (
        <Field label={t('नामअघिको सम्मान')} hint={t('श्रीमान्, श्रीमती, श्री … खाली पनि हुन्छ')}>
          <input className={inputCls} value={prefix} onChange={(ev) => { setPrefix(ev.target.value); set({ salutationNe: buildSalutation(e.nameNe, ev.target.value) }); }} />
        </Field>
      )}
      <Field label={t('कार्डमा देखिने सम्बोधन')}>
        <input className={inputCls} value={e.salutationNe} onChange={(ev) => set({ salutationNe: ev.target.value })} />
      </Field>
      <Field label={t('समूह')}><input className={inputCls} value={e.group} onChange={(ev) => set({ group: ev.target.value })} placeholder={t('वरपक्ष / वधूपक्ष / साथी')} /></Field>
      <Field label={t('फोन (गोप्य)')}><input className={inputCls} type="tel" inputMode="tel" value={e.phone} onChange={(ev) => set({ phone: ev.target.value })} /></Field>
      <Field label={t('यो निमन्त्रणाले कति जना समेट्छ?')} hint={t('१ = एक्लो, ४ = चार जनाको परिवार')}>
        <input className={inputCls} type="number" inputMode="numeric" min={1} max={50} value={e.maxAttendees} onChange={(ev) => set({ maxAttendees: Number(ev.target.value) })} />
      </Field>
      {dup && (
        <p className="flex items-start gap-2 rounded-xl bg-gold-400/25 px-3 py-2 text-sm">
          <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          {t('"{name}" सँग नाम/फोन मिल्छ। दोहोरिएको त होइन?', { name: dup.nameNe || dup.nameEn })}
        </p>
      )}
      {err && <p className="text-crimson-700" role="alert">{err}</p>}
      <button type="button" className={`${btnPrimary} w-full`} disabled={busy} onClick={() => void save()}>
        <Check className="h-5 w-5" aria-hidden="true" />
        {saveLabel}
      </button>
      {ok && <p className="text-center text-green-800" role="status">{t('सेभ भयो।')}</p>}
    </div>
  );
}

function Row({ g, all, status, base }: { g: Guest; all: Guest[]; status: string; base: string }) {
  const { editGuest, removeGuest, cloudMode, online } = useApp();
  const [open, setOpen] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [msg, setMsg] = useState('');
  const link = base ? `${base}/invite/${g.token}` : '';
  const canDelete = !cloudMode || online;
  return (
    <li className="overflow-hidden rounded-2xl border border-gold-500/50 bg-white">
      <button type="button" className="flex min-h-14 w-full items-center gap-3 px-4 py-2 text-left" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-semibold">{g.salutationNe || g.nameNe || g.nameEn}</span>
          <span className="block truncate text-sm text-maroon-900/60">{[g.group, t('{n} जना', { n: g.maxAttendees }), status].filter(Boolean).join(' · ')}</span>
        </span>
        <ChevronDown className={`h-5 w-5 text-gold-600 transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
      </button>
      {open && (
        <div className="space-y-4 border-t border-gold-500/30 p-4">
          <Editor initial={{ nameNe: g.nameNe, nameEn: g.nameEn, salutationNe: g.salutationNe, salutationEn: g.salutationEn, group: g.group, phone: g.phone, maxAttendees: g.maxAttendees }} all={all} selfId={g.id} saveLabel={t('सेभ')} onSave={(e) => editGuest(g.id, e)} />
          <div className="flex flex-wrap gap-2">
            <button type="button" className={btnSmall} disabled={!link} onClick={() => void navigator.clipboard?.writeText(link).then(() => setMsg(t('Link copy भयो।')), () => setMsg(link))}>
              <Copy className="h-4 w-4" aria-hidden="true" />
              Link copy
            </button>
            {!link && <span className="self-center text-sm text-maroon-900/60">{t('Link को लागि Sync ट्याबमा invitation साइटको ठेगाना राख्नुहोस्।')}</span>}
          </div>
          {msg && <p className="break-all text-sm text-green-800">{msg}</p>}
          {confirm ? (
            <div className="flex flex-wrap items-center gap-2 rounded-xl border border-crimson-600/40 bg-crimson-600/10 p-3">
              <span className="mr-auto text-crimson-700">{t('पक्का हटाउने? Link, RSVP र उपस्थिति मेटिन्छ।')}</span>
              <button type="button" className={`${btnSmall} border-crimson-700 bg-crimson-700 text-ivory-50`} onClick={() => void removeGuest(g).catch((x) => setMsg(friendlyError(x)))}>{t('हो, हटाउनुहोस्')}</button>
              <button type="button" className={btnSmall} onClick={() => setConfirm(false)}>{t('होइन')}</button>
            </div>
          ) : (
            <button type="button" className={`${btnSmall} text-crimson-700`} disabled={!canDelete} onClick={() => setConfirm(true)}>
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              {t('हटाउनुहोस्')} {!canDelete && t('(इन्टरनेट चाहिन्छ)')}
            </button>
          )}
        </div>
      )}
    </li>
  );
}

export default function GuestsView() {
  const { addGuest } = useApp();
  const data = useLiveQuery(async () => ({ guests: await db.guests.orderBy('createdAt').toArray(), rsvps: await db.rsvps.toArray() }), []);
  const base = useInviteBase();
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState<'' | 'yes' | 'no' | 'pending'>('');
  const [adding, setAdding] = useState(false);

  const rsvpBy = useMemo(() => new Map((data?.rsvps ?? []).map((r) => [r.token, r])), [data]);
  const shown = useMemo(() => {
    const n = q.trim().toLowerCase();
    return (data?.guests ?? []).filter((g) => {
      const r = rsvpBy.get(g.token);
      if (filter === 'yes' && r?.status !== 'yes') return false;
      if (filter === 'no' && r?.status !== 'no') return false;
      if (filter === 'pending' && r) return false;
      return !n || [g.nameNe, g.nameEn, g.salutationNe, g.group, g.phone].some((s) => s.toLowerCase().includes(n));
    });
  }, [data, q, filter, rsvpBy]);

  if (!data) return null;
  return (
    <>
      <Header title={t('पाहुना')} sub={t('{n} निमन्त्रणा', { n: data.guests.length })} />
      <main className="mx-auto max-w-2xl space-y-3 px-4 pt-4">
        <button type="button" className={`${btnPrimary} w-full`} onClick={() => setAdding((a) => !a)}>
          <Plus className="h-5 w-5" aria-hidden="true" />
          {t('नयाँ पाहुना थप्नुहोस्')}
        </button>
        {adding && (
          <Card title={t('नयाँ पाहुना')}>
            <Editor initial={blank()} all={data.guests} saveLabel={t('थप्नुहोस्')} onSave={async (e) => void (await addGuest(e))} />
          </Card>
        )}
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-maroon-900/40" aria-hidden="true" />
            <input type="search" className={`${inputCls} pl-12`} placeholder={t('खोज्नुहोस्')} value={q} onChange={(e) => setQ(e.target.value)} aria-label={t('खोज्नुहोस्')} />
          </div>
          <select className={`${inputCls} w-auto max-w-[8.5rem]`} value={filter} onChange={(e) => setFilter(e.target.value as typeof filter)} aria-label={t('जवाफ')}>
            <option value="">{t('सबै')}</option>
            <option value="yes">{t('आउँछन्')}</option>
            <option value="no">{t('आउँदैनन्')}</option>
            <option value="pending">{t('बाँकी')}</option>
          </select>
        </div>
        {data.guests.length === 0 ? (
          <p className="rounded-xl bg-white px-4 py-6 text-center text-maroon-900/65">{t('अहिले कोही छैन।')}</p>
        ) : shown.length === 0 ? (
          <p className="rounded-xl bg-white px-4 py-6 text-center text-maroon-900/65">{t('केही भेटिएन।')}</p>
        ) : (
          <ul className="space-y-2">
            {shown.map((g) => {
              const r = rsvpBy.get(g.token);
              return <Row key={g.id} g={g} all={data.guests} base={base} status={r ? (r.status === 'yes' ? t('✓ {n} जना', { n: r.attendees }) : t('✗ आउँदैनन्')) : t('जवाफ बाँकी')} />;
            })}
          </ul>
        )}
      </main>
    </>
  );
}

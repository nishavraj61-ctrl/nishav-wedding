import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Check, Download, FileDown, ChevronDown, Copy, ListPlus, Loader2, Search, Trash2, TriangleAlert, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import { backendReady } from '../../lib/backend';
import { FONT_OPTIONS, loadFonts } from '../../lib/fonts';
import { createGuests, deleteGuest, guestLink, subscribeGuests, updateGuest } from '../../lib/guests';
import { normaliseName, normalisePhone, parseGuestLines } from '../../lib/guestParse';
import { friendlyError } from '../../lib/store';
import { renderCardPng } from '../../lib/cardImage';
import { downloadBlob, toCsvBlob } from '../../lib/csv';
import { subscribeOpens, subscribeRsvps, type RsvpRecord } from '../../lib/rsvp';
import { useLang } from '../../lib/lang';
import { useInvitation } from '../../hooks/useInvitation';
import type { InvitationData } from '../../types/invitation';
import type { Guest, GuestDraft } from '../../types/guest';
import { btnGhost, btnPrimary, btnSmall, inputCls, TextField, Toast, type ToastState } from './ui';

const toDraft = (g: Guest): GuestDraft => ({
  nameNe: g.nameNe,
  nameEn: g.nameEn,
  salutationNe: g.salutationNe,
  salutationEn: g.salutationEn,
  group: g.group,
  phone: g.phone,
  maxAttendees: g.maxAttendees,
});

function GuestRow({ g, others, onSay, inv, rsvp, opens }: { g: Guest; others: Guest[]; onSay: (k: ToastState['kind'], t: string) => void; inv: InvitationData; rsvp?: RsvpRecord; opens?: number }) {
  const lang = useLang();
  const [open, setOpen] = useState(false);
  const [d, setD] = useState<GuestDraft>(() => toDraft(g));
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const dirty = JSON.stringify(d) !== JSON.stringify(toDraft(g));
  const name = g.nameNe || g.nameEn;
  const set = (p: Partial<GuestDraft>) => setD((cur) => ({ ...cur, ...p }));

  const dup = useMemo(() => {
    const key = normaliseName(d.nameNe || d.nameEn);
    const ph = normalisePhone(d.phone);
    return others.find((o) => (ph && normalisePhone(o.phone) === ph) || (key && normaliseName(o.nameNe || o.nameEn) === key));
  }, [d.nameNe, d.nameEn, d.phone, others]);

  const save = async () => {
    if (!(d.nameNe.trim() || d.nameEn.trim())) {
      onSay('error', 'नाम खाली हुनु हुँदैन। (Name is required.)');
      return;
    }
    setBusy(true);
    try {
      await updateGuest(g, { ...d, nameNe: d.nameNe.trim(), nameEn: d.nameEn.trim(), group: d.group.trim(), phone: d.phone.trim() });
      onSay('ok', 'सेभ भयो। Link उही छ।\n(Saved. The guest link did not change.)');
    } catch (err) {
      console.error(err);
      onSay('error', friendlyError(err));
    } finally {
      setBusy(false);
    }
  };

  const copy = async () => {
    const url = guestLink(g.token);
    try {
      await navigator.clipboard.writeText(url);
      onSay('ok', `Link copy भयो:\n${url}`);
    } catch {
      onSay('ok', `यो link copy गर्नुहोस्:\n${url}`);
    }
  };

  const card = async () => {
    setBusy(true);
    try {
      const blob = await renderCardPng(inv, g.salutationNe || g.salutationEn || name, { lang: 'ne', t: (ne, en) => ne || en, nm: (ne, en) => ne || en.toUpperCase(), num: lang.num });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `card-${name.replace(/\s+/g, '-')}.png`;
      a.click();
      window.setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    } catch (err) {
      console.error(err);
      onSay('error', 'कार्ड बनाउन सकिएन। (Could not create the card.)');
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    setBusy(true);
    try {
      await deleteGuest(g);
      onSay('ok', `${name} हटाइयो। (Removed.)`);
    } catch (err) {
      console.error(err);
      onSay('error', friendlyError(err));
      setBusy(false);
    }
  };

  return (
    <li className="overflow-hidden rounded-2xl border border-gold-500/50 bg-white">
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex min-h-14 w-full items-center gap-3 px-4 py-2 text-left">
        <span className="min-w-0 flex-1">
          <span className="block truncate text-base font-semibold text-maroon-900">{g.salutationNe || g.salutationEn || name}</span>
          <span className="block truncate text-sm text-maroon-900/60">
            {[g.group, `${g.maxAttendees} जना`].filter(Boolean).join(' · ')}
          </span>
          <span className={`block truncate text-sm ${rsvp ? (rsvp.status === 'yes' ? 'text-green-800' : 'text-crimson-700') : 'text-maroon-900/50'}`}>
            {rsvp ? (rsvp.status === 'yes' ? `✓ आउँछन् (${rsvp.attendees} जना)` : '✗ आउँदैनन्') : 'जवाफ आएको छैन'}
            {opens !== undefined ? (opens > 0 ? ` · ${opens} पटक खोल्यो` : ' · खोलेको छैन') : ''}
          </span>
        </span>
        <ChevronDown className={`h-5 w-5 shrink-0 text-gold-600 transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
      </button>

      <div hidden={!open} className="space-y-4 border-t border-gold-500/30 p-4">
        <TextField id={`g-${g.id}-ne`} label="नाम (नेपाली)" value={d.nameNe} onChange={(v) => set({ nameNe: v })} />
        <TextField id={`g-${g.id}-en`} label="Name (English)" value={d.nameEn} onChange={(v) => set({ nameEn: v })} />
        <TextField id={`g-${g.id}-sne`} label="कार्डमा देखिने सम्बोधन" hint="जस्तै: श्रीमान् निशा गिरीज्यू" value={d.salutationNe} onChange={(v) => set({ salutationNe: v })} />
        <TextField id={`g-${g.id}-sen`} label="Greeting shown on the card (English)" hint="Optional" value={d.salutationEn} onChange={(v) => set({ salutationEn: v })} />
        <TextField id={`g-${g.id}-grp`} label="समूह" value={d.group} onChange={(v) => set({ group: v })} />
        <TextField id={`g-${g.id}-ph`} label="फोन (गोप्य, guest ले देख्दैन)" type="tel" inputMode="tel" value={d.phone} onChange={(v) => set({ phone: v })} />
        <TextField id={`g-${g.id}-max`} label="यो निमन्त्रणाले कति जना समेट्छ?" hint="१ = एक्लो, ४ = चार जनाको परिवार" type="number" inputMode="numeric" value={String(d.maxAttendees)} onChange={(v) => set({ maxAttendees: Number(v) || 1 })} />
        {dup && (
          <p className="flex items-start gap-2 rounded-xl bg-gold-400/20 px-3 py-2 text-sm text-maroon-900">
            <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            यो नाम/फोन "{dup.nameNe || dup.nameEn}" सँग मिल्छ। दोहोरिएको त होइन?
          </p>
        )}
        {rsvp?.message && <p className="rounded-xl bg-ivory-100 px-3 py-2 text-sm text-maroon-900">“{rsvp.message}”</p>}
        <div className="flex flex-wrap gap-2">
          <button type="button" className={btnSmall} onClick={() => void copy()}>
            <Copy className="h-4 w-4" aria-hidden="true" />
            Link copy
          </button>
          <button type="button" className={btnSmall} disabled={busy} onClick={() => void card()}>
            <Download className="h-4 w-4" aria-hidden="true" />
            Card PNG
          </button>
          <button type="button" className={`${btnSmall} border-crimson-700 bg-crimson-700 text-ivory-50 hover:bg-maroon-800`} disabled={!dirty || busy} onClick={() => void save()}>
            {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Check className="h-4 w-4" aria-hidden="true" />}
            सेभ
          </button>
        </div>
        {confirm ? (
          <div className="flex flex-wrap items-center gap-2 rounded-xl border border-crimson-600/40 bg-crimson-600/10 p-3">
            <span className="mr-auto text-base text-crimson-700">पक्का हटाउने? Link र RSVP पनि मेटिन्छ।</span>
            <button type="button" className={`${btnSmall} border-crimson-700 bg-crimson-700 text-ivory-50`} disabled={busy} onClick={() => void remove()}>
              हो, हटाउनुहोस्
            </button>
            <button type="button" className={btnSmall} onClick={() => setConfirm(false)}>
              होइन
            </button>
          </div>
        ) : (
          <button type="button" className={`${btnSmall} text-crimson-700`} onClick={() => setConfirm(true)}>
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            हटाउनुहोस्
          </button>
        )}
      </div>
    </li>
  );
}

export default function GuestsManager({ email }: { email: string }) {
  const { data: inv } = useInvitation();
  const [guests, setGuests] = useState<Guest[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);
  const [text, setText] = useState('');
  const [prefix, setPrefix] = useState('श्रीमान्');
  const [group, setGroup] = useState('');
  const [addDup, setAddDup] = useState(false);
  const [adding, setAdding] = useState(false);
  const [q, setQ] = useState('');
  const [groupFilter, setGroupFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState<'' | 'yes' | 'no' | 'pending'>('');
  const [rsvps, setRsvps] = useState<Record<string, RsvpRecord>>({});
  const [opens, setOpens] = useState<Record<string, number> | null>(null);

  useEffect(() => {
    loadFonts(['tiro', 'mukta', ...FONT_OPTIONS.map((f) => f.id)]);
  }, []);
  useEffect(
    () =>
      subscribeGuests(setGuests, (e) => {
        console.error(e);
        setFailed(true);
      }),
    [],
  );

  useEffect(() => subscribeRsvps(setRsvps, (e) => console.error('rsvp list failed', e)), []);
  useEffect(() => subscribeOpens(setOpens), []);

  const say = useCallback((kind: ToastState['kind'], t: string) => setToast({ kind, text: t, key: Date.now() }), []);
  const closeToast = useCallback(() => setToast(null), []);

  const rows = useMemo(() => parseGuestLines(text, { prefix, defaultGroup: group }, guests ?? []), [text, prefix, group, guests]);
  const toAdd = rows.filter((r) => addDup || !r.duplicateOf);
  const skipped = rows.length - toAdd.length;

  const groups = useMemo(() => Array.from(new Set((guests ?? []).map((g) => g.group).filter(Boolean))), [guests]);
  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return (guests ?? []).filter((g) => {
      if (groupFilter && g.group !== groupFilter) return false;
      const r = rsvps[g.token];
      if (statusFilter === 'yes' && r?.status !== 'yes') return false;
      if (statusFilter === 'no' && r?.status !== 'no') return false;
      if (statusFilter === 'pending' && r) return false;
      if (!needle) return true;
      return [g.nameNe, g.nameEn, g.salutationNe, g.group, g.phone].some((s) => s.toLowerCase().includes(needle));
    });
  }, [guests, q, groupFilter, statusFilter, rsvps]);

  const total = (guests ?? []).reduce((s, g) => s + g.maxAttendees, 0);
  const stats = useMemo(() => {
    let yes = 0;
    let no = 0;
    let people = 0;
    for (const g of guests ?? []) {
      const r = rsvps[g.token];
      if (r?.status === 'yes') {
        yes += 1;
        people += Math.min(r.attendees, g.maxAttendees);
      } else if (r?.status === 'no') no += 1;
    }
    const n = (guests ?? []).length;
    const opened = opens ? (guests ?? []).filter((g) => (opens[g.token] ?? 0) > 0).length : null;
    return { yes, no, people, pending: n - yes - no, opened };
  }, [guests, rsvps, opens]);

  const exportCsv = () => {
    const head = ['नाम', 'सम्बोधन', 'समूह', 'फोन', 'निमन्त्रणा (जना)', 'जवाफ', 'आउने जना', 'सन्देश', 'पटक खोलेको', 'अन्तिम जवाफ', 'Link'];
    const rows = (guests ?? []).map((g) => {
      const r = rsvps[g.token];
      return [
        g.nameNe || g.nameEn,
        g.salutationNe || g.salutationEn,
        g.group,
        g.phone,
        g.maxAttendees,
        r ? (r.status === 'yes' ? 'आउँछन्' : 'आउँदैनन्') : 'जवाफ आएको छैन',
        r ? r.attendees : '',
        r?.message ?? '',
        opens ? (opens[g.token] ?? 0) : '',
        r?.updatedAt ? new Date(r.updatedAt).toLocaleString('ne-NP') : '',
        guestLink(g.token),
      ];
    });
    downloadBlob(toCsvBlob([head, ...rows]), 'wedding-guests-rsvp.csv');
  };

  const add = async () => {
    if (toAdd.length === 0 || adding) return;
    setAdding(true);
    try {
      await createGuests(toAdd.map((r) => r.draft));
      setText('');
      say('ok', `${toAdd.length} निमन्त्रणा थपियो${skipped ? `, ${skipped} दोहोरिएको छोडियो` : ''}।\n(${toAdd.length} added${skipped ? `, ${skipped} duplicates skipped` : ''}.)`);
    } catch (err) {
      console.error(err);
      say('error', friendlyError(err));
    } finally {
      setAdding(false);
    }
  };

  if (failed) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-ivory-100 px-6 text-center">
        <p className="text-xl text-crimson-700">पाहुना सूची लोड हुन सकेन। इन्टरनेट वा Firebase rules जाँच्नुहोस्।</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-ivory-100 pb-16">
      <Toast toast={toast} onClose={closeToast} />
      <header className="bg-maroon-royal px-4 pb-5 pt-[max(1rem,env(safe-area-inset-top))] text-gold-300">
        <div className="mx-auto max-w-2xl">
          <Link to="/admin" className="inline-flex min-h-10 items-center gap-1.5 text-sm hover:underline">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Invitation सम्पादन
          </Link>
          <h1 className="font-heading mt-1 text-2xl">पाहुना सूची</h1>
          <p className="truncate text-sm text-gold-300/80">{email}</p>
          {guests && (
            <p className="mt-2 flex items-center gap-2 text-base">
              <Users className="h-5 w-5" aria-hidden="true" />
              {guests.length} निमन्त्रणा · जम्मा {total} जना सम्म
            </p>
          )}
        </div>
      </header>

      <main className="mx-auto max-w-2xl space-y-4 px-4 pt-5">
        {!backendReady && (
          <div className="rounded-2xl border border-gold-500/60 bg-white p-4 text-base text-maroon-900">
            <p className="font-semibold text-crimson-700">डेमो मोड</p>
            <p className="mt-1 text-maroon-900/75">Firebase जोडिएको छैन। सूची यही browser मा मात्र रहन्छ।</p>
          </div>
        )}
        <div className="rounded-2xl border border-gold-500/60 bg-white p-4 text-base text-maroon-900/80">
          हरेक guest को personal link (<span className="font-mono text-sm">/invite/…</span>) "Link copy" बाट लिनुहोस्। उही link खोल्दा उनको नाम भएको निमन्त्रणा देखिन्छ।
        </div>

        {guests && guests.length > 0 && (
          <section className="space-y-3 rounded-2xl border border-gold-500/60 bg-white p-4">
            <h2 className="text-lg font-semibold text-crimson-700">RSVP को सारांश</h2>
            <dl className="grid grid-cols-2 gap-2 text-center sm:grid-cols-4">
              {[
                ['आउँछन् (निमन्त्रणा)', stats.yes],
                ['आउने जम्मा जना', stats.people],
                ['आउँदैनन्', stats.no],
                ['जवाफ बाँकी', stats.pending],
              ].map(([label, v]) => (
                <div key={label} className="rounded-xl bg-ivory-100 px-2 py-3">
                  <dd className="text-2xl font-semibold text-maroon-900">{v}</dd>
                  <dt className="text-xs text-maroon-900/65">{label}</dt>
                </div>
              ))}
            </dl>
            <p className="text-sm text-maroon-900/65">
              {stats.opened === null ? 'Link कति जनाले खोले भन्ने Firebase जोडेपछि मात्र देखिन्छ।' : `${stats.opened} / ${guests.length} जनाले link खोलिसके।`}
            </p>
            <button type="button" className={`${btnGhost} w-full`} onClick={exportCsv}>
              <FileDown className="h-5 w-5" aria-hidden="true" />
              CSV डाउनलोड (Excel / Numbers)
            </button>
          </section>
        )}

        <section className="space-y-4 rounded-2xl border border-gold-500/50 bg-ivory-50 p-4">
          <h2 className="text-lg font-semibold text-crimson-700">धेरै निमन्त्रणा एकैचोटि थप्नुहोस्</h2>
          <TextField
            id="guest-bulk"
            label="सूची"
            hint={'एक लाइनमा एक निमन्त्रणा:  नाम | समूह | फोन | कति जना\nजस्तै: निशा गिरी | वरपक्ष | 090XXXXXXXX | 4\nनाम मात्र अनिवार्य छ।'}
            value={text}
            onChange={setText}
            multiline
            rows={7}
            placeholder={'निशा गिरी | वरपक्ष | | 4\nरमेश खड्का | वधूपक्ष'}
          />
          <div className="grid gap-3 sm:grid-cols-2">
            <TextField id="guest-prefix" label="नामअघिको सम्मान" hint="श्रीमान्, श्रीमती, श्री … खाली पनि हुन्छ" value={prefix} onChange={setPrefix} />
            <TextField id="guest-group" label="समूह (लाइनमा नलेखे)" value={group} onChange={setGroup} placeholder="जस्तै: साथीभाइ" />
          </div>

          {rows.length > 0 && (
            <div className="space-y-2 rounded-xl bg-white p-3 text-base">
              <p className="font-semibold text-maroon-900">
                {rows.length} लाइन भेटियो · {toAdd.length} थपिनेछ{skipped > 0 ? ` · ${skipped} दोहोरिएको` : ''}
              </p>
              {rows.slice(0, 5).map((r) => (
                <p key={r.line} className={`text-sm ${r.duplicateOf && !addDup ? 'text-crimson-700' : 'text-maroon-900/75'}`}>
                  {r.draft.salutationNe || r.draft.nameEn || r.draft.nameNe}
                  {r.draft.group ? ` · ${r.draft.group}` : ''} · {r.draft.maxAttendees} जना
                  {r.duplicateOf ? ` — "${r.duplicateOf}" सँग मिल्यो` : ''}
                </p>
              ))}
              {rows.length > 5 && <p className="text-sm text-maroon-900/55">… र {rows.length - 5} थप</p>}
              {skipped > 0 || rows.some((r) => r.duplicateOf) ? (
                <label className="flex items-center gap-2 text-sm text-maroon-900">
                  <input type="checkbox" checked={addDup} onChange={(e) => setAddDup(e.target.checked)} className="h-4 w-4" />
                  दोहोरिएका भए पनि थप्नुहोस्
                </label>
              ) : null}
            </div>
          )}

          <button type="button" className={`${btnPrimary} w-full`} disabled={toAdd.length === 0 || adding || guests === null} onClick={() => void add()}>
            {adding ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> : <ListPlus className="h-5 w-5" aria-hidden="true" />}
            {toAdd.length > 0 ? `${toAdd.length} निमन्त्रणा थप्नुहोस्` : 'थप्नुहोस्'}
          </button>
        </section>

        <section className="space-y-3">
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-maroon-900/40" aria-hidden="true" />
              <input type="search" className={`${inputCls} pl-12`} placeholder="नाम, समूह वा फोन खोज्नुहोस्" value={q} onChange={(e) => setQ(e.target.value)} aria-label="खोज्नुहोस्" />
            </div>
            <select className={`${inputCls} w-auto max-w-[8rem]`} value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)} aria-label="जवाफ">
              <option value="">सबै जवाफ</option>
              <option value="yes">आउँछन्</option>
              <option value="no">आउँदैनन्</option>
              <option value="pending">जवाफ बाँकी</option>
            </select>
            {groups.length > 0 && (
              <select className={`${inputCls} w-auto max-w-[9rem]`} value={groupFilter} onChange={(e) => setGroupFilter(e.target.value)} aria-label="समूह">
                <option value="">सबै समूह</option>
                {groups.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
            )}
          </div>

          {guests === null ? (
            <div className="flex justify-center py-8" role="status">
              <Loader2 className="h-7 w-7 animate-spin text-crimson-700" aria-label="Loading" />
            </div>
          ) : guests.length === 0 ? (
            <p className="rounded-xl bg-white px-4 py-6 text-center text-maroon-900/70">अहिले कोही छैन। माथि नाम पेस्ट गरेर थप्नुहोस्।</p>
          ) : shown.length === 0 ? (
            <p className="rounded-xl bg-white px-4 py-6 text-center text-maroon-900/70">केही भेटिएन।</p>
          ) : (
            <ul className="space-y-2">
              {shown.map((g) => (
                <GuestRow key={g.id} g={g} others={guests.filter((o) => o.id !== g.id)} onSay={say} inv={inv} rsvp={rsvps[g.token]} opens={opens ? (opens[g.token] ?? 0) : undefined} />
              ))}
            </ul>
          )}
        </section>
      </main>
    </div>
  );
}

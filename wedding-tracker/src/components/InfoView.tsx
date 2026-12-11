import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ArrowDown, ArrowUp, Eye, Plus, Save, Trash2 } from 'lucide-react';
import { prepareForSave } from '@invite/lib/adminSave';
import { BS_MONTHS_EN, BS_MONTHS_NE, BS_YEARS, bsToAd, daysInBsMonth } from '@invite/lib/bsDate';
import { formatAdDate } from '@invite/lib/format';
import { emptyBlessing, emptyEvent } from '@invite/lib/merge';
import type { Blessing, EventInfo, InvitationData } from '@invite/types/invitation';
import { useApp } from '../lib/app';
import { db } from '../lib/db';
import { useLang } from '../lib/i18n';
import { importantChanges, mergeChanges, type EventChange } from '../lib/infoChange';
import { previewUrl, saveInvitationData, useInvitationData, useInviteBase } from '../lib/inviteApi';
import InviteFrame from './InviteFrame';
import UpdateNotice from './UpdateNotice';
import { btnGhost, btnPrimary, btnSmall, Card, Header, inputCls } from './ui';

function Bi({ label, ne, en, onNe, onEn, multi, hint }: { label: string; ne: string; en: string; onNe: (v: string) => void; onEn: (v: string) => void; multi?: boolean; hint?: string }) {
  const cls = `${inputCls} ${multi ? 'min-h-24' : ''}`;
  const one = (lang: 'ne' | 'en', v: string, on: (s: string) => void) => (
    <label className="block">
      <span className="mb-0.5 block text-xs text-maroon-900/60">{lang === 'ne' ? 'नेपाली' : 'English'}</span>
      {multi ? <textarea className={cls} lang={lang} value={v} onChange={(e) => on(e.target.value)} /> : <input className={cls} lang={lang} value={v} onChange={(e) => on(e.target.value)} />}
    </label>
  );
  return (
    <fieldset className="space-y-2">
      <legend className="text-base font-medium text-maroon-900">{label}</legend>
      {hint && <p className="text-sm text-maroon-900/55">{hint}</p>}
      {one('ne', ne, onNe)}
      {one('en', en, onEn)}
    </fieldset>
  );
}

const One = ({ label, children }: { label: string; children: ReactNode }) => (
  <label className="block"><span className="mb-1 block text-base font-medium text-maroon-900">{label}</span>{children}</label>
);

/** "Wedding Information": the single place for every detail shown on the invitation website (the central record). */
export default function InfoView({ onDesign }: { onDesign: () => void }) {
  const app = useApp();
  const { t } = useLang();
  const { data: saved, error } = useInvitationData();
  const { base } = useInviteBase();
  const [draft, setDraft] = useState<InvitationData | null>(null);
  const loaded = useRef('');
  const [errors, setErrors] = useState<string[]>([]);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [showPrev, setShowPrev] = useState(false);
  const [lang, setLang] = useState<'ne' | 'en'>('ne');
  const [tick, setTick] = useState(0);
  const [full, setFull] = useState(false);
  const [confirmDel, setConfirmDel] = useState('');

  // Take over the saved record unless there are unsaved edits (live updates from elsewhere never wipe typing).
  useEffect(() => {
    if (!saved) return;
    const json = JSON.stringify(saved);
    setDraft((cur) => (cur === null || JSON.stringify(cur) === loaded.current ? saved : cur));
    loaded.current = json;
  }, [saved]);

  if (error && !saved) return <><Header title={t('Wedding Information')} /><p className="p-6 text-center text-crimson-700">{t('जानकारी लोड भएन। इन्टरनेट जाँच्नुहोस्।')}</p></>;
  if (!draft || !saved) return null;
  const dirty = JSON.stringify(draft) !== loaded.current;
  const set = (p: Partial<InvitationData>) => setDraft({ ...draft, ...p });
  const setEv = (id: string, p: Partial<EventInfo>) => set({ events: draft.events.map((e) => (e.id === id ? { ...e, ...p } : e)) });
  const setBl = (id: string, p: Partial<Blessing>) => set({ blessings: draft.blessings.map((b) => (b.id === id ? { ...b, ...p } : b)) });
  const setBs = (e: EventInfo, p: { bsYear?: number; bsMonth?: number; bsDay?: number }) => {
    const y = p.bsYear ?? e.bsYear, m = p.bsMonth ?? e.bsMonth;
    let d = p.bsDay ?? e.bsDay;
    if (y && m && d > daysInBsMonth(y, m)) d = daysInBsMonth(y, m);
    setEv(e.id, { bsYear: y, bsMonth: m, bsDay: d });
  };
  const move = (i: number, dir: -1 | 1) => {
    const j = i + dir;
    if (j < 0 || j >= draft.events.length) return;
    const n = draft.events.slice();
    [n[i], n[j]] = [n[j], n[i]];
    set({ events: n });
  };

  const save = async () => {
    const chk = prepareForSave(draft);
    setErrors(chk.errors);
    setNote('');
    if (chk.errors.length) return;
    setBusy(true);
    try {
      const changes: EventChange[] = importantChanges(saved, chk.data);
      await saveInvitationData(chk.data);
      if (changes.length) {
        const prev = await db.settings.get('infoChange');
        const open = prev && typeof prev.data.at === 'number' && prev.data.at > 0 && Array.isArray(prev.data.changes) ? (prev.data.changes as EventChange[]) : [];
        await app.saveSettings('infoChange', { at: Date.now(), changes: mergeChanges(open, changes) });
      }
      loaded.current = JSON.stringify(chk.data);
      setDraft(chk.data);
      setTick((n) => n + 1);
      setNote(changes.length ? t('सेभ भयो। सबै पाहुनाका link मा नयाँ विवरण देखिन्छ। तल अपडेट सन्देश बनाउन सकिन्छ।') : t('सेभ भयो। सबै पाहुनाका link मा नयाँ विवरण देखिन्छ।'));
    } catch (e) {
      console.error(e);
      setNote(t('सेभ हुन सकेन। इन्टरनेट वा लगइन जाँचेर फेरि प्रयास गर्नुहोस्।'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Header title={t('Wedding Information')} sub={t('विवाहको सबै जानकारी एकै ठाउँमा — यहीँबाट सबै निमन्त्रणामा')} />
      <main className="mx-auto max-w-2xl space-y-4 px-4 pb-6 pt-4">
        <p className="rounded-xl bg-ivory-100 px-3 py-2 text-sm text-maroon-900/80">{t('यहाँ सेभ गरेपछि सबै पाहुनाको आफ्नै (उही) link मा नयाँ विवरण देखिन्छ। पाहुनाको नाम, link र token कहिल्यै बदलिँदैनन्।')}</p>

        <UpdateNotice data={saved} />

        <Card title={t('वर र वधू')}>
          <div className="space-y-4">
            <Bi label={t('वरको नाम')} ne={draft.groomNe} en={draft.groomEn} onNe={(v) => set({ groomNe: v })} onEn={(v) => set({ groomEn: v })} />
            <Bi label={t('वधूको नाम')} ne={draft.brideNe} en={draft.brideEn} onNe={(v) => set({ brideNe: v })} onEn={(v) => set({ brideEn: v })} />
            <Bi label={t('वरका अभिभावक / परिवार')} ne={draft.groomFamilyNe} en={draft.groomFamilyEn} onNe={(v) => set({ groomFamilyNe: v })} onEn={(v) => set({ groomFamilyEn: v })} />
            <Bi label={t('वधूका अभिभावक / परिवार')} ne={draft.brideFamilyNe} en={draft.brideFamilyEn} onNe={(v) => set({ brideFamilyNe: v })} onEn={(v) => set({ brideFamilyEn: v })} />
          </div>
        </Card>

        <Card title={t('शीर्षक र निमन्त्रणा सन्देश')}>
          <div className="space-y-4">
            <One label={t('शुरुको श्लोक / शीर्षरेखा')}><input className={inputCls} value={draft.greeting} onChange={(e) => set({ greeting: e.target.value })} /></One>
            <Bi label={t('निमन्त्रणाको शीर्षक')} ne={draft.headingNe} en={draft.headingEn} onNe={(v) => set({ headingNe: v })} onEn={(v) => set({ headingEn: v })} />
            <Bi label={t('पहिलो पेजको छोटो वाक्य')} ne={draft.heroMessageNe} en={draft.heroMessageEn} onNe={(v) => set({ heroMessageNe: v })} onEn={(v) => set({ heroMessageEn: v })} multi />
            <Bi label={t('पूरा निमन्त्रणा सन्देश')} ne={draft.messageNe} en={draft.messageEn} onNe={(v) => set({ messageNe: v })} onEn={(v) => set({ messageEn: v })} multi />
          </div>
        </Card>

        <p className="px-1 text-lg font-semibold text-crimson-700">{t('कार्यक्रमहरू (विवाह, रिसेप्सन र अन्य)')}</p>
        {draft.events.length === 0 && <p className="rounded-xl bg-white px-4 py-4 text-maroon-900/70">{t('अहिले कुनै कार्यक्रम छैन।')}</p>}
        {draft.events.map((e, i) => {
          const days = e.bsYear && e.bsMonth ? daysInBsMonth(e.bsYear, e.bsMonth) : 32;
          const ad = e.bsYear && e.bsMonth && e.bsDay ? bsToAd(e.bsYear, e.bsMonth, e.bsDay) : '';
          return (
            <Card key={e.id}>
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="min-w-0 truncate text-lg font-semibold text-crimson-700">{e.titleNe || e.titleEn || t('नयाँ कार्यक्रम')}</h3>
                  <div className="flex shrink-0 gap-1.5">
                    <button type="button" className={btnSmall} onClick={() => move(i, -1)} disabled={i === 0} aria-label={t('माथि सार्नुहोस्')}><ArrowUp className="h-4 w-4" aria-hidden="true" /></button>
                    <button type="button" className={btnSmall} onClick={() => move(i, 1)} disabled={i === draft.events.length - 1} aria-label={t('तल सार्नुहोस्')}><ArrowDown className="h-4 w-4" aria-hidden="true" /></button>
                  </div>
                </div>
                <Bi label={t('कार्यक्रमको नाम')} ne={e.titleNe} en={e.titleEn} onNe={(v) => setEv(e.id, { titleNe: v })} onEn={(v) => setEv(e.id, { titleEn: v })} />
                <fieldset>
                  <legend className="mb-1 text-base font-medium">{t('मिति (नेपाली / BS)')}</legend>
                  <div className="grid grid-cols-3 gap-2">
                    <select className={inputCls} aria-label={t('साल')} value={e.bsYear || ''} onChange={(x) => setBs(e, { bsYear: Number(x.target.value) || 0 })}><option value="">{t('साल')}</option>{BS_YEARS.map((y) => <option key={y} value={y}>{y}</option>)}</select>
                    <select className={inputCls} aria-label={t('महिना')} value={e.bsMonth || ''} onChange={(x) => setBs(e, { bsMonth: Number(x.target.value) || 0 })}><option value="">{t('महिना')}</option>{BS_MONTHS_NE.map((m, k) => <option key={m} value={k + 1}>{m} ({BS_MONTHS_EN[k]})</option>)}</select>
                    <select className={inputCls} aria-label={t('गते')} value={e.bsDay || ''} onChange={(x) => setBs(e, { bsDay: Number(x.target.value) || 0 })}><option value="">{t('गते')}</option>{Array.from({ length: days }, (_, k) => k + 1).map((d) => <option key={d} value={d}>{d}</option>)}</select>
                  </div>
                  <p className="mt-2 rounded-lg bg-ivory-100 px-3 py-2 text-sm">{ad ? t('English (AD) मिति: {d} — आफैँ हिसाब भयो', { d: formatAdDate(ad, 'en') }) : t('महिना र गते छानेपछि English (AD) मिति आफैँ देखिन्छ।')}</p>
                </fieldset>
                <One label={t('कार्यक्रम सुरु हुने समय (नेपाल समय)')}><input className={inputCls} type="time" value={e.ceremonyTime} onChange={(x) => setEv(e.id, { ceremonyTime: x.target.value })} /></One>
                <Bi label={t('शुभ लग्न / मुहूर्त')} ne={e.lagnaNe} en={e.lagnaEn} onNe={(v) => setEv(e.id, { lagnaNe: v })} onEn={(v) => setEv(e.id, { lagnaEn: v })} />
                <Bi label={t('स्थानको नाम')} ne={e.venueNe} en={e.venueEn} onNe={(v) => setEv(e.id, { venueNe: v })} onEn={(v) => setEv(e.id, { venueEn: v })} />
                <Bi label={t('पूरा ठेगाना')} ne={e.addressNe} en={e.addressEn} onNe={(v) => setEv(e.id, { addressNe: v })} onEn={(v) => setEv(e.id, { addressEn: v })} multi />
                <One label={t('Google Maps link')}><input className={inputCls} type="url" inputMode="url" autoCapitalize="none" placeholder="https://maps.app.goo.gl/…" value={e.mapUrl} onChange={(x) => setEv(e.id, { mapUrl: x.target.value })} /></One>
                <label className="flex min-h-11 items-center gap-3"><input type="radio" name="countdown" className="h-5 w-5" checked={draft.countdownEventId === e.id} onChange={() => set({ countdownEventId: e.id })} /><span>{t('यो कार्यक्रमको Countdown देखाउने')}</span></label>
                {confirmDel === e.id ? (
                  <div className="flex flex-wrap items-center gap-2 rounded-xl border border-crimson-600/40 bg-crimson-600/10 p-3">
                    <span className="mr-auto text-crimson-700">{t('पक्का हटाउने?')}</span>
                    <button type="button" className={`${btnSmall} border-crimson-700 bg-crimson-700 text-ivory-50`} onClick={() => { const n = draft.events.filter((x) => x.id !== e.id); set({ events: n, countdownEventId: draft.countdownEventId === e.id ? n[0]?.id ?? '' : draft.countdownEventId }); setConfirmDel(''); }}>{t('हो')}</button>
                    <button type="button" className={btnSmall} onClick={() => setConfirmDel('')}>{t('होइन')}</button>
                  </div>
                ) : <button type="button" className={`${btnSmall} text-crimson-700`} onClick={() => setConfirmDel(e.id)}><Trash2 className="h-4 w-4" aria-hidden="true" />{t('कार्यक्रम हटाउनुहोस्')}</button>}
              </div>
            </Card>
          );
        })}
        <button type="button" className={`${btnGhost} w-full`} onClick={() => { const e = emptyEvent(); set({ events: [...draft.events, e], countdownEventId: draft.countdownEventId || e.id }); }}><Plus className="h-5 w-5" aria-hidden="true" />{t('नयाँ कार्यक्रम थप्नुहोस्')}</button>

        <Card title={t('सम्पर्क')}>
          <div className="space-y-3">
            <One label={t('सम्पर्क व्यक्तिको नाम')}><input className={inputCls} value={draft.contactName} onChange={(e) => set({ contactName: e.target.value })} /></One>
            <One label={t('सम्पर्क फोन')}><input className={inputCls} type="tel" inputMode="tel" value={draft.contactPhone} onChange={(e) => set({ contactPhone: e.target.value })} /></One>
          </div>
        </Card>

        <Card title={t('परिवारका आशीर्वाद')}>
          <div className="space-y-4">
            {draft.blessings.length === 0 && <p className="text-maroon-900/65">{t('अहिले कोही छैन।')}</p>}
            {draft.blessings.map((b) => (
              <div key={b.id} className="space-y-3 rounded-xl border border-gold-500/40 p-3">
                <Bi label={t('नाम')} ne={b.nameNe} en={b.nameEn} onNe={(v) => setBl(b.id, { nameNe: v })} onEn={(v) => setBl(b.id, { nameEn: v })} />
                <Bi label={t('नाता')} ne={b.relationNe} en={b.relationEn} onNe={(v) => setBl(b.id, { relationNe: v })} onEn={(v) => setBl(b.id, { relationEn: v })} />
                <Bi label={t('समूह (शीर्षक)')} ne={b.groupNe} en={b.groupEn} onNe={(v) => setBl(b.id, { groupNe: v })} onEn={(v) => setBl(b.id, { groupEn: v })} />
                <Bi label={t('आशीर्वाद')} ne={b.messageNe} en={b.messageEn} onNe={(v) => setBl(b.id, { messageNe: v })} onEn={(v) => setBl(b.id, { messageEn: v })} multi />
                <button type="button" className={`${btnSmall} text-crimson-700`} onClick={() => set({ blessings: draft.blessings.filter((x) => x.id !== b.id) })}><Trash2 className="h-4 w-4" aria-hidden="true" />{t('हटाउनुहोस्')}</button>
              </div>
            ))}
            <button type="button" className={`${btnGhost} w-full`} onClick={() => set({ blessings: [...draft.blessings, emptyBlessing()] })}><Plus className="h-5 w-5" aria-hidden="true" />{t('आशीर्वाद थप्नुहोस्')}</button>
            <p className="text-sm text-maroon-900/60">{t('फोटो र फन्ट "डिजाइन" ट्याबबाट मिलाउनुहोस्।')} <button type="button" className="underline" onClick={onDesign}>{t('डिजाइन खोल्नुहोस्')}</button></p>
          </div>
        </Card>

        {errors.length > 0 && <ul className="space-y-1 rounded-xl border border-crimson-600/40 bg-crimson-600/10 p-3 text-crimson-700" role="alert">{errors.map((x) => <li key={x}>{x}</li>)}</ul>}
        {note && <p className="rounded-xl bg-ivory-100 px-3 py-2" role="status">{note}</p>}

        <div className="sticky bottom-20 z-20 space-y-2 rounded-2xl border border-gold-500/60 bg-ivory-50/95 p-3 backdrop-blur">
          <button type="button" className={`${btnPrimary} w-full`} disabled={busy || !dirty} onClick={() => void save()}><Save className="h-5 w-5" aria-hidden="true" />{dirty ? t('सेभ गर्नुहोस्') : t('सबै सेभ भइसकेको छ')}</button>
          {dirty && <button type="button" className={`${btnGhost} w-full`} onClick={() => { setDraft(saved); loaded.current = JSON.stringify(saved); setErrors([]); }}>{t('परिवर्तन रद्द गर्नुहोस्')}</button>}
        </div>

        <Card title={t('Live Preview')}>
          <p className="mb-2 text-sm text-maroon-900/65">{t('Preview ले सेभ गरिएको पछिल्लो जानकारी देखाउँछ।')}</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={btnSmall} onClick={() => setShowPrev((v) => !v)}><Eye className="h-4 w-4" aria-hidden="true" />{showPrev ? t('Preview लुकाउनुहोस्') : t('Preview हेर्नुहोस्')}</button>
            {showPrev && <><button type="button" className={btnSmall} onClick={() => setLang(lang === 'ne' ? 'en' : 'ne')}>{lang === 'ne' ? 'English' : 'नेपाली'}</button><button type="button" className={btnSmall} onClick={() => setTick((n) => n + 1)}>{t('Refresh')}</button><button type="button" className={btnSmall} onClick={() => setFull(true)}>{t('Full-screen')}</button></>}
          </div>
          {showPrev && <div className="mt-3"><InviteFrame src={previewUrl(base, null, { lang, skipOpening: true })} mode="mobile" fullscreen={full} onExit={() => setFull(false)} refreshKey={tick} title={t('निमन्त्रणा preview')} /></div>}
        </Card>
      </main>
    </>
  );
}

import { useEffect, useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Download, Eye, Loader2, MessageCircle, Plus, RotateCcw, Save, Send, TriangleAlert } from 'lucide-react';
import { db } from '../lib/db';
import { useApp } from '../lib/app';
import { useLang, type Lang } from '../lib/i18n';
import { downloadGuestCard, guestUrl, previewUrl, useCountryCode, useInviteBase } from '../lib/inviteApi';
import { carryOver, checkLink, DEFAULT_TEMPLATES, fillTemplate, type MsgVars, whatsappUrl } from '../lib/inviteMsg';
import { shareViaMessenger } from '../lib/messenger';
import { buildSalutation, normaliseName, normalisePhone } from '../lib/names';
import { INVITE_STATUSES, toInviteState, useRecords, type InviteState, type InviteStatus } from '../lib/records';
import type { Guest } from '../types';
import InviteFrame from './InviteFrame';
import { btnGhost, btnPrimary, btnSmall, Card, CopyButton, Field, Header, inputCls, Segmented } from './ui';

interface Draft { text: string; edited: boolean; vars: MsgVars; tpl: string }

const STATUS_LABEL: Record<InviteStatus, string> = { not_sent: 'पठाइएको छैन', ready: 'तयार', sent: 'पठाइयो', pending: 'पर्खँदै' };
const same = (a: MsgVars, b: MsgVars) => a.salutation === b.salutation && a.name === b.name && a.link === b.link;

export function varsFor(g: Guest, lang: Lang, base: string): MsgVars {
  const ne = g.salutationNe || g.nameNe || g.nameEn;
  const en = g.salutationEn || g.nameEn || g.nameNe;
  return { salutation: lang === 'ne' ? ne : en, name: lang === 'ne' ? g.nameNe || g.nameEn : g.nameEn || g.nameNe, link: guestUrl(base, g) };
}

/** "Send Personalized Invitation": pick a guest, get an editable message with their own link, share it yourself. Nothing is sent automatically. */
export default function SendView() {
  const app = useApp();
  const { t } = useLang();
  const guests = useLiveQuery(() => db.guests.orderBy('createdAt').toArray(), [], []);
  const states = useRecords('invitationStatus', toInviteState) ?? [];
  const saved = useLiveQuery(() => db.settings.get('messageTemplates'), []);
  const { base, configured } = useInviteBase();
  const cc = useCountryCode();

  const [sel, setSel] = useState('');
  const [q, setQ] = useState('');
  const [msgLang, setMsgLang] = useState<Lang>('ne');
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [showPreview, setShowPreview] = useState(false);
  const [full, setFull] = useState(false);
  const [tick, setTick] = useState(0);
  const [busyPng, setBusyPng] = useState(false);
  const [note, setNote] = useState('');
  const [manual, setManual] = useState(false);
  const [m, setM] = useState({ name: '', prefix: 'श्री', phone: '', group: '', max: 1 });
  const [mErr, setMErr] = useState('');

  const guest = guests.find((g) => g.id === sel) ?? null;
  const st: InviteState | undefined = guest ? states.find((s) => s.guestId === guest.id) : undefined;
  const status: InviteStatus = st?.status ?? 'not_sent';
  const template = (typeof saved?.data[msgLang] === 'string' && (saved.data[msgLang] as string).trim()) || DEFAULT_TEMPLATES[msgLang];
  const vars = useMemo(() => (guest ? varsFor(guest, msgLang, base) : null), [guest, msgLang, base]);
  const key = guest ? `${guest.id}|${msgLang}` : '';
  const draft = key ? drafts[key] : undefined;

  // Keep the message in step with the guest, link and template, but never throw away the admin's own edits.
  useEffect(() => {
    if (!key || !vars) return;
    setDrafts((all) => {
      const cur = all[key];
      const fresh = fillTemplate(template, vars);
      if (!cur) return { ...all, [key]: { text: fresh, edited: false, vars, tpl: template } };
      if (same(cur.vars, vars) && cur.tpl === template) return all;
      if (!cur.edited) return { ...all, [key]: { text: fresh, edited: false, vars, tpl: template } };
      return { ...all, [key]: { text: carryOver(cur.text, cur.vars, vars), edited: true, vars, tpl: template } };
    });
  }, [key, vars, template]);

  const text = draft?.text ?? (vars ? fillTemplate(template, vars) : '');
  const linkState = vars ? checkLink(text, vars.link) : 'missing';
  const filtered = guests.filter((g) => !q.trim() || normaliseName(g.nameNe || g.nameEn).includes(normaliseName(q)) || normaliseName(g.nameEn).includes(normaliseName(q)) || normalisePhone(g.phone).includes(normalisePhone(q) || '#'));

  const setText = (v: string) => vars && setDrafts((all) => ({ ...all, [key]: { text: v, edited: true, vars, tpl: template } }));
  const regenerate = () => vars && setDrafts((all) => ({ ...all, [key]: { text: fillTemplate(template, vars), edited: false, vars, tpl: template } }));

  const writeState = (g: Guest, patch: Partial<InviteState>) => {
    const cur = states.find((s) => s.guestId === g.id);
    const next = { status: cur?.status ?? 'not_sent', shareCount: cur?.shareCount ?? 0, lastSharedAt: cur?.lastSharedAt ?? '', updateNoticeAt: cur?.updateNoticeAt ?? '', ...patch };
    return app.saveRecord('invitationStatus', g.id, next);
  };
  /** Opening WhatsApp or copying is sharing ACTIVITY only. It never marks the invitation as delivered ("Sent"). */
  const noteShared = (g: Guest) => void writeState(g, { shareCount: (st?.shareCount ?? 0) + 1, lastSharedAt: new Date().toISOString(), status: status === 'not_sent' ? 'ready' : status });

  const saveTemplate = async () => {
    if (!vars) return;
    let tpl = text;
    if (vars.link) tpl = tpl.split(vars.link).join('{link}');
    if (vars.salutation) tpl = tpl.split(vars.salutation).join('{salutation}');
    else if (vars.name) tpl = tpl.split(vars.name).join('{name}');
    await app.saveSettings('messageTemplates', { ...(saved?.data ?? {}), [msgLang]: tpl });
    setNote(t('आफ्नो template सेभ भयो। अब अरू पाहुनाका लागि पनि यही प्रयोग हुन्छ।'));
  };
  const restoreDefault = async () => {
    const rest = { ...(saved?.data ?? {}) };
    delete rest[msgLang];
    await app.saveSettings('messageTemplates', rest);
    if (vars) setDrafts((all) => ({ ...all, [key]: { text: fillTemplate(DEFAULT_TEMPLATES[msgLang], vars), edited: false, vars, tpl: DEFAULT_TEMPLATES[msgLang] } }));
    setNote(t('सुरुको (default) template फर्कियो।'));
  };

  const makePng = async () => {
    if (!guest) return;
    setBusyPng(true);
    setNote('');
    try {
      await downloadGuestCard(guest, msgLang);
    } catch (e) {
      console.error(e);
      setNote(t('कार्ड बनाउन सकिएन। इन्टरनेट जाँचेर फेरि प्रयास गर्नुहोस्।'));
    } finally {
      setBusyPng(false);
    }
  };

  const addManual = async () => {
    const name = m.name.trim();
    if (!name) return setMErr(t('नाम चाहिन्छ।'));
    const dup = guests.find((g) => normaliseName(g.nameNe || g.nameEn) === normaliseName(name) || (normalisePhone(m.phone) && normalisePhone(g.phone) === normalisePhone(m.phone)));
    if (dup) {
      setSel(dup.id);
      setManual(false);
      setNote(t('यो पाहुना पहिले नै सूचीमा छ। नयाँ बनाइएन, पुरानै छानियो।'));
      return;
    }
    const latin = /^[ -~\s]+$/.test(name);
    const g = await app.addGuest({ nameNe: latin ? '' : name, nameEn: latin ? name : '', salutationNe: latin ? '' : buildSalutation(name, m.prefix), salutationEn: '', group: m.group.trim(), phone: m.phone.trim(), maxAttendees: Math.min(50, Math.max(1, Math.round(m.max) || 1)) });
    setSel(g.id);
    setManual(false);
    setM({ name: '', prefix: 'श्री', phone: '', group: '', max: 1 });
    setMErr('');
  };

  const sendMessenger = async () => {
    if (!guest || !vars) return;
    const r = await shareViaMessenger(vars.link);
    if (r === 'opened') noteShared(guest); // activity only, never "sent"
    setNote(r === 'opened' ? t('Messenger खुल्यो; त्यहाँ कसलाई पठाउने छान्नुहोस्। पठाएपछि "पठाइयो" थिच्नुहोस्।') : r === 'copied' ? t('Messenger खुलेन, त्यसैले link copy गरियो। Messenger खोलेर paste गर्नुहोस्।') : t('Link copy गर्न सकिएन। तलको link आफैँ copy गर्नुहोस्।'));
  };
  const wa = guest && vars ? whatsappUrl(guest.phone, text, cc) : '#';
  const stat = (s: InviteStatus) => t(STATUS_LABEL[s]);

  return (
    <>
      <Header title={t('Send Personalized Invitation')} sub={t('नाम छान्नुहोस् → सन्देश तयार → आफैँ पठाउनुहोस्')} />
      <main className="mx-auto max-w-2xl space-y-4 px-4 pt-4">
        {!configured && <p className="flex gap-2 rounded-xl bg-gold-400/30 px-3 py-2 text-sm text-maroon-900"><TriangleAlert className="h-5 w-5 shrink-0" aria-hidden="true" />{t('Invitation site को ठेगाना सेटिङमा राखिएको छैन; यो साइटको ठेगाना प्रयोग भइरहेको छ। असली ठेगाना "अरू → Sync र सेटिङ" मा राख्नुहोस्।')}</p>}

        <Card title={t('पाहुना')}>
          <div className="space-y-3">
            <input className={inputCls} type="search" placeholder={t('नाम वा फोनले खोज्नुहोस्')} aria-label={t('खोज्नुहोस्')} value={q} onChange={(e) => setQ(e.target.value)} />
            <select className={inputCls} aria-label={t('पाहुना छान्नुहोस्')} value={sel} onChange={(e) => { setSel(e.target.value); setNote(''); setShowPreview(false); }}>
              <option value="">{t('— पाहुना छान्नुहोस् —')}</option>
              {filtered.map((g) => {
                const s = states.find((x) => x.guestId === g.id)?.status ?? 'not_sent';
                return <option key={g.id} value={g.id}>{`${g.nameNe || g.nameEn}${g.group ? ` · ${g.group}` : ''} — ${t(STATUS_LABEL[s])}`}</option>;
              })}
            </select>
            <button type="button" className={btnSmall} onClick={() => setManual((v) => !v)}><Plus className="h-4 w-4" aria-hidden="true" />{t('नयाँ पाहुना हातैले राख्नुहोस्')}</button>
            {manual && (
              <div className="space-y-3 rounded-xl border border-gold-500/40 p-3">
                <div className="grid grid-cols-3 gap-2">
                  <Field label={t('उपाधि')}>
                    <select className={inputCls} value={m.prefix} onChange={(e) => setM({ ...m, prefix: e.target.value })}>
                      {['श्री', 'श्रीमान्', 'श्रीमती', 'सुश्री', ''].map((p) => <option key={p} value={p}>{p || t('(कुनै होइन)')}</option>)}
                    </select>
                  </Field>
                  <div className="col-span-2"><Field label={t('नाम')}><input className={inputCls} value={m.name} onChange={(e) => setM({ ...m, name: e.target.value })} /></Field></div>
                </div>
                <Field label={t('फोन')} hint={t('अन्तर्राष्ट्रिय रूपमा लेख्दा राम्रो, जस्तै +97798XXXXXXXX')}><input className={inputCls} type="tel" inputMode="tel" value={m.phone} onChange={(e) => setM({ ...m, phone: e.target.value })} /></Field>
                <div className="grid grid-cols-2 gap-2">
                  <Field label={t('समूह')}><input className={inputCls} value={m.group} onChange={(e) => setM({ ...m, group: e.target.value })} /></Field>
                  <Field label={t('बढीमा जना')}><input className={inputCls} type="number" min={1} max={50} value={m.max} onChange={(e) => setM({ ...m, max: Number(e.target.value) })} /></Field>
                </div>
                <p className="text-sm text-maroon-900/65">{t('यसले पाहुना सूचीमा थप्छ र उसको आफ्नै private link बनाउँछ (डुप्लिकेट बनाउँदैन)।')}</p>
                {mErr && <p className="text-crimson-700" role="alert">{mErr}</p>}
                <button type="button" className={`${btnPrimary} w-full`} onClick={() => void addManual()}>{t('सूचीमा थप्नुहोस् र link बनाउनुहोस्')}</button>
              </div>
            )}
          </div>
        </Card>

        {guest && vars && (
          <Card>
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate text-lg font-semibold">{guest.nameNe || guest.nameEn}</p>
                <p className="text-sm text-maroon-900/60">{t('Personal invitation')}{guest.phone ? ` · ${guest.phone}` : ''}</p>
              </div>
              <span className={`shrink-0 rounded-full px-3 py-1 text-sm ${status === 'sent' ? 'bg-green-100 text-green-800' : status === 'ready' ? 'bg-gold-400/40 text-maroon-900' : status === 'pending' ? 'bg-ivory-200 text-maroon-900' : 'bg-crimson-600/10 text-crimson-700'}`}>{stat(status)}</span>
            </div>

            <div className="mt-3"><Segmented label={t('सन्देशको भाषा')} value={msgLang} onChange={setMsgLang} options={[{ v: 'ne', label: 'नेपाली' }, { v: 'en', label: 'English' }]} /></div>

            <label className="mt-3 block">
              <span className="mb-1 block text-sm text-maroon-900/65">{t('तयार भएको सन्देश (जे पनि सम्पादन गर्न सकिन्छ)')}</span>
              <textarea className={`${inputCls} min-h-56 leading-relaxed`} value={text} onChange={(e) => setText(e.target.value)} aria-label={t('सन्देश')} />
            </label>

            {linkState !== 'ok' && (
              <p className="mt-2 flex gap-2 rounded-xl bg-crimson-600/10 px-3 py-2 text-sm text-crimson-700" role="alert">
                <TriangleAlert className="h-5 w-5 shrink-0" aria-hidden="true" />
                {linkState === 'different' ? t('सन्देशको link यो पाहुनाको आधिकारिक personal link सँग मिलेन। पाहुनाले RSVP गर्न नसक्न सक्छ। "Regenerate" थिच्नुहोस्।') : t('सन्देशमा यो पाहुनाको personal link छैन। "Regenerate" थिच्नुहोस्।')}
              </p>
            )}
            {draft?.edited && <p className="mt-2 text-sm text-maroon-900/60">{t('तपाईंले सन्देश सम्पादन गर्नुभएको छ। नाम वा link बदलिए पनि तपाईंका शब्द सुरक्षित रहन्छन्।')}</p>}

            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" className={btnSmall} onClick={regenerate}><RotateCcw className="h-4 w-4" aria-hidden="true" />{t('Regenerate')}</button>
              <button type="button" className={btnSmall} onClick={() => void saveTemplate()}><Save className="h-4 w-4" aria-hidden="true" />{t('यो मेरो template बनाउनुहोस्')}</button>
              <button type="button" className={btnSmall} onClick={() => void restoreDefault()}>{t('Default फर्काउनुहोस्')}</button>
            </div>

            <div className="mt-4 space-y-2">
              <a href={wa} target="_blank" rel="noopener noreferrer" onClick={() => noteShared(guest)} className={`${btnPrimary} w-full !bg-green-700 hover:!bg-green-800`}>
                <MessageCircle className="h-5 w-5" aria-hidden="true" />
                {t('WhatsApp बाट पठाउनुहोस्')}
              </a>
              <p className="text-center text-xs text-maroon-900/55">{guest.phone ? t('WhatsApp खुल्छ; पठाउन तपाईंले आफैँ थिच्नुपर्छ। आफैँ पठाइँदैन।') : t('यो पाहुनाको फोन छैन; WhatsApp ले कसलाई पठाउने भनेर सोध्छ।')}</p>
              <button type="button" onClick={() => void sendMessenger()} className={`${btnPrimary} w-full !bg-blue-700 hover:!bg-blue-800`} data-testid="send-messenger">
                <Send className="h-5 w-5" aria-hidden="true" />
                {t('Messenger बाट पठाउनुहोस्')}
              </button>
              <p className="text-center text-xs text-maroon-900/55">{t('Messenger मा पाहुनाको personal link जान्छ र कसलाई पठाउने तपाईंले Messenger भित्रै छान्नुहुन्छ। (Facebook ले सन्देशको अरू शब्द पहिले नै भर्न दिँदैन।)')}</p>
              <CopyButton className={`${btnGhost} w-full`} text={text} label={t('Message Copy गर्नुहोस्')} doneLabel={t('Copy भयो ✓')} />
              <CopyButton className={`${btnGhost} w-full`} text={vars.link} label={t('Personal invitation link copy गर्नुहोस्')} doneLabel={t('Copy भयो ✓')} />
              <button type="button" className={`${btnGhost} w-full`} onClick={() => setShowPreview((v) => !v)}><Eye className="h-5 w-5" aria-hidden="true" />{showPreview ? t('Preview लुकाउनुहोस्') : t('Personalized invitation preview')}</button>
              <button type="button" className={`${btnGhost} w-full`} disabled={busyPng} onClick={() => void makePng()}>
                {busyPng ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> : <Download className="h-5 w-5" aria-hidden="true" />}
                {t('Personalized PNG card डाउनलोड')}
              </button>
            </div>
            {note && <p className="mt-3 rounded-xl bg-ivory-100 px-3 py-2 text-sm" role="status">{note}</p>}

            <div className="mt-4 border-t border-gold-500/30 pt-3">
              <p className="mb-2 font-medium">{t('Invitation स्थिति (तपाईंले आफैँ अपडेट गर्नुहोस्)')}</p>
              <Segmented label={t('Invitation स्थिति')} value={status} onChange={(s) => void writeState(guest, { status: s })} options={INVITE_STATUSES.map((s) => ({ v: s, label: t(STATUS_LABEL[s]) }))} />
              <p className="mt-2 text-sm text-maroon-900/60">
                {t('WhatsApp खोलेको {n} पटक{when}। यो पठाइएको प्रमाण होइन; "पठाइयो" तपाईंले आफैँ छान्नुहोस्।', { n: st?.shareCount ?? 0, when: st?.lastSharedAt ? ` (${new Date(st.lastSharedAt).toLocaleString()})` : '' })}
              </p>
            </div>
          </Card>
        )}

        {guest && showPreview && (
          <>
            <InviteFrame src={previewUrl(base, guest, { lang: msgLang, skipOpening: true })} mode="mobile" fullscreen={full} onExit={() => setFull(false)} refreshKey={tick} title={t('निमन्त्रणा preview')} />
            <div className="flex justify-center gap-2">
              <button type="button" className={btnSmall} onClick={() => setTick((n) => n + 1)}>{t('Refresh')}</button>
              <button type="button" className={btnSmall} onClick={() => setFull(true)}>{t('Full-screen')}</button>
            </div>
          </>
        )}
      </main>
    </>
  );
}

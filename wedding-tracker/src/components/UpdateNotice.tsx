import { useEffect, useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Download, MessageCircle } from 'lucide-react';
import type { InvitationData } from '@invite/types/invitation';
import { useApp } from '../lib/app';
import { db } from '../lib/db';
import { useLang, type Lang } from '../lib/i18n';
import { changeLines, fillUpdate, UPDATE_TEMPLATES, type EventChange } from '../lib/infoChange';
import { downloadGuestCard, guestUrl, useCountryCode, useInviteBase } from '../lib/inviteApi';
import { whatsappUrl } from '../lib/inviteMsg';
import { toInviteState, useRecords } from '../lib/records';
import type { Guest } from '../types';
import { btnGhost, btnSmall, Card, CopyButton, Segmented } from './ui';

/** After important details change: build updated messages for guests who already received an invitation. Nothing is sent automatically. */
export default function UpdateNotice({ data }: { data: InvitationData }) {
  const app = useApp();
  const { t } = useLang();
  const pending = useLiveQuery(() => db.settings.get('infoChange'), []);
  const guests = useLiveQuery(() => db.guests.orderBy('createdAt').toArray(), [], []);
  const states = useRecords('invitationStatus', toInviteState) ?? [];
  const { base } = useInviteBase();
  const cc = useCountryCode();
  const [lang, setLang] = useState<Lang>('ne');
  const [tpl, setTpl] = useState<Record<Lang, string>>(UPDATE_TEMPLATES);
  const [picked, setPicked] = useState<Set<string> | null>(null);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState('');

  const at = typeof pending?.data.at === 'number' ? pending.data.at : 0;
  const changes = useMemo(() => (Array.isArray(pending?.data.changes) ? (pending.data.changes as EventChange[]) : []), [pending]);
  const stOf = (g: Guest) => states.find((s) => s.guestId === g.id);
  /** Already received an invitation = marked sent/pending, or WhatsApp/copy was used for them. */
  const received = guests.filter((g) => { const s = stOf(g); return s && (s.status === 'sent' || s.status === 'pending' || s.shareCount > 0); });
  const notYet = guests.length - received.length;
  const done = (g: Guest) => (stOf(g)?.updateNoticeAt ?? '') !== '' && new Date(stOf(g)!.updateNoticeAt).getTime() >= at;

  useEffect(() => { setPicked(null); }, [at]);
  if (!at || changes.length === 0) return null;
  const sel = picked ?? new Set(received.filter((g) => !done(g)).map((g) => g.id));
  const toggle = (id: string) => { const n = new Set(sel); if (n.has(id)) n.delete(id); else n.add(id); setPicked(n); };
  const lines = changeLines(lang, changes, data);
  const msgFor = (g: Guest) => fillUpdate(tpl[lang], { salutation: lang === 'ne' ? g.salutationNe || g.nameNe || g.nameEn : g.salutationEn || g.nameEn || g.nameNe, link: guestUrl(base, g), changes: lines });
  const mark = (g: Guest) => {
    const s = stOf(g);
    void app.saveRecord('invitationStatus', g.id, { status: s?.status ?? 'ready', shareCount: s?.shareCount ?? 0, lastSharedAt: s?.lastSharedAt ?? '', updateNoticeAt: new Date().toISOString() });
  };

  return (
    <Card title={t('महत्त्वपूर्ण जानकारी बदलियो')}>
      <pre className="whitespace-pre-wrap rounded-xl bg-gold-400/20 p-3 font-sans text-sm" lang={lang}>{lines}</pre>
      <p className="mt-3 text-sm text-maroon-900/75">{t('सबै पाहुनाले आफ्नै पुरानै link खोल्दा नयाँ विवरण आफैँ देख्छन्। तर पहिले पठाइसकेका लिखित सन्देश र डाउनलोड गरिएका PNG कार्ड आफैँ बदलिँदैनन्; तिनका लागि तल नयाँ सन्देश/PNG बनाउनुहोस्।')}</p>
      {notYet > 0 && <p className="mt-1 text-sm text-maroon-900/60">{t('{n} जनालाई अझै निमन्त्रणा पठाइएको छैन; उनीहरूले सुरुदेखि नयाँ विवरण नै पाउँछन्।', { n: notYet })}</p>}

      <div className="mt-3"><Segmented label={t('सन्देशको भाषा')} value={lang} onChange={setLang} options={[{ v: 'ne', label: 'नेपाली' }, { v: 'en', label: 'English' }]} /></div>
      <label className="mt-3 block">
        <span className="mb-1 block text-sm text-maroon-900/65">{t('अपडेट सन्देश (सम्पादन गर्न सकिन्छ; {salutation}, {changes}, {link} आफैँ भरिन्छन्)')}</span>
        <textarea className="min-h-48 w-full rounded-xl border border-gold-500/60 bg-white p-3 leading-relaxed" value={tpl[lang]} lang={lang} onChange={(e) => setTpl({ ...tpl, [lang]: e.target.value })} />
      </label>
      <button type="button" className={`${btnSmall} mt-2`} onClick={() => setTpl({ ...tpl, [lang]: UPDATE_TEMPLATES[lang] })}>{t('Default फर्काउनुहोस्')}</button>

      <p className="mb-1 mt-4 font-medium">{t('कसलाई अपडेट पठाउने? (तपाईं छान्नुहोस्)')}</p>
      {received.length === 0 ? <p className="text-sm text-maroon-900/60">{t('अहिलेसम्म कसैलाई पठाएको चिनो लागेको छैन।')}</p> : (
        <>
          <div className="mb-2 flex gap-2">
            <button type="button" className={btnSmall} onClick={() => setPicked(new Set(received.map((g) => g.id)))}>{t('सबै छान्नुहोस्')}</button>
            <button type="button" className={btnSmall} onClick={() => setPicked(new Set())}>{t('कसैलाई होइन')}</button>
          </div>
          <ul className="space-y-3">
            {received.map((g) => (
              <li key={g.id} className="rounded-xl border border-gold-500/40 p-3">
                <label className="flex min-h-11 items-center gap-3">
                  <input type="checkbox" className="h-6 w-6" checked={sel.has(g.id)} onChange={() => toggle(g.id)} />
                  <span className="min-w-0 flex-1"><span className="block truncate font-medium">{g.nameNe || g.nameEn}</span>{done(g) && <span className="block text-sm text-green-800">{t('अपडेट सन्देश खोलिसकियो ✓')}</span>}</span>
                </label>
                {sel.has(g.id) && (
                  <div className="mt-2 space-y-2">
                    <pre className="max-h-40 overflow-auto whitespace-pre-wrap rounded-lg bg-ivory-100 p-2 font-sans text-sm" lang={lang}>{msgFor(g)}</pre>
                    <div className="flex flex-wrap gap-2">
                      <a className={`${btnSmall} !border-green-700 !bg-green-700 text-white`} href={whatsappUrl(g.phone, msgFor(g), cc)} target="_blank" rel="noopener noreferrer" onClick={() => mark(g)}><MessageCircle className="h-4 w-4" aria-hidden="true" />WhatsApp</a>
                      <CopyButton text={msgFor(g)} label={t('Message copy')} doneLabel={t('Copy भयो ✓')} />
                      <button type="button" className={btnSmall} disabled={busy === g.id} onClick={() => { setBusy(g.id); void downloadGuestCard(g, lang).finally(() => setBusy('')); }}><Download className="h-4 w-4" aria-hidden="true" />{t('नयाँ PNG कार्ड')}</button>
                    </div>
                  </div>
                )}
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-maroon-900/55">{t('WhatsApp खुल्छ; पठाउन तपाईंले आफैँ थिच्नुपर्छ। आफैँ पठाइँदैन।')}</p>
        </>
      )}

      <div className="mt-4 border-t border-gold-500/30 pt-3">
        {confirm ? (
          <div className="flex flex-wrap items-center gap-2 rounded-xl border border-crimson-600/40 bg-crimson-600/10 p-3">
            <span className="mr-auto text-crimson-700">{t('यो सम्झना हटाउने?')}</span>
            <button type="button" className={`${btnSmall} border-crimson-700 bg-crimson-700 text-ivory-50`} onClick={() => void app.saveSettings('infoChange', { at: 0, changes: [] }).then(() => setConfirm(false))}>{t('हो')}</button>
            <button type="button" className={btnSmall} onClick={() => setConfirm(false)}>{t('होइन')}</button>
          </div>
        ) : <button type="button" className={`${btnGhost} w-full`} onClick={() => setConfirm(true)}>{t('अपडेट पठाउने काम सकियो')}</button>}
      </div>
    </Card>
  );
}

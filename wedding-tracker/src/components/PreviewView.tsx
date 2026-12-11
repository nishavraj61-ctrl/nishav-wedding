import { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { ExternalLink, Maximize2, RefreshCw } from 'lucide-react';
import { db } from '../lib/db';
import { useLang, type Lang } from '../lib/i18n';
import { guestUrl, previewUrl, useInviteBase } from '../lib/inviteApi';
import InviteFrame, { isEmbedded } from './InviteFrame';
import { btnGhost, btnSmall, Card, CopyButton, Field, Header, inputCls, Segmented } from './ui';

/** Full live preview of the real invitation, general or personalised for a chosen guest. */
export default function PreviewView() {
  const { t } = useLang();
  const guests = useLiveQuery(() => db.guests.orderBy('createdAt').toArray(), [], []);
  const { base } = useInviteBase();
  const [guestId, setGuestId] = useState('');
  const [lang, setLang] = useState<Lang>('ne');
  const [mode, setMode] = useState<'mobile' | 'wide'>('mobile');
  const [skip, setSkip] = useState(false);
  const [full, setFull] = useState(false);
  const [tick, setTick] = useState(0);
  const guest = guests.find((g) => g.id === guestId) ?? null;
  const src = useMemo(() => previewUrl(base, guest, { lang, skipOpening: skip }), [base, guest, lang, skip]);

  return (
    <>
      <Header title={t('Live Preview')} sub={t('असली निमन्त्रणा, जस्तो पाहुनाले देख्छन्')} />
      <main className="mx-auto max-w-2xl space-y-4 px-4 pt-4">
        <Card>
          <div className="space-y-3">
            <Field label={t('कसको निमन्त्रणा हेर्ने?')}>
              <select className={inputCls} value={guestId} onChange={(e) => setGuestId(e.target.value)}>
                <option value="">{t('सामान्य निमन्त्रणा (कुनै नाम बिना)')}</option>
                {guests.map((g) => (
                  <option key={g.id} value={g.id}>{g.nameNe || g.nameEn}{g.group ? ` · ${g.group}` : ''}</option>
                ))}
              </select>
            </Field>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              <Segmented label={t('निमन्त्रणाको भाषा')} value={lang} onChange={setLang} options={[{ v: 'ne', label: 'नेपाली' }, { v: 'en', label: 'English' }]} />
              <Segmented label={t('स्क्रिन')} value={mode} onChange={setMode} options={[{ v: 'mobile', label: t('मोबाइल') }, { v: 'wide', label: t('फराकिलो') }]} />
            </div>
            <label className="flex min-h-11 items-center gap-2">
              <input type="checkbox" className="h-5 w-5" checked={skip} onChange={(e) => setSkip(e.target.checked)} />
              <span>{t('सुरुको पर्दा (opening animation) छोडेर हेर्ने')}</span>
            </label>
            <div className="flex flex-wrap gap-2">
              <button type="button" className={btnSmall} onClick={() => setTick((n) => n + 1)}><RefreshCw className="h-4 w-4" aria-hidden="true" />{t('Refresh')}</button>
              <button type="button" className={btnSmall} onClick={() => setFull(true)}><Maximize2 className="h-4 w-4" aria-hidden="true" />{t('Full-screen')}</button>
              {!isEmbedded() && <a className={btnSmall} href={src} target="_blank" rel="noopener noreferrer"><ExternalLink className="h-4 w-4" aria-hidden="true" />{t('नयाँ ट्याबमा')}</a>}
            </div>
          </div>
        </Card>

        {guest && (
          <Card title={t('पाहुनाको विवरण जाँच्नुहोस्')}>
            <dl className="space-y-1 text-sm">
              <div><dt className="inline text-maroon-900/60">{t('कार्डमा नाम (नेपाली)')}: </dt><dd className="inline font-semibold">{guest.salutationNe || '—'}</dd></div>
              <div><dt className="inline text-maroon-900/60">{t('कार्डमा नाम (English)')}: </dt><dd className="inline font-semibold">{guest.salutationEn || '—'}</dd></div>
              <div><dt className="inline text-maroon-900/60">{t('बढीमा जना')}: </dt><dd className="inline font-semibold">{guest.maxAttendees}</dd></div>
            </dl>
            <p className="mt-2 break-all rounded-lg bg-ivory-100 px-3 py-2 text-sm">{guestUrl(base, guest)}</p>
            <div className="mt-2"><CopyButton text={guestUrl(base, guest)} label={t('Link copy गर्नुहोस्')} doneLabel={t('Copy भयो ✓')} /></div>
          </Card>
        )}

        <InviteFrame src={src} mode={mode} fullscreen={full} onExit={() => setFull(false)} refreshKey={tick} title={t('निमन्त्रणा preview')} />
        <p className="text-center text-sm text-maroon-900/60">{t('Preview ले visit गन्ती, RSVP, उपस्थिति वा भाषा केही पनि परिवर्तन गर्दैन। Preview का लागि इन्टरनेट चाहिन्छ।')}</p>
        <button type="button" className={`${btnGhost} w-full`} onClick={() => setFull(true)}><Maximize2 className="h-5 w-5" aria-hidden="true" />{t('Full-screen हेर्नुहोस्')}</button>
      </main>
    </>
  );
}

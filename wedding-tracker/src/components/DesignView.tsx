import { ExternalLink } from 'lucide-react';
import { useLang } from '../lib/i18n';
import { useInviteBase } from '../lib/inviteApi';
import { btnSmall, Card, Header } from './ui';
import { frameSource, isEmbedded } from './InviteFrame';

/** The invitation's own editor (names, dates, venue, photos, blessings, fonts), opened inside the Tracker. */
export default function DesignView() {
  const { t } = useLang();
  const { base } = useInviteBase();
  const src = `${base}/admin`;
  return (
    <>
      <Header title={t('Invitation Design')} sub={t('निमन्त्रणाको सामग्री र डिजाइन सम्पादन')} />
      <main className="mx-auto max-w-2xl space-y-3 px-4 pt-4">
        <Card>
          <p className="text-sm text-maroon-900/75">{t('यो निमन्त्रणाको असली editor हो। सेभ गरेपछि "Live Preview" मा नयाँ डिजाइन देखिन्छ। Editor को आफ्नै लगइन चाहिन्छ (उही admin Email/Password)।')}</p>
          {!isEmbedded() && <a className={`${btnSmall} mt-3`} href={src} target="_blank" rel="noopener noreferrer"><ExternalLink className="h-4 w-4" aria-hidden="true" />{t('नयाँ ट्याबमा खोल्नुहोस्')}</a>}
        </Card>
        <div className="overflow-hidden rounded-xl border-2 border-gold-500" style={{ height: '78dvh' }}>
          <iframe {...frameSource(src)} title={t('Invitation Design')} className="h-full w-full border-0 bg-white" />
        </div>
      </main>
    </>
  );
}

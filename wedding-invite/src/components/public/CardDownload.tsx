import { useEffect, useState } from 'react';
import { Download, Loader2, MessageCircle } from 'lucide-react';
import { renderCardPng } from '../../lib/cardImage';
import { useLang } from '../../lib/lang';
import type { InvitationData } from '../../types/invitation';
import Reveal from './Reveal';
import SectionTitle from './SectionTitle';

/** Builds the guest's own card image in the browser. Nothing is uploaded. */
export default function CardDownload({ data, salutation }: { data: InvitationData; salutation: string }) {
  const { t, nm, num, lang } = useLang();
  const [made, setMade] = useState<{ url: string; key: string; blob: Blob } | null>(null);
  // an image made in another language or for other details is out of date, so it is not shown
  const key = `${lang}|${salutation}|${data.groomNe}|${data.brideNe}`;
  const url = made && made.key === key ? made.url : '';
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(
    () => () => {
      if (made) URL.revokeObjectURL(made.url);
    },
    [made],
  );

  const make = async () => {
    setBusy(true);
    setFailed(false);
    try {
      const blob = await renderCardPng(data, salutation, { lang, t, nm, num });
      setMade({ url: URL.createObjectURL(blob), key, blob });
    } catch (err) {
      console.error(err);
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };

  const shareText = t(
    `${salutation} — ${nm(data.groomNe, data.groomEn)} र ${nm(data.brideNe, data.brideEn)} को विवाह निमन्त्रणा 🙏`,
    `${salutation} — wedding invitation of ${nm(data.groomNe, data.groomEn)} & ${nm(data.brideNe, data.brideEn)} 🙏`,
  );

  const downloadJpg = async () => {
    try {
      const blob = await renderCardPng(data, salutation, { lang, t, nm, num }, 'jpg');
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'wedding-keepsake-card.jpg';
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    } catch (err) {
      console.error(err);
      setFailed(true);
    }
  };

  // iPhone/Android: share the card image itself to WhatsApp; otherwise open WhatsApp with the text
  const shareWhatsApp = async () => {
    if (made) {
      const file = new File([made.blob], 'wedding-keepsake-card.png', { type: 'image/png' });
      try {
        if (navigator.canShare?.({ files: [file] })) {
          await navigator.share({ files: [file], text: shareText });
          return;
        }
      } catch (err) {
        if ((err as Error).name === 'AbortError') return;
      }
    }
    window.open(`https://wa.me/?text=${encodeURIComponent(`${shareText}\n${window.location.origin}/memories`)}`, '_blank', 'noopener');
  };

  return (
    <section className="paper-lattice bg-ivory-50 px-6 py-16 text-center">
      <Reveal>
        <SectionTitle title={t('तपाईंको सम्झनाको कार्ड', 'Your keepsake card')} subtitle={t('Your card', 'तपाईंको कार्ड')} />
        <p className="font-body mx-auto mb-6 max-w-sm text-lg text-maroon-900/80">{t('आफ्नो नाम, दुला-दुलही र QR कोड भएको सम्झनाको कार्ड सुरक्षित राख्नुहोस् वा पठाउनुहोस्।', 'Keep or share a collectible card with your name, the couple and a QR code to our wedding memories.')}</p>
        {url ? (
          <div className="mx-auto max-w-xs">
            <img src={url} alt={salutation} className="w-full rounded-lg border border-gold-500 shadow-lg" />
            <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
              <a href={url} download="wedding-keepsake-card.png" className="btn-royal font-body inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-crimson-700 px-6 text-lg text-ivory-50">
                <Download className="h-5 w-5" aria-hidden="true" />
                {t('PNG डाउनलोड', 'Download PNG')}
              </a>
              <button type="button" onClick={() => void downloadJpg()} className="font-body inline-flex min-h-12 items-center justify-center gap-2 rounded-full border border-gold-500 bg-ivory-50 px-6 text-lg text-maroon-900">
                <Download className="h-5 w-5" aria-hidden="true" />
                {t('JPG डाउनलोड', 'Download JPG')}
              </button>
              <button type="button" onClick={() => void shareWhatsApp()} className="font-body inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-[#1f8f4d] px-6 text-lg text-white">
                <MessageCircle className="h-5 w-5" aria-hidden="true" />
                {t('WhatsApp मा पठाउनुहोस्', 'Share on WhatsApp')}
              </button>
            </div>
            <p className="font-body mt-3 text-sm text-maroon-900/60">{t('iPhone मा डाउनलोड नभए फोटोमा थिचिराखेर "Save to Photos" छान्नुहोस्।', 'On iPhone, if it does not download, press and hold the image and choose Save to Photos.')}</p>
          </div>
        ) : (
          <button type="button" onClick={() => void make()} disabled={busy} className="btn-royal font-body inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-crimson-700 px-6 text-lg text-ivory-50 disabled:opacity-60">
            {busy ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> : <Download className="h-5 w-5" aria-hidden="true" />}
            {busy ? t('तयार हुँदैछ...', 'Preparing...') : t('कार्ड तयार गर्नुहोस्', 'Create my card')}
          </button>
        )}
        {failed && <p className="font-body mt-4 text-crimson-700">{t('कार्ड बनाउन सकिएन। फेरि प्रयास गर्नुहोस्।', 'Could not create the card. Please try again.')}</p>}
      </Reveal>
    </section>
  );
}

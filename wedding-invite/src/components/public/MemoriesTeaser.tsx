import { Link } from 'react-router-dom';
import { Images } from 'lucide-react';
import { useLang } from '../../lib/lang';
import { preview } from '../../lib/preview';
import Reveal from './Reveal';
import SectionTitle from './SectionTitle';

/** Link to the permanent memories album (the guest's token travels with it so they can upload). */
export default function MemoriesTeaser({ token }: { token?: string }) {
  const { t } = useLang();
  const to = token && !preview.on ? `/memories?t=${token}` : '/memories';
  return (
    <section className="paper-lattice bg-ivory-50 px-6 py-16 text-center">
      <Reveal>
        <SectionTitle title={t('हाम्रो विवाहका सम्झना', 'Our Wedding Memories')} subtitle={t('Wedding memories', 'हाम्रो सम्झना')} />
        <p className="font-body mx-auto mb-6 max-w-sm text-lg text-maroon-900/80">{t('विवाहका फोटो र भिडियो यहाँ सधैँका लागि सुरक्षित रहनेछन्। तपाईंले खिचेका सम्झना पनि थप्न सक्नुहुन्छ।', 'Photos and videos from our wedding will stay here forever. You can add your own too.')}</p>
        <Link to={to} className="btn-royal font-body inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-crimson-700 px-6 text-lg text-ivory-50" data-testid="memories-link">
          <Images className="h-5 w-5" aria-hidden="true" />
          {t('सम्झना हेर्नुहोस्', 'See the memories')}
        </Link>
      </Reveal>
    </section>
  );
}

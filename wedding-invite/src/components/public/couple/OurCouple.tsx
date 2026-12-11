import { useLang } from '../../../lib/lang';
import SectionTitle from '../SectionTitle';
import Reveal from '../Reveal';
import { CoupleStory } from './NepaliCouple';

/** "Our couple": the five animated scenes, one after the other. */
export default function OurCouple() {
  const { t } = useLang();
  return (
    <section className="bg-maroon-royal px-6 py-20 text-gold-300">
      <SectionTitle title={t('हाम्रो जोडी', 'Our Couple')} subtitle={t('Our Couple', 'हाम्रो जोडी')} dark />
      <Reveal>
        <CoupleStory />
      </Reveal>
    </section>
  );
}

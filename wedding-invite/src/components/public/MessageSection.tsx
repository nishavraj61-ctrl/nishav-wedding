import { useLang } from '../../lib/lang';
import type { InvitationData } from '../../types/invitation';
import Reveal from './Reveal';
import SectionTitle from './SectionTitle';
import { Mandala } from './Ornaments';

export default function MessageSection({ data }: { data: InvitationData }) {
  const { t } = useLang();
  const message = t(data.messageNe, data.messageEn);
  if (!message.trim()) return null;

  return (
    <section className="relative overflow-hidden bg-ivory-50 px-6 py-20">
      <Mandala className="absolute -right-28 top-1/2 w-[30rem] max-w-none -translate-y-1/2 text-gold-500/15" />
      <div className="relative mx-auto max-w-2xl">
        <SectionTitle title={t('निमन्त्रणा', 'Invitation')} subtitle={t('Invitation', 'निमन्त्रणा')} />
        <Reveal>
          <p className="font-heading whitespace-pre-line text-center text-xl leading-loose text-maroon-900 sm:text-2xl">{message}</p>
        </Reveal>
      </div>
    </section>
  );
}

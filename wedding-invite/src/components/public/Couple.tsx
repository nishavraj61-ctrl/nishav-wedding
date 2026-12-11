import { useLang } from '../../lib/lang';
import { firstGrapheme, labelCls } from '../../lib/format';
import type { InvitationData } from '../../types/invitation';
import Reveal from './Reveal';
import SectionTitle from './SectionTitle';

interface PortraitProps {
  photo: string;
  name: string;
  family: string;
  role: string;
}

function Portrait({ photo, name, family, role }: PortraitProps) {
  return (
    <div className="text-center">
      <div className="relative mx-auto h-44 w-44 sm:h-56 sm:w-56">
        <div className="absolute -inset-2 rounded-full border border-gold-500/70" />
        <div className="portrait-glow absolute inset-0 overflow-hidden rounded-full border-2 border-gold-500 bg-maroon-800">
          {photo ? (
            <img src={photo} alt={name} width={448} height={448} loading="lazy" decoding="async" className="h-full w-full object-cover" />
          ) : (
            <div className="bg-maroon-royal flex h-full w-full items-center justify-center">
              <span className="font-name text-gold-gradient text-6xl sm:text-7xl">{firstGrapheme(name)}</span>
            </div>
          )}
        </div>
      </div>
      <p className={`${labelCls(role)} mt-6 text-sm text-gold-600`}>{role}</p>
      <h3 className="font-name mt-1 text-3xl text-crimson-700 sm:text-4xl">{name}</h3>
      {family.trim() && <p className="font-body mx-auto mt-2 max-w-xs whitespace-pre-line text-maroon-900/75">{family}</p>}
    </div>
  );
}

export default function Couple({ data }: { data: InvitationData }) {
  const { t, nm } = useLang();
  return (
    <section className="paper-lattice bg-ivory-50 px-6 py-20">
      <SectionTitle title={t('वर र वधू', 'The Couple')} subtitle={t('The Couple', 'वर र वधू')} />
      <Reveal>
        <div className="mx-auto grid max-w-3xl gap-14 sm:grid-cols-2">
          <Portrait
            photo={data.photos.groom}
            name={nm(data.groomNe, data.groomEn)}
            family={t(data.groomFamilyNe, data.groomFamilyEn)}
            role={t('वर', 'Groom')}
          />
          <Portrait
            photo={data.photos.bride}
            name={nm(data.brideNe, data.brideEn)}
            family={t(data.brideFamilyNe, data.brideFamilyEn)}
            role={t('वधू', 'Bride')}
          />
        </div>
      </Reveal>
    </section>
  );
}

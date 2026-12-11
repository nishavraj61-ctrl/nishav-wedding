import { useLang } from '../../lib/lang';
import type { InvitationData } from '../../types/invitation';
import { GoldDivider, Mandala } from './Ornaments';

export default function Footer({ data }: { data: InvitationData }) {
  const { t, nm } = useLang();
  return (
    <footer className="footer-royal px-6 pb-[max(3rem,env(safe-area-inset-bottom))] pt-14 text-center text-gold-300">
      <Mandala className="pointer-events-none absolute left-1/2 top-1/2 w-[26rem] max-w-none -translate-x-1/2 -translate-y-1/2 text-gold-500/10" />
      <GoldDivider className="relative" />
      <p className="font-name relative mt-6 text-3xl">
        {nm(data.groomNe, data.groomEn)} <span className="text-gold-400">&amp;</span> {nm(data.brideNe, data.brideEn)}
      </p>
      <p className="font-body relative mt-3 text-ivory-100/70">{t('तपाईंको उपस्थिति र आशीर्वादको प्रतीक्षामा', 'Awaiting your presence and blessings')}</p>
    </footer>
  );
}

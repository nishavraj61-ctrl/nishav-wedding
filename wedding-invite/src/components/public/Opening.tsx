import { useEffect, useRef, useState } from 'react';
import { useLang } from '../../lib/lang';
import { labelCls } from '../../lib/format';
import { BROCADE_URL, DHAKA_URL } from '../../lib/ornamentSvg';
import type { InvitationData } from '../../types/invitation';
import NepaliCouple from './couple/NepaliCouple';
import { GoldDivider } from './Ornaments';
import Toran from './Toran';

interface Props {
  data: InvitationData;
  /** Called the moment the curtains start to move (the page behind starts its entrance). */
  onStart: () => void;
  /** Called once the curtains are fully open and the overlay can be removed. */
  onOpen: () => void;
}

const OPEN_MS = 2100;

/** Closed velvet curtains with a marigold toran. Tap the button and they draw apart. */
export default function Opening({ data, onStart, onOpen }: Props) {
  const { t, nm } = useLang();
  const [opening, setOpening] = useState(false);
  const timer = useRef<number>(0);

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
      window.clearTimeout(timer.current);
    };
  }, []);

  const open = () => {
    if (opening) return;
    setOpening(true);
    onStart();
    timer.current = window.setTimeout(onOpen, OPEN_MS);
  };

  const cls = opening ? 'open' : '';
  const heading = t(data.headingNe, data.headingEn);

  return (
    <div className="fixed inset-0 z-50 overflow-hidden" role="dialog" aria-label={heading} style={{ pointerEvents: opening ? 'none' : 'auto' }}>
      <div className={`curtain curtain-l ${cls}`}>
        <div className="absolute inset-y-0 right-0 w-[22px]" style={{ backgroundImage: BROCADE_URL, backgroundSize: '22px 44px' }} />
        <div className="absolute inset-x-0 bottom-0 h-[18px]" style={{ backgroundImage: DHAKA_URL, backgroundSize: '28px 18px' }} />
      </div>
      <div className={`curtain curtain-r ${cls}`}>
        <div className="absolute inset-y-0 left-0 w-[22px]" style={{ backgroundImage: BROCADE_URL, backgroundSize: '22px 44px' }} />
        <div className="absolute inset-x-0 bottom-0 h-[18px]" style={{ backgroundImage: DHAKA_URL, backgroundSize: '28px 18px' }} />
      </div>

      <Toran className={`curtain-toran absolute inset-x-0 top-0 ${cls}`} sway />

      <div className="relative z-10 flex h-full items-center justify-center px-5 pt-24">
        <div className={`curtain-card gold-frame w-full max-w-[21rem] bg-ivory-50 px-6 py-9 text-center shadow-2xl sm:max-w-sm ${cls}`}>
          <p className="font-heading animate-fade-up text-lg text-crimson-700">{data.greeting}</p>
          <GoldDivider className="animate-fade-up delay-1 my-4" />
          <h1 className="font-name text-gold-gradient animate-fade-up delay-1 text-5xl">{heading}</h1>
          <p className={`${labelCls(t(data.headingEn, data.headingNe))} animate-fade-up delay-1 mt-1 text-sm text-gold-600`}>
            {t(data.headingEn, data.headingNe)}
          </p>
          <NepaliCouple scene="hands" crop="heads" className="animate-fade-up delay-2 mx-auto mt-4 w-44" />
          <p className="font-name animate-fade-up delay-2 mt-5 text-2xl leading-snug text-maroon-900">
            {nm(data.groomNe, data.groomEn)}
            <span className="block text-3xl text-gold-500">&amp;</span>
            {nm(data.brideNe, data.brideEn)}
          </p>
          <button
            type="button"
            onClick={open}
            className="btn-glow animate-fade-up delay-2 mt-8 rounded-full bg-crimson-700 px-8 py-3 text-base tracking-wide text-gold-300 transition-colors hover:bg-maroon-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-gold-400"
          >
            {t('निमन्त्रणा खोल्नुहोस्', 'Open Invitation')}
          </button>
        </div>
      </div>
    </div>
  );
}

import { useEffect, useRef, useState } from 'react';
import { useLang } from '../../../lib/lang';
import { SCENE_CAPTION, SCENE_LABEL, SCENES, type Scene } from './sceneMeta';
import { SCENE_COMPONENTS, Stage } from './scenes';

interface Props {
  scene?: Scene;
  className?: string;
  /** 'heads' crops to the two faces: for small round badges. */
  crop?: 'full' | 'heads';
  groomName?: string;
  brideName?: string;
  /** No floating hearts or confetti: for drawing the picture onto a card. */
  still?: boolean;
}

/** Our own animated couple (Nishav and Ankita). One scene per call; see CoupleStory for the cycling version. */
export default function NepaliCouple({ scene = 'hands', className = '', crop = 'full', groomName, brideName, still }: Props) {
  const Body = SCENE_COMPONENTS[scene];
  const names = groomName && brideName ? `${groomName} & ${brideName}: ` : '';
  return (
    <div className={`pc-wrap ${className}`}>
      <Stage label={`${names}${SCENE_LABEL[scene]}`} crop={crop} walking={scene === 'walk'}>
        <Body still={still} />
      </Stage>
    </div>
  );
}

/** All five scenes, one at a time, changing by itself (and by tap). With reduced motion it stays on the chosen scene. */
export function CoupleStory({ className = '' }: { className?: string }) {
  const { t } = useLang();
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const timer = useRef<number>(0);
  const reduce = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  useEffect(() => {
    if (paused || reduce) return;
    timer.current = window.setInterval(() => setI((n) => (n + 1) % SCENES.length), 4800);
    return () => window.clearInterval(timer.current);
  }, [paused, reduce]);

  const scene = SCENES[i];
  return (
    <div className={className}>
      <div className="mx-auto w-full max-w-[22rem]" key={scene}>
        <NepaliCouple scene={scene} className="pc-fade mx-auto w-full" />
      </div>
      <p className="font-heading mt-2 text-center text-xl text-gold-300" aria-live="polite">
        {t(SCENE_CAPTION[scene][0], SCENE_CAPTION[scene][1])}
      </p>
      <div className="mt-3 flex justify-center gap-2" role="tablist" aria-label={t('दृश्यहरू', 'Scenes')}>
        {SCENES.map((s, k) => (
          <button
            key={s}
            type="button"
            role="tab"
            aria-selected={k === i}
            aria-label={t(SCENE_CAPTION[s][0], SCENE_CAPTION[s][1])}
            onClick={() => {
              setI(k);
              setPaused(true);
            }}
            className={`h-2.5 rounded-full transition-all ${k === i ? 'w-7 bg-gold-400' : 'w-2.5 bg-gold-400/40'}`}
          />
        ))}
      </div>
    </div>
  );
}

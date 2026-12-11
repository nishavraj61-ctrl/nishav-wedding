import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { ChevronLeft, ChevronRight, Heart, X } from 'lucide-react';
import { useLang } from '../../lib/lang';
import { firstGrapheme, labelCls } from '../../lib/format';
import type { Blessing, InvitationData } from '../../types/invitation';
import { Mandala } from './Ornaments';
import Reveal from './Reveal';
import SectionTitle from './SectionTitle';

interface Group {
  title: string;
  members: Blessing[];
}

function Avatar({ b, name, size }: { b: Blessing; name: string; size: 'sm' | 'lg' }) {
  const box = size === 'lg' ? 'h-36 w-36 sm:h-40 sm:w-40' : 'h-[4.25rem] w-[4.25rem] sm:h-20 sm:w-20';
  const text = size === 'lg' ? 'text-6xl' : 'text-3xl';
  return (
    <div className={`relative shrink-0 rounded-full ${box} ${size === 'lg' ? 'glow-pulse' : ''}`}>
      <div
        className={`absolute inset-0 rounded-full ${size === 'lg' ? 'ring-spin' : ''}`}
        style={{ background: 'conic-gradient(from 0deg, #f3dc92, #9c7826, #f3dc92, #c29a3e, #f3dc92)' }}
      />
      <div className={`absolute overflow-hidden rounded-full bg-brick-900 ${size === 'lg' ? 'inset-[5px]' : 'inset-[2.5px]'}`}>
        {b.photo ? (
          <img src={b.photo} alt="" width={size === 'lg' ? 320 : 160} height={size === 'lg' ? 320 : 160} loading="lazy" decoding="async" className="h-full w-full object-cover" />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-gradient-to-b from-brick-700 to-brick-900">
            <span className={`font-name text-gold-gradient ${text}`}>{firstGrapheme(name)}</span>
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * Family and well-wishers. Built for a long list: people are shown in groups as a grid of
 * small cards. A card that has a blessing message opens a larger view when tapped.
 */
export default function Blessings({ data }: { data: InvitationData }) {
  const { t } = useLang();
  const [openId, setOpenId] = useState<string | null>(null);
  const [touchX, setTouchX] = useState<number | null>(null);
  const closeBtn = useRef<HTMLButtonElement>(null);
  const defaultTitle = t('परिवार र आफन्तजन', 'Family & Well-wishers');

  const groups = useMemo<Group[]>(() => {
    const map = new Map<string, Group>();
    for (const b of data.blessings) {
      if (!b.nameNe.trim() && !b.nameEn.trim()) continue;
      const title = t(b.groupNe, b.groupEn).trim() || defaultTitle;
      const g = map.get(title) ?? { title, members: [] };
      g.members.push(b);
      map.set(title, g);
    }
    return Array.from(map.values());
  }, [data.blessings, t, defaultTitle]);

  const withMessage = useMemo(() => groups.flatMap((g) => g.members).filter((b) => t(b.messageNe, b.messageEn).trim() !== ''), [groups, t]);
  const openIdx = withMessage.findIndex((b) => b.id === openId);
  const current = openIdx >= 0 ? withMessage[openIdx] : null;

  const close = useCallback(() => setOpenId(null), []);
  const step = useCallback(
    (dir: 1 | -1) => {
      if (withMessage.length < 2 || openIdx < 0) return;
      setOpenId(withMessage[(openIdx + dir + withMessage.length) % withMessage.length].id);
    },
    [withMessage, openIdx],
  );

  useEffect(() => {
    if (!current) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeBtn.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
      if (e.key === 'ArrowRight') step(1);
      if (e.key === 'ArrowLeft') step(-1);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [current, close, step]);

  if (groups.length === 0) return null;

  return (
    <section className="bg-maroon-royal relative overflow-hidden px-5 py-20 text-gold-300">
      <Mandala className="animate-spin-slow absolute left-1/2 top-[18rem] w-[46rem] max-w-none -translate-x-1/2 text-gold-500/10" />
      <div className="relative mx-auto max-w-3xl">
        <SectionTitle title={t('शुभाशीर्वाद', 'Blessings')} subtitle={t('Blessings', 'शुभाशीर्वाद')} dark />
        <p className="font-body mx-auto -mt-4 mb-12 max-w-md text-center text-lg text-ivory-100/80">
          {t('हाम्रा परिवार र आफन्तजनको शुभकामना र आशीर्वाद', 'With the love and blessings of our family and loved ones')}
        </p>

        <div className="space-y-14">
          {groups.map((g) => (
            <div key={g.title}>
              <div className="mb-7 flex items-center gap-3" aria-hidden="false">
                <span className="h-px flex-1 bg-gradient-to-r from-transparent to-gold-500/70" />
                <h3 className={`${labelCls(g.title)} text-center text-base text-gold-300`}>{g.title}</h3>
                <span className="h-px flex-1 bg-gradient-to-l from-transparent to-gold-500/70" />
              </div>
              <Reveal>
                <ul className="grid grid-cols-3 gap-x-2 gap-y-7 sm:grid-cols-4 md:grid-cols-5">
                  {g.members.map((b, i) => {
                    const name = t(b.nameNe, b.nameEn);
                    const rel = t(b.relationNe, b.relationEn);
                    const hasMsg = t(b.messageNe, b.messageEn).trim() !== '';
                    const body = (
                      <>
                        <div className="relative">
                          <Avatar b={b} name={name} size="sm" />
                          {hasMsg && (
                            <span className="absolute -bottom-0.5 -right-0.5 flex h-6 w-6 items-center justify-center rounded-full bg-gold-400 text-brick-800 shadow">
                              <Heart className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                            </span>
                          )}
                        </div>
                        <span className="font-name mt-2.5 block text-base leading-tight text-ivory-50 sm:text-lg">{name}</span>
                        {rel && <span className="font-body mt-0.5 block text-xs text-gold-300/80 sm:text-sm">{rel}</span>}
                      </>
                    );
                    const style = { '--i': i } as CSSProperties;
                    return (
                      <li key={b.id} className="tile flex justify-center" style={style}>
                        {hasMsg ? (
                          <button
                            type="button"
                            onClick={() => setOpenId(b.id)}
                            aria-label={`${name}${rel ? `, ${rel}` : ''}`}
                            className="flex w-full flex-col items-center rounded-2xl px-1 py-2 text-center transition-transform hover:-translate-y-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-gold-300"
                          >
                            {body}
                          </button>
                        ) : (
                          <div className="flex w-full flex-col items-center px-1 py-2 text-center">{body}</div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </Reveal>
            </div>
          ))}
        </div>

        {withMessage.length > 0 && (
          <p className="font-body mt-12 text-center text-sm text-gold-300/70">
            <Heart className="mr-1 inline h-3.5 w-3.5 fill-current" aria-hidden="true" />
            {t('सन्देश पढ्न कार्डमा थिच्नुहोस्', 'Tap a card marked with a heart to read the blessing')}
          </p>
        )}
      </div>

      {current && (
        <div className="fixed inset-0 z-[70] flex items-end justify-center sm:items-center" role="dialog" aria-modal="true" aria-label={t(current.nameNe, current.nameEn)}>
          <div className="sheet-backdrop absolute inset-0 bg-black/65 backdrop-blur-sm" onClick={close} />
          <div
            className="sheet-panel bg-maroon-royal relative max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-t-3xl border border-gold-500/60 px-6 pb-[max(1.75rem,env(safe-area-inset-bottom))] pt-9 text-center text-gold-300 sm:rounded-3xl"
            onTouchStart={(e) => setTouchX(e.touches[0].clientX)}
            onTouchEnd={(e) => {
              if (touchX !== null) {
                const dx = e.changedTouches[0].clientX - touchX;
                if (Math.abs(dx) > 50) step(dx < 0 ? 1 : -1);
              }
              setTouchX(null);
            }}
          >
            <button
              ref={closeBtn}
              type="button"
              onClick={close}
              aria-label={t('बन्द गर्नुहोस्', 'Close')}
              className="absolute right-4 top-4 flex h-10 w-10 items-center justify-center rounded-full border border-gold-500/60 text-gold-300 hover:bg-gold-400 hover:text-maroon-950"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>

            <div key={current.id} className="bless-in flex flex-col items-center">
              <Avatar b={current} name={t(current.nameNe, current.nameEn)} size="lg" />
              <p className="font-latin mt-5 text-6xl leading-none text-gold-500/70" aria-hidden="true">
                &ldquo;
              </p>
              <p className="font-heading -mt-3 whitespace-pre-line text-xl leading-loose text-ivory-100 sm:text-2xl">{t(current.messageNe, current.messageEn)}</p>
              <h3 className="font-name text-gold-gradient mt-5 text-3xl sm:text-4xl">{t(current.nameNe, current.nameEn)}</h3>
              <p className={`${labelCls(t(current.relationNe, current.relationEn))} mt-1 text-sm text-gold-300/80`}>{t(current.relationNe, current.relationEn)}</p>
            </div>

            {withMessage.length > 1 && (
              <div className="mt-7 flex items-center justify-center gap-4">
                <button type="button" onClick={() => step(-1)} aria-label={t('अघिल्लो', 'Previous')} className="flex h-11 w-11 items-center justify-center rounded-full border border-gold-500/60 hover:bg-gold-400 hover:text-maroon-950">
                  <ChevronLeft className="h-5 w-5" aria-hidden="true" />
                </button>
                <span className="font-body text-sm tabular-nums text-gold-300/80">
                  {openIdx + 1} / {withMessage.length}
                </span>
                <button type="button" onClick={() => step(1)} aria-label={t('अर्को', 'Next')} className="flex h-11 w-11 items-center justify-center rounded-full border border-gold-500/60 hover:bg-gold-400 hover:text-maroon-950">
                  <ChevronRight className="h-5 w-5" aria-hidden="true" />
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}

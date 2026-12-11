import type { CSSProperties } from 'react';
import { ChevronDown } from 'lucide-react';
import { useLang } from '../../lib/lang';
import { labelCls } from '../../lib/format';
import { LATTICE_URL } from '../../lib/ornamentSvg';
import type { InvitationData } from '../../types/invitation';
import NepaliCouple from './couple/NepaliCouple';
import { CornerOrnament, GoldDivider, Mandala } from './Ornaments';

const d = (s: number): CSSProperties => ({ '--d': `${s}s` }) as CSSProperties;

interface Props {
  data: InvitationData;
  /** False while the opening curtains are still closed. */
  started: boolean;
  /** Personal name from the guest's own link, e.g. "श्रीमान् निशा गिरीज्यू". Empty on the general page. */
  guestGreeting?: string;
}

/**
 * The first screen of the invitation, in this exact order:
 *  1. शुभ विवाह   2. the guest's name   3. हार्दिक निमन्त्रणा   4. the invitation letter   5. the animated couple.
 * All words come from the admin dashboard; the guest name comes from the personal link.
 */
export default function RoyalCard({ data, started, guestGreeting }: Props) {
  const { t, nm } = useLang();
  const groom = nm(data.groomNe, data.groomEn);
  const bride = nm(data.brideNe, data.brideEn);
  const letter = (t(data.messageNe, data.messageEn).trim() || t(data.heroMessageNe, data.heroMessageEn).trim()).split(/\n{2,}/).filter((p) => p.trim());
  const families = [t(data.groomFamilyNe, data.groomFamilyEn), t(data.brideFamilyNe, data.brideFamilyEn)].filter((s) => s.trim());

  return (
    <section className={`${started ? 'go' : 'pre'} hero-brick relative overflow-hidden px-5 pb-20 pt-20 text-center text-ivory-50 sm:px-7`}>
      <div className="absolute inset-0" style={{ backgroundImage: LATTICE_URL, backgroundSize: '56px 56px' }} aria-hidden="true" />
      <Mandala className="animate-spin-slow pointer-events-none absolute left-1/2 top-[-9rem] w-[30rem] max-w-none -translate-x-1/2 text-gold-400/25" />
      <div className="pointer-events-none absolute inset-3 border border-gold-400/80 sm:inset-5" aria-hidden="true" />
      <div className="pointer-events-none absolute inset-[18px] border border-gold-400/30 sm:inset-[30px]" aria-hidden="true" />
      <CornerOrnament className="absolute left-[7px] top-[7px] h-16 w-16 text-gold-400 sm:left-4 sm:top-4 sm:h-24 sm:w-24" />
      <CornerOrnament className="absolute right-[7px] top-[7px] h-16 w-16 rotate-90 text-gold-400 sm:right-4 sm:top-4 sm:h-24 sm:w-24" />
      <CornerOrnament className="absolute bottom-[7px] left-[7px] h-16 w-16 -rotate-90 text-gold-400 sm:bottom-4 sm:left-4 sm:h-24 sm:w-24" />
      <CornerOrnament className="absolute bottom-[7px] right-[7px] h-16 w-16 rotate-180 text-gold-400 sm:bottom-4 sm:right-4 sm:h-24 sm:w-24" />

      <div className="relative mx-auto max-w-xl">
        {/* small blessing line */}
        <p className="font-heading rise text-base text-gold-300/90 sm:text-lg" style={d(0.4)}>
          {data.greeting}
        </p>

        {/* 1. शुभ विवाह */}
        <h1 className="font-name text-gold-gradient foil-shine rise mt-3 text-[4.5rem] leading-[1.05] sm:text-[7rem]" style={d(0.7)}>
          {t(data.headingNe, data.headingEn)}
        </h1>
        <p className={`${labelCls(t(data.headingEn, data.headingNe))} rise mt-1 text-xs !tracking-[0.3em] text-gold-300/85 sm:text-sm`} style={d(0.85)}>
          {t(data.headingEn, data.headingNe)}
        </p>
        <GoldDivider className="rise my-5" />

        {/* 2. guest name */}
        {guestGreeting && (
          <div className="rise relative mx-auto my-2 max-w-md px-4 py-5" style={d(1.1)}>
            <span className="pointer-events-none absolute inset-0 rounded-2xl border border-gold-400/50" aria-hidden="true" />
            <span className="pointer-events-none absolute inset-1.5 rounded-xl border border-gold-400/25" aria-hidden="true" />
            <p className={`${labelCls(t('आदरणीय', 'Dear'))} text-xs !tracking-[0.3em] text-gold-300/80`}>{t('आदरणीय', 'Dear')}</p>
            <p className="font-name guest-shimmer mt-1 text-4xl leading-snug sm:text-5xl">{guestGreeting}</p>
          </div>
        )}

        {/* 3. हार्दिक निमन्त्रणा */}
        <h2 className="font-heading rise mt-6 text-3xl text-ivory-50 sm:text-4xl" style={d(1.35)}>
          {t('हार्दिक निमन्त्रणा', 'Warm Invitation')}
        </h2>
        <div className="rise mx-auto mt-2 flex items-center justify-center gap-3 text-gold-400" style={d(1.45)} aria-hidden="true">
          <span className="h-px w-12 bg-gradient-to-r from-transparent to-gold-400" />
          <span className="text-lg">❖</span>
          <span className="h-px w-12 bg-gradient-to-l from-transparent to-gold-400" />
        </div>

        {/* 4. invitation letter */}
        <div className="letter-in rise relative mx-auto mt-7 max-w-lg" style={d(1.6)}>
          <div className="letter-paper relative rounded-md px-6 py-9 sm:px-10">
            <span className="pointer-events-none absolute inset-2 rounded border border-gold-500/55" aria-hidden="true" />
            <p className="font-heading text-2xl leading-none text-crimson-700" aria-hidden="true">
              ❦
            </p>
            <div className="mt-4 space-y-4">
              {letter.map((p, i) => (
                <p key={i} className="font-heading whitespace-pre-line text-lg leading-[2] text-maroon-900 sm:text-xl">
                  {p.trim()}
                </p>
              ))}
            </div>
            {families.length > 0 && (
              <div className="mt-6 space-y-1 border-t border-gold-500/40 pt-4">
                <p className={`${labelCls(t('निमन्त्रक', 'With love'))} text-xs !tracking-[0.25em] text-gold-600`}>{t('निमन्त्रक', 'With love')}</p>
                {families.map((f, i) => (
                  <p key={i} className="font-heading whitespace-pre-line text-base leading-relaxed text-maroon-800">
                    {f}
                  </p>
                ))}
              </div>
            )}
            <p className="font-name text-gold-gradient-dark mt-6 text-3xl leading-tight">
              {groom} <span className="font-latin text-2xl text-crimson-700">&amp;</span> {bride}
            </p>
          </div>
        </div>

        {/* 5. animated couple, immediately below the letter */}
        <div className="rise relative mx-auto mt-8 w-full max-w-[22rem]" style={d(1.9)}>
          <div className="couple-aura pointer-events-none absolute -inset-6" aria-hidden="true" />
          <NepaliCouple scene="hands" className="relative mx-auto w-full" groomName={groom} brideName={bride} />
        </div>

        <div className="rise mt-6 flex justify-center text-gold-400" style={d(2.2)} aria-hidden="true">
          <ChevronDown className="cue h-7 w-7" />
        </div>
      </div>
    </section>
  );
}

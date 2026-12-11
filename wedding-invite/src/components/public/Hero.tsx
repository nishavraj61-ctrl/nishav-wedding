import type { CSSProperties } from 'react';
import { ChevronDown } from 'lucide-react';
import { useLang } from '../../lib/lang';
import { formatAdDate, formatTime, labelCls } from '../../lib/format';
import { LATTICE_URL } from '../../lib/ornamentSvg';
import type { InvitationData } from '../../types/invitation';
import { CornerOrnament, GoldDivider, Mandala } from './Ornaments';
import NepaliCouple from './couple/NepaliCouple';

const d = (s: number): CSSProperties => ({ '--d': `${s}s` }) as CSSProperties;

interface Props {
  data: InvitationData;
  /** False while the opening curtains are still closed. */
  started: boolean;
  /** Personal greeting from a guest link, e.g. "श्रीमान् निशा गिरीज्यू". Absent on the general page. */
  guestGreeting?: string;
  /** The title, guest name, letter and couple now live in RoyalCard; compact keeps only names, photo and event details. */
  compact?: boolean;
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="grid grid-cols-[5.5rem_1fr] items-baseline gap-3 text-left">
      <p className={`${labelCls(label)} text-sm text-gold-400`}>{label}</p>
      <p className="font-body whitespace-pre-line text-lg leading-snug text-ivory-50">{value}</p>
    </div>
  );
}

/** Deep maroon and gold invitation card. Every text on it comes from the admin dashboard. */
export default function Hero({ data, started, guestGreeting, compact = false }: Props) {
  const { t, nm, lang, num } = useLang();
  const groom = nm(data.groomNe, data.groomEn);
  const bride = nm(data.brideNe, data.brideEn);
  const first = data.events[0];

  const bs = first ? num(t(first.bsDateNe, first.bsDateEn)) : '';
  const ad = first ? formatAdDate(first.adDate, lang) : '';
  const time = first ? formatTime(first.ceremonyTime, lang) : '';
  const venue = first ? [t(first.venueNe, first.venueEn), t(first.addressNe, first.addressEn)].filter((s) => s.trim()).join('\n') : '';
  const contact = [data.contactName, data.contactPhone].filter(Boolean).join(' — ');
  const dateText = [bs, ad, time].filter(Boolean).join('\n');
  const hasInfo = Boolean(dateText || venue || contact);

  return (
    <section className={`${started ? 'go' : 'pre'} hero-brick relative overflow-hidden px-7 pb-24 ${compact ? 'pt-16' : 'pt-20'} text-center text-ivory-50`}>
      <div className="absolute inset-0" style={{ backgroundImage: LATTICE_URL, backgroundSize: '56px 56px' }} aria-hidden="true" />
      <Mandala className="animate-spin-slow pointer-events-none absolute left-1/2 top-[-9rem] w-[30rem] max-w-none -translate-x-1/2 text-gold-400/25" />

      <div className="pointer-events-none absolute inset-3 border border-gold-400/80 sm:inset-5" aria-hidden="true" />
      <div className="pointer-events-none absolute inset-[18px] border border-gold-400/30 sm:inset-[30px]" aria-hidden="true" />
      <CornerOrnament className="absolute left-[7px] top-[7px] h-16 w-16 text-gold-400 sm:left-4 sm:top-4 sm:h-24 sm:w-24" />
      <CornerOrnament className="absolute right-[7px] top-[7px] h-16 w-16 rotate-90 text-gold-400 sm:right-4 sm:top-4 sm:h-24 sm:w-24" />
      <CornerOrnament className="absolute bottom-[7px] left-[7px] h-16 w-16 -rotate-90 text-gold-400 sm:bottom-4 sm:left-4 sm:h-24 sm:w-24" />
      <CornerOrnament className="absolute bottom-[7px] right-[7px] h-16 w-16 rotate-180 text-gold-400 sm:bottom-4 sm:right-4 sm:h-24 sm:w-24" />

      <div className="relative mx-auto max-w-xl">
        {!compact && (
          <>
        <div
          className="rise mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-gold-400 bg-brick-900/50 font-heading text-3xl leading-none text-gold-300"
          style={d(0.6)}
          aria-hidden="true"
        >
          ॐ
        </div>
        <p className="font-heading rise mt-4 text-lg text-gold-300 sm:text-xl" style={d(0.8)}>
          {data.greeting}
        </p>

        <h1 className="font-name text-gold-gradient rise mt-3 text-5xl sm:text-7xl" style={d(1)}>
          {t('हार्दिक निमन्त्रणा', 'Warm Invitation')}
        </h1>
        <GoldDivider className="rise my-5" />
        {guestGreeting && (
          <p className="font-name rise mb-6 text-3xl leading-snug text-ivory-50 sm:text-4xl" style={d(1.2)}>
            {guestGreeting}
          </p>
        )}

        <div className="rise" style={d(1.3)}>
          <NepaliCouple scene="hands" className="mx-auto w-64 sm:w-72" groomName={groom} brideName={bride} />
          <div className="px-1 pt-2 text-center">
            <p className="font-name text-gold-gradient text-5xl leading-tight sm:text-7xl">{t(data.headingNe, data.headingEn)}</p>
            <p className={`${labelCls(t(data.headingEn, data.headingNe))} mt-1 text-[10px] !tracking-[0.12em] text-gold-300/85 sm:text-sm sm:!tracking-[0.25em]`}>{t(data.headingEn, data.headingNe)}</p>
          </div>
        </div>

          </>
        )}

        <div className={`rise ${compact ? '' : 'mt-8'}`} style={d(compact ? 0.3 : 1.8)}>
          <p className="font-name text-gold-gradient text-5xl leading-tight sm:text-7xl">{groom}</p>
          <div className="my-1 flex items-center justify-center gap-3 text-gold-400" aria-hidden="true">
            <span className="h-px w-14 bg-gradient-to-r from-transparent to-gold-400" />
            <span className="font-latin text-3xl text-ivory-50">&amp;</span>
            <span className="h-px w-14 bg-gradient-to-l from-transparent to-gold-400" />
          </div>
          <p className="font-name text-gold-gradient text-5xl leading-tight sm:text-7xl">{bride}</p>
        </div>

        {data.photos.couple && (
          <div className="rise-zoom relative mx-auto mt-10 aspect-[3/4] w-56 sm:w-64" style={d(2)}>
            <div className="absolute -inset-3 rounded-t-[999px] border border-gold-400/70" />
            <div className="absolute inset-0 overflow-hidden rounded-t-[999px] border-2 border-gold-400 bg-brick-900">
              <img src={data.photos.couple} alt={`${groom} & ${bride}`} width={640} height={853} className="h-full w-full object-cover" fetchPriority="high" decoding="async" />
            </div>
          </div>
        )}

        {!compact && (
          <p className="font-body rise mx-auto mt-7 max-w-md text-lg leading-relaxed text-ivory-100/90" style={d(2.05)}>
            {t(data.heroMessageNe, data.heroMessageEn)}
          </p>
        )}

        {hasInfo && (
          <div className="rise mx-auto mt-9 max-w-sm space-y-4 border-y border-gold-400/60 py-6" style={d(2.25)}>
            {dateText && <InfoRow label={t('मिति', 'Date')} value={dateText} />}
            {venue && <InfoRow label={t('स्थान', 'Venue')} value={venue} />}
            {contact && <InfoRow label={t('सम्पर्क', 'Contact')} value={contact} />}
          </div>
        )}

        <div className="rise mt-10 flex justify-center text-gold-400" style={d(2.5)} aria-hidden="true">
          <ChevronDown className="cue h-7 w-7" />
        </div>
      </div>
    </section>
  );
}

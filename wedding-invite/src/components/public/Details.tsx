import { CalendarDays, Clock, MapPin, Navigation, Phone, Sparkles, type LucideIcon } from 'lucide-react';
import { useLang } from '../../lib/lang';
import { formatAdDate, formatTime, labelCls, safeUrl } from '../../lib/format';
import type { EventInfo, InvitationData } from '../../types/invitation';
import NepaliCouple from './couple/NepaliCouple';
import type { Scene } from './couple/sceneMeta';
import { CornerOrnament } from './Ornaments';
import Reveal from './Reveal';
import SectionTitle from './SectionTitle';

function Row({ icon: Icon, label, value }: { icon: LucideIcon; label: string; value: string }) {
  const { t } = useLang();
  const empty = !value.trim();
  return (
    <div className="flex gap-3 text-left">
      <Icon className="mt-1 h-5 w-5 shrink-0 text-gold-600" aria-hidden="true" />
      <div>
        <p className={`${labelCls(label)} text-sm text-gold-600`}>{label}</p>
        <p className={`font-body whitespace-pre-line text-lg ${empty ? 'italic text-maroon-900/50' : 'text-maroon-900'}`}>
          {empty ? t('चाँडै जानकारी दिइनेछ', 'To be announced') : value}
        </p>
      </div>
    </div>
  );
}

const EVENT_SCENES: Scene[] = ['hands', 'celebrate', 'smile', 'romance', 'walk'];

function EventCard({ ev, index }: { ev: EventInfo; index: number }) {
  const { t, lang, num } = useLang();
  const bs = t(ev.bsDateNe, ev.bsDateEn);
  const ad = formatAdDate(ev.adDate, lang);
  const dateText = [bs && num(bs), ad].filter(Boolean).join('\n');
  const map = safeUrl(ev.mapUrl);

  return (
    <article className="gold-frame relative bg-ivory-50 p-7 sm:p-9">
      <CornerOrnament className="absolute left-2 top-2 h-10 w-10 text-gold-500" />
      <CornerOrnament className="absolute right-2 top-2 h-10 w-10 rotate-90 text-gold-500" />
      <CornerOrnament className="absolute bottom-2 left-2 h-10 w-10 -rotate-90 text-gold-500" />
      <CornerOrnament className="absolute bottom-2 right-2 h-10 w-10 rotate-180 text-gold-500" />
      <div className="bg-maroon-royal mx-auto -mt-1 mb-4 h-24 w-24 overflow-hidden rounded-full border-2 border-gold-500 shadow-lg">
        <NepaliCouple scene={EVENT_SCENES[index % EVENT_SCENES.length]} crop="heads" className="h-full w-full" />
      </div>
      <h3 className="font-heading mb-6 text-center text-2xl text-crimson-700 sm:text-3xl">{t(ev.titleNe, ev.titleEn)}</h3>
      <div className="space-y-5">
        <Row icon={CalendarDays} label={t('मिति', 'Date')} value={dateText} />
        <Row icon={Sparkles} label={t('शुभ लग्न', 'Auspicious Lagna')} value={t(ev.lagnaNe, ev.lagnaEn)} />
        <Row icon={Clock} label={t('समय', 'Time')} value={formatTime(ev.ceremonyTime, lang)} />
        <Row
          icon={MapPin}
          label={t('स्थान', 'Venue')}
          value={[t(ev.venueNe, ev.venueEn), t(ev.addressNe, ev.addressEn)].filter((s) => s.trim()).join('\n')}
        />
      </div>
      {map && (
        <div className="mt-7 text-center">
          <a
            href={map}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-royal inline-flex items-center gap-2 rounded-full bg-crimson-700 px-6 py-3 text-ivory-50 transition-colors hover:bg-maroon-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-gold-400"
          >
            <Navigation className="h-4 w-4" aria-hidden="true" />
            {t('बाटो हेर्नुहोस्', 'Get Directions')}
          </a>
        </div>
      )}
    </article>
  );
}

export default function Details({ data }: { data: InvitationData }) {
  const { t } = useLang();
  const phone = data.contactPhone.replace(/[^\d+]/g, '');

  return (
    <section className="paper-lattice bg-ivory-100 px-6 py-20">
      <SectionTitle title={t('कार्यक्रम विवरण', 'Wedding Details')} subtitle={t('Wedding Details', 'कार्यक्रम विवरण')} />
      <div className="mx-auto grid max-w-4xl gap-8 md:grid-cols-2">
        {data.events.map((ev, i) => (
          <Reveal key={ev.id}>
            <EventCard ev={ev} index={i} />
          </Reveal>
        ))}
      </div>
      {phone && (
        <Reveal className="mt-10 text-center">
          <p className={`${labelCls(t('सम्पर्क', 'Contact'))} text-sm text-gold-600`}>{t('सम्पर्क', 'Contact')}</p>
          <a href={`tel:${phone}`} className="font-body mt-1 inline-flex items-center gap-2 text-xl text-crimson-700 underline-offset-4 hover:underline">
            <Phone className="h-5 w-5" aria-hidden="true" />
            {data.contactName ? `${data.contactName} — ` : ''}
            {data.contactPhone}
          </a>
        </Reveal>
      )}
    </section>
  );
}

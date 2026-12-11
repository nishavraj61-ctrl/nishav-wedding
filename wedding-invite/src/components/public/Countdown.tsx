import { useLang } from '../../lib/lang';
import { eventTargetMs, useCountdown } from '../../hooks/useCountdown';
import type { InvitationData } from '../../types/invitation';
import SectionTitle from './SectionTitle';

function Box({ value, label }: { value: string; label: string }) {
  return (
    <div className="count-box flex w-[4.6rem] flex-col items-center rounded-xl py-4 sm:w-28 sm:py-6">
      <span className="font-name text-gold-gradient text-3xl tabular-nums sm:text-5xl">{value}</span>
      <span className="font-body mt-1 text-xs text-gold-300 sm:text-sm">{label}</span>
    </div>
  );
}

export default function Countdown({ data }: { data: InvitationData }) {
  const { t, num } = useLang();
  const ev = data.events.find((e) => e.id === data.countdownEventId) ?? data.events[0];
  const target = ev ? eventTargetMs(ev.adDate, ev.ceremonyTime) : null;
  const c = useCountdown(target);
  const two = (n: number) => num(String(n).padStart(2, '0'));

  return (
    <section className="bg-maroon-royal px-6 py-20 text-gold-300">
      <SectionTitle title={t('शुभ घडीसम्म', 'Counting Down')} subtitle={t('Counting Down', 'शुभ घडीसम्म')} dark />
      <div className="mx-auto max-w-xl text-center" aria-live="polite">
        {c.status === 'upcoming' && (
          <div className="flex justify-center gap-2 sm:gap-4">
            <Box value={num(c.days)} label={t('दिन', 'Days')} />
            <Box value={two(c.hours)} label={t('घण्टा', 'Hours')} />
            <Box value={two(c.minutes)} label={t('मिनेट', 'Minutes')} />
            <Box value={two(c.seconds)} label={t('सेकेन्ड', 'Seconds')} />
          </div>
        )}
        {c.status === 'tba' && (
          <p className="font-heading text-xl text-ivory-100">
            {t('मिति र समय पक्का भएपछि यहाँ countdown सुरु हुनेछ।', 'The countdown will begin once the date and time are confirmed.')}
          </p>
        )}
        {c.status === 'today' && (
          <p className="font-name text-gold-gradient text-3xl">{t('आज शुभ दिन हो — स्वागत छ!', 'Today is the big day — welcome!')}</p>
        )}
        {c.status === 'past' && (
          <p className="font-heading text-xl text-ivory-100">
            {t('शुभ विवाह सम्पन्न भयो। तपाईंको शुभकामना र आशीर्वादका लागि हार्दिक धन्यवाद।', 'The wedding has taken place. Thank you for your love and blessings.')}
          </p>
        )}
      </div>
    </section>
  );
}

import { useEffect, useState, type FormEvent } from 'react';
import { Check, Loader2, Send } from 'lucide-react';
import { useLang } from '../../lib/lang';
import { preview } from '../../lib/preview';
import { fetchRsvp, saveRsvp, type RsvpRecord } from '../../lib/rsvp';
import { withCode } from '../../lib/errCode';
import type { InvitationDoc } from '../../types/guest';
import Reveal from './Reveal';
import SectionTitle from './SectionTitle';

const inputCls =
  'w-full rounded-xl border border-gold-500/60 bg-ivory-50 px-4 py-3 text-base text-maroon-900 placeholder:text-maroon-900/40 focus:border-crimson-600 focus:outline-none focus:ring-2 focus:ring-gold-400/50';

interface Props {
  /** Present on a personal link (/invite/<token>). Absent on the general page. */
  token?: string;
  guest?: InvitationDoc;
}

/**
 * RSVP works only from a personal link: the link already tells us who the guest is, so the form
 * asks nothing private (no name, no phone). One link = one response; sending again updates it.
 */
export default function Rsvp({ token, guest }: Props) {
  const { t, num } = useLang();
  const [saved, setSaved] = useState<RsvpRecord | null>(null);
  const [loaded, setLoaded] = useState(!token || preview.on);
  const [editing, setEditing] = useState(false);
  const [status, setStatus] = useState<'yes' | 'no' | null>(null);
  const [attendees, setAttendees] = useState(1);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!token || preview.on) return;
    let alive = true;
    fetchRsvp(token)
      .then((r) => {
        if (!alive) return;
        setSaved(r);
        setLoaded(true);
      })
      .catch((err) => {
        console.warn('could not read earlier RSVP', err);
        if (alive) setLoaded(true);
      });
    return () => {
      alive = false;
    };
  }, [token]);

  const max = guest?.maxAttendees ?? 1;

  const startEdit = () => {
    setStatus(saved?.status ?? null);
    setAttendees(saved && saved.attendees > 0 ? Math.min(saved.attendees, max) : max);
    setMessage(saved?.message ?? '');
    setError('');
    setEditing(true);
  };

  const onSubmit = async (ev: FormEvent) => {
    ev.preventDefault();
    if (busy || !token || !guest) return;
    if (status === null) {
      setError(t('कृपया छनोट गर्नुहोस्।', 'Please choose one option.'));
      return;
    }
    if (message.length > 500) {
      setError(t('सन्देश ५०० अक्षरभन्दा छोटो हुनुपर्छ।', 'Message must be under 500 characters.'));
      return;
    }
    if (preview.on) {
      setError(t('यो केवल preview हो — जवाफ सेभ हुँदैन।', 'This is only a preview — the response is not saved.'));
      return;
    }
    setBusy(true);
    setError('');
    try {
      const rec = await saveRsvp(token, { guestId: guest.guestId, status, attendees, message, side: guest.side, owner: guest.owner }, max);
      setSaved(rec);
      setEditing(false);
    } catch (err) {
      console.error(err);
      setError(withCode(t('पठाउन सकिएन। इन्टरनेट जाँचेर फेरि प्रयास गर्नुहोस्।', 'Could not send. Please check your connection and try again.'), err));
    } finally {
      setBusy(false);
    }
  };

  const wrap = (children: React.ReactNode) => (
    <section className="paper-lattice bg-ivory-50 px-6 py-20">
      <SectionTitle title={t('उपस्थिति जनाउनुहोस्', 'Kindly RSVP')} subtitle={t('RSVP', 'उपस्थिति')} />
      <Reveal>
        <div className="gold-frame mx-auto max-w-xl bg-ivory-100 p-6 sm:p-9">{children}</div>
      </Reveal>
    </section>
  );

  if (!token || !guest) {
    return wrap(
      <p className="font-body py-4 text-center text-lg text-maroon-900/80">
        {t('उपस्थिति जनाउन कृपया तपाईंलाई पठाइएको आफ्नै निमन्त्रणा link खोल्नुहोस्।', 'To RSVP, please open the personal invitation link that was sent to you.')}
      </p>,
    );
  }

  if (!loaded) {
    return wrap(
      <div className="flex justify-center py-8" role="status">
        <Loader2 className="h-7 w-7 animate-spin text-crimson-700" aria-label="Loading" />
      </div>,
    );
  }

  if (saved && !editing) {
    return wrap(
      <div className="py-6 text-center" role="status">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-crimson-700 text-gold-300">
          <Check className="h-7 w-7" aria-hidden="true" />
        </div>
        <h3 className="font-heading text-2xl text-crimson-700">{t('धन्यवाद!', 'Thank you!')}</h3>
        <p className="font-body mt-2 text-lg text-maroon-900/80">
          {saved.status === 'yes'
            ? t(`तपाईंको उपस्थितिको जवाफ प्राप्त भयो (${num(saved.attendees)} जना)। भेट्न आतुर छौं।`, `Your response has been received (${saved.attendees} attending). We look forward to seeing you.`)
            : t('तपाईंको जवाफ प्राप्त भयो। तपाईंको शुभकामनाको लागि धन्यवाद।', 'Your response has been received. Thank you for your good wishes.')}
        </p>
        <button type="button" onClick={startEdit} className="font-body mt-6 text-crimson-700 underline underline-offset-4">
          {t('जवाफ परिवर्तन गर्नुहोस्', 'Change my response')}
        </button>
      </div>,
    );
  }

  return wrap(
    <form onSubmit={onSubmit} noValidate className="space-y-6">
      <fieldset>
        <legend className="font-body mb-2 text-maroon-900">
          {t('के तपाईं उपस्थित हुनुहुन्छ?', 'Will you attend?')} <span className="text-crimson-600">*</span>
        </legend>
        <div className="grid grid-cols-2 gap-3">
          {([
            { v: 'yes', label: t('हुन्छु', 'Joyfully accept') },
            { v: 'no', label: t('हुन सक्दिनँ', 'Regretfully decline') },
          ] as const).map((o) => (
            <button
              key={o.v}
              type="button"
              onClick={() => setStatus(o.v)}
              aria-pressed={status === o.v}
              className={`rounded-xl border px-3 py-3 text-base transition-colors ${
                status === o.v ? 'border-crimson-700 bg-crimson-700 text-ivory-50' : 'border-gold-500/60 bg-ivory-50 text-maroon-900 hover:border-crimson-600'
              }`}
            >
              {o.label}
            </button>
          ))}
        </div>
      </fieldset>

      {status === 'yes' && max > 1 && (
        <div>
          <label htmlFor="rsvp-count" className="font-body mb-1 block text-maroon-900">
            {t('कति जना आउनुहुन्छ? (तपाईं सहित)', 'How many will attend? (including you)')}
          </label>
          <select id="rsvp-count" className={inputCls} value={attendees} onChange={(e) => setAttendees(Number(e.target.value))}>
            {Array.from({ length: max }, (_, i) => i + 1).map((n) => (
              <option key={n} value={n}>
                {num(n)}
              </option>
            ))}
          </select>
          <p className="font-body mt-1 text-sm text-maroon-900/60">{t(`यो निमन्त्रणा बढीमा ${num(max)} जनाका लागि हो।`, `This invitation is for up to ${max} people.`)}</p>
        </div>
      )}

      <div>
        <label htmlFor="rsvp-msg" className="font-body mb-1 block text-maroon-900">
          {t('शुभकामना सन्देश (ऐच्छिक)', 'Message (optional)')}
        </label>
        <textarea id="rsvp-msg" rows={3} className={inputCls} value={message} onChange={(e) => setMessage(e.target.value)} maxLength={500} />
      </div>

      {error && (
        <p className="rounded-xl border border-crimson-600/40 bg-crimson-600/10 px-4 py-3 text-crimson-700" role="alert">
          {error}
        </p>
      )}

      <button type="submit" disabled={busy} className="btn-royal flex w-full items-center justify-center gap-2 rounded-full bg-crimson-700 px-6 py-3.5 text-lg text-ivory-50 transition-colors hover:bg-maroon-800 disabled:opacity-60">
        {busy ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> : <Send className="h-5 w-5" aria-hidden="true" />}
        {busy ? t('पठाउँदै...', 'Sending...') : t('जवाफ पठाउनुहोस्', 'Send Response')}
      </button>
    </form>,
  );
}

import { rememberToken } from '../lib/guestToken';
import CoupleLoader from '../components/public/couple/CoupleLoader';
import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useLang } from '../lib/lang';
import { fetchInvitationDoc, trackOpen } from '../lib/invite';
import { preview } from '../lib/preview';
import type { InvitationDoc } from '../types/guest';
import InvitationPage from './InvitationPage';

type State = { kind: 'loading' } | { kind: 'invalid' } | { kind: 'error' } | { kind: 'ok'; doc: InvitationDoc };

/** /invite/<token>: the personal invitation. The token is looked up; nothing else about the guest is exposed. */
export default function InvitePage() {
  const { token = '' } = useParams();
  const { t } = useLang();
  const [state, setState] = useState<State>({ kind: 'loading' });

  useEffect(() => {
    let alive = true;
    if (preview.on && preview.guest) {
      // Preview from the Tracker: show the greeting given in the link. Nothing is read or counted.
      setState({ kind: 'ok', doc: preview.guest });
      return;
    }
    fetchInvitationDoc(token)
      .then((doc) => {
        if (!alive) return;
        if (!doc) setState({ kind: 'invalid' });
        else {
          setState({ kind: 'ok', doc });
          void trackOpen(token, doc);
          rememberToken(token);
        }
      })
      .catch((err) => {
        console.error(err);
        if (alive) setState({ kind: 'error' });
      });
    return () => {
      alive = false;
    };
  }, [token]);

  useEffect(() => {
    const m = document.createElement('meta');
    m.name = 'robots';
    m.content = 'noindex, nofollow';
    document.head.appendChild(m);
    return () => m.remove();
  }, []);

  if (state.kind === 'ok') return <InvitationPage guest={state.doc} token={token} />;

  return (
    <div className="bg-maroon-royal flex min-h-screen items-center justify-center px-6 text-center text-gold-300" role={state.kind === 'loading' ? 'status' : 'alert'}>
      {state.kind === 'loading' && <CoupleLoader message={t('लोड हुँदैछ...', 'Loading...')} />}
      <p className="font-heading max-w-sm text-xl leading-relaxed">
        {state.kind === 'invalid' && t('यो निमन्त्रणा link मिलेन। कृपया पठाउने व्यक्तिसँग सही link मागौँ।', 'This invitation link is not valid. Please ask the sender for the correct link.')}
        {state.kind === 'error' && t('निमन्त्रणा लोड गर्न सकिएन। इन्टरनेट जाँचेर फेरि प्रयास गर्नुहोस्।', 'Could not load the invitation. Check your connection and try again.')}
      </p>
    </div>
  );
}

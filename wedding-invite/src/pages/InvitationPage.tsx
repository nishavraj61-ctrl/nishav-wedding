import TraditionalPage from '../components/public/TraditionalPage';
import CoupleLoader from '../components/public/couple/CoupleLoader';
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { useInvitation } from '../hooks/useInvitation';
import { fontVars, loadFonts } from '../lib/fonts';
import { useLang } from '../lib/lang';
import Petals from '../components/public/Petals';
import LangSwitcher from '../components/public/LangSwitcher';
import MusicPlayer from '../components/public/MusicPlayer';
import { useMedia } from '../hooks/useMedia';
import Opening from '../components/public/Opening';
import { preview } from '../lib/preview';
import type { InvitationDoc } from '../types/guest';
import { asSide, visibleEvents, type Side } from '../lib/side';
import { useFamilyList } from '../hooks/useFamilyList';

const OPENED_KEY = 'wedding_opened_v1';

function wasOpened(): boolean {
  if (preview.on) return preview.skipOpening;
  try {
    return sessionStorage.getItem(OPENED_KEY) === '1';
  } catch {
    return false;
  }
}

export default function InvitationPage({ guest, token, familySide }: { guest?: InvitationDoc; token?: string; familySide?: Side }) {
  // which family's darshanabhilashi list this visitor sees: the guest's own side, else the family link's side, else none
  const side: Side | null = guest ? asSide(guest.side) : (familySide ?? null);
  const { data: fullData, loading, error } = useInvitation();
  // each guest sees the shared events and the events of their own side only
  const data = useMemo(() => {
    const events = visibleEvents(fullData.events, side);
    const countdownEventId = events.some((e) => e.id === fullData.countdownEventId) ? fullData.countdownEventId : (events[0]?.id ?? '');
    return { ...fullData, events, countdownEventId };
  }, [fullData, side]);
  const { list: familyList } = useFamilyList(side);
  const media = useMedia();
  const { t, nm } = useLang();
  const [opened, setOpened] = useState(wasOpened);
  const [, setStarted] = useState(wasOpened);
  const [petals, setPetals] = useState(false);
  const petalTimer = useRef<number>(0);

  useEffect(() => () => window.clearTimeout(petalTimer.current), []);

  useEffect(() => {
    loadFonts([data.fonts.name, data.fonts.heading, data.fonts.body]);
  }, [data.fonts.name, data.fonts.heading, data.fonts.body]);

  useEffect(() => {
    document.title = `${t(data.headingNe, data.headingEn)} | ${nm(data.groomNe, data.groomEn)} & ${nm(data.brideNe, data.brideEn)}`;
  }, [data, t, nm]);

  const greeting = guest ? t(guest.salutationNe, guest.salutationEn) : '';

  const style = useMemo(() => fontVars(data.fonts) as CSSProperties, [data.fonts]);

  const handleStart = () => {
    setStarted(true);
    setPetals(true);
    petalTimer.current = window.setTimeout(() => setPetals(false), 13000);
  };

  const handleOpen = () => {
    setOpened(true);
    window.scrollTo(0, 0);
    if (preview.on) return;
    try {
      sessionStorage.setItem(OPENED_KEY, '1');
    } catch {
      /* ignore */
    }
  };

  if (loading) {
    return (
      <div className="bg-maroon-royal flex min-h-screen items-center justify-center text-gold-300" role="status">
        <CoupleLoader message={t('लोड हुँदैछ...', 'Loading...')} />
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-ivory-50 px-6 text-center" role="alert">
        <p className="font-heading text-xl text-crimson-700">{t('निमन्त्रणा लोड गर्न सकिएन। कृपया फेरि प्रयास गर्नुहोस्।', 'Could not load the invitation. Please try again.')}</p>
      </div>
    );
  }

  return (
    <div style={style}>
      <LangSwitcher />
      <MusicPlayer music={media.music} />
      {!opened && <Opening data={data} onStart={handleStart} onOpen={handleOpen} />}
      {petals && (
        <div className="pointer-events-none fixed inset-0 z-40">
          <Petals count={34} seed={11} fall="112vh" />
        </div>
      )}
      <TraditionalPage data={data} guest={guest} token={token} greeting={greeting} side={side} familyList={familyList} />
    </div>
  );
}

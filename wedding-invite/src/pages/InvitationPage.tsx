import CoupleLoader from '../components/public/couple/CoupleLoader';
import OurCouple from '../components/public/couple/OurCouple';
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { useInvitation } from '../hooks/useInvitation';
import { fontVars, loadFonts } from '../lib/fonts';
import { useLang } from '../lib/lang';
import Blessings from '../components/public/Blessings';
import Countdown from '../components/public/Countdown';
import DhakaBand from '../components/public/DhakaBand';
import Petals from '../components/public/Petals';
import Couple from '../components/public/Couple';
import Details from '../components/public/Details';
import Footer from '../components/public/Footer';
import Hero from '../components/public/Hero';
import LangSwitcher from '../components/public/LangSwitcher';
import RoyalCard from '../components/public/RoyalCard';
import MusicPlayer from '../components/public/MusicPlayer';
import Gallery from '../components/public/Gallery';
import { useMedia } from '../hooks/useMedia';
import Opening from '../components/public/Opening';
import Rsvp from '../components/public/Rsvp';
import MemoriesTeaser from '../components/public/MemoriesTeaser';
import CardDownload from '../components/public/CardDownload';
import { preview } from '../lib/preview';
import type { InvitationDoc } from '../types/guest';
import { visibleEvents } from '../lib/side';

const OPENED_KEY = 'wedding_opened_v1';

function wasOpened(): boolean {
  if (preview.on) return preview.skipOpening;
  try {
    return sessionStorage.getItem(OPENED_KEY) === '1';
  } catch {
    return false;
  }
}

export default function InvitationPage({ guest, token }: { guest?: InvitationDoc; token?: string }) {
  const { data: fullData, loading, error } = useInvitation();
  // each guest sees the shared events and the events of their own side only
  const data = useMemo(() => {
    const events = visibleEvents(fullData.events, guest ? guest.side : null);
    const countdownEventId = events.some((e) => e.id === fullData.countdownEventId) ? fullData.countdownEventId : (events[0]?.id ?? '');
    return { ...fullData, events, countdownEventId };
  }, [fullData, guest]);
  const media = useMedia();
  const { t, nm } = useLang();
  const [opened, setOpened] = useState(wasOpened);
  const [started, setStarted] = useState(wasOpened);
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
      <main>
        <RoyalCard data={data} started={started} guestGreeting={greeting} />
        <DhakaBand />
        <Hero data={data} started={started} compact />
        <DhakaBand />
        <Blessings data={data} />
        <Couple data={data} />
        <OurCouple />
        <Gallery gallery={media.gallery} />
        <DhakaBand />
        <Details data={data} />
        <Countdown data={data} />
        {guest && greeting && <CardDownload data={data} salutation={greeting} />}
        <Rsvp token={token} guest={guest} />
        <MemoriesTeaser token={token} />
      </main>
      <DhakaBand />
      <Footer data={data} />
    </div>
  );
}

import { useCallback, useEffect, useRef, useState } from 'react';
import { Music, Pause, Play, SlidersHorizontal, Volume2, VolumeX, X } from 'lucide-react';
import { useLang } from '../../lib/lang';
import { preview } from '../../lib/preview';
import type { InvitationMedia } from '../../types/media';

const PREF_KEY = 'wedding_music_pref_v1';

interface Pref {
  off?: boolean; // the guest switched the music off during this visit
  vol?: number;
}

const readPref = (): Pref => {
  try {
    return JSON.parse(sessionStorage.getItem(PREF_KEY) || '{}') as Pref;
  } catch {
    return {};
  }
};
const writePref = (p: Pref) => {
  try {
    sessionStorage.setItem(PREF_KEY, JSON.stringify(p));
  } catch {
    /* remembered for this page view only */
  }
};

/** iPhone Safari ignores audio.volume (only the phone's buttons change it). */
const volumeWorks = (): boolean => {
  try {
    const a = new Audio();
    a.volume = 0.5;
    return a.volume === 0.5;
  } catch {
    return false;
  }
};

/**
 * Background music for the whole invitation. The <audio> element lives in this one component,
 * which sits at the top of the invitation page, so music keeps playing while the guest scrolls
 * between sections, opens the gallery or switches language. Browsers only allow sound after a tap,
 * so it starts on the guest's first tap (the "open invitation" button counts) unless they switched it off.
 */
export default function MusicPlayer({ music }: { music: InvitationMedia['music'] }) {
  const { t } = useLang();
  const track = music.enabled ? music.tracks.find((x) => x.id === music.selectedId) : undefined;
  const audio = useRef<HTMLAudioElement>(null);
  const [pref, setPref] = useState<Pref>(readPref);
  const [playing, setPlaying] = useState(false);
  const [open, setOpen] = useState(false);
  const [vol, setVol] = useState(() => readPref().vol ?? music.volume);
  const [canVol] = useState(volumeWorks);
  const wantPlay = useRef(false); // we asked for sound (used to resume after the tab was hidden)
  const fade = useRef<number>(0);

  const setVolume = useCallback((v: number) => {
    setVol(v);
    if (audio.current) audio.current.volume = v;
    setPref((p) => {
      const n = { ...p, vol: v };
      writePref(n);
      return n;
    });
  }, []);

  const start = useCallback(() => {
    const a = audio.current;
    if (!a) return;
    wantPlay.current = true;
    if (canVol) {
      window.clearInterval(fade.current);
      a.volume = 0;
      let step = 0;
      fade.current = window.setInterval(() => {
        step += 1;
        a.volume = Math.min(vol, (vol * step) / 12);
        if (step >= 12) window.clearInterval(fade.current);
      }, 120);
    }
    a.play().then(
      () => setPlaying(true),
      () => {
        wantPlay.current = false; // blocked: wait for the next tap
        setPlaying(false);
      },
    );
  }, [canVol, vol]);

  const stop = useCallback(() => {
    wantPlay.current = false;
    window.clearInterval(fade.current);
    audio.current?.pause();
    setPlaying(false);
  }, []);

  // First tap anywhere starts the music (browsers block sound before a tap).
  useEffect(() => {
    if (!track || pref.off || preview.on) return;
    const go = () => {
      if (!wantPlay.current) start();
      remove();
    };
    const remove = () => {
      window.removeEventListener('click', go, true);
      window.removeEventListener('touchend', go, true);
      window.removeEventListener('keydown', go, true);
    };
    window.addEventListener('click', go, true);
    window.addEventListener('touchend', go, true);
    window.addEventListener('keydown', go, true);
    return remove;
  }, [track, pref.off, start]);

  // Pause when the phone screen is locked or the tab is hidden; resume when back.
  useEffect(() => {
    const onVis = () => {
      const a = audio.current;
      if (!a) return;
      if (document.hidden) a.pause();
      else if (wantPlay.current) void a.play().catch(() => undefined);
    };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);

  // The admin switched the track or turned music off while a guest is listening.
  useEffect(() => {
    if (!track) {
      stop();
      return;
    }
    if (wantPlay.current) void audio.current?.play().catch(() => undefined);
  }, [track?.id, track?.url]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => () => window.clearInterval(fade.current), []);

  if (!track) return null;

  const toggleOnOff = () => {
    const off = !pref.off;
    const n = { ...pref, off };
    setPref(n);
    writePref(n);
    if (off) stop();
    else start();
  };
  const playPause = () => (playing ? stop() : start());

  return (
    <div className="fixed bottom-[max(1rem,env(safe-area-inset-bottom))] left-3 z-[60] flex flex-col items-start gap-2" data-testid="music">
      <audio
        ref={audio}
        src={track.url}
        loop
        preload="none"
        playsInline
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onError={() => {
          wantPlay.current = false;
          setPlaying(false);
        }}
      />
      {open && (
        <div className="sheet-panel w-64 rounded-2xl border border-gold-500/70 bg-maroon-950/95 p-4 text-gold-300 shadow-2xl backdrop-blur" role="group" aria-label={t('संगीत', 'Music')}>
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-xs uppercase tracking-widest text-gold-400/70">{t('संगीत', 'Music')}</p>
              <p className="truncate font-heading text-base text-ivory-50">{track.title}</p>
            </div>
            <button type="button" onClick={() => setOpen(false)} className="-mr-1 -mt-1 flex h-9 w-9 items-center justify-center rounded-full hover:bg-white/10" aria-label={t('बन्द', 'Close')}>
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
          <div className="mt-3 flex items-center gap-3">
            <button type="button" onClick={playPause} disabled={!!pref.off} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gold-400 text-maroon-950 disabled:opacity-40" aria-label={playing ? t('रोक्नुहोस्', 'Pause') : t('बजाउनुहोस्', 'Play')} data-testid="music-playpause">
              {playing ? <Pause className="h-5 w-5" aria-hidden="true" /> : <Play className="h-5 w-5" aria-hidden="true" />}
            </button>
            {canVol ? (
              <label className="flex min-w-0 flex-1 items-center gap-2">
                {vol === 0 ? <VolumeX className="h-4 w-4 shrink-0" aria-hidden="true" /> : <Volume2 className="h-4 w-4 shrink-0" aria-hidden="true" />}
                <input type="range" min={0} max={1} step={0.05} value={vol} onChange={(e) => setVolume(Number(e.target.value))} className="h-8 min-w-0 flex-1 accent-[#d9b65c]" aria-label={t('आवाज', 'Volume')} data-testid="music-volume" />
              </label>
            ) : (
              <p className="flex-1 text-xs leading-snug text-gold-300/80">{t('आवाज फोनको बटनले मिलाउनुहोस्।', 'Use your phone’s volume buttons.')}</p>
            )}
          </div>
        </div>
      )}
      <div className="flex items-center rounded-full border border-gold-500/70 bg-maroon-900/90 p-1 shadow-lg backdrop-blur">
        <button
          type="button"
          onClick={toggleOnOff}
          aria-pressed={!pref.off}
          aria-label={pref.off ? t('संगीत खोल्नुहोस् (ON)', 'Turn music ON') : t('संगीत बन्द गर्नुहोस् (OFF)', 'Turn music OFF')}
          className={`flex h-11 items-center gap-2 rounded-full px-3.5 text-sm font-semibold ${pref.off ? 'text-gold-300' : 'bg-gold-400 text-maroon-950'}`}
          data-testid="music-toggle"
        >
          {pref.off ? <VolumeX className="h-5 w-5" aria-hidden="true" /> : <Music className="h-5 w-5" aria-hidden="true" />}
          {!pref.off && playing ? (
            <span className="eq" aria-hidden="true">
              <i />
              <i />
              <i />
            </span>
          ) : null}
          <span>{pref.off ? 'OFF' : 'ON'}</span>
        </button>
        <button type="button" onClick={() => setOpen((o) => !o)} className="flex h-11 w-11 items-center justify-center rounded-full text-gold-300 hover:bg-white/10" aria-label={t('संगीत नियन्त्रण', 'Music controls')} aria-expanded={open}>
          <SlidersHorizontal className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

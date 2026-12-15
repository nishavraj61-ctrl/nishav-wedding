import { useCallback, useEffect, useRef, useState } from 'react';
import { Music, VolumeX } from 'lucide-react';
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
  const [native] = useState(volumeWorks); // false on iPhone/iPad Safari: audio.volume is read-only there
  const wantPlay = useRef(false); // we asked for sound (used to resume after the tab was hidden)
  const fade = useRef<number>(0);
  const root = useRef<HTMLDivElement>(null);

  // The level this app plays at (a share of the device's own volume): the guest's slider if they moved it this visit,
  // otherwise the administrator's setting - always the CURRENT one (it can arrive after the page first renders).
  const vol = music.volume;
  const volRef = useRef(vol);
  volRef.current = vol;

  // iPhone: the only way to control our own loudness is a Web Audio gain. It needs the song bytes from our own page
  // (a blob), otherwise the browser mutes cross-origin audio. If that is not possible we fall back to plain playback.
  const [blobUrl, setBlobUrl] = useState('');
  const [gainFailed, setGainFailed] = useState(false);
  const ctxRef = useRef<AudioContext | null>(null);
  const gainRef = useRef<GainNode | null>(null);
  const deviceOnly = useRef(false); // playback already began on the original file: do not swap it mid-song

  const applyNow = useCallback((v: number) => {
    const a = audio.current;
    if (a && native) a.volume = v;
    const g = gainRef.current;
    if (g && ctxRef.current) {
      g.gain.cancelScheduledValues(0);
      g.gain.setTargetAtTime(v, ctxRef.current.currentTime, 0.03);
    }
    root.current?.setAttribute('data-gain', v.toFixed(2));
  }, [native]);

  // The administrator changed the volume while a guest is listening (or it finished loading): apply it, unless the guest chose their own.
  useEffect(() => {
    if (wantPlay.current) applyNow(vol);
  }, [vol, applyNow]);

  useEffect(() => {
    if (!track || native || preview.on) return;
    let url = '';
    let dead = false;
    setGainFailed(false);
    fetch(track.url)
      .then((r) => (r.ok ? r.blob() : Promise.reject(new Error('fetch'))))
      .then((b) => {
        if (dead) return;
        if (deviceOnly.current) return; // already playing the original file
        url = URL.createObjectURL(b);
        setBlobUrl(url);
      })
      .catch(() => !dead && setGainFailed(true));
    return () => {
      dead = true;
      setBlobUrl('');
      if (url) URL.revokeObjectURL(url);
    };
  }, [track?.url, native]); // eslint-disable-line react-hooks/exhaustive-deps

  const start = useCallback(() => {
    const a = audio.current;
    if (!a) return;
    wantPlay.current = true;
    const target = volRef.current;
    window.clearInterval(fade.current);
    if (native) {
      a.volume = 0;
      let step = 0;
      fade.current = window.setInterval(() => {
        step += 1;
        a.volume = Math.min(volRef.current, (volRef.current * step) / 12);
        if (step >= 12) window.clearInterval(fade.current);
      }, 120);
    } else if (a.src.startsWith('blob:') && !gainFailed) {
      try {
        if (!gainRef.current) {
          const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
          if (!Ctor) throw new Error('no-web-audio');
          const ctx = new Ctor();
          const src = ctx.createMediaElementSource(a);
          const g = ctx.createGain();
          g.gain.value = 0;
          src.connect(g);
          g.connect(ctx.destination);
          ctxRef.current = ctx;
          gainRef.current = g;
        }
        const ctx = ctxRef.current!;
        void ctx.resume();
        const g = gainRef.current!;
        g.gain.cancelScheduledValues(0);
        g.gain.setValueAtTime(0, ctx.currentTime);
        g.gain.linearRampToValueAtTime(target, ctx.currentTime + 1.4);
        root.current?.setAttribute('data-gain', target.toFixed(2));
      } catch {
        setGainFailed(true); // plain playback, the phone's own volume only
      }
    } else {
      deviceOnly.current = true; // the song file was not ready: play it as it is
    }
    a.play().then(
      () => setPlaying(true),
      () => {
        wantPlay.current = false; // blocked: wait for the next tap
        setPlaying(false);
      },
    );
  }, [native, gainFailed]);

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
      else if (wantPlay.current) {
        void ctxRef.current?.resume();
        void a.play().catch(() => undefined);
      }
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

  useEffect(
    () => () => {
      window.clearInterval(fade.current);
      void ctxRef.current?.close();
    },
    [],
  );

  if (!track) return null;

  const toggleOnOff = () => {
    const off = !pref.off;
    const n = { ...pref, off };
    setPref(n);
    writePref(n);
    if (off) stop();
    else start();
  };

  const mode = native ? 'native' : blobUrl && !gainFailed ? 'gain' : 'device';

  return (
    <div
      ref={root}
      className="fixed right-3 top-[max(0.75rem,env(safe-area-inset-top))] z-[60]"
      data-testid="music"
      data-volume-mode={mode}
      data-level={vol.toFixed(2)}
    >
      <audio
        ref={audio}
        src={blobUrl || track.url}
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
      {/* one small ON/OFF pill (the touch area stays about 44 px tall) */}
      <button
        type="button"
        onClick={toggleOnOff}
        aria-pressed={!pref.off}
        aria-label={pref.off ? t('संगीत खोल्नुहोस् (ON)', 'Turn music ON') : t('संगीत बन्द गर्नुहोस् (OFF)', 'Turn music OFF')}
        className={`relative flex h-7 items-center gap-1 rounded-full border border-gold-500/60 px-2.5 text-[11px] font-semibold leading-none tracking-wide shadow-md backdrop-blur before:absolute before:-inset-2 before:content-[''] ${pref.off ? 'bg-maroon-900/85 text-gold-300' : 'bg-gold-400 text-maroon-950'}`}
        data-testid="music-toggle"
      >
        {/* the playing bars take the icon's place so the pill never changes width */}
        {pref.off ? (
          <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
        ) : playing ? (
          <span className="flex h-3.5 w-3.5 items-center justify-center" aria-hidden="true">
            <span className="eq eq-sm">
              <i />
              <i />
              <i />
            </span>
          </span>
        ) : (
          <Music className="h-3.5 w-3.5" aria-hidden="true" />
        )}
        <span>{pref.off ? 'OFF' : 'ON'}</span>
      </button>
    </div>
  );
}

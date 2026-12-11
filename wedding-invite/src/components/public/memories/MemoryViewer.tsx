import { useCallback, useEffect, useRef, useState, type PointerEvent as RPointerEvent } from 'react';
import { ChevronLeft, ChevronRight, Download, ExternalLink, Maximize2, Pause, Play, Share2, X } from 'lucide-react';
import { useLang } from '../../../lib/lang';
import { parseVideoUrl } from '../../../lib/memories';
import type { MemoryItem } from '../../../types/memories';

const SLIDE_MS = 4500;

function youtubeId(url: string): string {
  const v = parseVideoUrl(url);
  return v?.type === 'youtube' ? v.id : '';
}

/** Full-screen viewer: swipe/arrow keys, photo + video playback, slideshow, download, share. */
export default function MemoryViewer({ items, index, onIndex, onClose, autoplay = false }: { items: MemoryItem[]; index: number; onIndex: (i: number) => void; onClose: () => void; autoplay?: boolean }) {
  const { t } = useLang();
  const n = items.length;
  const item = items[index];
  const [playing, setPlaying] = useState(autoplay);
  const [dx, setDx] = useState(0);
  const start = useRef<{ x: number; y: number } | null>(null);
  const moved = useRef(false);
  const box = useRef<HTMLDivElement>(null);
  const [note, setNote] = useState('');

  const go = useCallback((dir: -1 | 1) => onIndex((index + dir + n) % n), [index, n, onIndex]);

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight') go(1);
      if (e.key === 'ArrowLeft') go(-1);
    };
    window.addEventListener('keydown', key);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', key);
      document.body.style.overflow = prev;
    };
  }, [go, onClose]);

  // slideshow: photos advance by themselves; a video holds the slideshow until the viewer moves on
  useEffect(() => {
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (!playing || n < 2 || item?.kind === 'video' || reduced) return;
    const id = window.setTimeout(() => go(1), SLIDE_MS);
    return () => window.clearTimeout(id);
  }, [playing, item, n, go]);

  useEffect(() => {
    [items[(index + 1) % n], items[(index - 1 + n) % n]].forEach((it) => {
      if (it?.kind === 'photo') new Image().src = it.url;
    });
  }, [index, items, n]);

  useEffect(() => {
    if (!note) return;
    const id = window.setTimeout(() => setNote(''), 3000);
    return () => window.clearTimeout(id);
  }, [note]);

  if (!item) return null;
  const cap = t(item.captionNe, item.captionEn).trim();
  const yt = item.videoType === 'youtube' ? youtubeId(item.url) : '';
  const canDownload = item.kind === 'photo' || item.videoType === 'file';
  const pageUrl = `${window.location.origin}/memories`;

  const download = async () => {
    try {
      const res = await fetch(item.url);
      const blob = await res.blob();
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `wedding-memory-${item.id}.${item.kind === 'video' ? 'mp4' : 'jpg'}`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    } catch {
      window.open(item.url, '_blank', 'noopener'); // cross-site file: let the browser open it so it can be saved
      setNote(t('फोटो खुल्यो — थिचिराखेर सेभ गर्नुहोस्', 'Opened in a new tab — press and hold to save'));
    }
  };

  const share = async () => {
    const text = t('हाम्रो विवाहका सम्झना', 'Our wedding memories');
    try {
      if (navigator.share) {
        await navigator.share({ title: text, text, url: pageUrl });
        return;
      }
    } catch (err) {
      if ((err as Error).name === 'AbortError') return;
    }
    window.open(`https://wa.me/?text=${encodeURIComponent(`${text}\n${pageUrl}`)}`, '_blank', 'noopener');
  };

  const bind = {
    onPointerDown: (e: RPointerEvent) => {
      start.current = { x: e.clientX, y: e.clientY };
      moved.current = false;
    },
    onPointerMove: (e: RPointerEvent) => {
      const s = start.current;
      if (!s) return;
      const x = e.clientX - s.x;
      if (Math.abs(x) > 8 && Math.abs(x) > Math.abs(e.clientY - s.y)) {
        moved.current = true;
        setDx(x);
      }
    },
    onPointerUp: (e: RPointerEvent) => {
      const s = start.current;
      start.current = null;
      if (!s) return;
      const x = e.clientX - s.x;
      setDx(0);
      if (moved.current && Math.abs(x) > 45) {
        setPlaying(false);
        go(x < 0 ? 1 : -1);
      }
    },
    onPointerCancel: () => {
      start.current = null;
      setDx(0);
    },
  };

  const iconBtn = 'flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-gold-300 hover:bg-white/20 disabled:opacity-40';
  return (
    <div ref={box} className="sheet-backdrop fixed inset-0 z-[80] flex flex-col bg-black/95" role="dialog" aria-modal="true" aria-label={t('सम्झना हेर्नुहोस्', 'Memory viewer')} data-testid="memory-viewer">
      <div className="flex items-center justify-between gap-2 px-4 pt-[max(0.75rem,env(safe-area-inset-top))] text-gold-300">
        <p className="text-sm tabular-nums" data-testid="viewer-count">
          {index + 1} / {n}
        </p>
        <div className="flex items-center gap-2">
          {n > 1 && (
            <button type="button" onClick={() => setPlaying((p) => !p)} className={iconBtn} aria-pressed={playing} aria-label={playing ? t('स्लाइडशो रोक्नुहोस्', 'Pause slideshow') : t('स्लाइडशो चलाउनुहोस्', 'Play slideshow')} data-testid="viewer-slideshow">
              {playing ? <Pause className="h-5 w-5" aria-hidden="true" /> : <Play className="h-5 w-5" aria-hidden="true" />}
            </button>
          )}
          {canDownload && (
            <button type="button" onClick={() => void download()} className={iconBtn} aria-label={t('डाउनलोड', 'Download')} data-testid="viewer-download">
              <Download className="h-5 w-5" aria-hidden="true" />
            </button>
          )}
          <button type="button" onClick={() => void share()} className={iconBtn} aria-label={t('सेयर', 'Share')} data-testid="viewer-share">
            <Share2 className="h-5 w-5" aria-hidden="true" />
          </button>
          {typeof document.documentElement.requestFullscreen === 'function' && (
            <button type="button" onClick={() => (document.fullscreenElement ? void document.exitFullscreen() : void box.current?.requestFullscreen().catch(() => undefined))} className={`${iconBtn} hidden sm:flex`} aria-label={t('फुल स्क्रिन', 'Full screen')}>
              <Maximize2 className="h-5 w-5" aria-hidden="true" />
            </button>
          )}
          <button type="button" onClick={onClose} className={iconBtn} aria-label={t('बन्द', 'Close')} data-testid="viewer-close">
            <X className="h-6 w-6" aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden px-2" style={{ touchAction: 'pan-y' }} {...(item.kind === 'photo' ? bind : {})}>
        {item.kind === 'photo' ? (
          <img key={item.id} src={item.url} alt={cap} draggable={false} className="lb-img max-h-full max-w-full select-none object-contain" style={{ transform: `translateX(${dx}px)`, transition: dx ? 'none' : 'transform 0.25s ease' }} />
        ) : yt ? (
          <iframe key={item.id} title={cap || 'video'} src={`https://www.youtube-nocookie.com/embed/${yt}?rel=0&playsinline=1`} className="aspect-video max-h-full w-full max-w-4xl rounded-lg border-0" allow="accelerometer; autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen data-testid="viewer-youtube" />
        ) : item.videoType === 'file' ? (
          <video key={item.id} src={item.url} poster={item.thumb || undefined} controls playsInline preload="metadata" className="max-h-full max-w-full rounded-lg" data-testid="viewer-video" />
        ) : (
          <a href={item.url} target="_blank" rel="noopener noreferrer" className="btn-royal font-body inline-flex min-h-12 items-center gap-2 rounded-full bg-crimson-700 px-6 text-lg text-ivory-50">
            <ExternalLink className="h-5 w-5" aria-hidden="true" />
            {t('भिडियो खोल्नुहोस्', 'Open video')}
          </a>
        )}
        {n > 1 && (
          <>
            <button type="button" onClick={() => { setPlaying(false); go(-1); }} className="absolute left-2 top-1/2 hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/10 text-gold-300 hover:bg-white/20 sm:flex" aria-label={t('अघिल्लो', 'Previous')} data-testid="viewer-prev">
              <ChevronLeft className="h-6 w-6" aria-hidden="true" />
            </button>
            <button type="button" onClick={() => { setPlaying(false); go(1); }} className="absolute right-2 top-1/2 hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/10 text-gold-300 hover:bg-white/20 sm:flex" aria-label={t('अर्को', 'Next')} data-testid="viewer-next">
              <ChevronRight className="h-6 w-6" aria-hidden="true" />
            </button>
          </>
        )}
      </div>

      <div className="min-h-[4.5rem] px-6 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3 text-center">
        {cap && <p className="font-heading text-lg leading-snug text-ivory-50">{cap}</p>}
        {item.by && <p className="font-body mt-1 text-sm text-gold-300/80">{t(`${item.by} बाट`, `Shared by ${item.by}`)}</p>}
        {note && <p className="font-body mt-1 text-sm text-gold-300" role="status">{note}</p>}
      </div>
    </div>
  );
}

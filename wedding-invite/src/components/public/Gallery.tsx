import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as RPointerEvent } from 'react';
import { ChevronLeft, ChevronRight, GalleryHorizontal, LayoutGrid, Pause, Play, X } from 'lucide-react';
import { useLang } from '../../lib/lang';
import { GALLERY_CATEGORIES, type GalleryCategory, type GalleryItem, type InvitationMedia } from '../../types/media';
import Reveal from './Reveal';
import SectionTitle from './SectionTitle';

/** Horizontal swipe for touch and mouse. Calls onSwipe(-1|1) when the finger moves far enough. */
function useSwipe(onSwipe: (dir: -1 | 1) => void, onTap?: () => void) {
  const start = useRef<{ x: number; y: number; t: number } | null>(null);
  const [dx, setDx] = useState(0);
  const moved = useRef(false);
  return {
    dx,
    bind: {
      onPointerDown: (e: RPointerEvent) => {
        start.current = { x: e.clientX, y: e.clientY, t: Date.now() };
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
        if (moved.current && Math.abs(x) > 45) onSwipe(x < 0 ? 1 : -1);
        else if (!moved.current && Math.abs(x) < 8) onTap?.();
      },
      onPointerCancel: () => {
        start.current = null;
        setDx(0);
      },
      style: { touchAction: 'pan-y' as const },
    },
  };
}

function Lightbox({ items, index, onIndex, onClose }: { items: GalleryItem[]; index: number; onIndex: (i: number) => void; onClose: () => void }) {
  const { t } = useLang();
  const n = items.length;
  const go = useCallback((dir: -1 | 1) => onIndex((index + dir + n) % n), [index, n, onIndex]);
  const swipe = useSwipe(go);
  const item = items[index];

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

  // preload neighbours so swiping feels instant
  useEffect(() => {
    [items[(index + 1) % n], items[(index - 1 + n) % n]].forEach((it) => {
      if (it) new Image().src = it.url;
    });
  }, [index, items, n]);

  if (!item) return null;
  const cap = t(item.captionNe, item.captionEn).trim();
  return (
    <div className="sheet-backdrop fixed inset-0 z-[80] flex flex-col bg-black/95" role="dialog" aria-modal="true" aria-label={t('फोटो', 'Photo')} data-testid="lightbox">
      <div className="flex items-center justify-between px-4 pt-[max(0.75rem,env(safe-area-inset-top))] text-gold-300">
        <p className="text-sm tabular-nums">
          {index + 1} / {n}
        </p>
        <button type="button" onClick={onClose} className="flex h-11 w-11 items-center justify-center rounded-full bg-white/10 hover:bg-white/20" aria-label={t('बन्द', 'Close')} data-testid="lightbox-close">
          <X className="h-6 w-6" aria-hidden="true" />
        </button>
      </div>
      <div className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden px-2" {...swipe.bind}>
        <img
          key={item.id}
          src={item.url}
          alt={cap || ''}
          draggable={false}
          className="lb-img max-h-full max-w-full select-none object-contain"
          style={{ transform: `translateX(${swipe.dx}px)`, transition: swipe.dx ? 'none' : 'transform 0.25s ease' }}
        />
        {n > 1 && (
          <>
            <button type="button" onClick={() => go(-1)} className="absolute left-2 top-1/2 hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/10 text-gold-300 hover:bg-white/20 sm:flex" aria-label={t('अघिल्लो', 'Previous')}>
              <ChevronLeft className="h-6 w-6" aria-hidden="true" />
            </button>
            <button type="button" onClick={() => go(1)} className="absolute right-2 top-1/2 hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/10 text-gold-300 hover:bg-white/20 sm:flex" aria-label={t('अर्को', 'Next')}>
              <ChevronRight className="h-6 w-6" aria-hidden="true" />
            </button>
          </>
        )}
      </div>
      <div className="min-h-[4.5rem] px-6 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3 text-center">
        {cap && <p className="font-heading text-lg leading-snug text-ivory-50">{cap}</p>}
      </div>
    </div>
  );
}

function Slideshow({ items, onOpen }: { items: GalleryItem[]; onOpen: (i: number) => void }) {
  const { t } = useLang();
  const n = items.length;
  const [i, setI] = useState(0);
  const [auto, setAuto] = useState(true);
  const [visible, setVisible] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const idx = Math.min(i, n - 1);
  const go = useCallback((dir: -1 | 1) => setI((cur) => (Math.min(cur, n - 1) + dir + n) % n), [n]);
  const swipe = useSwipe(
    (dir) => {
      setAuto(false);
      go(dir);
    },
    () => onOpen(idx),
  );

  useEffect(() => {
    const el = box.current;
    if (!el || !('IntersectionObserver' in window)) return setVisible(true);
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { threshold: 0.4 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (!auto || !visible || n < 2 || reduced) return;
    const id = window.setInterval(() => go(1), 4800);
    return () => window.clearInterval(id);
  }, [auto, visible, n, go]);

  const cap = t(items[idx].captionNe, items[idx].captionEn).trim();
  return (
    <div>
      <div ref={box} className="relative mx-auto aspect-[4/5] w-full max-w-md overflow-hidden rounded-t-[3rem] rounded-b-2xl border-2 border-gold-400 bg-brick-900 shadow-2xl" {...swipe.bind} data-testid="slideshow">
        <div className="flex h-full" style={{ transform: `translateX(calc(${-idx * 100}% + ${swipe.dx}px))`, transition: swipe.dx ? 'none' : 'transform 0.65s cubic-bezier(0.22, 0.7, 0.2, 1)' }}>
          {items.map((it, k) => (
            <div key={it.id} className="relative h-full w-full shrink-0">
              <img src={Math.abs(k - idx) <= 1 ? it.url : it.thumb} alt={t(it.captionNe, it.captionEn)} draggable={false} loading={k === 0 ? 'eager' : 'lazy'} decoding="async" className="h-full w-full select-none object-cover" />
            </div>
          ))}
        </div>
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-transparent" />
        {cap && <p className="pointer-events-none absolute inset-x-0 bottom-0 px-5 pb-4 text-center font-heading text-lg leading-snug text-ivory-50 drop-shadow">{cap}</p>}
      </div>
      <div className="mx-auto mt-4 flex max-w-md items-center justify-center gap-3 text-gold-300">
        <button type="button" onClick={() => { setAuto(false); go(-1); }} className="flex h-10 w-10 items-center justify-center rounded-full border border-gold-500/60 hover:bg-white/10" aria-label={t('अघिल्लो', 'Previous')}>
          <ChevronLeft className="h-5 w-5" aria-hidden="true" />
        </button>
        <div className="flex max-w-[11rem] flex-wrap items-center justify-center gap-1.5" aria-hidden="true">
          {n <= 14 ? items.map((it, k) => <span key={it.id} className={`h-1.5 rounded-full transition-all ${k === idx ? 'w-5 bg-gold-400' : 'w-1.5 bg-gold-400/40'}`} />) : <span className="text-sm tabular-nums">{idx + 1} / {n}</span>}
        </div>
        <button type="button" onClick={() => setAuto((a) => !a)} className="flex h-10 w-10 items-center justify-center rounded-full border border-gold-500/60 hover:bg-white/10" aria-label={auto ? t('स्लाइडशो रोक्नुहोस्', 'Pause slideshow') : t('स्लाइडशो चलाउनुहोस्', 'Play slideshow')}>
          {auto ? <Pause className="h-4 w-4" aria-hidden="true" /> : <Play className="h-4 w-4" aria-hidden="true" />}
        </button>
        <button type="button" onClick={() => { setAuto(false); go(1); }} className="flex h-10 w-10 items-center justify-center rounded-full border border-gold-500/60 hover:bg-white/10" aria-label={t('अर्को', 'Next')}>
          <ChevronRight className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

function Grid({ items, onOpen }: { items: GalleryItem[]; onOpen: (i: number) => void }) {
  const { t } = useLang();
  return (
    <Reveal>
      <div className="mx-auto columns-2 gap-2.5 sm:columns-3" data-testid="grid">
        {items.map((it, k) => (
          <button key={it.id} type="button" onClick={() => onOpen(k)} className="tile group relative mb-2.5 block w-full break-inside-avoid overflow-hidden rounded-xl border border-gold-500/60 bg-brick-900" style={{ '--i': k, aspectRatio: `${it.w} / ${it.h}` } as React.CSSProperties} aria-label={t(it.captionNe, it.captionEn) || t('फोटो ठूलो गर्नुहोस्', 'Enlarge photo')}>
            <img src={it.thumb} alt={t(it.captionNe, it.captionEn)} loading="lazy" decoding="async" width={it.w} height={it.h} className="h-full w-full object-cover transition-transform duration-500 group-active:scale-105 sm:group-hover:scale-105" />
          </button>
        ))}
      </div>
    </Reveal>
  );
}

/** "Our memories": slideshow and grid, category tabs, tap-to-enlarge with swipe. Hidden when there are no photos. */
export default function Gallery({ gallery }: { gallery: InvitationMedia['gallery'] }) {
  const { t } = useLang();
  const [cat, setCat] = useState<GalleryCategory | 'all'>('all');
  const [view, setView] = useState<'slide' | 'grid'>('slide');
  const [box, setBox] = useState<number | null>(null);

  const present = useMemo(() => GALLERY_CATEGORIES.filter((c) => gallery.items.some((it) => it.category === c.id)), [gallery.items]);
  const active = cat !== 'all' && !present.some((c) => c.id === cat) ? 'all' : cat;
  const items = useMemo(() => (active === 'all' ? gallery.items : gallery.items.filter((it) => it.category === active)), [gallery.items, active]);

  if (!gallery.enabled || gallery.items.length === 0) return null;
  const pill = (on: boolean) => `shrink-0 rounded-full border px-4 py-1.5 text-sm transition-colors ${on ? 'border-gold-400 bg-gold-400 font-semibold text-maroon-950' : 'border-gold-500/50 text-gold-300 hover:bg-white/10'}`;

  return (
    <section className="hero-brick relative overflow-hidden px-4 py-20 text-ivory-50" id="gallery" data-testid="gallery">
      <div className="relative mx-auto max-w-2xl">
        <SectionTitle dark title={t('हाम्रा सम्झनाहरू', 'Our Memories')} subtitle={t('Photo Gallery', 'तस्बिर सङ्ग्रह')} />

        <div className="mb-6 flex items-center justify-between gap-3">
          <div className="-mx-1 flex min-w-0 gap-2 overflow-x-auto px-1 pb-1" role="tablist" aria-label={t('फोटो वर्ग', 'Photo categories')}>
            {present.length > 1 && (
              <>
                <button type="button" role="tab" aria-selected={active === 'all'} onClick={() => setCat('all')} className={pill(active === 'all')}>
                  {t('सबै', 'All')}
                </button>
                {present.map((c) => (
                  <button key={c.id} type="button" role="tab" aria-selected={active === c.id} onClick={() => setCat(c.id)} className={pill(active === c.id)}>
                    {t(c.ne, c.en)}
                  </button>
                ))}
              </>
            )}
          </div>
          <div className="flex shrink-0 rounded-full border border-gold-500/60 p-0.5" role="group" aria-label={t('हेर्ने तरिका', 'View')}>
            <button type="button" onClick={() => setView('slide')} aria-pressed={view === 'slide'} aria-label={t('स्लाइडशो', 'Slideshow')} className={`flex h-9 w-9 items-center justify-center rounded-full ${view === 'slide' ? 'bg-gold-400 text-maroon-950' : 'text-gold-300'}`} data-testid="view-slide">
              <GalleryHorizontal className="h-4 w-4" aria-hidden="true" />
            </button>
            <button type="button" onClick={() => setView('grid')} aria-pressed={view === 'grid'} aria-label={t('ग्रिड', 'Grid')} className={`flex h-9 w-9 items-center justify-center rounded-full ${view === 'grid' ? 'bg-gold-400 text-maroon-950' : 'text-gold-300'}`} data-testid="view-grid">
              <LayoutGrid className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {view === 'slide' ? <Slideshow key={active} items={items} onOpen={setBox} /> : <Grid key={active} items={items} onOpen={setBox} />}
      </div>
      {box !== null && <Lightbox items={items} index={Math.min(box, items.length - 1)} onIndex={setBox} onClose={() => setBox(null)} />}
    </section>
  );
}

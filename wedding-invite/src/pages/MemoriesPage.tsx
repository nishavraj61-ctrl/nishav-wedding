import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Play, Presentation } from 'lucide-react';
import LangSwitcher from '../components/public/LangSwitcher';
import { GoldDivider } from '../components/public/Ornaments';
import NepaliCouple from '../components/public/couple/NepaliCouple';
import MemoryUpload from '../components/public/memories/MemoryUpload';
import MemoryViewer from '../components/public/memories/MemoryViewer';
import { useInvitation } from '../hooks/useInvitation';
import { useMemories } from '../hooks/useMemories';
import { fontVars, loadFonts } from '../lib/fonts';
import { currentToken, resolveGuest } from '../lib/guestToken';
import { useLang } from '../lib/lang';
import { MEMORY_ALBUMS, type AlbumId, type MemoryItem } from '../types/memories';

type KindFilter = 'all' | 'photo' | 'video';

/** /memories — the permanent "Our Wedding Memories" album. Open to everyone, available after the wedding too. */
export default function MemoriesPage() {
  const { data } = useInvitation();
  const { items, loading, failed } = useMemories();
  const { t, nm, num } = useLang();
  const [album, setAlbum] = useState<AlbumId | 'all'>('all');
  const [kind, setKind] = useState<KindFilter>('all');
  const [open, setOpen] = useState<{ index: number; autoplay: boolean } | null>(null);
  const [token] = useState(() => currentToken());
  const [guestName, setGuestName] = useState('');
  const [validToken, setValidToken] = useState('');

  useEffect(() => {
    loadFonts([data.fonts.name, data.fonts.heading, data.fonts.body]);
  }, [data.fonts.name, data.fonts.heading, data.fonts.body]);

  useEffect(() => {
    const prev = document.title;
    document.title = `${t('हाम्रो विवाहका सम्झना', 'Our Wedding Memories')} | ${nm(data.groomNe, data.groomEn)} & ${nm(data.brideNe, data.brideEn)}`;
    return () => {
      document.title = prev;
    };
  }, [t, nm, data]);

  useEffect(() => {
    let alive = true;
    void resolveGuest(token).then((g) => {
      if (!alive || !g) return;
      setValidToken(token);
      setGuestName(t(g.salutationNe, g.salutationEn));
    });
    return () => {
      alive = false;
    };
  }, [token, t]);

  const style = useMemo(() => fontVars(data.fonts) as CSSProperties, [data.fonts]);
  const counts = useMemo(() => {
    const c: Record<string, number> = {};
    for (const i of items) c[i.album] = (c[i.album] ?? 0) + 1;
    return c;
  }, [items]);
  const shown = useMemo(() => items.filter((i) => (album === 'all' || i.album === album) && (kind === 'all' || i.kind === kind)), [items, album, kind]);
  const nPhotos = items.filter((i) => i.kind === 'photo').length;
  const nVideos = items.length - nPhotos;

  const chip = (on: boolean) => `font-body min-h-10 shrink-0 rounded-full border px-4 text-base transition-colors ${on ? 'border-gold-400 bg-gold-400 font-semibold text-maroon-950' : 'border-gold-500/50 text-gold-300 hover:bg-white/5'}`;
  const albums = MEMORY_ALBUMS.filter((a) => counts[a.id]);
  const back = token ? `/invite/${token}` : '/';

  return (
    <div style={style} className="font-body min-h-screen bg-maroon-royal text-ivory-50">
      <LangSwitcher />
      <header className="px-6 pb-8 pt-[max(4.5rem,env(safe-area-inset-top))] text-center">
        <NepaliCouple scene="smile" className="mx-auto w-60" groomName={nm(data.groomNe, data.groomEn)} brideName={nm(data.brideNe, data.brideEn)} />
        <h1 className="text-gold-gradient foil-shine font-heading mt-2 text-4xl sm:text-5xl" data-testid="memories-title">
          {t('हाम्रो विवाहका सम्झना', 'Our Wedding Memories')}
        </h1>
        <p className="font-name mt-3 text-2xl text-gold-300">
          {nm(data.groomNe, data.groomEn)} <span className="text-gold-400">&amp;</span> {nm(data.brideNe, data.brideEn)}
        </p>
        <GoldDivider className="mt-5" />
        {!loading && items.length > 0 && (
          <p className="font-body mt-3 text-ivory-100/70" data-testid="memories-count">
            {t(`${num(String(nPhotos))} फोटो · ${num(String(nVideos))} भिडियो`, `${nPhotos} photos · ${nVideos} videos`)}
          </p>
        )}
      </header>

      {items.length > 0 && (
        <nav className="sticky top-0 z-30 border-y border-gold-500/20 bg-maroon-950/90 px-4 py-3 backdrop-blur" aria-label={t('एल्बम छान्नुहोस्', 'Choose album')}>
          <div className="mx-auto flex max-w-3xl gap-2 overflow-x-auto pb-1" role="tablist" data-testid="album-filters">
            <button type="button" role="tab" aria-selected={album === 'all'} className={chip(album === 'all')} onClick={() => setAlbum('all')} data-album="all">
              {t('सबै', 'All')} ({num(String(items.length))})
            </button>
            {albums.map((a) => (
              <button key={a.id} type="button" role="tab" aria-selected={album === a.id} className={chip(album === a.id)} onClick={() => setAlbum(a.id)} data-album={a.id}>
                {t(a.ne, a.en)} ({num(String(counts[a.id]))})
              </button>
            ))}
          </div>
          <div className="mx-auto mt-2 flex max-w-3xl flex-wrap items-center gap-2">
            {nVideos > 0 && nPhotos > 0 && (
              <>
                {(['all', 'photo', 'video'] as const).map((k) => (
                  <button key={k} type="button" aria-pressed={kind === k} className={chip(kind === k)} onClick={() => setKind(k)} data-kind={k}>
                    {k === 'all' ? t('सबै', 'All') : k === 'photo' ? t('फोटो', 'Photos') : t('भिडियो', 'Videos')}
                  </button>
                ))}
              </>
            )}
            {shown.length > 1 && (
              <button type="button" onClick={() => setOpen({ index: 0, autoplay: true })} className="font-body ml-auto inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full bg-crimson-700 px-4 text-base text-ivory-50" data-testid="start-slideshow">
                <Presentation className="h-4 w-4" aria-hidden="true" />
                {t('स्लाइडशो', 'Slideshow')}
              </button>
            )}
          </div>
        </nav>
      )}

      <main className="mx-auto max-w-3xl px-3 py-6">
        {loading ? (
          <p className="py-16 text-center text-gold-300" role="status">{t('लोड हुँदैछ...', 'Loading...')}</p>
        ) : failed ? (
          <p className="py-16 text-center text-gold-300">{t('सम्झना अहिले खुल्न सकेन। केही समयपछि फेरि प्रयास गर्नुहोस्।', 'The memories could not load right now. Please try again in a little while.')}</p>
        ) : items.length === 0 ? (
          <div className="mx-auto max-w-sm py-12 text-center" data-testid="memories-empty">
            <p className="font-heading text-2xl text-gold-300">{t('सम्झनाहरू छिट्टै यहाँ आउनेछन्', 'Memories will appear here soon')}</p>
            <p className="font-body mt-3 text-ivory-100/70">{t('विवाहका फोटो र भिडियो यही पेजमा सधैँका लागि सुरक्षित रहनेछन्।', 'Photos and videos from the wedding will be kept on this page forever.')}</p>
          </div>
        ) : shown.length === 0 ? (
          <p className="py-12 text-center text-ivory-100/70">{t('यो छनोटमा केही छैन।', 'Nothing here for this choice.')}</p>
        ) : (
          <div className="columns-2 gap-2.5 sm:columns-3" data-testid="memories-grid">
            {shown.map((it, k) => (
              <Tile key={it.id} item={it} onOpen={() => setOpen({ index: k, autoplay: false })} />
            ))}
          </div>
        )}
      </main>

      <MemoryUpload token={validToken} guestName={guestName} />

      <footer className="px-6 pb-[max(3rem,env(safe-area-inset-bottom))] text-center">
        <Link to={back} className="font-body inline-flex min-h-12 items-center gap-2 rounded-full border border-gold-500/60 px-6 text-lg text-gold-300 hover:bg-white/5">
          <ArrowLeft className="h-5 w-5" aria-hidden="true" />
          {t('निमन्त्रणामा फर्कनुहोस्', 'Back to the invitation')}
        </Link>
      </footer>

      {open && shown[open.index] && <MemoryViewer key={String(open.autoplay)} items={shown} index={open.index} onIndex={(i) => setOpen({ index: i, autoplay: open.autoplay })} onClose={() => setOpen(null)} autoplay={open.autoplay} />}
    </div>
  );
}

function Tile({ item, onOpen }: { item: MemoryItem; onOpen: () => void }) {
  const { t } = useLang();
  const cap = t(item.captionNe, item.captionEn);
  return (
    <button type="button" onClick={onOpen} className="group relative mb-2.5 block w-full break-inside-avoid overflow-hidden rounded-xl border border-gold-500/50 bg-brick-900" style={{ aspectRatio: `${item.w} / ${item.h}` }} aria-label={cap || (item.kind === 'video' ? t('भिडियो हेर्नुहोस्', 'Play video') : t('फोटो ठूलो गर्नुहोस्', 'Enlarge photo'))} data-kind={item.kind}>
      {item.thumb ? <img src={item.thumb} alt={cap} loading="lazy" decoding="async" width={item.w} height={item.h} className="h-full w-full object-cover transition-transform duration-500 sm:group-hover:scale-105" /> : <div className="h-full w-full bg-gradient-to-br from-maroon-800 to-brick-900" />}
      {item.kind === 'video' && (
        <span className="absolute inset-0 flex items-center justify-center bg-black/20">
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-black/60 text-gold-300 ring-2 ring-gold-400/70">
            <Play className="h-6 w-6 translate-x-0.5" aria-hidden="true" />
          </span>
        </span>
      )}
    </button>
  );
}

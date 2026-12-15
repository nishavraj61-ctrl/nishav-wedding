import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Check, ImagePlus, Link2, Loader2, Play, Trash2, X } from 'lucide-react';
import { backendReady } from '../../lib/backend';
import { approveSubmission, deleteMemory, itemFromUpload, memoryError, rejectSubmission, saveMemory, subscribeMemories, subscribeSubmissions, uploadMemoryFile, videoLinkItem } from '../../lib/memories';
import { friendlyError } from '../../lib/store';
import type { Side } from '../../lib/side';
import { MEMORY_ALBUMS, type AlbumId, type MemoryItem, type Submission } from '../../types/memories';
import { btnGhost, btnPrimary, btnSmall, inputCls, Toast, type ToastState } from './ui';

/** /admin/memories — manage the permanent memories album and approve guest uploads. Every action saves at once. */
export default function MemoriesManager({ email, side = 'groom', full = false }: { email: string; side?: Side; full?: boolean }) {
  const [items, setItems] = useState<MemoryItem[] | null>(null);
  const [subs, setSubs] = useState<Submission[]>([]);
  const [failed, setFailed] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);
  const [busy, setBusy] = useState('');
  const [album, setAlbum] = useState<AlbumId>('ceremony');
  const [filter, setFilter] = useState<AlbumId | 'all'>('all');
  const [link, setLink] = useState('');
  const fileInput = useRef<HTMLInputElement>(null);

  const say = useCallback((kind: ToastState['kind'], text: string) => setToast({ kind, text, key: Date.now() }), []);
  const closeToast = useCallback(() => setToast(null), []);
  const fail = (err: unknown) => {
    console.error('Memories action failed', err);
    say('error', memoryError(err) || friendlyError(err));
  };

  // Each family's admin manages only their own family's items. Items without a side (older ones) are shared;
  // guest uploads without a side came from the groom's guests. An admin marked `full` sees everything.
  const mine = useCallback((s?: Side, legacy: Side | '' = '') => full || (s ? s === side : legacy === '' || legacy === side), [full, side]);
  useEffect(() => subscribeMemories((l) => setItems(l.filter((i) => mine(i.side))), () => setFailed(true)), [mine]);
  useEffect(() => subscribeSubmissions((l) => setSubs(l.filter((x) => mine(x.side, 'groom'))), (e) => console.warn('Submissions not loaded', e)), [mine]);

  const counts = useMemo(() => Object.fromEntries(MEMORY_ALBUMS.map((a) => [a.id, (items ?? []).filter((i) => i.album === a.id).length])), [items]);
  const shown = (items ?? []).filter((i) => filter === 'all' || i.album === filter);

  const addFiles = async (files: FileList | null) => {
    if (!files?.length) return;
    const list = Array.from(files);
    let ok = 0;
    for (let i = 0; i < list.length; i++) {
      setBusy(`${i + 1}/${list.length}`);
      try {
        const u = await uploadMemoryFile(list[i], 'memories', (p) => setBusy(`${i + 1}/${list.length} · ${Math.round(p * 100)}%`));
        await saveMemory(itemFromUpload(u, album, '', side));
        ok++;
      } catch (err) {
        fail(err);
      }
    }
    setBusy('');
    if (fileInput.current) fileInput.current.value = '';
    if (ok) say('ok', `${ok} फाइल थपियो। /memories मा तुरुन्तै देखिन्छ।\n(${ok} added. Visible on /memories now.)`);
  };

  const addLink = async () => {
    const item = videoLinkItem(link, album, side);
    if (!item) return say('error', 'https:// बाट सुरु हुने YouTube वा भिडियो लिंक राख्नुहोस्। (Enter a valid https video link.)');
    setBusy('link');
    try {
      await saveMemory(item);
      setLink('');
      say('ok', 'भिडियो लिंक थपियो। (Video link added.)');
    } catch (err) {
      fail(err);
    } finally {
      setBusy('');
    }
  };

  const patch = async (it: MemoryItem, p: Partial<MemoryItem>) => {
    try {
      await saveMemory({ ...it, ...p });
    } catch (err) {
      fail(err);
    }
  };

  const remove = async (it: MemoryItem) => {
    try {
      await deleteMemory(it);
    } catch (err) {
      fail(err);
    }
  };

  const approve = async (s: Submission) => {
    try {
      await approveSubmission({ ...s, side: s.side ?? side }, 'guests');
      say('ok', 'स्वीकृत भयो — अब सबैले देख्छन्। (Approved — now public.)');
    } catch (err) {
      fail(err);
    }
  };

  const reject = async (s: Submission) => {
    try {
      await rejectSubmission(s);
    } catch (err) {
      fail(err);
    }
  };

  if (failed) return <div className="flex min-h-screen items-center justify-center bg-ivory-100 px-6 text-center text-xl text-crimson-700">डाटा लोड हुन सकेन। Firebase नियम जाँच्नुहोस्।</div>;
  if (!items) return <div className="flex min-h-screen items-center justify-center bg-ivory-100"><Loader2 className="h-8 w-8 animate-spin text-crimson-700" aria-label="Loading" /></div>;

  const card = 'rounded-2xl border border-gold-500/60 bg-white p-4 sm:p-5';
  return (
    <div className="min-h-screen bg-ivory-100 pb-16" data-testid="memories-admin">
      <Toast toast={toast} onClose={closeToast} />
      <header className="bg-maroon-royal px-4 pb-5 pt-[max(1rem,env(safe-area-inset-top))] text-gold-300">
        <div className="mx-auto max-w-2xl">
          <Link to="/admin" className="inline-flex min-h-10 items-center gap-1.5 text-sm text-gold-300/90"><ArrowLeft className="h-4 w-4" aria-hidden="true" />Invitation editor</Link>
          <h1 className="font-heading mt-1 text-2xl">विवाहका सम्झना (Wedding Memories)</h1>
          <p className="truncate text-sm text-gold-300/80">{email}</p>
        </div>
      </header>

      <main className="mx-auto max-w-2xl space-y-5 px-4 pt-5">
        {!backendReady && <p className="rounded-2xl border border-gold-500/60 bg-white p-4 text-base text-maroon-900/80"><b className="text-crimson-700">डेमो मोड:</b> यहाँका फाइल यही browser मा मात्र रहन्छन्। Firebase जोडेपछि सबै guest ले देख्छन्।</p>}

        {/* ------------------------------------------------ PENDING */}
        <section className={card} aria-labelledby="pend-h">
          <h2 id="pend-h" className="font-heading text-xl text-crimson-700">स्वीकृतिको पर्खाइमा ({subs.length})</h2>
          <p className="mt-1 text-sm text-maroon-900/65">Guest ले पठाएका फोटो/भिडियो तपाईंले स्वीकृत नगरेसम्म कसैले देख्दैनन्। (Guest uploads stay hidden until you approve them.)</p>
          {subs.length === 0 ? (
            <p className="mt-3 rounded-xl bg-ivory-100 px-4 py-5 text-center text-base text-maroon-900/65" data-testid="no-pending">पर्खाइमा केही छैन।</p>
          ) : (
            <ul className="mt-3 space-y-3" data-testid="pending-list">
              {subs.map((s) => (
                <li key={s.id} className="flex gap-3 rounded-xl border border-gold-500/40 p-3" data-testid="pending-item">
                  {s.thumb ? <img src={s.thumb} alt="" className="h-24 w-20 shrink-0 rounded-lg border border-gold-500/40 object-cover" /> : <div className="flex h-24 w-20 shrink-0 items-center justify-center rounded-lg bg-ivory-100"><Play className="h-6 w-6 text-crimson-700" aria-hidden="true" /></div>}
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-base font-semibold text-maroon-900">{s.by || '—'}</p>
                    {s.caption && <p className="truncate text-sm text-maroon-900/70">“{s.caption}”</p>}
                    <p className="text-xs text-maroon-900/55">{s.kind === 'video' ? 'भिडियो (video)' : 'फोटो (photo)'} · {new Date(s.createdAt).toLocaleString()}</p>
                    {s.kind === 'video' && s.videoType === 'file' && <a href={s.url} target="_blank" rel="noopener noreferrer" className="text-sm text-crimson-700 underline">हेर्नुहोस् (Watch)</a>}
                    <div className="mt-2 flex gap-2">
                      <button type="button" className={`${btnSmall} !bg-emerald-700 !text-white`} onClick={() => void approve(s)} data-testid="approve"><Check className="h-4 w-4" aria-hidden="true" />स्वीकृत</button>
                      <button type="button" className={`${btnSmall} text-crimson-700`} onClick={() => void reject(s)} data-testid="reject"><X className="h-4 w-4" aria-hidden="true" />अस्वीकृत</button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* ------------------------------------------------ ADD */}
        <section className={card} aria-labelledby="add-h">
          <h2 id="add-h" className="font-heading text-xl text-crimson-700">नयाँ सम्झना थप्नुहोस्</h2>
          <label className="mt-3 block text-sm font-semibold text-maroon-900">कुन एल्बममा? (Album)
            <select className={`${inputCls} mt-1`} value={album} onChange={(e) => setAlbum(e.target.value as AlbumId)} aria-label="Album" data-testid="album-select">
              {MEMORY_ALBUMS.map((a) => <option key={a.id} value={a.id}>{a.ne} ({a.en})</option>)}
            </select>
          </label>
          <input ref={fileInput} type="file" accept="image/*,video/*" multiple className="sr-only" onChange={(e) => void addFiles(e.target.files)} data-testid="memory-input" />
          <button type="button" className={`${btnPrimary} mt-3 w-full`} disabled={busy !== ''} onClick={() => fileInput.current?.click()}>
            {busy && busy !== 'link' ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> : <ImagePlus className="h-5 w-5" aria-hidden="true" />}
            {busy && busy !== 'link' ? `अपलोड हुँदैछ ${busy}` : 'फोटो / भिडियो अपलोड गर्नुहोस्'}
          </button>
          <p className="mt-1 text-xs text-maroon-900/55">भिडियो ३० MB सम्म। लामो भिडियोका लागि YouTube (Unlisted) राखेर तल लिंक हाल्नुहोस् — सस्तो र छिटो।</p>
          <div className="mt-3 flex gap-2">
            <input className={inputCls} placeholder="https://youtu.be/... (YouTube link)" value={link} onChange={(e) => setLink(e.target.value)} inputMode="url" aria-label="Video link" data-testid="link-input" />
            <button type="button" className={btnGhost} disabled={busy !== '' || !link.trim()} onClick={() => void addLink()} data-testid="link-add"><Link2 className="h-5 w-5" aria-hidden="true" />थप्नुहोस्</button>
          </div>
        </section>

        {/* ------------------------------------------------ ALL */}
        <section className={card} aria-labelledby="all-h">
          <h2 id="all-h" className="font-heading text-xl text-crimson-700">सबै सम्झना ({items.length})</h2>
          <div className="mt-3 flex gap-2 overflow-x-auto pb-1" role="tablist" aria-label="Filter">
            <button type="button" role="tab" aria-selected={filter === 'all'} className={`${btnSmall} shrink-0 ${filter === 'all' ? '!bg-crimson-700 !text-ivory-50' : ''}`} onClick={() => setFilter('all')}>सबै ({items.length})</button>
            {MEMORY_ALBUMS.map((a) => (
              <button key={a.id} type="button" role="tab" aria-selected={filter === a.id} className={`${btnSmall} shrink-0 ${filter === a.id ? '!bg-crimson-700 !text-ivory-50' : ''}`} onClick={() => setFilter(a.id)}>{a.ne} ({counts[a.id]})</button>
            ))}
          </div>
          <ul className="mt-4 space-y-3" data-testid="memory-list">
            {shown.map((it) => (
              <li key={it.id} className="rounded-xl border border-gold-500/40 p-3" data-testid="memory-item">
                <div className="flex gap-3">
                  {it.thumb ? <img src={it.thumb} alt="" className="h-24 w-20 shrink-0 rounded-lg border border-gold-500/40 object-cover" /> : <div className="flex h-24 w-20 shrink-0 items-center justify-center rounded-lg bg-ivory-100"><Play className="h-6 w-6 text-crimson-700" aria-hidden="true" /></div>}
                  <div className="min-w-0 flex-1 space-y-2">
                    <select className={`${inputCls} !min-h-10 !py-1.5 text-sm`} value={it.album} onChange={(e) => void patch(it, { album: e.target.value as AlbumId })} aria-label="Album of this memory">
                      {MEMORY_ALBUMS.map((a) => <option key={a.id} value={a.id}>{a.ne} ({a.en})</option>)}
                    </select>
                    <input className={`${inputCls} !min-h-10 !py-1.5 text-sm`} placeholder="क्याप्सन (नेपाली)" defaultValue={it.captionNe} onBlur={(e) => e.target.value !== it.captionNe && void patch(it, { captionNe: e.target.value })} aria-label="Caption Nepali" />
                    <input className={`${inputCls} !min-h-10 !py-1.5 text-sm`} placeholder="Caption (English)" defaultValue={it.captionEn} onBlur={(e) => e.target.value !== it.captionEn && void patch(it, { captionEn: e.target.value })} aria-label="Caption English" />
                  </div>
                </div>
                <div className="mt-2 flex items-center justify-between gap-2">
                  <span className="text-xs text-maroon-900/55">{it.kind === 'video' ? `भिडियो · ${it.videoType}` : 'फोटो'}{it.by ? ` · ${it.by}` : ''}</span>
                  <button type="button" className={`${btnSmall} text-crimson-700`} onClick={() => void remove(it)} aria-label="Delete memory" data-testid="delete-memory"><Trash2 className="h-4 w-4" aria-hidden="true" />हटाउनुहोस्</button>
                </div>
              </li>
            ))}
          </ul>
          {shown.length === 0 && <p className="mt-4 rounded-xl bg-ivory-100 px-4 py-6 text-center text-base text-maroon-900/65">यो एल्बममा केही छैन।</p>}
        </section>
      </main>
    </div>
  );
}

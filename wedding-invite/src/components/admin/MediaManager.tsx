import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowDown, ArrowLeft, ArrowUp, Check, ImagePlus, Loader2, Music, Pause, Play, Trash2, Upload, X } from 'lucide-react';
import { backendReady } from '../../lib/backend';
import { friendlyError } from '../../lib/store';
import { deleteStoredFiles, mediaError, saveMedia, subscribeMedia, uploadGalleryPhoto, uploadMusic } from '../../lib/media';
import { EMPTY_MEDIA, GALLERY_CATEGORIES, type GalleryCategory, type GalleryItem, type InvitationMedia } from '../../types/media';
import { btnGhost, btnPrimary, btnSmall, inputCls, Toast, type ToastState } from './ui';
import type { MusicTrack } from '../../types/media';

// loaded only when the admin opens the Audio Studio (keeps the page and the MP3 encoder light)
const AudioStudio = lazy(() => import('./AudioStudio'));

const key = (m: InvitationMedia) => JSON.stringify(m);
const mb = (b: number) => `${(b / 1024 / 1024).toFixed(1)} MB`;

function Switch({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} onClick={() => onChange(!on)} className="flex min-h-11 items-center gap-3 text-base text-maroon-900">
      <span className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${on ? 'bg-crimson-700' : 'bg-maroon-900/25'}`}>
        <span className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-all ${on ? 'left-[1.4rem]' : 'left-0.5'}`} />
      </span>
      {label}
    </button>
  );
}

/** /admin/media — upload and manage the invitation's background music and the photo gallery. */
export default function MediaManager({ email }: { email: string }) {
  const [saved, setSaved] = useState<InvitationMedia | null>(null);
  const [draft, setDraft] = useState<InvitationMedia | null>(null);
  const savedRef = useRef<InvitationMedia | null>(null);
  const [failed, setFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);
  const [busy, setBusy] = useState('');
  const [newCat, setNewCat] = useState<GalleryCategory>('together');
  const [previewId, setPreviewId] = useState('');
  const [studio, setStudio] = useState(false);
  const audio = useRef<HTMLAudioElement>(null);
  const musicInput = useRef<HTMLInputElement>(null);
  const photoInput = useRef<HTMLInputElement>(null);

  const say = useCallback((kind: ToastState['kind'], text: string) => setToast({ kind, text, key: Date.now() }), []);
  const closeToast = useCallback(() => setToast(null), []);

  useEffect(
    () =>
      subscribeMedia(
        (m) => {
          const prev = savedRef.current;
          savedRef.current = m;
          setSaved(m);
          setDraft((cur) => (cur === null || (prev !== null && key(cur) === key(prev)) ? m : cur));
        },
        () => setFailed(true),
      ),
    [],
  );

  const dirty = draft !== null && saved !== null && key(draft) !== key(saved);
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const music = draft?.music ?? EMPTY_MEDIA.music;
  const items = draft?.gallery.items ?? [];
  const setMusic = (p: Partial<InvitationMedia['music']>) => setDraft((d) => (d ? { ...d, music: { ...d.music, ...p } } : d));
  const setItems = (list: InvitationMedia['gallery']['items']) => setDraft((d) => (d ? { ...d, gallery: { ...d.gallery, items: list } } : d));
  const patchItem = (id: string, p: Partial<InvitationMedia['gallery']['items'][number]>) => setItems(items.map((it) => (it.id === id ? { ...it, ...p } : it)));
  const move = (i: number, to: number) => {
    if (to < 0 || to >= items.length) return;
    const list = items.slice();
    const [x] = list.splice(i, 1);
    list.splice(to, 0, x);
    setItems(list);
  };

  const fail = (err: unknown) => {
    console.error('Media action failed', err);
    say('error', mediaError(err) || friendlyError(err));
  };

  const addMusic = async (files: FileList | null) => {
    if (!files?.length) return;
    setBusy('music');
    try {
      let tracks = music.tracks;
      let selectedId = music.selectedId;
      for (const f of Array.from(files)) {
        const t = await uploadMusic(f);
        tracks = [...tracks, t];
        if (!selectedId) selectedId = t.id;
      }
      setMusic({ tracks, selectedId });
    } catch (err) {
      fail(err);
    } finally {
      setBusy('');
      if (musicInput.current) musicInput.current.value = '';
    }
  };

  const addPhotos = async (files: FileList | null) => {
    if (!files?.length) return;
    const list = Array.from(files);
    const added: GalleryItem[] = [];
    try {
      for (let i = 0; i < list.length; i++) {
        setBusy(`photo ${i + 1}/${list.length}`);
        added.push(await uploadGalleryPhoto(list[i], newCat));
      }
    } catch (err) {
      fail(err);
    } finally {
      if (added.length) setDraft((d) => (d ? { ...d, gallery: { ...d.gallery, items: [...d.gallery.items, ...added] } } : d));
      setBusy('');
      if (photoInput.current) photoInput.current.value = '';
    }
  };

  const togglePreview = (id: string, url: string) => {
    const a = audio.current;
    if (!a) return;
    if (previewId === id) {
      a.pause();
      setPreviewId('');
      return;
    }
    a.src = url;
    a.volume = music.volume;
    void a.play().then(() => setPreviewId(id), () => say('error', 'Audio बज्न सकेन। (Could not play this file.)'));
  };

  const removeTrack = (id: string) => {
    if (previewId === id) {
      audio.current?.pause();
      setPreviewId('');
    }
    const tracks = music.tracks.filter((t) => t.id !== id);
    setMusic({ tracks, selectedId: music.selectedId === id ? '' : music.selectedId });
  };

  /**
   * Audio Studio result: saved on top of the SAVED music settings (unsaved edits on this page are not swept in).
   * The new track becomes the playing one only after it is uploaded AND saved; if saving fails the uploaded file is removed
   * and the music that was playing stays exactly as it was.
   */
  const publishStudio = async (track: MusicTrack) => {
    const base = savedRef.current ?? EMPTY_MEDIA;
    const next: InvitationMedia = { ...base, music: { ...base.music, enabled: true, tracks: [...base.music.tracks, track], selectedId: track.id } };
    try {
      await saveMedia(next);
    } catch (err) {
      void deleteStoredFiles([track.url]);
      throw err;
    }
    setDraft((d) => (d ? { ...d, music: { ...d.music, enabled: true, tracks: [...d.music.tracks.filter((x) => x.id !== track.id), track], selectedId: track.id } } : d));
  };

  const save = async () => {
    if (!draft || saving) return;
    setSaving(true);
    try {
      await saveMedia(draft);
      // files nobody uses any more (Firebase Storage only; leftovers are harmless)
      const keep = new Set([...draft.music.tracks.map((t) => t.url), ...draft.gallery.items.flatMap((i) => [i.url, i.thumb])]);
      const old = saved ? [...saved.music.tracks.map((t) => t.url), ...saved.gallery.items.flatMap((i) => [i.url, i.thumb])] : [];
      void deleteStoredFiles([...new Set(old)].filter((u) => !keep.has(u)));
      say('ok', 'सेभ भयो। सबै invitation link मा तुरुन्तै देखिन्छ।\n(Saved. Every invitation link shows it now.)');
    } catch (err) {
      fail(err);
    } finally {
      setSaving(false);
    }
  };

  const catCounts = useMemo(() => Object.fromEntries(GALLERY_CATEGORIES.map((c) => [c.id, items.filter((i) => i.category === c.id).length])), [items]);

  if (failed) return <div className="flex min-h-screen items-center justify-center bg-ivory-100 px-6 text-center text-xl text-crimson-700">डाटा लोड हुन सकेन। Firebase नियम जाँच्नुहोस्।</div>;
  if (!draft) return <div className="flex min-h-screen items-center justify-center bg-ivory-100"><Loader2 className="h-8 w-8 animate-spin text-crimson-700" aria-label="Loading" /></div>;

  const card = 'rounded-2xl border border-gold-500/60 bg-white p-4 sm:p-5';
  return (
    <div className="min-h-screen bg-ivory-100 pb-40" data-testid="media-admin">
      <Toast toast={toast} onClose={closeToast} />
      <audio ref={audio} onEnded={() => setPreviewId('')} className="hidden" />
      <header className="bg-maroon-royal px-4 pb-5 pt-[max(1rem,env(safe-area-inset-top))] text-gold-300">
        <div className="mx-auto max-w-2xl">
          <Link to="/admin" className="inline-flex min-h-10 items-center gap-1.5 text-sm text-gold-300/90"><ArrowLeft className="h-4 w-4" aria-hidden="true" />Invitation editor</Link>
          <h1 className="font-heading mt-1 text-2xl">संगीत र फोटो ग्यालरी</h1>
          <p className="truncate text-sm text-gold-300/80">{email}</p>
        </div>
      </header>

      <main className="mx-auto max-w-2xl space-y-5 px-4 pt-5">
        {!backendReady && <p className="rounded-2xl border border-gold-500/60 bg-white p-4 text-base text-maroon-900/80"><b className="text-crimson-700">डेमो मोड:</b> यहाँका फाइल यही browser मा मात्र रहन्छन्। Firebase जोडेपछि सबै guest ले देख्छन्।</p>}

        {/* ------------------------------------------------ MUSIC */}
        <section className={card} aria-labelledby="music-h">
          <h2 id="music-h" className="flex items-center gap-2 font-heading text-xl text-crimson-700"><Music className="h-5 w-5" aria-hidden="true" />पृष्ठभूमि संगीत (Background music)</h2>
          <p className="mt-1 text-sm text-maroon-900/65">MP3 / M4A, १२ MB सम्म। फोनमा guest ले पहिलो पटक छुँदा संगीत सुरु हुन्छ। Guest ले आफैं ON/OFF र आवाज मिलाउन सक्छन्।</p>
          <div className="mt-3"><Switch on={music.enabled} onChange={(v) => setMusic({ enabled: v })} label={music.enabled ? 'Guest लाई संगीत बटन देखाउने (ON)' : 'संगीत बन्द (guest ले देख्दैनन्)'} /></div>

          <div className="mt-3 space-y-2" role="radiogroup" aria-label="Selected music">
            <label className={`flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border px-3 ${music.selectedId === '' ? 'border-crimson-600 bg-ivory-100' : 'border-gold-500/40'}`}>
              <input type="radio" name="track" checked={music.selectedId === ''} onChange={() => setMusic({ selectedId: '' })} className="h-5 w-5 accent-[#7f1626]" />
              <span className="text-base">कुनै संगीत छैन (None)</span>
            </label>
            {music.tracks.map((t) => (
              <div key={t.id} className={`rounded-xl border p-3 ${music.selectedId === t.id ? 'border-crimson-600 bg-ivory-100' : 'border-gold-500/40'}`} data-testid="track">
                <div className="flex items-center gap-3">
                  <input type="radio" name="track" checked={music.selectedId === t.id} onChange={() => setMusic({ selectedId: t.id })} className="h-5 w-5 shrink-0 accent-[#7f1626]" aria-label={`Select ${t.title}`} />
                  <input className={`${inputCls} !min-h-11 !py-2`} value={t.title} onChange={(e) => setMusic({ tracks: music.tracks.map((x) => (x.id === t.id ? { ...x, title: e.target.value } : x)) })} aria-label="Music title" />
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-2 pl-8">
                  <button type="button" className={btnSmall} onClick={() => togglePreview(t.id, t.url)}>{previewId === t.id ? <Pause className="h-4 w-4" aria-hidden="true" /> : <Play className="h-4 w-4" aria-hidden="true" />}{previewId === t.id ? 'रोक्नुहोस्' : 'सुन्नुहोस् (Preview)'}</button>
                  <button type="button" className={`${btnSmall} text-crimson-700`} onClick={() => removeTrack(t.id)}><Trash2 className="h-4 w-4" aria-hidden="true" />हटाउनुहोस्</button>
                  <span className="text-xs text-maroon-900/55">{mb(t.size)}{t.size > 6 * 1024 * 1024 ? ' · ठूलो: mobile data मा ढिलो खुल्न सक्छ' : ''}</span>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-3">
            <label className="block text-sm font-semibold text-maroon-900">सुरुको आवाज: {Math.round(music.volume * 100)}%</label>
            <input type="range" min={0} max={1} step={0.05} value={music.volume} onChange={(e) => setMusic({ volume: Number(e.target.value) })} className="h-10 w-full accent-[#7f1626]" aria-label="Starting volume" />
            <p className="text-xs text-maroon-900/55">iPhone मा आवाज फोनकै बटनले मात्र मिल्छ।</p>
          </div>

          {studio ? (
            <div className="mt-3">
              <Suspense fallback={<p className="flex items-center gap-2 text-sm text-maroon-900/70"><Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />Audio Studio खुल्दैछ...</p>}>
                <AudioStudio onPublish={publishStudio} onClose={() => setStudio(false)} say={say} />
              </Suspense>
            </div>
          ) : (
            <button type="button" className={`${btnPrimary} mt-3 w-full`} onClick={() => setStudio(true)} data-testid="open-studio">
              <Music className="h-5 w-5" aria-hidden="true" />
              Audio Studio (धेरै गीत काटेर जोड्नुहोस्)
            </button>
          )}

          <input ref={musicInput} type="file" accept="audio/*,.mp3,.m4a,.aac,.wav" multiple className="sr-only" onChange={(e) => void addMusic(e.target.files)} data-testid="music-input" />
          <button type="button" className={`${btnGhost} mt-3 w-full`} disabled={busy !== ''} onClick={() => musicInput.current?.click()}>
            {busy === 'music' ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> : <Upload className="h-5 w-5" aria-hidden="true" />}
            {busy === 'music' ? 'अपलोड हुँदैछ...' : 'आफ्नो संगीत अपलोड गर्नुहोस्'}
          </button>
        </section>

        {/* ------------------------------------------------ GALLERY */}
        <section className={card} aria-labelledby="gal-h">
          <h2 id="gal-h" className="flex items-center gap-2 font-heading text-xl text-crimson-700"><ImagePlus className="h-5 w-5" aria-hidden="true" />सम्झनाको फोटो ग्यालरी ({items.length})</h2>
          <p className="mt-1 text-sm text-maroon-900/65">वधू, वर, हामी दुवै, सम्झना, Pre-wedding। फोटो आफैं सानो बनाइन्छ (छिटो खुल्न)। क्रम तल-माथि बटनले मिलाउनुहोस्।</p>
          <div className="mt-3"><Switch on={draft.gallery.enabled} onChange={(v) => setDraft({ ...draft, gallery: { ...draft.gallery, enabled: v } })} label={draft.gallery.enabled ? 'Guest लाई ग्यालरी देखाउने (ON)' : 'ग्यालरी लुकाउने'} /></div>

          <div className="mt-3 grid grid-cols-[1fr_auto] items-end gap-2">
            <label className="block text-sm font-semibold text-maroon-900">नयाँ फोटोको वर्ग
              <select className={`${inputCls} mt-1`} value={newCat} onChange={(e) => setNewCat(e.target.value as GalleryCategory)} aria-label="New photo category">
                {GALLERY_CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.ne} ({c.en})</option>)}
              </select>
            </label>
            <input ref={photoInput} type="file" accept="image/*" multiple className="sr-only" onChange={(e) => void addPhotos(e.target.files)} data-testid="photo-input" />
            <button type="button" className={btnPrimary} disabled={busy !== ''} onClick={() => photoInput.current?.click()}>
              {busy.startsWith('photo') ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> : <ImagePlus className="h-5 w-5" aria-hidden="true" />}
              {busy.startsWith('photo') ? busy.replace('photo', 'फोटो') : 'फोटो थप्नुहोस्'}
            </button>
          </div>
          {items.length > 0 && <p className="mt-2 text-xs text-maroon-900/55">{GALLERY_CATEGORIES.filter((c) => catCounts[c.id]).map((c) => `${c.ne} ${catCounts[c.id]}`).join(' · ')}</p>}

          <ul className="mt-4 space-y-3" data-testid="photo-list">
            {items.map((it, i) => (
              <li key={it.id} className="rounded-xl border border-gold-500/40 p-3" data-testid="photo-item">
                <div className="flex gap-3">
                  <img src={it.thumb} alt="" className="h-24 w-20 shrink-0 rounded-lg border border-gold-500/40 object-cover" />
                  <div className="min-w-0 flex-1 space-y-2">
                    <select className={`${inputCls} !min-h-10 !py-1.5 text-sm`} value={it.category} onChange={(e) => patchItem(it.id, { category: e.target.value as GalleryCategory })} aria-label="Category">
                      {GALLERY_CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.ne} ({c.en})</option>)}
                    </select>
                    <input className={`${inputCls} !min-h-10 !py-1.5 text-sm`} placeholder="क्याप्सन (नेपाली) — ऐच्छिक" value={it.captionNe} onChange={(e) => patchItem(it.id, { captionNe: e.target.value })} aria-label="Caption Nepali" />
                    <input className={`${inputCls} !min-h-10 !py-1.5 text-sm`} placeholder="Caption (English) — optional" value={it.captionEn} onChange={(e) => patchItem(it.id, { captionEn: e.target.value })} aria-label="Caption English" />
                  </div>
                </div>
                <div className="mt-2 flex items-center justify-between gap-2">
                  <div className="flex gap-1.5">
                    <button type="button" className={btnSmall} disabled={i === 0} onClick={() => move(i, i - 1)} aria-label="Move up"><ArrowUp className="h-4 w-4" aria-hidden="true" />माथि</button>
                    <button type="button" className={btnSmall} disabled={i === items.length - 1} onClick={() => move(i, i + 1)} aria-label="Move down"><ArrowDown className="h-4 w-4" aria-hidden="true" />तल</button>
                  </div>
                  <button type="button" className={`${btnSmall} text-crimson-700`} onClick={() => setItems(items.filter((x) => x.id !== it.id))} aria-label="Delete photo"><Trash2 className="h-4 w-4" aria-hidden="true" />हटाउनुहोस्</button>
                </div>
              </li>
            ))}
          </ul>
          {items.length === 0 && <p className="mt-4 rounded-xl bg-ivory-100 px-4 py-6 text-center text-base text-maroon-900/65">अहिले कुनै फोटो छैन। माथिको "फोटो थप्नुहोस्" थिच्नुहोस्।</p>}
        </section>
      </main>

      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-gold-500/50 bg-ivory-50/95 backdrop-blur" style={{ paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))' }}>
        <div className="mx-auto flex max-w-2xl items-center gap-3 px-4 pt-3">
          <p className="min-w-0 flex-1 text-sm leading-snug text-maroon-900/70">{dirty ? 'सेभ नगरिएका परिवर्तन छन्।' : 'सबै सेभ भएको छ।'}</p>
          <button type="button" onClick={() => setDraft(saved)} disabled={!dirty || saving} className={btnGhost}><X className="h-4 w-4" aria-hidden="true" />रद्द</button>
          <button type="button" onClick={() => void save()} disabled={!dirty || saving || busy !== ''} className={btnPrimary} data-testid="media-save">
            {saving ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> : <Check className="h-5 w-5" aria-hidden="true" />}
            {saving ? 'सेभ हुँदैछ...' : 'सेभ गर्नुहोस्'}
          </button>
        </div>
      </div>
    </div>
  );
}

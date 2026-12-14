import { useRef, useState } from 'react';
import { CheckCircle2, ImagePlus, Loader2, Upload } from 'lucide-react';
import { useLang } from '../../../lib/lang';
import { MAX_GUEST_FILES, memoryError, submitGuestFiles } from '../../../lib/memories';
import { preview } from '../../../lib/preview';
import { MAX_PHOTO_BYTES, MAX_VIDEO_BYTES } from '../../../types/memories';

/** Guests share their own photos and videos. They wait for the couple's approval before anyone else sees them. */
export default function MemoryUpload({ token, guestName }: { token: string; guestName: string }) {
  const { t } = useLang();
  const input = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [by, setBy] = useState(guestName);
  const [caption, setCaption] = useState('');
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState({ i: 0, n: 0, p: 0 });
  const [result, setResult] = useState<{ ok: number; failed: string[]; codes?: string[] } | null>(null);
  const [error, setError] = useState('');

  const pick = (list: FileList | null) => {
    setResult(null);
    setError('');
    const all = Array.from(list ?? []);
    const good = all.filter((f) => f.type.startsWith('image/') || f.type.startsWith('video/'));
    if (good.length < all.length) setError(memoryError(new Error('not-media')));
    const big = good.find((f) => f.type.startsWith('video/') && f.size > MAX_VIDEO_BYTES);
    if (big) setError(memoryError(new Error('video-too-big')));
    setFiles(good.filter((f) => f.type.startsWith('image/') || f.size <= MAX_VIDEO_BYTES).slice(0, MAX_GUEST_FILES));
    if (good.length > MAX_GUEST_FILES) setError(t(`एकपटकमा बढीमा ${MAX_GUEST_FILES} फाइल`, `Up to ${MAX_GUEST_FILES} files at a time`));
  };

  const send = async () => {
    setBusy(true);
    setError('');
    setResult(null);
    try {
      const r = await submitGuestFiles(token, files, by, caption, (i, n, p) => setProgress({ i, n, p }));
      setResult(r);
      if (r.ok) {
        setFiles([]);
        setCaption('');
        if (input.current) input.current.value = '';
      }
    } catch (err) {
      setError(memoryError(err) || t('पठाउन सकिएन। फेरि प्रयास गर्नुहोस्।', 'Could not upload. Please try again.'));
    } finally {
      setBusy(false);
    }
  };

  const pct = progress.n ? Math.round(((progress.i + Math.min(1, progress.p)) / progress.n) * 100) : 0;
  const lbl = 'font-body mb-1 block text-base text-gold-300';
  const field = 'font-body min-h-12 w-full rounded-xl border border-gold-500/60 bg-maroon-950/60 px-4 py-3 text-lg text-ivory-50 placeholder:text-ivory-100/40 focus:border-gold-400 focus:outline-none';
  return (
    <section className="mx-auto max-w-md px-6 py-14" aria-labelledby="share-memories" data-testid="memory-upload">
      <h2 id="share-memories" className="font-heading text-center text-3xl text-gold-300">
        {t('तपाईंका सम्झना पनि थप्नुहोस्', 'Add your own memories')}
      </h2>
      <p className="font-body mt-2 text-center text-ivory-100/80">{t('तपाईंले खिचेका फोटो र भिडियो यहाँ पठाउनुहोस्। दुला-दुलहीले स्वीकृत गरेपछि यहाँ देखिन्छ।', 'Share the photos and videos you took. They appear here after the couple approves them.')}</p>

      {preview.on ? (
        <p className="font-body mt-6 rounded-xl border border-gold-500/40 p-4 text-center text-ivory-100/80">{t('Preview मा अपलोड बन्द छ।', 'Uploading is turned off in preview.')}</p>
      ) : !token ? (
        <p className="font-body mt-6 rounded-xl border border-gold-500/40 p-4 text-center text-ivory-100/80" data-testid="upload-needs-link">
          {t('फोटो पठाउन तपाईंको व्यक्तिगत निमन्त्रणा लिंकबाट यो पेज खोल्नुहोस्।', 'To upload, open this page from your personal invitation link.')}
        </p>
      ) : (
        <div className="mt-6 space-y-4">
          <div>
            <label htmlFor="mem-by" className={lbl}>{t('तपाईंको नाम', 'Your name')}</label>
            <input id="mem-by" value={by} onChange={(e) => setBy(e.target.value)} maxLength={80} className={field} />
          </div>
          <div>
            <label htmlFor="mem-cap" className={lbl}>{t('सन्देश (ऐच्छिक)', 'Message (optional)')}</label>
            <input id="mem-cap" value={caption} onChange={(e) => setCaption(e.target.value)} maxLength={200} className={field} />
          </div>
          <input ref={input} id="mem-files" type="file" accept="image/*,video/*" multiple className="sr-only" onChange={(e) => pick(e.target.files)} data-testid="upload-input" />
          <label htmlFor="mem-files" className="font-body flex min-h-14 cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-dashed border-gold-500/70 px-4 text-lg text-gold-300 hover:bg-white/5">
            <ImagePlus className="h-6 w-6" aria-hidden="true" />
            {files.length ? t(`${files.length} फाइल छानिए`, `${files.length} file(s) chosen`) : t('फोटो / भिडियो छान्नुहोस्', 'Choose photos / videos')}
          </label>
          <p className="font-body text-center text-sm text-ivory-100/60">{t(`फोटो ${MAX_PHOTO_BYTES / 1024 / 1024} MB सम्म (स्वतः सानो हुन्छ), भिडियो ${MAX_VIDEO_BYTES / 1024 / 1024} MB सम्म`, `Photos are shrunk automatically; videos up to ${MAX_VIDEO_BYTES / 1024 / 1024} MB`)}</p>
          <button type="button" onClick={() => void send()} disabled={busy || !files.length} className="btn-royal font-body inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-crimson-700 px-6 text-lg text-ivory-50 disabled:opacity-50" data-testid="upload-send">
            {busy ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> : <Upload className="h-5 w-5" aria-hidden="true" />}
            {busy ? t(`पठाउँदैछ... ${pct}%`, `Uploading... ${pct}%`) : t('पठाउनुहोस्', 'Send')}
          </button>
          {result && result.ok > 0 && (
            <p className="font-body flex items-start gap-2 rounded-xl bg-green-900/40 p-3 text-green-100" role="status" data-testid="upload-done">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
              {t(`धन्यवाद! ${result.ok} फाइल पठाइयो। स्वीकृत भएपछि देखिनेछ।`, `Thank you! ${result.ok} file(s) sent. They will appear once approved.`)}
            </p>
          )}
          {result && result.failed.length > 0 && <p className="font-body text-red-200" role="alert">{t('यी पठाउन सकिएन: ', 'Could not upload: ')}{result.failed.join(', ')}{result.codes && result.codes.length > 0 ? ` [${result.codes.join(', ')}]` : ''}</p>}
          {error && <p className="font-body text-red-200" role="alert">{error}</p>}
        </div>
      )}
    </section>
  );
}

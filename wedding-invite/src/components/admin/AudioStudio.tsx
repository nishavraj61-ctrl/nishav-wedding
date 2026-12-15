import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, Check, GripVertical, Loader2, Pause, Play, Plus, Repeat, Trash2, X } from 'lucide-react';
import {
  EDGE_FADE_SEC,
  clampSelection,
  clipFromBuffer,
  clipLength,
  decodeFile,
  encodeMp3,
  fmtTime,
  mergeClips,
  newAudioContext,
  peaksOf,
  playPcm,
  studioError,
  totalLength,
} from '../../lib/audioStudio';
import { MAX_AUDIO_BYTES, newId, uploadStudioMix } from '../../lib/media';
import { friendlyError } from '../../lib/store';
import type { MusicTrack } from '../../types/media';
import { btnGhost, btnPrimary, btnSmall, inputCls } from './ui';

interface StudioClip {
  id: string;
  name: string;
  buffer: AudioBuffer;
  duration: number;
  start: number;
  end: number;
  peaks: Float32Array;
}

const BARS = 400;

/** Waveform with two draggable handles (start / end). Works with a finger or a mouse. */
function Waveform({ clip, onChange }: { clip: StudioClip; onChange: (start: number, end: number) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const drag = useRef<'start' | 'end' | null>(null);
  const [w, setW] = useState(300);
  const H = 96;

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const set = () => setW(Math.max(120, Math.floor(el.clientWidth)));
    set();
    window.addEventListener('resize', set);
    return () => window.removeEventListener('resize', set);
  }, []);

  useEffect(() => {
    const c = canvas.current;
    const g = c?.getContext('2d');
    if (!c || !g) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    c.width = w * dpr;
    c.height = H * dpr;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, H);
    const x1 = (clip.start / clip.duration) * w;
    const x2 = (clip.end / clip.duration) * w;
    const bw = w / BARS;
    for (let i = 0; i < BARS; i++) {
      const x = i * bw;
      const inside = x + bw >= x1 && x <= x2;
      g.fillStyle = inside ? '#7f1626' : '#cdbfa6';
      const h = Math.max(2, clip.peaks[i] * (H - 8));
      g.fillRect(x, (H - h) / 2, Math.max(1, bw - 0.5), h);
    }
  }, [clip.start, clip.end, clip.duration, clip.peaks, w]);

  const at = (e: React.PointerEvent): number => {
    const r = box.current!.getBoundingClientRect();
    return Math.min(clip.duration, Math.max(0, ((e.clientX - r.left) / r.width) * clip.duration));
  };
  const down = (e: React.PointerEvent) => {
    const t = at(e);
    drag.current = Math.abs(t - clip.start) <= Math.abs(t - clip.end) ? 'start' : 'end';
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    move(e);
  };
  const move = (e: React.PointerEvent) => {
    if (!drag.current) return;
    const t = at(e);
    const sel = drag.current === 'start' ? clampSelection(t, clip.end, clip.duration) : clampSelection(clip.start, t, clip.duration);
    onChange(sel.start, sel.end);
  };
  const up = () => {
    drag.current = null;
  };

  const left = (clip.start / clip.duration) * 100;
  const right = (clip.end / clip.duration) * 100;
  return (
    <div ref={box} className="relative w-full select-none rounded-xl border border-gold-500/50 bg-ivory-50" style={{ height: H, touchAction: 'none' }} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} data-testid="waveform">
      <canvas ref={canvas} style={{ width: '100%', height: H }} aria-label="Audio waveform" />
      <div className="pointer-events-none absolute inset-y-0 w-1 -translate-x-1/2 rounded bg-crimson-700" style={{ left: `${left}%` }} data-testid="handle-start">
        <span className="absolute -top-1 left-1/2 h-4 w-4 -translate-x-1/2 rounded-full border-2 border-white bg-crimson-700" />
      </div>
      <div className="pointer-events-none absolute inset-y-0 w-1 -translate-x-1/2 rounded bg-crimson-700" style={{ left: `${right}%` }} data-testid="handle-end">
        <span className="absolute -bottom-1 left-1/2 h-4 w-4 -translate-x-1/2 rounded-full border-2 border-white bg-crimson-700" />
      </div>
    </div>
  );
}

interface Props {
  /** Called with the finished track; the page saves it (the old music is never touched). Must throw if saving fails. */
  onPublish: (track: MusicTrack) => Promise<void>;
  onClose: () => void;
  say: (kind: 'ok' | 'error', text: string) => void;
}

/**
 * Multi-Audio Studio: add songs, cut the part you want from each, put them in order, listen, and save ONE continuous MP3.
 * This whole file (and the MP3 encoder inside it) loads only when the admin opens the studio.
 */
export default function AudioStudio({ onPublish, onClose, say }: Props) {
  const [clips, setClips] = useState<StudioClip[]>([]);
  const [sel, setSel] = useState('');
  const [busy, setBusy] = useState('');
  const [playing, setPlaying] = useState(''); // clip id, 'all' or ''
  const [elapsed, setElapsed] = useState(0);
  const [title, setTitle] = useState('Wedding music');
  const [progress, setProgress] = useState<{ label: string; p: number } | null>(null);
  const [dragId, setDragId] = useState('');
  const [grip, setGrip] = useState(''); // only the grip handle starts a list drag (the waveform needs its own drags)
  const ctxRef = useRef<AudioContext | null>(null);
  const stopRef = useRef<() => void>(() => undefined);
  const addInput = useRef<HTMLInputElement>(null);
  const replaceInput = useRef<HTMLInputElement>(null);
  const replaceId = useRef('');
  const startedAt = useRef(0);

  const ctx = () => (ctxRef.current ??= newAudioContext());
  const fail = (err: unknown) => {
    console.error('Audio studio error', err);
    say('error', studioError(err) || friendlyError(err));
  };

  const stopAll = useCallback(() => {
    stopRef.current();
    stopRef.current = () => undefined;
    setPlaying('');
  }, []);
  useEffect(
    () => () => {
      stopRef.current();
      void ctxRef.current?.close();
    },
    [],
  );

  // warn before leaving the page with unsaved studio work
  useEffect(() => {
    if (!clips.length) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [clips.length]);

  // running time bar while the whole playlist plays
  useEffect(() => {
    if (playing !== 'all') return;
    const t = window.setInterval(() => setElapsed(ctx().currentTime - startedAt.current), 200);
    return () => window.clearInterval(t);
  }, [playing]);

  const total = useMemo(() => totalLength(clips), [clips]);
  const patch = (id: string, p: Partial<StudioClip>) => setClips((l) => l.map((c) => (c.id === id ? { ...c, ...p } : c)));
  const current = clips.find((c) => c.id === sel);

  const toClip = async (file: File, id = newId()): Promise<StudioClip> => {
    const buffer = await decodeFile(file, ctx());
    return { id, name: file.name, buffer, duration: buffer.duration, start: 0, end: buffer.duration, peaks: peaksOf(buffer.getChannelData(0), BARS) };
  };

  const addFiles = async (files: FileList | null) => {
    if (!files?.length) return;
    const list = Array.from(files);
    const added: StudioClip[] = [];
    for (let i = 0; i < list.length; i++) {
      setBusy(`${i + 1}/${list.length}`);
      try {
        added.push(await toClip(list[i]));
      } catch (err) {
        fail(err);
      }
    }
    setBusy('');
    if (addInput.current) addInput.current.value = '';
    if (added.length) {
      setClips((l) => [...l, ...added]);
      setSel(added[0].id);
    }
  };

  const replaceFile = async (files: FileList | null) => {
    const f = files?.[0];
    const id = replaceId.current;
    if (replaceInput.current) replaceInput.current.value = '';
    if (!f || !id) return;
    setBusy('replace');
    try {
      const next = await toClip(f, id); // everything else stays as it is
      stopAll();
      setClips((l) => l.map((c) => (c.id === id ? next : c)));
    } catch (err) {
      fail(err);
    } finally {
      setBusy('');
    }
  };

  const move = (i: number, to: number) => {
    if (to < 0 || to >= clips.length) return;
    stopAll();
    setClips((l) => {
      const n = [...l];
      const [x] = n.splice(i, 1);
      n.splice(to, 0, x);
      return n;
    });
  };
  const remove = (id: string) => {
    stopAll();
    setClips((l) => l.filter((c) => c.id !== id));
    if (sel === id) setSel('');
  };

  const previewClip = (c: StudioClip) => {
    if (playing === c.id) return stopAll();
    stopAll();
    try {
      const pcm = mergeClips([clipFromBuffer(c.buffer, c.start, c.end)]);
      setPlaying(c.id);
      stopRef.current = playPcm(ctx(), pcm, () => setPlaying(''));
    } catch (err) {
      fail(err);
    }
  };

  const previewAll = () => {
    if (playing === 'all') return stopAll();
    stopAll();
    try {
      const pcm = mergeClips(clips.map((c) => clipFromBuffer(c.buffer, c.start, c.end)));
      setElapsed(0);
      startedAt.current = ctx().currentTime;
      setPlaying('all');
      stopRef.current = playPcm(ctx(), pcm, () => setPlaying(''));
    } catch (err) {
      fail(err);
    }
  };

  const save = async () => {
    if (!clips.length || progress) return;
    stopAll();
    try {
      setProgress({ label: 'जोड्दैछ... (Joining)', p: 0 });
      const pcm = mergeClips(clips.map((c) => clipFromBuffer(c.buffer, c.start, c.end)));
      const mp3 = await encodeMp3(pcm, 128, (p) => setProgress({ label: 'MP3 बनाउँदैछ... (Encoding)', p }));
      if (mp3.size > MAX_AUDIO_BYTES) throw new Error('too-big');
      setProgress({ label: 'अपलोड हुँदैछ... (Uploading)', p: 1 });
      const track = await uploadStudioMix(
        mp3,
        title,
        pcm.left.length / pcm.sampleRate,
        clips.map((c) => ({ name: c.name, start: Math.round(c.start * 100) / 100, end: Math.round(c.end * 100) / 100 })),
      );
      await onPublish(track);
      say('ok', `सेभ भयो: ${fmtTime(total)} को एउटै संगीत guest invitation मा चल्छ।\n(Saved: one continuous track, now the invitation music.)`);
    } catch (err) {
      fail(err); // the music that was playing before is untouched
    } finally {
      setProgress(null);
    }
  };

  const card = 'rounded-2xl border border-gold-500/60 bg-white p-4';
  return (
    <section className="rounded-2xl border-2 border-crimson-700/50 bg-ivory-50 p-4 sm:p-5" aria-labelledby="studio-h" data-testid="audio-studio">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 id="studio-h" className="font-heading text-xl text-crimson-700">Audio Studio</h2>
          <p className="mt-1 text-sm text-maroon-900/70">धेरै गीत थप्नुहोस्, हरेकको चाहिएको भाग मात्र काट्नुहोस्, क्रम मिलाउनुहोस्, सुन्नुहोस्, अनि एउटै लगातार संगीत बनाएर सेभ गर्नुहोस्।</p>
        </div>
        <button type="button" onClick={onClose} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full hover:bg-black/5" aria-label="Close studio" data-testid="studio-close">
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      <input ref={addInput} type="file" accept="audio/*,.mp3,.m4a,.aac,.wav,.ogg" multiple className="sr-only" onChange={(e) => void addFiles(e.target.files)} data-testid="studio-input" />
      <input ref={replaceInput} type="file" accept="audio/*,.mp3,.m4a,.aac,.wav,.ogg" className="sr-only" onChange={(e) => void replaceFile(e.target.files)} data-testid="studio-replace-input" />
      <button type="button" className={`${btnGhost} mt-3 w-full`} disabled={busy !== '' || !!progress} onClick={() => addInput.current?.click()} data-testid="studio-add">
        {busy ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> : <Plus className="h-5 w-5" aria-hidden="true" />}
        {busy && busy !== 'replace' ? `पढ्दैछ ${busy}...` : 'गीत थप्नुहोस् (Add songs)'}
      </button>

      {clips.length > 0 && (
        <>
          <ul className="mt-3 space-y-2" data-testid="studio-list">
            {clips.map((c, i) => (
              <li
                key={c.id}
                className={`${card} ${sel === c.id ? 'ring-2 ring-crimson-600' : ''} ${dragId === c.id ? 'opacity-50' : ''}`}
                data-testid="studio-clip"
                draggable={grip === c.id}
                onDragStart={() => setDragId(c.id)}
                onDragEnd={() => {
                  setDragId('');
                  setGrip('');
                }}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => {
                  const from = clips.findIndex((x) => x.id === dragId);
                  if (from >= 0 && from !== i) move(from, i);
                  setDragId('');
                }}
              >
                <div className="flex items-center gap-2">
                  <span className="shrink-0 cursor-grab" onPointerDown={() => setGrip(c.id)} onPointerUp={() => setGrip('')} data-testid="studio-grip">
                    <GripVertical className="h-5 w-5 text-maroon-900/40" aria-hidden="true" />
                  </span>
                  <button type="button" className="min-w-0 flex-1 text-left" onClick={() => setSel(sel === c.id ? '' : c.id)} aria-expanded={sel === c.id} data-testid="studio-clip-open">
                    <p className="truncate text-base font-semibold text-maroon-900">{i + 1}. {c.name}</p>
                    <p className="text-xs text-maroon-900/65">
                      मूल {fmtTime(c.duration)} · छानेको {fmtTime(c.start)}–{fmtTime(c.end)} = <b data-testid="studio-clip-len">{fmtTime(clipLength(c))}</b>
                    </p>
                  </button>
                  <button type="button" className={btnSmall} onClick={() => move(i, i - 1)} disabled={i === 0} aria-label="Move up"><ArrowUp className="h-4 w-4" aria-hidden="true" /></button>
                  <button type="button" className={btnSmall} onClick={() => move(i, i + 1)} disabled={i === clips.length - 1} aria-label="Move down"><ArrowDown className="h-4 w-4" aria-hidden="true" /></button>
                </div>

                {sel === c.id && current && (
                  <div className="mt-3 space-y-3" data-testid="studio-trim">
                    <Waveform clip={current} onChange={(start, end) => patch(c.id, { start, end })} />
                    <p className="text-sm text-maroon-900">
                      सुरु <b data-testid="trim-start">{fmtTime(c.start)}</b> · अन्त्य <b data-testid="trim-end">{fmtTime(c.end)}</b> · अवधि <b data-testid="trim-len">{fmtTime(clipLength(c))}</b>
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                      <div className="space-y-1">
                        <p className="text-xs font-semibold text-maroon-900/70">सुरु (Start)</p>
                        <div className="flex gap-1">
                          <button type="button" className={`${btnSmall} flex-1`} onClick={() => patch(c.id, clampSelection(c.start - 0.1, c.end, c.duration))} data-testid="start-minus">−0.1s</button>
                          <button type="button" className={`${btnSmall} flex-1`} onClick={() => patch(c.id, clampSelection(c.start + 0.1, c.end, c.duration))} data-testid="start-plus">+0.1s</button>
                        </div>
                        <div className="flex gap-1">
                          <button type="button" className={`${btnSmall} flex-1`} onClick={() => patch(c.id, clampSelection(c.start - 1, c.end, c.duration))}>−1s</button>
                          <button type="button" className={`${btnSmall} flex-1`} onClick={() => patch(c.id, clampSelection(c.start + 1, c.end, c.duration))}>+1s</button>
                        </div>
                      </div>
                      <div className="space-y-1">
                        <p className="text-xs font-semibold text-maroon-900/70">अन्त्य (End)</p>
                        <div className="flex gap-1">
                          <button type="button" className={`${btnSmall} flex-1`} onClick={() => patch(c.id, clampSelection(c.start, c.end - 0.1, c.duration))} data-testid="end-minus">−0.1s</button>
                          <button type="button" className={`${btnSmall} flex-1`} onClick={() => patch(c.id, clampSelection(c.start, c.end + 0.1, c.duration))} data-testid="end-plus">+0.1s</button>
                        </div>
                        <div className="flex gap-1">
                          <button type="button" className={`${btnSmall} flex-1`} onClick={() => patch(c.id, clampSelection(c.start, c.end - 1, c.duration))}>−1s</button>
                          <button type="button" className={`${btnSmall} flex-1`} onClick={() => patch(c.id, clampSelection(c.start, c.end + 1, c.duration))}>+1s</button>
                        </div>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button type="button" className={btnSmall} onClick={() => previewClip(c)} data-testid="preview-clip">
                        {playing === c.id ? <Pause className="h-4 w-4" aria-hidden="true" /> : <Play className="h-4 w-4" aria-hidden="true" />}
                        {playing === c.id ? 'रोक्नुहोस्' : 'यो भाग सुन्नुहोस्'}
                      </button>
                      <button type="button" className={btnSmall} onClick={() => patch(c.id, { start: 0, end: c.duration })}>पूरै गीत (Full)</button>
                      <button
                        type="button"
                        className={btnSmall}
                        disabled={busy !== ''}
                        onClick={() => {
                          replaceId.current = c.id;
                          replaceInput.current?.click();
                        }}
                        data-testid="replace-clip"
                      >
                        <Repeat className="h-4 w-4" aria-hidden="true" />अर्को फाइल राख्नुहोस्
                      </button>
                    </div>
                  </div>
                )}
                <div className="mt-2 flex justify-end">
                  <button type="button" className={`${btnSmall} text-crimson-700`} onClick={() => remove(c.id)} data-testid="remove-clip"><Trash2 className="h-4 w-4" aria-hidden="true" />हटाउनुहोस्</button>
                </div>
              </li>
            ))}
          </ul>

          <div className={`${card} mt-3 space-y-3`}>
            <p className="text-base text-maroon-900" data-testid="studio-total">
              कुल अवधि (Total): <b>{fmtTime(total)}</b> · {clips.length} क्लिप
            </p>
            <p className="text-xs text-maroon-900/60">क्लिपहरू बीचमा खाली ठाउँ (silence) राखिँदैन। जोडिने ठाउँमा {EDGE_FADE_SEC * 1000} ms को अति सानो fade हुन्छ, जसले click आवाज रोक्छ।</p>
            {playing === 'all' && (
              <div className="h-2 overflow-hidden rounded-full bg-ivory-100" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round((elapsed / total) * 100)}>
                <div className="h-full bg-crimson-600" style={{ width: `${Math.min(100, (elapsed / total) * 100)}%` }} />
              </div>
            )}
            <button type="button" className={`${btnGhost} w-full`} onClick={previewAll} disabled={!!progress} data-testid="preview-all">
              {playing === 'all' ? <Pause className="h-5 w-5" aria-hidden="true" /> : <Play className="h-5 w-5" aria-hidden="true" />}
              {playing === 'all' ? 'रोक्नुहोस्' : 'पूरा playlist सुन्नुहोस् (सुरुदेखि अन्त्यसम्म)'}
            </button>
            <label className="block text-sm font-semibold text-maroon-900">
              संगीतको नाम
              <input className={`${inputCls} mt-1`} value={title} onChange={(e) => setTitle(e.target.value)} maxLength={80} data-testid="studio-title" />
            </label>
            {progress && (
              <div role="status" data-testid="studio-progress">
                <p className="text-sm text-maroon-900">{progress.label}</p>
                <div className="mt-1 h-2 overflow-hidden rounded-full bg-ivory-100"><div className="h-full bg-crimson-600 transition-all" style={{ width: `${Math.round(progress.p * 100)}%` }} /></div>
              </div>
            )}
            <button type="button" className={`${btnPrimary} w-full`} onClick={() => void save()} disabled={!!progress || busy !== ''} data-testid="studio-save">
              {progress ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> : <Check className="h-5 w-5" aria-hidden="true" />}
              एउटै संगीत बनाएर सेभ गर्नुहोस्
            </button>
            <p className="text-xs text-maroon-900/60">पहिलेको संगीत सेभ सफल नभएसम्म हटाइँदैन। सेभ भएपछि यो नयाँ संगीत invitation मा बज्छ; पुरानो गीत सूचीमै रहन्छ।</p>
          </div>
        </>
      )}
    </section>
  );
}

/**
 * Audio Studio engine: decode, waveform peaks, trim, merge (no gap) and MP3 encode - all in the browser.
 * Loaded only when the admin opens the Audio Studio (the MP3 encoder is loaded only when merging).
 */

export interface PcmClip {
  left: Float32Array;
  right: Float32Array;
  sampleRate: number;
  /** selected part, in seconds */
  start: number;
  end: number;
}

export interface Pcm {
  left: Float32Array;
  right: Float32Array;
  sampleRate: number;
  /** left and right are the same signal (encode as mono: half the size) */
  mono: boolean;
}

/** Very short fade at each clip edge: removes the click a hard cut can make, far too short to hear as a gap. */
export const EDGE_FADE_SEC = 0.01;
export const MIN_CLIP_SEC = 0.5;

export const fmtTime = (sec: number): string => {
  const s = Math.max(0, sec);
  const m = Math.floor(s / 60);
  const r = s - m * 60;
  return `${String(m).padStart(2, '0')}:${r < 10 ? '0' : ''}${r.toFixed(1)}`;
};

export const clipLength = (c: { start: number; end: number }): number => Math.max(0, c.end - c.start);
export const totalLength = (clips: { start: number; end: number }[]): number => clips.reduce((a, c) => a + clipLength(c), 0);

/** Keeps a selection inside the song and at least MIN_CLIP_SEC long. */
export function clampSelection(start: number, end: number, duration: number): { start: number; end: number } {
  const min = Math.min(MIN_CLIP_SEC, duration);
  let s = Math.min(Math.max(0, start), Math.max(0, duration - min));
  let e = Math.min(Math.max(end, s + min), duration);
  s = Math.min(s, e - min);
  return { start: Math.max(0, s), end: e };
}

/** One bar per pixel column: the loudest sample in that stretch (0..1). */
export function peaksOf(data: Float32Array, bars: number): Float32Array {
  const out = new Float32Array(bars);
  const step = data.length / bars;
  for (let i = 0; i < bars; i++) {
    const from = Math.floor(i * step);
    const to = Math.min(data.length, Math.max(from + 1, Math.floor((i + 1) * step)));
    // sample at most 200 points per bar (long songs stay fast)
    const stride = Math.max(1, Math.floor((to - from) / 200));
    let max = 0;
    for (let j = from; j < to; j += stride) {
      const v = Math.abs(data[j]);
      if (v > max) max = v;
    }
    out[i] = max;
  }
  return out;
}

/**
 * Joins the selected parts one after another into a single signal: no silence is inserted, so the
 * playlist is one continuous track. All clips must share one sample rate (the studio decodes them all at the same rate).
 */
export function mergeClips(clips: PcmClip[]): Pcm {
  if (clips.length === 0) throw new Error('no-clips');
  const sr = clips[0].sampleRate;
  if (clips.some((c) => c.sampleRate !== sr)) throw new Error('rate-mismatch');
  const spans = clips.map((c) => {
    const from = Math.max(0, Math.round(c.start * sr));
    const to = Math.min(c.left.length, Math.round(c.end * sr));
    return { c, from, len: Math.max(0, to - from) };
  });
  const total = spans.reduce((a, s) => a + s.len, 0);
  if (total === 0) throw new Error('empty');
  const left = new Float32Array(total);
  const right = new Float32Array(total);
  const fade = Math.max(1, Math.round(EDGE_FADE_SEC * sr));
  let pos = 0;
  for (const { c, from, len } of spans) {
    left.set(c.left.subarray(from, from + len), pos);
    right.set(c.right.subarray(from, from + len), pos);
    const f = Math.min(fade, Math.floor(len / 2));
    for (let i = 0; i < f; i++) {
      const g = i / f;
      left[pos + i] *= g;
      right[pos + i] *= g;
      left[pos + len - 1 - i] *= g;
      right[pos + len - 1 - i] *= g;
    }
    pos += len;
  }
  return { left, right, sampleRate: sr, mono: clips.every((c) => c.left === c.right) };
}

/* ------------------------------------------------------------------ browser audio */

type AC = typeof AudioContext;

export function newAudioContext(): AudioContext {
  const Ctor: AC | undefined = window.AudioContext ?? (window as unknown as { webkitAudioContext?: AC }).webkitAudioContext;
  if (!Ctor) throw new Error('no-audio-api');
  try {
    return new Ctor({ sampleRate: 44100 });
  } catch {
    return new Ctor();
  }
}

export const MAX_SOURCE_BYTES = 60 * 1024 * 1024;

export async function decodeFile(file: File, ctx: AudioContext): Promise<AudioBuffer> {
  if (file.size > MAX_SOURCE_BYTES) throw new Error('source-too-big');
  const data = await file.arrayBuffer();
  try {
    return await new Promise<AudioBuffer>((resolve, reject) => {
      // callback form works on older iPhone Safari too
      const p = ctx.decodeAudioData(data, resolve, reject);
      if (p && typeof p.catch === 'function') p.catch(reject);
    });
  } catch {
    throw new Error('decode-failed');
  }
}

export function clipFromBuffer(buf: AudioBuffer, start: number, end: number): PcmClip {
  const left = buf.getChannelData(0);
  const right = buf.numberOfChannels > 1 ? buf.getChannelData(1) : left;
  return { left, right, sampleRate: buf.sampleRate, start, end };
}

/** Plays a Pcm (a preview of the clip or of the whole playlist). Returns a stop function. */
export function playPcm(ctx: AudioContext, pcm: Pcm, onEnded: () => void, from = 0): () => void {
  const buf = ctx.createBuffer(2, pcm.left.length, pcm.sampleRate);
  buf.copyToChannel(pcm.left as Float32Array<ArrayBuffer>, 0);
  buf.copyToChannel(pcm.right as Float32Array<ArrayBuffer>, 1);
  const src = ctx.createBufferSource();
  src.buffer = buf;
  src.connect(ctx.destination);
  let stopped = false;
  src.onended = () => {
    if (!stopped) onEnded();
  };
  void ctx.resume();
  src.start(0, Math.max(0, from));
  return () => {
    stopped = true;
    try {
      src.stop();
    } catch {
      /* already stopped */
    }
  };
}

/* ------------------------------------------------------------------ MP3 */

const toInt16 = (f: Float32Array, from: number, to: number): Int16Array => {
  const out = new Int16Array(to - from);
  for (let i = from; i < to; i++) {
    const v = Math.max(-1, Math.min(1, f[i]));
    out[i - from] = v < 0 ? v * 0x8000 : v * 0x7fff;
  }
  return out;
};

/** Encodes to MP3 (plays on every phone and browser). Reports progress 0..1 and lets the screen breathe. */
export async function encodeMp3(pcm: Pcm, kbps = 128, onProgress?: (p: number) => void): Promise<Blob> {
  const { Mp3Encoder } = await import('@breezystack/lamejs');
  const channels = pcm.mono ? 1 : 2;
  const enc = new Mp3Encoder(channels, pcm.sampleRate, kbps);
  const parts: Uint8Array[] = [];
  const block = 1152 * 40;
  for (let i = 0; i < pcm.left.length; i += block) {
    const to = Math.min(pcm.left.length, i + block);
    const l = toInt16(pcm.left, i, to);
    const out = channels === 1 ? enc.encodeBuffer(l) : enc.encodeBuffer(l, toInt16(pcm.right, i, to));
    if (out.length) parts.push(new Uint8Array(out));
    onProgress?.(to / pcm.left.length);
    await new Promise((r) => setTimeout(r, 0));
  }
  const tail = enc.flush();
  if (tail.length) parts.push(new Uint8Array(tail));
  return new Blob(parts as BlobPart[], { type: 'audio/mpeg' });
}

export function studioError(err: unknown): string {
  const m = err instanceof Error ? err.message : '';
  if (m === 'source-too-big') return 'यो फाइल धेरै ठूलो छ (६० MB भन्दा सानो चाहिन्छ)। (File too large.)';
  if (m === 'decode-failed') return 'यो audio खोल्न सकिएन। MP3, M4A वा WAV प्रयोग गर्नुहोस्। (Could not read this audio file.)';
  if (m === 'no-audio-api') return 'यो browser ले audio edit गर्न मिल्दैन। (This browser cannot edit audio.)';
  if (m === 'too-big') return 'तयार भएको audio १२ MB भन्दा ठूलो भयो। क्लिप छोट्याउनुहोस्। (Result is over 12 MB: shorten the clips.)';
  if (m === 'empty' || m === 'no-clips') return 'कम्तिमा एउटा क्लिप चाहिन्छ। (Add at least one clip.)';
  return '';
}

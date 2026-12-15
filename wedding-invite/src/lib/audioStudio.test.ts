import { describe, expect, it } from 'vitest';
import { clampSelection, clipLength, encodeMp3, fmtTime, mergeClips, peaksOf, totalLength, type PcmClip } from './audioStudio';

const SR = 8000;
const tone = (sec: number, value: number): Float32Array => new Float32Array(Math.round(sec * SR)).fill(value);
const clip = (data: Float32Array, start: number, end: number): PcmClip => ({ left: data, right: data, sampleRate: SR, start, end });

describe('audio studio engine', () => {
  it('merges the chosen parts back to back with no silence between them', () => {
    const a = tone(30, 0.5); // use 10s..20s
    const b = tone(10, -0.5); // use 2s..7s
    const m = mergeClips([clip(a, 10, 20), clip(b, 2, 7)]);
    expect(m.left.length).toBe(15 * SR);
    // no gap: the longest near-silent run anywhere is tiny (only the 10 ms edge fade touches zero), far below 1 ms
    let run = 0;
    let longest = 0;
    for (let i = 0; i < m.left.length; i++) {
      run = Math.abs(m.left[i]) < 0.01 ? run + 1 : 0;
      longest = Math.max(longest, run);
    }
    expect(longest / SR).toBeLessThan(0.001);
    expect(m.left[10 * SR - 100]).toBeCloseTo(0.5, 1);
    expect(m.left[10 * SR + 100]).toBeCloseTo(-0.5, 1);
  });
  it('fades the very edges so a cut cannot click', () => {
    const m = mergeClips([clip(tone(5, 1), 0, 2), clip(tone(5, 1), 0, 2)]);
    expect(m.left[0]).toBe(0);
    expect(Math.abs(m.left[2 * SR - 1])).toBeLessThan(0.05);
  });
  it('total length is the sum of the selected parts (10 + 5 + 20 = 35)', () => {
    const d = tone(60, 0.3);
    const cs = [clip(d, 0, 10), clip(d, 5, 10), clip(d, 20, 40)];
    expect(totalLength(cs)).toBe(35);
    expect(mergeClips(cs).left.length).toBe(35 * SR);
    expect(clipLength(cs[1])).toBe(5);
  });
  it('picks an exact section: 01:20 - 01:35 of a 4 minute song is 15 s', () => {
    const song = new Float32Array(240 * SR);
    for (let i = 0; i < song.length; i++) song[i] = i >= 80 * SR && i < 95 * SR ? 0.7 : 0;
    const m = mergeClips([clip(song, 80, 95)]);
    expect(m.left.length).toBe(15 * SR);
    expect(m.left[7 * SR]).toBeCloseTo(0.7, 3);
  });
  it('keeps a selection inside the song and not shorter than 0.5 s', () => {
    expect(clampSelection(-5, 3, 100)).toEqual({ start: 0, end: 3 });
    expect(clampSelection(99.9, 120, 100)).toEqual({ start: 99.5, end: 100 });
    const c = clampSelection(10, 10.1, 100);
    expect(c.end - c.start).toBeGreaterThanOrEqual(0.5);
    expect(clampSelection(1, 2, 0.3)).toEqual({ start: 0, end: 0.3 });
  });
  it('refuses clips of different sample rates and empty playlists', () => {
    expect(() => mergeClips([])).toThrow('no-clips');
    expect(() => mergeClips([clip(tone(1, 1), 0, 1), { ...clip(tone(1, 1), 0, 1), sampleRate: 44100 }])).toThrow('rate-mismatch');
  });
  it('peaks, time format', () => {
    const p = peaksOf(new Float32Array([0, 0.5, -1, 0.2]), 2);
    expect(p[0]).toBeCloseTo(0.5);
    expect(p[1]).toBeCloseTo(1);
    expect(fmtTime(80)).toBe('01:20.0');
    expect(fmtTime(5.25)).toBe('00:05.3');
  });
  it('encodes to a real MP3 of about the right length', async () => {
    const sr = 44100;
    const s = new Float32Array(sr * 3);
    for (let i = 0; i < s.length; i++) s[i] = 0.4 * Math.sin((2 * Math.PI * 440 * i) / sr);
    const mp3 = await encodeMp3({ left: s, right: s, sampleRate: sr, mono: true }, 128);
    expect(mp3.type).toBe('audio/mpeg');
    expect(mp3.size).toBeGreaterThan(40000); // ~3 s at 128 kbps = ~48 KB
    expect(mp3.size).toBeLessThan(60000);
  });
});

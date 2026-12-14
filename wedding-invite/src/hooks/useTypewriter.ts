import { useEffect, useMemo, useRef, useState } from 'react';

/** Splits into user-perceived characters so Devanagari conjuncts / vowel signs are never cut in half. */
export function graphemes(text: string): string[] {
  const Seg = (Intl as unknown as { Segmenter?: new (l?: string, o?: { granularity: string }) => { segment: (s: string) => Iterable<{ segment: string }> } }).Segmenter;
  if (Seg) return Array.from(new Seg(undefined, { granularity: 'grapheme' }).segment(text), (x) => x.segment);
  return Array.from(text);
}

export const prefersReducedMotion = (): boolean => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Natural typing speed (ms per character) and pauses between sections. One place to tune the animation. */
export const TYPING = { msPerChar: 38, jitter: 22, pauseBetween: 420, firstDelay: 500 } as const;

/**
 * Types `text` character by character once `active` turns true. Returns how many characters are visible.
 * `skip` shows everything at once (already played / reduced motion). `onDone` fires once at the end.
 */
export function useTypewriter(text: string, active: boolean, skip: boolean, onDone?: () => void): { shown: number; total: number; done: boolean } {
  const chars = useMemo(() => graphemes(text), [text]);
  const [n, setN] = useState(skip ? chars.length : 0);
  const doneRef = useRef(false);
  const cb = useRef(onDone);
  cb.current = onDone;

  useEffect(() => {
    if (skip) {
      setN(chars.length);
      return;
    }
    if (!active || doneRef.current) return;
    let i = 0;
    let timer = 0;
    const step = () => {
      i += 1;
      setN(i);
      if (i >= chars.length) {
        doneRef.current = true;
        timer = window.setTimeout(() => cb.current?.(), TYPING.pauseBetween);
        return;
      }
      timer = window.setTimeout(step, TYPING.msPerChar + Math.random() * TYPING.jitter);
    };
    if (chars.length === 0) {
      doneRef.current = true;
      cb.current?.();
      return;
    }
    timer = window.setTimeout(step, 120);
    return () => window.clearTimeout(timer);
  }, [active, skip, chars]);

  const shown = skip ? chars.length : n;
  return { shown, total: chars.length, done: shown >= chars.length };
}

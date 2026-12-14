import { describe, expect, it } from 'vitest';
import { graphemes } from './useTypewriter';

describe('typewriter characters', () => {
  it('never splits a Devanagari conjunct or vowel sign', () => {
    const g = graphemes('हार्दिक निमन्त्रणा');
    expect(g.join('')).toBe('हार्दिक निमन्त्रणा');
    expect(g.length).toBeLessThan('हार्दिक निमन्त्रणा'.length); // clusters, not code points
    expect(g.every((c) => !/^[ा-्ँ-ः]/.test(c))).toBe(true); // no cluster starts with a matra/virama
  });
});

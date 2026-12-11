import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { EN } from './en';
import { NE } from './ne';
import { tr } from './i18n';

const DEV = /[ऀ-ॿ]/;
// Text that is data (honorifics, language names) or lives in per-language message templates, not interface text.
const ALLOW_KEYS = new Set(['श्रीमान्', 'श्री', 'श्रीमती', 'सुश्री', 'नेपाली']);
const ALLOW_FILES = new Set(['en.ts', 'ne.ts', 'i18n.ts', 'inviteMsg.ts', 'infoChange.ts']);

function files(dir: string, out: string[] = []): string[] {
  for (const f of readdirSync(dir)) {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) files(p, out);
    else if (/\.tsx?$/.test(f) && !/\.test\./.test(f) && !ALLOW_FILES.has(f)) out.push(p);
  }
  return out;
}

describe('translations', () => {
  const src = files('src');

  it('every Nepali interface string has an English entry', () => {
    const missing: string[] = [];
    for (const p of src) {
      const text = readFileSync(p, 'utf8').replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
      for (const m of text.matchAll(/'((?:[^'\\\n]|\\.)*)'/g)) {
        const key = m[1].replace(/\\'/g, "'");
        if (DEV.test(key) && !ALLOW_KEYS.has(key) && !(key in EN)) missing.push(`${p}: ${key}`);
      }
    }
    expect(missing).toEqual([]);
  });

  it('every English interface key used in t() has a Nepali entry', () => {
    const missing: string[] = [];
    for (const p of src) {
      for (const m of readFileSync(p, 'utf8').matchAll(/\bt\('((?:[^'\\\n]|\\.)*)'/g)) {
        const key = m[1];
        if (!DEV.test(key) && /[A-Za-z]/.test(key) && !(key in NE) && key !== 'Google Maps link') missing.push(`${p}: ${key}`);
      }
    }
    expect(missing).toEqual([]);
  });

  it('JSX text is never left untranslated (no bare Nepali between tags)', () => {
    const bare: string[] = [];
    for (const p of src.filter((x) => x.endsWith('.tsx'))) {
      readFileSync(p, 'utf8').split('\n').forEach((l, i) => {
        const s = l.replace(/t\('(?:[^'\\]|\\.)*'(?:, \{[^}]*\})?\)/g, '').replace(/'[^']*'/g, '').replace(/`[^`]*`/g, '').replace(/\/\*\*.*\*\//, '').trim();
        if (DEV.test(s) && !s.startsWith('//') && !s.startsWith('*') && !s.startsWith('/*') && !/^\{?\s*\/\//.test(s)) bare.push(`${p}:${i + 1}: ${l.trim().slice(0, 90)}`);
      });
    }
    expect(bare).toEqual([]);
  });

  it('placeholders match between Nepali key and English text', () => {
    const bad = Object.entries(EN).filter(([k, v]) => [...k.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join() !== [...v.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join());
    expect(bad).toEqual([]);
  });

  it('tr fills placeholders', () => {
    expect(tr('{n} जना', { n: 4 })).toBe('4 जना');
  });
});

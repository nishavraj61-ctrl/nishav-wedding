import { describe, expect, it } from 'vitest';
import { bridePart, DEFAULT_BLESSING, emptySide, eventLines, familySentence, groomPart, DEFAULT_DESIGN, emptyDetails } from './traditional';

const side = (o: Partial<ReturnType<typeof emptySide>>) => ({ ...emptySide(), ...o });
const T = (g = {}, b = {}, m = '') => ({ groom: side(g), bride: side(b), invitationMessage: m });

describe('family sentence', () => {
  it('full sentence, both sides', () => {
    const s = familySentence(T(
      { name: 'क', fatherName: 'ख', motherName: 'ग', address: 'काठमाडौं' },
      { name: 'घ', fatherName: 'ङ', motherName: 'च', address: 'ललितपुर' },
    ));
    expect(s).toBe(`हाम्रा आयुष्मान सुपुत्र श्री क (सुपुत्र: श्री ख तथा श्रीमती ग) काठमाडौं निवासी श्रीमान् ङ तथा श्रीमती च की आयुष्मती सुपुत्री सुश्री घ ललितपुर निवासी का साथ ${DEFAULT_BLESSING}`);
  });
  it('स्व. only for a late father', () => {
    expect(groomPart(side({ name: 'क', fatherName: 'ख', fatherStatus: 'late' }))).toContain('स्व. ख');
    expect(groomPart(side({ name: 'क', fatherName: 'ख' }))).not.toContain('स्व.');
    expect(bridePart(side({ name: 'घ', fatherName: 'ङ', fatherStatus: 'late', motherName: 'च' }))).toContain('स्व. ङ तथा श्रीमती च');
  });
  it('no empty brackets or lone तथा श्रीमती', () => {
    const s = familySentence(T({ name: 'क' }, { name: 'घ', motherName: 'च' }));
    expect(s).not.toMatch(/\(\s*\)|\(सुपुत्र:\s*\)|तथा श्रीमती\s*(की|$)|निवासी\s+निवासी/);
    expect(s).toContain('श्रीमती च की आयुष्मती सुपुत्री सुश्री घ');
    expect(s).not.toContain('तथा श्रीमती च');
  });
  it('no address → no address sentence', () => {
    expect(familySentence(T({ name: 'क' }, { name: 'घ' }))).not.toContain('निवासी');
  });
  it('bride name missing adapts', () => {
    const s = familySentence(T({ name: 'क' }, { fatherName: 'ङ', motherName: 'च' }));
    expect(s).toContain('श्रीमान् ङ तथा श्रीमती च की आयुष्मती सुपुत्री का साथ');
    expect(s).not.toContain('सुश्री');
  });
  it('only groom: no dangling का साथ', () => {
    const s = familySentence(T({ name: 'क' }));
    expect(s).not.toContain('का साथ');
    expect(s.startsWith('हाम्रा आयुष्मान सुपुत्र श्री क')).toBe(true);
  });
  it('nothing filled → just the message', () => {
    expect(familySentence(T())).toBe(DEFAULT_BLESSING);
  });
  it('custom message replaces default; leading का साथ is not doubled', () => {
    const s = familySentence(T({ name: 'क' }, { name: 'घ' }, 'का साथ हाम्रो विवाह हुँदैछ।'));
    expect(s.match(/का साथ/g)?.length).toBe(1);
    expect(s.endsWith('हाम्रो विवाह हुँदैछ।')).toBe(true);
  });
  it('extra identity is included only when given', () => {
    expect(groomPart(side({ name: 'क', extra: 'नेपाल सरकारका कर्मचारी' }))).toContain('नेपाल सरकारका कर्मचारी');
  });
});

describe('event lines', () => {
  it('only filled fields, nepali numerals, no empty labels', () => {
    const l = eventLines({ ...emptyDetails(), weddingDate: 'वैशाख 26, 2084', time: '10:00', contact: '' }, DEFAULT_DESIGN);
    expect(l.map((x) => x.label)).toEqual(['विवाह मिति', 'समय']);
    expect(l[0].value).toBe('वैशाख २६, २०८४');
  });
  it('empty → nothing', () => expect(eventLines(emptyDetails(), DEFAULT_DESIGN)).toEqual([]));
});

import { familyPartsEn, familyParts } from './traditional';
describe('sentence split + English', () => {
  const T2 = (g = {}, b = {}) => ({ groom: side(g), bride: side(b), invitationMessage: '' });
  it('Nepali parts: before + after rebuild the full sentence', () => {
    const p = familyParts(T2({ name: 'क', fatherName: 'ख' }, { name: 'घ' }));
    expect(`${p.before} शुभ-विवाह ${p.after}`).toBe(familySentence(T2({ name: 'क', fatherName: 'ख' }, { name: 'घ' })));
    expect(p.names).toEqual(['क', 'घ']);
  });
  it('English: optional fields vanish cleanly, late father, names kept as typed', () => {
    const p = familyPartsEn(T2({ name: 'क', fatherName: 'ख', fatherStatus: 'late', motherName: 'ग' }, { name: 'घ', address: 'काठमाडौं' }));
    expect(p.before).toContain('Our dear son क (son of the late ख and Mrs. ग)');
    expect(p.before).toContain('with dear daughter घ, of काठमाडौं');
    expect(p.before).not.toMatch(/\(\s*\)|undefined|,\s*,/);
    expect(familyPartsEn(T2()).before).toBe('');
    expect(familyPartsEn(T2({ name: 'क' })).before).toBe('Our dear son क will be joined in the auspicious');
  });
});


import { describe, expect, it } from 'vitest';
import { diffSideTexts, emptyTexts, resolveSideTexts } from './cardText';

describe('bride-side wording layer', () => {
  it('bride guests get the shared wording with her own edits laid over it', () => {
    const shared = emptyTexts();
    shared.ne.values.title = 'साझा शीर्षक';
    shared.ne.values.wedding = 'साझा विवाह';
    const bride = emptyTexts();
    bride.ne.values.title = 'वधू पक्षको शीर्षक';
    bride.ne.custom = [{ id: 'bb', text: 'वधू पक्षको थप', slot: 'afterFamily' }];
    const r = resolveSideTexts(shared, bride);
    expect(r.ne.values.title).toBe('वधू पक्षको शीर्षक');
    expect(r.ne.values.wedding).toBe('साझा विवाह');
    expect(r.ne.custom.map((b) => b.id)).toEqual(['bb']);
    expect(shared.ne.values.title).toBe('साझा शीर्षक'); // shared is never changed
  });
  it('diff keeps only what differs, round-trips, and can return to the built-in wording', () => {
    const shared = emptyTexts();
    shared.ne.values.title = 'साझा शीर्षक';
    const bride = emptyTexts();
    bride.ne.values.wedding = 'वधू विवाह';
    const full = resolveSideTexts(shared, bride);
    expect(diffSideTexts(shared, full)).toEqual(bride);
    delete full.ne.values.title; // bride resets the title to the built-in one
    const d = diffSideTexts(shared, full);
    expect(d.ne.values.title).toBe('हार्दिक निमन्त्रणा');
  });
  it('no bride edits = identical to shared', () => {
    const shared = emptyTexts();
    shared.en.values.title = 'Shared';
    expect(resolveSideTexts(shared, emptyTexts())).toEqual(shared);
  });
});

import { BRIDE_DEFAULTS, diffBrideTexts, resolveBrideTexts } from './cardText';
import { familyParts, familyPartsEn } from './traditional';
import { emptyTraditional } from './traditional';

describe('bride-first starting wording', () => {
  const t = emptyTraditional();
  t.groom = { ...t.groom, name: 'निशव गिरी', fatherName: 'नरेश गिरी', fatherStatus: 'late', motherName: 'ईश्वरी कुमारी गिरी', address: 'हात्तिवन, काठमाडौं' };
  t.bride = { ...t.bride, name: 'अंकिता खड्का', fatherName: 'जीत बहादुर खड्का', motherName: 'रेणुका खड्का' };
  it('bride view: bride family first, then the groom, with her own wording', () => {
    const p = familyParts({ ...t, texts: resolveBrideTexts(t.texts, t.brideTexts) }, 'bride');
    expect(p.before.startsWith('हाम्री आयुष्मती सुपुत्री सुश्री अंकिता खड्का (सुपुत्री: श्रीमान् जीत बहादुर खड्का तथा श्रीमती रेणुका खड्का) को')).toBe(true);
    expect(p.before).toContain('हात्तिवन, काठमाडौं निवासी');
    expect(p.before).toContain('हाम्रा आयुष्मान सुपुत्र श्री निशव गिरी (सुपुत्रः स्व. नरेश गिरी तथा श्रीमती ईश्वरी कुमारी गिरी) सँग सु-सम्पन्न हुने');
    expect(p.names).toEqual(['अंकिता खड्का', 'निशव गिरी']);
  });
  it('groom view is unchanged (groom first, original wording)', () => {
    const p = familyParts(t, 'groom');
    expect(p.before.indexOf('निशव गिरी')).toBeLessThan(p.before.indexOf('अंकिता खड्का'));
    expect(familyParts(t)).toEqual(p);
    expect(p.names).toEqual(['निशव गिरी', 'अंकिता खड्का']);
  });
  it('english bride view also starts with the bride', () => {
    const p = familyPartsEn({ ...t, texts: resolveBrideTexts(t.texts, t.brideTexts) }, 'bride');
    expect(p.before.startsWith('Our dear daughter Ankita')).toBe(false); // names are Nepali here; check order via the sentence start
    expect(p.before.startsWith('Our dear daughter')).toBe(true);
  });
  it('her edits win, shared groom wording is not touched, and starting wording is not stored', () => {
    const shared = emptyTexts();
    shared.ne.values.groom = 'साझा दुलहा';
    const full = resolveBrideTexts(shared, emptyTexts());
    expect(full.ne.values.bride).toBe(BRIDE_DEFAULTS.ne.bride);
    expect(diffBrideTexts(shared, full)).toEqual(emptyTexts()); // nothing of hers stored until she edits
    full.ne.values.bride = 'मेरो वाक्य';
    expect(diffBrideTexts(shared, full).ne.values).toEqual({ bride: 'मेरो वाक्य' });
    expect(shared.ne.values.groom).toBe('साझा दुलहा');
    delete full.ne.values.bride; // reset = back to her starting wording
    expect(diffBrideTexts(shared, full).ne.values.bride).toBeUndefined();
  });
});

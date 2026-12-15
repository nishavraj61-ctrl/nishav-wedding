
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

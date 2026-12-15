import { describe, expect, it } from 'vitest';
import { DEFAULT_INVITATION } from './defaults';
import { applyOverlay, blankOverlay, normalizeOverlay, pickOverlay } from './sideData';

describe('bride side data', () => {
  const main = { ...DEFAULT_INVITATION, groomNe: 'ग्रूम', contactPhone: '111' };
  it('starts blank: nothing of the groom shows through for her own fields', () => {
    const v = applyOverlay(main, blankOverlay());
    expect(v.groomNe).toBe(''); expect(v.contactPhone).toBe(''); expect(v.events).toEqual([]);
    expect(v.traditionalInvitation.details.weddingDate).toBe('');
    expect(v.fonts).toEqual(main.fonts); // design stays shared
  });
  it('her values replace the groom\'s, and picking them back is lossless', () => {
    const ov = { ...blankOverlay(), brideNe: 'दुलही', contactPhone: '222' };
    ov.tiDetails.weddingDate = 'हाम्रो मिति';
    const v = applyOverlay(main, ov);
    expect(v.brideNe).toBe('दुलही'); expect(v.traditionalInvitation.details.weddingDate).toBe('हाम्रो मिति');
    expect(pickOverlay(v)).toEqual(normalizeOverlay(ov));
  });
  it('saving her draft over the stored main leaves the groom\'s fields untouched', () => {
    const draft = applyOverlay(main, { ...blankOverlay(), groomNe: 'अर्को' }); // her edit
    const nextMain = applyOverlay(draft, pickOverlay(main));
    expect(nextMain.groomNe).toBe('ग्रूम'); expect(nextMain.contactPhone).toBe('111');
  });
  it('junk in storage never crashes', () => {
    expect(normalizeOverlay(null)).toEqual(blankOverlay());
    expect(normalizeOverlay({ events: 5, tiGroom: 'x' }).events).toEqual([]);
  });
});

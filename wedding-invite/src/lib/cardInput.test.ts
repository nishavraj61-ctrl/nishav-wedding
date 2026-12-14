import { describe, expect, it } from 'vitest';
import { DEFAULT_INVITATION } from './defaults';
import { addName, emptyFamilyList } from './family';
import { cardInputFor } from './traditionalCard';
import { emptyTraditional } from './traditional';

const groomList = addName(emptyFamilyList(), 'd4', 'ग्रूम काका');
const brideList = addName(emptyFamilyList(), 'd5', 'ब्राइड मामा');
const data = { ...DEFAULT_INVITATION, traditionalInvitation: { ...emptyTraditional(), groom: { ...emptyTraditional().groom, fatherName: 'हरि' }, bride: { ...emptyTraditional().bride, fatherName: 'राम' } } };

describe('card input only carries the viewing family’s own data', () => {
  it('groom card: groom names + groom parents, nothing of the bride side', () => {
    const j = JSON.stringify(cardInputFor(data, '', 'groom', groomList).family);
    expect(j).toContain('ग्रूम काका');
    expect(j).toContain('हरि');
    expect(j).not.toContain('ब्राइड मामा');
    expect(j).not.toContain('राम');
  });
  it('bride card: bride names + bride parents only', () => {
    const j = JSON.stringify(cardInputFor(data, '', 'bride', brideList).family);
    expect(j).toContain('ब्राइड मामा');
    expect(j).toContain('राम');
    expect(j).not.toContain('हरि');
  });
  it('no side (general page): no list, no prarthi', () => {
    const f = cardInputFor(data, '', null, groomList).family;
    expect(f.darshan).toEqual([]);
    expect(f.prarthi).toEqual([]);
  });
  it('custom prarthi text and contact replace the default parents line, own side only', () => {
    const l = { ...groomList, prarthi: { lines: 'गिरी परिवार', contact: '९८००' } };
    const f = cardInputFor(data, '', 'groom', l).family;
    expect(f.prarthi).toEqual(['गिरी परिवार']);
    expect(f.prarthiContact).toBe('९८००');
  });
});

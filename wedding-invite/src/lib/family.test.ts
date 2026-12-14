import { describe, expect, it } from 'vitest';
import { addCategory, addName, deleteCategory, deleteName, editName, emptyFamilyList, mergeFamilyList, moveCategory, moveName, moveNameToCategory, prarthiLines, renameCategory, visibleCategories, DEFAULT_CATEGORY_TITLES } from './family';

describe('family list', () => {
  it('defaults: the 9 categories, no names, nothing visible', () => {
    const l = emptyFamilyList();
    expect(l.categories.map((c) => c.title)).toEqual(DEFAULT_CATEGORY_TITLES);
    expect(l.categories.every((c) => c.names.length === 0)).toBe(true);
    expect(visibleCategories(l)).toEqual([]);
  });
  it('empty categories and blank names are hidden', () => {
    let l = emptyFamilyList();
    l = addName(l, 'd4', 'राम');
    l = addName(l, 'd4', '   ');
    l = addName(l, 'd1', '');
    expect(visibleCategories(l)).toEqual([{ title: 'काका / काकी', names: ['राम'] }]);
  });
  it('add / edit / delete / reorder names', () => {
    let l = addName(addName(emptyFamilyList(), 'd7', 'क'), 'd7', 'ख');
    const [a, b] = l.categories.find((c) => c.id === 'd7')!.names;
    l = editName(l, 'd7', a.id, 'कक');
    l = moveName(l, 'd7', b.id, -1);
    expect(visibleCategories(l)[0].names).toEqual(['ख', 'कक']);
    l = deleteName(l, 'd7', b.id);
    expect(visibleCategories(l)[0].names).toEqual(['कक']);
    expect(moveName(l, 'd7', a.id, -1)).toEqual(l); // already first: unchanged
  });
  it('custom categories: add, rename, move, delete; name can change category', () => {
    let l = addCategory(emptyFamilyList(), ' पारिवारिक मित्रहरू ');
    const id = l.categories[l.categories.length - 1].id;
    expect(l.categories[l.categories.length - 1].title).toBe('पारिवारिक मित्रहरू');
    l = renameCategory(l, id, 'नजिकका आफन्त');
    l = moveCategory(l, id, -1);
    expect(l.categories[l.categories.length - 2].id).toBe(id);
    l = addName(l, id, 'श्याम');
    const nid = l.categories.find((c) => c.id === id)!.names[0].id;
    l = moveNameToCategory(l, id, nid, 'd2');
    expect(visibleCategories(l)).toEqual([{ title: 'दुलोबुवा / दुलोआमा', names: ['श्याम'] }]);
    l = deleteCategory(l, 'd2');
    expect(l.categories.find((c) => c.id === 'd2')).toBeUndefined();
  });
  it('editing never mutates the previous list (two admins / undo safe)', () => {
    const a = emptyFamilyList();
    const b = addName(a, 'd1', 'क');
    expect(a.categories[0].names.length).toBe(0);
    expect(b.categories[0].names.length).toBe(1);
  });
  it('merge: missing doc → defaults; stored list kept even if defaults were deleted; bad types ignored', () => {
    expect(mergeFamilyList(undefined).categories.length).toBe(9);
    expect(mergeFamilyList({ categories: [{ id: 'x', title: 'ए', names: [{ id: 'n', text: 'ख' }, 5] }, 7] }).categories).toEqual([{ id: 'x', title: 'ए', names: [{ id: 'n', text: 'ख' }] }]);
    expect(mergeFamilyList({ categories: 'bad', prarthi: { lines: 'क', contact: 3 } })).toMatchObject({ prarthi: { lines: 'क', contact: '' } });
  });
  it('prarthi lines', () => {
    expect(prarthiLines({ lines: ' क  ख \n\n ग', contact: '' })).toEqual(['क ख', 'ग']);
  });
});

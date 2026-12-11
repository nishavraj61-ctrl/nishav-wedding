import { describe, expect, it } from 'vitest';
import { mergeMedia } from './media';

describe('mergeMedia (invitation/media reader)', () => {
  it('returns a complete object for empty or junk input', () => {
    for (const raw of [undefined, null, 7, 'x', {}]) {
      const m = mergeMedia(raw);
      expect(m.music.tracks).toEqual([]);
      expect(m.music.enabled).toBe(true);
      expect(m.gallery.items).toEqual([]);
      expect(m.gallery.enabled).toBe(true);
    }
  });
  it('drops tracks and photos without a url', () => {
    const m = mergeMedia({ music: { tracks: [{ id: 't', url: '' }, { id: 'u', url: 'https://x/a.mp3' }, null] }, gallery: { items: [{ id: 'p' }, { id: 'q', url: 'https://x/q.jpg' }] } });
    expect(m.music.tracks.map((t) => t.id)).toEqual(['u']);
    expect(m.gallery.items.map((i) => i.id)).toEqual(['q']);
  });
  it('keeps gallery order', () => {
    const items = ['a', 'b', 'c'].map((id) => ({ id, url: `https://x/${id}.jpg` }));
    expect(mergeMedia({ gallery: { items } }).gallery.items.map((i) => i.id)).toEqual(['a', 'b', 'c']);
  });
  it('defaults thumb to url, unknown category to memory, size to 3:4', () => {
    const i = mergeMedia({ gallery: { items: [{ id: 'a', url: 'https://x/a.jpg', category: 'nope' }] } }).gallery.items[0];
    expect(i.thumb).toBe('https://x/a.jpg');
    expect(i.category).toBe('memory');
    expect([i.w, i.h]).toEqual([3, 4]);
  });
  it('clears selectedId when that track no longer exists', () => {
    const m = mergeMedia({ music: { selectedId: 'gone', tracks: [{ id: 'a', url: 'https://x/a.mp3' }] } });
    expect(m.music.selectedId).toBe('');
    expect(mergeMedia({ music: { selectedId: 'a', tracks: [{ id: 'a', url: 'https://x/a.mp3' }] } }).music.selectedId).toBe('a');
  });
  it('clamps volume to 0..1 and respects enabled=false', () => {
    expect(mergeMedia({ music: { volume: 9 } }).music.volume).toBe(1);
    expect(mergeMedia({ music: { volume: -3 } }).music.volume).toBe(0);
    const m = mergeMedia({ music: { enabled: false }, gallery: { enabled: false } });
    expect(m.music.enabled).toBe(false);
    expect(m.gallery.enabled).toBe(false);
  });
});

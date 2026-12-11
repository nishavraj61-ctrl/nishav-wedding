import { describe, expect, it } from 'vitest';
import { mergeMemory, mergeSubmission, parseVideoUrl, videoLinkItem } from './memories';

describe('parseVideoUrl', () => {
  it('reads the common YouTube forms', () => {
    expect(parseVideoUrl('https://www.youtube.com/watch?v=dQw4w9WgXcQ')).toMatchObject({ type: 'youtube', id: 'dQw4w9WgXcQ' });
    expect(parseVideoUrl('https://youtu.be/dQw4w9WgXcQ?t=5')).toMatchObject({ type: 'youtube', id: 'dQw4w9WgXcQ' });
    expect(parseVideoUrl('https://m.youtube.com/shorts/dQw4w9WgXcQ')).toMatchObject({ type: 'youtube', id: 'dQw4w9WgXcQ' });
  });
  it('accepts other https links, refuses everything else', () => {
    expect(parseVideoUrl('https://vimeo.com/123')?.type).toBe('link');
    expect(parseVideoUrl('http://example.com/a.mp4')).toBeNull();
    expect(parseVideoUrl('javascript:alert(1)')).toBeNull();
    expect(parseVideoUrl('https://youtube.com/watch?v=bad')).toBeNull();
    expect(parseVideoUrl('not a url')).toBeNull();
  });
});

describe('mergeMemory', () => {
  it('fills defaults and refuses items without a url', () => {
    expect(mergeMemory({})).toBeNull();
    const m = mergeMemory({ url: 'https://x/y.jpg', album: 'nope' })!;
    expect(m.album).toBe('couple');
    expect(m.kind).toBe('photo');
    expect(m.thumb).toBe('https://x/y.jpg');
  });
  it('keeps a valid video and trims long captions', () => {
    const m = mergeMemory({ url: 'https://youtu.be/dQw4w9WgXcQ', kind: 'video', videoType: 'youtube', album: 'mehendi', captionEn: 'x'.repeat(500) })!;
    expect(m.videoType).toBe('youtube');
    expect(m.album).toBe('mehendi');
    expect(m.captionEn.length).toBe(200);
  });
});

describe('submissions and links', () => {
  it('keeps token and path of a guest upload', () => {
    const s = mergeSubmission({ url: 'https://x/a.jpg', token: 'abc', path: 'guest-uploads/abc/1.jpg', caption: 'hi' })!;
    expect(s.token).toBe('abc');
    expect(s.path).toBe('guest-uploads/abc/1.jpg');
  });
  it('builds a video item with a YouTube thumbnail', () => {
    const v = videoLinkItem('https://youtu.be/dQw4w9WgXcQ', 'ceremony')!;
    expect(v.thumb).toContain('dQw4w9WgXcQ');
    expect(v.album).toBe('ceremony');
    expect(videoLinkItem('ftp://x', 'couple')).toBeNull();
  });
});

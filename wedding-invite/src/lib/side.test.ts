import { describe, expect, it } from 'vitest';
import { asEventSide, asSide, visibleEvents } from './side';

describe('sides', () => {
  it('old data without a side counts as the groom side', () => {
    expect(asSide(undefined)).toBe('groom');
    expect(asSide('bride')).toBe('bride');
    expect(asSide('x')).toBe('groom');
  });
  it('events default to shared', () => {
    expect(asEventSide(undefined)).toBe('both');
    expect(asEventSide('bride')).toBe('bride');
  });
  const evs = [{ id: 'wedding' }, { id: 'm-g', side: 'groom' }, { id: 'm-b', side: 'bride' }, { id: 'rec', side: 'both' }];
  it('a guest sees shared events and their own side only', () => {
    expect(visibleEvents(evs, 'bride').map((e) => e.id)).toEqual(['wedding', 'm-b', 'rec']);
    expect(visibleEvents(evs, 'groom').map((e) => e.id)).toEqual(['wedding', 'm-g', 'rec']);
  });
  it('the general page shows shared events only', () => {
    expect(visibleEvents(evs, null).map((e) => e.id)).toEqual(['wedding', 'rec']);
  });
});

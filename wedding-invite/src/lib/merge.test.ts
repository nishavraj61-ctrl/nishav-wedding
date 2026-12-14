import { describe, expect, it } from 'vitest';
import { DEFAULT_INVITATION } from './defaults';
import { mergeInvitation } from './merge';

describe('mergeInvitation (backward compatible reader)', () => {
  it('returns the defaults for empty or junk input', () => {
    for (const raw of [undefined, null, 5, 'x', [], {}]) {
      const m = mergeInvitation(raw);
      expect(m.groomNe).toBe(DEFAULT_INVITATION.groomNe);
      expect(Array.isArray(m.events)).toBe(true);
      expect(m.fonts.body).toBe(DEFAULT_INVITATION.fonts.body);
    }
  });
  it('keeps stored values and ignores unknown extra fields', () => {
    const m = mergeInvitation({ groomNe: 'निशाव', futureField: { a: 1 }, contactPhone: '+81 90' });
    expect(m.groomNe).toBe('निशाव');
    expect(m.contactPhone).toBe('+81 90');
    expect((m as unknown as Record<string, unknown>).futureField).toBeUndefined();
  });
  it('rejects wrong types', () => {
    const m = mergeInvitation({ groomNe: 42, events: 'no', photos: 'bad' });
    expect(m.groomNe).toBe(DEFAULT_INVITATION.groomNe);
    expect(m.photos).toEqual({ couple: '', groom: '', bride: '' });
  });
  it('fills missing event fields and keeps ids', () => {
    const m = mergeInvitation({ events: [{ id: 'e1', venueNe: 'हल' }] });
    expect(m.events[0].id).toBe('e1');
    expect(m.events[0].venueNe).toBe('हल');
    expect(m.events[0].mapUrl).toBe('');
    expect(m.events[0].bsYear).toBe(0);
  });
  it('falls back the countdown event to the first event when the id is unknown', () => {
    const m = mergeInvitation({ events: [{ id: 'a' }, { id: 'b' }], countdownEventId: 'zzz' });
    expect(m.countdownEventId).toBe('a');
    expect(mergeInvitation({ events: [{ id: 'a' }, { id: 'b' }], countdownEventId: 'b' }).countdownEventId).toBe('b');
  });
  it('does not mutate DEFAULT_INVITATION', () => {
    const before = JSON.stringify(DEFAULT_INVITATION);
    mergeInvitation({ groomNe: 'x', events: [{ id: 'q' }] });
    expect(JSON.stringify(DEFAULT_INVITATION)).toBe(before);
  });
});

describe('traditionalInvitation (new field, backward compatible)', () => {
  it('old document without it gets a complete empty value', () => {
    const m = mergeInvitation({ groomNe: 'क' });
    expect(m.traditionalInvitation.groom.fatherStatus).toBe('alive');
    expect(m.traditionalInvitation.design.preset).toBe('red-gold');
    expect(m.groomNe).toBe('क');
  });
  it('wrong types are ignored, valid values kept, sizes clamped', () => {
    const m = mergeInvitation({ traditionalInvitation: { groom: { name: 'ख', fatherStatus: 'late' }, bride: 5, design: { preset: 'royal-maroon', titleSize: 99, bgColor: 'red' } } });
    expect(m.traditionalInvitation.groom).toMatchObject({ name: 'ख', fatherStatus: 'late' });
    expect(m.traditionalInvitation.bride.name).toBe('');
    expect(m.traditionalInvitation.design).toMatchObject({ preset: 'royal-maroon', titleSize: 1.4, bgColor: '' });
  });
});

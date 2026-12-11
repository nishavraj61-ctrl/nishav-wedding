import { describe, expect, it } from 'vitest';
import type { Guest } from '../types/guest';
import { buildSalutation, normaliseName, normalisePhone, parseGuestLines } from './guestParse';

const opts = { prefix: 'श्रीमान्', defaultGroup: 'साथीभाइ' };
const guest = (nameNe: string, phone = ''): Guest => ({ id: 'g', token: 't', nameNe, nameEn: '', salutationNe: '', salutationEn: '', group: '', phone, maxAttendees: 1, createdFrom: 'invite-admin', createdAt: 0 });

describe('normaliseName / normalisePhone', () => {
  it('ignores honorifics, spaces and punctuation', () => {
    expect(normaliseName('श्री निशा गिरी ज्यू')).toBe(normaliseName('निशा गिरी'));
    expect(normaliseName('Mr. John  Doe')).toBe('johndoe');
  });
  it('keeps digits only in phones', () => {
    expect(normalisePhone('+81 (90) 1234-5678')).toBe('819012345678');
  });
});

describe('buildSalutation', () => {
  it('adds ज्यू once', () => {
    expect(buildSalutation('निशा गिरी', 'श्रीमान्')).toBe('श्रीमान् निशा गिरीज्यू');
    expect(buildSalutation('निशा गिरी ज्यू', 'श्रीमान्')).toBe('श्रीमान् निशा गिरी ज्यू');
    expect(buildSalutation('  ', 'श्रीमान्')).toBe('');
  });
});

describe('parseGuestLines', () => {
  it('parses name | group | phone | count and skips blank lines', () => {
    const rows = parseGuestLines('राम | परिवार | 090-111 | 4\n\nसीता', opts, []);
    expect(rows).toHaveLength(2);
    expect(rows[0].draft).toMatchObject({ nameNe: 'राम', group: 'परिवार', phone: '090-111', maxAttendees: 4 });
    expect(rows[1].draft).toMatchObject({ nameNe: 'सीता', group: 'साथीभाइ', maxAttendees: 1 });
    expect(rows[1].line).toBe(3);
  });
  it('accepts commas and Latin names', () => {
    const r = parseGuestLines('John Doe, Friends', opts, [])[0];
    expect(r.draft.nameEn).toBe('John Doe');
    expect(r.draft.nameNe).toBe('');
    expect(r.draft.group).toBe('Friends');
  });
  it('limits the count to 1..50', () => {
    expect(parseGuestLines('a | g | | 0', opts, [])[0].draft.maxAttendees).toBe(1);
    expect(parseGuestLines('a | g | | 99', opts, [])[0].draft.maxAttendees).toBe(1);
    expect(parseGuestLines('a | g | | 50', opts, [])[0].draft.maxAttendees).toBe(50);
  });
  it('flags duplicates against existing guests by name or phone and inside the paste', () => {
    const ex = [guest('राम', '0901112222')];
    const rows = parseGuestLines('श्री राम\nनयाँ | g | 090-111-2222\nहरि\nहरि', opts, ex);
    expect(rows[0].duplicateOf).toBe('राम');
    expect(rows[1].duplicateOf).toBe('राम');
    expect(rows[2].duplicateOf).toBe('');
    expect(rows[3].duplicateOf).toBe('हरि');
  });
});

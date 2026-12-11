import { describe, expect, it } from 'vitest';
import { DEFAULT_INVITATION } from '@invite/lib/defaults';
import { prepareForSave } from '@invite/lib/adminSave';
import { emptyEvent } from '@invite/lib/merge';
import { changeLines, fillUpdate, importantChanges, mergeChanges, UPDATE_TEMPLATES } from './infoChange';

const base = () => {
  const d = structuredClone(DEFAULT_INVITATION);
  const e = emptyEvent();
  Object.assign(e, { id: 'rec', titleNe: 'रिसेप्सन', titleEn: 'Reception', bsYear: 2084, bsMonth: 1, bsDay: 27, ceremonyTime: '11:00', venueNe: 'पुरानो हल', venueEn: 'Old Hall' });
  d.events = [e];
  return prepareForSave(d).data;
};

describe('important changes', () => {
  it('detects a changed reception venue and nothing else', () => {
    const a = base();
    const b = structuredClone(a);
    b.events[0].venueNe = 'नयाँ हल';
    b.events[0].venueEn = 'New Hall';
    const c = importantChanges(a, b);
    expect(c).toHaveLength(1);
    expect(c[0].fields).toEqual(['venue']);
  });
  it('ignores unrelated edits (names, messages)', () => {
    const a = base();
    const b = structuredClone(a);
    b.messageNe = 'नयाँ सन्देश';
    expect(importantChanges(a, b)).toHaveLength(0);
  });
  it('detects date, added and removed events and merges open changes', () => {
    const a = base();
    const b = structuredClone(a);
    b.events[0].bsDay = 28;
    const e2 = emptyEvent();
    e2.titleEn = 'Mehendi';
    b.events.push(e2);
    const c = importantChanges(a, prepareForSave(b).data);
    expect(c.map((x) => x.kind).sort()).toEqual(['added', 'changed']);
    const gone = importantChanges(a, { ...a, events: [] });
    expect(gone[0].kind).toBe('removed');
    const m = mergeChanges([{ eventId: 'rec', title: 'x', kind: 'changed', fields: ['venue'] }], [{ eventId: 'rec', title: 'x', kind: 'changed', fields: ['time'] }]);
    expect(m[0].fields.sort()).toEqual(['time', 'venue']);
  });
});

describe('update message', () => {
  it('uses the new venue and keeps the guest greeting and own link', () => {
    const a = base();
    const b = structuredClone(a);
    b.events[0].venueNe = 'नयाँ हल';
    b.events[0].venueEn = 'New Hall';
    const ch = importantChanges(a, b);
    const ne = fillUpdate(UPDATE_TEMPLATES.ne, { salutation: 'श्री रामबहादुर खड्काज्यू', link: 'https://x/invite/TOK', changes: changeLines('ne', ch, b) });
    expect(ne).toContain('आदरणीय श्री रामबहादुर खड्काज्यू,');
    expect(ne).toContain('नयाँ हल');
    expect(ne).toContain('https://x/invite/TOK');
    const en = fillUpdate(UPDATE_TEMPLATES.en, { salutation: 'Mr Ram', link: 'L', changes: changeLines('en', ch, b) });
    expect(en).toContain('New Hall');
    expect(en).toContain('Reception');
  });
});

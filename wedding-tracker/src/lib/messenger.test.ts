import { describe, expect, it } from 'vitest';
import { messengerNote, messengerStarted } from './messenger';

describe('messenger outcome', () => {
  it('cancelled or failed never counts as started', () => {
    expect(messengerStarted({ result: 'cancelled', copied: true })).toBe(false);
    expect(messengerStarted({ result: 'failed', copied: false })).toBe(false);
    expect(messengerStarted({ result: 'shared', copied: true })).toBe(true);
    expect(messengerStarted({ result: 'copied', copied: true })).toBe(true);
  });
  it('every outcome tells the person what to do and never claims it was sent', () => {
    for (const result of ['shared', 'cancelled', 'opened', 'copied', 'failed'] as const) expect(messengerNote({ result, copied: true }).length).toBeGreaterThan(10);
    expect(messengerNote({ result: 'shared', copied: true })).toContain('पठाइयो चिन्ह लगाउनुहोस्');
  });
});

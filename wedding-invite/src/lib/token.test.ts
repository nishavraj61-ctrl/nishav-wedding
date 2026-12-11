import { describe, expect, it } from 'vitest';
import { newGuestId, newToken } from './token';

describe('newToken', () => {
  it('is 16 characters from the safe alphabet (no 0 O 1 l I)', () => {
    for (let i = 0; i < 200; i++) {
      const t = newToken();
      expect(t).toHaveLength(16);
      expect(t).toMatch(/^[ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789]+$/);
    }
  });
  it('does not repeat in 5000 draws', () => {
    const s = new Set(Array.from({ length: 5000 }, () => newToken()));
    expect(s.size).toBe(5000);
  });
  it('honours a custom length', () => {
    expect(newToken(24)).toHaveLength(24);
  });
});

describe('newGuestId', () => {
  it('is a unique uuid', () => {
    const a = newGuestId();
    expect(a).toMatch(/^[0-9a-f-]{36}$/);
    expect(newGuestId()).not.toBe(a);
  });
});

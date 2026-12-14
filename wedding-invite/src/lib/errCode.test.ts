import { describe, expect, it } from 'vitest';
import { errCode, withCode } from './errCode';

describe('errCode', () => {
  it('reads firebase codes', () => {
    expect(errCode({ code: 'permission-denied' })).toBe('permission-denied');
    expect(errCode({ code: 'storage/unauthorized' })).toBe('storage/unauthorized');
  });
  it('ignores everything else', () => {
    expect(errCode(new Error('x'))).toBe('');
    expect(errCode(null)).toBe('');
    expect(errCode({ code: 'a b <script>' })).toBe('');
  });
  it('appends the code', () => {
    expect(withCode('Could not send.', { code: 'permission-denied' })).toBe('Could not send. [permission-denied]');
    expect(withCode('Could not send.', new Error('x'))).toBe('Could not send.');
  });
});

import { describe, expect, it } from 'vitest';
import { messengerDeepLink } from './messenger';

describe('messengerDeepLink', () => {
  it('carries the guest link, encoded, in the official share format', () => {
    const link = 'https://nishav-wedding.web.app/invite/RamKhadkaAAAAAAA';
    const u = messengerDeepLink(link);
    expect(u.startsWith('fb-messenger://share/?link=')).toBe(true);
    expect(decodeURIComponent(u.split('link=')[1])).toBe(link);
  });
  it('keeps query strings intact', () => {
    const link = 'https://x.app/invite/T?lang=ne&a=b';
    expect(decodeURIComponent(messengerDeepLink(link).split('link=')[1])).toBe(link);
  });
});

import { describe, expect, it } from 'vitest';
import { carryOver, checkLink, DEFAULT_TEMPLATES, fillTemplate, whatsappNumber, whatsappUrl } from './inviteMsg';

const v = { salutation: 'श्री रामबहादुर खड्काज्यू', name: 'रामबहादुर खड्का', link: 'https://x.web.app/invite/AbCdEfGh23456789' };

describe('invitation message', () => {
  it('fills greeting and personal link', () => {
    const m = fillTemplate(DEFAULT_TEMPLATES.ne, v);
    expect(m).toContain('आदरणीय श्री रामबहादुर खड्काज्यू,');
    expect(m).toContain(v.link);
    expect(m).not.toContain('{');
  });
  it('keeps custom edits when the guest changes', () => {
    const edited = fillTemplate(DEFAULT_TEMPLATES.ne, v) + '\nतपाईंलाई भेट्न आतुर छौँ।';
    const to = { salutation: 'श्रीमती सीताज्यू', name: 'सीता', link: 'https://x.web.app/invite/ZZZZZZZZZZ' };
    const out = carryOver(edited, v, to);
    expect(out).toContain('श्रीमती सीताज्यू');
    expect(out).toContain('ZZZZZZZZZZ');
    expect(out).toContain('तपाईंलाई भेट्न आतुर छौँ।');
    expect(out).not.toContain('AbCdEf');
  });
  it('warns when the link is changed or removed', () => {
    expect(checkLink(`hi ${v.link}`, v.link)).toBe('ok');
    expect(checkLink('hi https://other.com/x', v.link)).toBe('different');
    expect(checkLink('hi', v.link)).toBe('missing');
  });
});

describe('whatsapp', () => {
  it('normalises numbers', () => {
    expect(whatsappNumber('+81 90-1234-5678', '977')).toBe('819012345678');
    expect(whatsappNumber('9841234567', '977')).toBe('9779841234567');
    expect(whatsappNumber('09012345678', '81')).toBe('819012345678');
    expect(whatsappNumber('0081 90 1234 5678', '977')).toBe('819012345678');
    expect(whatsappNumber('123', '977')).toBe('');
    expect(whatsappNumber('', '977')).toBe('');
  });
  it('builds a wa.me url with the encoded text, no automatic send', () => {
    const u = whatsappUrl('9841234567', 'नमस्ते\nlink', '977');
    expect(u.startsWith('https://wa.me/9779841234567?text=')).toBe(true);
    expect(decodeURIComponent(u.split('text=')[1])).toBe('नमस्ते\nlink');
    expect(whatsappUrl('', 'x', '977')).toBe('https://wa.me/?text=x');
  });
});

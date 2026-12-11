import type { Lang } from './i18n';

/** Placeholders: {salutation} (as printed on the card), {name}, {link}. The text is only a starting point: the admin edits freely. */
export const DEFAULT_TEMPLATES: Record<Lang, string> = {
  ne: 'आदरणीय {salutation},\n\nहाम्रो शुभविवाहमा यहाँलाई सपरिवार हार्दिक निमन्त्रणा गर्दछौँ।\n\nकृपया तलको लिंकमार्फत हाम्रो निमन्त्रणा स्वीकार गर्नुहोला।\n\n{link}',
  en: 'Dear {salutation},\n\nWe warmly invite you and your family to our wedding.\n\nPlease open the link below to see your invitation and let us know if you can join us.\n\n{link}',
};

export interface MsgVars { salutation: string; name: string; link: string }

export function fillTemplate(template: string, v: MsgVars): string {
  return template.split('{salutation}').join(v.salutation).split('{name}').join(v.name).split('{link}').join(v.link);
}

/**
 * The guest/link changed after the admin already edited the text: swap the old greeting and link for
 * the new ones inside the edited text, so custom wording is never thrown away.
 */
export function carryOver(text: string, from: MsgVars, to: MsgVars): string {
  let out = text;
  if (from.link && from.link !== to.link) out = out.split(from.link).join(to.link);
  if (from.salutation && from.salutation !== to.salutation) out = out.split(from.salutation).join(to.salutation);
  if (from.name && from.name !== to.name && from.name !== from.salutation) out = out.split(from.name).join(to.name);
  return out;
}

export type LinkCheck = 'ok' | 'missing' | 'different';
/** Does the message contain the guest's official personal link, and no other invitation link? */
export function checkLink(text: string, officialLink: string): LinkCheck {
  if (!officialLink) return 'missing';
  if (text.includes(officialLink)) return 'ok';
  return /https?:\/\/\S+/.test(text) ? 'different' : 'missing';
}

/** Digits for wa.me. Numbers with + or 00 are used as given; a leading 0 gets the default country code. */
export function whatsappNumber(phone: string, defaultCode: string): string {
  const raw = phone.trim();
  const digits = raw.replace(/\D/g, '');
  const cc = defaultCode.replace(/\D/g, '');
  if (!digits) return '';
  if (raw.startsWith('+')) return digits.length >= 8 ? digits : '';
  if (digits.startsWith('00')) return digits.length >= 10 ? digits.slice(2) : '';
  if (digits.startsWith('0')) return cc && digits.length >= 9 ? cc + digits.slice(1) : '';
  if (cc === '977' && digits.length === 10) return cc + digits;
  return digits.length >= 11 ? digits : '';
}

/** Opens the chat with the number and the text filled in. Without a usable number WhatsApp asks whom to send to. Nothing is sent automatically. */
export function whatsappUrl(phone: string, text: string, defaultCode: string): string {
  const n = whatsappNumber(phone, defaultCode);
  return `https://wa.me/${n}?text=${encodeURIComponent(text)}`;
}

/** Link for a phone call (tel:). */
export const telUrl = (phone: string): string => `tel:${phone.replace(/[^\d+]/g, '')}`;

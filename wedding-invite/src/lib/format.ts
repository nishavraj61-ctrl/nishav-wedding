import type { Lang } from './lang';

const DIGITS = ['०', '१', '२', '३', '४', '५', '६', '७', '८', '९'];

export const toDevanagari = (v: string | number): string => String(v).replace(/\d/g, (d) => DIGITS[Number(d)]);

/** "09:15" -> "बिहान ९:१५ बजे" (ne) or "9:15 AM" (en). Empty string if invalid. */
export function formatTime(hhmm: string, lang: Lang): string {
  const m = /^(\d{2}):(\d{2})$/.exec(hhmm);
  if (!m) return '';
  const h = Number(m[1]);
  const min = m[2];
  const h12 = h % 12 === 0 ? 12 : h % 12;
  if (lang === 'en') return `${h12}:${min} ${h < 12 ? 'AM' : 'PM'}`;
  const period = h >= 4 && h < 12 ? 'बिहान' : h >= 12 && h < 16 ? 'दिउँसो' : h >= 16 && h < 19 ? 'साँझ' : 'राति';
  return `${period} ${toDevanagari(`${h12}:${min}`)} बजे`;
}

const WEEKDAYS_NE = ['आइतबार', 'सोमबार', 'मंगलबार', 'बुधबार', 'बिहीबार', 'शुक्रबार', 'शनिबार'];
const MONTHS_NE = ['जनवरी', 'फेब्रुअरी', 'मार्च', 'अप्रिल', 'मे', 'जुन', 'जुलाई', 'अगस्ट', 'सेप्टेम्बर', 'अक्टोबर', 'नोभेम्बर', 'डिसेम्बर'];
const WEEKDAYS_EN = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS_EN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** "2027-05-09" -> "आइतबार, ९ मे २०२७" (ne) or "Sunday, 9 May 2027" (en). Empty string if invalid. */
export function formatAdDate(adDate: string, lang: Lang): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(adDate);
  if (!m) return '';
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  const dt = new Date(Date.UTC(y, mo - 1, d));
  if (Number.isNaN(dt.getTime()) || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return '';
  const wd = dt.getUTCDay();
  return lang === 'ne'
    ? `${WEEKDAYS_NE[wd]}, ${toDevanagari(d)} ${MONTHS_NE[mo - 1]} ${toDevanagari(y)}`
    : `${WEEKDAYS_EN[wd]}, ${d} ${MONTHS_EN[mo - 1]} ${y}`;
}

/** Only allow normal web links (blocks javascript: and similar). */
export function safeUrl(url: string): string {
  try {
    const u = new URL(url.trim());
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.toString() : '';
  } catch {
    return '';
  }
}

/** First visible character of a name (handles Devanagari letter + matra). */
export function firstGrapheme(text: string): string {
  const s = text.trim();
  if (!s) return '';
  try {
    const seg = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
    for (const part of seg.segment(s)) return part.segment;
  } catch {
    /* older browsers */
  }
  return Array.from(s)[0] ?? '';
}

/** Small label style: spaced capitals for English, normal spacing for Devanagari (keeps conjuncts intact). */
export function labelCls(text: string): string {
  return /[ऀ-ॿ]/.test(text) ? 'font-body tracking-[0.08em]' : 'font-latin uppercase tracking-[0.3em]';
}

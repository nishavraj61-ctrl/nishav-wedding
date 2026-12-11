import NepaliDate from 'nepali-date-converter';

export const BS_MONTHS_NE = ['वैशाख', 'जेठ', 'असार', 'श्रावण', 'भदौ', 'आश्विन', 'कार्तिक', 'मंसिर', 'पौष', 'माघ', 'फाल्गुन', 'चैत्र'];
export const BS_MONTHS_EN = ['Baisakh', 'Jestha', 'Ashadh', 'Shrawan', 'Bhadra', 'Ashwin', 'Kartik', 'Mangsir', 'Poush', 'Magh', 'Falgun', 'Chaitra'];

export const BS_YEARS: number[] = Array.from({ length: 12 }, (_, i) => 2083 + i);

const pad = (n: number) => String(n).padStart(2, '0');

function localIso(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Nepali (BS) date -> English (AD) date as YYYY-MM-DD, or '' if the date is not valid. */
export function bsToAd(year: number, month: number, day: number): string {
  if (!year || !month || !day) return '';
  try {
    const d = new NepaliDate(year, month - 1, day).toJsDate();
    return Number.isNaN(d.getTime()) ? '' : localIso(d);
  } catch {
    return '';
  }
}

/** How many days a Nepali month has (29-32). Falls back to 30 if the year is outside the calendar data. */
export function daysInBsMonth(year: number, month: number): number {
  try {
    const start = new NepaliDate(year, month - 1, 1).toJsDate();
    const nextY = month === 12 ? year + 1 : year;
    const nextM = month === 12 ? 1 : month + 1;
    const end = new NepaliDate(nextY, nextM - 1, 1).toJsDate();
    const n = Math.round((end.getTime() - start.getTime()) / 86_400_000);
    return n >= 28 && n <= 32 ? n : 30;
  } catch {
    return 30;
  }
}

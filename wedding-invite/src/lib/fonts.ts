export interface FontOption {
  id: string;
  label: string;
  family: string; // CSS font-family name
  googleSpec: string; // part after "family=" in the Google Fonts URL
}

/** Devanagari-capable Google Fonts the admin can choose from. */
export const FONT_OPTIONS: FontOption[] = [
  { id: 'tiro', label: 'Tiro Devanagari — सुन्दर र शास्त्रीय', family: 'Tiro Devanagari Hindi', googleSpec: 'Tiro+Devanagari+Hindi:ital@0;1' },
  { id: 'noto-serif', label: 'Noto Serif Devanagari — शान्त serif', family: 'Noto Serif Devanagari', googleSpec: 'Noto+Serif+Devanagari:wght@400;500;600;700' },
  { id: 'yatra', label: 'Yatra One — परम्परागत मोटो', family: 'Yatra One', googleSpec: 'Yatra+One' },
  { id: 'rozha', label: 'Rozha One — शाही display', family: 'Rozha One', googleSpec: 'Rozha+One' },
  { id: 'eczar', label: 'Eczar — बलियो serif', family: 'Eczar', googleSpec: 'Eczar:wght@400;500;600;700' },
  { id: 'laila', label: 'Laila — नरम र सुन्दर', family: 'Laila', googleSpec: 'Laila:wght@400;500;600;700' },
  { id: 'kalam', label: 'Kalam — हातले लेखेजस्तो', family: 'Kalam', googleSpec: 'Kalam:wght@400;700' },
  { id: 'mukta', label: 'Mukta — सफा sans', family: 'Mukta', googleSpec: 'Mukta:wght@400;500;600;700' },
  { id: 'hind', label: 'Hind — सफा sans', family: 'Hind', googleSpec: 'Hind:wght@400;500;600;700' },
];

const LATIN = 'Cormorant+Garamond:ital,wght@0,400;0,500;0,600;1,400';

export function resolveFont(id: string): FontOption {
  return FONT_OPTIONS.find((f) => f.id === id) ?? FONT_OPTIONS[0];
}

/** Loads only the fonts that are selected (keeps the page fast on mobile). */
export function loadFonts(ids: string[]): void {
  const unique = Array.from(new Set(ids.map((id) => resolveFont(id).googleSpec)));
  const params = [...unique, LATIN].map((s) => `family=${s}`).join('&');
  const href = `https://fonts.googleapis.com/css2?${params}&display=swap`;
  let link = document.getElementById('dynamic-fonts') as HTMLLinkElement | null;
  if (!link) {
    link = document.createElement('link');
    link.id = 'dynamic-fonts';
    link.rel = 'stylesheet';
    document.head.appendChild(link);
  }
  if (link.href !== href) link.href = href;
}

/** CSS variables applied on the page wrapper. */
export function fontVars(fonts: { name: string; heading: string; body: string }): Record<string, string> {
  const q = (f: FontOption) => `"${f.family}", "Cormorant Garamond", serif`;
  return {
    '--font-name': q(resolveFont(fonts.name)),
    '--font-heading': q(resolveFont(fonts.heading)),
    '--font-body': `"${resolveFont(fonts.body).family}", "Cormorant Garamond", system-ui, sans-serif`,
  };
}

/**
 * Original ornament artwork built as SVG strings (marigold garland, gold valance,
 * brocade and Dhaka-pattern borders). Turned into CSS background images so they
 * tile across any screen width without adding thousands of DOM nodes.
 */

export const svgUrl = (svg: string): string => `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;

const TONES: [string, string, string][] = [
  ['#e8741a', '#f59a1f', '#fcd34d'],
  ['#f2a413', '#f8c21f', '#fff1a8'],
  ['#d9580f', '#ee7d1b', '#fbc53a'],
];

const f1 = (n: number) => n.toFixed(1);

/** A marigold flower made of six petals, a body and a pale centre. */
export function flower(x: number, y: number, r: number, tone: number): string {
  const [a, b, c] = TONES[Math.abs(tone) % TONES.length];
  let s = '';
  for (let k = 0; k < 6; k++) {
    const ang = ((k * 60 + tone * 13) * Math.PI) / 180;
    s += `<circle cx='${f1(x + Math.cos(ang) * r * 0.62)}' cy='${f1(y + Math.sin(ang) * r * 0.62)}' r='${f1(r * 0.5)}' fill='${a}'/>`;
  }
  s += `<circle cx='${f1(x)}' cy='${f1(y)}' r='${f1(r * 0.58)}' fill='${b}'/>`;
  s += `<circle cx='${f1(x)}' cy='${f1(y)}' r='${f1(r * 0.22)}' fill='${c}'/>`;
  return s;
}

function leaf(x: number, y: number, angle: number, len: number, fill: string): string {
  return `<ellipse cx='${f1(x)}' cy='${f1(y)}' rx='${len}' ry='${f1(len * 0.36)}' transform='rotate(${f1(angle)} ${f1(x)} ${f1(y)})' fill='${fill}'/>`;
}

/** One repeating swag of marigold garland with a hanging strand and gold tassel. */
function garlandUnit(): string {
  const p0: [number, number] = [0, 6];
  const c: [number, number] = [65, 112];
  const p1: [number, number] = [130, 6];
  const pt = (t: number): [number, number] => {
    const u = 1 - t;
    return [u * u * p0[0] + 2 * u * t * c[0] + t * t * p1[0], u * u * p0[1] + 2 * u * t * c[1] + t * t * p1[1]];
  };
  const tangent = (t: number): number => {
    const u = 1 - t;
    const dx = 2 * u * (c[0] - p0[0]) + 2 * t * (p1[0] - c[0]);
    const dy = 2 * u * (c[1] - p0[1]) + 2 * t * (p1[1] - c[1]);
    return (Math.atan2(dy, dx) * 180) / Math.PI;
  };

  let body = `<path d='M0 6 Q65 112 130 6' fill='none' stroke='#5a3a12' stroke-width='1'/>`;
  const n = 13;
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    const [x, y] = pt(t);
    const a = tangent(t);
    body += leaf(x, y - 1, a - 35, 9, '#2f6b2f') + leaf(x, y + 1, a + 35, 9, '#3f8a3a');
  }
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    const [x, y] = pt(t);
    body += flower(x, y, 7.2 + (i % 3) * 0.5, i);
  }
  const [sx, sy] = pt(0.5);
  body += `<line x1='${f1(sx)}' y1='${f1(sy)}' x2='${f1(sx)}' y2='136' stroke='#5a3a12' stroke-width='1'/>`;
  for (let k = 1; k <= 7; k++) body += flower(sx, sy + k * 10.5, 6, k + 1);
  body += `<circle cx='${f1(sx)}' cy='140' r='3.2' fill='#d9b65c'/>`;
  body += `<path d='M${f1(sx - 3)} 142 L${f1(sx - 4)} 149 M${f1(sx)} 143 L${f1(sx)} 150 M${f1(sx + 3)} 142 L${f1(sx + 4)} 149' stroke='#d9b65c' stroke-width='1'/>`;
  return `<svg xmlns='http://www.w3.org/2000/svg' width='130' height='152' viewBox='0 0 130 152'>${body}</svg>`;
}

/** One repeating scallop of a crimson velvet valance with gold trim and a tassel. */
function valanceUnit(): string {
  return (
    `<svg xmlns='http://www.w3.org/2000/svg' width='64' height='72' viewBox='0 0 64 72'>` +
    `<defs><linearGradient id='g' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='#f3dc92'/><stop offset='.5' stop-color='#c29a3e'/><stop offset='1' stop-color='#8a6a1f'/></linearGradient>` +
    `<linearGradient id='r' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='#a01a2f'/><stop offset='1' stop-color='#5a0f1e'/></linearGradient></defs>` +
    `<path d='M0 10 H64 V32 C64 50 48 58 32 58 C16 58 0 50 0 32 Z' fill='url(#r)' stroke='url(#g)' stroke-width='2'/>` +
    `<rect x='0' y='0' width='64' height='12' fill='url(#g)'/>` +
    `<path d='M0 4 H64 M0 8 H64' stroke='#8a6a1f' stroke-width='.6'/>` +
    `<path d='M32 22 L38 30 L32 38 L26 30 Z' fill='none' stroke='#ecd48a' stroke-width='1.2'/><circle cx='32' cy='30' r='2' fill='#ecd48a'/>` +
    `<circle cx='32' cy='62' r='3.4' fill='url(#g)'/><path d='M29 64 L28 71 M32 65 L32 72 M35 64 L36 71' stroke='#d9b65c' stroke-width='1'/>` +
    `</svg>`
  );
}

/** Gold-on-crimson brocade strip used on curtain edges. */
const BROCADE =
  `<svg xmlns='http://www.w3.org/2000/svg' width='26' height='52' viewBox='0 0 26 52'>` +
  `<rect width='26' height='52' fill='#5a0f1e'/>` +
  `<path d='M13 4 L22 14 L13 24 L4 14 Z' fill='none' stroke='#d9b65c' stroke-width='1.4'/><circle cx='13' cy='14' r='2.4' fill='#d9b65c'/>` +
  `<path d='M13 30 L22 40 L13 50 L4 40 Z' fill='none' stroke='#d9b65c' stroke-width='1.4'/><circle cx='13' cy='40' r='2.4' fill='#d9b65c'/>` +
  `<path d='M0 0 V52 M26 0 V52' stroke='#d9b65c' stroke-width='1'/></svg>`;

/** Dhaka-textile inspired diamond border. */
const DHAKA =
  `<svg xmlns='http://www.w3.org/2000/svg' width='28' height='18' viewBox='0 0 28 18'>` +
  `<rect width='28' height='18' fill='#7f1626'/>` +
  `<rect width='28' height='1.5' fill='#d9b65c'/><rect y='16.5' width='28' height='1.5' fill='#d9b65c'/>` +
  `<path d='M0 9 L7 3 L14 9 L7 15Z' fill='#d9b65c'/><path d='M3.5 9 L7 6 L10.5 9 L7 12Z' fill='#7f1626'/>` +
  `<path d='M14 9 L21 3 L28 9 L21 15Z' fill='#fffaf0'/><path d='M17.5 9 L21 6 L24.5 9 L21 12Z' fill='#7f1626'/></svg>`;

export const GARLAND_URL = svgUrl(garlandUnit());
export const VALANCE_URL = svgUrl(valanceUnit());
export const BROCADE_URL = svgUrl(BROCADE);
export const DHAKA_URL = svgUrl(DHAKA);

/** Faint gold lattice used as a texture on the maroon hero (original geometric pattern). */
export const LATTICE_URL = svgUrl(
  `<svg xmlns='http://www.w3.org/2000/svg' width='56' height='56' viewBox='0 0 56 56'>` +
    `<g fill='none' stroke='#d9b65c' stroke-opacity='.17' stroke-width='1'>` +
    `<path d='M28 0 L56 28 L28 56 L0 28Z'/><circle cx='28' cy='28' r='9'/>` +
    `<path d='M0 0 L8 8 M56 0 L48 8 M0 56 L8 48 M56 56 L48 48'/></g></svg>`,
);

import { formatAdDate, formatTime } from './format';
import { resolveFont } from './fonts';
import type { Lang } from './lang';
import type { InvitationData } from '../types/invitation';

const W = 1080;
const H = 2040;

export interface CardHelpers {
  lang: Lang;
  t: (ne: string, en: string) => string;
  nm: (ne: string, en: string) => string;
  num: (s: string) => string;
  /** Where the QR code leads. Defaults to this site's permanent memories page. */
  memoriesUrl?: string;
}

/** Rasterises the still bride & groom artwork (same SVG as the website) so it can be drawn on the canvas. */
export async function loadCouple(): Promise<HTMLImageElement | null> {
  try {
    const [{ renderToStaticMarkup }, { createElement }, mod] = await Promise.all([
      import('react-dom/server'),
      import('react'),
      import('../components/public/couple/NepaliCouple'),
    ]);
    const html = renderToStaticMarkup(createElement(mod.default, { scene: 'hands', still: true }));
    let svg = html.slice(html.indexOf('<svg'), html.lastIndexOf('</svg>') + 6); // drop the wrapper div
    if (!svg.includes('xmlns=')) svg = svg.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
    svg = svg.replace('<svg', '<svg width="640" height="660"');
    const img = new Image();
    const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
    try {
      await new Promise<void>((res, rej) => {
        img.onload = () => res();
        img.onerror = () => rej(new Error('couple-img'));
        img.src = url;
      });
    } finally {
      URL.revokeObjectURL(url);
    }
    return img;
  } catch (err) {
    console.error(err);
    return null; // the card is still useful without the artwork
  }
}

/** Draws a QR code (real, scannable) on an ivory plate with a wide quiet zone. Returns the plate size. */
async function drawQr(ctx: Ctx, text: string, x0: number, centerY: number, target: number) {
  const QR = await import('qrcode');
  const qr = QR.create(text, { errorCorrectionLevel: 'M' });
  const n = qr.modules.size;
  const cell = Math.max(4, Math.floor(target / n)); // whole pixels per module: crisp, no seams
  const size = cell * n;
  const pad = cell * 5; // quiet zone (spec asks for 4 modules)
  const plate = size + pad * 2;
  const top = centerY - plate / 2;
  ctx.fillStyle = '#fffaf0';
  ctx.beginPath();
  if (typeof ctx.roundRect === 'function') ctx.roundRect(x0, top, plate, plate, 20);
  else ctx.rect(x0, top, plate, plate);
  ctx.fill();
  ctx.strokeStyle = '#d4a93f';
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.fillStyle = '#2b0806';
  for (let r = 0; r < n; r++)
    for (let c = 0; c < n; c++) if (qr.modules.get(r, c)) ctx.fillRect(x0 + pad + c * cell, top + pad + r * cell, cell, cell);
  return plate;
}

type Ctx = CanvasRenderingContext2D;

function goldGradient(ctx: Ctx, y0: number, y1: number): CanvasGradient {
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  g.addColorStop(0, '#f6e3a1');
  g.addColorStop(0.5, '#d4a93f');
  g.addColorStop(1, '#a8812d');
  return g;
}

/** Splits text into at most maxLines lines that fit maxWidth; shrinks the font until it fits. */
function fitLines(ctx: Ctx, text: string, family: string, weight: string, start: number, min: number, maxWidth: number, maxLines: number): { size: number; lines: string[] } {
  for (let size = start; size >= min; size -= 2) {
    ctx.font = `${weight} ${size}px ${family}`;
    const words = text.split(/\s+/).filter(Boolean);
    const lines: string[] = [];
    let cur = '';
    for (const w of words) {
      const next = cur ? `${cur} ${w}` : w;
      if (ctx.measureText(next).width <= maxWidth || !cur) cur = next;
      else {
        lines.push(cur);
        cur = w;
      }
    }
    if (cur) lines.push(cur);
    if (lines.length <= maxLines && lines.every((l) => ctx.measureText(l).width <= maxWidth)) return { size, lines };
  }
  ctx.font = `${weight} ${min}px ${family}`;
  return { size: min, lines: [text] };
}

function drawText(ctx: Ctx, text: string, y: number, o: { family: string; weight?: string; size: number; min?: number; fill: string | CanvasGradient; maxWidth?: number; maxLines?: number; lineGap?: number }): number {
  if (!text.trim()) return y;
  const { size, lines } = fitLines(ctx, text, o.family, o.weight ?? '400', o.size, o.min ?? Math.round(o.size * 0.5), o.maxWidth ?? W - 260, o.maxLines ?? 1);
  ctx.fillStyle = o.fill;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  const lh = size * (o.lineGap ?? 1.3);
  lines.forEach((l, i) => ctx.fillText(l, W / 2, y + size + i * lh));
  return y + size + (lines.length - 1) * lh + size * 0.35;
}

function corner(ctx: Ctx, x: number, y: number, sx: number, sy: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(sx, sy);
  ctx.strokeStyle = '#d4a93f';
  ctx.fillStyle = '#d4a93f';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, 150);
  ctx.quadraticCurveTo(0, 0, 150, 0);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0, 100);
  ctx.quadraticCurveTo(0, 28, 28, 28);
  ctx.quadraticCurveTo(28, 0, 100, 0);
  ctx.stroke();
  for (const [cx, cy, r] of [[0, 0, 12], [60, 14, 6], [14, 60, 6], [100, 30, 4], [30, 100, 4]]) {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** Paints background, border, couple and all invitation text; returns where the text ends. */
function paintTop(ctx: Ctx, H: number, data: InvitationData, salutation: string, h: CardHelpers, f: { nameFam: string; headFam: string; bodyFam: string }, couple: HTMLImageElement | null): { y: number; target: string } {
  const { nameFam, headFam, bodyFam } = f;
  const bg = ctx.createRadialGradient(W / 2, 0, 50, W / 2, H * 0.4, H);
  bg.addColorStop(0, '#962016');
  bg.addColorStop(0.5, '#6b130e');
  bg.addColorStop(1, '#470a08');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  ctx.strokeStyle = '#d4a93f';
  ctx.lineWidth = 4;
  ctx.strokeRect(36, 36, W - 72, H - 72);
  ctx.lineWidth = 1.5;
  ctx.globalAlpha = 0.5;
  ctx.strokeRect(58, 58, W - 116, H - 116);
  ctx.globalAlpha = 1;
  corner(ctx, 46, 46, 1, 1);
  corner(ctx, W - 46, 46, -1, 1);
  corner(ctx, 46, H - 46, 1, -1);
  corner(ctx, W - 46, H - 46, -1, -1);

  // the couple (same artwork as the website), with a soft gold glow behind
  const glow = ctx.createRadialGradient(W / 2, 300, 20, W / 2, 300, 280);
  glow.addColorStop(0, 'rgba(240,210,122,0.35)');
  glow.addColorStop(1, 'rgba(240,210,122,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 60, W, 520);
  if (couple) ctx.drawImage(couple, W / 2 - 235, 76, 470, 485);
  else {
    ctx.fillStyle = '#f0d27a';
    ctx.font = `400 90px ${headFam}`;
    ctx.textAlign = 'center';
    ctx.fillText('ॐ', W / 2, 300);
  }

  let y = 584;
  y = drawText(ctx, data.greeting, y, { family: headFam, size: 36, fill: '#f0d27a' });
  y = drawText(ctx, h.t('हार्दिक निमन्त्रणा', 'Warm Invitation'), y + 6, { family: nameFam, size: 100, min: 56, fill: goldGradient(ctx, y, y + 120) });

  // divider
  y += 14;
  const line = ctx.createLinearGradient(W / 2 - 220, 0, W / 2 + 220, 0);
  line.addColorStop(0, 'rgba(212,169,63,0)');
  line.addColorStop(0.5, '#d4a93f');
  line.addColorStop(1, 'rgba(212,169,63,0)');
  ctx.fillStyle = line;
  ctx.fillRect(W / 2 - 220, y, 440, 3);
  ctx.beginPath();
  ctx.arc(W / 2, y + 1.5, 9, 0, Math.PI * 2);
  ctx.fillStyle = '#d4a93f';
  ctx.fill();
  y += 40;

  // guest name: auto-sized, up to 2 lines
  y = drawText(ctx, salutation, y, { family: nameFam, size: 78, min: 40, fill: '#fff6dc', maxLines: 2, maxWidth: W - 240, lineGap: 1.25 });
  y = drawText(ctx, h.t('लाई विवाह समारोहमा हार्दिक निमन्त्रणा', 'is warmly invited to the wedding of'), y + 14, { family: bodyFam, size: 36, min: 24, fill: '#f3e6c4', maxLines: 2, maxWidth: W - 260 });

  y = drawText(ctx, h.t(data.headingNe, data.headingEn), y + 24, { family: nameFam, size: 118, min: 64, fill: goldGradient(ctx, y + 24, y + 170) });
  y = drawText(ctx, h.nm(data.groomNe, data.groomEn), y + 12, { family: nameFam, size: 80, min: 44, fill: goldGradient(ctx, y + 12, y + 100) });
  y = drawText(ctx, '&', y, { family: bodyFam, size: 54, fill: '#fff6dc' });
  y = drawText(ctx, h.nm(data.brideNe, data.brideEn), y, { family: nameFam, size: 80, min: 44, fill: goldGradient(ctx, y, y + 100) });

  // date / venue
  const first = data.events[0];
  if (first) {
    y += 14;
    ctx.fillStyle = 'rgba(212,169,63,0.7)';
    ctx.fillRect(160, y, W - 320, 2);
    y += 22;
    const bs = h.num(h.t(first.bsDateNe, first.bsDateEn));
    const ad = formatAdDate(first.adDate, h.lang);
    const time = formatTime(first.ceremonyTime, h.lang);
    const venue = [h.t(first.venueNe, first.venueEn), h.t(first.addressNe, first.addressEn)].filter((x) => x.trim()).join(', ');
    y = drawText(ctx, [bs, ad].filter(Boolean).join(' · '), y, { family: bodyFam, size: 36, min: 24, fill: '#fff6dc', maxLines: 2 });
    y = drawText(ctx, time, y, { family: bodyFam, size: 34, min: 22, fill: '#f3e6c4' });
    y = drawText(ctx, venue, y + 6, { family: bodyFam, size: 34, min: 22, fill: '#f3e6c4', maxLines: 2 });
  }
  // personal message
  const msg = h.t('तपाईंको उपस्थितिले हाम्रो खुसी पूर्ण हुनेछ।', 'Your presence will make our day complete.');
  y = drawText(ctx, msg, y + 34, { family: nameFam, size: 44, min: 28, fill: '#f0d27a', maxLines: 2, maxWidth: W - 300 });

  const target = h.memoriesUrl ?? `${window.location.origin}/memories`;
  return { y, target };
}

const PANEL_H = 340; // Wedding Memories panel
const MARGIN = 120; // from the last element to the bottom border

/** Draws the personalised card and returns a PNG. Everything shown comes from the invitation data. */
export async function renderCardPng(data: InvitationData, salutation: string, h: CardHelpers, format: 'png' | 'jpg' = 'png'): Promise<Blob> {
  const nameFam = `"${resolveFont(data.fonts.name).family}", "Cormorant Garamond", serif`;
  const headFam = `"${resolveFont(data.fonts.heading).family}", "Cormorant Garamond", serif`;
  const bodyFam = `"${resolveFont(data.fonts.body).family}", system-ui, sans-serif`;
  try {
    await Promise.all([nameFam, headFam, bodyFam].map((f) => document.fonts.load(`40px ${f}`, 'अकखग ABC')));
  } catch {
    /* draw with fallback fonts */
  }
  const couple = await loadCouple();
  const contact = [data.contactName, data.contactPhone].filter(Boolean).join(' — ');
  const fams = { nameFam, headFam, bodyFam };

  const mk = (height: number) => {
    const c = document.createElement('canvas');
    c.width = W;
    c.height = height;
    const x = c.getContext('2d');
    if (!x) throw new Error('canvas-unavailable');
    return { c, x };
  };
  // pass 1: measure how tall the invitation text really is (it varies with names, venue, language)
  const probe = mk(4000);
  const m = paintTop(probe.x, 4000, data, salutation, h, fams, couple);
  // the Wedding Memories panel always gets its own band below the text, so nothing can overlap the QR code
  const panelTop = Math.max(m.y + 56, 1560);
  const contactH = contact ? 90 : 0;
  const height = Math.max(H, panelTop + PANEL_H + contactH + MARGIN);

  // pass 2: the real card at its final height
  const { c: canvas, x: ctx } = mk(height);
  paintTop(ctx, height, data, salutation, h, fams, couple);

  // dedicated Wedding Memories section
  const px = 110;
  const pw = W - px * 2;
  ctx.fillStyle = 'rgba(20,3,3,0.35)';
  ctx.beginPath();
  if (typeof ctx.roundRect === 'function') ctx.roundRect(px, panelTop, pw, PANEL_H, 28);
  else ctx.rect(px, panelTop, pw, PANEL_H);
  ctx.fill();
  ctx.strokeStyle = 'rgba(212,169,63,0.85)';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  try {
    const plate = await drawQr(ctx, m.target, px + 40, panelTop + PANEL_H / 2, 230);
    const tx = px + 40 + plate + 40;
    const tw = px + pw - 36 - tx;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    const block = [
      { text: h.t('हाम्रो विवाहका सम्झना', 'Our Wedding Memories'), fam: nameFam, w: '600', size: 42, min: 28, fill: '#fff6dc', lines: 2 },
      { text: h.t('फोटो र भिडियो हेर्न स्क्यान गर्नुहोस्', 'Scan to see photos & videos'), fam: bodyFam, w: '400', size: 30, min: 22, fill: '#f3e6c4', lines: 2 },
      { text: h.t('यो पेज सधैँ खुला रहनेछ', 'This page stays open forever'), fam: bodyFam, w: '400', size: 26, min: 20, fill: '#d9bd72', lines: 2 },
    ].map((b) => ({ b, f: fitLines(ctx, b.text, b.fam, b.w, b.size, b.min, tw, b.lines) }));
    const gap = 16;
    const total = block.reduce((acc, { f }) => acc + f.lines.length * f.size * 1.3, 0) + gap * (block.length - 1);
    let ty = panelTop + (PANEL_H - total) / 2;
    for (const { b, f } of block) {
      ctx.font = `${b.w} ${f.size}px ${b.fam}`;
      ctx.fillStyle = b.fill;
      f.lines.forEach((l, i) => ctx.fillText(l, tx, ty + f.size + i * f.size * 1.3 - f.size * 0.1));
      ty += f.lines.length * f.size * 1.3 + gap;
    }
  } catch (err) {
    console.error(err);
  }

  if (contact) drawText(ctx, contact, panelTop + PANEL_H + 26, { family: bodyFam, size: 30, min: 20, fill: '#d9bd72' });

  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('card-failed'))), format === 'jpg' ? 'image/jpeg' : 'image/png', 0.95));
}

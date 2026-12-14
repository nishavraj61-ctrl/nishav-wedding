import { loadFonts, resolveFont } from './fonts';
import { loadCouple } from './cardImage';
import { DEFAULT_BLESSING, PRESETS, eventLines, familySentence, num } from './traditional';
import type { InvitationData, TraditionalInvitation } from '../types/invitation';
import { prarthiLines, visibleCategories, type FamilyList } from './family';
import type { Side } from './side';

/** Fixed portrait page. Preview and downloads are the same bitmap, so they can never differ. */
export const CARD_W = 1200;
export const CARD_H = 1800;
const MIN_SCALE = 0.55;
/** Short texts are enlarged to fill the page; long ones are shrunk down to MIN_SCALE. */
const MAX_SCALE = 1.3;

type Ctx = CanvasRenderingContext2D;

export interface CardResult {
  blob: Blob;
  /** false when even the smallest allowed text size could not fit everything on the page. */
  fits: boolean;
  /** 1 = normal; smaller = text was shrunk to fit long names. */
  scale: number;
}

export interface TraditionalLayoutInput {
  trad: TraditionalInvitation;
  /** personalised guest line, e.g. "आदरणीय राम जी" — empty for none */
  guest: string;
  /** Only the viewing family's own part. The other family's names/contact never get here. */
  family: { side: Side | null; darshan: { title: string; names: string[] }[]; prarthi: string[]; prarthiContact: string };
}

function wrap(ctx: Ctx, text: string, maxWidth: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    const next = cur ? `${cur} ${w}` : w;
    if (!cur || ctx.measureText(next).width <= maxWidth) cur = next;
    else {
      lines.push(cur);
      cur = w;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

function setLetterSpacing(ctx: Ctx, px: number) {
  if ('letterSpacing' in ctx) (ctx as unknown as { letterSpacing: string }).letterSpacing = `${px}px`;
}

function corner(ctx: Ctx, x: number, y: number, sx: number, sy: number, color: string) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(sx, sy);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, 190);
  ctx.quadraticCurveTo(0, 0, 190, 0);
  ctx.stroke();
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 130);
  ctx.quadraticCurveTo(0, 0, 130, 0);
  ctx.stroke();
  for (const [cx, cy, r] of [[16, 16, 9], [58, 16, 5], [16, 58, 5], [100, 10, 3.5], [10, 100, 3.5]] as const) {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function diamond(ctx: Ctx, x: number, y: number, r: number, color: string) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.lineTo(x + r, y);
  ctx.lineTo(x, y + r);
  ctx.lineTo(x - r, y);
  ctx.closePath();
  ctx.fill();
}

function frame(ctx: Ctx, gold: string, ornaments: boolean) {
  ctx.strokeStyle = gold;
  ctx.lineWidth = 8;
  ctx.strokeRect(30, 30, CARD_W - 60, CARD_H - 60);
  ctx.lineWidth = 2;
  ctx.strokeRect(52, 52, CARD_W - 104, CARD_H - 104);
  if (!ornaments) return;
  corner(ctx, 30, 30, 1, 1, gold);
  corner(ctx, CARD_W - 30, 30, -1, 1, gold);
  corner(ctx, 30, CARD_H - 30, 1, -1, gold);
  corner(ctx, CARD_W - 30, CARD_H - 30, -1, -1, gold);
  for (const x of [CARD_W / 2]) {
    diamond(ctx, x, 41, 11, gold);
    diamond(ctx, x, CARD_H - 41, 11, gold);
  }
  diamond(ctx, 41, CARD_H / 2, 11, gold);
  diamond(ctx, CARD_W - 41, CARD_H / 2, 11, gold);
}

interface Palette {
  bg: string;
  border: string;
  text: string;
  gold: string;
}

/** The family's own parents line for the prarthi block (only that side's, never the other family's). */
export function parentsLine(t: TraditionalInvitation, side: Side | null): string {
  if (!side) return '';
  const s = side === 'groom' ? t.groom : t.bride;
  const f = s.fatherName.trim();
  const m = s.motherName.trim();
  const father = f ? (s.fatherStatus === 'late' ? `स्व. ${f}` : `श्री ${f}`) : '';
  const mother = m ? `श्रीमती ${m}` : '';
  const parents = father && mother ? `${father} तथा ${mother}` : father || mother;
  return parents ? `${parents} परिवार` : s.name.trim() ? `श्री ${s.name.trim()} परिवार` : '';
}

/**
 * Lays out (and, when `paint`, draws) the whole page at text scale k. Returns the y where the
 * content ends. A dry run is used to find the largest k that still fits.
 */
function layout(ctx: Ctx, input: TraditionalLayoutInput, pal: Palette, family: string, couple: HTMLImageElement | null, k: number, paint: boolean): number {
  const { trad, guest } = input;
  const d = trad.design;
  const ts = d.titleSize * k;
  const bs = d.bodySize * k;
  const sp = d.paragraphSpacing;
  const maxW = CARD_W - 280;
  let y = 130;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  setLetterSpacing(ctx, d.letterSpacing);

  const line = (text: string, size: number, color: string, gap = 0.45) => {
    ctx.font = `400 ${Math.round(size)}px ${family}`;
    ctx.fillStyle = color;
    const lines = wrap(ctx, text, maxW);
    const lh = size * 1.38;
    lines.forEach((l, i) => {
      if (paint) ctx.fillText(l, CARD_W / 2, y + size + i * lh);
    });
    y += size + (lines.length - 1) * lh + size * gap * sp;
  };

  if (d.showGanesh) {
    line('ॐ', 84 * ts, pal.gold, 0.2);
    line('॥ श्री गणेशाय नमः ॥', 40 * ts, pal.gold, 0.5);
  }
  for (const m of ['मङ्गलम् भगवान् विष्णुः।', 'मङ्गलम् गरुडध्वजः।', 'मङ्गलम् पुण्डरीकाक्षः।', 'मङ्गलाय तनो हरिः॥']) line(m, 28 * bs, pal.text, 0.12);
  y += 14 * sp * k;
  line('हार्दिक निमन्त्रणा', 80 * ts, pal.gold, 0.35);
  if (guest.trim()) line(guest.trim(), 38 * bs, pal.text, 0.5);
  if (d.showCouple && couple) {
    const h = 190 * k;
    const w = h * (couple.width / couple.height || 1);
    if (paint) ctx.drawImage(couple, (CARD_W - w) / 2, y, w, h);
    y += h + 16 * sp * k;
  }
  line(familySentence(trad), 34 * bs, pal.text, 0.6);
  line('शुभ-विवाह', 92 * ts, pal.gold, 0.3);

  // bottom band, like the printed card: कार्यक्रम (left) | दर्शनाभिलाषी (middle) | प्रार्थी (right)
  type Item = { text: string; size: number; color: string };
  const cols: Item[][] = [];
  const ev = eventLines(trad.details, d);
  if (ev.length) cols.push([{ text: 'विवाह कार्यक्रम', size: 34 * ts, color: pal.gold }, ...ev.map((e) => ({ text: e.label ? `${e.label}: ${e.value}` : e.value, size: 26 * bs, color: pal.text }))]);
  if (input.family.darshan.length) {
    const items: Item[] = [{ text: 'दर्शनाभिलाषी', size: 34 * ts, color: pal.gold }];
    for (const c of input.family.darshan) {
      if (c.title) items.push({ text: c.title, size: 22 * bs, color: pal.gold });
      items.push({ text: c.names.join(', '), size: 26 * bs, color: pal.text });
    }
    cols.push(items);
  }
  const pr = [...input.family.prarthi, ...(input.family.prarthiContact ? [input.family.prarthiContact] : [])];
  if (pr.length) cols.push([{ text: 'प्रार्थी', size: 34 * ts, color: pal.gold }, ...pr.map((t) => ({ text: t, size: 26 * bs, color: pal.text }))]);
  if (cols.length) {
    const gap = 36;
    const colW = (maxW - gap * (cols.length - 1)) / cols.length;
    const laid = cols.map((items) =>
      items.map((it) => {
        ctx.font = `400 ${Math.round(it.size)}px ${family}`;
        const lines = wrap(ctx, it.text, colW);
        return { ...it, lines, h: it.size * 1.38 * lines.length + it.size * 0.25 * sp };
      }),
    );
    const bandH = Math.max(...laid.map((c) => c.reduce((a, it) => a + it.h, 0)));
    laid.forEach((items, ci) => {
      const cx = 140 + ci * (colW + gap) + colW / 2;
      let yy = y;
      for (const it of items) {
        if (paint) {
          ctx.font = `400 ${Math.round(it.size)}px ${family}`;
          ctx.fillStyle = it.color;
          it.lines.forEach((l, li) => ctx.fillText(l, cx, yy + it.size + li * it.size * 1.38));
        }
        yy += it.h;
      }
      if (paint && ci > 0) {
        ctx.strokeStyle = pal.gold;
        ctx.globalAlpha = 0.5;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(140 + ci * (colW + gap) - gap / 2, y + 4);
        ctx.lineTo(140 + ci * (colW + gap) - gap / 2, y + bandH);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
    });
    y += bandH;
  }
  return y;
}

/** Draws the card on a fresh canvas. Waits for fonts so preview and download use real Nepali glyphs. */
export async function drawTraditionalCard(input: TraditionalLayoutInput): Promise<{ canvas: HTMLCanvasElement; fits: boolean; scale: number }> {
  const d = input.trad.design;
  const preset = PRESETS[d.preset];
  const pal: Palette = { bg: d.bgColor || preset.bg, border: d.borderColor || preset.border, text: preset.text, gold: d.borderColor || preset.gold };
  const font = resolveFont(d.fontId);
  loadFonts([d.fontId]);
  const family = `"${font.family}", "Noto Serif Devanagari", serif`;
  try {
    await Promise.all([`40px "${font.family}"`, `700 40px "${font.family}"`].map((f) => document.fonts.load(f, 'ॐ नमः विवाह निमन्त्रणा')));
    await document.fonts.ready;
  } catch {
    /* fall back to system fonts */
  }
  const couple = d.showCouple ? await loadCouple() : null;

  const canvas = document.createElement('canvas');
  canvas.width = CARD_W;
  canvas.height = CARD_H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('canvas');
  const bottom = CARD_H - 120;
  let k = MAX_SCALE;
  let end = layout(ctx, input, pal, family, couple, k, false);
  while (end > bottom && k > MIN_SCALE) {
    k = Math.max(MIN_SCALE, +(k - 0.03).toFixed(2));
    end = layout(ctx, input, pal, family, couple, k, false);
  }
  const fits = end <= bottom;

  const g = ctx.createRadialGradient(CARD_W / 2, CARD_H * 0.4, 100, CARD_W / 2, CARD_H * 0.4, CARD_H * 0.8);
  g.addColorStop(0, pal.bg);
  g.addColorStop(1, shade(pal.bg, -0.35));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, CARD_W, CARD_H);
  frame(ctx, pal.border, d.showOrnaments);
  // centre the content block vertically in the free space
  const free = Math.max(0, bottom - end);
  ctx.save();
  ctx.translate(0, Math.min(free / 2, 60));
  layout(ctx, input, pal, family, couple, k, true);
  ctx.restore();
  return { canvas, fits, scale: k };
}

function shade(hex: string, amt: number): string {
  const n = parseInt(hex.slice(1), 16);
  const f = (v: number) => Math.max(0, Math.min(255, Math.round(v + 255 * amt * (amt < 0 ? v / 255 : 1))));
  const r = f((n >> 16) & 255);
  const gch = f((n >> 8) & 255);
  const b = f(n & 255);
  return `#${((1 << 24) | (r << 16) | (gch << 8) | b).toString(16).slice(1)}`;
}

export async function renderTraditionalCard(input: TraditionalLayoutInput, format: 'png' | 'jpg' = 'png'): Promise<CardResult> {
  const { canvas, fits, scale } = await drawTraditionalCard(input);
  const blob = await new Promise<Blob>((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error('blob'))), format === 'png' ? 'image/png' : 'image/jpeg', 0.95));
  return { blob, fits, scale };
}

/** Builds the card input for ONE family (side). The other family's list is never passed in. */
export function cardInputFor(data: InvitationData, guestSalutation: string, side: Side | null = null, list?: FamilyList): TraditionalLayoutInput {
  const trad = data.traditionalInvitation;
  const guest = guestSalutation.trim();
  const own = side && list ? list : null;
  return {
    trad,
    guest: guest ? num(guest, trad.design) : '',
    family: {
      side,
      darshan: own ? visibleCategories(own) : [],
      prarthi: own ? (prarthiLines(own.prarthi).length ? prarthiLines(own.prarthi) : [parentsLine(trad, side)].filter(Boolean)) : [],
      prarthiContact: own ? own.prarthi.contact.trim() : '',
    },
  };
}

export { DEFAULT_BLESSING };

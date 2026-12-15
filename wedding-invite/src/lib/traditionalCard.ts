import { loadFonts, resolveFont } from './fonts';
import { divider, goldGradient, kalash, lotusArch, ornateCorner, profile } from './cardArt';
import { DEFAULT_BLESSING, PRESETS, familyParts, num } from './traditional';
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

function wrapWords(ctx: Ctx, words: { t: string; gold: boolean }[], maxWidth: number): { t: string; gold: boolean }[][] {
  const lines: { t: string; gold: boolean }[][] = [];
  let cur: { t: string; gold: boolean }[] = [];
  let w = 0;
  const space = ctx.measureText(' ').width;
  for (const word of words) {
    const ww = ctx.measureText(word.t).width;
    if (cur.length && w + space + ww > maxWidth) {
      lines.push(cur);
      cur = [word];
      w = ww;
    } else {
      w += (cur.length ? space : 0) + ww;
      cur.push(word);
    }
  }
  if (cur.length) lines.push(cur);
  return lines;
}

/** Splits text into words, marking the words that belong to one of `names` (shown gold and bold). */
function tag(text: string, names: string[]): { t: string; gold: boolean }[] {
  const gold = new Set<number>();
  const words = text.split(/\s+/).filter(Boolean);
  for (const n of names) {
    const nw = n.split(/\s+/).filter(Boolean);
    for (let i = 0; i + nw.length <= words.length; i++) if (nw.every((x, j) => words[i + j] === x)) nw.forEach((_, j) => gold.add(i + j));
  }
  return words.map((t, i) => ({ t, gold: gold.has(i) }));
}

function setLetterSpacing(ctx: Ctx, px: number) {
  if ('letterSpacing' in ctx) (ctx as unknown as { letterSpacing: string }).letterSpacing = `${px}px`;
}

function frame(ctx: Ctx, x: number, y: number, w: number, h: number, gold: string, corners: number) {
  ctx.strokeStyle = gold;
  ctx.lineWidth = 3;
  ctx.strokeRect(x, y, w, h);
  ctx.lineWidth = 1.2;
  ctx.strokeRect(x + 8, y + 8, w - 16, h - 16);
  if (corners <= 0) return;
  const sc = corners;
  ornateCorner(ctx, x, y, sc, sc, gold);
  ornateCorner(ctx, x + w, y, -sc, sc, gold);
  ornateCorner(ctx, x, y + h, sc, -sc, gold);
  ornateCorner(ctx, x + w, y + h, -sc, -sc, gold);
}

function heart(ctx: Ctx, cx: number, cy: number, r: number, rot: number, color: string) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rot);
  ctx.strokeStyle = color;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, r * 0.9);
  ctx.bezierCurveTo(-r * 1.5, -r * 0.1, -r * 0.8, -r * 1.2, 0, -r * 0.4);
  ctx.bezierCurveTo(r * 0.8, -r * 1.2, r * 1.5, -r * 0.1, 0, r * 0.9);
  ctx.stroke();
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(0, r * 0.7);
  ctx.bezierCurveTo(-r * 1.25, -r * 0.08, -r * 0.7, -r * 1.0, 0, -r * 0.3);
  ctx.bezierCurveTo(r * 0.7, -r * 1.0, r * 1.25, -r * 0.08, 0, r * 0.7);
  ctx.stroke();
  ctx.restore();
}

interface Palette {
  bg: string;
  border: string;
  text: string;
  gold: string;
}

/**
 * Lays out (and, when `paint`, draws) the whole page at text scale k, in three framed panels like the printed card:
 *  1) ॐ / मङ्गलाचरण / हार्दिक निमन्त्रणा   2) family paragraph around the big शुभ-विवाह   3) कार्यक्रम | दर्शनाभिलाषी | प्रार्थी.
 * Returns the y where the content ends. A dry run is used to find the largest k that still fits.
 */
function layout(ctx: Ctx, input: TraditionalLayoutInput, pal: Palette, family: string, k: number, paint: boolean): number {
  const { trad, guest } = input;
  const d = trad.design;
  const ts = d.titleSize * k;
  const bs = d.bodySize * k;
  const sp = d.paragraphSpacing;
  const ak = Math.min(1.1, k); // artwork scale
  const X = 96;
  const W = CARD_W - X * 2;
  const GAP = 30 * sp * Math.min(1, k + 0.1);
  let y = 118;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  setLetterSpacing(ctx, d.letterSpacing);
  const showArt = d.showCouple;
  const gold = pal.gold;
  const font = (size: number, fam = family, weight = 400) => `${weight} ${Math.round(size)}px ${fam}`;
  const cx = CARD_W / 2;

  // personalised line, written above the panels like on the printed card
  if (guest.trim()) {
    ctx.font = font(36 * bs);
    ctx.fillStyle = gold;
    if (paint) ctx.fillText(guest.trim(), cx, y + 30);
    y += 36 * bs + 22;
  }

  /* ---------------------------------------------------------------- panel 1 */
  {
    const h = 450 * ak;
    const top = y;
    if (paint) {
      frame(ctx, X, top, W, h, gold, 0.34 * ak);
      // hearts with the couple's names (left)
      if (showArt) {
        const hx = X + 130 * ak;
        const hy = top + 150 * ak;
        heart(ctx, hx - 36 * ak, hy + 6 * ak, 62 * ak, -0.18, gold);
        heart(ctx, hx + 40 * ak, hy, 62 * ak, 0.18, gold);
        ctx.fillStyle = pal.text;
        ctx.font = font(22 * bs);
        const g = trad.groom.name.trim().split(/\s+/)[0] ?? '';
        const b = trad.bride.name.trim().split(/\s+/)[0] ?? '';
        if (g) ctx.fillText(g, hx - 36 * ak, hy + 10 * ak);
        if (b) ctx.fillText(b, hx + 40 * ak, hy + 6 * ak);
      }
      // lotus arch with ॐ (right)
      if (d.showGanesh) {
        const ox = X + W - 130 * ak;
        const oy = top + 160 * ak;
        lotusArch(ctx, ox, oy, 62 * ak, gold);
        ctx.fillStyle = gold;
        ctx.font = font(70 * ts);
        ctx.fillText('ॐ', ox, oy + 24 * ak);
      }
      // centre: श्री गणेशाय नमः + मङ्गलाचरण
      ctx.fillStyle = gold;
      ctx.font = font(34 * ts);
      ctx.fillText('॥ श्री गणेशाय नमः ॥', cx, top + 66 * ak);
      ctx.fillStyle = pal.text;
      ctx.font = font(29 * bs);
      ['मङ्गलम् भगवान् विष्णुः। मङ्गलम् गरुडध्वजः।', 'मङ्गलम् पुण्डरीकाक्षः। मङ्गलाय तनो हरिः॥'].forEach((l, i) => ctx.fillText(l, cx, top + 138 * ak + i * 46 * bs));
      // the big title with scrolls
      const ty = top + h - 130 * ak;
      ctx.font = font(92 * ts);
      ctx.fillStyle = '#fff4d6';
      ctx.fillText('हार्दिक निमन्त्रणा', cx, ty + 30);
      if (d.showOrnaments) {
        divider(ctx, cx, top + h - 48 * ak, 560 * ak, gold);
      }
    }
    y += h + GAP;
  }

  /* ---------------------------------------------------------------- panel 2 */
  {
    const parts = familyParts(trad, input.family.side === 'bride' ? 'bride' : 'groom');
    const padX = 60;
    const innerW = W - padX * 2;
    const bodySize = 36 * bs;
    ctx.font = font(bodySize);
    const before = parts.before ? wrapWords(ctx, tag(parts.before, parts.names), innerW) : [];
    const after = wrapWords(ctx, tag(parts.after, []), innerW);
    const lh = bodySize * 1.5;
    const bandH = (showArt ? 300 : 190) * ak;
    const h = 44 + before.length * lh + (before.length ? 14 : 0) + bandH + 14 + after.length * lh + 44;
    const top = y;
    if (paint) {
      frame(ctx, X, top, W, h, gold, 0.3 * ak);
      let yy = top + 44;
      const drawLines = (lines: { t: string; gold: boolean }[][]) => {
        for (const line of lines) {
          const sw = ctx.measureText(' ').width;
          const widths = line.map((w) => {
            ctx.font = font(bodySize, family, w.gold ? 700 : 400);
            return ctx.measureText(w.t).width;
          });
          const total = widths.reduce((a, b) => a + b, 0) + sw * (line.length - 1);
          let xx = cx - total / 2;
          ctx.textAlign = 'left';
          line.forEach((w, i) => {
            ctx.font = font(bodySize, family, w.gold ? 700 : 400);
            ctx.fillStyle = w.gold ? gold : pal.text;
            ctx.fillText(w.t, xx, yy + bodySize);
            xx += widths[i] + sw;
          });
          ctx.textAlign = 'center';
          yy += lh;
        }
      };
      drawLines(before);
      yy += before.length ? 14 : 0;
      // band: bride profile | kalash + शुभ-विवाह | groom profile
      if (showArt) {
        const pw = 170 * ak;
        profile(ctx, X + 34, yy + 2, pw, false, false, gold, pal.bg);
        profile(ctx, X + W - 34 - pw, yy + 2, pw, true, true, gold, pal.bg);
      }
      if (d.showGanesh) kalash(ctx, cx, yy + 138 * ak, 150 * ak, gold);
      ctx.font = font(118 * ts * Math.min(1, ak + 0.1), '"Yatra One", "Rozha One", serif');
      ctx.fillStyle = goldGradient(ctx, 0, yy + 90 * ak, 0, yy + bandH, gold);
      ctx.fillText('शुभ-विवाह', cx, yy + bandH - 30 * ak);
      yy += bandH + 14;
      drawLines(after);
    }
    y += h + GAP;
  }

  /* ---------------------------------------------------------------- panel 3 */
  {
    type Item = { text: string; size: number; color: string; head?: boolean };
    const cols: Item[][] = [];
    const hs = 34 * ts;
    const ls = 28 * bs;
    if (input.family.darshan.length) {
      const items: Item[] = [{ text: 'दर्शनाभिलाषी :', size: hs, color: gold, head: true }];
      for (const c of input.family.darshan) items.push({ text: c.title ? `${c.title} : ${c.names.join(', ')}` : c.names.join(', '), size: ls, color: pal.text });
      cols.push(items);
    }
    const pr = input.family.prarthi;
    const hasContact = Boolean(input.family.prarthiContact);
    if (pr.length || hasContact) {
      const items: Item[] = [{ text: 'प्रार्थी :', size: hs, color: gold, head: true }, ...pr.map((t) => ({ text: t, size: ls, color: pal.text }))];
      cols.push(items);
    }
    if (cols.length) {
      const padX = 36;
      const gap = 30;
      const innerW = W - padX * 2;
      const weights = cols.map((_c, i) => (cols.length === 3 && i === 1 ? 1.25 : 1));
      const totalW = weights.reduce((a, b) => a + b, 0);
      const colWs = weights.map((w) => ((innerW - gap * (cols.length - 1)) * w) / totalW);
      const laid = cols.map((items, i) =>
        items.map((it) => {
          ctx.font = font(it.size);
          const lines = wrapWords(ctx, tag(it.text, []), colWs[i] - 8);
          return { ...it, lines, h: it.size * 1.4 * lines.length + it.size * 0.3 * sp };
        }),
      );
      const kalashH = pr.length || hasContact ? 120 * ak : 0;
      const heights = laid.map((c, i) => c.reduce((a, it) => a + it.h, 0) + (i === laid.length - 1 && (pr.length || hasContact) ? kalashH + (hasContact ? 90 * bs : 0) : 0));
      const h = 44 + Math.max(...heights) + 36;
      const top = y;
      if (paint) {
        frame(ctx, X, top, W, h, gold, 0.3 * ak);
        let x0 = X + padX;
        laid.forEach((items, ci) => {
          const ccx = x0 + colWs[ci] / 2;
          let yy = top + 44;
          for (const it of items) {
            ctx.font = font(it.size, family, it.head ? 700 : 400);
            ctx.fillStyle = it.color;
            it.lines.forEach((ln, li) => ctx.fillText(ln.map((w) => w.t).join(' '), ccx, yy + it.size + li * it.size * 1.4));
            yy += it.h;
          }
          if (ci === laid.length - 1 && (pr.length || hasContact)) {
            if (showArt || d.showGanesh) kalash(ctx, ccx, yy + kalashH, kalashH * 0.95, gold);
            yy += kalashH;
            if (hasContact) {
              ctx.font = font(22 * bs);
              ctx.fillStyle = pal.text;
              ctx.fillText('असमर्थताको लागि :', ccx, yy + 30 * bs);
              ctx.font = font(26 * bs);
              ctx.fillStyle = gold;
              ctx.fillText(input.family.prarthiContact, ccx, yy + 62 * bs);
            }
          }
          if (ci > 0) {
            ctx.strokeStyle = gold;
            ctx.globalAlpha = 0.45;
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.moveTo(x0 - gap / 2, top + 30);
            ctx.lineTo(x0 - gap / 2, top + h - 30);
            ctx.stroke();
            ctx.globalAlpha = 1;
          }
          x0 += colWs[ci] + gap;
        });
      }
      y += h;
    } else y -= GAP;
  }
  return y;
}

/** Draws the card on a fresh canvas. Waits for fonts so preview and download use real Nepali glyphs. */
export async function drawTraditionalCard(input: TraditionalLayoutInput): Promise<{ canvas: HTMLCanvasElement; fits: boolean; scale: number }> {
  const d = input.trad.design;
  const preset = PRESETS[d.preset];
  const pal: Palette = { bg: d.bgColor || preset.bg, border: d.borderColor || preset.border, text: preset.text, gold: d.borderColor || preset.gold };
  const font = resolveFont(d.fontId);
  loadFonts([d.fontId, 'yatra']);
  const family = `"${font.family}", "Noto Serif Devanagari", serif`;
  try {
    const sample = 'ॐ नमः विवाह निमन्त्रणा';
    await Promise.all([`40px "${font.family}"`, `700 40px "${font.family}"`, '60px "Yatra One"'].map((f) => document.fonts.load(f, sample)));
    await document.fonts.ready;
  } catch {
    /* fall back to system fonts */
  }
  const canvas = document.createElement('canvas');
  canvas.width = CARD_W;
  canvas.height = CARD_H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('canvas');
  const bottom = CARD_H - 120;
  let k = MAX_SCALE;
  let end = layout(ctx, input, pal, family, k, false);
  while (end > bottom && k > MIN_SCALE) {
    k = Math.max(MIN_SCALE, +(k - 0.03).toFixed(2));
    end = layout(ctx, input, pal, family, k, false);
  }
  const fits = end <= bottom;

  const g = ctx.createRadialGradient(CARD_W / 2, CARD_H * 0.4, 100, CARD_W / 2, CARD_H * 0.4, CARD_H * 0.85);
  g.addColorStop(0, shade(pal.bg, 0.08));
  g.addColorStop(1, shade(pal.bg, -0.4));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, CARD_W, CARD_H);
  // faint woven texture
  ctx.save();
  ctx.globalAlpha = 0.05;
  ctx.strokeStyle = pal.gold;
  ctx.lineWidth = 1;
  for (let i = -CARD_H; i < CARD_W; i += 22) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + CARD_H, CARD_H);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(i + CARD_H, 0);
    ctx.lineTo(i, CARD_H);
    ctx.stroke();
  }
  ctx.restore();
  // page border
  ctx.strokeStyle = pal.border;
  ctx.lineWidth = 8;
  ctx.strokeRect(30, 30, CARD_W - 60, CARD_H - 60);
  ctx.lineWidth = 2;
  ctx.strokeRect(52, 52, CARD_W - 104, CARD_H - 104);
  if (d.showOrnaments) {
    ornateCorner(ctx, 30, 30, 0.9, 0.9, pal.border);
    ornateCorner(ctx, CARD_W - 30, 30, -0.9, 0.9, pal.border);
    ornateCorner(ctx, 30, CARD_H - 30, 0.9, -0.9, pal.border);
    ornateCorner(ctx, CARD_W - 30, CARD_H - 30, -0.9, -0.9, pal.border);
  }
  const free = Math.max(0, bottom - end);
  ctx.save();
  ctx.translate(0, Math.min(free / 2, 70));
  layout(ctx, input, pal, family, k, true);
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

/** Hand-drawn gold artwork for the traditional card (canvas paths, no images). All original shapes. */
type Ctx = CanvasRenderingContext2D;

export function goldGradient(ctx: Ctx, x0: number, y0: number, x1: number, y1: number, base: string): CanvasGradient {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  g.addColorStop(0, '#fff1b8');
  g.addColorStop(0.45, base);
  g.addColorStop(1, '#b8892e');
  return g;
}

function spiral(ctx: Ctx, cx: number, cy: number, r0: number, turns: number, dir: 1 | -1, rot: number) {
  ctx.beginPath();
  const steps = 60;
  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * turns * Math.PI * 2;
    const r = r0 * (1 - i / steps * 0.92);
    const x = cx + Math.cos(dir * t + rot) * r;
    const y = cy + Math.sin(dir * t + rot) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
}

function leaf(ctx: Ctx, x: number, y: number, len: number, ang: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(len * 0.5, -len * 0.32, len, 0);
  ctx.quadraticCurveTo(len * 0.5, len * 0.32, 0, 0);
  ctx.fill();
  ctx.restore();
}

/** One ornate corner flourish (drawn for the top-left, flipped for the others). */
export function ornateCorner(ctx: Ctx, x: number, y: number, sx: number, sy: number, color: string) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(sx, sy);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  // main sweeping arms
  ctx.beginPath();
  ctx.moveTo(14, 240);
  ctx.bezierCurveTo(14, 120, 40, 40, 150, 14);
  ctx.stroke();
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(36, 190);
  ctx.bezierCurveTo(36, 110, 70, 60, 140, 36);
  ctx.stroke();
  // curls
  ctx.lineWidth = 3.5;
  spiral(ctx, 64, 64, 42, 1.6, 1, Math.PI * 0.9);
  spiral(ctx, 170, 30, 24, 1.4, -1, Math.PI);
  spiral(ctx, 30, 170, 24, 1.4, 1, -Math.PI / 2);
  leaf(ctx, 92, 92, 52, Math.PI / 4);
  leaf(ctx, 120, 44, 34, Math.PI / 8);
  leaf(ctx, 44, 120, 34, Math.PI * 0.36);
  for (const [cx, cy, r] of [[18, 18, 11], [100, 16, 6], [16, 100, 6], [210, 18, 5], [18, 210, 5]] as const) {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** Small ornamental divider (centre diamond + scrolls + dots). */
export function divider(ctx: Ctx, cx: number, y: number, w: number, color: string) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 2.5;
  ctx.lineCap = 'round';
  for (const d of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(cx + d * 34, y);
    ctx.bezierCurveTo(cx + d * w * 0.25, y - 16, cx + d * w * 0.35, y + 16, cx + d * w * 0.5, y);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx + d * w * 0.5 + d * 10, y, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.moveTo(cx, y - 14);
  ctx.lineTo(cx + 14, y);
  ctx.lineTo(cx, y + 14);
  ctx.lineTo(cx - 14, y);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** Ganesh-style auspicious mark: gold lotus arch around ॐ (text drawn by the caller). */
export function lotusArch(ctx: Ctx, cx: number, cy: number, r: number, color: string) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  for (let i = -3; i <= 3; i++) {
    const a = -Math.PI / 2 + i * 0.42;
    ctx.save();
    ctx.translate(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
    ctx.rotate(a);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(r * 0.3, -r * 0.17, r * 0.62, 0);
    ctx.quadraticCurveTo(r * 0.3, r * 0.17, 0, 0);
    ctx.globalAlpha = i === 0 ? 1 : 0.85;
    ctx.fill();
    ctx.restore();
  }
  ctx.globalAlpha = 1;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.78, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

/** Kalash (auspicious pot with leaves and coconut), centred on cx, base at baseY. */
export function kalash(ctx: Ctx, cx: number, baseY: number, h: number, color: string) {
  ctx.save();
  ctx.translate(cx, baseY);
  const s = h / 140;
  ctx.scale(s, s);
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.lineWidth = 4;
  // pot
  ctx.beginPath();
  ctx.moveTo(-30, -62);
  ctx.bezierCurveTo(-62, -50, -58, -6, -26, 0);
  ctx.lineTo(26, 0);
  ctx.bezierCurveTo(58, -6, 62, -50, 30, -62);
  ctx.closePath();
  ctx.fill();
  // neck rim
  ctx.fillRect(-34, -74, 68, 12);
  // leaves
  for (const [a, l] of [[-2.2, 46], [-1.9, 58], [-1.57, 64], [-1.24, 58], [-0.94, 46]] as const) {
    ctx.save();
    ctx.translate(0, -72);
    ctx.rotate(a + Math.PI / 2);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(l * 0.22, -l * 0.5, 0, -l);
    ctx.quadraticCurveTo(-l * 0.22, -l * 0.5, 0, 0);
    ctx.fill();
    ctx.restore();
  }
  // coconut
  ctx.beginPath();
  ctx.ellipse(0, -92, 17, 21, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/**
 * Gold profile silhouette, drawn facing RIGHT in a 200x330 box; `flip` mirrors it (so the bride on the left
 * and the groom on the right both look toward the centre). `groom` adds a Dhaka topi, otherwise a bun and tika.
 */
export function profile(ctx: Ctx, x: number, y: number, w: number, groom: boolean, flip: boolean, color: string, bg: string) {
  ctx.save();
  const s = w / 200;
  ctx.translate(flip ? x + w : x, y);
  ctx.scale(flip ? -s : s, s);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(6, 330);
  ctx.bezierCurveTo(14, 280, 66, 262, 84, 232);
  ctx.bezierCurveTo(70, 205, 58, 178, 56, 146);
  ctx.bezierCurveTo(50, 92, 74, 52, 118, 50);
  ctx.bezierCurveTo(152, 48, 170, 78, 168, 106);
  ctx.lineTo(171, 112);
  ctx.bezierCurveTo(180, 122, 183, 126, 176, 131); // nose
  ctx.bezierCurveTo(172, 134, 176, 138, 171, 141);
  ctx.bezierCurveTo(175, 147, 172, 153, 166, 155); // lips
  ctx.bezierCurveTo(168, 164, 160, 174, 150, 178); // chin
  ctx.bezierCurveTo(147, 200, 150, 222, 158, 238); // throat
  ctx.bezierCurveTo(176, 256, 192, 288, 200, 330);
  ctx.closePath();
  ctx.fill();
  if (groom) {
    // Dhaka topi
    ctx.beginPath();
    ctx.moveTo(48, 112);
    ctx.lineTo(54, 40);
    ctx.bezierCurveTo(90, 22, 138, 24, 172, 40);
    ctx.lineTo(176, 72);
    ctx.lineTo(166, 92);
    ctx.bezierCurveTo(130, 84, 92, 88, 52, 112);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = bg;
    ctx.lineWidth = 2.5;
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(62 + i * 28, 38 - (i % 2) * 2);
      ctx.lineTo(60 + i * 28, 94 - i * 3);
      ctx.stroke();
    }
  } else {
    // hair bun, headpiece and tika
    ctx.beginPath();
    ctx.ellipse(40, 96, 34, 38, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(60, 70);
    ctx.bezierCurveTo(100, 30, 160, 40, 172, 92);
    ctx.lineTo(164, 96);
    ctx.bezierCurveTo(150, 60, 104, 56, 66, 90);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = bg;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(40, 66);
    ctx.bezierCurveTo(34, 90, 34, 110, 42, 128);
    ctx.stroke();
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.arc(168, 100, 2.6, 0, Math.PI * 2); // tika
    ctx.fill();
    ctx.beginPath();
    ctx.arc(96, 168, 5, 0, Math.PI * 2); // earring
    ctx.fill();
  }
  // necklace line on the chest
  ctx.strokeStyle = bg;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(90, 262);
  ctx.bezierCurveTo(120, 296, 160, 292, 188, 262);
  ctx.stroke();
  ctx.restore();
}

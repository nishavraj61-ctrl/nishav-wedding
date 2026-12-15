import { useEffect, type CSSProperties, type ReactNode } from 'react';
import { categoryTitleEn } from '../../../lib/family';
import { loadFonts, resolveFont } from '../../../lib/fonts';
import { PRESETS, familyParts, familyPartsEn } from '../../../lib/traditional';
import { customBlocks, effective, fillTemplate } from '../../../lib/cardText';
import type { BlockSlot } from '../../../types/invitation';
import { graphemes } from '../../../hooks/useTypewriter';
import type { Lang } from '../../../lib/lang';
import type { InvitationData } from '../../../types/invitation';
import { Corner, Divider, Heart, Kalash, Lotus, Profile } from './art';

export interface CardFamily {
  side?: 'groom' | 'bride' | null;
  darshan: { title: string; names: string[] }[];
  prarthi: string[];
  prarthiContact: string;
}

interface Props {
  data: InvitationData;
  lang: Lang;
  family: CardFamily;
  /** personalised line above the card ("श्रीमान् … ज्यू") */
  guest?: string;
  /** start typing now (set when the curtain starts to open). Ignored when `instant`. */
  play?: boolean;
  /** show everything at once (admin preview, reduced motion, already played) */
  instant?: boolean;
  className?: string;
}


/** Decorative-only motion: a slow gold glow on the borders and ornaments + a one-time fade-in of the ornaments. Text never animates. */
const ANIM_CSS = `
@keyframes tcGlow { 0%,100% { box-shadow: 0 0 0 0 transparent; } 50% { box-shadow: 0 0 2.2cqw 0.2cqw color-mix(in srgb, var(--tc-gold) 55%, transparent); } }
@keyframes tcOrn { 0%,100% { filter: drop-shadow(0 0 0 transparent); opacity: .92; } 50% { filter: drop-shadow(0 0 1.1cqw color-mix(in srgb, var(--tc-gold) 80%, transparent)); opacity: 1; } }
@keyframes tcIn { from { opacity: 0; } to { opacity: 1; } }
[data-tc-anim="on"] .tc-frame { animation: tcGlow 6s ease-in-out infinite; }
[data-tc-anim="on"] .tc-orn { animation: tcIn 1.4s ease-out both, tcOrn 6s ease-in-out 1.4s infinite; }
@media (prefers-reduced-motion: reduce) {
  [data-tc-anim] .tc-frame, [data-tc-anim] .tc-orn { animation: none !important; }
}
`;

/** Words/spaces with a gold flag for the names, so the names can be bold gold while typing. */
function tokens(text: string, names: string[]): { t: string; gold: boolean }[] {
  const words = text.split(/\s+/).filter(Boolean);
  const gold = new Set<number>();
  for (const n of names) {
    const nw = n.split(/\s+/).filter(Boolean);
    for (let i = 0; i + nw.length <= words.length; i++) if (nw.every((x, j) => words[i + j] === x)) nw.forEach((_, j) => gold.add(i + j));
  }
  const out: { t: string; gold: boolean }[] = [];
  words.forEach((w, i) => {
    if (i) out.push({ t: ' ', gold: false });
    out.push({ t: w, gold: gold.has(i) });
  });
  return out;
}

/** Text is always fully written (no typing). Names are bold gold; `lines` keeps line breaks. */
function Text({ text, names = [], lines = false }: { text: string; names?: string[]; lines?: boolean }) {
  if (lines) return <span style={{ whiteSpace: 'pre-line' }}>{text}</span>;
  return (
    <>
      {tokens(text, names).map((tk, i) => (tk.gold ? <span key={i} style={{ color: 'var(--tc-gold)', fontWeight: 700 }}>{tk.t}</span> : <span key={i}>{tk.t}</span>))}
    </>
  );
}

function Frame({ children, className = '', style }: { children: ReactNode; className?: string; style?: CSSProperties }) {
  const c = 'tc-orn absolute w-[9cqw] text-[color:var(--tc-gold)]';
  return (
    <div className={`tc-frame relative ${className}`} style={{ border: '0.5cqw solid var(--tc-gold)', outline: '0.18cqw solid var(--tc-gold)', outlineOffset: '-1.6cqw', ...style }}>
      <Corner className={`${c} -left-[0.6cqw] -top-[0.6cqw]`} />
      <Corner className={`${c} -right-[0.6cqw] -top-[0.6cqw]`} style={{ transform: 'scaleX(-1)' }} />
      <Corner className={`${c} -bottom-[0.6cqw] -left-[0.6cqw]`} style={{ transform: 'scaleY(-1)' }} />
      <Corner className={`${c} -bottom-[0.6cqw] -right-[0.6cqw]`} style={{ transform: 'scale(-1,-1)' }} />
      {children}
    </div>
  );
}

/**
 * The traditional Nepali invitation as real HTML/SVG (selectable text, no flattened image).
 * The public page and the admin preview both render THIS component.
 */
export default function TraditionalCard({ data, lang, family, guest = '', play = true, instant = false, className = '' }: Props) {
  const trad = data.traditionalInvitation;
  const d = trad.design;
  const preset = PRESETS[d.preset];
  const bg = d.bgColor || preset.bg;
  const gold = d.borderColor || preset.gold;
  const en = lang === 'en';
  const font = resolveFont(d.fontId);
  useEffect(() => {
    loadFonts([d.fontId, 'yatra']);
  }, [d.fontId]);

  // Only DECORATION animates (gold glow on borders / ornaments). All text is written from the start.
  const animate = play && !instant;

  const cardSide = family?.side === 'bride' ? 'bride' : 'groom';
  const parts = en ? familyPartsEn(trad, cardSide) : familyParts(trad, cardSide);
  const firstName = (s: string) => s.trim().split(/\s+/)[0] ?? '';
  const heartA = firstName(cardSide === 'bride' ? trad.bride.name : trad.groom.name);
  const heartB = firstName(cardSide === 'bride' ? trad.groom.name : trad.bride.name);
  const bs = d.bodySize;
  const ts = d.titleSize;
  const sp = d.paragraphSpacing;
  const fam = `"${font.family}", "Noto Serif Devanagari", serif`;
  const vis = (_i: number): CSSProperties => ({});
  const body: CSSProperties = { fontSize: `${4.2 * bs}cqw`, lineHeight: 1.55, letterSpacing: d.letterSpacing ? `${d.letterSpacing / 10}cqw` : undefined };
  const head: CSSProperties = { fontSize: `${4.8 * ts}cqw`, color: 'var(--tc-gold)', fontWeight: 700 };
  const pad = { padding: `${5 * sp}cqw 5cqw` };

  const tx = data.traditionalInvitation.texts;
  const lg = en ? 'en' : 'ne';
  const label = {
    title: effective(tx, lg, 'title'),
    wedding: effective(tx, lg, 'wedding'),
    darshan: effective(tx, lg, 'darshan'),
    prarthi: effective(tx, lg, 'prarthi'),
    difficulty: effective(tx, lg, 'difficulty'),
  };
  const ganesh = effective(tx, lg, 'ganesh');
  const mangal = effective(tx, lg, 'mangal');
  const greeting = fillTemplate(effective(tx, lg, 'greeting'), { guest });
  // long names get a little smaller (and wrap) instead of overflowing the frame
  const gLen = graphemes(greeting).length;
  const gSize = gLen <= 26 ? 4.4 : gLen <= 38 ? 3.8 : gLen <= 52 ? 3.3 : 2.9;
  const blocks = (slot: BlockSlot, _stage: number) =>
    customBlocks(tx, lg, slot).map((b) => (
      <p key={b.id} style={{ ...body, whiteSpace: 'pre-line', marginTop: `${2.5 * sp}cqw`, ...vis(_stage) }} data-testid={`card-block-${slot}`}>
        {b.text}
      </p>
    ));
  const showBottom = family.darshan.length > 0 || family.prarthi.length > 0 || Boolean(family.prarthiContact);

  return (
    <div
      className={`mx-auto w-full max-w-[620px] ${className}`}
      style={{ containerType: 'inline-size', ['--tc-bg' as string]: bg, ['--tc-gold' as string]: gold, ['--tc-text' as string]: preset.text } as CSSProperties}
      data-testid="traditional-card"
      data-tc-anim={animate ? 'on' : 'off'}
      data-stage="done" data-animate={animate ? '1' : '0'}
    >
      <style>{ANIM_CSS}</style>
      <div
        lang={en ? 'en' : 'ne'}
        className="relative overflow-hidden"
        style={{ fontFamily: fam, color: 'var(--tc-text)', background: `radial-gradient(ellipse at 50% 35%, ${bg}, #3a070d 140%)`, border: '1cqw solid var(--tc-gold)', outline: '0.3cqw solid var(--tc-gold)', outlineOffset: '-3cqw', padding: '6cqw 4.5cqw 6cqw' }}
      >
        {d.showOrnaments && (
          <>
            <Corner className="tc-orn pointer-events-none absolute -left-[0.5cqw] -top-[0.5cqw] w-[17cqw] text-[color:var(--tc-gold)]" />
            <Corner className="tc-orn pointer-events-none absolute -right-[0.5cqw] -top-[0.5cqw] w-[17cqw] text-[color:var(--tc-gold)]" style={{ transform: 'scaleX(-1)' }} />
            <Corner className="tc-orn pointer-events-none absolute -bottom-[0.5cqw] -left-[0.5cqw] w-[17cqw] text-[color:var(--tc-gold)]" style={{ transform: 'scaleY(-1)' }} />
            <Corner className="tc-orn pointer-events-none absolute -bottom-[0.5cqw] -right-[0.5cqw] w-[17cqw] text-[color:var(--tc-gold)]" style={{ transform: 'scale(-1,-1)' }} />
          </>
        )}

        {/* panel 1 — ॐ, श्री गणेशाय नमः, मङ्गलाचरण, हार्दिक निमन्त्रणा, the couple's names */}
        <Frame className="text-center" style={pad}>
          <div className="mx-auto flex items-center justify-center text-[color:var(--tc-gold)]" style={{ width: '24cqw', height: '24cqw', position: 'relative', ...vis(0) }}>
            {d.showGanesh && <Lotus className="tc-orn absolute inset-0 h-full w-full" />}
            <span style={{ fontSize: `${9 * ts}cqw`, lineHeight: 1, position: 'relative', top: '1cqw' }} data-testid="card-om">ॐ</span>
          </div>
          <p style={{ ...head, fontSize: `${4.6 * ts}cqw`, marginTop: '1cqw' }}>
            <Text text={ganesh} />
          </p>
          <p style={{ ...body, fontSize: `${3.7 * bs}cqw`, marginTop: '2cqw' }}>
            <Text text={mangal} lines />
          </p>
          <h2 style={{ fontFamily: fam, fontSize: `${(en ? 10 : 11.5) * ts}cqw`, lineHeight: 1.15, color: '#fff4d6', marginTop: '4cqw', fontWeight: 400 }} data-testid="card-title">
            <Text text={label.title} />
          </h2>
          {greeting && (
            <p
              className="mx-auto text-center"
              style={{ ...body, fontSize: `${gSize * bs}cqw`, lineHeight: 1.35, color: 'var(--tc-gold)', marginTop: '2.5cqw', maxWidth: '88%', overflowWrap: 'anywhere', textWrap: 'balance', ...vis(4) }}
              data-testid="card-guest"
            >
              {greeting}
            </p>
          )}
          {d.showOrnaments && <Divider className="tc-orn mx-auto mt-[1cqw] w-[46cqw] text-[color:var(--tc-gold)]" />}
          {blocks('afterTitle', 4)}
          {(heartA || heartB) && (
            <div className="relative mx-auto flex items-center justify-center" style={{ marginTop: '3cqw', ...vis(4) }} data-testid="card-hearts">
              <div className="relative text-[color:var(--tc-gold)]" style={{ width: '22cqw', transform: 'rotate(-8deg)' }}>
                <Heart className="w-full" />
                <span className="absolute inset-0 flex items-center justify-center" style={{ fontSize: `${3.6 * bs}cqw`, color: 'var(--tc-text)', transform: 'rotate(8deg)' }}>{heartA}</span>
              </div>
              <div className="relative text-[color:var(--tc-gold)]" style={{ width: '22cqw', marginLeft: '-4cqw', transform: 'rotate(8deg)' }}>
                <Heart className="w-full" />
                <span className="absolute inset-0 flex items-center justify-center" style={{ fontSize: `${3.6 * bs}cqw`, color: 'var(--tc-text)', transform: 'rotate(-8deg)' }}>{heartB}</span>
              </div>
            </div>
          )}
        </Frame>

        {/* panel 2 — family introduction around the big शुभ-विवाह */}
        <Frame className="mt-[4cqw] text-center" style={pad}>
          {blocks('beforeFamily', 5)}
          {parts.before && (
            <p style={body} data-testid="card-before">
              <Text text={parts.before} names={parts.names} />
            </p>
          )}
          <div className="flex items-end justify-between text-[color:var(--tc-gold)]" style={{ margin: '3cqw 0 2cqw', ...vis(5) }}>
            {d.showCouple ? <Profile groom={false} className="w-[22cqw] shrink-0" /> : <span className="w-[22cqw]" />}
            <div className="flex min-w-0 flex-1 flex-col items-center">
              {d.showGanesh && <Kalash className="w-[16cqw]" />}
              <span style={{ fontFamily: '"Yatra One","Rozha One",serif', fontSize: `${(en ? 5.4 : 9.5) * ts * Math.max(0.45, Math.min(1, (en ? 14 : 10) / Math.max(1, graphemes(label.wedding).length)))}cqw`, lineHeight: 1.1, marginTop: '1cqw', whiteSpace: 'nowrap', ...vis(7) }} data-testid="card-wedding">
                {label.wedding}
              </span>
            </div>
            {d.showCouple ? <Profile groom flip className="w-[22cqw] shrink-0" /> : <span className="w-[22cqw]" />}
          </div>
          <p style={body} data-testid="card-after">
            <Text text={parts.after} />
          </p>
          {blocks('afterFamily', 9)}
        </Frame>

        {/* panel 3 — only दर्शनाभिलाषी | प्रार्थी (no date / venue / reception: they live in the website sections below) */}
        {showBottom && (
          <Frame className="mt-[4cqw]" style={{ ...pad, ...vis(9) }}>
            <div className="grid grid-cols-[1.25fr_1fr] gap-[3cqw]" data-testid="card-bottom">
              <div className="min-w-0 text-center" style={{ borderRight: '0.25cqw solid color-mix(in srgb, var(--tc-gold) 55%, transparent)', paddingRight: '2cqw' }} data-testid="card-darshan">
                <p style={head}>{label.darshan}</p>
                {family.darshan.map((c, i) => (
                  <p key={i} style={{ ...body, fontSize: `${3.8 * bs}cqw`, marginTop: `${1.5 * sp}cqw` }}>
                    {c.title && <span style={{ color: 'var(--tc-gold)' }}>{en ? categoryTitleEn(c.title) : c.title} : </span>}
                    {c.names.join(', ')}
                  </p>
                ))}
              </div>
              <div className="min-w-0 text-center" data-testid="card-prarthi">
                <p style={head}>{label.prarthi}</p>
                {family.prarthi.map((l, i) => (
                  <p key={i} style={{ ...body, fontSize: `${3.8 * bs}cqw`, marginTop: `${1.2 * sp}cqw` }}>{l}</p>
                ))}
                {d.showGanesh && <Kalash className="mx-auto mt-[3cqw] w-[15cqw] text-[color:var(--tc-gold)]" />}
                {family.prarthiContact && (
                  <p style={{ ...body, fontSize: `${3.5 * bs}cqw`, marginTop: '2cqw' }}>
                    {label.difficulty}
                    <br />
                    <span style={{ color: 'var(--tc-gold)' }}>{family.prarthiContact}</span>
                  </p>
                )}
              </div>
            </div>
          </Frame>
        )}
        {customBlocks(tx, lg, 'endOfCard').length > 0 && <div className="text-center">{blocks('endOfCard', 9)}</div>}
      </div>
    </div>
  );
}

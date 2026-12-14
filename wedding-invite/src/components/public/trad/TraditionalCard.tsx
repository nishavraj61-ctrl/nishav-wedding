import { useEffect, useMemo, useState, type CSSProperties, type ReactNode } from 'react';
import { categoryTitleEn } from '../../../lib/family';
import { loadFonts, resolveFont } from '../../../lib/fonts';
import { PRESETS, familyParts, familyPartsEn } from '../../../lib/traditional';
import { customBlocks, effective, fillTemplate } from '../../../lib/cardText';
import type { BlockSlot } from '../../../types/invitation';
import { TYPING, graphemes, prefersReducedMotion, useTypewriter } from '../../../hooks/useTypewriter';
import type { Lang } from '../../../lib/lang';
import type { InvitationData } from '../../../types/invitation';
import { Corner, Divider, Heart, Kalash, Lotus, Profile } from './art';

export interface CardFamily {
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

const PLAYED_KEY = 'wedding_typed_v1';
const playedBefore = () => {
  try {
    return sessionStorage.getItem(PLAYED_KEY) === '1';
  } catch {
    return false;
  }
};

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

/** Text typed character by character. The not-yet-typed rest is already in the layout (invisible), so nothing jumps. */
function Typed({ text, names = [], active, skip, onDone, lines = false }: { text: string; names?: string[]; active: boolean; skip: boolean; onDone: () => void; lines?: boolean }) {
  const toks = useMemo(() => tokens(text, names), [text, names]);
  const flat = useMemo(() => (lines ? text : toks.map((x) => x.t).join('')), [lines, text, toks]);
  const { shown } = useTypewriter(flat, active, skip, onDone);
  if (lines) {
    const g = graphemes(text);
    const seen = g.slice(0, shown).join('');
    return (
      <span aria-label={text} style={{ whiteSpace: 'pre-line' }}>
        <span aria-hidden="true">{seen}</span>
        <span aria-hidden="true" style={{ opacity: 0 }}>{g.slice(shown).join('')}</span>
      </span>
    );
  }
  let used = 0;
  return (
    <span aria-label={text}>
      {toks.map((tk, i) => {
        const g = graphemes(tk.t);
        const vis = Math.max(0, Math.min(g.length, shown - used));
        used += g.length;
        return (
          <span key={i} aria-hidden="true" style={tk.gold ? { color: 'var(--tc-gold)', fontWeight: 700 } : undefined}>
            {g.slice(0, vis).join('')}
            <span style={{ opacity: 0 }}>{g.slice(vis).join('')}</span>
          </span>
        );
      })}
    </span>
  );
}

function Frame({ children, className = '', style }: { children: ReactNode; className?: string; style?: CSSProperties }) {
  const c = 'absolute w-[9cqw] text-[color:var(--tc-gold)]';
  return (
    <div className={`relative ${className}`} style={{ border: '0.5cqw solid var(--tc-gold)', outline: '0.18cqw solid var(--tc-gold)', outlineOffset: '-1.6cqw', ...style }}>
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

  // animation: runs once; never replays when the guest scrolls, switches language, or comes back
  const [skipAll] = useState(() => instant || prefersReducedMotion() || playedBefore());
  const [stage, setStage] = useState(0);
  const [finished, setFinished] = useState(skipAll);
  const skip = skipAll || finished;
  const go = (from: number) => () => setStage((s) => (s === from ? from + 1 : s));
  const running = !skip && play;
  const at = (i: number) => skip || (running && stage >= i);
  const on = (i: number) => running && stage === i;

  const LAST = 9;
  useEffect(() => {
    if (skip || !running) return;
    // a sentence the admin deleted: nothing to type, move on
    const typed: Record<number, string> = { 1: ganesh, 2: mangal, 3: label.title, 6: parts.before, 8: parts.after };
    if (stage in typed && !typed[stage].trim()) {
      const id = window.setTimeout(() => setStage((s) => (s === stage ? stage + 1 : s)), 0);
      return () => window.clearTimeout(id);
    }
    // reveal-only stages (no typing) advance after a short pause
    if ([0, 4, 5, 7, LAST].includes(stage)) {
      const delay = stage === 0 ? TYPING.firstDelay : stage === LAST ? 600 : 750;
      const id = window.setTimeout(() => {
        if (stage === LAST) {
          setFinished(true);
          try {
            sessionStorage.setItem(PLAYED_KEY, '1');
          } catch {
            /* ignore */
          }
        } else setStage(stage + 1);
      }, delay);
      return () => window.clearTimeout(id);
    }
  }, [stage, skip, running]);

  const parts = en ? familyPartsEn(trad) : familyParts(trad);
  const firstName = (s: string) => s.trim().split(/\s+/)[0] ?? '';
  const heartA = firstName(trad.groom.name);
  const heartB = firstName(trad.bride.name);
  const bs = d.bodySize;
  const ts = d.titleSize;
  const sp = d.paragraphSpacing;
  const fam = `"${font.family}", "Noto Serif Devanagari", serif`;
  const vis = (i: number): CSSProperties => ({ opacity: at(i) ? 1 : 0, transition: skip ? undefined : 'opacity 0.8s ease' });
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
  const blocks = (slot: BlockSlot, stage: number) =>
    customBlocks(tx, lg, slot).map((b) => (
      <p key={b.id} style={{ ...body, whiteSpace: 'pre-line', marginTop: `${2.5 * sp}cqw`, ...vis(stage) }} data-testid={`card-block-${slot}`}>
        {b.text}
      </p>
    ));
  const showBottom = family.darshan.length > 0 || family.prarthi.length > 0 || Boolean(family.prarthiContact);

  return (
    <div
      className={`mx-auto w-full max-w-[620px] ${className}`}
      style={{ containerType: 'inline-size', ['--tc-bg' as string]: bg, ['--tc-gold' as string]: gold, ['--tc-text' as string]: preset.text } as CSSProperties}
      data-testid="traditional-card"
      data-stage={skip ? 'done' : stage}
    >
      <div
        lang={en ? 'en' : 'ne'}
        className="relative overflow-hidden"
        style={{ fontFamily: fam, color: 'var(--tc-text)', background: `radial-gradient(ellipse at 50% 35%, ${bg}, #3a070d 140%)`, border: '1cqw solid var(--tc-gold)', outline: '0.3cqw solid var(--tc-gold)', outlineOffset: '-3cqw', padding: '6cqw 4.5cqw 6cqw' }}
      >
        {d.showOrnaments && (
          <>
            <Corner className="pointer-events-none absolute -left-[0.5cqw] -top-[0.5cqw] w-[17cqw] text-[color:var(--tc-gold)]" />
            <Corner className="pointer-events-none absolute -right-[0.5cqw] -top-[0.5cqw] w-[17cqw] text-[color:var(--tc-gold)]" style={{ transform: 'scaleX(-1)' }} />
            <Corner className="pointer-events-none absolute -bottom-[0.5cqw] -left-[0.5cqw] w-[17cqw] text-[color:var(--tc-gold)]" style={{ transform: 'scaleY(-1)' }} />
            <Corner className="pointer-events-none absolute -bottom-[0.5cqw] -right-[0.5cqw] w-[17cqw] text-[color:var(--tc-gold)]" style={{ transform: 'scale(-1,-1)' }} />
          </>
        )}

        {/* panel 1 — ॐ, श्री गणेशाय नमः, मङ्गलाचरण, हार्दिक निमन्त्रणा, the couple's names */}
        <Frame className="text-center" style={pad}>
          <div className="mx-auto flex items-center justify-center text-[color:var(--tc-gold)]" style={{ width: '24cqw', height: '24cqw', position: 'relative', ...vis(0) }}>
            {d.showGanesh && <Lotus className="absolute inset-0 h-full w-full" />}
            <span style={{ fontSize: `${9 * ts}cqw`, lineHeight: 1, position: 'relative', top: '1cqw' }} data-testid="card-om">ॐ</span>
          </div>
          <p style={{ ...head, fontSize: `${4.6 * ts}cqw`, marginTop: '1cqw' }}>
            <Typed text={ganesh} active={on(1)} skip={skip || stage > 1} onDone={go(1)} />
          </p>
          <p style={{ ...body, fontSize: `${3.7 * bs}cqw`, marginTop: '2cqw' }}>
            <Typed text={mangal} lines active={on(2)} skip={skip || stage > 2} onDone={go(2)} />
          </p>
          <h2 style={{ fontFamily: fam, fontSize: `${(en ? 10 : 11.5) * ts}cqw`, lineHeight: 1.15, color: '#fff4d6', marginTop: '4cqw', fontWeight: 400 }} data-testid="card-title">
            <Typed text={label.title} active={on(3)} skip={skip || stage > 3} onDone={go(3)} />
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
          {d.showOrnaments && <Divider className="mx-auto mt-[1cqw] w-[46cqw] text-[color:var(--tc-gold)]" />}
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
              <Typed text={parts.before} names={parts.names} active={on(6)} skip={skip || stage > 6} onDone={go(6)} />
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
            <Typed text={parts.after} active={on(8)} skip={skip || stage > 8} onDone={go(8)} />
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

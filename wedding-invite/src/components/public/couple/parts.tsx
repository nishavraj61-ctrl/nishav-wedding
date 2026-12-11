/**
 * Our own couple, drawn in SVG from Nishav and Ankita's photographs.
 * Likeness notes (kept the same in every scene, so the two are always recognisable):
 *  - Nishav: slim face with a defined jaw, thick straight eyebrows, short black hair under a Dhaka topi,
 *    a red tika, a wrist watch, and his signature sunglasses (celebration scene).
 *  - Ankita: soft round face, long straight dark hair with lighter brown ends, large winged eyes, arched brows,
 *    rosy lips, a small nose stud, a red tika, jhumka earrings; red bridal sari with the pallu over her head.
 * Everything here is original artwork. Colours of the characters are fixed; motion comes from CSS (index.css, ".pc-").
 */
import type { ReactNode } from 'react';

import { C } from './palette';

export type Mood = 'smile' | 'grin' | 'joy' | 'blush';

export interface HeadProps {
  mood?: Mood;
  /** -1 looks left, 1 looks right, 0 straight ahead. */
  look?: number;
  shades?: boolean;
}

export function Defs() {
  return (
    <defs>
      <radialGradient id="pc-glow" cx="50%" cy="55%" r="55%">
        <stop offset="0" stopColor="#ffe9a8" stopOpacity="0.55" />
        <stop offset="0.6" stopColor="#d9b65c" stopOpacity="0.14" />
        <stop offset="1" stopColor="#d9b65c" stopOpacity="0" />
      </radialGradient>
      <linearGradient id="pc-gold" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#fff1b8" />
        <stop offset="0.55" stopColor="#d4a93f" />
        <stop offset="1" stopColor="#9c7826" />
      </linearGradient>
      <linearGradient id="pc-daura" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#fffaf0" />
        <stop offset="1" stopColor="#efdcab" />
      </linearGradient>
      <linearGradient id="pc-sari" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#d6283f" />
        <stop offset="1" stopColor="#8e1426" />
      </linearGradient>
      <linearGradient id="pc-hair-b" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#241613" />
        <stop offset="0.55" stopColor="#2c1b17" />
        <stop offset="1" stopColor="#8a5a40" />
      </linearGradient>
      <clipPath id="pc-topi-clip">
        <path d="M-35 -24 C-36 -40 -32 -56 -28 -62 Q0 -70 28 -62 C32 -56 36 -40 35 -24 Q0 -34 -35 -24Z" />
      </clipPath>
      <path id="pc-heart" d="M0 -6 C-9 -16 -22 -3 0 14 C22 -3 9 -16 0 -6 Z" />
    </defs>
  );
}

function Eye({ x, look, joy, bride }: { x: number; look: number; joy: boolean; bride?: boolean }) {
  const y = 2;
  if (joy) {
    return <path d={`M${x - 6} ${y + 2} Q${x} ${y - 6} ${x + 6} ${y + 2}`} stroke={C.ink} strokeWidth="2.6" strokeLinecap="round" fill="none" />;
  }
  const rx = bride ? 6.2 : 5.4;
  const ry = bride ? 5.6 : 4.9;
  const s = Math.sign(x) || 1;
  return (
    <g className="pc-eye">
      <ellipse cx={x} cy={y} rx={rx} ry={ry} fill="#fff" />
      <circle cx={x + look * 1.8} cy={y + 0.3} r={bride ? 4.3 : 3.7} fill="#2a1710" />
      <circle cx={x + look * 1.8 + 1.4} cy={y - 1.3} r="1.3" fill="#fff" />
      {bride ? (
        <path d={`M${x - s * 6.8} ${y - 0.5} Q${x} ${y - 7.6} ${x + s * 6.8} ${y - 0.5} M${x - s * 6.8} ${y - 0.5} l${-s * 3.2} -2.6`} stroke={C.ink} strokeWidth="2.2" strokeLinecap="round" fill="none" />
      ) : (
        <path d={`M${x - 6} ${y - 1} Q${x} ${y - 6.5} ${x + 6} ${y - 1}`} stroke={C.ink} strokeWidth="1.9" strokeLinecap="round" fill="none" />
      )}
    </g>
  );
}

function Mouth({ mood, bride }: { mood: Mood; bride?: boolean }) {
  const lip = bride ? '#c4566a' : '#8c3a35';
  if (mood === 'grin' || mood === 'joy') {
    return (
      <g>
        <path d="M-10.5 19.5 Q0 34 10.5 19.5 Q0 23 -10.5 19.5Z" fill={bride ? '#9c2f45' : '#8c2f2d'} />
        <path d="M-8.5 20.4 Q0 24.2 8.5 20.4 L7.6 23.2 Q0 26.6 -7.6 23.2Z" fill="#fff" />
        <path d="M-10.5 19.5 Q0 23 10.5 19.5" stroke={C.ink} strokeWidth="1.2" fill="none" opacity="0.6" />
      </g>
    );
  }
  if (bride) {
    return (
      <g>
        <path d="M-9.5 20 Q-4.5 17 0 19 Q4.5 17 9.5 20 Q0 32 -9.5 20Z" fill={lip} />
        <path d="M-9.5 20 Q0 24 9.5 20" stroke="#9c2f45" strokeWidth="1" fill="none" />
        <ellipse cx="-2.5" cy="25" rx="3" ry="1.1" fill="#fff" opacity="0.45" />
      </g>
    );
  }
  return <path d="M-8.5 21 Q0 28.5 8.5 21" stroke={lip} strokeWidth="2.6" strokeLinecap="round" fill="none" />;
}

/** Nishav. Drawn around (0,0); the face centre is at the origin, the top of the topi at about y=-66, the chin at y=39. */
export function GroomHead({ mood = 'smile', look = 0, shades = false }: HeadProps) {
  const joy = mood === 'joy';
  return (
    <g>
      <ellipse cx="-31" cy="4" rx="5" ry="7" fill={C.skinG} />
      <ellipse cx="31" cy="4" rx="5" ry="7" fill={C.skinG} />
      <path d="M-31 -8 C-31 -30 -17 -39 0 -39 C17 -39 31 -30 31 -8 C31 14 22 36 0 39 C-22 36 -31 14 -31 -8Z" fill={C.skinG} />
      <path d="M-25 21 Q0 41 25 21 Q0 33 -25 21Z" fill={C.skinGs} opacity="0.3" />
      {/* hair showing under the topi */}
      <path d="M-30 -9 C-32 -24 -20 -31 0 -31 C20 -31 32 -24 30 -9 C27 -18 14 -23 0 -23 C-14 -23 -27 -18 -30 -9Z" fill={C.hairG} />
      <ellipse cx="-21" cy="14" rx="6" ry="3.6" fill="#e98077" opacity="0.32" />
      <ellipse cx="21" cy="14" rx="6" ry="3.6" fill="#e98077" opacity="0.32" />
      {/* thick straight eyebrows */}
      <path d="M-22 -9 Q-13 -13.5 -5 -10" stroke={C.hairG} strokeWidth="3.8" strokeLinecap="round" fill="none" />
      <path d="M5 -10 Q13 -13.5 22 -9" stroke={C.hairG} strokeWidth="3.8" strokeLinecap="round" fill="none" />
      {shades ? (
        <g>
          <rect x="-23" y="-5" width="19.5" height="14" rx="5.5" fill="#15151a" />
          <rect x="3.5" y="-5" width="19.5" height="14" rx="5.5" fill="#15151a" />
          <path d="M-3.5 0 Q0 -2 3.5 0" stroke="#15151a" strokeWidth="2" fill="none" />
          <path d="M-20 -2 l5 0 M7 -2 l5 0" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" opacity="0.55" />
        </g>
      ) : (
        <g>
          <Eye x={-13} look={look} joy={joy} />
          <Eye x={13} look={look} joy={joy} />
        </g>
      )}
      <path d="M0.5 6 L-1.5 13.5 Q1 15.5 4 13.3" stroke={C.skinGs} strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <Mouth mood={mood} />
      <ellipse cx="0" cy="-14" rx="2.4" ry="3" fill="#d1202f" />
      {/* Dhaka topi */}
      <path d="M-35 -24 C-36 -40 -32 -56 -28 -62 Q0 -70 28 -62 C32 -56 36 -40 35 -24 Q0 -34 -35 -24Z" fill="#34303c" />
      <g clipPath="url(#pc-topi-clip)">
        <path d="M-40 -56 l6 -7 6 7 6 -7 6 7 6 -7 6 7 6 -7 6 7 6 -7 6 7 6 -7 6 7 6 -7 6 7" stroke="#e0b030" strokeWidth="3" fill="none" strokeLinejoin="round" />
        <path d="M-40 -47 l6 -7 6 7 6 -7 6 7 6 -7 6 7 6 -7 6 7 6 -7 6 7 6 -7 6 7 6 -7 6 7" stroke="#d1313f" strokeWidth="3.4" fill="none" strokeLinejoin="round" />
        <path d="M-40 -38 l6 -7 6 7 6 -7 6 7 6 -7 6 7 6 -7 6 7 6 -7 6 7 6 -7 6 7 6 -7 6 7" stroke="#3d6fb6" strokeWidth="3" fill="none" strokeLinejoin="round" />
        <path d="M-40 -30 l6 -6 6 6 6 -6 6 6 6 -6 6 6 6 -6 6 6 6 -6 6 6 6 -6 6 6 6 -6 6 6" stroke="#f3ead2" strokeWidth="2" fill="none" strokeLinejoin="round" />
        <path d="M-30 -66 Q0 -76 30 -66 L30 -56 Q0 -64 -30 -56Z" fill="#fff" opacity="0.1" />
      </g>
      <path d="M-35 -24 Q0 -34 35 -24" stroke="url(#pc-gold)" strokeWidth="3" strokeLinecap="round" fill="none" />
    </g>
  );
}

/** Ankita. Same origin convention as GroomHead. */
export function BrideHead({ mood = 'smile', look = 0, part = 'front' }: HeadProps & { part?: 'back' | 'front' }) {
  const joy = mood === 'joy';
  if (part === 'back') {
    /* long hair behind the shoulders, lighter brown at the ends */
    return <path d="M-39 -6 C-46 -42 -22 -58 0 -58 C22 -58 46 -42 39 -6 C45 22 42 54 36 66 L-36 66 C-42 54 -45 22 -39 -6Z" fill="url(#pc-hair-b)" />;
  }
  return (
    <g>
      <path d="M-34 -6 C-34 -30 -18 -38 0 -38 C18 -38 34 -30 34 -6 C34 18 22 37 0 39 C-22 37 -34 18 -34 -6Z" fill={C.skinB} />
      {/* front hair, centre parting */}
      <path d="M-35 -6 C-36 -32 -18 -45 0 -44 C18 -45 36 -32 35 -6 C30 -24 16 -33 1.5 -33 L0 -36 L-1.5 -33 C-16 -33 -30 -24 -35 -6Z" fill={C.hairB} />
      {/* red pallu worn over the head, gold border */}
      <path d="M-42 8 C-47 -44 -22 -62 0 -62 C22 -62 47 -44 42 8 L36 14 C38 -22 26 -41 0 -45 C-26 -41 -38 -22 -36 14Z" fill="#c4263c" />
      <path d="M-36 14 C-38 -22 -26 -41 0 -45 C26 -41 38 -22 36 14" stroke="url(#pc-gold)" strokeWidth="2.8" fill="none" />
      <path d="M-42 8 C-47 -44 -22 -62 0 -62 C22 -62 47 -44 42 8" stroke="#8e1426" strokeWidth="1.2" fill="none" opacity="0.6" />
      <ellipse cx="-22" cy="15" rx="7" ry="4.2" fill="#ee7b7b" opacity="0.42" />
      <ellipse cx="22" cy="15" rx="7" ry="4.2" fill="#ee7b7b" opacity="0.42" />
      {/* maang tika + tika */}
      <path d="M0 -45 L0 -29" stroke={C.gold} strokeWidth="1.5" />
      <circle cx="0" cy="-26.5" r="3" fill="url(#pc-gold)" />
      <circle cx="0" cy="-26.5" r="1.2" fill="#d1202f" />
      <ellipse cx="0" cy="-14" rx="2.7" ry="3.2" fill="#d1202f" />
      {/* arched eyebrows */}
      <path d="M-24 -9.5 Q-15 -17.5 -5 -12.5" stroke={C.hairB} strokeWidth="3" strokeLinecap="round" fill="none" />
      <path d="M5 -12.5 Q15 -17.5 24 -9.5" stroke={C.hairB} strokeWidth="3" strokeLinecap="round" fill="none" />
      <Eye x={-13.5} look={look} joy={joy} bride />
      <Eye x={13.5} look={look} joy={joy} bride />
      <path d="M0 8 Q-2.6 13.4 0 14.3 Q2.8 14.4 2.4 12" stroke={C.skinBs} strokeWidth="1.8" strokeLinecap="round" fill="none" />
      <circle cx="4" cy="12.6" r="1.4" fill="url(#pc-gold)" />
      <Mouth mood={mood} bride />
      {/* jhumka earrings */}
      {[-35, 35].map((x) => (
        <g key={x} transform={`translate(${x} 13)`}>
          <circle r="3.2" fill="url(#pc-gold)" />
          <path d="M-3.4 3 Q0 13 3.4 3Z" fill="url(#pc-gold)" />
          <circle cy="14" r="2.3" fill="#fff" stroke={C.gold} strokeWidth="0.8" />
        </g>
      ))}
    </g>
  );
}

/** One arm: a rounded sleeve and a hand, with optional bangles (Ankita) or a watch (Nishav). */
export function Arm({ d, sleeve, hand, skin, bangles, watch, className }: { d: string; sleeve: string; hand: [number, number]; skin: string; bangles?: boolean; watch?: boolean; className?: string }): ReactNode {
  return (
    <g className={className}>
      <path d={d} stroke={sleeve} strokeWidth="15" strokeLinecap="round" fill="none" />
      <circle cx={hand[0]} cy={hand[1]} r="8.4" fill={skin} />
      {bangles && (
        <g fill="none" strokeWidth="2.2">
          <circle cx={hand[0]} cy={hand[1]} r="9.4" stroke="#c0213a" strokeDasharray="3 3.2" />
          <circle cx={hand[0]} cy={hand[1]} r="9.4" stroke="#2f8f5b" strokeDasharray="3 3.2" strokeDashoffset="3.2" />
          <circle cx={hand[0]} cy={hand[1]} r="11.2" stroke={C.gold} strokeWidth="1.6" />
        </g>
      )}
      {watch && (
        <g>
          <circle cx={hand[0]} cy={hand[1]} r="9.6" fill="none" stroke="#c9a84a" strokeWidth="2.6" />
          <circle cx={hand[0] + 6} cy={hand[1] - 6} r="3.4" fill="#2f4d86" stroke="#e6c765" strokeWidth="1.2" />
        </g>
      )}
    </g>
  );
}

/** Nishav's torso: daura (cream), maroon istakot waistcoat, suruwal. cx = centre x. Legs are separate so they can walk. */
export function GroomTorso({ cx }: { cx: number }) {
  return (
    <g>
      <rect x={cx - 8} y="156" width="16" height="20" rx="6" fill={C.skinGs} />
      <path d={`M${cx - 37} 186 Q${cx} 166 ${cx + 37} 186 L${cx + 44} 282 Q${cx} 295 ${cx - 44} 282Z`} fill="url(#pc-daura)" stroke={C.gold} strokeWidth="2" />
      <path d={`M${cx - 37} 186 Q${cx} 166 ${cx + 37} 186 L${cx + 36} 252 Q${cx} 264 ${cx - 36} 252Z`} fill={C.maroon} />
      <path d={`M${cx - 15} 172 L${cx} 216 L${cx + 15} 172Z`} fill="url(#pc-daura)" />
      <path d={`M${cx - 37} 186 Q${cx} 166 ${cx + 37} 186 M${cx - 15} 172 L${cx} 216 L${cx + 15} 172`} stroke={C.gold} strokeWidth="1.8" fill="none" />
      {[212, 226, 240].map((y) => (
        <circle key={y} cx={cx} cy={y + 8} r="2.4" fill="url(#pc-gold)" />
      ))}
      <path d={`M${cx - 36} 252 Q${cx} 264 ${cx + 36} 252`} stroke={C.gold} strokeWidth="1.8" fill="none" />
      <path d={`M${cx - 6} 174 L${cx + 18} 205`} stroke={C.gold} strokeWidth="1.4" opacity="0.7" fill="none" />
    </g>
  );
}

export function GroomLeg({ x, className }: { x: number; className?: string }) {
  return (
    <g className={className}>
      <rect x={x - 8.5} y="276" width="17" height="30" rx="6" fill="#f3e6c4" stroke="#e0cc98" strokeWidth="1" />
      <path d={`M${x - 8} 292 Q${x} 296 ${x + 8} 292`} stroke="#d9c58f" strokeWidth="1.2" fill="none" />
      <path d={`M${x - 12} 306 q12 -8 24 0 v7 h-24z`} fill={C.maroon} stroke={C.gold} strokeWidth="1" />
    </g>
  );
}

function potey(cx: number): ReactNode {
  const pts = Array.from({ length: 9 }, (_, i) => {
    const t = i / 8;
    const x = (1 - t) * (1 - t) * (cx - 19) + 2 * (1 - t) * t * cx + t * t * (cx + 19);
    const y = (1 - t) * (1 - t) * 178 + 2 * (1 - t) * t * 210 + t * t * 178;
    return [x, y] as const;
  });
  return (
    <g>
      <path d={`M${cx - 19} 178 Q${cx} 210 ${cx + 19} 178`} stroke={C.gold} strokeWidth="2" fill="none" />
      {pts.map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r={i % 2 ? 2.2 : 2.7} fill={i % 2 ? '#2f8f5b' : 'url(#pc-gold)'} />
      ))}
      <path d={`M${cx - 6} 196 L${cx} 207 L${cx + 6} 196Z`} fill="url(#pc-gold)" />
      <circle cx={cx} cy="208" r="3.2" fill="#d1202f" stroke={C.gold} strokeWidth="1" />
    </g>
  );
}

/** Ankita's torso: red blouse, red sari with a gold border, pallu across the shoulder, potey necklace. */
export function BrideTorso({ cx }: { cx: number }) {
  return (
    <g>
      <rect x={cx - 8} y="156" width="16" height="20" rx="6" fill={C.skinBs} />
      <g className="pc-skirt">
        <path d={`M${cx - 36} 210 Q${cx} 222 ${cx + 36} 210 L${cx + 56} 298 Q${cx} 316 ${cx - 56} 298Z`} fill="url(#pc-sari)" stroke={C.gold} strokeWidth="2" />
        <path d={`M${cx - 56} 292 Q${cx} 310 ${cx + 56} 292`} stroke="url(#pc-gold)" strokeWidth="7" fill="none" />
        <path d={`M${cx - 50} 266 Q${cx} 282 ${cx + 50} 266`} stroke={C.gold} strokeWidth="1.8" strokeDasharray="2 5" strokeLinecap="round" fill="none" />
        {[-14, 0, 14].map((o) => (
          <path key={o} d={`M${cx + o} 222 L${cx + o * 1.9} 296`} stroke="#f6e3a1" strokeWidth="1" opacity="0.45" fill="none" />
        ))}
      </g>
      <path d={`M${cx - 34} 187 Q${cx} 170 ${cx + 34} 187 L${cx + 36} 216 Q${cx} 226 ${cx - 36} 216Z`} fill="#a81a30" stroke={C.gold} strokeWidth="1.6" />
      <path d={`M${cx - 30} 181 Q${cx + 20} 196 ${cx + 46} 262 L${cx + 30} 272 Q${cx + 8} 220 ${cx - 30} 202Z`} fill="#f2d98a" opacity="0.94" stroke="#c29a3e" strokeWidth="1.4" />
      <path d={`M${cx - 26} 190 Q${cx + 16} 204 ${cx + 38} 258`} stroke="#c4263c" strokeWidth="2" strokeDasharray="1 5" strokeLinecap="round" fill="none" />
      {potey(cx)}
    </g>
  );
}

export function BrideFeet({ cx, className }: { cx: number; className?: string }) {
  return (
    <g className={className}>
      <ellipse cx={cx - 14} cy="312" rx="11" ry="5" fill={C.maroon} stroke={C.gold} strokeWidth="1" />
      <ellipse cx={cx + 14} cy="312" rx="11" ry="5" fill={C.maroon} stroke={C.gold} strokeWidth="1" />
    </g>
  );
}

export const Heart = ({ x, y, s, fill, className, delay }: { x: number; y: number; s: number; fill: string; className?: string; delay?: string }) => (
  <use href="#pc-heart" className={className} style={delay ? ({ animationDelay: delay } as React.CSSProperties) : undefined} transform={`translate(${x} ${y}) scale(${s})`} fill={fill} />
);

import type { CSSProperties, ReactNode } from 'react';
import { C } from './palette';
import { Arm, BrideFeet, BrideHead, BrideTorso, Defs, GroomHead, GroomLeg, GroomTorso } from './parts';

import type { Scene } from './sceneMeta';

const G = C.skinG;
const B = C.skinB;
const SLEEVE_G = '#fff0c8';
const SLEEVE_B = '#a81a30';

const Head = ({ x, y, r = 0, cls, children }: { x: number; y: number; r?: number; cls: string; children: ReactNode }) => (
  <g transform={`translate(${x} ${y}) rotate(${r})`}>
    <g className={cls}>{children}</g>
  </g>
);

function Sparkles() {
  return (
    <g fill="#fff1b8">
      <path className="pc-spark" style={{ animationDelay: '0s' }} d="M36 90 l3 8 8 3 -8 3 -3 8 -3 -8 -8 -3 8 -3z" />
      <path className="pc-spark" style={{ animationDelay: '0.9s' }} d="M284 76 l2.5 6.5 6.5 2.5 -6.5 2.5 -2.5 6.5 -2.5 -6.5 -6.5 -2.5 6.5 -2.5z" />
      <path className="pc-spark" style={{ animationDelay: '1.7s' }} d="M292 196 l2 5 5 2 -5 2 -2 5 -2 -5 -5 -2 5 -2z" />
      <path className="pc-spark" style={{ animationDelay: '0.5s' }} d="M22 206 l2 5 5 2 -5 2 -2 5 -2 -5 -5 -2 5 -2z" />
    </g>
  );
}

function FloatingHearts({ x, y, still }: { x: number; y: number; still?: boolean }) {
  if (still) return null;
  const v = (dx: number, delay: string, s: number, fill: string) => (
    <use href="#pc-heart" className="pc-float" style={{ '--x0': `${x}px`, '--y0': `${y}px`, '--x1': `${x + dx}px`, '--y1': `${y - 90}px`, '--s': s, animationDelay: delay } as CSSProperties} fill={fill} />
  );
  return (
    <g>
      {v(0, '0s', 0.5, '#e0445a')}
      {v(-16, '1.3s', 0.38, '#f08a99')}
      {v(18, '2.4s', 0.42, '#d9b65c')}
    </g>
  );
}

const CONFETTI = ['#d9b65c', '#d1313f', '#f3ead2', '#3d6fb6', '#e0b030', '#e0445a'];
function Confetti({ still }: { still?: boolean }) {
  if (still) return null;
  return (
    <g>
      {Array.from({ length: 22 }, (_, i) => (
        <rect
          key={i}
          className="pc-confetti"
          width="5"
          height="8"
          rx="1"
          fill={CONFETTI[i % CONFETTI.length]}
          style={{ '--x0': `${(i * 37) % 300 + 10}px`, '--x1': `${((i * 37) % 300) + 10 + ((i % 5) - 2) * 14}px`, animationDelay: `${(i % 11) * 0.23}s`, animationDuration: `${2.6 + (i % 4) * 0.4}s` } as CSSProperties}
        />
      ))}
    </g>
  );
}

function Ground({ walking }: { walking?: boolean }) {
  return (
    <g>
      <ellipse cx="160" cy="318" rx="112" ry="9" fill="#000" opacity="0.28" className={walking ? 'pc-shadow' : undefined} />
      {walking && (
        <g className="pc-scroll" opacity="0.9">
          {Array.from({ length: 11 }, (_, i) => (
            <g key={i} transform={`translate(${i * 40 - 40} 322)`}>
              <circle r="4.4" fill="#f2a413" />
              <circle r="2" fill="#fff1a8" />
              <path d="M0 4 L0 8" stroke="#2f7a4d" strokeWidth="1.4" />
            </g>
          ))}
        </g>
      )}
    </g>
  );
}

export function Stage({ children, label, crop = 'full', walking }: { children: ReactNode; label: string; crop?: 'full' | 'heads'; walking?: boolean }) {
  return (
    <svg viewBox={crop === 'heads' ? '40 36 240 190' : '0 0 320 330'} className={crop === 'heads' ? 'pc pc-crop' : 'pc'} role="img" aria-label={label} xmlns="http://www.w3.org/2000/svg">
      <Defs />
      <ellipse cx="160" cy="170" rx="150" ry="150" fill="url(#pc-glow)" />
      <Ground walking={walking} />
      <Sparkles />
      {children}
    </svg>
  );
}

/* ------------------------------------------------------------------ scenes */
/** `still` removes the floating hearts and confetti, so the picture can be drawn onto a card (PNG) as it is. */
export interface SceneProps {
  still?: boolean;
}

const BigHeart = ({ y }: { y: number }) => (
  <g className="pc-beat">
    <use href="#pc-heart" fill="#e0445a" stroke="#fff1b8" strokeWidth="1.4" transform={`translate(160 ${y}) scale(0.9)`} />
  </g>
);

/** Standing, holding hands. */
export function HandsScene({ still }: SceneProps) {
  return (
    <g className="pc-bob">
      <GroomLeg x={88} />
      <GroomLeg x={108} />
      <Head x={222} y={126} cls="pc-head-r"><BrideHead part="back" /></Head>
      <GroomTorso cx={98} />
      <BrideTorso cx={222} />
      <BrideFeet cx={222} />
      <Arm d="M64 194 Q48 228 55 262" sleeve={SLEEVE_G} hand={[55, 263]} skin={G} watch />
      <Arm d="M256 198 Q272 228 265 262" sleeve={SLEEVE_B} hand={[265, 263]} skin={B} bangles />
      <Head x={98} y={126} cls="pc-head-l"><GroomHead mood="smile" look={1} /></Head>
      <Head x={222} y={126} cls="pc-head-r"><BrideHead mood="smile" look={-1} /></Head>
      <Arm d="M132 196 Q148 222 157 235" sleeve={SLEEVE_G} hand={[157, 238]} skin={G} />
      <Arm d="M188 198 Q172 222 165 235" sleeve={SLEEVE_B} hand={[165, 239]} skin={B} bangles className="pc-hands" />
      <FloatingHearts x={161} y={220} still={still} />
      <BigHeart y={56} />
    </g>
  );
}

/** Smiling at each other, hands held at the chest. */
export function SmileScene({ still }: SceneProps) {
  return (
    <g className="pc-bob">
      <GroomLeg x={102} />
      <GroomLeg x={122} />
      <Head x={208} y={128} r={-4} cls="pc-head-r"><BrideHead part="back" /></Head>
      <GroomTorso cx={112} />
      <BrideTorso cx={208} />
      <BrideFeet cx={208} />
      <Arm d="M78 194 Q62 226 69 258" sleeve={SLEEVE_G} hand={[69, 259]} skin={G} watch />
      <Arm d="M242 198 Q258 226 252 258" sleeve={SLEEVE_B} hand={[252, 259]} skin={B} bangles />
      <Head x={112} y={128} r={4} cls="pc-head-l"><GroomHead mood="grin" look={1} /></Head>
      <Head x={208} y={128} r={-4} cls="pc-head-r"><BrideHead mood="joy" /></Head>
      <Arm d="M146 196 Q158 216 157 234" sleeve={SLEEVE_G} hand={[157, 237]} skin={G} />
      <Arm d="M174 198 Q164 216 164 234" sleeve={SLEEVE_B} hand={[164, 238]} skin={B} bangles className="pc-hands" />
      <FloatingHearts x={160} y={150} still={still} />
      <BigHeart y={40} />
    </g>
  );
}

/** Walking together, hand in hand. */
export function WalkScene({ still }: SceneProps) {
  return (
    <g className="pc-bob-fast">
      <GroomLeg x={88} className="pc-leg-a" />
      <GroomLeg x={108} className="pc-leg-b" />
      <Head x={222} y={126} cls="pc-head-r"><BrideHead part="back" /></Head>
      <GroomTorso cx={98} />
      <BrideTorso cx={222} />
      <BrideFeet cx={222} className="pc-feet" />
      <Arm d="M64 194 Q48 228 55 262" sleeve={SLEEVE_G} hand={[55, 263]} skin={G} watch className="pc-swing-l" />
      <Arm d="M256 198 Q272 228 265 262" sleeve={SLEEVE_B} hand={[265, 263]} skin={B} bangles className="pc-swing-r" />
      <Head x={98} y={126} cls="pc-head-l"><GroomHead mood="smile" /></Head>
      <Head x={222} y={126} cls="pc-head-r"><BrideHead mood="smile" /></Head>
      <Arm d="M132 196 Q148 222 157 235" sleeve={SLEEVE_G} hand={[157, 238]} skin={G} />
      <Arm d="M188 198 Q172 222 165 235" sleeve={SLEEVE_B} hand={[165, 239]} skin={B} bangles />
      <FloatingHearts x={161} y={220} still={still} />
    </g>
  );
}

/** Jumping for joy, arms up, confetti. Nishav wears his sunglasses. */
export function CelebrateScene({ still }: SceneProps) {
  return (
    <g>
      <Confetti still={still} />
      <g className="pc-jump">
        <GroomLeg x={88} />
        <GroomLeg x={108} />
        <Head x={222} y={126} cls="pc-head-r"><BrideHead part="back" /></Head>
        <GroomTorso cx={98} />
        <BrideTorso cx={222} />
        <BrideFeet cx={222} />
        <Arm d="M64 192 Q43 162 37 124" sleeve={SLEEVE_G} hand={[37, 120]} skin={G} watch className="pc-wave-l" />
        <Arm d="M256 196 Q277 164 283 126" sleeve={SLEEVE_B} hand={[283, 122]} skin={B} bangles className="pc-wave-r" />
        <Head x={98} y={126} cls="pc-head-l"><GroomHead mood="grin" shades /></Head>
        <Head x={222} y={126} cls="pc-head-r"><BrideHead mood="joy" /></Head>
        <Arm d="M132 196 Q148 208 157 218" sleeve={SLEEVE_G} hand={[157, 221]} skin={G} />
        <Arm d="M188 198 Q172 208 165 218" sleeve={SLEEVE_B} hand={[165, 222]} skin={B} bangles className="pc-hands" />
      </g>
      <BigHeart y={44} />
    </g>
  );
}

/** Arm around her, her head on his shoulder. */
export function RomanceScene({ still }: SceneProps) {
  return (
    <g className="pc-bob">
      <GroomLeg x={104} />
      <GroomLeg x={124} />
      <Arm d="M146 194 Q196 168 238 198" sleeve={SLEEVE_G} hand={[239, 201]} skin={G} />
      <Head x={202} y={131} r={-10} cls="pc-head-r"><BrideHead part="back" /></Head>
      <GroomTorso cx={114} />
      <BrideTorso cx={208} />
      <BrideFeet cx={208} />
      <Arm d="M80 196 Q58 218 76 246" sleeve={SLEEVE_G} hand={[82, 248]} skin={G} watch />
      <Head x={202} y={131} r={-10} cls="pc-head-r"><BrideHead mood="joy" /></Head>
      <Head x={114} y={125} r={6} cls="pc-head-l"><GroomHead mood="smile" look={1} /></Head>
      <Arm d="M178 204 Q160 214 148 224" sleeve={SLEEVE_B} hand={[145, 226]} skin={B} bangles className="pc-hands" />
      <FloatingHearts x={158} y={112} still={still} />
      <BigHeart y={40} />
    </g>
  );
}

export const SCENE_COMPONENTS: Record<Scene, (p: SceneProps) => ReactNode> = {
  hands: HandsScene,
  smile: SmileScene,
  walk: WalkScene,
  celebrate: CelebrateScene,
  romance: RomanceScene,
};

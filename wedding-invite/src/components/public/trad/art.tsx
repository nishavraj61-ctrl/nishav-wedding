import type { CSSProperties } from 'react';

/** Gold artwork for the traditional card as inline SVG (real vector elements, colours from CSS variables). */

function spiralPath(cx: number, cy: number, r0: number, turns: number, dir: 1 | -1, rot: number): string {
  const steps = 60;
  let d = '';
  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * turns * Math.PI * 2;
    const r = r0 * (1 - (i / steps) * 0.92);
    d += `${i === 0 ? 'M' : 'L'}${(cx + Math.cos(dir * t + rot) * r).toFixed(1)} ${(cy + Math.sin(dir * t + rot) * r).toFixed(1)} `;
  }
  return d;
}
const leafPath = (x: number, y: number, len: number, ang: number) => ({ x, y, len, ang });

/** One ornate corner flourish, top-left; the parent flips it with CSS scale. */
export function Corner({ className = '', style }: { className?: string; style?: CSSProperties }) {
  const leaves = [leafPath(92, 92, 52, Math.PI / 4), leafPath(120, 44, 34, Math.PI / 8), leafPath(44, 120, 34, Math.PI * 0.36)];
  return (
    <svg viewBox="0 0 250 250" className={className} style={style} aria-hidden="true" focusable="false">
      <g fill="none" stroke="currentColor" strokeLinecap="round">
        <path d="M14 240 C14 120 40 40 150 14" strokeWidth="5" />
        <path d="M36 190 C36 110 70 60 140 36" strokeWidth="3" />
        <path d={spiralPath(64, 64, 42, 1.6, 1, Math.PI * 0.9)} strokeWidth="3.5" />
        <path d={spiralPath(170, 30, 24, 1.4, -1, Math.PI)} strokeWidth="3.5" />
        <path d={spiralPath(30, 170, 24, 1.4, 1, -Math.PI / 2)} strokeWidth="3.5" />
      </g>
      <g fill="currentColor">
        {leaves.map((l, i) => (
          <path key={i} d={`M0 0 Q${l.len * 0.5} ${-l.len * 0.32} ${l.len} 0 Q${l.len * 0.5} ${l.len * 0.32} 0 0 Z`} transform={`translate(${l.x} ${l.y}) rotate(${(l.ang * 180) / Math.PI})`} />
        ))}
        {([[18, 18, 11], [100, 16, 6], [16, 100, 6], [210, 18, 5], [18, 210, 5]] as const).map(([cx, cy, r]) => (
          <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r={r} />
        ))}
      </g>
    </svg>
  );
}

export function Divider({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 400 30" className={className} aria-hidden="true" focusable="false">
      <g fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
        <path d="M166 15 C130 -1 110 31 80 15" />
        <path d="M234 15 C270 -1 290 31 320 15" />
      </g>
      <g fill="currentColor">
        <path d="M200 1 L214 15 L200 29 L186 15 Z" />
        <circle cx="70" cy="15" r="3.5" />
        <circle cx="330" cy="15" r="3.5" />
      </g>
    </svg>
  );
}

export function Lotus({ className = '' }: { className?: string }) {
  const petals = [-3, -2, -1, 0, 1, 2, 3].map((i) => {
    const a = -Math.PI / 2 + i * 0.42;
    const r = 62;
    return { x: 100 + Math.cos(a) * r, y: 100 + Math.sin(a) * r, deg: (a * 180) / Math.PI, o: i === 0 ? 1 : 0.85 };
  });
  return (
    <svg viewBox="0 0 200 200" className={className} aria-hidden="true" focusable="false">
      <g fill="currentColor">
        {petals.map((p, i) => (
          <path key={i} d="M0 0 Q18.6 -10.5 38.4 0 Q18.6 10.5 0 0 Z" transform={`translate(${p.x} ${p.y}) rotate(${p.deg})`} opacity={p.o} />
        ))}
      </g>
      <circle cx="100" cy="100" r="48" fill="none" stroke="currentColor" strokeWidth="3" />
    </svg>
  );
}

export function Kalash({ className = '' }: { className?: string }) {
  const leaves = [-2.2, -1.9, -1.57, -1.24, -0.94].map((a, i) => ({ a, l: [46, 58, 64, 58, 46][i] }));
  return (
    <svg viewBox="-70 -140 140 146" className={className} aria-hidden="true" focusable="false">
      <g fill="currentColor">
        <path d="M-30 -62 C-62 -50 -58 -6 -26 0 L26 0 C58 -6 62 -50 30 -62 Z" />
        <rect x="-34" y="-74" width="68" height="12" />
        {leaves.map(({ a, l }, i) => (
          <path key={i} d={`M0 0 Q${l * 0.22} ${-l * 0.5} 0 ${-l} Q${-l * 0.22} ${-l * 0.5} 0 0`} transform={`translate(0 -72) rotate(${((a + Math.PI / 2) * 180) / Math.PI})`} />
        ))}
        <ellipse cx="0" cy="-92" rx="17" ry="21" />
      </g>
    </svg>
  );
}

export function Heart({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="-100 -90 200 190" className={className} aria-hidden="true" focusable="false">
      <g fill="none" stroke="currentColor" strokeLinejoin="round">
        <path d="M0 80 C-96 -8 -50 -95 0 -32 C50 -95 96 -8 0 80 Z" strokeWidth="5" />
        <path d="M0 62 C-80 -6 -44 -78 0 -24 C44 -78 80 -6 0 62 Z" strokeWidth="2" />
      </g>
    </svg>
  );
}

/** Gold profile facing right (`flip` mirrors it so both look toward the centre). */
export function Profile({ groom, flip, className = '' }: { groom: boolean; flip?: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 200 330" className={className} style={flip ? { transform: 'scaleX(-1)' } : undefined} aria-hidden="true" focusable="false">
      <g fill="currentColor">
        <path d="M6 330 C14 280 66 262 84 232 C70 205 58 178 56 146 C50 92 74 52 118 50 C152 48 170 78 168 106 L171 112 C180 122 183 126 176 131 C172 134 176 138 171 141 C175 147 172 153 166 155 C168 164 160 174 150 178 C147 200 150 222 158 238 C176 256 192 288 200 330 Z" />
        {groom ? (
          <path d="M48 112 L54 40 C90 22 138 24 172 40 L176 72 L166 92 C130 84 92 88 52 112 Z" />
        ) : (
          <>
            <ellipse cx="40" cy="96" rx="34" ry="38" />
            <path d="M60 70 C100 30 160 40 172 92 L164 96 C150 60 104 56 66 90 Z" />
          </>
        )}
      </g>
      <g fill="none" stroke="var(--tc-bg)" strokeWidth="3" strokeLinecap="round">
        {groom ? [0, 1, 2, 3].map((i) => <path key={i} d={`M${62 + i * 28} 38 L${60 + i * 28} ${94 - i * 3}`} />) : <path d="M40 66 C34 90 34 110 42 128" />}
        <path d="M90 262 C120 296 160 292 188 262" />
      </g>
      {!groom && (
        <g fill="var(--tc-bg)">
          <circle cx="168" cy="100" r="2.6" />
          <circle cx="96" cy="168" r="5" />
        </g>
      )}
    </svg>
  );
}

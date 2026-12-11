import { useMemo, type CSSProperties } from 'react';

const COLORS: [string, string][] = [
  ['#f6a623', '#e8741a'],
  ['#fbc531', '#f08a1c'],
  ['#e0475b', '#9b1c2e'],
  ['#ffd479', '#e8941a'],
];

/** Small deterministic random generator so petals look the same on every render. */
function lcg(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

interface Props {
  count?: number;
  seed?: number;
  /** How far a petal falls, e.g. "110vh" or "700px". */
  fall?: string;
  loop?: boolean;
}

/** Falling marigold and rose petals. Fills its (relative/absolute/fixed) parent. */
export default function Petals({ count = 26, seed = 7, fall = '110vh', loop = false }: Props) {
  const items = useMemo(() => {
    const r = lcg(seed);
    return Array.from({ length: count }, (_, i) => ({
      left: r() * 100,
      size: 9 + r() * 11,
      dur: 5 + r() * 5,
      delay: r() * 3.2,
      dx: (r() - 0.5) * 180,
      c: COLORS[i % COLORS.length],
    }));
  }, [count, seed]);

  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      {items.map((p, i) => (
        <span
          key={i}
          className="petal"
          style={
            {
              left: `${p.left}%`,
              '--s': `${p.size}px`,
              '--dur': `${p.dur}s`,
              '--delay': `${p.delay}s`,
              '--dx': `${p.dx}px`,
              '--fall': fall,
              '--iter': loop ? 'infinite' : '1',
              '--c1': p.c[0],
              '--c2': p.c[1],
            } as CSSProperties
          }
        />
      ))}
    </div>
  );
}

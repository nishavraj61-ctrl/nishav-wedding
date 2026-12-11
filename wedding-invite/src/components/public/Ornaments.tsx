interface P {
  className?: string;
}

function ring(count: number, inner: number, outer: number, width: number) {
  const mid = (inner + outer) / 2;
  return Array.from({ length: count }, (_, i) => (
    <path
      key={`${inner}-${i}`}
      transform={`rotate(${(360 / count) * i} 200 200)`}
      d={`M200 ${200 - inner} Q${200 + width} ${200 - mid} 200 ${200 - outer} Q${200 - width} ${200 - mid} 200 ${200 - inner}Z`}
    />
  ));
}

/** Large line-art mandala. Colour comes from the parent's text colour. */
export function Mandala({ className = '' }: P) {
  const dots = Array.from({ length: 48 }, (_, i) => {
    const a = (Math.PI * 2 * i) / 48;
    return <circle key={i} cx={200 + 140 * Math.cos(a)} cy={200 + 140 * Math.sin(a)} r="1.6" fill="currentColor" stroke="none" />;
  });
  return (
    <svg viewBox="0 0 400 400" className={className} fill="none" stroke="currentColor" strokeWidth="0.8" aria-hidden="true">
      <circle cx="200" cy="200" r="198" strokeWidth="0.6" />
      <circle cx="200" cy="200" r="190" strokeWidth="0.4" />
      {ring(24, 150, 188, 16)}
      {ring(16, 108, 152, 20)}
      {ring(12, 66, 112, 18)}
      {ring(8, 28, 70, 14)}
      <circle cx="200" cy="200" r="18" />
      <circle cx="200" cy="200" r="6" fill="currentColor" />
      {dots}
    </svg>
  );
}

/** Decorative frame corner (rotate with CSS for the other corners). */
export function CornerOrnament({ className = '' }: P) {
  return (
    <svg viewBox="0 0 120 120" className={className} fill="none" stroke="currentColor" strokeWidth="1" aria-hidden="true">
      <path d="M2 118V34Q2 2 34 2H118" />
      <path d="M12 118V38Q12 12 38 12H118" strokeWidth="0.5" />
      <path d="M34 16Q46 34 34 52Q22 34 34 16Z" />
      <path d="M16 34Q34 22 52 34Q34 46 16 34Z" />
      <circle cx="34" cy="34" r="3.5" fill="currentColor" />
      <circle cx="62" cy="7" r="1.8" fill="currentColor" stroke="none" />
      <circle cx="7" cy="62" r="1.8" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function Lotus({ className = '' }: P) {
  return (
    <svg viewBox="0 0 48 32" className={className} fill="none" stroke="currentColor" strokeWidth="1.1" aria-hidden="true">
      <path d="M24 2C30 10 30 20 24 28C18 20 18 10 24 2Z" />
      <path d="M24 28C14 27 6 21 3 10C12 11 20 17 24 28Z" />
      <path d="M24 28C34 27 42 21 45 10C36 11 28 17 24 28Z" />
      <path d="M24 28C17 30 10 29 6 25M24 28C31 30 38 29 42 25" strokeWidth="0.8" />
    </svg>
  );
}

/** Thin gold line with a lotus in the middle. */
export function GoldDivider({ className = '' }: P) {
  return (
    <div className={`flex items-center justify-center gap-3 text-gold-500 ${className}`} aria-hidden="true">
      <span className="h-px w-14 bg-gradient-to-r from-transparent to-gold-500 sm:w-24" />
      <span className="h-1.5 w-1.5 rotate-45 bg-gold-500" />
      <Lotus className="h-6 w-9" />
      <span className="h-1.5 w-1.5 rotate-45 bg-gold-500" />
      <span className="h-px w-14 bg-gradient-to-l from-transparent to-gold-500 sm:w-24" />
    </div>
  );
}

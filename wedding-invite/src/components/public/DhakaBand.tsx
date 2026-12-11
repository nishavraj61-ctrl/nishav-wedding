import { DHAKA_URL } from '../../lib/ornamentSvg';

/** Thin Dhaka-pattern border used between sections. */
export default function DhakaBand({ className = '' }: { className?: string }) {
  return (
    <div
      className={`h-[18px] w-full ${className}`}
      style={{ backgroundImage: DHAKA_URL, backgroundRepeat: 'repeat-x', backgroundSize: '28px 18px' }}
      aria-hidden="true"
    />
  );
}

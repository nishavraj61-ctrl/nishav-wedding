import type { CSSProperties } from 'react';
import { GARLAND_URL, VALANCE_URL } from '../../lib/ornamentSvg';

interface Props {
  className?: string;
  style?: CSSProperties;
  sway?: boolean;
}

/** Gold velvet valance with a hanging marigold garland (toran) across the full width. */
export default function Toran({ className = '', style, sway = false }: Props) {
  return (
    <div className={`pointer-events-none h-[150px] ${className}`} style={style} aria-hidden="true">
      <div
        className="absolute inset-x-0 top-0 h-[56px] drop-shadow-[0_6px_6px_rgba(36,8,14,0.35)]"
        style={{ backgroundImage: VALANCE_URL, backgroundSize: 'auto 56px', backgroundRepeat: 'repeat-x', backgroundPosition: 'center top' }}
      />
      <div
        className={`absolute inset-x-0 top-[26px] h-[120px] ${sway ? 'sway' : ''}`}
        style={{ backgroundImage: GARLAND_URL, backgroundSize: 'auto 120px', backgroundRepeat: 'repeat-x', backgroundPosition: 'center top' }}
      />
    </div>
  );
}

import { useEffect, useRef, useState } from 'react';
import { renderTraditionalCard } from '../../lib/traditionalCard';
import type { TraditionalLayoutInput } from '../../lib/traditionalCard';

interface Props {
  input: TraditionalLayoutInput;
  /** called after each render so the admin preview can warn when the text does not fit */
  onResult?: (r: { fits: boolean; scale: number }) => void;
  className?: string;
}

/**
 * Shows the traditional card as ONE portrait page. The picture is the exact bitmap that gets
 * downloaded, so preview and PNG/JPG can never differ. It scales to the screen: no inner scroll.
 */
export default function TraditionalCardView({ input, onResult, className = '' }: Props) {
  const [url, setUrl] = useState('');
  const [failed, setFailed] = useState(false);
  const key = JSON.stringify(input);
  const cb = useRef(onResult);
  cb.current = onResult;

  useEffect(() => {
    let alive = true;
    let made = '';
    const timer = window.setTimeout(() => {
      renderTraditionalCard(input)
        .then((r) => {
          if (!alive) return;
          made = URL.createObjectURL(r.blob);
          setUrl(made);
          setFailed(false);
          cb.current?.({ fits: r.fits, scale: r.scale });
        })
        .catch((err) => {
          console.error(err);
          if (alive) setFailed(true);
        });
    }, 150);
    return () => {
      alive = false;
      window.clearTimeout(timer);
      if (made) URL.revokeObjectURL(made);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  if (failed) return <p className="p-6 text-center text-gold-300" role="alert">कार्ड बनाउन सकिएन।</p>;
  if (!url) return <div className={`${className} animate-pulse rounded-lg bg-black/20`} style={{ aspectRatio: '2 / 3' }} role="status" aria-label="loading" />;
  return <img src={url} alt="विवाह निमन्त्रणा पत्र" data-testid="traditional-card" className={`${className} select-none`} style={{ aspectRatio: '2 / 3' }} draggable={false} />;
}

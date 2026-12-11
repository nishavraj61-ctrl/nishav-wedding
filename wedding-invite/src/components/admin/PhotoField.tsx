import { useRef, useState } from 'react';
import { ImagePlus, Loader2, Trash2 } from 'lucide-react';
import { friendlyError, uploadPhoto } from '../../lib/store';
import { btnSmall, Label } from './ui';

interface Props {
  id: string;
  label: string;
  hint?: string;
  value: string;
  onChange: (url: string) => void;
  onError: (msg: string) => void;
  /** Storage file name prefix, e.g. "couple". */
  folder: string;
  /** Longest side in pixels after shrinking. */
  maxSide?: number;
  round?: boolean;
}

/** Choose a photo from the phone, see a preview, change or remove it. */
export default function PhotoField({ id, label, hint, value, onChange, onError, folder, maxSide = 1400, round = false }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  const pick = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    try {
      onChange(await uploadPhoto(file, folder, maxSide));
    } catch (err) {
      console.error('Photo upload failed', err);
      onError(friendlyError(err));
    } finally {
      setBusy(false);
      if (input.current) input.current.value = '';
    }
  };

  return (
    <div>
      <Label htmlFor={id} hint={hint}>
        {label}
      </Label>
      <div className="flex items-center gap-4">
        <div
          className={`flex h-28 w-28 shrink-0 items-center justify-center overflow-hidden border border-gold-500/60 bg-ivory-100 ${round ? 'rounded-full' : 'rounded-2xl'}`}
        >
          {value ? <img src={value} alt="" className="h-full w-full object-cover" /> : <ImagePlus className="h-8 w-8 text-gold-600/60" aria-hidden="true" />}
        </div>
        <div className="flex min-w-0 flex-col items-start gap-2">
          <input id={id} ref={input} type="file" accept="image/*" className="sr-only" onChange={(e) => void pick(e.target.files?.[0])} />
          <button type="button" className={btnSmall} disabled={busy} onClick={() => input.current?.click()}>
            {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <ImagePlus className="h-4 w-4" aria-hidden="true" />}
            {busy ? 'अपलोड हुँदैछ...' : value ? 'फोटो बदल्नुहोस्' : 'फोटो छान्नुहोस्'}
          </button>
          {value && !busy && (
            <button type="button" className={`${btnSmall} text-crimson-700`} onClick={() => onChange('')}>
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              हटाउनुहोस्
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

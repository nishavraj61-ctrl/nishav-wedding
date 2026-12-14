import { useState } from 'react';
import { Copy, ExternalLink, Share2 } from 'lucide-react';
import { SIDE_LABEL, type Side } from '../../lib/side';
import { btnSmall } from './ui';

const SIDES: Side[] = ['groom', 'bride'];

/** निमन्त्रणा व्यवस्थापन → Link व्यवस्थापन: the two family links. Personal guest links keep working and follow their guest's own side. */
export default function LinkManager({ mySide }: { mySide: Side }) {
  const [copied, setCopied] = useState<Side | null>(null);
  const url = (s: Side) => `${window.location.origin}/family/${s}`;
  const copy = async (s: Side) => {
    try {
      await navigator.clipboard.writeText(url(s));
      setCopied(s);
      setTimeout(() => setCopied(null), 2000);
    } catch {
      window.prompt('Link copy गर्नुहोस्', url(s));
    }
  };
  const share = async (s: Side) => {
    const text = `${SIDE_LABEL[s].ne}को विवाह निमन्त्रणा 🙏 ${url(s)}`;
    try {
      if (navigator.share) await navigator.share({ text });
      else window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
    } catch {
      /* cancelled */
    }
  };
  return (
    <div className="space-y-4">
      <p className="rounded-xl bg-ivory-100 px-4 py-3 text-base text-maroon-900/80">दुवै link मा एउटै कार्ड हुन्छ; फरक भनेको दर्शनाभिलाषी र प्रार्थी मात्र। व्यक्तिगत पाहुना link (/invite/…) ले पाहुनाकै पक्षको सूची आफैं देखाउँछ।</p>
      {SIDES.map((s) => (
        <div key={s} className={`space-y-2 rounded-2xl border p-3 ${s === mySide ? 'border-crimson-600' : 'border-gold-500/50'}`} data-testid={`link-${s}`}>
          <p className="font-semibold text-crimson-700">{SIDE_LABEL[s].ne}को निमन्त्रणा Link {s === mySide && '(तपाईंको)'}</p>
          <p className="break-all rounded-lg bg-white px-3 py-2 text-sm text-maroon-900" data-testid={`link-url-${s}`}>{url(s)}</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={btnSmall} onClick={() => void copy(s)} data-testid={`link-copy-${s}`}><Copy className="h-4 w-4" /> {copied === s ? 'Copy भयो ✓' : 'Link Copy'}</button>
            <a className={btnSmall} href={`/family/${s}?preview=1`} target="_blank" rel="noopener noreferrer" data-testid={`link-preview-${s}`}><ExternalLink className="h-4 w-4" /> Preview</a>
            <button type="button" className={btnSmall} onClick={() => void share(s)}><Share2 className="h-4 w-4" /> Share</button>
          </div>
        </div>
      ))}
    </div>
  );
}

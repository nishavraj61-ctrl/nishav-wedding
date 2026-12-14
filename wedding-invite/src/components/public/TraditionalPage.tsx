import { useEffect, useMemo, useState } from 'react';
import { Download, MailCheck, X } from 'lucide-react';
import { cardInputFor, renderTraditionalCard } from '../../lib/traditionalCard';
import { useLang } from '../../lib/lang';
import type { FamilyList } from '../../lib/family';
import type { Side } from '../../lib/side';
import type { InvitationDoc } from '../../types/guest';
import type { InvitationData } from '../../types/invitation';
import Rsvp from './Rsvp';
import MemoriesTeaser from './MemoriesTeaser';
import TraditionalCardView from './TraditionalCardView';

/** What guests see after the curtain: only the traditional card, on one portrait page. */
export default function TraditionalPage({ data, guest, token, greeting, side, familyList }: { data: InvitationData; guest?: InvitationDoc; token?: string; greeting: string; side: Side | null; familyList: FamilyList }) {
  const { t } = useLang();
  const input = useMemo(() => cardInputFor(data, guest ? greeting : '', side, familyList), [data, guest, greeting, side, familyList]);
  const [sheet, setSheet] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!sheet) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setSheet(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [sheet]);

  const download = async (format: 'png' | 'jpg') => {
    setBusy(true);
    try {
      const r = await renderTraditionalCard(input, format);
      const a = document.createElement('a');
      a.href = URL.createObjectURL(r.blob);
      a.download = `wedding-invitation.${format}`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    } finally {
      setBusy(false);
    }
  };

  const btn = 'font-body inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full border border-gold-400 px-4 text-base text-gold-300 disabled:opacity-50';
  return (
    <main className="flex h-[100dvh] flex-col items-center overflow-hidden bg-[#2b0508] px-2 pt-2" style={{ paddingBottom: 'max(0.5rem, env(safe-area-inset-bottom))' }} data-no-scroll>
      <div className="flex min-h-0 w-full flex-1 items-center justify-center">
        <TraditionalCardView input={input} className="max-h-full max-w-full object-contain shadow-2xl" />
      </div>
      <div className="mt-2 flex shrink-0 flex-wrap items-center justify-center gap-2">
        <button type="button" className={btn} disabled={busy} onClick={() => void download('png')} data-testid="dl-png">
          <Download className="h-4 w-4" aria-hidden="true" /> PNG
        </button>
        <button type="button" className={btn} disabled={busy} onClick={() => void download('jpg')} data-testid="dl-jpg">
          <Download className="h-4 w-4" aria-hidden="true" /> JPG
        </button>
        <button type="button" className={`${btn} bg-gold-400 text-maroon-950`} onClick={() => setSheet(true)} data-testid="open-rsvp">
          <MailCheck className="h-4 w-4" aria-hidden="true" /> {t('उपस्थिति जनाउनुहोस्', 'RSVP')}
        </button>
      </div>
      {sheet && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/60" role="dialog" aria-modal="true" aria-label="RSVP" data-no-swipe>
          <div className="mx-auto mt-10 max-w-lg rounded-t-3xl bg-ivory-50">
            <button type="button" onClick={() => setSheet(false)} className="ml-auto mr-3 mt-3 flex min-h-11 min-w-11 items-center justify-center rounded-full text-maroon-900" aria-label={t('बन्द', 'Close')}>
              <X className="h-6 w-6" />
            </button>
            <Rsvp token={token} guest={guest} />
            <MemoriesTeaser token={token} />
          </div>
        </div>
      )}
    </main>
  );
}

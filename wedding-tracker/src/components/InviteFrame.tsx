import { X } from 'lucide-react';
import { useLang } from '../lib/i18n';

/**
 * Shows the REAL invitation website in a frame (not a copy). The address carries ?preview=1,
 * so the invitation counts no visit, saves no RSVP and keeps no language choice.
 */
/** True in the single-file phone demo, where the invitation site is carried inside this page. */
export const isEmbedded = (): boolean => Boolean((window as unknown as { __INVITE_HTML__?: string }).__INVITE_HTML__);

/** Frame attributes for the invitation site: normal address, or srcDoc in the single-file demo. */
export function frameSource(src: string): { src: string; referrerPolicy: 'no-referrer' } | { srcDoc: string } {
  const embedded = (window as unknown as { __INVITE_HTML__?: string }).__INVITE_HTML__;
  if (!embedded) return { src, referrerPolicy: 'no-referrer' };
  const u = new URL(src, window.location.href);
  const inject = `<script>window.__ROUTE__=${JSON.stringify(u.pathname)};window.__SEARCH__=${JSON.stringify(u.search)};</script>`;
  return { srcDoc: embedded.replace('<head>', () => `<head>${inject}`) };
}

export default function InviteFrame({ src, mode, fullscreen, onExit, refreshKey, title }: { src: string; mode: 'mobile' | 'wide'; fullscreen: boolean; onExit: () => void; refreshKey: number; title: string }) {
  const { t } = useLang();
  const frame = <iframe key={`${src}|${refreshKey}`} {...frameSource(src)} title={title} className="h-full w-full border-0 bg-white" allow="" />;
  if (fullscreen) {
    return (
      <div className="fixed inset-0 z-50 bg-maroon-950">
        <button type="button" onClick={onExit} className="absolute right-3 top-[max(0.75rem,env(safe-area-inset-top))] z-10 flex min-h-11 items-center gap-1.5 rounded-full bg-gold-400 px-4 font-semibold text-maroon-950 shadow-lg">
          <X className="h-5 w-5" aria-hidden="true" />
          {t('बन्द गर्नुहोस्')}
        </button>
        {frame}
      </div>
    );
  }
  return (
    <div className={`mx-auto overflow-hidden border-gold-500 bg-maroon-950 ${mode === 'mobile' ? 'w-full max-w-[390px] rounded-[2rem] border-4 shadow-xl' : 'w-full rounded-xl border-2'}`} style={{ height: mode === 'mobile' ? 'min(75dvh, 780px)' : '75dvh' }}>
      {frame}
    </div>
  );
}

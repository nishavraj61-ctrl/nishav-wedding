import { CloudOff, Home, ScrollText, Settings2 } from 'lucide-react';
import { useApp } from '../lib/app';
import { useLang } from '../lib/i18n';
import { LangSwitch } from './ui';

export type Dash = 'entry' | 'invite' | 'manage';

/** Top strip of every screen: back to the main screen, jump to the other dashboard, language switch. */
export default function TopBar({ dash, go }: { dash: Dash; go: (d: Dash) => void }) {
  const app = useApp();
  const { t } = useLang();
  return (
    <>
      <div className="flex items-center gap-2 bg-maroon-950 px-3 pb-2 pt-[max(0.5rem,env(safe-area-inset-top))] text-gold-300">
        {dash !== 'entry' ? (
          <>
            <button type="button" onClick={() => go('entry')} className="flex min-h-10 items-center gap-1 rounded-full px-2 text-sm" aria-label={t('मुख्य पृष्ठ')}>
              <Home className="h-5 w-5" aria-hidden="true" />
              <span className="hidden min-[400px]:inline">{t('मुख्य पृष्ठ')}</span>
            </button>
            <button type="button" onClick={() => go(dash === 'invite' ? 'manage' : 'invite')} className="flex min-h-10 items-center gap-1 whitespace-nowrap rounded-full border border-gold-400/60 px-2.5 text-xs min-[400px]:text-sm">
              {dash === 'invite' ? <Settings2 className="h-4 w-4" aria-hidden="true" /> : <ScrollText className="h-4 w-4" aria-hidden="true" />}
              {dash === 'invite' ? t('Wedding Management') : t('Wedding Invitation')}
            </button>
          </>
        ) : (
          <span className="px-2 font-semibold">{t('विवाह Tracker')}</span>
        )}
        <LangSwitch className="ml-auto" />
      </div>
      {app.cloudMode && !app.online && (
        <div className="flex items-center justify-center gap-2 bg-gold-400 px-3 py-1.5 text-sm text-maroon-900" role="status">
          <CloudOff className="h-4 w-4" aria-hidden="true" />
          {t('इन्टरनेट छैन। परिवर्तन फोनमै सुरक्षित छन्।')}
        </div>
      )}
    </>
  );
}

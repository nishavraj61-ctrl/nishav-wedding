import { ShieldAlert } from 'lucide-react';
import { useApp } from '../lib/app';
import { useLang } from '../lib/i18n';

/** Signed in, but no verified admin role: no wedding data is shown. */
export default function AccessDenied({ reason, email }: { reason: 'no-role' | 'unverified'; email: string }) {
  const { signOut } = useApp();
  const { t } = useLang();
  return (
    <div className="flex min-h-screen items-center justify-center bg-ivory-100 px-6" data-testid="access-denied">
      <div className="max-w-md rounded-2xl border border-maroon-900/30 bg-white p-6 text-center">
        <ShieldAlert className="mx-auto h-10 w-10 text-maroon-900" aria-hidden="true" />
        <h1 className="mt-3 text-xl font-bold text-maroon-900">{t('पहुँच अनुमति छैन')}</h1>
        <p className="mt-3 text-base">
          {reason === 'no-role'
            ? t('यो खाता ({email}) लाई Admin भूमिका दिइएको छैन। Nishav ले Firebase मा admins रेकर्ड बनाएपछि मात्र खुल्छ।', { email })
            : t('तपाईंको भूमिका (दुलहा/दुलही पक्ष) प्रमाणित गर्न सकिएन। इन्टरनेट जाँचेर फेरि प्रयास गर्नुहोस्।')}
        </p>
        <div className="mt-5 flex justify-center gap-3">
          {reason === 'unverified' && (
            <button type="button" onClick={() => window.location.reload()} className="min-h-11 rounded-xl bg-maroon-900 px-5 text-white">
              {t('फेरि प्रयास')}
            </button>
          )}
          <button type="button" onClick={() => void signOut()} className="min-h-11 rounded-xl border border-maroon-900 px-5 text-maroon-900" data-testid="access-signout">
            {t('साइन आउट')}
          </button>
        </div>
      </div>
    </div>
  );
}

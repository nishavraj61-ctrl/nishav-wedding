import { ShieldAlert } from 'lucide-react';
import { signOutAdmin } from '../../lib/store';

/** Shown to a signed-in account that has no verified admin role. It never sees any wedding data. */
export default function AccessDenied({ email, reason }: { email: string; reason: 'no-role' | 'unverified' }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-ivory-100 px-6" data-testid="access-denied">
      <div className="max-w-md rounded-2xl border border-crimson-700/30 bg-white p-6 text-center shadow-sm">
        <ShieldAlert className="mx-auto h-10 w-10 text-crimson-700" aria-hidden="true" />
        <h1 className="mt-3 text-2xl font-bold text-crimson-700">पहुँच अनुमति छैन</h1>
        <p className="mt-3 text-lg text-ink-700">
          {reason === 'no-role'
            ? 'यो खाता (' + email + ') लाई Admin भूमिका दिइएको छैन। Nishav ले Firebase मा यो खाताको admins रेकर्ड बनाएपछि मात्र खुल्छ।'
            : 'तपाईंको भूमिका (दुलहा/दुलही पक्ष) प्रमाणित गर्न सकिएन। इन्टरनेट जाँचेर फेरि प्रयास गर्नुहोस्।'}
        </p>
        <div className="mt-5 flex flex-wrap justify-center gap-3">
          {reason === 'unverified' && (
            <button type="button" onClick={() => window.location.reload()} className="rounded-xl bg-crimson-700 px-5 py-3 text-white" data-testid="access-retry">
              फेरि प्रयास गर्नुहोस्
            </button>
          )}
          <button type="button" onClick={() => void signOutAdmin()} className="rounded-xl border border-crimson-700 px-5 py-3 text-crimson-700" data-testid="access-signout">
            साइन आउट
          </button>
        </div>
      </div>
    </div>
  );
}

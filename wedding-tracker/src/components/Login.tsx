import { useState, type FormEvent } from 'react';
import { Loader2 } from 'lucide-react';
import { backendReady } from '../lib/backend';
import { friendlyError } from '../lib/names';
import { signInAdmin } from '../lib/auth';
import { btnPrimary, inputCls } from './ui';
import { tr as t } from '../lib/i18n';

export default function Login({ onDone }: { onDone: () => void }) {
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr('');
    try {
      await signInAdmin(email, pw);
      onDone();
    } catch (x) {
      setErr(friendlyError(x));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-b from-maroon-800 to-maroon-950 px-5">
      <form onSubmit={(e) => void submit(e)} className="w-full max-w-sm space-y-4 rounded-3xl bg-ivory-50 p-6 shadow-xl">
        <h1 className="text-center text-2xl font-semibold text-crimson-700">{t('विवाह Tracker')}</h1>
        <p className="text-center text-sm text-maroon-900/65">{t('निजी — admin मात्र')}</p>
        {!backendReady && <p className="rounded-xl bg-gold-400/25 px-3 py-2 text-sm">{t('डेमो मोड: Firebase जोडिएको छैन। डाटा यही फोनमा मात्र रहन्छ।')}</p>}
        {backendReady && (
          <>
            <input type="email" autoComplete="username" autoCapitalize="none" className={inputCls} placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} aria-label="Email" />
            <input type="password" autoComplete="current-password" className={inputCls} placeholder="Password" value={pw} onChange={(e) => setPw(e.target.value)} aria-label="Password" />
          </>
        )}
        {err && <p className="rounded-xl bg-crimson-600/10 px-3 py-2 text-crimson-700" role="alert">{err}</p>}
        <button type="submit" disabled={busy} className={`${btnPrimary} w-full`}>
          {busy && <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />}
          {backendReady ? t('लग इन') : t('डेमो खोल्नुहोस्')}
        </button>
      </form>
    </div>
  );
}

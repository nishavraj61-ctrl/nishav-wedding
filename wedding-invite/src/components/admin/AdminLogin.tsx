import { useState, type FormEvent } from 'react';
import { Loader2, LogIn } from 'lucide-react';
import { backendReady } from '../../lib/backend';
import { friendlyError, signInAdmin } from '../../lib/store';
import { btnPrimary, inputCls, Label } from './ui';

export default function AdminLogin() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    if (backendReady && (!email.trim() || !password)) {
      setError('Email र password दुवै लेख्नुहोस्। (Enter both email and password.)');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await signInAdmin(email, password);
    } catch (err) {
      console.error('Sign-in failed', err);
      setError(friendlyError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="bg-maroon-royal flex min-h-screen items-center justify-center px-4 py-10">
      <div className="gold-frame w-full max-w-sm bg-ivory-50 p-6 sm:p-8">
        <h1 className="font-heading text-center text-3xl text-crimson-700">विवाह निमन्त्रणा</h1>
        <p className="mt-1 text-center text-base text-gold-600">Admin · प्रबन्धक</p>

        {!backendReady && (
          <div className="mt-5 rounded-xl border border-gold-500/60 bg-ivory-100 p-4 text-base text-maroon-900">
            <p className="font-semibold">डेमो मोड (Demo mode)</p>
            <p className="mt-1 text-maroon-900/75">Firebase अझै जोडिएको छैन। यहाँ गरेको परिवर्तन यही browser मा मात्र सेभ हुन्छ, अरूले देख्दैनन्। Firebase जोडेपछि real email/password login चल्छ।</p>
          </div>
        )}

        <form onSubmit={(e) => void submit(e)} className="mt-6 space-y-4" noValidate>
          {backendReady && (
            <>
              <div>
                <Label htmlFor="admin-email">Email</Label>
                <input id="admin-email" type="email" inputMode="email" autoComplete="username" autoCapitalize="none" className={inputCls} value={email} onChange={(e) => setEmail(e.target.value)} />
              </div>
              <div>
                <Label htmlFor="admin-password">Password</Label>
                <input id="admin-password" type="password" autoComplete="current-password" className={inputCls} value={password} onChange={(e) => setPassword(e.target.value)} />
              </div>
            </>
          )}
          {error && (
            <p role="alert" className="rounded-xl border border-crimson-600/40 bg-crimson-600/10 px-4 py-3 text-base text-crimson-700">
              {error}
            </p>
          )}
          <button type="submit" disabled={busy} className={`${btnPrimary} w-full`}>
            {busy ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> : <LogIn className="h-5 w-5" aria-hidden="true" />}
            {backendReady ? 'Login' : 'डेमो admin खोल्नुहोस्'}
          </button>
        </form>
      </div>
    </div>
  );
}

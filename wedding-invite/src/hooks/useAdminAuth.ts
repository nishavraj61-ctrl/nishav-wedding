import { useEffect, useState } from 'react';
import { subscribeAuth, type AdminUser } from '../lib/store';

export interface AdminAuthState {
  user: AdminUser | null;
  loading: boolean;
  failed: boolean;
}

export function useAdminAuth(): AdminAuthState {
  const [state, setState] = useState<AdminAuthState>({ user: null, loading: true, failed: false });
  useEffect(
    () =>
      subscribeAuth(
        (user) => setState({ user, loading: false, failed: false }),
        (err) => {
          console.error('Auth failed', err);
          setState({ user: null, loading: false, failed: true });
        },
      ),
    [],
  );
  return state;
}

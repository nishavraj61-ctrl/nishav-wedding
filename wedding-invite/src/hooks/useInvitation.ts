import { useEffect, useState } from 'react';
import { backendReady } from '../lib/backend';
import { DEFAULT_INVITATION } from '../lib/defaults';
import { getDemoInvitation, subscribeInvitation } from '../lib/store';
import type { InvitationData } from '../types/invitation';

export interface InvitationState {
  data: InvitationData;
  loading: boolean;
  error: string | null;
}

/**
 * Live invitation content.
 * With Firebase: a Firestore listener, so a change saved in /admin appears on every open
 * invitation within a moment, on the same permanent link.
 * Without Firebase: local demo data from this browser.
 */
export function useInvitation(): InvitationState {
  const [state, setState] = useState<InvitationState>(() => ({
    data: backendReady ? DEFAULT_INVITATION : getDemoInvitation(),
    loading: backendReady,
    error: null,
  }));

  useEffect(
    () =>
      subscribeInvitation(
        (data) => setState({ data, loading: false, error: null }),
        (err) => {
          console.error('Invitation load failed', err);
          setState((s) => ({ ...s, loading: false, error: 'load-failed' }));
        },
      ),
    [],
  );

  return state;
}

import { useEffect, useState } from 'react';
import { backendReady } from '../lib/backend';
import { DEFAULT_INVITATION } from '../lib/defaults';
import { getDemoInvitation, subscribeInvitation } from '../lib/store';
import type { Side } from '../lib/side';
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
export function useInvitation(side: Side | null = null): InvitationState {
  const [state, setState] = useState<InvitationState>(() => ({
    data: backendReady ? DEFAULT_INVITATION : getDemoInvitation(), // (the bride's own content loads right after; `loading` covers it)
    loading: backendReady || side === 'bride',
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
        side,
      ),
    [side],
  );

  return state;
}

import { useEffect, useState } from 'react';
import { backendReady } from '../lib/backend';
import { emptyFamilyList, type FamilyList } from '../lib/family';
import type { Side } from '../lib/side';
import { getDemoFamily, subscribeFamily } from '../lib/store';

/** Live list of one family (null side = none, e.g. the general page: nothing is shown). */
export function useFamilyList(side: Side | null): { list: FamilyList; loading: boolean } {
  const [state, setState] = useState<{ list: FamilyList; loading: boolean }>(() => ({ list: side && !backendReady ? getDemoFamily(side) : emptyFamilyList(), loading: !!side && backendReady }));
  useEffect(() => {
    if (!side) {
      setState({ list: emptyFamilyList(), loading: false });
      return;
    }
    return subscribeFamily(
      side,
      (list) => setState({ list, loading: false }),
      (err) => {
        console.error('Family list load failed', err);
        setState((s) => ({ ...s, loading: false }));
      },
    );
  }, [side]);
  return state;
}

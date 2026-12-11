import { useEffect, useState } from 'react';
import { subscribeMemories } from '../lib/memories';
import type { MemoryItem } from '../types/memories';

/** Live approved memories. */
export function useMemories(): { items: MemoryItem[]; loading: boolean; failed: boolean } {
  const [s, setS] = useState<{ items: MemoryItem[]; loading: boolean; failed: boolean }>({ items: [], loading: true, failed: false });
  useEffect(
    () =>
      subscribeMemories(
        (items) => setS({ items, loading: false, failed: false }),
        (e) => {
          console.warn('Memories not loaded', e);
          setS({ items: [], loading: false, failed: true });
        },
      ),
    [],
  );
  return s;
}

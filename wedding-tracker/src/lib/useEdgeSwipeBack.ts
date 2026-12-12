import { useEffect, useRef } from 'react';
import { installEdgeSwipe } from '@invite/lib/edgeSwipe';

/** Use once near the top of an app. `onBack` should do exactly what the Back button does. */
export function useEdgeSwipeBack(onBack: () => void) {
  const ref = useRef(onBack);
  ref.current = onBack;
  useEffect(() => installEdgeSwipe(() => ref.current()), []);
}

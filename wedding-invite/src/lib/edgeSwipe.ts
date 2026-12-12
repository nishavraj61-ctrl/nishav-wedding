/**
 * iOS-style "swipe from the left edge to go back".
 * - starts only within `edge` px of the left side, so galleries, maps, sliders and normal scrolling are untouched
 * - commits on finger-lift only (a cancelled touch, e.g. Safari's own back swipe, never triggers a second back)
 * - follows the finger with a small arrow, then slides the page back in; no animation with "reduce motion"
 * Desktop is unaffected (touch events only). Plain TypeScript (no React) because the Tracker shares this file.
 */
export interface EdgeSwipeOptions {
  /** Width of the left strip where a swipe may start, in px. */
  edge?: number;
  /** Horizontal distance that counts as a back swipe, in px. */
  distance?: number;
}
export const EDGE_DEFAULTS = { edge: 26, distance: 70 };

/** Pure decision, kept separate so it can be tested. */
export function classifySwipe(start: { x: number; y: number }, end: { x: number; y: number }, o: Required<EdgeSwipeOptions>): 'back' | 'cancel' | 'pending' {
  const dx = end.x - start.x;
  const dy = Math.abs(end.y - start.y);
  if (start.x > o.edge) return 'cancel';
  if (dy > 46 && dy > dx * 0.6) return 'cancel'; // mostly vertical: the person is scrolling
  if (dx >= o.distance && dx > dy * 1.4) return 'back';
  return 'pending';
}

const reduced = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** True when something should keep the swipe for itself (a horizontal scroller, slider, field or map). */
function ownsGesture(el: EventTarget | null): boolean {
  let n = el instanceof Element ? el : null;
  while (n && n !== document.body) {
    if (n.hasAttribute('data-no-swipe')) return true;
    const tag = n.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || tag === 'IFRAME' || tag === 'CANVAS') return true;
    if (n.scrollWidth > n.clientWidth + 4) {
      const ox = getComputedStyle(n).overflowX;
      if (ox === 'auto' || ox === 'scroll') return true;
    }
    n = n.parentElement;
  }
  return false;
}

function slideIn() {
  if (reduced()) return;
  const root = document.getElementById('root') ?? document.body;
  const targets = Array.from(root.querySelectorAll('main')).slice(0, 3);
  if (!targets.length) targets.push(root as HTMLElement);
  for (const t of targets) t.animate([{ transform: 'translateX(-26px)', opacity: 0.5 }, { transform: 'translateX(0)', opacity: 1 }], { duration: 280, easing: 'cubic-bezier(.2,.8,.2,1)' });
}

export function installEdgeSwipe(onBack: () => void, opts: EdgeSwipeOptions = {}): () => void {
  const o = { ...EDGE_DEFAULTS, ...opts };
  let start: { x: number; y: number } | null = null;
  let arrow: HTMLDivElement | null = null;

  const hide = () => {
    arrow?.remove();
    arrow = null;
  };
  const show = (dx: number, y: number) => {
    if (reduced()) return;
    if (!arrow) {
      arrow = document.createElement('div');
      arrow.setAttribute('aria-hidden', 'true');
      arrow.style.cssText = 'position:fixed;left:0;z-index:2147483000;width:40px;height:40px;margin-top:-20px;border-radius:50%;background:rgba(61,12,23,.9);border:2px solid #d9b65c;color:#ecd48a;display:flex;align-items:center;justify-content:center;font:700 20px/1 system-ui;pointer-events:none;will-change:transform';
      arrow.textContent = '‹';
      document.body.appendChild(arrow);
    }
    const pull = Math.min(dx, o.distance + 20);
    arrow.style.top = `${y}px`;
    arrow.style.transform = `translateX(${pull - 44}px) scale(${0.7 + Math.min(1, pull / o.distance) * 0.4})`;
    arrow.style.opacity = String(Math.min(1, pull / o.distance));
  };

  const onStart = (e: TouchEvent) => {
    start = null;
    if (e.touches.length !== 1) return;
    const t = e.touches[0];
    if (t.clientX > o.edge) return;
    if (ownsGesture(e.target)) return;
    start = { x: t.clientX, y: t.clientY };
  };
  const onMove = (e: TouchEvent) => {
    if (!start) return;
    const t = e.touches[0];
    const r = classifySwipe(start, { x: t.clientX, y: t.clientY }, o);
    if (r === 'cancel') {
      start = null;
      hide();
    } else show(t.clientX - start.x, t.clientY);
  };
  const onEnd = (e: TouchEvent) => {
    const s = start;
    start = null;
    hide();
    if (!s) return;
    const t = e.changedTouches[0];
    if (classifySwipe(s, { x: t.clientX, y: t.clientY }, o) !== 'back') return;
    // an open photo viewer / dialog is closed first, like the Back button would
    if (document.querySelector('[role="dialog"][aria-modal="true"], [data-lightbox]')) {
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      return;
    }
    onBack();
    slideIn();
  };
  const onCancel = () => {
    start = null;
    hide();
  };

  document.addEventListener('touchstart', onStart, { passive: true });
  document.addEventListener('touchmove', onMove, { passive: true });
  document.addEventListener('touchend', onEnd, { passive: true });
  document.addEventListener('touchcancel', onCancel, { passive: true });
  return () => {
    document.removeEventListener('touchstart', onStart);
    document.removeEventListener('touchmove', onMove);
    document.removeEventListener('touchend', onEnd);
    document.removeEventListener('touchcancel', onCancel);
    hide();
  };
}

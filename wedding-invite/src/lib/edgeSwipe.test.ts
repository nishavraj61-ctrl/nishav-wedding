import { describe, expect, it } from 'vitest';
import { classifySwipe, EDGE_DEFAULTS } from './edgeSwipe';

describe('classifySwipe', () => {
  const o = EDGE_DEFAULTS;
  it('left-edge swipe to the right goes back', () => expect(classifySwipe({ x: 8, y: 300 }, { x: 120, y: 310 }, o)).toBe('back'));
  it('too short is still pending', () => expect(classifySwipe({ x: 8, y: 300 }, { x: 40, y: 302 }, o)).toBe('pending'));
  it('starting away from the edge never goes back (carousels, sliders)', () => expect(classifySwipe({ x: 120, y: 300 }, { x: 300, y: 300 }, o)).toBe('cancel'));
  it('vertical scrolling cancels', () => expect(classifySwipe({ x: 8, y: 300 }, { x: 60, y: 420 }, o)).toBe('cancel'));
  it('diagonal drift is not a back swipe', () => expect(classifySwipe({ x: 8, y: 300 }, { x: 100, y: 360 }, o)).not.toBe('back'));
  it('right-to-left is not back', () => expect(classifySwipe({ x: 10, y: 300 }, { x: 2, y: 300 }, o)).toBe('pending'));
});

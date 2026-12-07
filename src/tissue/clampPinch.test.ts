import { describe, expect, it } from 'vitest';
import { CLAMP_INSET, CLAMP_PINCH, pinchAt, pinchVessel } from './clampPinch';

describe('clamp pinch', () => {
  const gap = 0.3;
  const jawX = gap / 2 + CLAMP_INSET;
  it('squeezes the vessel under each clamp and leaves the ends and the join round', () => {
    expect(pinchAt(jawX, gap)).toBe(CLAMP_PINCH);
    expect(pinchAt(-jawX, gap)).toBe(CLAMP_PINCH);
    expect(pinchAt(gap / 2, gap)).toBe(1);
    expect(pinchAt(jawX + 1, gap)).toBe(1);
    const between = pinchAt(jawX + 0.18, gap);
    expect(between).toBeGreaterThan(CLAMP_PINCH);
    expect(between).toBeLessThan(1);
  });
  it('flattens the tube about its axis and widens it sideways', () => {
    const points = [jawX, 0.5 + 0.2, 0, jawX, 0.5, 0.2, gap / 2, 0.7, 0];
    pinchVessel(points, 0.5, gap);
    expect(points[1]).toBeCloseTo(0.5 + 0.2 * CLAMP_PINCH);
    expect(points[5]).toBeGreaterThan(0.2);
    expect(points[7]).toBe(0.7);
  });
});

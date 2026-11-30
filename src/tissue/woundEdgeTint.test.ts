import { describe, expect, it } from 'vitest';
import { EDGE_TINT, edgeTintColors, edgeTintStrength } from './woundEdgeTint';

describe('wound edge tint', () => {
  it('is strongest at the cut and gone a few millimetres away', () => {
    expect(edgeTintStrength(0.05)).toBe(1);
    expect(edgeTintStrength(-0.05)).toBe(1);
    expect(edgeTintStrength(0.2)).toBeGreaterThan(0);
    expect(edgeTintStrength(0.2)).toBeLessThan(1);
    expect(edgeTintStrength(0.6)).toBe(0);
  });

  it('gives white (unchanged) vertices away from the wound', () => {
    const colors = edgeTintColors([-1.31, 1.31], 1.36);
    expect(Array.from(colors.slice(0, 3)).map((v) => +v.toFixed(3))).toEqual(EDGE_TINT.map((v) => +v.toFixed(3)));
    expect(Array.from(colors.slice(3, 6))).toEqual([1, 1, 1]);
  });
});

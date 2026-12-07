import { expect, it } from 'vitest';
import { describeVesselBites, vesselBite } from './vesselBite';

it('grades vessel bites against the wall thickness', () => {
  const good = vesselBite(-0.31, 0.31, 0.3, 0.08);
  expect(good.ratio).toBeCloseTo(2);
  expect(good.good).toBe(true);
  const lopsided = vesselBite(-0.31, 0.4, 0.3, 0.08);
  expect(lopsided.matched).toBe(false);
  expect(describeVesselBites([good, lopsided])).toMatch(/^Bites: 1\/2 at ~2× wall.*sides unequal$/);
});

it('measures each side in its own end\'s wall with a size mismatch', () => {
  // Large left end wall 0.08, small right end wall 0.056: equal bites in walls means a shorter bite on the small end.
  const wallAt = (x: number) => (x > 0 ? 0.056 : 0.08);
  const scaled = vesselBite(-(0.15 + 0.16), 0.15 + 0.112, 0.3, 0.08, wallAt);
  expect(scaled.ratio).toBeCloseTo(2, 6);
  expect(scaled.matched).toBe(true);
  // The same millimetre bite on both ends is lopsided in walls.
  expect(vesselBite(-(0.15 + 0.16), 0.15 + 0.16, 0.3, 0.08, wallAt).matched).toBe(false);
});

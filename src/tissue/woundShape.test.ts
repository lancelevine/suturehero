import { describe, expect, it } from 'vitest';
import { JAGGED_AMPLITUDE, jaggedShift } from './woundShape';

describe('jagged laceration', () => {
  it('moves only the edge band, by at most the amplitude, and is repeatable', () => {
    expect(jaggedShift(0.5, 0.3)).toBe(0);
    for (let z = -1.5; z <= 1.5; z += 0.05) expect(Math.abs(jaggedShift(0.01, z))).toBeLessThanOrEqual(JAGGED_AMPLITUDE);
    expect(jaggedShift(0.01, 0.3)).toBe(jaggedShift(0.01, 0.3));
    expect(new Set([-1, -0.5, 0, 0.5, 1].map((z) => jaggedShift(0.01, z).toFixed(4))).size).toBeGreaterThan(2);
  });
});

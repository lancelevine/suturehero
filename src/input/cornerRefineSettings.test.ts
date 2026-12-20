import { describe, expect, it } from 'vitest';
import { cornerRefineMode, edgeGamma, linearGreyFunction, linearGreyTable, DEFAULT_EDGE_GAMMA } from './cornerRefineSettings';
import { refineCornersByEdges, type GreySampler } from './edgeLineCorners';

describe('corner refinement settings', () => {
  it('defaults to edge refinement; harris stays selectable', () => {
    expect(cornerRefineMode('')).toBe('edges');
    expect(cornerRefineMode('?cornerRefine=edges')).toBe('edges');
    expect(cornerRefineMode('?cornerRefine=harris')).toBe('harris');
  });
  it('reads and clamps the edge gamma', () => {
    expect(edgeGamma('')).toBe(DEFAULT_EDGE_GAMMA);
    expect(edgeGamma('?edgeGamma=1')).toBe(1);
    expect(edgeGamma('?edgeGamma=9')).toBe(3);
    expect(edgeGamma('?edgeGamma=x')).toBe(DEFAULT_EDGE_GAMMA);
  });
  it('maps black and white to themselves', () => {
    const table = linearGreyTable(2.2);
    expect(table[0]).toBe(0);
    expect(table[255]).toBeCloseTo(255);
    expect(table[128]).toBeLessThan(64);
  });
});

describe('gamma-encoded blurred edges', () => {
  // A 40 px black square (edges at 29.5 and 69.5 in pixel-centre coordinates), Gaussian-blurred in linear light
  // (sigma 1 px, like lens blur), then encoded with gamma 2.2.
  const erf = (x: number) => {
    const t = 1 / (1 + 0.3275911 * Math.abs(x));
    const y = 1 - ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x);
    return x >= 0 ? y : -y;
  };
  const inside = (p: number) => 0.5 * (erf((p - 29.5) / Math.SQRT2) - erf((p - 69.5) / Math.SQRT2));
  const encoded: GreySampler = (x, y) => {
    if (x < 0 || y < 0 || x >= 100 || y >= 100) return NaN;
    const linear = 1 - inside(x) * inside(y);
    return 255 * Math.pow(linear, 1 / 2.2);
  };
  const corners = [{ x: 31, y: 31 }, { x: 69, y: 31 }, { x: 69, y: 69 }, { x: 31, y: 69 }];
  const side = (points: { x: number }[]) => points[1].x - points[0].x;

  it('reads the square small without linearization', () => {
    expect(side(refineCornersByEdges(encoded, corners))).toBeLessThan(39.5);
  });
  it('reads the true size after linearization', () => {
    expect(side(refineCornersByEdges(encoded, corners, linearGreyFunction(2.2)))).toBeCloseTo(40, 0);
  });

  it('still refines a dim edge (dark camera frame: black 10, white pad 89)', () => {
    const dim: GreySampler = (x, y) => {
      const value = encoded(x, y);
      if (!Number.isFinite(value)) return value;
      // Same scene, scaled into the dark range in encoded values.
      return 10 + (value / 255) * 79;
    };
    // The test corners start 1.5 px off, so a refinement is visible.
    const refined = refineCornersByEdges(dim, corners, linearGreyFunction(2.2));
    expect(Math.abs(refined[0].x - 29.5)).toBeLessThan(0.6);
    expect(Math.abs(refined[2].x - 69.5)).toBeLessThan(0.6);
  });
});
